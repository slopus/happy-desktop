import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentSyncInput } from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentQuestMissionsCreate,
    type HappyAgentQuestMissions,
} from "../quests/questMissions.js";
import {
    taskArtifactAccessCreate,
    type TaskArtifactAccess,
} from "../taskContent/taskArtifactAccess.js";

/*
 * A Happy Cloud server's quests held in memory, answering the wire of
 * happy-cluster's docs/quests.md: enough of its rules to work every quest
 * surface without a server. What it answers is copied, as over a network.
 */

type Kind = "quest" | "mission" | "task";
type Json = Record<string, unknown>;

export interface FakeQuestNode extends Json {
    id: string;
    kind: Kind;
    questId: string;
    missionId: string | null;
    title: string;
    status: string;
    category: string;
    fields: Json;
    blockedOn: string[];
    blockedReason: string | null;
    assignees: { kind: string; id: string }[];
    ownerUserId: string | null;
    rank: string;
    archived: boolean;
    workers: Json[];
    version: number;
}

export interface FakeQuestPost extends Json {
    id: string;
    nodeId: string;
    title: string;
    text: string;
    needs: Json | null;
    resolvedAt: number | null;
    createdAt: number;
}

export interface FakeQuestComment extends Json {
    id: string;
    postId: string;
    parentId: string | null;
    text: string;
    needs: Json | null;
    resolvedAt: number | null;
}

/** What the server starts with. Order in `nodes` is the order of siblings. */
export interface FakeQuestSeed {
    readonly viewerId: string;
    readonly users: readonly { readonly id: string; readonly name: string }[];
    readonly nodes: readonly (Partial<FakeQuestNode> & Pick<FakeQuestNode, "id" | "kind">)[];
    readonly feed?: readonly Json[];
    readonly artifacts?: readonly Json[];
    readonly posts?: readonly (Partial<FakeQuestPost> & Pick<FakeQuestPost, "id" | "nodeId">)[];
    readonly comments?: readonly (Partial<FakeQuestComment> &
        Pick<FakeQuestComment, "id" | "postId">)[];
    readonly spend?: Json;
    /** Documents by node, for those that have a workflow of their own. */
    readonly workflows?: readonly string[];
    /** The titles of the artifacts that tasks hold, by their agents. */
    readonly taskArtifacts?: Readonly<Record<string, string>>;
    /** The agent tasks in a quest, by it, each as `workers` name them. */
    readonly members?: Readonly<Record<string, readonly Json[]>>;
    /** The direct subtasks of a quest's agent, by the quest. */
    readonly subtasks?: Readonly<
        Record<string, readonly { readonly agentId: string; readonly title: string }[]>
    >;
    /** Who may prove what to outside services: by `agentId` and `nodeId`, the oldest first. */
    readonly grants?: readonly Json[];
    /** This server issues no tokens, so it has no grants. */
    readonly tokensOff?: true;
}

export interface FakeQuestCluster {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** Stores over this server, as one connection holds them. */
    readonly missions: HappyAgentQuestMissions;
    /** The check of tasks' artifacts those stores share, for more that hold names of them. */
    readonly taskArtifacts: TaskArtifactAccess;
    /** Every request so far, such as `PATCH v0/quest-nodes/q1`. */
    readonly calls: readonly string[];
    readonly node: (id: string) => FakeQuestNode | undefined;
    /** Changes a node as somebody else would, and says so on the stream. */
    readonly nodeChange: (id: string, change: Partial<FakeQuestNode>) => void;
    readonly nodeAdd: (node: Partial<FakeQuestNode> & Pick<FakeQuestNode, "id" | "kind">) => void;
    readonly nodeRemove: (id: string) => void;
    readonly feedAdd: (item: Json) => void;
    readonly emit: (payload: Json) => void;
    /** Refuses the next request that starts with `start`; `status` 0 is no answer at all. */
    readonly fail: (
        start: string,
        status: number,
        error: string,
        more?: { readonly code?: string; readonly always?: boolean },
    ) => void;
    /** Makes a quest private to somebody else, or gives it back, and says no more than the server does. */
    readonly readable: (questId: string, on: boolean) => void;
    /**
     * Makes the task that holds an artifact private to somebody else, or gives it back. The
     * quests that name it are told that access changed; with none, nobody is told.
     */
    readonly taskReadable: (agentId: string, on: boolean) => void;
    /** Takes an agent out of the reader's sight, or gives it back: the lists then only count it. */
    readonly agentReadable: (questId: string, agentId: string, on: boolean) => void;
    /** Renames an agent task of a quest. */
    readonly memberRename: (agentId: string, title: string) => void;
    /** Takes a task's artifact off a node, as somebody else would. */
    readonly taskArtifactUnlink: (nodeId: string, agentId: string) => void;
    /** Turns tasks' artifacts off or on, and tells of it as the server's config does. */
    readonly taskArtifactsTurn: (on: boolean) => void;
    /**
     * Does what the next request that starts with `start` asks and keeps its
     * answer until the function returned is called; with `lost`, the answer
     * never arrives.
     */
    readonly answerHold: (start: string, lost?: "lost") => () => void;
    /** Never answers while on. */
    readonly hold: (on: boolean) => void;
    readonly offline: (on: boolean) => void;
}

const status = (
    id: string,
    label: string,
    category: string,
    order: number,
    tone = "neutral",
): Json => ({ id, label, category, order, tone, enabled: true });

const WORK_STATUSES = [
    status("todo", "To do", "todo", 10),
    status("in_progress", "In progress", "active", 20, "info"),
    status("in_review", "In review", "active", 30, "info"),
    status("blocked", "Blocked", "blocked", 40, "danger"),
    status("done", "Done", "done", 50, "success"),
    status("canceled", "Canceled", "canceled", 60),
];
const QUEST_STATUSES = [
    status("planned", "Planned", "todo", 10),
    status("active", "Active", "active", 20, "info"),
    status("blocked", "Blocked", "blocked", 30, "danger"),
    status("done", "Done", "done", 40, "success"),
    status("canceled", "Canceled", "canceled", 50),
];

