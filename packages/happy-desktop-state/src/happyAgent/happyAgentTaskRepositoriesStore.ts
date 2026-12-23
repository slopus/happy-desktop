import { createStore } from "zustand/vanilla";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";
import type { HappyAgentTaskId } from "./happyAgentTypes.js";

/** One place a task's agent, or one of its subtasks, checked a repository out. */
export interface HappyAgentTaskRepositoryCheckout {
    readonly id: string;
    /** The agent in the task's tree that holds it. */
    readonly agentId: string;
    /** Where it is, relative to that agent's workspace root. */
    readonly folder: string;
    readonly branch: string;
    readonly status: "pending" | "ready" | "failed";
    /** That agent is scoped to this checkout alone. */
    readonly scoped: boolean;
    /** The computer it is on; null until one is attached. */
    readonly computer: { readonly id: string; readonly name: string } | null;
    /** What it changed against the commit it started from; null until Git has looked at it. */
    readonly changes: HappyAgentTaskRepositoryChanges | null;
}

/** What one checkout changed, as Git counts it. */
export interface HappyAgentTaskRepositoryChanges {
    readonly changedFiles: number;
    readonly insertions: number;
    readonly deletions: number;
    /** False when Git could not compare it, so zero counts do not claim a clean checkout. */
    readonly comparable: boolean;
}

/** One of the team's repositories, as a task works in it. */
export interface HappyAgentTaskRepository {
    readonly id: string;
    /** The name the team gave it. */
    readonly name: string;
    /** `owner/name` on its host, which tells apart two repositories named alike. */
    readonly path: string;
    /** Its photo, painted from the ThumbHash until it loads; null without one. */
    readonly avatar: { readonly url: string; readonly thumbhash: string } | null;
    /** In the order they were made. */
    readonly checkouts: readonly HappyAgentTaskRepositoryCheckout[];
}

/** A repository's name and photo as the server last answered for it. */
export interface HappyAgentRepositoryLook {
    readonly name: string;
    readonly avatar: { readonly url: string; readonly thumbhash: string } | null;
}

export interface HappyAgentTaskRepositoriesSnapshot {
    /**
     * `unsupported` is a server that does not say `capabilities.taskRepositories`
     * or has no such route, where no task shows repositories.
     */
    readonly status: "loading" | "ready" | "unsupported";
    /** Why the last read failed; what was read before stays. */
    readonly error?: UserError;
    /**
     * Each joined task's repositories across its whole subtask tree, first
     * checked out first. A task working in none is absent.
     */
    readonly tasks: ReadonlyMap<HappyAgentTaskId, readonly HappyAgentTaskRepository[]>;
    /**
     * Repositories changed since this store started following, read again from
     * the server by id: their current name and photo, or `null` once deleted.
     * An agent's `scope` carries the name and photo it was read with and is not
     * sent again when they change, so a scoped agent outside every joined task
     * (a bot's subtask) takes them from here.
     */
    readonly changed: ReadonlyMap<string, HappyAgentRepositoryLook | null>;
}

