import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { entitiesSettle } from "../happyAgentConnection/projection.js";
import type { UserError } from "../types.js";
import {
    happyAgentMemoryEntityDetailRead,
    happyAgentMemoryGraphRead,
    type HappyAgentMemoryAssertion,
    type HappyAgentMemoryEntity,
    type HappyAgentMemoryEntityDetail,
    type HappyAgentMemoryPredicate,
} from "./happyAgentMemoryRead.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";

/** The entity the person opened, and what the server says about it beyond the graph. */
export interface HappyAgentMemorySelection {
    readonly entityId: string;
    /** True until the entity's own read first answers or fails. */
    readonly loading: boolean;
    /** Its history, incoming links and Gen UI document, once read. */
    readonly detail?: HappyAgentMemoryEntityDetail;
    /** Why its read failed. The graph still shows its live fields and links. */
    readonly error?: UserError;
}

export interface HappyAgentMemorySnapshot {
    /** True until the server first answers, so "nothing remembered" is never claimed early. */
    readonly loading: boolean;
    /** False on a server that does not serve the memory routes. */
    readonly served: boolean;
    /** Why the last read failed; the graph shown is the last one read. */
    readonly error?: UserError;
    /** The revision of the graph shown; `null` before the first answer. */
    readonly revision: string | null;
    readonly entities: readonly HappyAgentMemoryEntity[];
    readonly predicates: readonly HappyAgentMemoryPredicate[];
    /** Live assertions only: fields, and links between entities. */
    readonly assertions: readonly HappyAgentMemoryAssertion[];
    /** The server left part of the graph out. */
    readonly truncated: boolean;
    readonly selection: HappyAgentMemorySelection | null;
}

/**
 * Settings › Memory on Happy Cloud: the team's memory graph, read-only. Read
 * while watched, again a moment after every `memory.changed`, and on every
 * reconnect. Each read replaces the graph whole, keeping the reference of
 * every entity, predicate and assertion that did not change, so a surface
 * drawing it can tell what did.
 */
export interface HappyAgentMemoryStore {
    get(): HappyAgentMemorySnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens one entity: its history, incoming links and Gen UI document are read. */
    entitySelect(entityId: string): void;
    entitySelectionClear(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentMemoryStoreDeps {
    /** The cluster's own routes, already authenticated. */
    readonly request: HappyCloudRequest;
    /** The connection's events; `memory.changed` and each reconnect read the graph again. */
    readonly sync?: HappyAgentSync;
}

const EMPTY: HappyAgentMemorySnapshot = {
    loading: true,
    served: true,
    revision: null,
    entities: [],
    predicates: [],
    assertions: [],
    truncated: false,
    selection: null,
};

const GRAPH = "v0/memory/graph";

/**
 * How long a `memory.changed` waits before the graph is read. An agent
 * recording several facts sends a burst of them; they fold into one read.
 */
const CHANGE_READ_DELAY_MS = 250;

export function happyAgentMemoryStoreCreate(
    deps: HappyAgentMemoryStoreDeps,
): HappyAgentMemoryStore {
    const store = createStore<HappyAgentMemorySnapshot>()(() => EMPTY);
    let disposed = false;
    let listeners = 0;
    let reading = false;
    let readAgain = false;
    let changeTimer: ReturnType<typeof setTimeout> | undefined;
    let follower: AbortController | undefined;
    /** Names the selection a detail read was sent for, so a late answer for another is dropped. */
    let detailRead = 0;

    const watched = (): boolean => !disposed && listeners > 0;

    const detailLoad = (): void => {
        const selection = store.getState().selection;
        if (!watched() || selection === null || !store.getState().served) return;
        const entityId = selection.entityId;
        detailRead += 1;
        const read = detailRead;
        const current = (): HappyAgentMemorySelection | undefined => {
            const now = store.getState().selection;
            return !disposed && read === detailRead && now?.entityId === entityId ? now : undefined;
        };
        void deps.request("GET", `v0/memory/entities/${entityPathSegment(entityId)}`).then(
            (answer) => {
                const selected = current();
                if (!selected) return;
                let detail: HappyAgentMemoryEntityDetail;
                try {
                    detail = happyAgentMemoryEntityDetailRead(answer, store.getState().predicates);
                } catch (error) {
                    store.setState({
                        selection: {
                            entityId,
                            loading: false,
                            ...(selected.detail ? { detail: selected.detail } : {}),
                            error: happyAgentUserError(error),
                        },
                    });
                    return;
                }
                // An unchanged answer keeps the detail's identity, and with it the panel's.
                const next =
                    selected.detail && deepEqual(selected.detail, detail)
                        ? selected.detail
                        : detail;
                if (!selected.loading && !selected.error && next === selected.detail) return;
                store.setState({ selection: { entityId, loading: false, detail: next } });
            },
            (error: unknown) => {
                const selected = current();
                if (!selected) return;
                store.setState({
                    selection: {
                        entityId,
                        loading: false,
                        ...(selected.detail ? { detail: selected.detail } : {}),
                        error: happyAgentUserError(error),
                    },
                });
            },
        );
    };

    const graphRead = async (): Promise<void> => {
        let answer: unknown;
        try {
            answer = await deps.request("GET", GRAPH);
        } catch (error) {
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                // Said once; a server that gains the routes is asked again on the next visit.
                if (!disposed) store.setState({ ...EMPTY, loading: false, served: false }, true);
                return;
            }
            throw error;
        }
        if (disposed) return;
        const graph = happyAgentMemoryGraphRead(answer);
        const { error: _cleared, ...current } = store.getState();
        const entities = entitiesSettle(current.entities, graph.entities);
        // An entity that left the graph is one the reader may no longer see. A
        // predicate's own entity is not listed among them; its definition is.
        const selectedId = current.selection?.entityId;
        const selection =
            selectedId !== undefined &&
            !entities.some((entity) => entity.id === selectedId) &&
            !graph.predicates.some((predicate) => predicate.id === selectedId)
                ? null
                : current.selection;
        store.setState(
            {
                ...current,
                loading: false,
                served: true,
                revision: graph.revision,
                entities,
                predicates: entitiesSettle(current.predicates, graph.predicates),
                assertions: entitiesSettle(current.assertions, graph.assertions),
                truncated: graph.truncated,
                selection,
            },
            true,
        );
        detailLoad();
    };

    function load(): void {
        if (!watched() || !store.getState().served) return;
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        void graphRead()
            .catch((error: unknown) => {
                if (!disposed)
                    store.setState({ loading: false, error: happyAgentUserError(error) });
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    }

    /** Answers a change hint with one read, a moment later. */
    const changeHeard = (): void => {
        if (!watched() || changeTimer !== undefined) return;
        changeTimer = setTimeout(() => {
            changeTimer = undefined;
            load();
        }, CHANGE_READ_DELAY_MS);
    };

    const follow = (): void => {
        const sync = deps.sync;
        if (!sync || follower !== undefined) return;
        const active = new AbortController();
        follower = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["memory.changed"],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The read `subscribe` starts was sent after this subscription was installed.
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                if (input.kind !== "update") {
                    // A reconnect or a dropped queue may have missed changes.
                    load();
                    continue;
                }
                if (input.update.kind === "event") {
                    // A change the graph on screen already holds needs no read.
                    if (revisionNewer(input.update.event, store.getState().revision)) changeHeard();
                } else if (input.update.kind === "connected" || input.update.kind === "state_lost")
                    load();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follower === active) follower = undefined;
            });
    };

