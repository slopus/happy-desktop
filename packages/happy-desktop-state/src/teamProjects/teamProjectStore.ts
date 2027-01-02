import { createStore } from "zustand/vanilla";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSessionId } from "../happyAgent/happyAgentTypes.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import type { AppApiResponse } from "../spaces/appApi.js";
import {
    spaceCatalogStoreCreate,
    type HappyAgentSpaceCatalogStore,
} from "../spaces/spaceCatalogStore.js";
import {
    projectDecisionsStoreCreate,
    type HappyAgentProjectDecisionsStore,
} from "./projectDecisionsStore.js";
import { projectInboxStoreCreate, type HappyAgentProjectInboxStore } from "./projectInboxStore.js";
import {
    projectOverviewStoreCreate,
    type HappyAgentProjectOverviewStore,
} from "./projectOverviewStore.js";
import { teamProjectRead, type HappyAgentTeamProject } from "./teamProject.js";

/** How often a change is sent before it is given up. */
const ATTEMPTS = 3;
const RESPONSE_MS = 30_000;
/** How long after a read failed it is tried again. */
const RETRY_MS = 5_000;
/** How long a project nobody looks at is kept: tabs move between its pages. */
const KEPT_MS = 60_000;

export interface HappyAgentTeamProjectSnapshot {
    /** Undefined until it was read once. */
    readonly project?: HappyAgentTeamProject;
    /** The people whose main agent is being made, asked for here. */
    readonly agentsMaking: ReadonlySet<string>;
    /** Why a main agent asked for here was not made. */
    readonly agentFailure?: UserError;
}

/** One project, kept current while someone looks: its people and their main agents. */
export interface HappyAgentTeamProjectStore {
    get(): HappyAgentTeamProjectSnapshot;
    subscribe(listener: () => void): () => void;
    agentFailureDismiss(): void;
}

/** The projects of one Happy Cloud server, each by its coordinator's agent ID. */
export interface HappyAgentTeamProjects {
    /** The reader; undefined until the server has said. */
    viewerId(): string | undefined;
    project(projectId: string): HappyAgentTeamProjectStore;
    /** What the coordinator put on a project's Overview. */
    overview(projectId: string): HappyAgentProjectOverviewStore;
    /** What a project's agents wait for people to answer. */
    inbox(projectId: string): HappyAgentProjectInboxStore;
    /** What was decided in a project. */
    decisions(projectId: string): HappyAgentProjectDecisionsStore;
    /** The Spaces there are to pin, in a list of its own, so the Spaces page keeps its search. */
    spaces(): HappyAgentSpaceCatalogStore;
    /** Told whether a project has an Overview, by its task's ID: now, and whenever one comes or goes. */
    overviewsFollow(listener: (taskId: string, has: boolean) => void): () => void;
    /**
     * One person's main agent there, made when they have none yet; asked again
     * while it is being made, the same answer. Undefined when it was not made,
     * which the project's `agentFailure` says why.
     */
    agentEnsure(projectId: string, userId: string): Promise<HappyAgentSessionId | undefined>;
    [Symbol.dispose](): void;
}

const NOBODY: ReadonlySet<string> = new Set();

