import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import {
    HAPPY_AGENT_MEMORY_EVENT,
    MEMORY_GRAPH_PATH,
    happyAgentMemoryEntityViewRead,
    happyAgentMemoryGraphRead,
    memoryEntityPath,
} from "./memoryRead.js";
import type {
    HappyAgentMemory,
    HappyAgentMemoryEntityId,
    HappyAgentMemoryEntitySnapshot,
    HappyAgentMemoryEntityStore,
    HappyAgentMemoryEntityView,
    HappyAgentMemoryGraph,
    HappyAgentMemoryGraphSnapshot,
    HappyAgentMemoryGraphStore,
} from "./memoryTypes.js";

const noop = () => undefined;

/**
 * How long a `memory.changed` waits for the rest of its burst: an agent
 * records a dozen facts in a row, and one read answers them all.
 */
const SETTLE_MS = 250;
/** The first wait before a failed read is tried again, doubling up to the last. */
const RETRY_FIRST_MS = 1_000;
const RETRY_LAST_MS = 30_000;

/** Why a read came back without an answer this window can use. */
type MemoryReadFailure =
    /** The server has no memory, or the reader's account has not installed it. */
    | { readonly kind: "unsupported" }
    /** A memory policy refused the reader, in these words. */
    | { readonly kind: "refused"; readonly message: string }
    /** There is no entity by that ID the reader may see. */
    | { readonly kind: "missing" }
    /** Anything else: the network, the server; tried again. */
    | { readonly kind: "failed"; readonly error: UserError };

function failureOf(error: unknown): MemoryReadFailure {
    if (error instanceof HappyCloudRequestRefusal) {
        // An entity's `404` is one the reader may not see; the graph's, a server without memory.
        if (error.status === 404) return { kind: "missing" };
        if (error.status === 501) return { kind: "unsupported" };
        if (error.status === 403 && error.code === "feature_not_installed")
            return { kind: "unsupported" };
        if (error.status === 403) return { kind: "refused", message: error.message };
    }
    return { kind: "failed", error: happyAgentUserError(error) };
}

/**
 * Reads one memory surface while anything follows it: once at the start, again
 * after every reconnect, and again a moment after each `memory.changed`. One
 * read is on its way at a time; what changes meanwhile is read once more after
 * it. A failed read is tried again, later each time, until one answers.
 */
function memoryFollowCreate(deps: {
    readonly sync: HappyAgentSync;
    /** One read; resolves when its answer has been applied. */
    readonly read: (signal: AbortSignal) => Promise<"done" | "retry">;
}): { start(): void; stop(): void } {
    let following: AbortController | undefined;
    let reading = false;
    let again = false;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = RETRY_FIRST_MS;

    const readNow = (signal: AbortSignal): void => {
        if (signal.aborted) return;
        if (reading) {
            again = true;
            return;
        }
        clearTimeout(retry);
        retry = undefined;
        reading = true;
        again = false;
        void deps
            .read(signal)
            .catch(() => "retry" as const)
            .then((outcome) => {
                reading = false;
                if (signal.aborted) return;
                if (again) {
                    readNow(signal);
                    return;
                }
                if (outcome === "done") {
                    retryDelay = RETRY_FIRST_MS;
                    return;
                }
                retry = setTimeout(() => readNow(signal), retryDelay);
                retryDelay = Math.min(retryDelay * 2, RETRY_LAST_MS);
            });
    };

    const readSoon = (signal: AbortSignal): void => {
        clearTimeout(settle);
        settle = setTimeout(() => {
            settle = undefined;
            readNow(signal);
        }, SETTLE_MS);
    };

    const loop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of deps.sync.follow({
            signal,
            events: [HAPPY_AGENT_MEMORY_EVENT],
        })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                readNow(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) readNow(signal);
                dropped = false;
            } else if (update.kind === "event") {
                // The published client does not name this event yet. A hint naming
                // IDs only: whatever it names, the surface is read again.
                const event = update.event as { readonly type: string };
                if (event.type === HAPPY_AGENT_MEMORY_EVENT) readSoon(signal);
            }
        }
    };

    return {
        start() {
            if (following) return;
            following = new AbortController();
            void loop(following.signal).catch(noop);
        },
        stop() {
            following?.abort();
            following = undefined;
            clearTimeout(settle);
            clearTimeout(retry);
            settle = undefined;
            retry = undefined;
            reading = false;
            again = false;
            retryDelay = RETRY_FIRST_MS;
        },
    };
}

