import type { HappyAgentClient } from "happy-desktop-client";
import { createStore } from "zustand/vanilla";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentSurfaceDocumentStore } from "../artifacts/artifactDocumentStore.js";
import type { HappyAgentTodoListStore } from "../artifacts/artifactTodoListStore.js";
import type { UserError } from "../types.js";
import {
    happyAgentTaskContentConfigRead,
    type HappyAgentTaskContentKind,
} from "./taskContentRead.js";
import { taskDocumentStoreCreate } from "./taskDocument.js";
import { taskTodoListStoreCreate } from "./taskTodoList.js";

/** How long content the reader lost has to hear its last changes refused before it is let go. */
const GONE_SETTLE_MS = 15_000;
const FOLLOW_RETRY_MS = 1_000;

export interface HappyAgentTaskContentsSnapshot {
    /**
     * Whether the server shows content (its `documents` flag). False until it
     * says so, and whenever it stops: then a task with content is a plain task.
     */
    readonly enabled: boolean;
    /** True until the first answer. */
    readonly loading: boolean;
    /** What it offers to make, in its order, of the kinds this app can show. */
    readonly offered: readonly HappyAgentTaskContentKind[];
    /** By agent ID, what the reader wrote that the server would not take, to be copied. */
    readonly unsaved: ReadonlyMap<string, string>;
    /** By agent ID, why a change with no words of its own was undone. */
    readonly failures: ReadonlyMap<string, UserError>;
    /** The agent whose content was just made here: the caret goes to its title once. */
    readonly titleFocus?: string;
    /** Content that was not made: why, and which draft task it was asked for from. */
    readonly makeFailure?: {
        readonly scope: string;
        readonly error: UserError;
    };
    /** Raised when a store below was replaced, so whoever shows it asks again. */
    readonly revision: number;
}

/**
 * What the tasks of one Happy Cloud server hold. Subscribing follows its flag.
 * Each content store is named by its task's agent, opens nothing until it is
 * subscribed to, and is kept for the life of the connection, so a change is
 * still sent after the reader moved on.
 */
export interface HappyAgentTaskContents {
    get(): HappyAgentTaskContentsSnapshot;
    subscribe(listener: () => void): () => void;
    /** A document's live text. */
    document(agentId: string): HappyAgentSurfaceDocumentStore;
    /** A todo list's todos. */
    todoList(agentId: string): HappyAgentTodoListStore;
    titleFocused(): void;
    unsavedDismiss(agentId: string): void;
    failureDismiss(agentId: string): void;
    makeFailureDismiss(): void;
    [Symbol.dispose](): void;
}

/** What the workspace that makes tasks tells it. */
export interface HappyAgentTaskContentsWriter {
    /** One is being made here: it can be written in at once, and is sent once it is made. */
    making(agentId: string, created: Promise<void>): void;
    titleFocus(agentId: string): void;
    makeFailed(failure: NonNullable<HappyAgentTaskContentsSnapshot["makeFailure"]>): void;
}

type ContentStore = HappyAgentSurfaceDocumentStore | HappyAgentTodoListStore;

function without<Value>(map: ReadonlyMap<string, Value>, key: string): ReadonlyMap<string, Value> {
    if (!map.has(key)) return map;
    const next = new Map(map);
    next.delete(key);
    return next;
}