/** The repositories of every task the reader has joined, read while something shows them. */
export interface HappyAgentTaskRepositoriesStore {
    get(): HappyAgentTaskRepositoriesSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

const NONE: ReadonlyMap<HappyAgentTaskId, readonly HappyAgentTaskRepository[]> = new Map();
const UNCHANGED: ReadonlyMap<string, HappyAgentRepositoryLook | null> = new Map();
const LOADING: HappyAgentTaskRepositoriesSnapshot = {
    status: "loading",
    tasks: NONE,
    changed: UNCHANGED,
};
/** The first wait after a failed read; each failure in a row doubles it, up to the longest. */
const RETRY_MS = 5_000;
const RETRY_LONGEST_MS = 60_000;
/** The least time between two reads of every task: the server checks each one the reader joined. */
const ALL_SPACING_MS = 5_000;
/** How often checkouts in no joined task may have every task read again, in case one is by now. */
const ELSEWHERE_MS = 5 * 60_000;
/** What can change which repositories a task is in, or how one looks. */
const EVENTS = [
    "checkout.updated",
    "checkout.deleted",
    "repository.updated",
    "repository.deleted",
    "task.joined",
] as const;

/** One of `EVENTS` as it arrived; its payload is read where it is applied. */
interface RepositoriesEvent {
    readonly type: string;
    readonly payload: unknown;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value !== "" ? value : null;
}

function arrayOf(value: unknown): readonly unknown[] {
    return Array.isArray(value) ? value : [];
}

function count(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function changesRead(value: unknown): HappyAgentTaskRepositoryChanges | null {
    const changes = recordOf(value);
    return changes
        ? {
              changedFiles: count(changes.changedFiles),
              insertions: count(changes.insertions),
              deletions: count(changes.deletions),
              comparable: changes.comparison === "ready",
          }
        : null;
}

function statusRead(value: unknown): HappyAgentTaskRepositoryCheckout["status"] {
    return value === "ready" || value === "failed" ? value : "pending";
}

function checkoutRead(value: unknown): HappyAgentTaskRepositoryCheckout | undefined {
    const checkout = recordOf(value);
    const id = textOrNull(checkout?.checkoutId);
    const agentId = textOrNull(checkout?.agentId);
    if (!checkout || id === null || agentId === null) return undefined;
    const computer = recordOf(checkout.computer);
    const computerId = textOrNull(computer?.id);
    return {
        id,
        agentId,
        folder: textOrNull(checkout.folder) ?? "",
        branch: textOrNull(checkout.branch) ?? "",
        status: statusRead(checkout.status),
        scoped: checkout.scoped === true,
        computer:
            computerId === null
                ? null
                : { id: computerId, name: textOrNull(computer?.name) ?? computerId },
        changes: changesRead(checkout.changes),
    };
}

/**
 * Reads the repositories of every task the reader has joined from Happy Cloud.
 * The route is the cluster's own and not in the published client, so its JSON
 * is checked here, at that boundary, and carried typed from here on.
 *
 * Reading every task costs the server a permission check for each task the
 * reader ever joined, and a checkout is announced to the whole team each time
 * its line counts change. So an event is applied to the list where it says
 * enough, one task's tree is read where that settles it, and every task is
 * read only on connecting and for a checkout nothing here can place: one read
 * at a time, spaced apart. What arrives during a read is applied again to its
 * answer, which may predate it.
 */
export function happyAgentTaskRepositoriesStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    /** Where the server serves repository pictures from. */
    readonly endpoint: string;
    readonly sync: HappyAgentSync;
    /** A task's own agent, where the connection has the task. */
    readonly taskAgent: (taskId: HappyAgentTaskId) => string | undefined;
}): HappyAgentTaskRepositoriesStore {
    const store = createStore<HappyAgentTaskRepositoriesSnapshot>()(() => LOADING);
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let allWanted = false;
    const tasksWanted = new Set<HappyAgentTaskId>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    /** No read starts before this, after one that failed. */
    let retryAt = 0;
    /** When every task was last read, and before when it is not read again. */
    let allReadAt = 0;
    let allNextAt = 0;
    /** What arrived during the read in flight. */
    let journal: RepositoriesEvent[] = [];
    /** Each task's own agent, as the server listed them. */
    const roots = new Map<HappyAgentTaskId, string>();
    /** Checkouts the next read of every task is to place, and those one did not list. */
    let sought = new Set<string>();
    const elsewhere = new Set<string>();
    let follow: AbortController | undefined;

    const avatarRead = (
        id: string,
        value: unknown,
    ): { readonly url: string; readonly thumbhash: string } | null => {
        const thumbhash = textOrNull(recordOf(value)?.thumbhash);
        return thumbhash === null
            ? null
            : {
                  url: happyAgentImageUrl(
                      deps.endpoint,
                      `/v0/repositories/${encodeURIComponent(id)}/avatar`,
                      thumbhash,
                  ),
                  thumbhash,
              };
    };

    const repositoryRead = (value: unknown): HappyAgentTaskRepository | undefined => {
        const repository = recordOf(value);
        const id = textOrNull(repository?.repositoryId);
        if (!repository || id === null) return undefined;
        const checkouts: HappyAgentTaskRepositoryCheckout[] = [];
        for (const entry of arrayOf(repository.checkouts)) {
            const checkout = checkoutRead(entry);
            if (checkout) checkouts.push(checkout);
        }
        return {
            id,
            name: textOrNull(repository.name) ?? id,
            path: textOrNull(repository.path) ?? "",
            avatar: avatarRead(id, repository.avatar),
            checkouts,
        };
    };

    const repositoriesRead = (value: unknown): readonly HappyAgentTaskRepository[] =>
        arrayOf(value).flatMap((entry) => {
            const repository = repositoryRead(entry);
            return repository ? [repository] : [];
        });

    const unsupported = (): void => {
        allWanted = false;
        tasksWanted.clear();
        if (!disposed && store.getState().status !== "unsupported")
            store.setState({ status: "unsupported", tasks: NONE, changed: UNCHANGED }, true);
    };

    const tasksSet = (
        tasks: ReadonlyMap<HappyAgentTaskId, readonly HappyAgentTaskRepository[]>,
    ): void => {
        store.setState({ status: "ready", tasks, changed: store.getState().changed }, true);
    };

    /** One task's list, which leaves the map when it is empty and keeps its identity unchanged. */
    const taskSet = (
        taskId: HappyAgentTaskId,
        repositories: readonly HappyAgentTaskRepository[],
    ): void => {
        const tasks = store.getState().tasks;
        const before = tasks.get(taskId);
        if (before === undefined ? repositories.length === 0 : deepEqual(before, repositories))
            return;
        const next = new Map(tasks);
        if (repositories.length === 0) next.delete(taskId);
        else next.set(taskId, repositories);
        tasksSet(next);
    };

    const checkoutFind = (
        matches: (checkout: HappyAgentTaskRepositoryCheckout) => boolean,
    ):
        | {
              readonly taskId: HappyAgentTaskId;
              readonly checkout: HappyAgentTaskRepositoryCheckout;
          }
        | undefined => {
        for (const [taskId, repositories] of store.getState().tasks)
            for (const repository of repositories) {
                const checkout = repository.checkouts.find(matches);
                if (checkout) return { taskId, checkout };
            }
        return undefined;
    };

    /** Puts `next` in the place of a listed checkout, or takes it out. */
    const checkoutSet = (
        taskId: HappyAgentTaskId,
        checkoutId: string,
        next: HappyAgentTaskRepositoryCheckout | undefined,
    ): void => {
        const repositories = store.getState().tasks.get(taskId) ?? [];
        taskSet(
            taskId,
            repositories.flatMap((repository) => {
                if (!repository.checkouts.some((checkout) => checkout.id === checkoutId))
                    return [repository];
                const checkouts = repository.checkouts.flatMap((checkout) =>
                    checkout.id !== checkoutId ? [checkout] : next ? [next] : [],
                );
                return checkouts.length === 0 ? [] : [{ ...repository, checkouts }];
            }),
        );
    };

    /** Changes one repository wherever a task lists it; `undefined` takes it out. */
    const repositorySet = (
        id: string,
        change: (repository: HappyAgentTaskRepository) => HappyAgentTaskRepository | undefined,
    ): void => {
        for (const [taskId, repositories] of store.getState().tasks) {
            if (!repositories.some((repository) => repository.id === id)) continue;
            taskSet(
                taskId,
                repositories.flatMap((repository) => {
                    const next = repository.id === id ? change(repository) : repository;
                    return next ? [next] : [];
                }),
            );
        }
    };

    const allRead = async (): Promise<void> => {
        const seeking = sought;
        sought = new Set();
        const startedAt = Date.now();
        let answer: unknown;
        try {
            answer = await deps.request("GET", "v0/tasks/repositories");
        } catch (error) {
            for (const id of seeking) sought.add(id);
            // A server from before task repositories has no such route.
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                unsupported();
                return;
            }
            allWanted = true;
            throw error;
        }
        if (disposed) return;
        allReadAt = Date.now();
        // A slow server is left alone for longer than it took to answer.
        allNextAt = allReadAt + Math.max(ALL_SPACING_MS, 2 * (allReadAt - startedAt));
        const previous = store.getState().tasks;
        const tasks = new Map<HappyAgentTaskId, readonly HappyAgentTaskRepository[]>();
        let changed = false;
        for (const entry of arrayOf(recordOf(answer)?.tasks)) {
            const task = recordOf(entry);
            const taskId = textOrNull(task?.taskId) as HappyAgentTaskId | null;
            if (taskId === null) continue;
            const root = textOrNull(task?.agentId);
            if (root !== null) roots.set(taskId, root);
            const repositories = repositoriesRead(task?.repositories);
            if (repositories.length === 0) continue;
            // An unchanged task keeps its list, so its row is not drawn again.
            const before = previous.get(taskId);
            if (before !== undefined && deepEqual(before, repositories)) {
                tasks.set(taskId, before);
                continue;
            }
            tasks.set(taskId, repositories);
            changed = true;
        }
        tasksSet(changed || tasks.size !== previous.size ? tasks : previous);
        for (const id of seeking)
            if (!checkoutFind((checkout) => checkout.id === id)) elsewhere.add(id);
    };

    const taskRead = async (taskId: HappyAgentTaskId, root: string): Promise<void> => {
        let answer: unknown;
        try {
            answer = await deps.request(
                "GET",
                `v0/agents/${encodeURIComponent(root)}/repositories`,
            );
        } catch (error) {
            // The task is gone, or no longer the reader's to see.
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                if (!disposed) taskSet(taskId, []);
                return;
            }
            tasksWanted.add(taskId);
            throw error;
        }
        if (!disposed) taskSet(taskId, repositoriesRead(recordOf(answer)?.repositories));
    };

    const rootOf = (taskId: HappyAgentTaskId): string | undefined => {
        const root = roots.get(taskId) ?? deps.taskAgent(taskId);
        if (root !== undefined) roots.set(taskId, root);
        return root;
    };

    const allWant = (): void => {
        allWanted = true;
        // Every task's read answers for each of them.
        tasksWanted.clear();
        next();
    };

    const taskWant = (taskId: HappyAgentTaskId): void => {
        if (allWanted) return;
        if (rootOf(taskId) === undefined) {
            allWant();
            return;
        }
        tasksWanted.add(taskId);
        next();
    };

    /** Starts the next read wanted, or waits until it may start. One runs at a time. */
    function next(): void {
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        if (disposed || reading || listeners.size === 0) return;
        const [taskId] = tasksWanted;
        if (!allWanted && taskId === undefined) return;
        const health = deps.sync.health();
        // Asked again once the connection has said what it serves.
        if (health === undefined) return;
        if (!happyAgentHealthCapability(health, "taskRepositories")) {
            unsupported();
            return;
        }
        const wait = Math.max(retryAt, allWanted ? allNextAt : 0) - Date.now();
        if (wait > 0) {
            timer = setTimeout(next, wait);
            return;
        }
        let read: Promise<void>;
        reading = true;
        if (allWanted) {
            allWanted = false;
            read = allRead();
        } else {
            tasksWanted.delete(taskId!);
            read = taskRead(taskId!, rootOf(taskId!)!);
        }
        void read
            .then(
                () => {
                    failures = 0;
                    retryAt = 0;
                },
                (error: unknown) => {
                    if (disposed) return;
                    const delay = Math.min(RETRY_MS * 2 ** failures, RETRY_LONGEST_MS);
                    failures += 1;
                    // Spread out, so windows that failed together do not all ask again together.
                    retryAt = Date.now() + delay * (0.75 + Math.random() / 2);
                    store.setState({ error: happyAgentUserError(error) });
                },
            )
            .finally(() => {
                reading = false;
                const arrived = journal;
                journal = [];
                if (disposed) return;
                for (const event of arrived) eventApply(event);
                next();
            });
    }

    const lookSet = (id: string, look: HappyAgentRepositoryLook | null): void => {
        const changed = store.getState().changed;
        const before = changed.get(id);
        if (before !== undefined && deepEqual(before, look)) return;
        store.setState({ changed: new Map(changed).set(id, look) });
    };

    /**
     * Reads one changed repository again. The event only says it changed; what
     * it is now is the server's answer, and one that is gone answers 404.
     */
    const repositoryLookRead = (id: string): void => {
        void deps.request("GET", `v0/repositories/${encodeURIComponent(id)}`).then(
            (answer) => {
                if (disposed) return;
                const record = recordOf(answer);
                const repository = recordOf(record?.repository) ?? record;
                const look: HappyAgentRepositoryLook = {
                    name: textOrNull(repository?.name) ?? id,
                    avatar: avatarRead(id, repository?.avatar),
                };
                lookSet(id, look);
                repositorySet(id, (listed) => ({ ...listed, ...look }));
            },
            (error: unknown) => {
                if (disposed) return;
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    repositoryGone(id);
                    return;
                }
                allWant();
            },
        );
    };

    const repositoryGone = (id: string): void => {
        lookSet(id, null);
        repositorySet(id, () => undefined);
    };

    /** A checkout as `checkout.updated` carries it: whole, but its computer only by ID. */
    const checkoutUpdated = (payload: Record<string, unknown> | undefined): void => {
        const view = recordOf(payload?.checkout);
        const id = textOrNull(view?.id);
        if (!view || id === null) {
            allWant();
            return;
        }
        const listed = checkoutFind((checkout) => checkout.id === id);
        if (listed === undefined) {
            // The read in flight may list it; it is looked for again once that has answered.
            if (reading) return;
            if (elsewhere.has(id) && Date.now() - allReadAt < ELSEWHERE_MS) return;
            const agentId = textOrNull(view.agentId);
            const taskId =
                checkoutFind((checkout) => checkout.agentId === agentId)?.taskId ??
                [...roots].find(([, root]) => root === agentId)?.[0];
            if (taskId !== undefined) {
                taskWant(taskId);
                return;
            }
            sought.add(id);
            allWant();
            return;
        }
        const { taskId, checkout } = listed;
        const computerId = textOrNull(view.computerId);
        const computer =
            computerId === null
                ? null
                : checkout.computer?.id === computerId
                  ? checkout.computer
                  : checkoutFind((other) => other.computer?.id === computerId)?.checkout.computer;
        checkoutSet(taskId, id, {
            ...checkout,
            folder: textOrNull(view.folder) ?? "",
            branch: textOrNull(view.branch) ?? "",
            status: statusRead(view.status),
            computer: computer === undefined ? checkout.computer : computer,
            changes: changesRead(view.changes),
        });
        // A computer no listed checkout is on has a name only the server can say.
        if (computer === undefined && !reading) taskWant(taskId);
    };

    /**
     * Applies one event, in the order the stream sent them: a checkout's
     * version does not move with its line counts, so it cannot order them.
     */
    const eventApply = (event: RepositoriesEvent): void => {
        if (store.getState().status === "unsupported") return;
        if (reading) journal.push(event);
        const payload = recordOf(event.payload);
        const repositoryId = textOrNull(payload?.repositoryId);
        switch (event.type) {
            case "checkout.updated":
                checkoutUpdated(payload);
                return;
            case "checkout.deleted": {
                const id = textOrNull(payload?.checkoutId);
                if (id === null) return;
                sought.delete(id);
                elsewhere.delete(id);
                const listed = checkoutFind((checkout) => checkout.id === id);
                if (listed) checkoutSet(listed.taskId, id, undefined);
                return;
            }
            case "repository.updated":
                if (repositoryId !== null) repositoryLookRead(repositoryId);
                return;
            case "repository.deleted":
                if (repositoryId !== null) repositoryGone(repositoryId);
                return;
            case "task.joined": {
                if (reading) return;
                const taskId = textOrNull(recordOf(payload?.membership)?.taskId);
                if (taskId === null) allWant();
                else taskWant(taskId as HappyAgentTaskId);
                return;
            }
        }
    };

    const followStart = (): void => {
        if (follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: [...EVENTS],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The first read was sent after this subscription was installed;
                // a first bootstrap brings the health that read may have lacked.
                if (input.kind === "error" || (greeting && input.kind === "reconcile")) continue;
                // News of the connection itself, which the follower replays on
                // subscribing, changes no repository.
                if (
                    input.kind === "update" &&
                    input.update.kind !== "event" &&
                    input.update.kind !== "state_lost"
                )
                    continue;
                if (input.kind === "update" && input.update.kind === "event") {
                    // The published client does not name these events.
                    eventApply(input.update.event as RepositoriesEvent);
                    continue;
                }
                // A new bootstrap or a gap in the stream: anything may have changed.
                allWant();
            }
        })().catch(() => undefined);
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
                queueMicrotask(allWant);
            }
            return () => {
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size > 0) return;
                follow?.abort();
                follow = undefined;
                if (timer !== undefined) clearTimeout(timer);
                timer = undefined;
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            follow?.abort();
            follow = undefined;
            if (timer !== undefined) clearTimeout(timer);
            timer = undefined;
            listeners.clear();
        },
    };
}