/** `next` with every part equal to one of `previous` kept as that part, so unchanged rows keep their objects. */
function graphPreserve(
    previous: HappyAgentMemoryGraph | null,
    next: HappyAgentMemoryGraph,
): HappyAgentMemoryGraph {
    if (!previous) return next;
    const mapKeep = <K, V>(
        before: ReadonlyMap<K, V>,
        after: ReadonlyMap<K, V>,
    ): ReadonlyMap<K, V> => {
        let changed = before.size !== after.size;
        const merged = new Map<K, V>();
        let index = 0;
        const order = [...before.keys()];
        for (const [key, value] of after) {
            const held = before.get(key);
            const keep = held !== undefined && deepEqual(held, value);
            merged.set(key, keep ? held : value);
            if (!keep || order[index] !== key) changed = true;
            index += 1;
        }
        return changed ? merged : before;
    };
    const listKeep = <T extends { readonly id: string }>(
        before: readonly T[],
        after: readonly T[],
    ): readonly T[] => {
        const held = new Map(before.map((item) => [item.id, item]));
        let changed = before.length !== after.length;
        const merged = after.map((item, index) => {
            const old = held.get(item.id);
            if (old !== undefined && deepEqual(old, item)) {
                if (before[index] !== old) changed = true;
                return old;
            }
            changed = true;
            return item;
        });
        return changed ? merged : before;
    };
    const kept: HappyAgentMemoryGraph = {
        entities: mapKeep(previous.entities, next.entities),
        classes: mapKeep(previous.classes, next.classes),
        predicates: mapKeep(previous.predicates, next.predicates),
        assertions: listKeep(previous.assertions, next.assertions),
        linkFields: listKeep(previous.linkFields, next.linkFields),
        truncated: next.truncated,
    };
    const same =
        kept.entities === previous.entities &&
        kept.classes === previous.classes &&
        kept.predicates === previous.predicates &&
        kept.assertions === previous.assertions &&
        kept.linkFields === previous.linkFields &&
        kept.truncated === previous.truncated;
    return same ? previous : kept;
}