export function happyAgentTaskContentsCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly client: Pick<HappyAgentClient, "endpoint" | "getUsers">;
    readonly sync: HappyAgentSync;
}): { readonly store: HappyAgentTaskContents; readonly writer: HappyAgentTaskContentsWriter } {
    const state = createStore<HappyAgentTaskContentsSnapshot>()(() => ({
        enabled: false,
        loading: true,
        offered: [],
        unsaved: new Map(),
        failures: new Map(),
        revision: 0,
    }));
    const contents = new Map<string, ContentStore>();
    /** Content the server says is not there for this reader, on its way out. */
    const leaving = new Map<string, ReturnType<typeof setTimeout>>();
    const making = new Map<string, Promise<void>>();
    let disposed = false;

    const unsavedAdd = (agentId: string, text: string, error: unknown): void => {
        if (disposed) return;
        // With nothing to copy, only why it was undone is said.
        if (text === "") {
            const failures = new Map(state.getState().failures);
            failures.set(agentId, happyAgentUserError(error));
            state.setState({ failures });
            return;
        }
        const unsaved = new Map(state.getState().unsaved);
        const kept = unsaved.get(agentId);
        unsaved.set(agentId, kept === undefined ? text : `${kept}\n${text}`);
        state.setState({ unsaved });
    };
    /**
     * What the reader had not sent yet is about to be refused, and is theirs
     * to copy; after that the store is let go, and one asked for again reads
     * anew, so access given back shows it again.
     */
    const gone = (agentId: string): void => {
        if (disposed || leaving.has(agentId)) return;
        leaving.set(
            agentId,
            setTimeout(() => {
                leaving.delete(agentId);
                const store = contents.get(agentId);
                contents.delete(agentId);
                store?.[Symbol.dispose]();
                state.setState({ revision: state.getState().revision + 1 });
            }, GONE_SETTLE_MS),
        );
    };
    const contentOf = <Store extends ContentStore>(
        agentId: string,
        create: (options: { readonly created?: Promise<void> }) => Store,
    ): Store => {
        // A task's content is of one kind for good, so its agent names one store.
        let store = contents.get(agentId) as Store | undefined;
        if (store === undefined) {
            const created = making.get(agentId);
            store = create(created === undefined ? {} : { created });
            // A window can render one last time from a connection just let
            // go: it gets a store that holds and opens nothing.
            if (disposed) store[Symbol.dispose]();
            else contents.set(agentId, store);
        }
        return store;
    };

    let follow: AbortController | undefined;
    let reading: AbortController | undefined;
    let again = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const load = (): void => {
        if (disposed || !follow) return;
        if (reading) {
            again = true;
            return;
        }
        const own = new AbortController();
        reading = own;
        again = false;
        void deps
            .request("GET", "v0/config", undefined, undefined, own.signal)
            .then((answer) => {
                if (own.signal.aborted) return;
                const offered = happyAgentTaskContentConfigRead(answer);
                const current = state.getState();
                const next = offered ?? [];
                if (
                    !current.loading &&
                    current.enabled === (offered !== undefined) &&
                    next.join() === current.offered.join()
                )
                    return;
                state.setState({ enabled: offered !== undefined, loading: false, offered: next });
            })
            // A reconnect reads it again; until then what was known holds.
            .catch(() => undefined)
            .finally(() => {
                if (reading !== own) return;
                reading = undefined;
                if (again) load();
            });
    };
    const start = (): void => {
        if (disposed || follow) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: ["config.updated"],
            })) {
                if (active.signal.aborted) return;
                if (input.kind === "error") continue;
                if (
                    input.kind === "update" &&
                    input.update.kind !== "event" &&
                    input.update.kind !== "connected" &&
                    input.update.kind !== "state_lost"
                )
                    continue;
                load();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follow === active) follow = undefined;
                if (!active.signal.aborted && !disposed) retry = setTimeout(start, FOLLOW_RETRY_MS);
            });
    };
    const stop = (): void => {
        reading?.abort();
        reading = undefined;
        again = false;
        follow?.abort();
        follow = undefined;
        if (retry) clearTimeout(retry);
        retry = undefined;
    };
    let count = 0;
    const store: HappyAgentTaskContents = {
        get: state.getState,
        subscribe(listener) {
            const unsubscribe = state.subscribe(listener);
            if (++count === 1) start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--count === 0) stop();
            };
        },
        document: (agentId) =>
            contentOf(agentId, (created) =>
                taskDocumentStoreCreate({
                    request: deps.request,
                    sync: deps.sync,
                    agentId,
                    ...created,
                    gone: () => gone(agentId),
                    unsaved: (text, error) => unsavedAdd(agentId, text, error),
                }),
            ),
        todoList: (agentId) =>
            contentOf(agentId, (created) =>
                taskTodoListStoreCreate({
                    request: deps.request,
                    client: deps.client,
                    sync: deps.sync,
                    agentId,
                    ...created,
                    gone: () => gone(agentId),
                    unsaved: (text, error) => unsavedAdd(agentId, text, error),
                }),
            ),
        titleFocused() {
            if (state.getState().titleFocus !== undefined)
                state.setState({ titleFocus: undefined });
        },
        unsavedDismiss(agentId) {
            state.setState({ unsaved: without(state.getState().unsaved, agentId) });
        },
        failureDismiss(agentId) {
            state.setState({ failures: without(state.getState().failures, agentId) });
        },
        makeFailureDismiss() {
            if (state.getState().makeFailure !== undefined)
                state.setState({ makeFailure: undefined });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            stop();
            for (const timer of leaving.values()) clearTimeout(timer);
            leaving.clear();
            for (const content of contents.values()) content[Symbol.dispose]();
            contents.clear();
            making.clear();
        },
    };
    return {
        store,
        writer: {
            making(agentId, created) {
                if (disposed) return;
                making.set(agentId, created);
                void created
                    .catch(() => undefined)
                    .finally(() => {
                        if (making.get(agentId) === created) making.delete(agentId);
                    });
            },
            titleFocus(agentId) {
                if (!disposed) state.setState({ titleFocus: agentId });
            },
            makeFailed(makeFailure) {
                if (!disposed) state.setState({ makeFailure });
            },
        },
    };
}
