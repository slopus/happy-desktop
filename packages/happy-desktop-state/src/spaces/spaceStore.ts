import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import { listOf, recordOf } from "../handbook/handbookRead.js";
import { UserError } from "../types.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import {
    spaceAgentStatusRead,
    spaceChangeRead,
    spaceLayoutRead,
    spaceNodeRead,
    spaceRead,
} from "./spaceRead.js";
import {
    happyAgentSpaceRoleEdits,
    type HappyAgentSpace,
    type HappyAgentSpaceId,
    type HappyAgentSpaceMembersSheet,
    type HappyAgentSpaceNode,
    type HappyAgentSpaceNodeId,
    type HappyAgentSpaceNodeLayout,
    type HappyAgentSpacePerson,
    type HappyAgentSpaceRole,
    type HappyAgentSpaceSnapshot,
    type HappyAgentSpaceStore,
    type HappyAgentSpaceTeam,
} from "./spaceTypes.js";

/** How many of a node's latest changes its history reads. */
const HISTORY_LIMIT = 200;
/** How often a drag tells the Space's other viewers where it is. */
const MOVING_INTERVAL_MS = 60;
/** How long another person's drag is shown after their last frame, should their drop never arrive. */
const MOVING_STALE_MS = 2_000;

const NODES_NONE: ReadonlyMap<HappyAgentSpaceNodeId, HappyAgentSpaceNode> = new Map();
const MOVING_NONE: ReadonlyMap<HappyAgentSpaceNodeId, HappyAgentSpaceNodeLayout> = new Map();
const PEOPLE_NONE: ReadonlyMap<string, HappyAgentSpacePerson> = new Map();
const SAVING_NONE: ReadonlySet<string> = new Set();

/** A layout this window asked for, held over the node until the cluster answers. */
interface LayoutPending {
    readonly layout: HappyAgentSpaceNodeLayout;
    readonly mutationId: string;
}

/** What the canvas last drew for a node, and from what, so an unchanged node keeps its object. */
interface NodeShown {
    readonly held: HappyAgentSpaceNode;
    readonly pending: LayoutPending | undefined;
    readonly shown: HappyAgentSpaceNode;
}

function statusOf(error: unknown): number | undefined {
    return error instanceof HappyCloudRequestRefusal ? error.status : undefined;
}

function layoutSame(left: HappyAgentSpaceNodeLayout, right: HappyAgentSpaceNodeLayout): boolean {
    return (
        left.x === right.x &&
        left.y === right.y &&
        left.width === right.width &&
        left.height === right.height &&
        left.z === right.z
    );
}

/** What a refused change means, in words the canvas can show. */
function changeRefusal(error: unknown, action: string): UserError {
    switch (statusOf(error)) {
        case 403:
            return new UserError(`Your role in this Space doesn't let you ${action}.`, "forbidden");
        case 404:
            return new UserError("That is no longer in this Space.", "not_found", error);
        case 409:
            return new UserError(
                "Someone changed this node since you opened it. Try again.",
                "version_conflict",
                error,
            );
    }
    return happyAgentUserError(error);
}

/**
 * One Space's canvas: the Space, every node on it, and the reader's own
 * changes laid over them until the cluster answers. It follows `space.*`
 * events while it is on screen and applies each node it carries by version;
 * a reconnect, or an agent node whose agent it has not read, reads the whole
 * Space again. Agent nodes' status follows `agent.updated`.
 */
