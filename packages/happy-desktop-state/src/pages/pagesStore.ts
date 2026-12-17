import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { UserError } from "../types.js";

/*
 * The server's pages: one tree of artifacts at the top of the sidebar, shared
 * with every member (API.md, "Pages").
 *
 * Revisions come from a sequence and may commit out of order, so a revision
 * is only ever compared for equality: an event naming another one reads the
 * tree again. Of the reads and the answers of writes, the one sent last that
 * has come back is held, so a write's answer never undoes a read sent after it.
 */

/** One page: an artifact placed in the tree. */
export interface HappyPageNode {
    readonly artifactId: string;
    /** The page it sits under, or `null` at the top level. */
    readonly parentId: string | null;
    readonly addedBy: string | null;
    readonly addedAt: number;
}

export interface HappyPagesSnapshot {
    readonly status: "loading" | "ready";
    /**
     * Every page in tree order, parents first, with the reader's changes not
     * yet answered laid over the server's.
     */
    readonly nodes: readonly HappyPageNode[];
    /** The pages by artifact, for a quick "is it a page". */
    readonly placed: ReadonlySet<string>;
    /** Whether the reader may arrange the pages (`content.write`); every member reads them. */
    readonly editable: boolean;
    /** New pages whose document the server does not have yet, so nothing reads them. */
    readonly making: ReadonlySet<string>;
    /** The last change the server refused or could not be reached for, until dismissed. */
    readonly failure?: UserError;
}

