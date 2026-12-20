import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { UserError } from "../types.js";
import { t } from "happy-desktop-i18n";

/*
 * The messages pinned in one conversation, an agent's or a channel's, shared
 * by everyone who sees it, in their own order (API.md, "Pinned messages").
 */

/** The conversation pins belong to. */
export type HappyMessagePinsConversation =
    | { readonly kind: "agent"; readonly agentId: string }
    | { readonly kind: "channel"; readonly channelId: string };

/** One pinned message, as it was when pinned. */
export interface HappyMessagePin {
    readonly messageId: string;
    readonly pinnedBy: { readonly kind: "user" | "agent"; readonly id: string };
    readonly pinnedAt: number;
    readonly preview: {
        readonly authorKind: "user" | "agent";
        readonly authorId: string | null;
        /** Its first 200 characters. */
        readonly text: string;
        readonly createdAt: number;
    };
}

export interface HappyMessagePinsSnapshot {
    readonly status: "loading" | "ready" | "missing";
    /**
     * The server's pins in their order, with the reader's own changes not yet
     * answered laid over them: an unpin or a move at once, a new pin once
     * the server holds what it shows.
     */
    readonly pins: readonly HappyMessagePin[];
    /** Every message shown pinned, a new pin of the reader's included from the moment it is asked for. */
    readonly pinned: ReadonlySet<string>;
    /** The last change the server refused or could not be reached for, until dismissed. */
    readonly failure?: UserError;
}

export interface HappyMessagePinsStore {
    get(): HappyMessagePinsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Pins the message first, or leaves it where it is when it already is. */
    messagePin(messageId: string): void;
    messageUnpin(messageId: string): void;
    /** Moves a pinned message right after another pin, or first for `null`. */
    pinMove(messageId: string, afterMessageId: string | null): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

type PinOp =
    | { readonly kind: "pin"; readonly messageId: string }
    | { readonly kind: "unpin"; readonly messageId: string }
    | { readonly kind: "move"; readonly messageId: string; readonly after: string | null };

interface Queued {
    readonly op: PinOp;
    readonly mutationId: string;
}

const PINS_NONE: readonly HappyMessagePin[] = [];
const PINNED_NONE: ReadonlySet<string> = new Set();
const RETRIES = 3;
const EVENTS = ["conversation.pins.updated", "message.deleted"] as const;
const noop = () => undefined;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function pinRead(value: unknown): HappyMessagePin | undefined {
    const pin = recordOf(value);
    const by = recordOf(pin?.pinnedBy);
    const preview = recordOf(pin?.preview);
    if (
        typeof pin?.messageId !== "string" ||
        typeof pin.pinnedAt !== "number" ||
        (by?.kind !== "user" && by?.kind !== "agent") ||
        typeof by.id !== "string" ||
        (preview?.authorKind !== "user" && preview?.authorKind !== "agent") ||
        (preview.authorId !== null && typeof preview.authorId !== "string") ||
        typeof preview.text !== "string" ||
        typeof preview.createdAt !== "number"
    )
        return undefined;
    return {
        messageId: pin.messageId,
        pinnedBy: { kind: by.kind, id: by.id },
        pinnedAt: pin.pinnedAt,
        preview: {
            authorKind: preview.authorKind,
            authorId: preview.authorId,
            text: preview.text,
            createdAt: preview.createdAt,
        },
    };
}

/** `{ pins, pinsRevision }`, as a read or an answer carries it. */
export function happyMessagePinsRead(
    value: unknown,
): { readonly pins: readonly HappyMessagePin[]; readonly revision: number } | undefined {
    const record = recordOf(value);
    if (!Array.isArray(record?.pins) || typeof record.pinsRevision !== "number") return undefined;
    return {
        pins: record.pins.flatMap((entry) => {
            const pin = pinRead(entry);
            return pin === undefined ? [] : [pin];
        }),
        revision: record.pinsRevision,
    };
}

function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(finish, milliseconds);
        signal.addEventListener("abort", finish, { once: true });
        function finish(): void {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        }
    });
}