const field = (predicate: string, label: string, order: number, more: Json): Json => ({
    predicate,
    label,
    enabled: true,
    order,
    places: ["row", "detail"],
    valueType: "text",
    cardinality: "one",
    ...more,
});
/** Each level in the tone it has: a high priority asks for less alarm than a high risk. */
const levels = (high: string, medium: string, low: string): Json[] => [
    { value: "high", label: "High", tone: high },
    { value: "medium", label: "Medium", tone: medium },
    { value: "low", label: "Low", tone: low },
];
const people = { component: "people", valueType: "entity" };
const fieldsOf = (kind: Kind): Json[] => [
    field("quest/status", "Status", 0, { component: "badge" }),
    field("core/owner", "Owner", 10, { ...people, enabled: kind !== "task" }),
    ...(kind === "quest"
        ? []
        : [field("quest/assignee", "Assignee", 20, { ...people, cardinality: "many" })]),
    field("quest/priority", "Priority", 30, {
        component: "badge",
        options: [
            { value: "urgent", label: "Urgent", tone: "danger" },
            ...levels("warning", "info", "neutral"),
        ],
    }),
    field("quest/risk", "Risk", 40, {
        component: "badge",
        options: levels("danger", "warning", "success"),
    }),
    field("quest/due", "Due", 50, { component: "date", valueType: "timestamp" }),
    field("quest/blocked_on", "Blocked on", 60, { ...people, cardinality: "many" }),
    field("quest/blocked_reason", "Blocked because", 70, {
        component: "markdown",
        places: ["detail"],
    }),
];

/** The view a server without any settings resolves. */
export const fakeQuestView = (): Json => ({
    fields: { quest: fieldsOf("quest"), mission: fieldsOf("mission"), task: fieldsOf("task") },
    statuses: { quest: QUEST_STATUSES, mission: WORK_STATUSES, task: WORK_STATUSES },
});

const copy = <T>(value: T): T => structuredClone(value);
const of = (value: unknown): Json => (value ?? {}) as Json;
const rankOf = (at: number): string => `m${String(at).padStart(7, "0")}`;
const refuse = (code: number, error: string, name?: string, body: Json = {}): never => {
    throw new HappyCloudRequestRefusal(error, name, code, { error, code: name, ...body });
};
const PAGE = 50;
const PAGE_MOST = 200;
const QUESTS_PAGE = 100;