export interface HappyPagesStore {
    get(): HappyPagesSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Adds the artifact to the tree, or moves it there with its pages:
     * under `parentId` (`null` for the top level), right after its page
     * `afterId`, or first for `null`.
     */
    pagePut(artifactId: string, parentId: string | null, afterId: string | null): void;
    /**
     * Makes an untitled document and adds it as a page where `pagePut` would,
     * shown at once. `created` settles once the server has the document, and
     * rejects with a displayable `UserError` if it refused, which is then also
     * the snapshot's failure. `undefined` while one is still being made.
     */
    pageCreate(
        parentId: string | null,
        afterId: string | null,
    ): { readonly artifactId: string; readonly created: Promise<void> } | undefined;
    /** Takes the page out of the tree; its pages move up into its place. */
    pageRemove(artifactId: string): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

type PageOp =
    | {
          readonly kind: "put";
          readonly artifactId: string;
          readonly parentId: string | null;
          readonly afterId: string | null;
          /** It was a page already when asked: a move, which must not add it back. */
          readonly move: boolean;
          /** A new document's, sent once the server has the document. */
          readonly created?: Promise<void>;
      }
    | { readonly kind: "remove"; readonly artifactId: string };

interface Queued {
    readonly op: PageOp;
    readonly mutationId: string;
}

interface Held {
    readonly nodes: readonly HappyPageNode[];
    readonly revision: number;
}

/** The pages `HAPPY_PAGES_DEPTH` levels deep at most. */
export const HAPPY_PAGES_DEPTH = 8;
const NODES_NONE: readonly HappyPageNode[] = [];
const PLACED_NONE: ReadonlySet<string> = new Set();
const RETRIES = 3;
const EVENTS = ["pages.updated", "artifact.deleted", "policies.changed"] as const;
const noop = () => undefined;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** `{ pages: { revision, nodes } }`, as a read or an answer carries it. */
function pagesRead(value: unknown): Held | undefined {
    const pages = recordOf(recordOf(value)?.pages);
    if (typeof pages?.revision !== "number" || !Array.isArray(pages.nodes)) return undefined;
    return {
        revision: pages.revision,
        nodes: pages.nodes.flatMap((entry): HappyPageNode[] => {
            const node = recordOf(entry);
            if (
                typeof node?.artifactId !== "string" ||
                (node.parentId !== null && typeof node.parentId !== "string") ||
                (node.addedBy !== null && typeof node.addedBy !== "string") ||
                typeof node.addedAt !== "number"
            )
                return [];
            return [
                {
                    artifactId: node.artifactId,
                    parentId: node.parentId,
                    addedBy: node.addedBy,
                    addedAt: node.addedAt,
                },
            ];
        }),
    };
}

/** The tree as each parent's pages in order, the top level under `null`. */
function childrenOf(nodes: readonly HappyPageNode[]): Map<string | null, HappyPageNode[]> {
    const children = new Map<string | null, HappyPageNode[]>();
    for (const node of nodes) {
        const list = children.get(node.parentId);
        if (list === undefined) children.set(node.parentId, [node]);
        else list.push(node);
    }
    return children;
}

/** The tree flat again, parents first; a page whose parent is not in it is left out. */
function flatten(children: ReadonlyMap<string | null, readonly HappyPageNode[]>): HappyPageNode[] {
    const nodes: HappyPageNode[] = [];
    const walk = (parentId: string | null): void => {
        for (const node of children.get(parentId) ?? NODES_NONE) {
            nodes.push(node);
            walk(node.artifactId);
        }
    };
    walk(null);
    return nodes;
}

/** The tree without a page, its pages moved up into its place. */
function nodesWithout(
    nodes: readonly HappyPageNode[],
    artifactId: string,
): readonly HappyPageNode[] {
    const node = nodes.find((entry) => entry.artifactId === artifactId);
    if (node === undefined) return nodes;
    const children = childrenOf(nodes);
    const moved = (children.get(artifactId) ?? []).map((child) => ({
        ...child,
        parentId: node.parentId,
    }));
    children.delete(artifactId);
    const siblings = children.get(node.parentId) ?? [];
    const at = siblings.indexOf(node);
    children.set(node.parentId, [...siblings.slice(0, at), ...moved, ...siblings.slice(at + 1)]);
    return flatten(children);
}

/** How deep a page sits, 0 at the top level; -1 for one not in the tree. */
function depthOf(nodes: readonly HappyPageNode[], artifactId: string): number {
    let depth = -1;
    let at: string | null = artifactId;
    while (at !== null) {
        const node = nodes.find((entry) => entry.artifactId === at);
        if (node === undefined) break;
        depth += 1;
        at = node.parentId;
    }
    return depth;
}

/** How many levels a page's pages go under it, 0 for none. */
function heightOf(nodes: readonly HappyPageNode[], artifactId: string): number {
    let height = 0;
    for (const node of nodes)
        if (node.parentId === artifactId)
            height = Math.max(height, heightOf(nodes, node.artifactId) + 1);
    return height;
}

/**
 * Whether the page, with its pages, fits under `parentId` within
 * `HAPPY_PAGES_DEPTH` levels; a page not in the tree yet counts as one level.
 */
export function happyPagesDepthAllows(
    nodes: readonly HappyPageNode[],
    artifactId: string | null,
    parentId: string | null,
): boolean {
    const under = parentId === null ? 0 : depthOf(nodes, parentId) + 1;
    const height = artifactId === null ? 0 : heightOf(nodes, artifactId);
    return under + height < HAPPY_PAGES_DEPTH;
}

/** The tree with a change laid over it; one it cannot hold changes nothing. */
function opApply(
    nodes: readonly HappyPageNode[],
    op: PageOp,
    now: number,
): readonly HappyPageNode[] {
    if (op.kind === "remove") return nodesWithout(nodes, op.artifactId);
    const was = nodes.find((node) => node.artifactId === op.artifactId);
    if (op.move && was === undefined) return nodes;
    const children = childrenOf(nodes);
    if (op.parentId !== null) {
        // Not under itself, nor under a parent that is not there.
        let at: string | null = op.parentId;
        while (at !== null) {
            if (at === op.artifactId) return nodes;
            const parent = nodes.find((node) => node.artifactId === at);
            if (parent === undefined) return nodes;
            at = parent.parentId;
        }
    }
    const node: HappyPageNode = {
        artifactId: op.artifactId,
        parentId: op.parentId,
        addedBy: was?.addedBy ?? null,
        addedAt: was?.addedAt ?? now,
    };
    if (was !== undefined) {
        const siblings = children.get(was.parentId) ?? [];
        children.set(
            was.parentId,
            siblings.filter((entry) => entry !== was),
        );
    }
    const siblings = children.get(op.parentId) ?? [];
    const after =
        op.afterId === null ? -1 : siblings.findIndex((entry) => entry.artifactId === op.afterId);
    if (op.afterId !== null && after === -1) return nodes;
    children.set(op.parentId, [
        ...siblings.slice(0, after + 1),
        node,
        ...siblings.slice(after + 1),
    ]);
    return flatten(children);
}

function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(finish, milliseconds);
        signal.addEventListener("abort", finish, { once: true });
        function finish(): void {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        }
    });
}

