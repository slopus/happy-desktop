import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/**
 * One account of a Happy Cloud connection, as a chat names it. A private
 * account's `label` is null, as the chat never stores it, except where the
 * chat's own account is read back by its owner.
 */
export interface HappyAgentCloudChatAccount {
    readonly vendor: string;
    /** The credential's ID, as `/v0/cloud/providers` lists it. */
    readonly credentialId: string;
    readonly label: string | null;
    readonly private: boolean;
    /** Who owns a private account; null for a team account. */
    readonly ownerUserId: string | null;
}

/** Why a chat left an account, or could not move to one. */
export type HappyAgentCloudAccountReason =
    | "usage_limit"
    | "rate_limited"
    | "signed_out"
    | "disabled"
    | "removed"
    | "not_allowed"
    | "requested";

/** The plan window a usage limit was hit in. */
export type HappyAgentCloudAccountWindow = "session" | "weekly" | "fableWeekly" | "monthly";

interface HappyAgentCloudAccountNoticeBase {
    readonly reason: HappyAgentCloudAccountReason;
    /** Set only for a usage limit whose reading named its window. */
    readonly window: HappyAgentCloudAccountWindow | null;
    /** When a usage or rate limit lifts, in milliseconds. */
    readonly until: number | null;
    /** When it happened, in milliseconds. */
    readonly at: number;
}

/**
 * A chat's account changed under it, or a requested change could not be made,
 * as the service message the cluster writes before the answer says.
 */
export type HappyAgentCloudAccountNotice =
    | (HappyAgentCloudAccountNoticeBase & {
          readonly kind: "account_switched";
          readonly from: HappyAgentCloudChatAccount;
          readonly to: HappyAgentCloudChatAccount;
      })
    | (HappyAgentCloudAccountNoticeBase & {
          readonly kind: "account_unavailable";
          /** The account asked for, which could not serve. */
          readonly account: HappyAgentCloudChatAccount;
          /** The account the chat stayed on. */
          readonly current: HappyAgentCloudChatAccount;
      });

/** What `GET /v0/agents/:agentId/account` says a chat runs on, and what it was asked to move to. */
export interface HappyAgentCloudChatAccountState {
    /** Null before the chat's first turn. */
    readonly current: {
        readonly connectionId: string;
        readonly modelId: string;
        /** Null on an operator connection, which has no accounts. */
        readonly account: HappyAgentCloudChatAccount | null;
    } | null;
    /** Taken at the chat's next exchange on that connection, then cleared. */
    readonly requested: HappyAgentCloudAccountTarget | null;
}

/** An account to move a chat to: a credential of a connection, as the providers list names it. */
export interface HappyAgentCloudAccountTarget {
    readonly connectionId: string;
    readonly vendor: string;
    readonly credentialId: string;
}

export interface HappyAgentCloudChatAccountSnapshot extends HappyAgentCloudChatAccountState {
    /** `unsupported` is a cluster without account pinning, where nothing here can be picked. */
    readonly status: "loading" | "ready" | "unsupported";
    /** Why the last read or request failed; what was read before stays. */
    readonly error?: UserError;
}

/**
 * One cloud chat's account: read while something shows it and read again as
 * its turns start, end and leave notices. A request moves the chat at its next
 * exchange; withdrawing one leaves it where it is.
 */
export interface HappyAgentCloudChatAccountStore {
    get(): HappyAgentCloudChatAccountSnapshot;
    subscribe(listener: () => void): () => void;
    /** Asks for the chat to move to `target` at its next exchange. Failure lands in `error`. */
    accountRequest(target: HappyAgentCloudAccountTarget): void;
    /** Withdraws the request, so the chat stays on its account. */
    accountRequestWithdraw(): void;
    [Symbol.dispose](): void;
}

const REASONS: ReadonlySet<string> = new Set<HappyAgentCloudAccountReason>([
    "usage_limit",
    "rate_limited",
    "signed_out",
    "disabled",
    "removed",
    "not_allowed",
    "requested",
]);
const WINDOWS: ReadonlySet<string> = new Set<HappyAgentCloudAccountWindow>([
    "session",
    "weekly",
    "fableWeekly",
    "monthly",
]);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value !== "" ? value : null;
}