export function fakeQuestClusterCreate(seed: FakeQuestSeed): FakeQuestCluster {
    const nodes = new Map<string, FakeQuestNode>();
    const feed: Json[] = [...(seed.feed ?? [])];
    let artifacts: Json[] = [...(seed.artifacts ?? [])];
    let grants: Json[] = [...(seed.grants ?? [])];
    const hiddenAgents = new Set<string>();
    const memberTitles = new Map<string, string>();
    const membersOf = (questId: string): Json[] =>
        (seed.members?.[questId] ?? []).map((one) => ({
            ...one,
            title: memberTitles.get(String(one.agentId)) ?? one.title,
        }));
    /** Agents whose tasks are another's alone. */
    const hiddenTasks = new Set<string>();
    const taskAgentOf = (artifact: Json): string | undefined => {
        const { agentId } = of(artifact.taskArtifact);
        return typeof agentId === "string" ? agentId : undefined;
    };
    const artifactShown = (artifact: Json): boolean =>
        !hiddenTasks.has(taskAgentOf(artifact) ?? "");
    const artifactsShown = (): Json[] => artifacts.filter(artifactShown);
    /** The entries as the reader may see them, without those that only named what is hidden. */
    const feedShown = (): Json[] =>
        feed.flatMap((item) => {
            const named = (item.artifacts ?? []) as Json[];
            const left = named.filter(artifactShown);
            if (left.length === named.length) return [item];
            const said =
                item.text || [item.changes, item.attachments].some((one) => (one as [])?.length);
            return left.length > 0 || said ? [{ ...item, artifacts: left }] : [];
        });
    const posts = new Map<string, FakeQuestPost>();
    const comments = new Map<string, FakeQuestComment>();
    const layers = new Map<string, { own: Json; version: number }>();
    const workflows = new Set(seed.workflows ?? []);
    const uploads = new Map<string, { bytes: Blob; json: Json }>();
    const calls: string[] = [];
    const failures = new Map<
        string,
        { status: number; error: string; code: string | undefined; always: boolean }
    >();
    const listeners = new Set<(input: HappyAgentSyncInput) => void>();
    let workflowItemId: string | null = null;
    let made = 0;
    let holding = false;
    let down = false;
    const now = (): number => Date.now();
    const me = { kind: "user", id: seed.viewerId };

    /* ---- What the server computes ----------------------------------------- */

    const layerOf = (id: string) => layers.get(id) ?? { own: {}, version: 0 };
    /** What a layer makes with those below it, or what those make without it. */
    const viewResolve = (id: string | null, below = false): Json => {
        const node = id === null ? undefined : nodes.get(id);
        const chain = [
            "",
            ...(node ? [node.questId] : []),
            ...(node?.kind === "mission" ? [node.id] : node?.missionId ? [node.missionId] : []),
        ];
        const view = copy(fakeQuestView());
        for (const layer of new Set(below ? chain.slice(0, -1) : chain)) {
            const own = layerOf(layer).own;
            for (const [part, key] of [
                ["fields", "predicate"],
                ["statuses", "id"],
            ] as const)
                for (const [kind, patches] of Object.entries(of(own[part])))
                    for (const [name, patch] of Object.entries(of(patches))) {
                        const list = of(view[part])[kind] as Json[];
                        const at = list.find((one) => one[key] === name);
                        if (at) Object.assign(at, patch);
                        else
                            list.push({
                                [key]: name,
                                label: name,
                                enabled: true,
                                order: 1_000,
                                ...(part === "fields"
                                    ? {
                                          places: ["detail"],
                                          component: "text",
                                          valueType: "text",
                                          cardinality: "one",
                                      }
                                    : { tone: "neutral", category: "todo" }),
                                ...of(patch),
                            });
                        list.sort((a, b) => Number(a.order) - Number(b.order));
                    }
        }
        return view;
    };
    const categoryOf = (node: FakeQuestNode, id: string): string => {
        const list = of(viewResolve(node.id).statuses)[node.kind] as Json[];
        const found = list.find((one) => one.id === id && one.enabled !== false);
        return found
            ? String(found.category)
            : refuse(409, "That status does not exist there.", "status_unknown");
    };
    const children = (id: string): FakeQuestNode[] => {
        const node = nodes.get(id);
        if (!node) return [];
        return [...nodes.values()].filter((one) =>
            node.kind === "quest"
                ? one.questId === id && one.id !== id
                : node.kind === "mission" && one.missionId === id,
        );
    };
    const countsOf = (list: readonly FakeQuestNode[]) => {
        const counts: Record<string, number> = {
            total: 0,
            todo: 0,
            active: 0,
            blocked: 0,
            done: 0,
            canceled: 0,
        };
        for (const one of list) {
            counts[one.category] = (counts[one.category] ?? 0) + 1;
            if (one.category !== "canceled") counts.total = (counts.total ?? 0) + 1;
        }
        return counts;
    };
    const progressOf = (node: FakeQuestNode, below: readonly FakeQuestNode[]): Json => {
        const missions = below.filter((one) => one.kind === "mission" && !one.archived);
        const kept = new Set(missions.map((one) => one.id));
        const tasks = below.filter(
            (one) =>
                one.kind === "task" &&
                !one.archived &&
                (node.kind === "mission" || kept.has(one.missionId ?? "")),
        );
        const waiting = tasks.filter(
            (one) => one.category === "blocked" && one.blockedOn.length > 0,
        );
        const people = new Map<string, number>();
        for (const one of waiting)
            for (const id of one.blockedOn) people.set(id, (people.get(id) ?? 0) + 1);
        return {
            ...countsOf(tasks),
            blockedOnPeople: waiting.length,
            blockedOn: [...people]
                .map(([userId, count]) => ({ userId, count }))
                .sort((a, b) => b.count - a.count),
            ...(node.kind === "quest" ? { missions: countsOf(missions) } : {}),
        };
    };
    const needsOf = (ids: ReadonlySet<string>): Json => {
        const open = { me: 0, people: 0, human: 0 };
        const add = (needs: Json | null, resolvedAt: number | null): void => {
            if (!needs || resolvedAt !== null) return;
            if (needs.kind === "human") open.human += 1;
            else {
                open.people += 1;
                if ((needs.userIds as string[]).includes(seed.viewerId)) open.me += 1;
            }
        };
        for (const post of posts.values())
            if (ids.has(post.nodeId)) add(post.needs, post.resolvedAt);
        for (const comment of comments.values())
            if (ids.has(posts.get(comment.postId)?.nodeId ?? ""))
                add(comment.needs, comment.resolvedAt);
        return open;
    };
    const nodeWire = (node: FakeQuestNode, below = children(node.id)): Json => ({
        ...node,
        ...(node.kind === "task" ? {} : { progress: progressOf(node, below) }),
        openNeeds:
            posts.size === 0
                ? { me: 0, people: 0, human: 0 }
                : needsOf(new Set([node.id, ...below.map((one) => one.id)])),
    });
    const nameOf = (id: string): Json => {
        const node = nodes.get(id);
        return { id, kind: node?.kind ?? "task", title: node?.title ?? "" };
    };
    const within = (id: string): ReadonlySet<string> =>
        new Set([id, ...children(id).map((one) => one.id)]);
    /** Quests that are another's alone. */
    const hidden = new Set<string>();
    const nodeGet = (id: string): FakeQuestNode => {
        const node = nodes.get(id);
        return node && !hidden.has(node.questId) ? node : refuse(404, "Not found.", "not_found");
    };
    const siblingsOf = (node: FakeQuestNode): FakeQuestNode[] =>
        [...nodes.values()]
            .filter(
                (one) =>
                    one.kind === node.kind &&
                    (node.kind === "quest" ||
                        (one.questId === node.questId && one.missionId === node.missionId)),
            )
            .sort((a, b) => (a.rank < b.rank ? -1 : 1));
    const nodePlace = (node: FakeQuestNode, after: string | null | undefined): void => {
        const rest = siblingsOf(node).filter((one) => one !== node);
        const at =
            after === undefined
                ? rest.length
                : after === null
                  ? 0
                  : rest.findIndex((one) => one.id === after) + 1;
        rest.splice(at, 0, node);
        rest.forEach((one, index) => {
            one.rank = rankOf(index);
        });
    };
    const nodePut = (
        node: Partial<FakeQuestNode> & Pick<FakeQuestNode, "id" | "kind">,
        rank: string,
    ): FakeQuestNode => {
        const whole = {
            questId: node.id,
            missionId: null,
            title: "",
            status: node.kind === "quest" ? "planned" : "todo",
            category: "todo",
            fields: {},
            blockedOn: [],
            blockedReason: null,
            assignees: [],
            ownerUserId: null,
            rank,
            archived: false,
            workers: [],
            createdAt: now(),
            updatedAt: now(),
            version: 1,
            ...(node.kind === "quest"
                ? {
                      taskId: node.id,
                      agentId: node.id,
                      avatar: null,
                      private: false,
                      spend: { costUsd: 0, costComplete: true, creditsUsd: 0 },
                      ownerUserId: seed.viewerId,
                  }
                : {}),
            ...node,
        } as FakeQuestNode;
        const statuses = (node.kind === "quest" ? QUEST_STATUSES : WORK_STATUSES) as Json[];
        whole.category =
            node.category ?? String(statuses.find((one) => one.id === whole.status)?.category);
        nodes.set(whole.id, whole);
        return whole;
    };
    const postWire = (post: FakeQuestPost): Json => ({
        attachments: [],
        by: me,
        resolvedBy: null,
        editedAt: null,
        deleted: false,
        ...post,
        node: nameOf(post.nodeId),
        commentCount: [...comments.values()].filter(
            (one) => one.postId === post.id && one.deleted !== true,
        ).length,
        lastActivityAt: Math.max(
            post.createdAt,
            ...[...comments.values()]
                .filter((one) => one.postId === post.id)
                .map((one) => Number(one.createdAt ?? 0)),
        ),
    });
    const commentWire = (comment: FakeQuestComment): Json => ({
        attachments: [],
        by: me,
        resolvedBy: null,
        editedAt: null,
        deleted: false,
        ...comment,
    });
    const feedWire = (item: Json): Json => ({ ...item, node: nameOf(String(item.nodeId)) });
    const attachmentsOf = (ids: unknown): Json[] =>
        ((ids ?? []) as string[]).map((id) => uploads.get(id)?.json ?? { id, name: id, size: 0 });

    let rank = 0;
    for (const node of seed.nodes) nodePut(node, rankOf((rank += 1)));
    for (const post of seed.posts ?? [])
        posts.set(post.id, {
            title: "",
            text: "",
            needs: null,
            resolvedAt: null,
            createdAt: now(),
            ...post,
        });
    for (const comment of seed.comments ?? [])
        comments.set(comment.id, {
            parentId: null,
            text: "",
            needs: null,
            resolvedAt: null,
            createdAt: now(),
            ...comment,
        });

    /** The mutation of the request being answered, which its events echo. */
    let mutationId: string | undefined;
    const emit = (named: Json): void => {
        const payload =
            mutationId === undefined || named.questId === undefined
                ? named
                : { ...named, mutationId };
        // Only this stream's own followers read it, and they read a payload's fields one by one.
        const input = {
            kind: "update",
            update: { kind: "event", event: { type: "quests.changed", payload } },
        } as unknown as HappyAgentSyncInput;
        for (const listener of listeners) listener(input);
    };
    const changed = (
        node: FakeQuestNode,
        parts: readonly string[] = ["nodes", "feed"],
        made: readonly string[] = [],
    ): void => {
        if (!hidden.has(node.questId))
            emit({ questId: node.questId, nodeIds: [node.id, ...made], parts });
    };

    /* ---- Writes ------------------------------------------------------------- */

    const changesOf = (node: FakeQuestNode, body: Json): Json[] => {
        const view = of(viewResolve(node.id).fields)[node.kind] as Json[];
        const statuses = of(viewResolve(node.id).statuses)[node.kind] as Json[];
        const label = (predicate: string) =>
            String(view.find((one) => one.predicate === predicate)?.label ?? predicate);
        const list: Json[] = [];
        if (typeof body.status === "string" && body.status !== node.status)
            list.push({
                predicate: "quest/status",
                label: label("quest/status"),
                from: node.status,
                to: body.status,
                fromLabel: statuses.find((one) => one.id === node.status)?.label,
                toLabel: statuses.find((one) => one.id === body.status)?.label,
            });
        for (const [name, value] of Object.entries(of(body.fields)))
            list.push({
                predicate: name,
                label: label(name),
                from: node.fields[name] ?? null,
                to: value,
            });
        return list;
    };
    const nodePatch = (node: FakeQuestNode, body: Json): void => {
        if (typeof body.missionId === "string") {
            nodeGet(body.missionId);
            node.missionId = body.missionId;
        }
        if (typeof body.status === "string") {
            const category = categoryOf(node, body.status);
            node.status = body.status;
            node.category = category;
            if (category !== "blocked") {
                node.blockedOn = [];
                node.blockedReason = null;
            }
        }
        if (typeof body.title === "string") node.title = body.title;
        if (Array.isArray(body.blockedOn)) node.blockedOn = body.blockedOn as string[];
        if (body.blockedReason !== undefined)
            node.blockedReason = body.blockedReason as string | null;
        if (Array.isArray(body.assignees))
            node.assignees = body.assignees as FakeQuestNode["assignees"];
        if (body.ownerUserId !== undefined) node.ownerUserId = body.ownerUserId as string | null;
        if (typeof body.archived === "boolean") node.archived = body.archived;
        for (const [name, value] of Object.entries(of(body.fields)))
            if (value === null) Reflect.deleteProperty(node.fields, name);
            else node.fields[name] = value;
        if (body.after !== undefined || body.missionId !== undefined)
            nodePlace(node, body.after as string | null | undefined);
        node.version += 1;
        node.updatedAt = now();
    };
    const feedPut = (item: Json): Json => {
        const whole = { id: `feed-${String((made += 1))}`, at: now(), by: me, ...item };
        feed.unshift(whole);
        return feedWire(whole);
    };
    const resolvedBelow = (comment: FakeQuestComment): string[] => {
        const resolved: string[] = [];
        const settle = (target: FakeQuestPost | FakeQuestComment | undefined): void => {
            if (!target?.needs || target.resolvedAt !== null) return;
            const asks =
                target.needs.kind === "human" ||
                (target.needs.userIds as string[]).includes(seed.viewerId);
            if (!asks) return;
            target.resolvedAt = now();
            target.resolvedBy = me;
            resolved.push(target.id);
        };
        settle(posts.get(comment.postId));
        for (
            let parent = comments.get(comment.parentId ?? "");
            parent;
            parent = comments.get(parent.parentId ?? "")
        )
            settle(parent);
        return resolved;
    };
    /** The statuses a layer made, by kind: those nothing below it has. */
    const statusesAdded = (id: string): Record<string, string[]> => {
        const under = of(viewResolve(id === "" ? null : id, true).statuses);
        return Object.fromEntries(
            ["quest", "mission", "task"].map((kind) => [
                kind,
                Object.keys(of(of(layerOf(id).own.statuses)[kind])).filter(
                    (name) => !(under[kind] as Json[]).some((one) => one.id === name),
                ),
            ]),
        );
    };
    const viewPatch = (id: string, body: Json): Json => {
        const layer = layerOf(id);
        const own = copy(layer.own);
        const added = statusesAdded(id);
        for (const part of ["fields", "statuses"] as const)
            for (const [kind, patches] of Object.entries(of(of(body.view)[part]))) {
                const list = (of((own[part] ??= {}))[kind] ??= {}) as Json;
                for (const [name, patch] of Object.entries(of(patches))) {
                    // One the layer made is kept, turned off, whatever holds it.
                    const kept =
                        patch === null && part === "statuses" && added[kind]?.includes(name);
                    const change = kept ? { enabled: false } : patch;
                    if (change === null) Reflect.deleteProperty(list, name);
                    else list[name] = { ...of(list[name]), ...of(change) };
                    if (part === "statuses" && of(change).enabled === false) {
                        const count = [...nodes.values()].filter(
                            (one) =>
                                one.kind === kind &&
                                one.status === name &&
                                (id === "" || within(id).has(one.id)),
                        ).length;
                        if (count > 0)
                            refuse(409, "That status is in use.", "status_in_use", { count });
                    }
                }
            }
        layers.set(id, { own, version: layer.version + 1 });
        return {
            ownView: own,
            ownStatusesAdded: statusesAdded(id),
            view: viewResolve(id === "" ? null : id),
            version: layer.version + 1,
        };
    };

    /** Those that pass, as the server lists them: one with no agent counts one that is hidden. */
    const grantsWire = (which: (grant: Json) => boolean): Json[] => {
        const some = grants.filter(which);
        const unseen = ({ agentId }: Json): boolean =>
            agentId === undefined || hiddenAgents.has(String(agentId));
        const hiddenOnes = some.filter(unseen).length;
        return [
            ...some.flatMap((grant) => {
                const { agentId, nodeId, by, at, reason } = grant;
                return unseen(grant)
                    ? []
                    : [
                          {
                              agent: {
                                  running: false,
                                  taskId: agentId,
                                  title: agentId,
                                  ...[
                                      ...Object.keys(seed.members ?? {}).flatMap(membersOf),
                                      ...Object.values(seed.subtasks ?? {}).flat(),
                                  ].find((one) => one.agentId === agentId),
                                  agentId,
                                  note: null,
                                  since: at,
                              },
                              node: nameOf(String(nodeId)),
                              by: by ?? me,
                              at,
                              reason: reason ?? null,
                          },
                      ];
            }),
            ...(hiddenOnes === 0 ? [] : [{ hidden: hiddenOnes }]),
        ];
    };
    const grantRoute = (method: string, questId: string, parts: string[], body: Json): Json => {
        const quest = nodeGet(questId);
        if (parts.length === 0)
            return { grants: grantsWire(({ nodeId }) => within(questId).has(String(nodeId))) };
        const [agentId = "", nodeId = ""] = parts;
        const node = nodeGet(nodeId);
        if (quest.ownerUserId !== seed.viewerId)
            return refuse(
                403,
                "Only the quest's owner, in person, and the quest's own agent give and take back grants.",
            );
        const own = (grant: Json) => grant.agentId === agentId && grant.nodeId === nodeId;
        const known = grants.find(own);
        const said = (action: string, reason: unknown): void => {
            const [entry] = grantsWire(own);
            feedPut({
                nodeId,
                kind: "grant",
                grant: { agent: entry?.agent, action, cause: null, reason: reason ?? null },
            });
        };
        if (method === "DELETE") {
            if (known) said("taken_back", known.reason);
            grants = grants.filter((grant) => !own(grant));
        } else if (!known) {
            if (node.archived) refuse(409, `\`${nodeId}\` is archived.`, "conflict");
            grants = [...grants, { agentId, nodeId, at: now(), reason: body.reason ?? null }];
            said("given", body.reason);
        }
        changed(node, ["members", "feed"]);
        return method === "DELETE" ? {} : { grant: grantsWire(own)[0] };
    };

    /* ---- Requests ----------------------------------------------------------- */

    const page = (list: readonly Json[], query: URLSearchParams) => {
        const size = Math.min(Number(query.get("limit") ?? PAGE), PAGE_MOST);
        const from = Number(query.get("before") ?? query.get("cursor") ?? 0);
        return {
            list: list.slice(from, from + size),
            next: from + size < list.length ? String(from + size) : null,
        };
    };
    const treeRead = (query: URLSearchParams): Json => {
        const only = query.get("questId");
        if (only !== null) nodeGet(only);
        const archived = query.get("includeArchived") === "true";
        const from = Number(query.get("cursor") ?? 0);
        const missionsOf = new Map<string, FakeQuestNode[]>();
        const tasksOf = new Map<string, FakeQuestNode[]>();
        const quests: FakeQuestNode[] = [];
        for (const node of nodes.values()) {
            if ((node.archived && !archived) || hidden.has(node.questId)) continue;
            if (node.kind === "quest") quests.push(node);
            const list = node.kind === "mission" ? missionsOf : tasksOf;
            const parent = node.kind === "mission" ? node.questId : (node.missionId ?? "");
            if (node.kind !== "quest") list.set(parent, [...(list.get(parent) ?? []), node]);
        }
        const listed = quests
            .filter((node) => only === null || node.id === only)
            .sort((a, b) => (a.rank < b.rank ? -1 : 1));
        const some = listed.slice(from, from + QUESTS_PAGE);
        const missions = some.flatMap((quest) => missionsOf.get(quest.id) ?? []);
        const below = (quest: FakeQuestNode): FakeQuestNode[] =>
            (missionsOf.get(quest.id) ?? []).flatMap((mission) => [
                mission,
                ...(tasksOf.get(mission.id) ?? []),
            ]);
        const views = Object.fromEntries(
            [...some, ...missions]
                .filter((node) => layers.has(node.id))
                .map((node) => [node.id, viewResolve(node.id)]),
        );
        return {
            quests: some.map((quest) => nodeWire(quest, below(quest))),
            missions: missions.map((mission) => nodeWire(mission, tasksOf.get(mission.id) ?? [])),
            tasks: missions.flatMap((mission) =>
                (tasksOf.get(mission.id) ?? []).map((task) => nodeWire(task, [])),
            ),
            views: { team: viewResolve(null), nodes: views },
            users: seed.users.map((user) => ({ ...user, photo: null })),
            next: from + QUESTS_PAGE < listed.length ? String(from + QUESTS_PAGE) : null,
        };
    };
    const artifactPut = (node: FakeQuestNode, id: string, ofTask: boolean): Json => {
        const one = {
            artifactId: id,
            title: (ofTask ? seed.taskArtifacts?.[id] : undefined) ?? id,
            type: ofTask ? "html" : "document",
            by: me,
            at: now(),
            nodeId: node.id,
            ...(ofTask ? { taskArtifact: { agentId: id, taskId: `task-of-${id}` } } : {}),
        };
        artifacts.unshift(one);
        return one;
    };
    const nodeRoute = async (
        method: string,
        node: FakeQuestNode,
        rest: string,
        query: URLSearchParams,
        body: Json,
    ): Promise<unknown> => {
        const ids = within(node.id);
        if (rest === "" && method === "GET")
            return {
                node: {
                    ...nodeWire(node),
                    path: [
                        ...(node.kind === "quest" ? [] : [nameOf(node.questId)]),
                        ...(node.missionId === null ? [] : [nameOf(node.missionId)]),
                    ],
                    grants: grantsWire(({ nodeId }) => nodeId === node.id),
                    canGrant:
                        seed.tokensOff !== true &&
                        nodes.get(node.questId)?.ownerUserId === seed.viewerId,
                    documentId: node.id,
                    workflowDocumentId: workflows.has(node.id) ? `${node.id}:workflow` : null,
                    view: viewResolve(node.id),
                    ownView: layerOf(node.id).own,
                    ownStatusesAdded: statusesAdded(node.id),
                    viewVersion: layerOf(node.id).version,
                    counts: {
                        feed: feedShown().filter((item) => ids.has(String(item.nodeId))).length,
                        artifacts: artifactsShown().filter((one) => ids.has(String(one.nodeId)))
                            .length,
                        posts: [...posts.values()].filter((post) => ids.has(post.nodeId)).length,
                    },
                },
            };
        if (rest === "" && method === "PATCH") {
            const changes = changesOf(node, body);
            nodePatch(node, body);
            if (changes.length > 0) feedPut({ nodeId: node.id, kind: "update", changes });
            changed(node);
            return { node: nodeWire(node) };
        }
        if (rest === "tasks") {
            const tasks = (body.tasks as Json[]).map((task) => {
                const id = `task-${String((made += 1))}`;
                const one = nodePut(
                    {
                        id,
                        kind: "task",
                        questId: node.questId,
                        missionId: node.id,
                        title: String(task.title),
                    },
                    `z${rankOf(made)}`,
                );
                return nodeWire(one);
            });
            changed(
                node,
                undefined,
                tasks.map((task) => String(task.id)),
            );
            return { tasks };
        }
        if (rest === "feed") {
            const found = page(
                feedShown().filter((item) => ids.has(String(item.nodeId))),
                query,
            );
            return { items: found.list.map(feedWire), next: found.next };
        }
        if (rest === "updates") {
            if (((body.taskArtifactIds ?? []) as string[]).some((id) => hiddenTasks.has(id)))
                return refuse(400, "That artifact is not there.", "invalid_request");
            const asked = of(body.changes);
            const changes = changesOf(node, asked);
            nodePatch(node, asked);
            const named = [
                ...((body.artifactIds ?? []) as string[]).map((id) => artifactPut(node, id, false)),
                ...((body.taskArtifactIds ?? []) as string[]).map((id) =>
                    artifactPut(node, id, true),
                ),
            ];
            const item = feedPut({
                nodeId: node.id,
                kind: "update",
                text: body.text ?? "",
                changes,
                artifacts: named.map((one) => ({ ...one, node: nameOf(node.id) })),
                attachments: attachmentsOf(body.attachmentIds),
            });
            changed(node);
            return { item, node: nodeWire(node) };
        }
        if (rest === "artifacts") {
            const found = page(
                artifactsShown().filter((one) => ids.has(String(one.nodeId))),
                query,
            );
            return {
                artifacts: found.list.map((one) => ({ ...one, node: nameOf(String(one.nodeId)) })),
                next: found.next,
            };
        }
        const link = /^(task-)?artifacts\/(.+)$/u.exec(rest);
        if (link) {
            const id = link[2] ?? "";
            const ofTask = link[1] !== undefined;
            if (ofTask && hiddenTasks.has(id)) return refuse(404, "Not found.", "not_found");
            artifacts = artifacts.filter(
                (one) =>
                    one.artifactId !== id ||
                    one.nodeId !== node.id ||
                    (one.taskArtifact !== undefined) !== ofTask,
            );
            if (method === "PUT") {
                const one = artifactPut(node, id, ofTask);
                feedPut({
                    nodeId: node.id,
                    kind: "artifact",
                    artifacts: [{ ...one, node: nameOf(node.id) }],
                });
            }
            changed(node, method === "PUT" ? ["feed"] : ["feed", "access"]);
            return {};
        }
        if (rest === "posts" && method === "POST") {
            const id = `post-${String((made += 1))}`;
            const post: FakeQuestPost = {
                id,
                nodeId: node.id,
                title: String(body.title),
                text: String(body.text ?? ""),
                attachments: attachmentsOf(body.attachmentIds),
                needs: (body.needs ?? null) as Json | null,
                resolvedAt: null,
                createdAt: now(),
            };
            posts.set(id, post);
            feedPut({ nodeId: node.id, kind: "post", postId: id, text: post.title });
            changed(node, ["board", "feed"]);
            return { post: postWire(post) };
        }
        if (rest === "posts") {
            const filter = query.get("filter") ?? "all";
            const open = (one: { needs: Json | null; resolvedAt: number | null }): boolean =>
                one.needs !== null &&
                one.resolvedAt === null &&
                (filter === "unanswered" ||
                    (filter === "needs_human"
                        ? true
                        : one.needs.kind === "human" ||
                          (one.needs.userIds as string[]).includes(seed.viewerId)));
            const found = page(
                [...posts.values()]
                    .filter(
                        (post) =>
                            ids.has(post.nodeId) &&
                            (filter === "all" ||
                                open(post) ||
                                [...comments.values()].some(
                                    (one) => one.postId === post.id && open(one),
                                )),
                    )
                    .map(postWire)
                    .sort((a, b) => Number(b.lastActivityAt) - Number(a.lastActivityAt)),
                query,
            );
            return { posts: found.list, next: found.next };
        }
        if (rest === "workflow") {
            if (method === "PUT") workflows.add(node.id);
            else workflows.delete(node.id);
            changed(node, ["nodes"]);
            return { workflowDocumentId: `${node.id}:workflow` };
        }
        if (rest === "view") {
            const answer = viewPatch(node.id, body);
            changed(node, ["view"]);
            return answer;
        }
        return refuse(404, "Not found.", "not_found");
    };
    const entryRoute = (method: string, kind: string, id: string, rest: string, body: Json) => {
        const post = posts.get(id);
        if (post) nodeGet(post.nodeId);
        if (kind === "posts" && rest === "" && method === "GET") {
            if (!post) return refuse(404, "Not found.", "not_found");
            return {
                post: postWire(post),
                comments: [...comments.values()]
                    .filter((one) => one.postId === id)
                    .map(commentWire),
            };
        }
        if (kind === "posts" && rest === "comments" && post) {
            const comment: FakeQuestComment = {
                id: `comment-${String((made += 1))}`,
                postId: id,
                parentId: (body.parentId ?? null) as string | null,
                text: String(body.text ?? ""),
                attachments: attachmentsOf(body.attachmentIds),
                needs: (body.needs ?? null) as Json | null,
                resolvedAt: null,
                createdAt: now(),
            };
            comments.set(comment.id, comment);
            const resolved = resolvedBelow(comment);
            changed(nodeGet(post.nodeId), ["board"]);
            return { comment: commentWire(comment), resolved };
        }
        const target = kind === "posts" ? post : comments.get(id);
        if (!target) return refuse(404, "Not found.", "not_found");
        const at = nodeGet(posts.get(kind === "posts" ? id : String(target.postId))?.nodeId ?? "");
        if (method === "DELETE") {
            const answered = [...comments.values()].some((one) =>
                kind === "posts" ? one.postId === id : one.parentId === id,
            );
            if (answered) Object.assign(target, { deleted: true, text: "", needs: null });
            else if (kind === "posts") posts.delete(id);
            else comments.delete(id);
            changed(at, ["board"]);
            return {};
        }
        if (typeof body.resolved === "boolean") {
            target.resolvedAt = body.resolved ? now() : null;
            target.resolvedBy = body.resolved ? me : null;
        }
        if (body.needs === null) target.needs = null;
        for (const part of ["title", "text"] as const)
            if (typeof body[part] === "string")
                Object.assign(target, { [part]: body[part], editedAt: now() });
        changed(at, ["board"]);
        return kind === "posts"
            ? { post: postWire(target as FakeQuestPost) }
            : { comment: commentWire(target as FakeQuestComment) };
    };
    const answer = async (
        method: string,
        target: string,
        given: unknown,
        headers: Readonly<Record<string, string>> | undefined,
    ): Promise<unknown> => {
        const [path = "", search] = target.split("?");
        const query = new URLSearchParams(search);
        const body = given instanceof Blob ? {} : of(given);
        const parts = path.split("/").map(decodeURIComponent);
        if (path === "v0/quests/tree") return treeRead(query);
        if (path === "v0/task-artifacts" && !taskArtifactsOn) refuse(404, "There is nothing here.");
        if (path === "v0/task-artifacts")
            return {
                taskArtifacts: (query.get("agentIds") ?? "").split(",").flatMap((agentId) => {
                    const title = seed.taskArtifacts?.[agentId];
                    return title === undefined || hiddenTasks.has(agentId)
                        ? []
                        : [
                              {
                                  artifactId: agentId,
                                  title,
                                  type: "html",
                                  updatedAt: 1,
                                  taskArtifact: { agentId, taskId: `task-of-${agentId}` },
                              },
                          ];
                }),
            };
        if (path === "v0/quests" && method === "POST") {
            const quest = nodePut(
                { id: `quest-${String((made += 1))}`, kind: "quest", title: String(body.title) },
                `a${rankOf(1_000_000 - made)}`,
            );
            changed(quest);
            return { node: nodeWire(quest), missions: [], tasks: [] };
        }
        if (path === "v0/quest-settings") {
            if (method === "PATCH") {
                if (body.workflowItemId !== undefined)
                    workflowItemId = body.workflowItemId as string | null;
                const patched = viewPatch("", body);
                emit({ parts: ["view"] });
                return { ...patched, workflowItemId };
            }
            const layer = layerOf("");
            return {
                ownView: layer.own,
                ownStatusesAdded: statusesAdded(""),
                view: viewResolve(null),
                workflowItemId,
                version: layer.version,
            };
        }
        if (parts[1] === "quests" && parts[3] === "spend") return { spend: seed.spend ?? {} };
        if (parts[1] === "quests" && parts[3] === "members")
            return {
                members: membersOf(nodeGet(parts[2] ?? "").id).filter(
                    ({ agentId }) => !hiddenAgents.has(String(agentId)),
                ),
                next: null,
            };
        if (parts[1] === "quests" && parts[3] === "grants")
            return grantRoute(method, parts[2] ?? "", parts.slice(4), body);
        if (parts[1] === "quests" && parts[3] === "missions") {
            const quest = nodeGet(parts[2] ?? "");
            const mission = nodePut(
                {
                    id: `mission-${String((made += 1))}`,
                    kind: "mission",
                    questId: quest.id,
                    title: String(body.title),
                },
                `z${rankOf(made)}`,
            );
            changed(quest, undefined, [mission.id]);
            return { node: nodeWire(mission), tasks: [] };
        }
        if (parts[1] === "quest-nodes")
            return nodeRoute(
                method,
                nodeGet(parts[2] ?? ""),
                parts.slice(3).join("/"),
                query,
                body,
            );
        if (parts[1] === "quest-posts" || parts[1] === "quest-comments")
            return entryRoute(
                method,
                parts[1] === "quest-posts" ? "posts" : "comments",
                parts[2] ?? "",
                parts[3] ?? "",
                body,
            );
        if (parts[1] === "quest-attachments") {
            const id = parts[2] ?? "";
            if (method === "GET") return uploads.get(id)?.bytes ?? refuse(404, "Not found.");
            const bytes = given instanceof Blob ? given : new Blob();
            const total = Number(/\/(\d+)$/u.exec(headers?.["content-range"] ?? "")?.[1] ?? 0);
            const name = query.get("name") ?? id;
            if (bytes.size < total)
                return { upload: { id, name, size: total, received: [], expiresAt: now() + 1e7 } };
            const mimeType = headers?.["content-type"] ?? "application/octet-stream";
            const attachment = { id, name, mimeType, size: total };
            uploads.set(id, { bytes, json: attachment });
            return { attachment };
        }
        return refuse(404, "Not found.", "not_found");
    };

    let taskArtifactsOn = true;
    /** Answers held back, and those already given by mutation. */
    const held: { start: string; released: Promise<void>; lost: boolean }[] = [];
    const done = new Map<string, Promise<unknown>>();
    const request: HappyCloudRequest = async (method, path, body, headers, signal) => {
        calls.push(`${method} ${path}`);
        const failing = [...failures.keys()].find((start) => `${method} ${path}`.startsWith(start));
        const failure = failing === undefined ? undefined : failures.get(failing);
        if (failing !== undefined && failure) {
            if (!failure.always) failures.delete(failing);
            if (failure.status === 0) throw new Error(failure.error);
            refuse(failure.status, failure.error, failure.code);
        }
        if (down) throw new Error("The server cannot be reached.");
        if (holding)
            await new Promise((_resolve, reject) => {
                signal?.addEventListener("abort", () => reject(new Error("Aborted.")));
            });
        const given =
            of(body instanceof Blob ? {} : body).mutationId ??
            new URLSearchParams(path.split("?")[1]).get("mutationId");
        const own = typeof given === "string" ? given : undefined;
        const late = held.find((one) => `${method} ${path}`.startsWith(one.start));
        if (late) held.splice(held.indexOf(late), 1);
        // The same mutation again changes nothing and is answered with what the first did.
        let answering = own === undefined ? undefined : done.get(own);
        if (!answering) {
            mutationId = own;
            answering = answer(method, path, body, headers);
            mutationId = undefined;
            if (own !== undefined) done.set(own, answering);
            // One refused may be asked for again.
            answering.catch(() => own === undefined || done.delete(own));
        }
        const answered = await answering;
        if (late) {
            await late.released;
            if (late.lost) throw new Error("The answer was lost.");
        }
        signal?.throwIfAborted();
        return answered instanceof Blob ? answered : copy(answered);
    };
    const sync: HappyAgentSync = {
        health: () =>
            ({
                capabilities: { questMissions: true, questGrants: seed.tokensOff !== true },
            }) as unknown as ReturnType<HappyAgentSync["health"]>,
        async *follow({ signal }) {
            const queue: HappyAgentSyncInput[] = [
                { kind: "bootstrap" } as unknown as HappyAgentSyncInput,
            ];
            let wake: () => void = () => undefined;
            const listener = (input: HappyAgentSyncInput): void => {
                queue.push(input);
                wake();
            };
            listeners.add(listener);
            signal.addEventListener("abort", () => {
                listeners.delete(listener);
                wake();
            });
            while (!signal.aborted) {
                for (let input = queue.shift(); input; input = queue.shift()) yield input;
                await new Promise<void>((resolve) => {
                    wake = resolve;
                    if (queue.length > 0 || signal.aborted) resolve();
                });
            }
        },
    };
    const routeListeners = new Set<() => void>();
    const renameListeners = new Set<() => void>();
    const taskArtifacts = taskArtifactAccessCreate({
        request,
        sync,
        route: {
            get: () => (taskArtifactsOn ? "on" : "off"),
            subscribe(listener) {
                routeListeners.add(listener);
                return () => routeListeners.delete(listener);
            },
            // The config is read again, and says what it said.
            check: () => setTimeout(() => routeListeners.forEach((listener) => listener()), 10),
        },
    });
    return {
        request,
        sync,
        taskArtifacts,
        missions: happyAgentQuestMissionsCreate({
            taskArtifacts,
            offered: { get: () => true, subscribe: () => () => undefined, check: () => undefined },
            taskArtifactsHeld: () => Object.keys(seed.taskArtifacts ?? {}),
            agentsHeld: {
                subtasks: (questId) => seed.subtasks?.[questId] ?? [],
                titles: (agentIds) =>
                    new Map([...memberTitles].filter(([agentId]) => agentIds.has(agentId))),
                subscribe(listener) {
                    renameListeners.add(listener);
                    return () => renameListeners.delete(listener);
                },
            },
            request,
            sync,
            endpoint: "http://127.0.0.1",
            viewerId: () => seed.viewerId,
            idCreate: () => crypto.randomUUID(),
        }),
        calls,
        node: (id) => nodes.get(id),
        nodeChange(id, change) {
            const node = nodeGet(id);
            Object.assign(node, change, { version: node.version + 1 });
            changed(node);
        },
        nodeAdd(node) {
            changed(nodePut(node, node.rank ?? `z${rankOf((made += 1))}`));
        },
        nodeRemove(id) {
            const node = nodeGet(id);
            for (const one of within(id)) nodes.delete(one);
            changed(node);
        },
        feedAdd(item) {
            feedPut(item);
            changed(nodeGet(String(item.nodeId)), ["feed"]);
        },
        emit,
        fail(start, code, error, more = {}) {
            failures.set(start, {
                status: code,
                error,
                code: more.code,
                always: more.always === true,
            });
        },
        readable(questId, on) {
            if (on) hidden.delete(questId);
            else hidden.add(questId);
            emit({});
        },
        taskReadable(agentId, on) {
            if (on) hiddenTasks.delete(agentId);
            else hiddenTasks.add(agentId);
            const named = new Set(
                [...artifacts, ...feed]
                    .filter((one) =>
                        [one, ...((one.artifacts ?? []) as Json[])].some(
                            (artifact) => taskAgentOf(artifact) === agentId,
                        ),
                    )
                    .map((one) => String(one.nodeId)),
            );
            for (const id of named) changed(nodeGet(id), ["feed", "access"]);
        },
        agentReadable(questId, agentId, on) {
            if (on) hiddenAgents.delete(agentId);
            else hiddenAgents.add(agentId);
            changed(nodeGet(questId), ["members", "access"]);
        },
        memberRename(agentId, title) {
            memberTitles.set(agentId, title);
            // A task's name is no change of its quest: only what holds tasks is told.
            for (const listener of [...renameListeners]) listener();
        },
        taskArtifactUnlink(nodeId, agentId) {
            artifacts = artifacts.filter(
                (one) => one.nodeId !== nodeId || taskAgentOf(one) !== agentId,
            );
            changed(nodeGet(nodeId), ["feed", "access"]);
        },
        taskArtifactsTurn(on) {
            taskArtifactsOn = on;
            for (const listener of routeListeners) listener();
        },
        answerHold(start, lost) {
            let release: () => void = () => undefined;
            const released = new Promise<void>((resolve) => {
                release = resolve;
            });
            held.push({ start, released, lost: lost === "lost" });
            return release;
        },
        hold(on) {
            holding = on;
        },
        offline(on) {
            down = on;
            const input = {
                kind: "update",
                update: { kind: on ? "disconnected" : "connected" },
            } as unknown as HappyAgentSyncInput;
            for (const listener of listeners) listener(input);
        },
    };
}

