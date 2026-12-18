import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { UserError } from "../types.js";

/*
 * Read receipts (docs/sidebar-folders-mentions-presence.md, 5.1-5.5): whether
 * the reader's own messages in one conversation were read, by its agent or by
 * people, and who read one of them. The server computes every state; this
 * store only asks it, and asks again when an event says something moved.
 */

/** The conversation whose receipts are asked for. */
export type HappyReceiptsConversation =
    | { readonly kind: "agent"; readonly agentId: string }
    | { readonly kind: "channel"; readonly channelId: string };

/**
 * `sent`: the server holds it. `agent`: the conversation's agent took it in and
 * no person read it. `people`: someone other than its author read it.
 */
export type HappyReceiptState = "sent" | "agent" | "people";

/** How receipts apply to the reader in one conversation, as the server resolved them. */
export interface HappyReceiptsPolicy {
    /** The server's and the conversation's switches: any state but `sent`. */
    readonly enabled: boolean;
    /** The conversation's own switch. */
    readonly conversation: boolean;
    /** Read times are kept and shown here. */
    readonly readTimes: boolean;
    readonly readTimesDays: number;
    /** The reader shares their own receipts. */
    readonly sendReceipts: boolean;
    /** The reader may change the conversation's switch. */
    readonly canChange: boolean;
}

export interface HappyMessageReceipt {
    readonly state: HappyReceiptState;
    /** When the agent took it in, where read times are kept. */
    readonly agentAt: number | null;
}

/** Who read one message, as its ticks' hover lists them. */
export interface HappyMessageReads {
    readonly state: HappyReceiptState;
    /** The agent's read, with its time where read times are kept. */
    readonly agent: { readonly at: number | null } | null;
    /** Earliest first where times are kept, at most 100. */
    readonly people: readonly { readonly userId: string; readonly at: number | null }[];
    /** How many people read it, up to 1,000. */
    readonly peopleCount: number;
}

export interface HappyReceiptsSnapshot {
    /** Absent until the server first answered. */
    readonly policy: HappyReceiptsPolicy | undefined;
    /** The state of each of the reader's messages on screen the server answered for. */
    readonly messages: ReadonlyMap<string, HappyMessageReceipt>;
    /**
     * The message whose readers were last asked for: `value` is absent while
     * the first answer is coming, and `missing` once the server says it is not
     * one the reader may see.
     */
    readonly reads:
        | {
              readonly messageId: string;
              readonly value?: HappyMessageReads;
              readonly missing?: true;
          }
        | undefined;
    /** The conversation's switch is on its way to the server. */
    readonly saving: boolean;
    /** Why the last change of the switch did not go through. */
    readonly failure?: UserError;
}