    const stop = (): void => {
        follower?.abort();
        follower = undefined;
        if (changeTimer !== undefined) clearTimeout(changeTimer);
        changeTimer = undefined;
        readAgain = false;
        // A detail answer still out belongs to a surface that left.
        detailRead += 1;
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            const unsubscribe = store.subscribe(listener);
            listeners += 1;
            if (listeners === 1) {
                // A server that said it serves no memory is asked again on each visit.
                if (!store.getState().served) store.setState(EMPTY, true);
                follow();
                load();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners -= 1;
                if (listeners === 0) stop();
            };
        },
        entitySelect(entityId) {
            if (disposed || store.getState().selection?.entityId === entityId) return;
            store.setState({ selection: { entityId, loading: true } });
            detailLoad();
        },
        entitySelectionClear() {
            if (disposed || store.getState().selection === null) return;
            detailRead += 1;
            store.setState({ selection: null });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            stop();
            disposed = true;
        },
    };
}

/**
 * An entity ID as a path segment. IDs hold `:` (`session:<agentId>`) and
 * never `/`; the cluster reads the colon as it is.
 */
function entityPathSegment(entityId: string): string {
    return encodeURIComponent(entityId).replaceAll("%3A", ":");
}

/**
 * Whether a `memory.changed` event names a revision after `shown`. Revisions
 * are journal sequence numbers as decimal strings. An event or a graph whose
 * revision cannot be read that way is answered with a read.
 */
function revisionNewer(event: object, shown: string | null): boolean {
    const payload = "payload" in event ? event.payload : undefined;
    const revision =
        typeof payload === "object" && payload !== null && "revision" in payload
            ? payload.revision
            : undefined;
    if (typeof revision !== "string" || shown === null) return true;
    if (!/^\d+$/u.test(revision) || !/^\d+$/u.test(shown)) return true;
    return BigInt(revision) > BigInt(shown);
}

const UNAVAILABLE: HappyAgentMemorySnapshot = { ...EMPTY, loading: false, served: false };

/** A settled stand-in while no Happy Cloud memory is shown. */
export const happyAgentMemoryStoreNoop: HappyAgentMemoryStore = {
    get: () => UNAVAILABLE,
    subscribe: () => () => undefined,
    entitySelect: () => undefined,
    entitySelectionClear: () => undefined,
    [Symbol.dispose]: () => undefined,
};