/** Quests of one shape and any number, to measure with. */
export function fakeQuestSeedLarge(
    viewerId: string,
    counts: { readonly quests: number; readonly missions: number; readonly tasks: number },
): FakeQuestSeed {
    const statuses = ["todo", "in_progress", "done", "blocked", "done", "in_review", "todo"];
    const priorities = ["urgent", "high", "medium", "low"];
    const nodes: (Partial<FakeQuestNode> & Pick<FakeQuestNode, "id" | "kind">)[] = [];
    const perQuest = Math.round(counts.missions / counts.quests);
    const perMission = Math.round(counts.tasks / counts.missions);
    for (let quest = 0; quest < counts.quests; quest += 1) {
        const questId = `q${String(quest)}`;
        nodes.push({
            id: questId,
            kind: "quest",
            title: `Quest ${String(quest + 1)}`,
            status: "active",
        });
        for (let mission = 0; mission < perQuest; mission += 1) {
            const missionId = `${questId}m${String(mission)}`;
            nodes.push({
                id: missionId,
                kind: "mission",
                questId,
                title: `Mission ${String(mission + 1)} of quest ${String(quest + 1)}`,
                status: "in_progress",
            });
            for (let task = 0; task < perMission; task += 1) {
                const at = quest + mission + task;
                const own = statuses[at % statuses.length] ?? "todo";
                nodes.push({
                    id: `${missionId}t${String(task)}`,
                    kind: "task",
                    questId,
                    missionId,
                    title: `Task ${String(task + 1)} of mission ${String(mission + 1)}`,
                    status: own,
                    blockedOn: own === "blocked" ? [viewerId] : [],
                    fields: { "quest/priority": priorities[at % priorities.length] },
                    assignees: at % 3 === 0 ? [{ kind: "user", id: viewerId }] : [],
                });
            }
        }
    }
    return { viewerId, users: [{ id: viewerId, name: "Maya Okafor" }], nodes };
}
