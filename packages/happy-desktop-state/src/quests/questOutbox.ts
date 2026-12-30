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
    /** Why it was refused; null while it is on its way. */
    readonly error: UserError | null;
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
     * has been dropped.
     */
    add(draft: Draft, send: QuestSend<Draft>): void;
    /** Changes each draft held, and drops those that are left with nothing. */
    draftsChange(change: (draft: Draft) => Draft | null): void;
    retry(id: string): void;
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
    /** Told of one that is over: sent, dropped, or held at the end. What it holds can go. */
    readonly done?: (draft: Draft) => void;
}): QuestOutbox<Draft> {
    let life = new AbortController();
    const sends = new Map<string, QuestSend<Draft>>();
    let held: readonly QuestSending<Draft>[] = [];
    const set = (next: readonly QuestSending<Draft>[]): void => {
        held = next;
        deps.changed();
    };
    const run = (id: string): void => {
        const send = sends.get(id);
        if (!send) return;
        const { signal } = life;
        void send(id, signal, () => held.find((one) => one.id === id)?.draft).then(
            () => {
                if (signal.aborted) return;
                const sent = held.find((one) => one.id === id);
                sends.delete(id);
                set(held.filter((one) => one.id !== id));
                if (sent) deps.done?.(sent.draft);
            },
            (error: unknown) => {
                if (signal.aborted) return;
                if (!held.some((one) => one.id === id)) return;
                const refusal = questRefusal(error);
                set(held.map((one) => (one.id === id ? { ...one, error: refusal } : one)));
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
        draftsChange(change) {
            const dropped: Draft[] = [];
            const next = held.flatMap((one) => {
                const draft = change(one.draft);
                if (draft === one.draft) return [one];
                if (draft !== null) return [{ ...one, draft }];
                sends.delete(one.id);
                dropped.push(one.draft);
                return [];
            });
            if (next.length === held.length && next.every((one, index) => one === held[index]))
                return;
            set(next);
            for (const draft of dropped) deps.done?.(draft);
        },
        retry(id) {
            const one = held.find((sending) => sending.id === id);
            if (!one || one.error === null) return;
            set(held.map((other) => (other === one ? { ...one, error: null } : other)));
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