/** Constructing it opens nothing; a project is read and followed while it is subscribed to. */
export function teamProjectsCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    readonly viewerId: () => string | undefined;
    /** Where the server serves pictures from. */
    readonly endpoint: string;
    /** Sends what the apps on an Overview ask; absent leaves their cards without a live face. */
    readonly response?: AppApiResponse;
}): HappyAgentTeamProjects {
    const { request, sync, idCreate } = deps;
    /** The projects known to have an Overview or not, by their tasks. */
    const overviews = new Map<string, boolean>();
    const overviewsListeners = new Set<(taskId: string, has: boolean) => void>();
    let disposed = false;
    let spaces: HappyAgentSpaceCatalogStore | undefined;
    const entries = new Map<string, ReturnType<typeof entryCreate>>();
    const life = new AbortController();

    const entryCreate = (projectId: string) => {
        const state = createStore<HappyAgentTeamProjectSnapshot>()(() => ({
            agentsMaking: NOBODY,
        }));
        const path = `v0/projects/${encodeURIComponent(projectId)}`;
        const makes = new Map<string, Promise<HappyAgentSessionId | undefined>>();
        /** Counts what was adopted, so a read that began before a change was answered is dropped. */
        let adopted = 0;
        let stream: AbortController | undefined;
        let reading = false;
        let again = false;
        let retry: ReturnType<typeof setTimeout> | undefined;
        let letGo: ReturnType<typeof setTimeout> | undefined;
        let count = 0;

        const adopt = (project: HappyAgentTeamProject): void => {
            adopted += 1;
            state.setState({ project });
            const has = project.overview === true;
            if (overviews.get(project.taskId) === has) return;
            overviews.set(project.taskId, has);
            for (const listener of overviewsListeners) listener(project.taskId, has);
        };
        const read = async (signal: AbortSignal): Promise<void> => {
            if (signal.aborted) return;
            if (reading) {
                again = true;
                return;
            }
            clearTimeout(retry);
            reading = true;
            const before = adopted;
            try {
                const project = teamProjectRead(
                    await request(
                        "GET",
                        path,
                        undefined,
                        undefined,
                        AbortSignal.any([signal, AbortSignal.timeout(RESPONSE_MS)]),
                    ),
                );
                if (!signal.aborted && adopted === before) adopt(project);
            } catch (caught) {
                // One the reader lost is taken from their list by its task; the
                // hint that gives it back reads it again.
                if (!signal.aborted && !(caught instanceof HappyCloudRequestRefusal))
                    retry = setTimeout(() => void read(signal), RETRY_MS);
            } finally {
                reading = false;
            }
            if (again && !signal.aborted) {
                again = false;
                void read(signal);
            }
        };
        const follow = async (signal: AbortSignal): Promise<void> => {
            let dropped = false;
            for await (const input of sync.follow({ signal, events: ["project.updated"] })) {
                if (input.kind !== "update") continue;
                const { update } = input;
                if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
                else if (update.kind === "connected") {
                    if (dropped) void read(signal);
                    dropped = false;
                } else if (update.kind === "event") {
                    const payload = update.event.payload as { readonly projectId?: unknown } | null;
                    if (payload?.projectId === projectId) void read(signal);
                }
            }
        };
        const start = (): void => {
            stream = new AbortController();
            const { signal } = stream;
            void read(signal);
            void follow(signal).catch(() => undefined);
        };
        const stop = (): void => {
            stream?.abort();
            stream = undefined;
            clearTimeout(retry);
            again = false;
        };
        const making = (userId: string, on: boolean): void => {
            const agentsMaking = new Set(state.getState().agentsMaking);
            if (on) agentsMaking.add(userId);
            else agentsMaking.delete(userId);
            state.setState({ agentsMaking });
        };
        /** Asks for one person's main agent, the same request each time; a refusal is final. */
        const agentMake = async (userId: string): Promise<HappyAgentSessionId | undefined> => {
            const body = { userId, mutationId: idCreate() };
            for (let attempt = 1; ; attempt += 1) {
                try {
                    const project = teamProjectRead(
                        await request(
                            "POST",
                            `${path}/agent`,
                            body,
                            undefined,
                            AbortSignal.any([life.signal, AbortSignal.timeout(RESPONSE_MS)]),
                        ),
                    );
                    adopt(project);
                    return (project.members.find((member) => member.userId === userId)?.agentId ??
                        undefined) as HappyAgentSessionId | undefined;
                } catch (caught) {
                    if (life.signal.aborted) return undefined;
                    if (caught instanceof HappyCloudRequestRefusal || attempt >= ATTEMPTS) {
                        state.setState({ agentFailure: happyAgentUserError(caught) });
                        return undefined;
                    }
                    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1)));
                }
            }
        };

        const store: HappyAgentTeamProjectStore = {
            get: state.getState,
            subscribe(listener) {
                const unsubscribe = state.subscribe(listener);
                clearTimeout(letGo);
                if (++count === 1 && !disposed && stream === undefined) start();
                let released = false;
                return () => {
                    if (released) return;
                    released = true;
                    unsubscribe();
                    if (--count === 0) letGo = setTimeout(stop, KEPT_MS);
                };
            },
            agentFailureDismiss() {
                if (state.getState().agentFailure !== undefined)
                    state.setState({ agentFailure: undefined });
            },
        };
        let overview: HappyAgentProjectOverviewStore | undefined;
        let inbox: HappyAgentProjectInboxStore | undefined;
        let decisions: HappyAgentProjectDecisionsStore | undefined;
        return {
            store,
            overview: () =>
                (overview ??= projectOverviewStoreCreate({
                    request,
                    sync,
                    idCreate,
                    endpoint: deps.endpoint,
                    projectId,
                    ...(deps.response === undefined ? {} : { response: deps.response }),
                })),
            inbox: () =>
                (inbox ??= projectInboxStoreCreate({
                    request,
                    sync,
                    idCreate,
                    viewerId: deps.viewerId,
                    projectId,
                })),
            decisions: () =>
                (decisions ??= projectDecisionsStoreCreate({ request, sync, idCreate, projectId })),
            agentEnsure(userId: string): Promise<HappyAgentSessionId | undefined> {
                const held = makes.get(userId);
                if (held !== undefined) return held;
                store.agentFailureDismiss();
                making(userId, true);
                const made = agentMake(userId).finally(() => {
                    makes.delete(userId);
                    making(userId, false);
                });
                makes.set(userId, made);
                return made;
            },
            [Symbol.dispose]() {
                clearTimeout(letGo);
                stop();
                overview?.[Symbol.dispose]();
                inbox?.[Symbol.dispose]();
                decisions?.[Symbol.dispose]();
            },
        };
    };
    const entryOf = (projectId: string) => {
        let entry = entries.get(projectId);
        if (entry === undefined) {
            entry = entryCreate(projectId);
            entries.set(projectId, entry);
        }
        return entry;
    };

    return {
        viewerId: deps.viewerId,
        project: (projectId) => entryOf(projectId).store,
        overview: (projectId) => entryOf(projectId).overview(),
        inbox: (projectId) => entryOf(projectId).inbox(),
        decisions: (projectId) => entryOf(projectId).decisions(),
        spaces: () => (spaces ??= spaceCatalogStoreCreate(request, sync)),
        overviewsFollow(listener) {
            const own = (taskId: string, has: boolean) => listener(taskId, has);
            overviewsListeners.add(own);
            for (const [taskId, has] of overviews) own(taskId, has);
            return () => overviewsListeners.delete(own);
        },
        agentEnsure: (projectId, userId) =>
            disposed ? Promise.resolve(undefined) : entryOf(projectId).agentEnsure(userId),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            life.abort();
            overviewsListeners.clear();
            spaces?.[Symbol.dispose]();
            for (const entry of entries.values()) entry[Symbol.dispose]();
            entries.clear();
        },
    };
}