/** The team's memory graph, read while followed. */
export function memoryGraphStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyAgentMemoryGraphStore & { [Symbol.dispose](): void } {
    const listeners = new Set<() => void>();
    let disposed = false;
    let snapshot: HappyAgentMemoryGraphSnapshot = {
        availability: "unknown",
        refusal: null,
        graph: null,
        loading: true,
        error: null,
    };
    const publish = (next: Partial<HappyAgentMemoryGraphSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            (Object.keys(next) as (keyof HappyAgentMemoryGraphSnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    const follow = memoryFollowCreate({
        sync: deps.sync,
        async read(signal) {
            let answer: unknown;
            try {
                answer = await deps.request("GET", MEMORY_GRAPH_PATH, undefined, undefined, signal);
            } catch (error) {
                if (signal.aborted) return "done";
                const failure = failureOf(error);
                if (failure.kind === "unsupported" || failure.kind === "missing") {
                    publish({
                        availability: "unsupported",
                        refusal: null,
                        graph: null,
                        loading: false,
                        error: null,
                    });
                    return "done";
                }
                if (failure.kind === "refused") {
                    publish({
                        availability: "refused",
                        refusal: failure.message,
                        graph: null,
                        loading: false,
                        error: null,
                    });
                    return "done";
                }
                publish({ loading: false, error: failure.error });
                return "retry";
            }
            if (signal.aborted) return "done";
            const graph = happyAgentMemoryGraphRead(answer);
            if (!graph) {
                publish({
                    loading: false,
                    error: happyAgentUserError(
                        new Error("Happy Cloud answered without the memory graph."),
                    ),
                });
                return "retry";
            }
            publish({
                availability: "available",
                refusal: null,
                graph: graphPreserve(snapshot.graph, graph),
                loading: false,
                error: null,
            });
            return "done";
        },
    });

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            follow.start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                // Nobody shows it: it is read again, whole, when someone does.
                if (listeners.size === 0) follow.stop();
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            follow.stop();
            listeners.clear();
        },
    };
}

/** `next`, as `previous` wherever nothing changed. */
function viewPreserve(
    previous: HappyAgentMemoryEntityView | null,
    next: HappyAgentMemoryEntityView,
): HappyAgentMemoryEntityView {
    return previous !== null && deepEqual(previous, next) ? previous : next;
}

/** One entity's page, read while followed. */
export function memoryEntityStoreCreate(deps: {
    readonly id: HappyAgentMemoryEntityId;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyAgentMemoryEntityStore & { [Symbol.dispose](): void } {
    const listeners = new Set<() => void>();
    let disposed = false;
    let snapshot: HappyAgentMemoryEntitySnapshot = {
        id: deps.id,
        phase: "loading",
        view: null,
        error: null,
    };
    const publish = (next: Partial<HappyAgentMemoryEntitySnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            (Object.keys(next) as (keyof HappyAgentMemoryEntitySnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    const follow = memoryFollowCreate({
        sync: deps.sync,
        async read(signal) {
            let answer: unknown;
            try {
                answer = await deps.request(
                    "GET",
                    memoryEntityPath(deps.id),
                    undefined,
                    undefined,
                    signal,
                );
            } catch (error) {
                if (signal.aborted) return "done";
                const failure = failureOf(error);
                if (failure.kind === "missing") {
                    publish({ phase: "missing", view: null, error: null });
                    return "done";
                }
                if (failure.kind === "unsupported" || failure.kind === "refused") {
                    publish({ phase: "unavailable", view: null, error: null });
                    return "done";
                }
                // The last page read stands while the next one is tried.
                publish({ error: failure.error });
                return "retry";
            }
            if (signal.aborted) return "done";
            const view = happyAgentMemoryEntityViewRead(answer);
            if (!view) {
                publish({
                    error: happyAgentUserError(
                        new Error("Happy Cloud answered without the entity."),
                    ),
                });
                return "retry";
            }
            publish({ phase: "ready", view: viewPreserve(snapshot.view, view), error: null });
            return "done";
        },
    });

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            follow.start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                if (listeners.size === 0) follow.stop();
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            follow.stop();
            listeners.clear();
        },
    };
}

/**
 * One server's memory over its connection's own transport. The graph store and
 * each entity's are made on first access and kept; none opens anything until
 * subscribed.
 */
export function happyAgentMemoryCreate(deps: {
    /** Watched by the feature availability store, so a refusal for an uninstalled Memory hides it. */
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyAgentMemory {
    let graph: ReturnType<typeof memoryGraphStoreCreate> | undefined;
    const entities = new Map<
        HappyAgentMemoryEntityId,
        ReturnType<typeof memoryEntityStoreCreate>
    >();
    let disposed = false;
    return {
        graph: () => (graph ??= memoryGraphStoreCreate(deps)),
        entity(id) {
            let store = entities.get(id);
            if (!store) {
                store = memoryEntityStoreCreate({ id, request: deps.request, sync: deps.sync });
                entities.set(id, store);
            }
            return store;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            graph?.[Symbol.dispose]();
            for (const store of entities.values()) store[Symbol.dispose]();
            entities.clear();
        },
    };
}
