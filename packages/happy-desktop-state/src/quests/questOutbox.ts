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

export interface QuestOutbox<Draft> {
    get(): readonly QuestSending<Draft>[];
    /** `send` tries until it is answered, with one mutation ID, which a later retry keeps. */
    add(draft: Draft, send: (mutationId: string, signal: AbortSignal) => Promise<void>): void;
    retry(id: string): void;
    /** Takes a refused one out, answering its words. */
    take(id: string): Draft | undefined;
    /** Drops a refused one with all it holds. */
    discard(id: string): void;
    [Symbol.dispose](): void;
}

export function questOutboxCreate<Draft>(deps: {
    readonly idCreate: () => string;
    readonly changed: () => void;
    /** Told of one that is over: sent, dropped, or held at the end. What it holds can go. */
    readonly done?: (draft: Draft) => void;
}): QuestOutbox<Draft> {
    const life = new AbortController();
    const sends = new Map<string, (mutationId: string, signal: AbortSignal) => Promise<void>>();
    let held: readonly QuestSending<Draft>[] = [];
    const set = (next: readonly QuestSending<Draft>[]): void => {
        held = next;
        deps.changed();
    };
    const run = (id: string): void => {
        const send = sends.get(id);
        if (!send) return;
        void send(id, life.signal).then(
            () => {
                if (life.signal.aborted) return;
                const sent = held.find((one) => one.id === id);
                sends.delete(id);
                set(held.filter((one) => one.id !== id));
                if (sent) deps.done?.(sent.draft);
            },
            (error: unknown) => {
                if (life.signal.aborted) return;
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
    return {
        get: () => held,
        add(draft, send) {
            const id = deps.idCreate();
            sends.set(id, send);
            set([...held, { id, draft, at: Date.now(), error: null }]);
            run(id);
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
        [Symbol.dispose]() {
            life.abort();
            sends.clear();
            for (const one of held) deps.done?.(one.draft);
            held = [];
        },
    };
}