function numberOrNull(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function happyAgentCloudChatAccountRead(
    value: unknown,
): HappyAgentCloudChatAccount | undefined {
    const entry = recordOf(value);
    const vendor = textOrNull(entry?.vendor);
    const credentialId = textOrNull(entry?.credentialId);
    if (!entry || vendor === null || credentialId === null) return undefined;
    return {
        vendor,
        credentialId,
        label: textOrNull(entry.label),
        private: entry.private === true,
        ownerUserId: textOrNull(entry.ownerUserId),
    };
}

/**
 * A service message's `notice` when it is about the chat's account. The
 * protocol package types a notice by its kind alone, so its fields are read
 * here; one this build cannot read is not an account notice.
 */
export function happyAgentCloudAccountNoticeRead(
    value: unknown,
): HappyAgentCloudAccountNotice | undefined {
    const notice = recordOf(value);
    const at = numberOrNull(notice?.at);
    if (!notice || at === null || typeof notice.reason !== "string" || !REASONS.has(notice.reason))
        return undefined;
    const base: HappyAgentCloudAccountNoticeBase = {
        reason: notice.reason as HappyAgentCloudAccountReason,
        window:
            typeof notice.window === "string" && WINDOWS.has(notice.window)
                ? (notice.window as HappyAgentCloudAccountWindow)
                : null,
        until: numberOrNull(notice.until),
        at,
    };
    if (notice.kind === "account_switched") {
        const from = happyAgentCloudChatAccountRead(notice.from);
        const to = happyAgentCloudChatAccountRead(notice.to);
        return from && to ? { ...base, kind: "account_switched", from, to } : undefined;
    }
    if (notice.kind === "account_unavailable") {
        const account = happyAgentCloudChatAccountRead(notice.account);
        const current = happyAgentCloudChatAccountRead(notice.current);
        return account && current
            ? { ...base, kind: "account_unavailable", account, current }
            : undefined;
    }
    return undefined;
}

function stateRead(value: unknown): HappyAgentCloudChatAccountState {
    const answer = recordOf(value);
    const current = recordOf(answer?.current);
    const requested = recordOf(answer?.requested);
    const connectionId = textOrNull(current?.connectionId);
    const target = {
        connectionId: textOrNull(requested?.connectionId),
        vendor: textOrNull(requested?.vendor),
        credentialId: textOrNull(requested?.credentialId),
    };
    return {
        current:
            current && connectionId !== null
                ? {
                      connectionId,
                      modelId: textOrNull(current.modelId) ?? "",
                      account: happyAgentCloudChatAccountRead(current.account) ?? null,
                  }
                : null,
        requested:
            target.connectionId !== null && target.vendor !== null && target.credentialId !== null
                ? {
                      connectionId: target.connectionId,
                      vendor: target.vendor,
                      credentialId: target.credentialId,
                  }
                : null,
    };
}

const LOADING: HappyAgentCloudChatAccountSnapshot = {
    status: "loading",
    current: null,
    requested: null,
};
const UNSUPPORTED: HappyAgentCloudChatAccountSnapshot = {
    status: "unsupported",
    current: null,
    requested: null,
};
const RETRY_MS = 5_000;
/** A chat's account is decided as a turn starts, and a switch leaves a message before the answer. */
const ACCOUNT_EVENTS = ["run.started", "run.finished", "message.created"] as const;

export function happyAgentCloudChatAccountStoreCreate(deps: {
    readonly agentId: string;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyAgentCloudChatAccountStore {
    const store = createStore<HappyAgentCloudChatAccountSnapshot>(() => LOADING);
    const path = `v0/agents/${encodeURIComponent(deps.agentId)}/account`;
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let follow: AbortController | undefined;
    /** Requests go one after another, so the last one asked for is the one that stays. */
    let mutations: Promise<void> = Promise.resolve();
    let mutating = 0;
    /** Counts requests sent and settled, so a read tells whether one crossed it. */
    let crossings = 0;
    /** A read was let go for crossing a request: another follows once none is out. */
    let readOwed = false;
    /** What the server last said was requested, which a refused request falls back to. */
    let confirmed: HappyAgentCloudAccountTarget | null = null;
    /** Why the last request failed, kept through the read that follows it. */
    let failure: UserError | undefined;

    const adopt = (answer: unknown): void => {
        if (disposed) return;
        const state = stateRead(answer);
        confirmed = state.requested;
        store.setState({ status: "ready", ...state, ...(failure ? { error: failure } : {}) }, true);
        failure = undefined;
    };

    const read = async (): Promise<void> => {
        const before = crossings;
        let answer: unknown;
        try {
            answer = await deps.request("GET", path);
        } catch (error) {
            // A cluster from before account pinning has no such route.
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                if (!disposed) store.setState(UNSUPPORTED, true);
                return;
            }
            throw error;
        }
        // A request answered after this read was sent says more than it does.
        if (before === crossings && mutating === 0) adopt(answer);
        else if (mutating === 0) readAgain = true;
        else readOwed = true;
    };

    function load(hint = true): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            if (hint) readAgain = true;
            return;
        }
        if (retry !== undefined) clearTimeout(retry);
        retry = undefined;
        reading = true;
        readAgain = false;
        void read()
            .catch((error: unknown) => {
                if (disposed) return;
                store.setState({ error: happyAgentUserError(error) });
                retry ??= setTimeout(() => {
                    retry = undefined;
                    load();
                }, RETRY_MS);
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    }

    const followStart = (): void => {
        if (follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: [...ACCOUNT_EVENTS],
            })) {
                if (input.kind !== "update") continue;
                const update = input.update;
                // Events are hints: this chat's own say its account may have moved, and it is read again.
                if (update.kind === "state_lost") load();
                else if (
                    update.kind === "event" &&
                    "agentId" in update.event.payload &&
                    update.event.payload.agentId === deps.agentId
                )
                    load();
            }
        })().catch(() => undefined);
    };

    const mutate = (
        optimistic: HappyAgentCloudAccountTarget | null,
        send: () => Promise<unknown>,
    ): void => {
        if (disposed) return;
        const before = store.getState();
        const { error: _cleared, ...rest } = before;
        store.setState({ ...rest, requested: optimistic }, true);
        failure = undefined;
        mutating += 1;
        crossings += 1;
        mutations = mutations.then(async () => {
            try {
                const answer = await send();
                // A later request still out is what shows, so only what was taken is noted.
                if (recordOf(answer) && mutating === 1) adopt(answer);
                else {
                    confirmed = optimistic;
                    // DELETE may answer with nothing; the next read then says where the chat is.
                    readOwed = true;
                }
            } catch (error) {
                if (disposed) return;
                const now = store.getState();
                // The server may have taken it before the answer was lost.
                readOwed = true;
                failure = happyAgentUserError(error);
                store.setState({
                    // Only the request this one set is taken back; a later one stays.
                    ...(now.requested === optimistic ? { requested: confirmed } : {}),
                    error: failure,
                });
            } finally {
                mutating -= 1;
                crossings += 1;
                if (mutating === 0 && readOwed) {
                    readOwed = false;
                    load();
                }
            }
        });
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                followStart();
                // Subscribing during React's commit never publishes synchronously.
                queueMicrotask(() => load(false));
            }
            return () => {
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size > 0) return;
                follow?.abort();
                follow = undefined;
                if (retry !== undefined) clearTimeout(retry);
                retry = undefined;
            };
        },
        accountRequest(target) {
            if (store.getState().status !== "ready") return;
            const optimistic = { ...target };
            mutate(optimistic, () => deps.request("PUT", path, optimistic));
        },
        accountRequestWithdraw() {
            if (store.getState().status !== "ready") return;
            mutate(null, () => deps.request("DELETE", path));
        },
        [Symbol.dispose]() {
            disposed = true;
            follow?.abort();
            follow = undefined;
            if (retry !== undefined) clearTimeout(retry);
            retry = undefined;
            listeners.clear();
        },
    };
}
