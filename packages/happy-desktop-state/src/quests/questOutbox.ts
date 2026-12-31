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
}

type QuestSend<Draft> = (
    mutationId: string,
    signal: AbortSignal,
    current: () => Draft | undefined,
) => Promise<void>;

export interface QuestOutbox<Draft> {
    get(): readonly QuestSending<Draft>[];
    /**
     * `send` tries until it is answered, with one mutation ID, which a later
     * retry keeps. `current` is the draft as it stands, or undefined once it
     * has been dropped. It throws when the draft is not what its writer sent
     * any more: then it waits for them to say what becomes of the rest.
     */
    add(draft: Draft, send: QuestSend<Draft>): void;
    /**
     * Changes each draft held, and drops those that are left with nothing.
     * One that `stop` gives a reason for is not sent again by itself.
     */
    draftsChange(
        change: (draft: Draft) => Draft | null,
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
    /** Told once one waits. */
    readonly waiting?: () => void;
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
    const run = (id: string): void => {
        const send = sends.get(id);
        if (!send) return;
        const { signal } = life;
        const current = (): Draft | undefined => {
            const stop = stops.get(id);
            if (stop) throw stop;
            return held.find((one) => one.id === id)?.draft;
        };
        void send(id, signal, current).then(
            () => {
                if (signal.aborted) return;
                const sent = held.find((one) => one.id === id);
                sends.delete(id);
                stops.delete(id);
                set(held.filter((one) => one.id !== id));
                if (sent) deps.done?.(sent.draft);
            },
            (error: unknown) => {
                if (signal.aborted) return;
                if (!held.some((one) => one.id === id)) return;
                const refusal = stops.get(id) ?? questRefusal(error);
                stops.delete(id);
                const waits = deps.waits?.(refusal) === true;
                set(
                    held.map((one) =>
                        one.id === id
                            ? { ...one, error: refusal, ...(waits ? { waiting: true } : {}) }
                            : one,
                    ),
                );
                if (waits) deps.waiting?.();
            },
        );
    };
    const take = (id: string): Draft | undefined => {
        const one = held.find((sending) => sending.id === id);
        if (!one || one.error === null) return undefined;
        sends.delete(id);
        set(held.filter((other) => other !== one));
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
            run(id);
        },
        draftsChange(change, stop) {
            const dropped: Draft[] = [];
            const next = held.flatMap((one) => {
                const draft = change(one.draft);
                if (draft === one.draft) return [one];
                if (draft !== null) {
                    const why = stop?.(one.draft, draft) ?? null;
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
            if (next.length === held.length && next.every((one, index) => one === held[index]))
                return;
            set(next);
            for (const draft of dropped) deps.done?.(draft);
        },
        retry(id, draft) {
            const one = held.find((sending) => sending.id === id);
            if (!one || one.error === null) return;
            const again = { id, draft: draft ?? one.draft, at: one.at, error: null };
            set(held.map((other) => (other === one ? again : other)));
            run(id);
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
