import type { UserError } from "../types.js";
import { questRefusal } from "./questEdits.js";

/**
 * Something the reader wrote, on its way to the server. It shows where it will
 * stand; one that was refused keeps every word, to be sent again or put back
 * in its composer.
 */
export interface QuestSending<Draft> {
    readonly id: string;
    readonly draft: Draft;
    readonly at: number;
    /** Why it was refused, or what it waits for; null while it is on its way. */
    readonly error: UserError | null;
    /** Nothing refused it: it goes by itself once what it waits for is there. */
    readonly waiting?: true;
    /** What it waits for is only the one before it. */
    readonly behind?: true;
}

type QuestSend<Draft> = (
    mutationId: string,
    signal: AbortSignal,
    current: () => Draft | undefined,
    draft: Draft,
) => Promise<void>;

export interface QuestOutbox<Draft> {
    get(): readonly QuestSending<Draft>[];
    /**
     * `send` tries until it is answered, with one mutation ID, which a later
     * retry keeps. It is given the draft as the try starts. `current` is the
     * draft as it stands, or undefined once it has been dropped. It throws when
     * the draft is not what its writer sent any more: then it waits for them to
     * say what becomes of the rest. The first call says that its turn has come,
     * and throws too while one before it is still to be sent.
     */
    add(draft: Draft, send: QuestSend<Draft>): void;
    /**
     * Changes each draft held, and drops those that are left with nothing.
     * One that `stop` gives a reason for is not sent again by itself.
     */
    draftsChange(
        change: (draft: Draft, id: string) => Draft | null,
        stop?: (before: Draft, after: Draft) => UserError | null,
    ): void;
    /** Sends a refused or waiting one again, first changed by its writer when `draft` is given. */
    retry(id: string, draft?: Draft): void;
    /** Takes a refused one out, answering its words. */
    take(id: string): Draft | undefined;
    /** Drops a refused one with all it holds. */
    discard(id: string): void;
    /** Drops them all, those on their way too. */
    clear(): void;
    [Symbol.dispose](): void;
}

