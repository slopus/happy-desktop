import type { DaemonConfig, HappyAgentClient } from "happy-desktop-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentTaskAbout } from "../happyAgent/happyAgentTypes.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentSurfaceDocumentStore } from "../artifacts/artifactDocumentStore.js";
import type { HappyAgentTodoListStore } from "../artifacts/artifactTodoListStore.js";
import type { HappyAgentArtifactViewerStore } from "../artifacts/artifactViewerStore.js";
import type { UserError } from "../types.js";
import {
    happyAgentTaskContentConfigRead,
    happyAgentTaskContentRead,
    type HappyAgentTaskContent,
    type HappyAgentTaskContentKind,
    type HappyAgentTaskContentMadeKind,
} from "./taskContentRead.js";
import {
    taskArtifactViewerStoreCreate,
    type HappyAgentTaskArtifactHost,
    type TaskArtifactViewerStore,
} from "./taskArtifact.js";
import { taskArtifactsGone, type TaskArtifactHolder } from "./taskArtifactAccess.js";
import { taskDocumentStoreCreate } from "./taskDocument.js";
import { taskTodoListStoreCreate } from "./taskTodoList.js";

/** How long content the reader lost has to hear its last changes refused before it is let go. */
const GONE_SETTLE_MS = 15_000;
/**
 * How long an artifact nobody looks at any more is kept. It is only read, so
 * coming back to it reads it again, and nothing of a task the reader lost in
 * the meantime is held on to.
 */
const ARTIFACT_KEPT_MS = 15_000;

export interface HappyAgentTaskContentsSnapshot {
    /**
     * The kinds the server shows, each by its own flag. None until it says so;
     * a task of a kind that is not among them is a plain task.
     */
    readonly shown: readonly HappyAgentTaskContentKind[];
    /** True until the first answer. */
    readonly loading: boolean;
    /** What it offers a person to make, in its order, of the kinds this app can. */
    readonly offered: readonly HappyAgentTaskContentMadeKind[];
    /** By agent ID, what the reader wrote that the server would not take, to be copied. */
    readonly unsaved: ReadonlyMap<string, string>;
    /** By agent ID, why a change with no words of its own was undone. */
    readonly failures: ReadonlyMap<string, UserError>;
    /** The agent whose content was just made here: the caret goes into it once. */
    readonly contentFocus?: string;
    /** Content being made that is opened only once it is, and the draft task it was asked for from. */
    readonly makeWaiting?: {
        readonly scope: string;
        readonly kind: HappyAgentTaskContentMadeKind;
    };
    /** Content that was not made: why, and which draft task it was asked for from. */
    readonly makeFailure?: {
        readonly scope: string;
        readonly error: UserError;
    };
    /**
     * The agents whose task holds an artifact of a type this app does not
     * show: each is the plain task it also is.
     */
    readonly plain: ReadonlySet<string>;
    /** Raised when a store below was replaced, so whoever shows it asks again. */
    readonly revision: number;
}

/**
 * What a task holds that is shown as such here, or undefined for one shown as
 * the plain task it is. Until the server first says which kinds it shows, what
 * its tasks say is believed.
 */
export function happyAgentTaskContentShown(
    about: HappyAgentTaskAbout | undefined,
    contents: Pick<HappyAgentTaskContentsSnapshot, "shown" | "loading" | "plain">,
): HappyAgentTaskContent | undefined {
    const content = happyAgentTaskContentRead(about);
    return content !== undefined &&
        (contents.loading || contents.shown.includes(content.kind)) &&
        !contents.plain.has(content.agentId)
        ? content
        : undefined;
}

/**
 * What the tasks of one Happy Cloud server hold. Subscribing follows its flags.
 * Each content store is named by its task's agent, opens nothing until it is
 * subscribed to. One that is written in is kept for the life of the
 * connection, so a change is still sent after the reader moved on.
 */
export interface HappyAgentTaskContents {
    get(): HappyAgentTaskContentsSnapshot;
    subscribe(listener: () => void): () => void;
    /** A document's live text. */
    document(agentId: string): HappyAgentSurfaceDocumentStore;
    /** A todo list's todos. */
    todoList(agentId: string): HappyAgentTodoListStore;
    /** An artifact, its history, and the version on screen. */
    artifact(agentId: string): HappyAgentArtifactViewerStore;
    contentFocused(): void;
    unsavedDismiss(agentId: string): void;
    failureDismiss(agentId: string): void;
    makeFailureDismiss(): void;
    [Symbol.dispose](): void;
}

/** What the workspace that makes tasks tells it. */
export interface HappyAgentTaskContentsWriter {
    /** One is being made here: it can be written in at once, and is sent once it is made. */
    making(agentId: string, created: Promise<void>): void;
    contentFocus(agentId: string): void;
    makeFailed(failure: NonNullable<HappyAgentTaskContentsSnapshot["makeFailure"]>): void;
    /** What is being made and opened only once it is; undefined once it was settled. */
    makeWaitingSet(waiting: HappyAgentTaskContentsSnapshot["makeWaiting"]): void;
}

