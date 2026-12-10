import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/** What a credential found on this computer is: how the server stores it. */
export type HappyAgentInferenceDiscoveryKind = "api_key" | "oauth_token" | "oauth" | "aws_keys";

/** What became of one credential the server found on this computer. */
export type HappyAgentInferenceDiscoveryResult =
    /** Checked and kept as one of the reader's own connections. */
    | { readonly kind: "configured" }
    /** The reader already had it. */
    | { readonly kind: "duplicate" }
    | { readonly kind: "checking" }
    /**
     * A subscription's sign-in, which only an explicit "use" takes over: the
     * server then holds its only live sign-in, so the vendor's own tool on
     * this computer signs out.
     */
    | { readonly kind: "available"; readonly reason: string }
    | { readonly kind: "failed"; readonly message: string }
    | { readonly kind: "unsupported"; readonly reason: string };

/** One credential found on this computer. Never its secret. */
export interface HappyAgentInferenceDiscoveryItem {
    /** Stable across runs: from its vendor, kind and source. */
    readonly id: string;
    /** The provider, as the runner names its vendor: `claude-code`, `codex`, `openai`, … */
    readonly provider: string;
    /** The provider's display name, such as "Claude". */
    readonly providerName: string;
    readonly kind: HappyAgentInferenceDiscoveryKind;
    /** What it is, such as "Claude subscription" or `OPENAI_API_KEY`. */
    readonly label: string;
    /** The account it signs in as, when its vendor's files say. */
    readonly account: string | null;
    /** Where it was found, such as `~/.codex/auth.json`. */
    readonly source: string;
    readonly result: HappyAgentInferenceDiscoveryResult;
}

/**
 * The server's search of this computer for AI sign-ins.
 *
 * - `unknown`: not read yet, or no computer to read it for.
 * - `unavailable`: the server does not search computers.
 * - `none`: never searched, or the reader opted out.
 * - `waiting`: allowed, and waiting for this computer to come online.
 */
export type HappyAgentInferenceDiscoveryStatus =
    | "unknown"
    | "unavailable"
    | "none"
    | "waiting"
    | "running"
    | "done"
    | "failed";

export interface HappyAgentInferenceDiscoverySnapshot {
    readonly status: HappyAgentInferenceDiscoveryStatus;
    /**
     * Whether the reader lets this server search this computer: their choice
     * for setup before it joined, the server's word once read.
     */
    readonly consent: boolean;
    /** A consent change was sent and the server has not answered yet. */
    readonly consentUpdating: boolean;
    /** Why the last consent change failed. */
    readonly consentError?: string;
    readonly items: readonly HappyAgentInferenceDiscoveryItem[];
    /** Sign-ins the reader asked to use, until the server answers. */
    readonly adopting: ReadonlySet<string>;
    /** A new search was asked for and the server has not answered yet. */
    readonly starting: boolean;
    /** Why the search, or the last request about it, failed. */
    readonly error?: string;
}

/**
 * The server's search of one computer of the reader's for AI sign-ins, what
 * it kept, and the reader's consent to it, which only the server holds. Read while a surface shows it, again on each
 * `computers.inference_discovery.updated` hint, and every few seconds while
 * the search goes on, for a server that sends no hint. A store per connection.
 */
export interface HappyAgentInferenceDiscoveryStore {
    get(): HappyAgentInferenceDiscoverySnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Allows or stops the search. Before this computer joined it is the
     * choice setup sends with the join token; after, the server is told.
     */
    consentUpdate(value: boolean): void;
    /** Searches this computer again now; the request is the reader's consent. */
    discoveryStart(): void;
    /** Takes over a sign-in the search listed as available. */
    itemAdopt(itemId: string): void;
}

/** The owner's side: which computer it reads, and change hints. */
export interface HappyAgentInferenceDiscoveryOwner extends HappyAgentInferenceDiscoveryStore {
    /** The computer this app runs as on the server, once it joined; `undefined` before. */
    computerUpdate(computerId: string | undefined): void;
    /** The server said this computer's search changed: it is read again. */
    discoveryChanged(): void;
    [Symbol.dispose](): void;
}

const POLL_INTERVAL_MS = 5_000;
const STATUSES = ["none", "waiting", "running", "done", "failed"] as const;
const KINDS: readonly HappyAgentInferenceDiscoveryKind[] = [
    "api_key",
    "oauth_token",
    "oauth",
    "aws_keys",
];

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOf(value: unknown): string {
    return typeof value === "string" ? value : "";
}

function resultRead(value: unknown): HappyAgentInferenceDiscoveryResult | undefined {
    const result = recordOf(value);
    switch (result?.kind) {
        case "configured":
        case "duplicate":
        case "checking":
            return { kind: result.kind };
        case "available":
            return { kind: "available", reason: textOf(result.reason) };
        case "failed":
            return {
                kind: "failed",
                message: textOf(result.message) || "It didn't pass its check.",
            };
        case "unsupported":
            return {
                kind: "unsupported",
                reason: textOf(result.reason) || "Happy Cloud can't use it yet.",
            };
        default:
            return undefined;
    }
}