export function questOutboxCreate<Draft>(deps: {
    readonly idCreate: () => string;
    readonly changed: () => void;
    /** Whether this says that it has to wait, and is no refusal. */
    readonly waits?: (error: UserError) => boolean;
    /** Why this one, as it is now, is not to go again before its writer says so. */
    readonly stops?: (draft: Draft) => UserError | null;
    /** Told once one waits. */
    readonly waiting?: () => void;
    /**
     * They go in the order they were added, and this is what one that waits for
     * the one before it says. One refused holds back none of those after it.
     */
    readonly behind?: () => UserError;
    /** Told of one that is over: sent, dropped, or held at the end. What it holds can go. */
    readonly done?: (draft: Draft) => void;
}): QuestOutbox<Draft> {
    let life = new AbortController();
    const sends = new Map<string, QuestSend<Draft>>();
    /** Why those on their way must not go on by themselves. */
    const stops = new Map<string, UserError>();
    let held: readonly QuestSending<Draft>[] = [];
    const set = (next: readonly QuestSending<Draft>[]): void => {
        held = next;
        deps.changed();
    };
    /** Whether one before it is still to be sent, or only waits to be when `waiting` is said. */
    const blocked = (id: string, waiting = false): boolean =>
        deps.behind !== undefined &&
        held
            .slice(
                0,
                held.findIndex((one) => one.id === id),
            )
            .some((one) => one.waiting || (!waiting && one.error === null));
    const put = (id: string, change: Pick<QuestSending<Draft>, "error" | "waiting" | "behind">) =>
        set(
            held.map((one) =>
                one.id === id ? { id, draft: one.draft, at: one.at, ...change } : one,
            ),
        );
    /** Sends it now, or has it wait for the one before it or for its writer. */
    const go = (id: string): void => {
        const one = held.find((sending) => sending.id === id);
        const stop = one && deps.stops?.(one.draft);
        if (stop) {
            put(id, { error: stop });
            next();
            return;
        }
        if (deps.behind && blocked(id, true)) {
            put(id, { error: deps.behind(), waiting: true, behind: true });
            return;
        }
        if (one?.error) put(id, { error: null });
        run(id);
    };
    /** One is over, or is its writer's to decide about: the one that waited for it goes. */
    const next = (): void => {
        const one = held.find((sending) => sending.behind);
        if (one && !blocked(one.id)) go(one.id);
    };
    const run = (id: string): void => {
        const send = sends.get(id);
        const own = held.find((one) => one.id === id);
        if (!send || !own) return;
        const { signal } = life;
        let begun = false;
        /** Its turn came while one before it was still to be sent. */
        let early = false;
        const current = (): Draft | undefined => {
            const stop = stops.get(id);
            if (stop) throw stop;
            const one = held.find((sending) => sending.id === id);
            if (one && !begun && deps.behind && blocked(id)) {
                early = true;
                throw deps.behind();
            }
            begun = true;
            return one?.draft;
        };
        void send(id, signal, current, own.draft).then(
            () => {
                if (signal.aborted) return;
                const sent = held.find((one) => one.id === id);
                sends.delete(id);
                stops.delete(id);
                set(held.filter((one) => one.id !== id));
                if (sent) deps.done?.(sent.draft);
                next();
            },
            (error: unknown) => {
                if (signal.aborted) return;
                const one = held.find((sending) => sending.id === id);
                if (!one) return;
                const refused = stops.get(id) ?? questRefusal(error);
                stops.delete(id);
                const waits = deps.waits?.(refused) === true;
                const behind = early && refused === error;
                // One refused says why; what else stops it is said when it is tried again.
                const stop = waits || behind ? deps.stops?.(one.draft) : null;
                if (stop) put(id, { error: stop });
                else if (behind) put(id, { error: refused, waiting: true, behind: true });
                else put(id, { error: refused, ...(waits ? { waiting: true } : {}) });
                if (waits && !stop) deps.waiting?.();
                next();
            },
        );
    };
    const take = (id: string): Draft | undefined => {
        const one = held.find((sending) => sending.id === id);
        if (!one || one.error === null) return undefined;
        sends.delete(id);
        set(held.filter((other) => other !== one));
        next();
        return one.draft;
    };
    const drop = (): void => {
        life.abort();
        sends.clear();
        stops.clear();
        for (const one of held) deps.done?.(one.draft);
    };
    return {
        get: () => held,
        add(draft, send) {
            const id = deps.idCreate();
            sends.set(id, send);
            set([...held, { id, draft, at: Date.now(), error: null }]);
            go(id);
        },
        draftsChange(change, stop) {
            const dropped: Draft[] = [];
            const left = held.flatMap((one) => {
                const draft = change(one.draft, one.id);
                if (draft === one.draft) return [one];
                if (draft !== null) {
                    const why =
                        stop?.(one.draft, draft) ??
                        // One on its way went before whatever came of it since, and one
                        // refused says so when it is tried again.
                        (one.waiting ? (deps.stops?.(draft) ?? null) : null);
                    if (why === null) return [{ ...one, draft }];
                    // One on its way says so itself, where it stops.
                    if (one.error === null) {
                        stops.set(one.id, why);
                        return [{ ...one, draft }];
                    }
                    return [{ id: one.id, draft, at: one.at, error: why }];
                }
                sends.delete(one.id);
                stops.delete(one.id);
                dropped.push(one.draft);
                return [];
            });
            if (left.length === held.length && left.every((one, index) => one === held[index]))
                return;
            set(left);
            for (const draft of dropped) deps.done?.(draft);
            next();
        },
        retry(id, draft) {
            const one = held.find((sending) => sending.id === id);
            if (!one || one.error === null) return;
            if (draft) held = held.map((other) => (other === one ? { ...one, draft } : other));
            go(id);
        },
        take,
        discard(id) {
            const draft = take(id);
            if (draft !== undefined) deps.done?.(draft);
        },
        clear() {
            if (held.length === 0) return;
            drop();
            life = new AbortController();
            set([]);
        },
        [Symbol.dispose]() {
            drop();
            held = [];
        },
    };
}