type ContentStore =
    | HappyAgentSurfaceDocumentStore
    | HappyAgentTodoListStore
    | HappyAgentArtifactViewerStore;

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
    readonly artifacts: HappyAgentTaskArtifactHost;
    readonly configFollow: (listener: (config: DaemonConfig) => void) => () => void;
}): {
    readonly store: HappyAgentTaskContents;
    readonly writer: HappyAgentTaskContentsWriter;
    readonly taskArtifacts: TaskArtifactHolder;
} {
    const state = createStore<HappyAgentTaskContentsSnapshot>()(() => ({
        shown: [],
        loading: true,
        offered: [],
        unsaved: new Map(),
        failures: new Map(),
        plain: new Set(),
        revision: 0,
    }));
    const contents = new Map<string, ContentStore>();
    /** Those of them that are artifacts. */
    const viewers = new Map<string, TaskArtifactViewerStore>();
    /** Content the server says is not there for this reader, on its way out. */
    const leaving = new Map<string, ReturnType<typeof setTimeout>>();
    /** Artifacts nobody looks at, on their way out too. */
    const unwatched = new Map<string, ReturnType<typeof setTimeout>>();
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
    /** Lets a store go; one asked for again reads anew. */
    const release = (agentId: string): void => {
        clearTimeout(leaving.get(agentId));
        leaving.delete(agentId);
        clearTimeout(unwatched.get(agentId));
        unwatched.delete(agentId);
        const store = contents.get(agentId);
        if (store === undefined) return;
        contents.delete(agentId);
        viewers.delete(agentId);
        store[Symbol.dispose]();
        state.setState({ revision: state.getState().revision + 1 });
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
            setTimeout(() => release(agentId), GONE_SETTLE_MS),
        );
    };
    const artifactWatched = (agentId: string, watched: boolean): void => {
        clearTimeout(unwatched.get(agentId));
        unwatched.delete(agentId);
        if (!watched && !disposed)
            unwatched.set(
                agentId,
                setTimeout(() => release(agentId), ARTIFACT_KEPT_MS),
            );
    };
    const artifactUnsupported = (agentId: string): void => {
        const { plain } = state.getState();
        if (disposed || plain.has(agentId)) return;
        state.setState({ plain: new Set([...plain, agentId]) });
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

    let unsubscribeConfig: (() => void) | undefined;
    const configChanged = (config: DaemonConfig) => {
        const { shown, offered } = happyAgentTaskContentConfigRead({ config });
        const current = state.getState();
        if (
            !current.loading &&
            shown.join() === current.shown.join() &&
            offered.join() === current.offered.join()
        )
            return;
        state.setState({ shown, loading: false, offered });
    };
    const stop = () => {
        unsubscribeConfig?.();
        unsubscribeConfig = undefined;
    };
    let count = 0;
    const store: HappyAgentTaskContents = {
        get: state.getState,
        subscribe(listener) {
            const unsubscribe = state.subscribe(listener);
            if (++count === 1 && !disposed) unsubscribeConfig = deps.configFollow(configChanged);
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
        artifact: (agentId) =>
            contentOf(agentId, () => {
                const viewer = taskArtifactViewerStoreCreate({
                    host: deps.artifacts,
                    sync: deps.sync,
                    agentId,
                    gone: () => gone(agentId),
                    unsupported: () => artifactUnsupported(agentId),
                    watched: (watched) => artifactWatched(agentId, watched),
                });
                if (!disposed) viewers.set(agentId, viewer);
                return viewer;
            }),
        contentFocused() {
            if (state.getState().contentFocus !== undefined)
                state.setState({ contentFocus: undefined });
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
            for (const timer of unwatched.values()) clearTimeout(timer);
            unwatched.clear();
            for (const content of contents.values()) content[Symbol.dispose]();
            contents.clear();
            viewers.clear();
            making.clear();
        },
    };
    return {
        store,
        taskArtifacts: {
            held: () => viewers.keys(),
            judged(verdicts) {
                for (const agentId of taskArtifactsGone(verdicts)) viewers.get(agentId)?.lost();
            },
            withheld(agentIds) {
                for (const agentId of agentIds) viewers.get(agentId)?.confirm();
            },
            returned(agentIds) {
                for (const agentId of agentIds) viewers.get(agentId)?.reread();
            },
        },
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
            contentFocus(agentId) {
                if (!disposed) state.setState({ contentFocus: agentId });
            },
            makeFailed(makeFailure) {
                if (!disposed) state.setState({ makeFailure });
            },
            makeWaitingSet(makeWaiting) {
                if (!disposed) state.setState({ makeWaiting });
            },
        },
    };
}