export function happyAgentSpaceStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
    /** Where the server serves people's pictures from. */
    readonly endpoint: string;
    readonly spaceId: HappyAgentSpaceId;
    readonly now?: () => number;
}): HappyAgentSpaceStore {
    const now = deps.now ?? Date.now;
    const idCreate = cuid2Create(now);
    const spacePath = `v0/spaces/${encodeURIComponent(deps.spaceId)}`;
    const nodePath = (nodeId: HappyAgentSpaceNodeId): string =>
        `${spacePath}/nodes/${encodeURIComponent(nodeId)}`;
    const store = createStore<HappyAgentSpaceSnapshot>()(() => ({
        spaceId: deps.spaceId,
        status: "loading",
        space: null,
        nodes: NODES_NONE,
        moving: MOVING_NONE,
    }));

    /** Every node as the cluster last said, by ID. */
    const held = new Map<HappyAgentSpaceNodeId, HappyAgentSpaceNode>();
    /** Nodes deleted while a read was out, by the version their deletion made. */
    const deleted = new Map<HappyAgentSpaceNodeId, number>();
    const pending = new Map<HappyAgentSpaceNodeId, LayoutPending>();
    const sending = new Set<HappyAgentSpaceNodeId>();
    /** Nodes this window is deleting, hidden until the cluster answers. */
    const deleting = new Set<HappyAgentSpaceNodeId>();
    let shownCache = new Map<HappyAgentSpaceNodeId, NodeShown>();
    const movingTimers = new Map<HappyAgentSpaceNodeId, ReturnType<typeof setTimeout>>();

    let disposed = false;
    let listeners = 0;
    let follow: AbortController | undefined;
    let reading = false;
    let readAgain = false;
    /** The event stream the Space's live frames are subscribed on. */
    let streamId: string | undefined;
    /** The cluster does not relay live frames; nothing more is sent. */
    let liveUnsupported = false;
    let movingSent = 0;
    let movingTimer: ReturnType<typeof setTimeout> | undefined;
    let movingNext:
        | { nodeId: HappyAgentSpaceNodeId; layout: HappyAgentSpaceNodeLayout }
        | undefined;

    const roleOf = (): HappyAgentSpaceRole | undefined => store.getState().space?.role;
    const edits = (): boolean => {
        const role = roleOf();
        return role !== undefined && happyAgentSpaceRoleEdits(role);
    };

    /** Draws the held nodes with this window's own changes over them. */
    const publish = (change: Partial<HappyAgentSpaceSnapshot> = {}): void => {
        const next = new Map<HappyAgentSpaceNodeId, NodeShown>();
        let changed = held.size - deleting.size !== store.getState().nodes.size;
        for (const [nodeId, node] of held) {
            if (deleting.has(nodeId)) continue;
            const layout = pending.get(nodeId);
            const before = shownCache.get(nodeId);
            if (before && before.held === node && before.pending === layout) {
                next.set(nodeId, before);
                continue;
            }
            changed = true;
            const shown =
                layout === undefined || layoutSame(layout.layout, node.layout)
                    ? node
                    : { ...node, layout: layout.layout };
            next.set(nodeId, { held: node, pending: layout, shown });
        }
        shownCache = next;
        const nodes = changed
            ? new Map([...next].map(([nodeId, entry]) => [nodeId, entry.shown] as const))
            : store.getState().nodes;
        store.setState({ ...change, nodes }, false);
    };

    const spaceSet = (space: HappyAgentSpace): void => {
        const current = store.getState().space;
        if (current && JSON.stringify(current) === JSON.stringify(space)) return;
        store.setState({ space }, false);
    };

    /** Takes a node the cluster sent, unless what is held is newer. */
    const nodeTake = (value: unknown): HappyAgentSpaceNode | undefined => {
        const id = recordOf(value)?.id;
        const before = typeof id === "string" ? held.get(id as HappyAgentSpaceNodeId) : undefined;
        const node = spaceNodeRead(value, before?.kind === "agent" ? before.agent : undefined);
        if (!node || node.spaceId !== deps.spaceId) return undefined;
        if (before && before.version >= node.version) return before;
        const gone = deleted.get(node.id);
        if (gone !== undefined && gone >= node.version) return undefined;
        held.set(node.id, node);
        return node;
    };

    // ---- Reading ---------------------------------------------------------

    const read = async (): Promise<void> => {
        let answer: unknown;
        try {
            answer = await deps.request("GET", spacePath);
        } catch (error) {
            if (statusOf(error) === 404) {
                if (disposed) return;
                held.clear();
                const { error: _cleared, ...current } = store.getState();
                store.setState({ ...current, status: "missing", space: null }, true);
                publish();
                return;
            }
            throw error;
        }
        if (disposed) return;
        const body = recordOf(answer);
        const space = spaceRead(body?.space);
        if (!space) throw new UserError("The server sent a Space this app can't read.");
        const seen = new Set<HappyAgentSpaceNodeId>();
        for (const value of listOf(body?.nodes)) {
            const node = nodeTake(value);
            if (node) seen.add(node.id);
        }
        // A node missing from the answer is gone.
        for (const nodeId of held.keys()) if (!seen.has(nodeId)) held.delete(nodeId);
        const { error: _cleared, ...current } = store.getState();
        store.setState({ ...current, status: "ready" }, true);
        spaceSet(space);
        publish();
        historyRead();
    };

    const load = (): void => {
        if (disposed || listeners === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        void read()
            .catch((error: unknown) => {
                if (!disposed) store.setState({ error: happyAgentUserError(error) }, false);
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    };

    // ---- Live frames -----------------------------------------------------

    /**
     * Live drag frames carry no cursor, which an event stream reader that does
     * not know them refuses by reconnecting; so they are asked for only where
     * the server says this client reads them.
     */
    const liveServed = (): boolean =>
        happyAgentHealthCapability(deps.sync?.health(), "spaceLiveFrames");

    const liveSubscribe = (stream: string): void => {
        streamId = stream;
        if (liveUnsupported || !liveServed()) return;
        deps.request("POST", `${spacePath}/live`, { streamId: stream }).catch((error: unknown) => {
            const status = statusOf(error);
            if (status === 404 || status === 405 || status === 501) liveUnsupported = true;
        });
    };

    const movingSend = (): void => {
        movingTimer = undefined;
        const next = movingNext;
        movingNext = undefined;
        if (!next || !streamId || liveUnsupported || disposed) return;
        movingSent = now();
        const { x, y, width, height } = next.layout;
        deps.request("POST", `${nodePath(next.nodeId)}/moving`, {
            streamId,
            x,
            y,
            width,
            height,
        }).catch((error: unknown) => {
            const status = statusOf(error);
            if (status === 404 || status === 405 || status === 501) liveUnsupported = true;
        });
    };

    const movingClear = (nodeId: HappyAgentSpaceNodeId): void => {
        const timer = movingTimers.get(nodeId);
        if (timer) clearTimeout(timer);
        movingTimers.delete(nodeId);
        const moving = store.getState().moving;
        if (!moving.has(nodeId)) return;
        const next = new Map(moving);
        next.delete(nodeId);
        store.setState({ moving: next.size === 0 ? MOVING_NONE : next }, false);
    };

    const movingReceived = (payload: Readonly<Record<string, unknown>>): void => {
        const nodeId = payload.nodeId as HappyAgentSpaceNodeId;
        const node = held.get(nodeId);
        const layout = spaceLayoutRead(payload);
        // The reader's own drag is drawn from their pointer, never from an echo.
        if (!node || !layout || pending.has(nodeId)) return;
        const next = new Map(store.getState().moving);
        next.set(nodeId, { ...layout, z: node.layout.z });
        store.setState({ moving: next }, false);
        const timer = movingTimers.get(nodeId);
        if (timer) clearTimeout(timer);
        movingTimers.set(
            nodeId,
            setTimeout(() => movingClear(nodeId), MOVING_STALE_MS),
        );
    };

    // ---- Following -------------------------------------------------------

    const eventReceived = (type: string, payload: Readonly<Record<string, unknown>>): void => {
        if (type === "agent.updated") {
            const agentId = payload.agentId;
            const changes = recordOf(payload.changes);
            if (typeof agentId !== "string" || !changes) return;
            let touched = false;
            for (const [nodeId, node] of held) {
                if (node.kind !== "agent" || node.agentId !== agentId || !node.agent) continue;
                const status = spaceAgentStatusRead(changes.status);
                const title = changes.title;
                const agent = {
                    ...node.agent,
                    ...(status ? { status } : {}),
                    ...(typeof title === "string" || title === null ? { title } : {}),
                    ...("archivedAt" in changes ? { archived: changes.archivedAt !== null } : {}),
                };
                if (JSON.stringify(agent) === JSON.stringify(node.agent)) continue;
                held.set(nodeId, { ...node, agent });
                touched = true;
            }
            if (touched) publish();
            return;
        }
        if (payload.spaceId !== deps.spaceId) return;
        switch (type) {
            case "space.updated": {
                const space = spaceRead(payload.space, roleOf());
                if (space) spaceSet(space);
                // The reader's own role may have changed with the members, which only a read says.
                load();
                return;
            }
            case "space.deleted":
                held.clear();
                store.setState({ status: "missing", space: null }, false);
                publish();
                return;
            case "space.node.created":
            case "space.node.updated": {
                const node = nodeTake(payload.node);
                if (!node) return;
                movingClear(node.id);
                publish();
                // An agent new to the canvas is named and given its status by a read.
                if (node.kind === "agent" && node.agent === null) load();
                if (store.getState().history?.nodeId === node.id) historyRead();
                return;
            }
            case "space.node.deleted": {
                const nodeId = payload.nodeId as HappyAgentSpaceNodeId;
                const version = typeof payload.version === "number" ? payload.version : Infinity;
                deleted.set(nodeId, version);
                held.delete(nodeId);
                pending.delete(nodeId);
                movingClear(nodeId);
                publish();
                if (store.getState().history?.nodeId === nodeId) historyRead();
                return;
            }
            case "space.node.moving":
                movingReceived(payload);
                return;
        }
    };

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: [
                    "space.updated",
                    "space.deleted",
                    "space.node.created",
                    "space.node.updated",
                    "space.node.deleted",
                    "space.node.moving",
                    "agent.updated",
                ],
            })) {
                const greeting = !greeted;
                greeted = true;
                if (input.kind === "error") continue;
                if (input.kind !== "update") {
                    // The first read was sent after this subscription was installed.
                    if (!greeting) load();
                    continue;
                }
                const update = input.update;
                if (update.kind === "connected") {
                    if (update.streamId !== undefined) liveSubscribe(update.streamId);
                    if (!greeting) load();
                    continue;
                }
                if (update.kind === "state_lost") {
                    load();
                    continue;
                }
                if (update.kind !== "event") continue;
                // The published client does not name these events; their payloads are read here.
                const event = update.event as { readonly type: string; readonly payload: unknown };
                const payload = recordOf(event.payload);
                if (payload) eventReceived(event.type, payload);
            }
        })().catch(() => undefined);
    };

    const followStop = (): void => {
        follow?.abort();
        follow = undefined;
    };

    // ---- Layout ----------------------------------------------------------

    const layoutSend = async (nodeId: HappyAgentSpaceNodeId): Promise<void> => {
        const asked = pending.get(nodeId);
        if (!asked || sending.has(nodeId) || disposed) return;
        sending.add(nodeId);
        const { x, y, width, height, z } = asked.layout;
        try {
            const answer = await deps.request("PATCH", nodePath(nodeId), {
                x,
                y,
                width,
                height,
                z,
                mutationId: asked.mutationId,
            });
            if (disposed) return;
            nodeTake(recordOf(answer)?.node);
            if (pending.get(nodeId) === asked) pending.delete(nodeId);
            publish();
        } catch (error) {
            if (disposed) return;
            // Put back where the cluster has it, which the canvas glides to.
            if (pending.get(nodeId) === asked) pending.delete(nodeId);
            publish({ failure: changeRefusal(error, "move nodes") });
        } finally {
            sending.delete(nodeId);
        }
        // Moved again while the first move was on its way.
        if (pending.has(nodeId)) void layoutSend(nodeId);
    };

    // ---- History ---------------------------------------------------------

    function historyRead(): void {
        const history = store.getState().history;
        if (!history || disposed) return;
        const nodeId = history.nodeId;
        const node = held.get(nodeId);
        const after = Math.max(0, (node?.version ?? 0) - HISTORY_LIMIT);
        deps.request(
            "GET",
            `${nodePath(nodeId)}/history?after=${String(after)}&limit=${String(HISTORY_LIMIT)}`,
        ).then(
            (answer) => {
                const current = store.getState().history;
                if (disposed || current?.nodeId !== nodeId) return;
                const changes = listOf(recordOf(answer)?.changes)
                    .flatMap((entry) => spaceChangeRead(entry) ?? [])
                    .sort((left, right) => right.version - left.version);
                store.setState({ history: { nodeId, loading: false, changes } }, false);
            },
            (error: unknown) => {
                const current = store.getState().history;
                if (disposed || current?.nodeId !== nodeId) return;
                store.setState(
                    {
                        history: { ...current, loading: false, error: happyAgentUserError(error) },
                    },
                    false,
                );
            },
        );
    }

    // ---- Members ---------------------------------------------------------

    const membersSet = (change: Partial<HappyAgentSpaceMembersSheet>): void => {
        const members = store.getState().members;
        if (members) store.setState({ members: { ...members, ...change } }, false);
    };

    const peopleRead = async (): Promise<void> => {
        const [members, teams] = await Promise.all([
            deps.request("GET", "v0/members"),
            deps.request("GET", "v0/teams").catch(() => undefined),
        ]);
        const people = new Map<string, HappyAgentSpacePerson>();
        for (const value of listOf(recordOf(members)?.members)) {
            const member = recordOf(value);
            if (typeof member?.userId !== "string") continue;
            people.set(member.userId, {
                userId: member.userId,
                name: typeof member.name === "string" ? member.name : null,
                photo: null,
            });
        }
        // `v0/users` names at most 100 people a request.
        const ids = [...people.keys()];
        const batches = await Promise.all(
            Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) =>
                deps
                    .request(
                        "GET",
                        `v0/users?ids=${ids
                            .slice(index * 100, index * 100 + 100)
                            .map(encodeURIComponent)
                            .join(",")}`,
                    )
                    .catch(() => undefined),
            ),
        );
        for (const value of batches.flatMap((users) => listOf(recordOf(users)?.users))) {
            const user = recordOf(value);
            const photo = recordOf(user?.photo);
            const person = typeof user?.id === "string" ? people.get(user.id) : undefined;
            if (!person || typeof photo?.thumbhash !== "string") continue;
            people.set(person.userId, {
                ...person,
                photo: {
                    url: happyAgentImageUrl(
                        deps.endpoint,
                        `/v0/users/${encodeURIComponent(person.userId)}/photo`,
                        photo.thumbhash,
                    ),
                    thumbhash: photo.thumbhash,
                },
            });
        }
        const teamList: HappyAgentSpaceTeam[] = listOf(recordOf(teams)?.teams).flatMap((value) => {
            const team = recordOf(value);
            if (typeof team?.id !== "string") return [];
            return [
                {
                    id: team.id,
                    name: typeof team.name === "string" ? team.name : team.id,
                    memberCount: typeof team.memberCount === "number" ? team.memberCount : 0,
                },
            ];
        });
        if (disposed) return;
        membersSet({ loading: false, people, teams: teamList });
    };

    const memberChange = (
        kind: "user" | "team",
        id: string,
        send: () => Promise<unknown>,
    ): void => {
        const members = store.getState().members;
        const key = `${kind}:${id}`;
        if (!members || members.saving.has(key) || roleOf() !== "admin") return;
        const { error: _cleared, ...rest } = members;
        store.setState({ members: { ...rest, saving: new Set([...members.saving, key]) } }, false);
        const done = (error?: UserError): void => {
            const current = store.getState().members;
            if (!current) return;
            const saving = new Set(current.saving);
            saving.delete(key);
            const { error: _previous, ...others } = current;
            store.setState(
                {
                    members: {
                        ...others,
                        saving: saving.size === 0 ? SAVING_NONE : saving,
                        ...(error ? { error } : {}),
                    },
                },
                false,
            );
        };
        send().then(
            (answer) => {
                if (disposed) return;
                const space = spaceRead(recordOf(answer)?.space, roleOf());
                if (space) spaceSet(space);
                done();
                // The reader may have changed their own role.
                load();
            },
            (error: unknown) => {
                if (!disposed) done(changeRefusal(error, "change who is in it"));
            },
        );
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            const unsubscribe = store.subscribe(listener);
            listeners += 1;
            if (listeners === 1 && !disposed) {
                followStart();
                load();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners -= 1;
                if (listeners === 0) followStop();
            };
        },
        nodeLayoutUpdate(nodeId, layout) {
            const node = held.get(nodeId);
            if (disposed || !node || !edits()) return;
            const current = pending.get(nodeId)?.layout ?? node.layout;
            if (layoutSame(current, layout)) return;
            pending.set(nodeId, { layout, mutationId: idCreate() });
            movingClear(nodeId);
            const { failure: _cleared, ...rest } = store.getState();
            store.setState(rest, true);
            publish();
            void layoutSend(nodeId);
        },
        nodeMoving(nodeId, layout) {
            if (disposed || liveUnsupported || !streamId || !liveServed() || !edits()) return;
            movingNext = { nodeId, layout };
            if (movingTimer !== undefined) return;
            const wait = Math.max(0, movingSent + MOVING_INTERVAL_MS - now());
            movingTimer = setTimeout(movingSend, wait);
        },
        nodeDelete(nodeId) {
            const node = held.get(nodeId);
            if (disposed || !node || node.kind === "agent" || deleting.has(nodeId) || !edits())
                return;
            deleting.add(nodeId);
            const { failure: _cleared, ...rest } = store.getState();
            store.setState(rest, true);
            publish();
            deps.request(
                "DELETE",
                `${nodePath(nodeId)}?expectedVersion=${String(node.version)}`,
            ).then(
                () => {
                    if (disposed) return;
                    deleting.delete(nodeId);
                    deleted.set(nodeId, node.version + 1);
                    held.delete(nodeId);
                    pending.delete(nodeId);
                    publish();
                },
                (error: unknown) => {
                    if (disposed) return;
                    deleting.delete(nodeId);
                    publish({ failure: changeRefusal(error, "delete nodes") });
                },
            );
        },
        historyOpen(nodeId) {
            if (disposed) return;
            if (nodeId === null) {
                const { history: _closed, ...rest } = store.getState();
                store.setState(rest, true);
                return;
            }
            if (store.getState().history?.nodeId === nodeId) return;
            store.setState({ history: { nodeId, loading: true, changes: [] } }, false);
            historyRead();
        },
        membersOpen() {
            if (disposed || store.getState().members) return;
            store.setState(
                {
                    members: {
                        loading: true,
                        people: PEOPLE_NONE,
                        teams: [],
                        query: "",
                        saving: SAVING_NONE,
                    },
                },
                false,
            );
            peopleRead().catch((error: unknown) => {
                if (!disposed) membersSet({ loading: false, error: happyAgentUserError(error) });
            });
        },
        membersClose() {
            const { members: _closed, ...rest } = store.getState();
            store.setState(rest, true);
        },
        membersQueryUpdate(query) {
            membersSet({ query });
        },
        memberRoleUpdate(kind, id, role) {
            memberChange(kind, id, () =>
                deps.request("PUT", `${spacePath}/members`, {
                    kind,
                    id,
                    role,
                    mutationId: idCreate(),
                }),
            );
        },
        memberRemove(kind, id) {
            memberChange(kind, id, () =>
                deps.request(
                    "DELETE",
                    `${spacePath}/members/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
                ),
            );
        },
        [Symbol.dispose]() {
            disposed = true;
            followStop();
            if (movingTimer) clearTimeout(movingTimer);
            for (const timer of movingTimers.values()) clearTimeout(timer);
            movingTimers.clear();
        },
    };
}
