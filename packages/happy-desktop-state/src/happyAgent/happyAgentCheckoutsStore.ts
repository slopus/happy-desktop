import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import type { HappyAgentGitChangedFile } from "./happyAgentTypes.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import {
    happyAgentNetworkFailed,
    happyAgentUserError,
    referencesPreserve,
} from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

export type HappyAgentCheckoutAccess = "readWrite" | "readOnly";

/** The repository a checkout is of, as the team's repository list holds it. */
export interface HappyAgentCheckoutRepository {
    readonly id: string;
    readonly name: string;
    readonly url: string;
    /** The branch the repository's own host calls its default, when it says. */
    readonly defaultBranch: string | null;
    /** Its picture, painted from the ThumbHash until it loads; null without one. */
    readonly avatar: { readonly url: string; readonly thumbhash: string } | null;
}

/** What a checkout changed against its base, as Git counts it. */
export interface HappyAgentCheckoutChanges {
    readonly changedFiles: number;
    readonly insertions: number;
    readonly deletions: number;
    /** False when Git could not compare it, so zero counts do not claim a clean checkout. */
    readonly comparable: boolean;
    /**
     * Each changed file, by its path inside the checkout's folder, compared
     * against the commit the checkout started from.
     */
    readonly files: readonly HappyAgentGitChangedFile[];
}

/** One repository checked out into a cloud agent's workspace, and how that went. */
export interface HappyAgentCheckout {
    readonly id: string;
    /** The agent whose workspace holds it. */
    readonly agentId: string;
    /** Where it is, relative to the workspace root. */
    readonly folder: string;
    readonly repository: HappyAgentCheckoutRepository;
    readonly branch: string;
    /** What the agent may do with it: `readOnly` cannot push. */
    readonly access: HappyAgentCheckoutAccess;
    readonly status: "pending" | "ready" | "failed";
    /** The server's words for why a `failed` checkout failed. */
    readonly error: string | null;
    /** Null until Git has looked at it. */
    readonly changes: HappyAgentCheckoutChanges | null;
    /** The computer it was made on, by its name; null where the server does not say. */
    readonly computer: string | null;
}

export interface HappyAgentCheckoutsSnapshot {
    /**
     * `unsupported` is a server without checkouts, where the agent's single
     * attached repository is read from the agent instead.
     */
    readonly status: "loading" | "ready" | "unsupported";
    /** Why the last read failed; what was read before stays. */
    readonly error?: UserError;
    /** By folder, as the server orders them. */
    readonly checkouts: readonly HappyAgentCheckout[];
}

/** One cloud agent's checkouts, read while something shows them and read again on each change. */
export interface HappyAgentCheckoutsStore {
    get(): HappyAgentCheckoutsSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

const LOADING: HappyAgentCheckoutsSnapshot = { status: "loading", checkouts: [] };
const UNSUPPORTED: HappyAgentCheckoutsSnapshot = { status: "unsupported", checkouts: [] };

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value !== "" ? value : null;
}