/**
 * One conversation's pins, kept live while something shows them.
 *
 * The constructor opens nothing. The first subscriber reads the pins and
 * follows `conversation.pins.updated`, an invalidation read again whenever it
 * names a newer revision; a deleted message of an agent conversation, whose
 * pin goes without one, is let go of at once. Changes apply at once and are
 * sent one at a time in the order they were made, each under one mutation ID
 * for all its attempts; an answer's revision settles them.
 */
export function happyMessagePinsStoreCreate(deps: {
    readonly conversation: HappyMessagePinsConversation;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
}): HappyMessagePinsStore {
    const { conversation, request, sync } = deps;
    const base =
        conversation.kind === "agent"
            ? `v0/agents/${encodeURIComponent(conversation.agentId)}`
            : `v0/messaging/channels/${encodeURIComponent(conversation.channelId)}`;
    const listeners = new Set<() => void>();
    let confirmed: { pins: readonly HappyMessagePin[]; revision: number } | undefined;
    /** The newest revision the server announced; a read goes on until it holds it. */
    let announced = 0;
    /** One more read was asked for, without a revision to wait for. */
    let refresh = false;
    /** Messages seen deleted, whose pins went without an event. */
    const gone = new Set<string>();
    let queue: Queued[] = [];
    let writing = false;
    /** The read under way, by the subscription it serves. */
    let reading: AbortSignal | undefined;
    let following: AbortController | undefined;
    const life = new AbortController();
    let snapshot: HappyMessagePinsSnapshot = {
        status: "loading",
        pins: PINS_NONE,
        pinned: PINNED_NONE,
    };

    const shownOf = (): Pick<HappyMessagePinsSnapshot, "pins" | "pinned"> => {
        let pins = (confirmed?.pins ?? PINS_NONE).filter((pin) => !gone.has(pin.messageId));
        const pinned = new Set(pins.map((pin) => pin.messageId));
        for (const { op } of queue) {
            const at = pins.findIndex((pin) => pin.messageId === op.messageId);
            if (op.kind === "pin") pinned.add(op.messageId);
            else if (op.kind === "unpin") {
                pinned.delete(op.messageId);
                if (at !== -1) pins = pins.filter((_, index) => index !== at);
            } else if (at !== -1) {
                const moved = pins[at]!;
                const rest = pins.filter((_, index) => index !== at);
                const after =
                    op.after === null ? -1 : rest.findIndex((pin) => pin.messageId === op.after);
                if (op.after === null || after !== -1)
                    pins = [...rest.slice(0, after + 1), moved, ...rest.slice(after + 1)];
            }
        }
        for (const messageId of gone) pinned.delete(messageId);
        // Unchanged, the snapshot keeps its lists, so nothing that shows them redraws.
        const samePins =
            pins.length === snapshot.pins.length &&
            pins.every((pin, index) => pin === snapshot.pins[index]);
        const samePinned =
            pinned.size === snapshot.pinned.size &&
            [...pinned].every((id) => snapshot.pinned.has(id));
        return {
            pins: samePins ? snapshot.pins : pins.length === 0 ? PINS_NONE : pins,
            pinned: samePinned ? snapshot.pinned : pinned.size === 0 ? PINNED_NONE : pinned,
        };
    };

    const publish = (next: Partial<HappyMessagePinsSnapshot> = {}): void => {
        const merged = { ...snapshot, ...next };
        snapshot = { ...merged, ...shownOf() };
        for (const listener of listeners) listener();
    };

    const adopt = (held: { pins: readonly HappyMessagePin[]; revision: number }): void => {
        if (confirmed !== undefined && held.revision < confirmed.revision) return;
        // A pin unchanged keeps its identity.
        const before = new Map((confirmed?.pins ?? PINS_NONE).map((pin) => [pin.messageId, pin]));
        const pins = held.pins.map((pin) => {
            const was = before.get(pin.messageId);
            return was !== undefined &&
                was.pinnedAt === pin.pinnedAt &&
                was.preview.text === pin.preview.text
                ? was
                : pin;
        });
        confirmed = { pins, revision: held.revision };
    };

    const missing = (): void => {
        confirmed = undefined;
        queue = [];
        publish({ status: "missing" });
    };

    /** Reads the pins once more, and on until they hold the newest revision announced. */
    const reread = (signal: AbortSignal): void => {
        refresh = true;
        if (reading === signal) return;
        // A read left from an earlier subscription ends on its own abort.
        reading = signal;
        void (async () => {
            let wait = 1_000;
            try {
                do {
                    refresh = false;
                    const before = confirmed?.revision ?? -1;
                    const held = await happyAgentSyncRead(
                        signal,
                        async () => {
                            try {
                                return happyMessagePinsRead(
                                    await request(
                                        "GET",
                                        `${base}/pins`,
                                        undefined,
                                        undefined,
                                        signal,
                                    ),
                                );
                            } catch (error) {
                                if (
                                    error instanceof HappyCloudRequestRefusal &&
                                    (error.status === 404 || error.status === 403)
                                )
                                    return null;
                                throw error;
                            }
                        },
                        noop,
                    );
                    if (signal.aborted) return;
                    if (held === null) return missing();
                    if (held !== undefined) adopt(held);
                    publish({ status: "ready" });
                    // A read from before the change announced: once more, a little later.
                    if (
                        (confirmed?.revision ?? -1) <= before &&
                        (confirmed?.revision ?? 0) < announced
                    ) {
                        await pause(wait, signal);
                        wait = Math.min(wait * 2, 30_000);
                    }
                } while (!signal.aborted && (refresh || (confirmed?.revision ?? 0) < announced));
            } finally {
                if (reading === signal) reading = undefined;
            }
        })().catch(noop);
    };

    /**
     * A change about a deleted message, or a move whose pin or anchor is no
     * longer pinned: sent, a move would pin again what someone unpinned.
     */
    const stale = (op: PinOp): boolean => {
        if (gone.has(op.messageId)) return true;
        if (op.kind !== "move") return false;
        const held = new Set((confirmed?.pins ?? PINS_NONE).map((pin) => pin.messageId));
        return (
            !held.has(op.messageId) ||
            (op.after !== null && (!held.has(op.after) || gone.has(op.after)))
        );
    };

    const pathOf = (op: PinOp): string =>
        `${base}/messages/${encodeURIComponent(op.messageId)}/${op.kind === "unpin" ? "unpin" : "pin"}`;

    const bodyOf = (op: PinOp, mutationId: string): Record<string, unknown> =>
        op.kind === "move" ? { afterMessageId: op.after, mutationId } : { mutationId };

    /** One read of the pins, held as any read is; false when it fails. */
    const readOnce = async (signal: AbortSignal): Promise<boolean> => {
        try {
            const held = happyMessagePinsRead(
                await request("GET", `${base}/pins`, undefined, undefined, signal),
            );
            if (held !== undefined) adopt(held);
            return held !== undefined;
        } catch {
            return false;
        }
    };

    /** Sends the queued changes one at a time, in the order they were made. */
    const write = async (): Promise<void> => {
        if (writing) return;
        writing = true;
        try {
            while (queue.length > 0 && !life.signal.aborted) {
                const head = queue[0]!;
                let answer: unknown;
                let failure: unknown;
                let skipped = false;
                for (let attempt = 0; ; attempt += 1) {
                    // Each attempt is sent against the pins as they are now: after
                    // a failure they are read first, and a move whose pin or
                    // anchor went meanwhile is let go rather than sent again.
                    if (attempt > 0) {
                        // Not sent again without knowing the pins it would land on.
                        const read = await readOnce(life.signal);
                        if (life.signal.aborted) return;
                        if (!read) break;
                    }
                    if (stale(head.op)) {
                        skipped = true;
                        break;
                    }
                    try {
                        answer = await request(
                            "POST",
                            pathOf(head.op),
                            bodyOf(head.op, head.mutationId),
                        );
                        failure = undefined;
                        break;
                    } catch (error) {
                        failure = error;
                        if (error instanceof HappyCloudRequestRefusal || attempt + 1 >= RETRIES)
                            break;
                        await pause(500 * 2 ** attempt, life.signal);
                        if (life.signal.aborted) return;
                    }
                }
                if (life.signal.aborted) return;
                if (skipped) {
                    queue = queue.filter((entry) => entry !== head);
                    publish();
                    continue;
                }
                const held = happyMessagePinsRead(answer);
                if (held !== undefined) adopt(held);
                queue = queue.filter((entry) => entry !== head);
                if (failure !== undefined) {
                    publish({ failure: happyAgentUserError(failure) });
                    // What the server holds after a change it did not answer is read again.
                    if (!(failure instanceof HappyCloudRequestRefusal) && following !== undefined)
                        reread(following.signal);
                } else publish();
            }
        } finally {
            writing = false;
        }
    };

    const enqueue = (op: PinOp): void => {
        if (life.signal.aborted || snapshot.status === "missing") return;
        queue = [...queue, { op, mutationId: deps.idCreate() }];
        const { failure: _failure, ...rest } = snapshot;
        snapshot = rest;
        publish();
        void write();
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                reread(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) reread(signal);
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                const payload = recordOf(event.payload);
                const named =
                    conversation.kind === "agent"
                        ? payload?.agentId === conversation.agentId
                        : payload?.channelId === conversation.channelId;
                if (!named) continue;
                if (event.type === "message.deleted") {
                    if (typeof payload?.messageId !== "string") continue;
                    gone.add(payload.messageId);
                    const before = queue.length;
                    // Changes still queued about it are let go; the one being sent settles itself.
                    const id = payload.messageId;
                    queue = queue.filter(
                        ({ op }, index) =>
                            (index === 0 && writing) ||
                            (op.messageId !== id && (op.kind !== "move" || op.after !== id)),
                    );
                    if (snapshot.pinned.has(payload.messageId) || queue.length !== before)
                        publish();
                    continue;
                }
                if (typeof payload?.revision !== "number") continue;
                if (payload.revision <= (confirmed?.revision ?? -1)) continue;
                announced = Math.max(announced, payload.revision);
                reread(signal);
            }
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (following === undefined) {
                following = new AbortController();
                const signal = AbortSignal.any([following.signal, life.signal]);
                reread(signal);
                void followLoop(signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
            };
        },
        messagePin(messageId) {
            if (snapshot.pinned.has(messageId)) return;
            if (snapshot.pinned.size >= HAPPY_MESSAGE_PINS_LIMIT) {
                publish({ failure: happyMessagePinsLimitError() });
                return;
            }
            enqueue({ kind: "pin", messageId });
        },
        messageUnpin(messageId) {
            if (!snapshot.pinned.has(messageId)) return;
            enqueue({ kind: "unpin", messageId });
        },
        pinMove(messageId, afterMessageId) {
            if (messageId === afterMessageId) return;
            enqueue({ kind: "move", messageId, after: afterMessageId });
        },
        failureDismiss() {
            if (snapshot.failure === undefined) return;
            const { failure: _failure, ...rest } = snapshot;
            snapshot = rest;
            publish();
        },
        [Symbol.dispose]() {
            life.abort();
            following = undefined;
            listeners.clear();
            queue = [];
        },
    };
}

/** The pin limit the server holds every conversation to, said before a pin is sent. */
export const HAPPY_MESSAGE_PINS_LIMIT = 50;
export const happyMessagePinsLimitError = (): UserError =>
    new UserError(t().desktop.pins.limitReached({ limit: HAPPY_MESSAGE_PINS_LIMIT }));
