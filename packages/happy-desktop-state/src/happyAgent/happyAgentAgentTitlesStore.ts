import { agentArchived } from "../happyAgentConnection/agentArchived.js";
import { deepEqual } from "./happyAgentSupport.js";
import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import type { HappyAgentTaskAbout } from "./happyAgentTypes.js";
import {
    taskArtifactLossesCreate,
    taskArtifactsGone,
    type TaskArtifactHolder,
} from "../taskContent/taskArtifactAccess.js";

/** What one agent a message names reads as, once the host has been asked about it. */
export type HappyAgentAgentTitle =
    | {
          readonly type: "ready";
          /** Its title, or empty while it has none. */
          readonly title: string;
          readonly archived: boolean;
          /** The workspace it is opened through. */
          readonly workspaceId: string;
          /** Epoch milliseconds of its last change. */
          readonly updatedAt: number;
          /** What the task whose own agent this is holds; absent for any other agent. */
          readonly about?: HappyAgentTaskAbout;
      }
    /**
     * There is such an agent, and its conversation is not this reader's to
     * see: someone's private conversation with a bot, or one the server's
     * policies keep from them. Only its existence is known, never its title.
     */
    | { readonly type: "private" }
    /** No agent has this id on this Happy Agent, or this reader may not learn of it. */
    | { readonly type: "missing" };

/** Every agent asked for and read so far, by id; an absent one is still being read. */
export type HappyAgentAgentTitlesSnapshot = ReadonlyMap<string, HappyAgentAgentTitle>;

/**
 * The agents a message names that the session list does not hold: an archived
 * subtask, or any other agent the reader's list leaves out. The list names
 * everything it holds itself; this reads the rest by id, once each, so a link
 * to one is named by its title and opens its conversation to read.
 *
 * `request` only records what is wanted and starts reads; it never publishes
 * in its own call, so a surface may ask while it renders. A read that fails
 * for any reason but the agent not being there is forgotten, so a later
 * request asks again.
 */
export interface HappyAgentAgentTitlesStore {
    get(): HappyAgentAgentTitlesSnapshot;
    subscribe(listener: () => void): () => void;
    /** Owner input: the agents the visible messages name. */
    request(agentIds: readonly string[]): void;
    [Symbol.dispose](): void;
}

/** The agent read by id that is opened through this workspace, if any. */
export function happyAgentAgentTitleOfWorkspace(
    titles: HappyAgentAgentTitlesSnapshot,
    workspaceId: string,
): (HappyAgentAgentTitle & { readonly type: "ready"; readonly id: string }) | undefined {
    for (const [id, agent] of titles)
        if (agent.type === "ready" && agent.workspaceId === workspaceId) return { ...agent, id };
    return undefined;
}

/** The server says the agent is there and its conversation is not the reader's to see. */
function noAccess(error: unknown): boolean {
    return (
        error instanceof HappyAgentApiError && error.status === 403 && error.code === "no_access"
    );
}

function notFound(error: unknown): boolean {
    return (
        error instanceof HappyAgentApiError &&
        (error.status === 404 || error.status === 403 || error.status === 400)
    );
}

const EMPTY: HappyAgentAgentTitlesSnapshot = new Map();

export function happyAgentAgentTitlesStoreCreate(deps: {
    readonly client: Pick<HappyAgentClient, "getAgent">;
    /** It holds the title of one more agent. */
    readonly named?: () => void;
}): HappyAgentAgentTitlesStore & {
    readonly taskArtifacts: TaskArtifactHolder;
    /** The agents it holds that belong to this task. */
    ofTask(taskId: string): readonly string[];
    /** Some may be another's alone now: reads all it holds again. */
    reread(): void;
} {
    const listeners = new Set<() => void>();
    let snapshot = EMPTY;
    /** Everything asked for and read or being read. */
    const wanted = new Set<string>();
    const reads = new AbortController();
    const losses = taskArtifactLossesCreate();
    let rereading = false;
    let rereadAgain = false;

    const agentSet = (agentId: string, title: HappyAgentAgentTitle): void => {
        if (reads.signal.aborted) return;
        const held = snapshot.get(agentId);
        if (held !== undefined && deepEqual(held, title)) return;
        const next = new Map(snapshot);
        next.set(agentId, title);
        snapshot = next;
        for (const listener of listeners) listener();
    };
    /** `strict` lets go of its name when nothing says that the reader may read it. */
    const agentRead = (agentId: string, strict = false): Promise<void> => {
        const mark = losses.mark();
        return deps.client.getAgent(agentId, { signal: reads.signal }).then(
            ({ agent, taskId }) => {
                if (losses.since(mark, agentId)) return;
                if (losses.outdated(mark)) return agentRead(agentId, strict);
                agentSet(agentId, {
                    type: "ready",
                    title: agent.title?.trim() ?? "",
                    archived: agentArchived(agent),
                    workspaceId: taskId ?? agent.workspaceId,
                    updatedAt: agent.updatedAt,
                    ...(agent.about == null ? {} : { about: agent.about }),
                });
                deps.named?.();
            },
            (error: unknown) => {
                if (losses.since(mark, agentId)) return;
                if (noAccess(error) || (strict && snapshot.get(agentId)?.type === "ready"))
                    agentSet(agentId, { type: "private" });
                else if (notFound(error)) agentSet(agentId, { type: "missing" });
                else wanted.delete(agentId);
            },
        );
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (reads.signal.aborted) return () => undefined;
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        request(agentIds) {
            if (reads.signal.aborted) return;
            for (const agentId of agentIds) {
                if (wanted.has(agentId)) continue;
                wanted.add(agentId);
                void agentRead(agentId);
            }
        },
        ofTask: (taskId) =>
            [...snapshot].flatMap(([id, agent]) =>
                agent.type === "ready" && agent.workspaceId === taskId ? [id] : [],
            ),
        reread() {
            if (rereading) {
                rereadAgain = true;
                return;
            }
            rereading = true;
            void (async () => {
                do {
                    rereadAgain = false;
                    // One at a time: nobody waits for these.
                    for (const agentId of snapshot.keys()) {
                        if (reads.signal.aborted) return;
                        await agentRead(agentId);
                    }
                } while (rereadAgain);
            })().finally(() => {
                rereading = false;
            });
        },
        taskArtifacts: {
            named: () =>
                [...snapshot].flatMap(([id, agent]) => (agent.type === "ready" ? [id] : [])),
            judged(verdicts) {
                for (const agentId of taskArtifactsGone(verdicts)) {
                    if (reads.signal.aborted || !wanted.has(agentId)) continue;
                    const held = snapshot.get(agentId);
                    // One on its way may have been answered while it was still the reader's.
                    if (held !== undefined && held.type !== "ready") continue;
                    losses.lost(agentId);
                    agentSet(agentId, { type: "private" });
                }
            },
            withheld(agentIds) {
                void (async () => {
                    for (const [agentId, { type }] of snapshot) {
                        if (reads.signal.aborted) return;
                        if (type === "ready" && agentIds.has(agentId))
                            await agentRead(agentId, true);
                    }
                })();
            },
            returned(agentIds) {
                for (const agentId of agentIds)
                    if (!reads.signal.aborted && wanted.has(agentId)) void agentRead(agentId);
            },
        },
        [Symbol.dispose]() {
            reads.abort();
            listeners.clear();
        },
    };
}