function count(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

const FILE_STATUSES = new Set(["added", "deleted", "modified", "renamed", "untracked"]);

/**
 * One changed file of a checkout's scan, as happy-agent's Git state names it.
 * Git's rarer statuses (copied, conflicted, a type or submodule change) read as
 * modified, the way a local checkout's do.
 */
function checkoutFileRead(
    value: unknown,
    base: string | null,
): HappyAgentGitChangedFile | undefined {
    const file = recordOf(value);
    const path = textOrNull(file?.path);
    if (!file || path === null) return undefined;
    const status = (
        typeof file.status === "string" && FILE_STATUSES.has(file.status) ? file.status : "modified"
    ) as HappyAgentGitChangedFile["status"];
    const previousPath = textOrNull(file.previousPath);
    const lines = file.binary !== true && typeof file.insertions === "number";
    const added = count(file.insertions);
    const deleted = count(file.deletions);
    return {
        path,
        ...(previousPath === null ? {} : { previousPath }),
        ...(base === null ? {} : { baseRevision: base }),
        status,
        revision: `${status}:${String(added)}:${String(deleted)}`,
        ...(lines ? { addedLines: added, deletedLines: deleted } : {}),
    };
}

function accessRead(value: unknown): HappyAgentCheckoutAccess {
    return value === "read_only" ? "readOnly" : "readWrite";
}

/** The checkout one `checkout_repository` call left behind, as its transcript row tells it. */
export interface HappyAgentCheckoutResult {
    readonly repository: string;
    readonly branch: string;
    readonly folder: string;
    readonly status: "pending" | "ready" | "failed";
    /** The server's words for why a `failed` checkout failed. */
    readonly error?: string;
}

/** A checkout a tool call ran, or told the model about, that failed. */
export interface HappyAgentCheckoutFailure {
    readonly repository: string;
    readonly branch: string;
    /** The server's words for why it failed. */
    readonly error: string;
}

/** What a tool call's stored result says about checkouts. */
export interface HappyAgentToolCheckouts {
    /** `checkout_repository`'s own checkout, failed or not. */
    readonly checkout?: HappyAgentCheckoutResult;
    /** Other checkouts that failed in this call or are reported by it, in the server's order. */
    readonly failures: readonly HappyAgentCheckoutFailure[];
}

function checkoutViewRead(value: unknown): HappyAgentCheckoutResult | undefined {
    const checkout = recordOf(value);
    const repository = textOrNull(recordOf(checkout?.repository)?.name);
    const branch = textOrNull(checkout?.branch);
    if (!checkout || repository === null || branch === null) return undefined;
    const status =
        checkout.status === "ready" || checkout.status === "failed" ? checkout.status : "pending";
    return {
        repository,
        branch,
        folder: textOrNull(checkout.folder) ?? "",
        status,
        ...(status === "failed"
            ? {
                  error:
                      textOrNull(recordOf(checkout.error)?.message) ??
                      t().desktop.repositories.checkoutFailed,
              }
            : {}),
    };
}

/** The legacy attached repository, whose checkout error is a sentence or `{message}`. */
function bindingFailureRead(value: unknown): HappyAgentCheckoutFailure | undefined {
    const binding = recordOf(value);
    const checkout = recordOf(binding?.checkout);
    const branch = textOrNull(binding?.branch);
    const repository = textOrNull(binding?.name) ?? textOrNull(binding?.repositoryId);
    if (checkout?.status !== "failed" || repository === null || branch === null) return undefined;
    return {
        repository,
        branch,
        error:
            textOrNull(checkout.error) ??
            textOrNull(recordOf(checkout.error)?.message) ??
            t().desktop.repositories.checkoutFailed,
    };
}

/**
 * Reads the checkouts a stored tool result carries: `checkout_repository`'s
 * own under `checkout`, and on any call the checkouts it ran to an end or
 * reports under `checkouts`, plus a failed legacy binding under `repository`.
 * A result that was not an object arrives wrapped, with these beside it.
 */
export function happyAgentToolCheckoutsRead(
    toolName: string,
    value: unknown,
): HappyAgentToolCheckouts | undefined {
    const result = recordOf(value);
    if (!result) return undefined;
    const checkout =
        toolName === "checkout_repository" ? checkoutViewRead(result.checkout) : undefined;
    const failures: HappyAgentCheckoutFailure[] = [];
    for (const entry of Array.isArray(result.checkouts) ? result.checkouts : []) {
        const listed = checkoutViewRead(entry);
        if (listed?.error !== undefined)
            failures.push({
                repository: listed.repository,
                branch: listed.branch,
                error: listed.error,
            });
    }
    const binding = bindingFailureRead(result.repository);
    if (binding) failures.push(binding);
    if (checkout === undefined && failures.length === 0) return undefined;
    return { ...(checkout ? { checkout } : {}), failures };
}

/**
 * Reads one agent's checkouts from Happy Cloud. The route is the cluster's own
 * and not in the published client, so its JSON is checked here, at that
 * boundary, and carried typed from here on.
 */
export function happyAgentCheckoutsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    /** Where the server serves repository pictures from. */
    readonly endpoint: string;
    readonly sync: HappyAgentSync;
    readonly agentId: string;
}): HappyAgentCheckoutsStore {
    const store = createStore<HappyAgentCheckoutsSnapshot>()(() => LOADING);
    let disposed = false;
    let stop: (() => void) | undefined;
    let readers = 0;

    const repositoryRead = (value: unknown): HappyAgentCheckoutRepository | undefined => {
        const repository = recordOf(value);
        const id = textOrNull(repository?.id);
        if (!repository || id === null) return undefined;
        const avatar = recordOf(repository.avatar);
        const digest = textOrNull(avatar?.digest);
        return {
            id,
            name: textOrNull(repository.name) ?? id,
            url: textOrNull(repository.url) ?? "",
            defaultBranch: textOrNull(repository.defaultBranch),
            avatar:
                digest === null
                    ? null
                    : {
                          url: happyAgentImageUrl(
                              deps.endpoint,
                              `/v0/repositories/${encodeURIComponent(id)}/avatar`,
                              digest,
                          ),
                          thumbhash: textOrNull(avatar?.thumbhash) ?? "",
                      },
        };
    };

    const checkoutRead = (value: unknown): HappyAgentCheckout | undefined => {
        const checkout = recordOf(value);
        const id = textOrNull(checkout?.id);
        const repository = repositoryRead(checkout?.repository);
        if (!checkout || id === null || !repository) return undefined;
        const changes = recordOf(checkout.changes);
        const base = textOrNull(changes?.base);
        const files: HappyAgentGitChangedFile[] = [];
        for (const entry of Array.isArray(changes?.files) ? changes.files : []) {
            const file = checkoutFileRead(entry, base);
            if (file) files.push(file);
        }
        return {
            id,
            agentId: deps.agentId,
            folder: textOrNull(checkout.folder) ?? "",
            repository,
            branch: textOrNull(checkout.branch) ?? "",
            access: accessRead(checkout.access),
            status:
                checkout.status === "ready" || checkout.status === "failed"
                    ? checkout.status
                    : "pending",
            error:
                checkout.status === "failed"
                    ? (textOrNull(recordOf(checkout.error)?.message) ??
                      t().desktop.repositories.checkoutFailed)
                    : null,
            changes: changes
                ? {
                      changedFiles: count(changes.changedFiles),
                      insertions: count(changes.insertions),
                      deletions: count(changes.deletions),
                      comparable: changes.comparison === "ready",
                      files,
                  }
                : null,
            computer: null,
        };
    };

    const read = async (signal: AbortSignal): Promise<HappyAgentCheckoutsSnapshot> => {
        let answer: unknown;
        try {
            answer = await deps.request(
                "GET",
                `v0/agents/${encodeURIComponent(deps.agentId)}/checkouts`,
                undefined,
                undefined,
                signal,
            );
        } catch (error) {
            // A server from before checkouts has no such route.
            if (error instanceof HappyCloudRequestRefusal && error.status === 404)
                return UNSUPPORTED;
            throw error;
        }
        const current = store.getState();
        const checkouts: HappyAgentCheckout[] = [];
        const list = recordOf(answer)?.checkouts;
        if (!Array.isArray(list)) throw new Error(happyAgentNetworkFailed());
        for (const entry of list) {
            const checkout = checkoutRead(entry);
            if (checkout) checkouts.push(checkout);
        }
        const kept = referencesPreserve(current.checkouts, checkouts);
        return current.status === "ready" &&
            current.error === undefined &&
            kept === current.checkouts
            ? current
            : { status: "ready", checkouts: kept };
    };

    return {
        get: store.getState,
        subscribe(listener) {
            if (disposed) return () => undefined;
            const unsubscribe = store.subscribe(listener);
            readers += 1;
            stop ??= happyAgentCheckoutSync({
                sync: deps.sync,
                scope: { agentId: deps.agentId },
                read,
                received: (snapshot) => store.setState(snapshot, true),
                failed: (error) => store.setState({ error: happyAgentUserError(error) }),
            });
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                readers -= 1;
                if (readers > 0) return;
                stop?.();
                stop = undefined;
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            stop?.();
            stop = undefined;
        },
    };
}