function tooDeep(): HappyCloudRequestRefusal {
    return new HappyCloudRequestRefusal("Too deep", "too_deep", 409, undefined);
}

function pagesErrorOf(error: unknown): UserError {
    if (error instanceof HappyCloudRequestRefusal) {
        if (error.code === "too_deep")
            return new UserError(
                `Pages nest at most ${HAPPY_PAGES_DEPTH} levels deep.`,
                "too_deep",
            );
        if (error.code === "too_many_pages")
            return new UserError("The pages are full: at most 2,000.", "too_many_pages");
        if (error.status === 404)
            return new UserError("That page is no longer there.", "not_found");
    }
    return happyAgentUserError(error);
}

/**
 * The server's pages, kept live while something shows them.
 *
 * The constructor opens nothing. The first subscriber reads the tree and
 * follows `pages.updated`, reading again for any revision other than the one
 * held, and `artifact.deleted`, whose page is left out at once as the server
 * leaves it out. Changes apply at once and are sent one at a time in the
 * order they were made, each under one mutation ID for all its attempts.
 */
export function happyPagesStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    /** Makes an untitled document in no conversation, as `pageCreate` asks. */
    readonly documentCreate: () =>
        | { readonly artifactId: string; readonly created: Promise<void> }
        | undefined;
    readonly now?: () => number;
}): HappyPagesStore {
    const { request, sync } = deps;
    const now = deps.now ?? Date.now;
    const listeners = new Set<() => void>();
    let confirmed: Held | undefined;
    /** Requests are stamped as they are sent; only one sent after what is held is adopted. */
    let stamp = 0;
    let adoptedStamp = 0;
    /** Artifacts seen deleted: their pages are left out, as every read leaves them out. */
    const deleted = new Set<string>();
    let queue: Queued[] = [];
    /**
     * Changes the server made whose answer lost to a read sent before they
     * landed: still laid over the tree until a read sent after `after` is held.
     */
    let settling: { readonly op: PageOp; readonly after: number }[] = [];
    let writing = false;
    /** Whether the reader may arrange the pages, read with the first read and on policy changes. */
    let editable: boolean | undefined;
    let permissionsStale = true;
    /** One more read was asked for. */
    let refresh = false;
    /** The read under way, by the subscription it serves. */
    let reading: AbortSignal | undefined;
    let following: AbortController | undefined;
    const life = new AbortController();
    let snapshot: HappyPagesSnapshot = {
        status: "loading",
        nodes: NODES_NONE,
        placed: PLACED_NONE,
        editable: false,
        making: PLACED_NONE,
    };

    const shownOf = (): Pick<HappyPagesSnapshot, "nodes" | "placed"> => {
        let nodes = confirmed?.nodes ?? NODES_NONE;
        for (const artifactId of deleted) nodes = nodesWithout(nodes, artifactId);
        const at = now();
        for (const { op } of [...settling, ...queue])
            if (!deleted.has(op.artifactId)) nodes = opApply(nodes, op, at);
        // A page unchanged keeps its identity, and an unchanged tree its lists.
        const before = new Map(snapshot.nodes.map((node) => [node.artifactId, node]));
        nodes = nodes.map((node) => {
            const was = before.get(node.artifactId);
            return was !== undefined &&
                was.parentId === node.parentId &&
                was.addedBy === node.addedBy &&
                was.addedAt === node.addedAt
                ? was
                : node;
        });
        if (
            nodes.length === snapshot.nodes.length &&
            nodes.every((node, index) => node === snapshot.nodes[index])
        )
            return { nodes: snapshot.nodes, placed: snapshot.placed };
        return nodes.length === 0
            ? { nodes: NODES_NONE, placed: PLACED_NONE }
            : { nodes, placed: new Set(nodes.map((node) => node.artifactId)) };
    };

    const publish = (next: Partial<HappyPagesSnapshot> = {}): void => {
        const merged = { ...snapshot, ...next };
        snapshot = { ...merged, ...shownOf() };
        for (const listener of listeners) listener();
    };

    /** Holds what a request sent after everything held answered; false when it came too late. */
    const adopt = (held: Held, sent: number): boolean => {
        if (sent <= adoptedStamp) return false;
        adoptedStamp = sent;
        confirmed = held;
        // Anything sent after a change settled holds it, a write's answer as well as a read.
        settling = settling.filter((entry) => entry.after >= sent);
        return true;
    };

    const permissionsRead = async (signal: AbortSignal): Promise<void> => {
        if (!permissionsStale) return;
        // Cleared first, so a policy change heard while this is read asks again.
        permissionsStale = false;
        try {
            const granted = recordOf(
                await happyAgentSyncRead(
                    signal,
                    () => request("GET", "v0/permissions", undefined, undefined, signal),
                    noop,
                ),
            )?.granted;
            editable = Array.isArray(granted) && granted.includes("content.write");
        } catch {
            permissionsStale = true;
        }
    };

    /** One read of the tree, held when nothing sent later is; undefined when it failed. */
    const readOnce = async (signal: AbortSignal): Promise<boolean | undefined> => {
        const sent = (stamp += 1);
        try {
            const held = pagesRead(await request("GET", "v0/pages", undefined, undefined, signal));
            return held !== undefined && adopt(held, sent);
        } catch {
            return undefined;
        }
    };

    /** Reads the tree, and again for every read asked for while one was under way. */
    const reread = (signal: AbortSignal): void => {
        refresh = true;
        if (reading === signal) return;
        // A read left from an earlier subscription ends on its own abort.
        reading = signal;
        void (async () => {
            try {
                while (!signal.aborted && refresh) {
                    refresh = false;
                    await permissionsRead(signal);
                    const sent = (stamp += 1);
                    const held = await happyAgentSyncRead(
                        signal,
                        async () =>
                            pagesRead(
                                await request("GET", "v0/pages", undefined, undefined, signal),
                            ),
                        noop,
                    );
                    if (signal.aborted) return;
                    if (held !== undefined) adopt(held, sent);
                    publish({ status: "ready", editable: editable === true });
                }
            } finally {
                if (reading === signal) reading = undefined;
            }
        })().catch(noop);
    };

    /**
     * A change the tree no longer has room for: about a deleted artifact, or
     * a move of a page someone else took out, which sent would put it back.
     */
    const stale = (op: PageOp): boolean =>
        deleted.has(op.artifactId) ||
        (op.kind === "put" &&
            op.move &&
            !(confirmed?.nodes ?? NODES_NONE).some((node) => node.artifactId === op.artifactId) &&
            // A page whose own adding settles still counts as there.
            !settling.some(
                (entry) => entry.op.kind === "put" && entry.op.artifactId === op.artifactId,
            ));

    /** Sends the queued changes one at a time, in the order they were made. */
    const write = async (): Promise<void> => {
        if (writing) return;
        writing = true;
        try {
            while (queue.length > 0 && !life.signal.aborted) {
                const head = queue[0]!;
                const { op, mutationId } = head;
                const drop = (failure?: unknown): void => {
                    queue = queue.filter((entry) => entry !== head);
                    publish(failure === undefined ? {} : { failure: pagesErrorOf(failure) });
                };
                if (op.kind === "put" && op.created !== undefined) {
                    const made = await op.created.then(
                        () => undefined,
                        (error: unknown) => error ?? new Error("The page was not made."),
                    );
                    if (life.signal.aborted) return;
                    if (made !== undefined) {
                        drop(made);
                        continue;
                    }
                }
                let answer: unknown;
                let failure: unknown;
                let sent = 0;
                let skipped = false;
                for (let attempt = 0; ; attempt += 1) {
                    // Each attempt is sent against the tree as it is now: after a
                    // failure the tree is read first, and a change it no longer
                    // has room for is let go rather than sent again.
                    if (attempt > 0) {
                        // Not sent again without knowing the tree it would land in.
                        const read = await readOnce(life.signal);
                        if (life.signal.aborted) return;
                        if (read === undefined) break;
                    }
                    if (stale(op)) {
                        skipped = true;
                        break;
                    }
                    try {
                        sent = stamp += 1;
                        answer =
                            op.kind === "remove"
                                ? await request(
                                      "DELETE",
                                      `v0/pages/${encodeURIComponent(op.artifactId)}`,
                                      { mutationId },
                                  )
                                : await request("POST", "v0/pages", {
                                      artifactId: op.artifactId,
                                      parentId: op.parentId,
                                      afterId: op.afterId,
                                      mutationId,
                                  });
                        failure = undefined;
                        break;
                    } catch (error) {
                        failure = error;
                        // A concurrent change got there first and nothing was saved: again.
                        const conflict =
                            error instanceof HappyCloudRequestRefusal && error.code === "conflict";
                        if (
                            (error instanceof HappyCloudRequestRefusal && !conflict) ||
                            attempt + 1 >= RETRIES
                        )
                            break;
                        await pause(conflict ? 200 : 500 * 2 ** attempt, life.signal);
                        if (life.signal.aborted) return;
                    }
                }
                if (life.signal.aborted) return;
                if (skipped) {
                    drop();
                    continue;
                }
                const held = pagesRead(answer);
                // An answer that lost to a read sent before the change landed
                // stays laid over the tree until a read sent from now on holds it.
                if (held !== undefined && !adopt(held, sent)) {
                    settling = [...settling, { op, after: stamp }];
                    if (following !== undefined) reread(following.signal);
                }
                if (failure !== undefined) {
                    drop(failure);
                    // What the server holds after a change it refused or did not answer is read again.
                    if (following !== undefined) reread(following.signal);
                } else drop();
            }
        } finally {
            writing = false;
        }
    };

    const enqueue = (op: PageOp): void => {
        if (life.signal.aborted) return;
        queue = [...queue, { op, mutationId: deps.idCreate() }];
        const { failure: _failure, ...rest } = snapshot;
        snapshot = rest;
        publish();
        void write();
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                permissionsStale = true;
                reread(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) {
                    permissionsStale = true;
                    reread(signal);
                }
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                const payload = recordOf(event.payload);
                if (event.type === "policies.changed") {
                    permissionsStale = true;
                    reread(signal);
                    continue;
                }
                if (event.type === "artifact.deleted") {
                    if (typeof payload?.artifactId !== "string") continue;
                    const id = payload.artifactId;
                    deleted.add(id);
                    // Changes still queued about it are let go; the one being sent settles itself.
                    const before = queue.length;
                    queue = queue.filter(
                        (entry, index) => (index === 0 && writing) || entry.op.artifactId !== id,
                    );
                    if (snapshot.placed.has(id) || queue.length !== before) publish();
                    continue;
                }
                if (typeof payload?.revision !== "number") continue;
                if (payload.revision === confirmed?.revision) continue;
                reread(signal);
            }
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (following === undefined) {
                following = new AbortController();
                const signal = AbortSignal.any([following.signal, life.signal]);
                permissionsStale = true;
                reread(signal);
                void followLoop(signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
            };
        },
        pagePut(artifactId, parentId, afterId) {
            if (artifactId === parentId || artifactId === afterId) return;
            if (!happyPagesDepthAllows(snapshot.nodes, artifactId, parentId)) {
                publish({ failure: pagesErrorOf(tooDeep()) });
                return;
            }
            enqueue({
                kind: "put",
                artifactId,
                parentId,
                afterId,
                move: snapshot.placed.has(artifactId),
            });
        },
        pageCreate(parentId, afterId) {
            if (life.signal.aborted) return undefined;
            // Refused before a document is made that would have nowhere to go.
            if (!happyPagesDepthAllows(snapshot.nodes, null, parentId)) {
                publish({ failure: pagesErrorOf(tooDeep()) });
                return undefined;
            }
            const made = deps.documentCreate();
            if (made === undefined) return undefined;
            snapshot = { ...snapshot, making: new Set([...snapshot.making, made.artifactId]) };
            const settle = (): void => {
                const making = new Set(snapshot.making);
                making.delete(made.artifactId);
                publish({ making: making.size === 0 ? PLACED_NONE : making });
            };
            made.created.then(settle, settle);
            enqueue({
                kind: "put",
                artifactId: made.artifactId,
                parentId,
                afterId,
                move: false,
                created: made.created,
            });
            return made;
        },
        pageRemove(artifactId) {
            if (!snapshot.placed.has(artifactId)) return;
            enqueue({ kind: "remove", artifactId });
        },
        failureDismiss() {
            if (snapshot.failure === undefined) return;
            const { failure: _failure, ...rest } = snapshot;
            snapshot = rest;
            publish();
        },
        [Symbol.dispose]() {
            life.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