function itemRead(value: unknown): HappyAgentInferenceDiscoveryItem | undefined {
    const item = recordOf(value);
    const id = textOf(item?.id);
    const kind = KINDS.find((entry) => entry === item?.kind);
    const result = resultRead(item?.result);
    if (!item || id === "" || !kind || !result) return undefined;
    return {
        id,
        provider: textOf(item.provider),
        providerName: textOf(item.providerName) || textOf(item.provider),
        kind,
        label: textOf(item.label),
        account: textOf(item.account) || null,
        source: textOf(item.source),
        result,
    };
}

/** Why a look failed, by the server's `error.code`; any other code shows its message. */
const RUN_FAILURES: ReadonlyMap<string, string> = new Map([
    ["outdated", "Happy's runner here is too old to look. It updates by itself; try again later."],
    ["forbidden", "Your role on this server can't add AI connections."],
    ["timed_out", "This computer took too long to answer."],
    ["unavailable", "This computer couldn't be reached."],
    ["interrupted", "The search was interrupted."],
]);

/** `GET /v0/computers/{id}/inference-discovery`, as this store keeps it. */
function discoveryRead(answer: unknown): {
    readonly status: Exclude<HappyAgentInferenceDiscoveryStatus, "unknown" | "unavailable">;
    readonly consent: boolean;
    readonly items: readonly HappyAgentInferenceDiscoveryItem[];
    readonly error?: string;
} {
    const body = recordOf(answer);
    const status = STATUSES.find((entry) => entry === body?.status) ?? "none";
    const failure = recordOf(body?.error);
    const error = RUN_FAILURES.get(textOf(failure?.code)) ?? textOf(failure?.message);
    return {
        status,
        consent: body?.consent === true,
        items: (Array.isArray(body?.items) ? body.items : []).flatMap((entry) => {
            const item = itemRead(entry);
            return item ? [item] : [];
        }),
        ...(status === "failed" && error !== "" ? { error } : {}),
    };
}

/** Keeps an unchanged item's object, so its row keeps its identity. */
function itemsReconcile(
    previous: readonly HappyAgentInferenceDiscoveryItem[],
    next: readonly HappyAgentInferenceDiscoveryItem[],
): readonly HappyAgentInferenceDiscoveryItem[] {
    const known = new Map(previous.map((item) => [item.id, item]));
    let changed = previous.length !== next.length;
    const items = next.map((item, index) => {
        const old = known.get(item.id);
        const same =
            old !== undefined &&
            old.provider === item.provider &&
            old.providerName === item.providerName &&
            old.kind === item.kind &&
            old.label === item.label &&
            old.account === item.account &&
            old.source === item.source &&
            JSON.stringify(old.result) === JSON.stringify(item.result);
        if (!same || previous[index] !== old) changed = true;
        return same ? old : item;
    });
    return changed ? items : previous;
}

function isMissing(error: unknown): boolean {
    return error instanceof HappyCloudRequestRefusal && error.status === 404;
}

const NONE: ReadonlySet<string> = new Set();