const CHECKOUT_EVENTS = ["checkout.updated", "checkout.deleted"] as const;
const TREE_EVENTS = [...CHECKOUT_EVENTS, "repository.updated"] as const;

/**
 * A task's tree can gain an as-yet unknown agent, so it reads on every hint. The details
 * belong to exactly one agent. An unscoped hint or a gap always repairs the whole view.
 */
export function happyAgentCheckoutSync<T>(options: {
    readonly sync: HappyAgentSync;
    readonly scope: "tree" | { readonly agentId: string };
    readonly read: (signal: AbortSignal) => Promise<T>;
    readonly received: (value: T) => void;
    readonly failed?: (error: unknown) => void;
}): () => void {
    const { sync, scope, read, received, failed } = options;
    const life = new AbortController();
    let flight: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let again = false;

    const load = async (): Promise<void> => {
        if (life.signal.aborted) return;
        if (flight) {
            again = true;
            return;
        }
        clearTimeout(retry);
        const request = new AbortController();
        flight = request;
        again = false;
        const { signal } = request;
        const timeout = setTimeout(
            () => request.abort(new Error(happyAgentNetworkFailed())),
            15_000,
        );
        try {
            const aborted = new Promise<never>((_, reject) =>
                signal.addEventListener("abort", () => reject(signal.reason), { once: true }),
            );
            const value = await Promise.race([read(signal), aborted]);
            signal.throwIfAborted();
            received(value);
        } catch (error) {
            if (request !== flight || life.signal.aborted) return;
            retry = setTimeout(() => void load(), 5_000);
            failed?.(error);
        } finally {
            clearTimeout(timeout);
            if (flight === request) {
                flight = undefined;
                if (again) void load();
            }
        }
    };

    void (async () => {
        let first = true;
        for await (const input of sync.follow({
            signal: life.signal,
            events: scope === "tree" ? TREE_EVENTS : CHECKOUT_EVENTS,
        })) {
            if (life.signal.aborted) return;
            const greeting = first;
            first = false;
            if (input.kind === "error" || (greeting && input.kind === "reconcile")) continue;
            if (input.kind === "update" && input.update.kind === "event") {
                const id = textOrNull(recordOf(input.update.event.payload)?.agentId);
                if (scope !== "tree" && id !== null && id !== scope.agentId) continue;
            } else {
                if (input.kind === "update" && input.update.kind !== "state_lost") continue;
                // A bootstrap or gap starts a new journal interval. An earlier answer no
                // longer covers the view even if its request finishes later.
                flight?.abort();
                flight = undefined;
            }
            void load();
        }
    })().catch(() => undefined);
    // Install the follower before reading, outside React's subscription commit.
    queueMicrotask(() => void load());
    return () => {
        life.abort();
        flight?.abort();
        clearTimeout(retry);
    };
}