export interface HappyReceiptsStore {
    get(): HappyReceiptsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Says one of the reader's own messages is on screen, so its state is
     * asked for; the returned function says it left. Asking is batched, so
     * a whole screen of rows mounting asks once.
     */
    messageShow(messageId: string): () => void;
    /** Asks who read one message, each time its ticks are hovered, while receipts are on. */
    messageReadsOpen(messageId: string): void;
    /** Turns the conversation's receipts on or off, where the policy says the reader may. */
    conversationEnabledUpdate(enabled: boolean): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

const MESSAGES_NONE: ReadonlyMap<string, HappyMessageReceipt> = new Map();
/** The most messages one ask names, as the route takes them. */
const ASK_MOST = 100;
/** Seen moves and runs taking messages in ask again at most this often. */
const HINT_INTERVAL_MS = 2_000;
/** Rows mounting together are asked about together. */
const SHOW_BATCH_MS = 30;
/** A switch the server has not answered by then is given up, and the policy asked for again. */
const SWITCH_DEADLINE_MS = 10_000;
const EVENTS = [
    "receipts.updated",
    "receipts.reset",
    "conversation.seen",
    "messaging.seen.updated",
    "run.started",
    "run.boundary",
] as const;
const noop = () => undefined;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const numberOrNull = (value: unknown): number | null => (typeof value === "number" ? value : null);

function stateRead(value: unknown): HappyReceiptState | undefined {
    return value === "sent" || value === "agent" || value === "people" ? value : undefined;
}

function policyRead(value: unknown): HappyReceiptsPolicy | undefined {
    const policy = recordOf(value);
    if (
        typeof policy?.enabled !== "boolean" ||
        typeof policy.conversation !== "boolean" ||
        typeof policy.readTimes !== "boolean" ||
        typeof policy.readTimesDays !== "number" ||
        typeof policy.sendReceipts !== "boolean" ||
        typeof policy.canChange !== "boolean"
    )
        return undefined;
    return {
        enabled: policy.enabled,
        conversation: policy.conversation,
        readTimes: policy.readTimes,
        readTimesDays: policy.readTimesDays,
        sendReceipts: policy.sendReceipts,
        canChange: policy.canChange,
    };
}

function receiptsRead(
    value: unknown,
): { policy: HappyReceiptsPolicy; messages: Map<string, HappyMessageReceipt> } | undefined {
    const answer = recordOf(value);
    const policy = policyRead(answer?.receipts);
    if (policy === undefined || !Array.isArray(answer?.messages)) return undefined;
    const messages = new Map<string, HappyMessageReceipt>();
    for (const entry of answer.messages) {
        const message = recordOf(entry);
        const state = stateRead(message?.state);
        if (typeof message?.messageId !== "string" || state === undefined) continue;
        messages.set(message.messageId, { state, agentAt: numberOrNull(message.agentAt) });
    }
    return { policy, messages };
}

function readsRead(
    value: unknown,
): { policy: HappyReceiptsPolicy; reads: HappyMessageReads } | undefined {
    const answer = recordOf(value);
    const policy = policyRead(answer?.receipts);
    const state = stateRead(answer?.state);
    if (policy === undefined || state === undefined || !Array.isArray(answer?.people))
        return undefined;
    const agent = recordOf(answer.agent);
    const people = answer.people.flatMap((entry) => {
        const person = recordOf(entry);
        return typeof person?.userId === "string"
            ? [{ userId: person.userId, at: numberOrNull(person.at) }]
            : [];
    });
    return {
        policy,
        reads: {
            state,
            agent: agent === undefined ? null : { at: numberOrNull(agent.at) },
            people,
            peopleCount:
                typeof answer.peopleCount === "number" ? answer.peopleCount : people.length,
        },
    };
}

const policySame = (left: HappyReceiptsPolicy | undefined, right: HappyReceiptsPolicy): boolean =>
    left !== undefined &&
    left.enabled === right.enabled &&
    left.conversation === right.conversation &&
    left.readTimes === right.readTimes &&
    left.readTimesDays === right.readTimesDays &&
    left.sendReceipts === right.sendReceipts &&
    left.canChange === right.canChange;

/** A refusal saying the conversation or message is not the reader's to see. */
const unseen = (error: unknown): boolean =>
    error instanceof HappyCloudRequestRefusal && (error.status === 404 || error.status === 403);

/**
 * One conversation's read receipts, kept while something shows them.
 *
 * The constructor opens nothing. The first subscriber follows the events that
 * say receipts may have moved, each only a hint: `receipts.updated` for this
 * conversation and `receipts.reset` ask again at once, as does a reconnect;
 * a seen move here, or one of the reader's messages taken into a run, asks
 * again at most every two seconds. Only the reader's messages on screen are
 * asked about.
 */
export function happyReceiptsStoreCreate(deps: {
    readonly conversation: HappyReceiptsConversation;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
}): HappyReceiptsStore {
    const { conversation, request, sync } = deps;
    const base =
        conversation.kind === "agent"
            ? `v0/agents/${encodeURIComponent(conversation.agentId)}`
            : `v0/messaging/channels/${encodeURIComponent(conversation.channelId)}`;
    const listeners = new Set<() => void>();
    let snapshot: HappyReceiptsSnapshot = {
        policy: undefined,
        messages: MESSAGES_NONE,
        reads: undefined,
        saving: false,
    };
    /** The policy as the server last stated it. */
    let confirmed: HappyReceiptsPolicy | undefined;
    /** The conversation's switch as the reader set it, until the server answers. */
    let switching: boolean | undefined;
    /** The reader's messages on screen, each with how many rows show it, newest shown last. */
    const shown = new Map<string, number>();
    /** Shown again and not asked about since. */
    const fresh = new Set<string>();
    /**
     * Released by their last row in this turn: a row re-rendering releases and
     * shows again at once, which is not coming back, so leaving waits a microtask.
     */
    const leaving = new Set<string>();
    let following: AbortController | undefined;
    /** The signal of the subscription now following; an ask belongs to one. */
    let followSignal: AbortSignal | undefined;
    let askingFor: AbortSignal | undefined;
    let askAll = false;
    let askedAt = 0;
    let showTimer: ReturnType<typeof setTimeout> | undefined;
    let hintTimer: ReturnType<typeof setTimeout> | undefined;
    let readsAsk = 0;
    let switchAsk = 0;
    const life = new AbortController();

    const publish = (next: HappyReceiptsSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };

    /** The confirmed policy with the reader's unanswered switch laid over it, keeping its identity. */
    const policyShown = (): HappyReceiptsPolicy | undefined => {
        if (confirmed === undefined) return undefined;
        const next =
            switching === undefined || switching === confirmed.conversation
                ? confirmed
                : { ...confirmed, conversation: switching };
        return policySame(snapshot.policy, next) ? snapshot.policy : next;
    };

    /**
     * Takes a policy the server stated. Who may be named on a hover can have
     * changed with it, so a hover's answer held or on its way is dropped.
     */
    const policyAdopt = (policy: HappyReceiptsPolicy): boolean => {
        const changed = !policySame(confirmed, policy);
        confirmed = policy;
        if (changed) readsAsk += 1;
        return changed;
    };

    /** Forgets who read what: a reset, a switch, or a refusal may have changed it. */
    const readsDrop = (): void => {
        readsAsk += 1;
        if (snapshot.reads !== undefined) publish({ ...snapshot, reads: undefined });
    };

    /** Lays answered states over what is held, keeping each unchanged one's identity. */
    const messagesPublish = (
        asked: readonly string[],
        answered: ReadonlyMap<string, HappyMessageReceipt>,
        policy: HappyReceiptsPolicy,
    ): void => {
        let changed = false;
        const messages = new Map(snapshot.messages);
        // Rows that left are forgotten here rather than as they leave, so
        // scrolling publishes nothing.
        for (const id of messages.keys())
            if (!shown.has(id)) {
                messages.delete(id);
                changed = true;
            }
        for (const id of asked) {
            if (!shown.has(id)) continue;
            const before = messages.get(id);
            const after = answered.get(id);
            if (after === undefined) {
                if (before !== undefined) {
                    messages.delete(id);
                    changed = true;
                }
            } else if (before?.state !== after.state || before.agentAt !== after.agentAt) {
                messages.set(id, after);
                changed = true;
            }
        }
        const policyChanged = policyAdopt(policy);
        const kept = policyShown();
        if (!changed && !policyChanged && kept === snapshot.policy) return;
        publish({
            ...snapshot,
            policy: kept,
            messages: changed
                ? messages.size === 0
                    ? MESSAGES_NONE
                    : messages
                : snapshot.messages,
            ...(policyChanged ? { reads: undefined } : {}),
        });
    };

    /** The conversation is not the reader's to see: nothing about it is kept. */
    const unseenPublish = (): void => {
        confirmed = undefined;
        switching = undefined;
        readsAsk += 1;
        publish({ policy: undefined, messages: MESSAGES_NONE, reads: undefined, saving: false });
    };

    /** One ask for `ids` (or none, for the policy alone). */
    const askOnce = async (ids: readonly string[], signal: AbortSignal): Promise<void> => {
        const path =
            ids.length === 0
                ? `${base}/receipts`
                : `${base}/receipts?messageIds=${ids.map(encodeURIComponent).join(",")}`;
        const answer = await happyAgentSyncRead(
            signal,
            async () => {
                try {
                    return receiptsRead(await request("GET", path, undefined, undefined, signal));
                } catch (error) {
                    if (unseen(error)) return "unseen" as const;
                    // A server that wants message IDs refuses the policy alone: not
                    // worth asking again, and it keeps no switch to offer.
                    if (
                        ids.length === 0 &&
                        error instanceof HappyCloudRequestRefusal &&
                        error.status === 400
                    )
                        return undefined;
                    throw error;
                }
            },
            noop,
        );
        if (signal.aborted || answer === undefined) return;
        if (answer === "unseen") unseenPublish();
        else messagesPublish(ids, answer.messages, answer.policy);
    };

    /** Asks about every message on screen, or only the fresh ones, and again for every ask made meanwhile. */
    const ask = (): void => {
        const signal = followSignal;
        if (signal === undefined || signal.aborted || askingFor === signal) return;
        askingFor = signal;
        void (async () => {
            try {
                while (!signal.aborted && (askAll || fresh.size > 0)) {
                    const all = askAll;
                    askAll = false;
                    const ids = all ? [...shown.keys()] : [...fresh];
                    fresh.clear();
                    askedAt = Date.now();
                    const newest = ids.slice(-ASK_MOST * 4);
                    if (newest.length === 0) await askOnce([], signal);
                    for (let at = newest.length; at > 0; at -= ASK_MOST)
                        await askOnce(newest.slice(Math.max(0, at - ASK_MOST), at), signal);
                }
            } finally {
                if (askingFor === signal) askingFor = undefined;
            }
        })().catch(noop);
    };

    const askAllNow = (): void => {
        clearTimeout(hintTimer);
        hintTimer = undefined;
        askAll = true;
        ask();
    };

    /** A hint that something moved: asks again no sooner than two seconds after the last ask. */
    const askHinted = (): void => {
        if (hintTimer !== undefined) return;
        hintTimer = setTimeout(
            () => {
                hintTimer = undefined;
                askAll = true;
                ask();
            },
            Math.max(0, askedAt + HINT_INTERVAL_MS - Date.now()),
        );
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (signal.aborted) return;
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                readsDrop();
                askAllNow();
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) {
                    readsDrop();
                    askAllNow();
                }
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                const payload = recordOf(event.payload);
                const here =
                    conversation.kind === "agent"
                        ? payload?.agentId === conversation.agentId
                        : payload?.channelId === conversation.channelId;
                switch (event.type) {
                    case "receipts.reset":
                        readsDrop();
                        askAllNow();
                        break;
                    case "receipts.updated":
                        // An agent conversation's switch is its root's, which the
                        // event names: a subtask cannot tell its root's ID from
                        // here, so any agent conversation's switch asks again.
                        if (
                            conversation.kind === "agent"
                                ? typeof payload?.agentId === "string"
                                : here
                        ) {
                            readsDrop();
                            askAllNow();
                        }
                        break;
                    case "conversation.seen":
                    case "messaging.seen.updated":
                        if (here) askHinted();
                        break;
                    case "run.started":
                    case "run.boundary": {
                        const accepted = payload?.acceptedMessageIds;
                        if (
                            here &&
                            Array.isArray(accepted) &&
                            accepted.some((id) => typeof id === "string" && shown.has(id))
                        )
                            askHinted();
                        break;
                    }
                }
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
                followSignal = signal;
                // Following answers at once with a bootstrap or a reconcile,
                // which asks the first time.
                void followLoop(signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
                followSignal = undefined;
                clearTimeout(hintTimer);
                hintTimer = undefined;
                // Who read what may change while nobody watches, a reader's
                // sharing among it, so nothing of it is kept for the next look.
                readsDrop();
            };
        },
        messageShow(messageId) {
            if (life.signal.aborted) return noop;
            const count = shown.get(messageId) ?? 0;
            const staying = leaving.delete(messageId);
            // A row shown again moves to the newest end.
            shown.delete(messageId);
            shown.set(messageId, count + 1);
            // A row coming back keeps its last state on screen until the
            // server says what it is now.
            if (count === 0 && !staying) {
                fresh.add(messageId);
                if (showTimer === undefined)
                    showTimer = setTimeout(() => {
                        showTimer = undefined;
                        ask();
                    }, SHOW_BATCH_MS);
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                const left = (shown.get(messageId) ?? 1) - 1;
                if (left > 0) {
                    shown.set(messageId, left);
                    return;
                }
                shown.set(messageId, 0);
                leaving.add(messageId);
                queueMicrotask(() => {
                    if (!leaving.delete(messageId) || shown.get(messageId) !== 0) return;
                    shown.delete(messageId);
                    fresh.delete(messageId);
                });
            };
        },
        messageReadsOpen(messageId) {
            if (life.signal.aborted || snapshot.policy?.enabled !== true) return;
            const ticket = ++readsAsk;
            // Every hover waits for its own answer: names and times from an
            // earlier one may no longer be the reader's to see.
            if (snapshot.reads?.messageId !== messageId || snapshot.reads.value !== undefined)
                publish({ ...snapshot, reads: { messageId } });
            void (async () => {
                try {
                    const answer = readsRead(
                        await request(
                            "GET",
                            `${base}/messages/${encodeURIComponent(messageId)}/reads`,
                            undefined,
                            undefined,
                            life.signal,
                        ),
                    );
                    if (ticket !== readsAsk || answer === undefined) return;
                    // This answer was made under the policy it carries, so it
                    // stands even when that policy is news.
                    policyAdopt(answer.policy);
                    const receipt: HappyMessageReceipt = {
                        state: answer.reads.state,
                        agentAt: answer.reads.agent?.at ?? null,
                    };
                    const held = snapshot.messages.get(messageId);
                    const messages =
                        held === undefined ||
                        (held.state === receipt.state && held.agentAt === receipt.agentAt)
                            ? snapshot.messages
                            : new Map(snapshot.messages).set(messageId, receipt);
                    publish({
                        ...snapshot,
                        policy: policyShown(),
                        messages,
                        reads: { messageId, value: answer.reads },
                    });
                } catch (error) {
                    if (ticket !== readsAsk) return;
                    if (unseen(error))
                        publish({ ...snapshot, reads: { messageId, missing: true } });
                }
            })().catch(noop);
        },
        conversationEnabledUpdate(enabled) {
            const policy = snapshot.policy;
            if (life.signal.aborted || policy === undefined || !policy.canChange) return;
            if (policy.conversation === enabled && !snapshot.saving) return;
            const ticket = ++switchAsk;
            switching = enabled;
            const { failure: _cleared, ...rest } = snapshot;
            publish({ ...rest, policy: policyShown(), saving: true });
            const mutationId = deps.idCreate();
            const signal = AbortSignal.any([life.signal, AbortSignal.timeout(SWITCH_DEADLINE_MS)]);
            void (async () => {
                try {
                    const answer = recordOf(
                        await request(
                            "PUT",
                            `${base}/receipts`,
                            { enabled, mutationId },
                            undefined,
                            signal,
                        ),
                    );
                    if (ticket !== switchAsk || life.signal.aborted) return;
                    switching = undefined;
                    const next = policyRead(answer?.receipts);
                    const changed = next !== undefined && policyAdopt(next);
                    publish({
                        ...snapshot,
                        policy: policyShown(),
                        saving: false,
                        ...(changed ? { reads: undefined } : {}),
                    });
                } catch (error) {
                    if (ticket !== switchAsk || life.signal.aborted) return;
                    // Whatever the server holds now, not the policy from before
                    // the switch, is what the next ask brings back.
                    switching = undefined;
                    publish({
                        ...snapshot,
                        policy: policyShown(),
                        saving: false,
                        failure: happyAgentUserError(error),
                    });
                }
                askAllNow();
            })().catch(noop);
        },
        failureDismiss() {
            if (snapshot.failure === undefined) return;
            const { failure: _cleared, ...rest } = snapshot;
            publish(rest);
        },
        [Symbol.dispose]() {
            life.abort();
            following = undefined;
            followSignal = undefined;
            clearTimeout(showTimer);
            clearTimeout(hintTimer);
            listeners.clear();
            shown.clear();
            fresh.clear();
            leaving.clear();
        },
    };
}