export function happyAgentInferenceDiscoveryCreate(deps: {
    readonly request: HappyCloudRequest;
    /** The connection's realtime hints, while a surface shows the search. */
    readonly sync?: HappyAgentSync;
}): HappyAgentInferenceDiscoveryOwner {
    let snapshot: HappyAgentInferenceDiscoverySnapshot = {
        status: "unknown",
        consent: true,
        consentUpdating: false,
        items: [],
        adopting: NONE,
        starting: false,
    };
    const listeners = new Set<() => void>();
    let computerId: string | undefined;
    let disposed = false;
    let reading: AbortController | undefined;
    let poll: ReturnType<typeof setTimeout> | undefined;
    /** Counts reads, so an older answer never replaces a newer one. */
    let generation = 0;
    let follow: AbortController | undefined;

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["computers.inference_discovery.updated"],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The first read was sent when the surface subscribed.
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                read();
            }
        })().catch(() => undefined);
    };
    const followStop = (): void => {
        follow?.abort();
        follow = undefined;
    };

    const set = (change: Partial<HappyAgentInferenceDiscoverySnapshot>): void => {
        snapshot = { ...snapshot, ...change };
        for (const listener of listeners) listener();
    };
    /** Replaces the whole snapshot, the last error with it. */
    const replace = (next: HappyAgentInferenceDiscoverySnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const path = (id: string): string =>
        `v0/computers/${encodeURIComponent(id)}/inference-discovery`;

    /** Whether the search may still change by itself, so it is read again soon. */
    const moving = (): boolean =>
        snapshot.status === "unknown" ||
        snapshot.status === "waiting" ||
        snapshot.status === "running" ||
        snapshot.items.some((item) => item.result.kind === "checking") ||
        snapshot.adopting.size > 0;

    const pollSchedule = (): void => {
        clearTimeout(poll);
        poll = undefined;
        if (disposed || listeners.size === 0 || computerId === undefined || !moving()) return;
        poll = setTimeout(() => {
            poll = undefined;
            read();
        }, POLL_INTERVAL_MS);
    };

    const answerApply = (answer: unknown): void => {
        const read = discoveryRead(answer);
        const { error: _previous, ...rest } = snapshot;
        snapshot = {
            ...rest,
            status: read.status,
            consent: read.consent,
            items: itemsReconcile(snapshot.items, read.items),
            ...(read.error ? { error: read.error } : {}),
        };
        for (const listener of listeners) listener();
    };

    const read = (): void => {
        const id = computerId;
        if (disposed || id === undefined) return;
        reading?.abort();
        const controller = new AbortController();
        reading = controller;
        const mine = ++generation;
        deps.request("GET", path(id), undefined, undefined, controller.signal).then(
            (answer) => {
                if (disposed || mine !== generation || id !== computerId) return;
                answerApply(answer);
                pollSchedule();
            },
            (error: unknown) => {
                if (disposed || controller.signal.aborted || mine !== generation) return;
                if (isMissing(error)) set({ status: "unavailable" });
                else set({ error: happyAgentUserError(error).message });
                pollSchedule();
            },
        );
    };

    const post = (body: unknown, done: () => void): void => {
        const id = computerId;
        if (disposed || id === undefined) return;
        ++generation;
        reading?.abort();
        deps.request("POST", path(id), body).then(
            (answer) => {
                if (disposed || id !== computerId) return;
                done();
                answerApply(answer);
                pollSchedule();
            },
            (error: unknown) => {
                if (disposed || id !== computerId) return;
                done();
                // One already going is the search the reader asked for.
                if (error instanceof HappyCloudRequestRefusal && error.status === 409) read();
                else set({ error: happyAgentUserError(error).message });
                pollSchedule();
            },
        );
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                followStart();
                read();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) {
                    followStop();
                    clearTimeout(poll);
                    poll = undefined;
                    reading?.abort();
                }
            };
        },
        consentUpdate(value) {
            if (disposed || snapshot.consentUpdating || value === snapshot.consent) return;
            const { consentError: _previous, ...rest } = snapshot;
            const id = computerId;
            if (id === undefined) {
                replace({ ...rest, consent: value });
                return;
            }
            replace({ ...rest, consent: value, consentUpdating: true });
            ++generation;
            reading?.abort();
            const sent = value
                ? deps.request("POST", path(id), {})
                : deps.request("DELETE", path(id), undefined);
            sent.then(
                (answer) => {
                    if (disposed || id !== computerId) return;
                    snapshot = { ...snapshot, consentUpdating: false };
                    if (recordOf(answer)?.status === undefined) read();
                    else answerApply(answer);
                    pollSchedule();
                },
                (error: unknown) => {
                    if (disposed || id !== computerId) return;
                    // One already going is the search the reader allowed.
                    if (
                        value &&
                        error instanceof HappyCloudRequestRefusal &&
                        error.status === 409
                    ) {
                        set({ consentUpdating: false });
                        read();
                        return;
                    }
                    set({
                        consent: !value,
                        consentUpdating: false,
                        consentError: happyAgentUserError(error).message,
                    });
                    pollSchedule();
                },
            );
        },
        discoveryStart() {
            if (disposed || computerId === undefined || snapshot.starting) return;
            const { error: _previous, ...rest } = snapshot;
            snapshot = { ...rest, starting: true };
            for (const listener of listeners) listener();
            post({}, () => {
                snapshot = { ...snapshot, starting: false };
            });
        },
        itemAdopt(itemId) {
            const item = snapshot.items.find((entry) => entry.id === itemId);
            if (disposed || item?.result.kind !== "available" || snapshot.adopting.has(itemId))
                return;
            const { error: _previous, ...rest } = snapshot;
            snapshot = { ...rest, adopting: new Set([...snapshot.adopting, itemId]) };
            for (const listener of listeners) listener();
            post({ adopt: [itemId] }, () => {
                const adopting = new Set(snapshot.adopting);
                adopting.delete(itemId);
                snapshot = { ...snapshot, adopting: adopting.size > 0 ? adopting : NONE };
            });
        },
        computerUpdate(next) {
            if (disposed || next === computerId) return;
            computerId = next;
            reading?.abort();
            ++generation;
            clearTimeout(poll);
            poll = undefined;
            // The consent setup sent stands until the server's is read.
            replace({
                status: "unknown",
                consent: snapshot.consent,
                consentUpdating: false,
                items: [],
                adopting: NONE,
                starting: false,
            });
            if (listeners.size > 0) read();
        },
        discoveryChanged() {
            if (listeners.size > 0) read();
        },
        [Symbol.dispose]() {
            disposed = true;
            followStop();
            reading?.abort();
            clearTimeout(poll);
            poll = undefined;
            listeners.clear();
        },
    };
}
