import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import type { QuestEdit, QuestEditFailure, QuestEdits } from "./questEdits.js";
import { questFollowCreate, questSubscribers } from "./questFollow.js";
import {
    questNodeChanged,
    questNodeOrder,
    questOrderMove,
    questProgressOf,
    type QuestNodeChange,
} from "./questNodeChanges.js";
import { questTreePageRead, type QuestTreePage } from "./questNodeRead.js";
import type {
    QuestKindView,
    QuestNode,
    QuestNodeKind,
    QuestPerson,
    QuestStatusView,
    QuestView,
} from "./questNodeTypes.js";

/** Whether this server has quests with missions; `unknown` until it said both that it knows them and that they are on. */
export type QuestMissionsAvailability = "unknown" | "available" | "unsupported";

/** Whether quests are on, which a server that knows missions says in its config alone. */
export interface QuestsOffered {
    /** Undefined until the config is in. */
    get(): boolean | undefined;
    subscribe(listener: () => void): () => void;
    /** A quest was not there, as none is once quests are off: the config is read again. */
    check(): void;
}

function questMissionsAvailability(
    sync: HappyAgentSync,
    offered: QuestsOffered,
): QuestMissionsAvailability {
    const health = sync.health();
    if (health === undefined) return "unknown";
    if (!happyAgentHealthCapability(health, "questMissions")) return "unsupported";
    const on = offered.get();
    return on === undefined ? "unknown" : on ? "available" : "unsupported";
}

/** Whether the server has missions, followed: they can be turned on and off, and come with an update. */
export interface QuestSupportStore {
    get(): QuestMissionsAvailability;
    subscribe(listener: () => void): () => void;
}

export function questSupportStoreCreate(
    sync: HappyAgentSync,
    offered: QuestsOffered,
): QuestSupportStore & { [Symbol.dispose](): void } {
    const get = () => questMissionsAvailability(sync, offered);
    const subscribers = questSubscribers(
        questFollowCreate({
            sync,
            concerns: () => false,
            async read() {
                subscribers.notify();
                return get() === "unknown" ? "retry" : "done";
            },
        }),
    );
    const offeredStop = offered.subscribe(subscribers.notify);
    return {
        get,
        subscribe: subscribers.subscribe,
        [Symbol.dispose]() {
            offeredStop();
            subscribers.dispose();
        },
    };
}

/** What a tree shows: every quest, what is in one quest, or one mission's tasks. */
export interface QuestTreeScope {
    readonly questId: string;
    readonly missionId?: string;
}

/** Which nodes of the tree are listed. What holds one that is stays listed too. */
export interface QuestTreeFilter {
    readonly text: string;
    /** Status IDs; none means every status. */
    readonly statuses: readonly string[];
    readonly blockedOnMe: boolean;
    readonly ownerId: string | null;
    readonly assigneeId: string | null;
    /** Archived ones are listed too. */
    readonly archived: boolean;
}

/** One quest with all that is in it, the reader's own edits included. */
export interface QuestTreeQuest {
    readonly quest: QuestNode;
    /** In order. */
    readonly missions: readonly QuestNode[];
    /** By mission, in order. */
    readonly tasks: ReadonlyMap<string, readonly QuestNode[]>;
    readonly nodes: ReadonlyMap<string, QuestNode>;
}

export type QuestTreeRow =
    | {
          readonly type: "node";
          /** Stays the same for as long as the row does, also once the server names a new node. */
          readonly key: string;
          readonly node: QuestNode;
          readonly view: QuestKindView;
          /** The view its quest is read with, so every kind's fields can share one set of lanes. */
          readonly views: Pick<QuestView, QuestNodeKind>;
          readonly depth: number;
          readonly expandable: boolean;
          readonly open: boolean;
          /** Its place among its listed siblings, from 1, and how many there are. */
          readonly position: number;
          readonly setSize: number;
          /** Listed only for one below it that the filter matches. */
          readonly context: boolean;
          /** Made here and not answered yet. */
          readonly pending: boolean;
      }
    | {
          readonly type: "create";
          readonly key: string;
          readonly kind: QuestNodeKind;
          readonly depth: number;
      };

/** The title being written for a new node, and where it will stand. */
export interface QuestCreating {
    readonly kind: QuestNodeKind;
    /** The quest a mission joins, or the mission a task does; null for a quest. */
    readonly parentId: string | null;
    readonly text: string;
}

/**
 * What the rows are drawn by. It is another one each time the reader loses a
 * quest, and in every store, so rows kept from under an older one, such as those
 * of a drag, are not theirs to see any more. Nothing else changes it.
 */
export interface QuestTreeGrant {
    /** How often something was lost. */
    readonly losses: number;
}

export interface QuestTreeSnapshot {
    readonly grant: QuestTreeGrant;
    readonly availability: QuestMissionsAvailability;
    /** Until the first quests are in. */
    readonly loading: boolean;
    /** Every quest is in; false while the first pages still arrive. */
    readonly complete: boolean;
    /** Why the last read failed, until one succeeds. What was read before stays. */
    readonly error: UserError | null;
    /** The server is out of reach at the moment. */
    readonly offline: boolean;
    readonly quests: ReadonlyMap<string, QuestTreeQuest>;
    readonly teamView: QuestView | null;
    readonly nodeViews: ReadonlyMap<string, QuestView>;
    readonly rows: readonly QuestTreeRow[];
    /**
     * Keys of the rows the last refused edit put back, another set for each. The
     * rows moved for the reader's own act then, not for what others did.
     */
    readonly undone: ReadonlySet<string>;
    /** What the rows are listed by. */
    readonly filter: QuestTreeFilter;
    /** The filter's words as they are being typed, which the rows follow in a moment. */
    readonly filterText: string;
    readonly filtered: boolean;
    /** How many nodes the filter matches. */
    readonly matches: number;
    /** The statuses a filter can choose, of every view here. */
    readonly statuses: readonly QuestStatusView[];
    /** Everyone who owns something here. */
    readonly ownerIds: readonly string[];
    /** Everyone something here is assigned to. */
    readonly assigneeIds: readonly string[];
    readonly people: ReadonlyMap<string, QuestPerson>;
    /** The reader, once known. */
    readonly viewerId: string | null;
    readonly creating: QuestCreating | null;
    readonly renaming: { readonly id: string; readonly text: string } | null;
    readonly failures: readonly QuestEditFailure[];
}

/** One tree of quests. Subscribing reads and follows it. */
export interface QuestTreeStore {
    get(): QuestTreeSnapshot;
    subscribe(listener: () => void): () => void;
    treeRetry(): void;
    /** Holds the words at once; the rows are listed by them once the typing pauses. */
    filterTextUpdate(text: string): void;
    filterStatusToggle(statusId: string): void;
    filterBlockedOnMeUpdate(on: boolean): void;
    filterOwnerUpdate(userId: string | null): void;
    filterAssigneeUpdate(userId: string | null): void;
    filterArchivedUpdate(on: boolean): void;
    filterClear(): void;
    nodeFoldUpdate(id: string, open: boolean): void;
    nodeChange(id: string, change: QuestNodeChange): void;
    /** Moves a node after a sibling, first for `null`, or last in another mission. */
    nodeMove(
        id: string,
        place: { readonly missionId?: string; readonly after?: string | null },
    ): void;
    /** Moves a node one listed place up or down; past its mission's end, into the next one. */
    nodeStep(id: string, by: -1 | 1): void;
    createOpen(kind: QuestNodeKind, parentId: string | null): void;
    createTextUpdate(text: string): void;
    /** Makes it and stays open for the next. */
    createSubmit(): void;
    /** Makes a task of every line, as pasting a list does. */
    createLinesSubmit(lines: readonly string[]): void;
    createClose(): void;
    renameOpen(id: string): void;
    renameTextUpdate(text: string): void;
    renameSubmit(): void;
    renameClose(): void;
    /** Keeps every row where it is while the reader drags one, until a quest is lost. */
    rowsHoldUpdate(on: boolean): void;
    /** Sends one that could not be confirmed again. */
    failureRetry(id: string): void;
    failureDismiss(id: string): void;
    [Symbol.dispose](): void;
}

/** What was folded on this computer, by node ID; a node not in it is as its kind starts. */
export interface QuestFoldsPersistence {
    read(): Readonly<Record<string, boolean>> | undefined;
    write(folds: Readonly<Record<string, boolean>>): void;
}

/** The folds every tree of one connection shares. */
export interface QuestFolds {
    get(id: string): boolean | undefined;
    set(id: string, open: boolean): void;
    listen(listener: () => void): () => void;
}

/** The most folds kept; the oldest go first. */
const FOLDS_MOST = 4_000;

export function questFoldsCreate(persistence?: QuestFoldsPersistence): QuestFolds {
    const held = new Map<string, boolean>(Object.entries(persistence?.read() ?? {}));
    const listeners = new Set<() => void>();
    return {
        get: (id) => held.get(id),
        set(id, open) {
            if (held.get(id) === open) return;
            held.delete(id);
            held.set(id, open);
            for (const old of held.keys()) {
                if (held.size <= FOLDS_MOST) break;
                held.delete(old);
            }
            persistence?.write(Object.fromEntries(held));
            for (const listener of listeners) listener();
        },
        listen(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}

/** A node as the filter sees it, with what is listed below it. */
interface QuestBranch {
    readonly node: QuestNode;
    readonly match: boolean;
    /** One below it matches. */
    readonly below: boolean;
    /** How many match, it and those below it. */
    readonly matches: number;
    readonly children: readonly QuestBranch[];
}

/** One quest's rows as last listed, and what they were listed from. */
interface QuestSegment {
    readonly quest: QuestTreeQuest;
    readonly branch: QuestBranch;
    /** What was folded of the quest and its missions. */
    readonly open: readonly (boolean | undefined)[];
    /** One was being made in it. */
    readonly writing: boolean;
    readonly position: number;
    readonly setSize: number;
    readonly rows: readonly QuestTreeRow[];
}

export const QUEST_TREE_FILTER_NONE: QuestTreeFilter = {
    text: "",
    statuses: [],
    blockedOnMe: false,
    ownerId: null,
    assigneeId: null,
    archived: false,
};

const NODES_NONE: readonly QuestNode[] = [];
const VIEW_EMPTY: QuestKindView = { fields: [], statuses: [] };
const VIEW_NONE = { quest: VIEW_EMPTY, mission: VIEW_EMPTY, task: VIEW_EMPTY };
/** How long the words of the filter rest before the rows follow them, so no key waits for the rows. */
const FILTER_SETTLE_MS = 80;
/** The most tasks one request makes. */
const CREATE_MOST = 100;
/** With more quests changed than this at once, all are read again. */
const DIRTY_MOST = 12;
const CATEGORY_ORDER = ["todo", "active", "blocked", "done", "canceled"];

function byQuestOf(nodes: readonly QuestNode[]): ReadonlyMap<string, readonly QuestNode[]> {
    const grouped = new Map<string, QuestNode[]>();
    for (const node of nodes) {
        const held = grouped.get(node.questId);
        if (held) held.push(node);
        else grouped.set(node.questId, [node]);
    }
    return grouped;
}

function questBuild(
    quest: QuestNode,
    missions: readonly QuestNode[],
    tasks: readonly QuestNode[],
): QuestTreeQuest {
    const nodes = new Map<string, QuestNode>([[quest.id, quest]]);
    const byMission = new Map<string, QuestNode[]>();
    for (const mission of missions) {
        nodes.set(mission.id, mission);
        byMission.set(mission.id, []);
    }
    for (const task of tasks) {
        const siblings = byMission.get(task.missionId ?? "");
        // One whose mission is not listed has no place in the tree.
        if (!siblings) continue;
        siblings.push(task);
        nodes.set(task.id, task);
    }
    for (const siblings of byMission.values()) siblings.sort(questNodeOrder);
    return { quest, missions: [...missions].sort(questNodeOrder), tasks: byMission, nodes };
}

type QuestCreateEdit = Extract<QuestEdit, { readonly kind: "create" }>;

/** `next`, with every node equal to the held one kept as that one. */
function questKeep(held: QuestTreeQuest | undefined, next: QuestTreeQuest): QuestTreeQuest {
    if (!held) return next;
    let same = held.nodes.size === next.nodes.size;
    const keep = (node: QuestNode): QuestNode => {
        const before = held.nodes.get(node.id);
        if (before !== undefined && deepEqual(before, node)) return before;
        same = false;
        return node;
    };
    const listKeep = (
        before: readonly QuestNode[] | undefined,
        after: readonly QuestNode[],
    ): readonly QuestNode[] => {
        const kept = after.map(keep);
        const equal =
            before !== undefined &&
            before.length === kept.length &&
            kept.every((node, index) => node === before[index]);
        if (!equal) same = false;
        return equal ? before : kept;
    };
    const quest = keep(next.quest);
    const missions = listKeep(held.missions, next.missions);
    const tasks = new Map<string, readonly QuestNode[]>();
    for (const [missionId, list] of next.tasks)
        tasks.set(missionId, listKeep(held.tasks.get(missionId), list));
    if (same) return held;
    const nodes = new Map<string, QuestNode>([[quest.id, quest]]);
    for (const mission of missions) nodes.set(mission.id, mission);
    for (const list of tasks.values()) for (const task of list) nodes.set(task.id, task);
    return { quest, missions, tasks, nodes };
}

/** A quest with the server's answer about one of its nodes put in its place. */
function questNodePut(held: QuestTreeQuest, node: QuestNode): QuestTreeQuest {
    if (node.kind === "quest")
        return questBuild(node, held.missions, [...held.tasks.values()].flat());
    const others = (list: readonly QuestNode[]) => list.filter((other) => other.id !== node.id);
    const tasks = [...held.tasks.values()].flat();
    return node.kind === "mission"
        ? questBuild(held.quest, [...others(held.missions), node], tasks)
        : questBuild(held.quest, held.missions, [...others(tasks), node]);
}

/**
 * A quest as it will be once these edits are answered. Its progress is counted
 * here, by the server's own rule, until the server has counted it again.
 */
function questEdited(
    held: QuestTreeQuest,
    edits: readonly QuestEdit[],
    recount: boolean,
    idOf: (id: string) => string,
    twin: (edit: QuestCreateEdit, id: string) => boolean,
): QuestTreeQuest {
    if (edits.length === 0 && !recount) return held;
    const nodes = new Map(held.nodes);
    let missions: readonly string[] = held.missions.map((mission) => mission.id);
    const tasks = new Map<string, readonly string[]>();
    for (const [missionId, list] of held.tasks)
        tasks.set(
            missionId,
            list.map((task) => task.id),
        );
    for (const edit of edits) {
        if (edit.kind === "create") {
            const place = edit.nodes[0]?.missionId;
            if (place === null) missions = missions.filter((id) => !twin(edit, id));
            else if (place !== undefined)
                tasks.set(
                    idOf(place),
                    (tasks.get(idOf(place)) ?? []).filter((id) => !twin(edit, id)),
                );
            for (const made of edit.nodes) {
                if (made.kind === "quest") continue;
                const node = {
                    ...made,
                    questId: held.quest.id,
                    missionId: made.missionId === null ? null : idOf(made.missionId),
                };
                nodes.set(node.id, node);
                if (node.kind === "mission") {
                    missions = questOrderMove(missions, node.id, edit.after);
                    tasks.set(node.id, []);
                } else if (node.missionId !== null)
                    tasks.set(
                        node.missionId,
                        questOrderMove(tasks.get(node.missionId) ?? [], node.id, edit.after),
                    );
            }
            continue;
        }
        const id = idOf(edit.nodeId);
        const node = nodes.get(id);
        if (!node) continue;
        const missionId =
            edit.change.missionId === undefined ? undefined : idOf(edit.change.missionId);
        const next = questNodeChanged(node, {
            ...edit.change,
            ...(missionId === undefined ? {} : { missionId }),
        });
        nodes.set(id, next);
        const after =
            edit.change.after === undefined || edit.change.after === null
                ? edit.change.after
                : idOf(edit.change.after);
        if (next.kind === "mission" && after !== undefined)
            missions = questOrderMove(missions, id, after);
        if (next.kind === "task" && next.missionId !== null) {
            const moved = node.missionId !== null && node.missionId !== next.missionId;
            if (moved && node.missionId !== null)
                tasks.set(
                    node.missionId,
                    (tasks.get(node.missionId) ?? []).filter((other) => other !== id),
                );
            if (moved || after !== undefined)
                tasks.set(
                    next.missionId,
                    questOrderMove(tasks.get(next.missionId) ?? [], id, after),
                );
        }
    }
    const listed = (ids: readonly string[]): readonly QuestNode[] =>
        ids.flatMap((id) => nodes.get(id) ?? []);
    const tasksOf = new Map([...tasks].map(([missionId, ids]) => [missionId, listed(ids)]));
    const missionNodes = listed(missions).map((mission) => {
        const counted = { ...mission, progress: questProgressOf(tasksOf.get(mission.id) ?? []) };
        const next = deepEqual(counted, mission) ? mission : counted;
        nodes.set(mission.id, next);
        return next;
    });
    const counted = missionNodes
        .filter((mission) => !mission.archived)
        .flatMap((mission) => tasksOf.get(mission.id) ?? []);
    const quest = {
        ...(nodes.get(held.quest.id) ?? held.quest),
        progress: questProgressOf(counted, missionNodes),
    };
    nodes.set(quest.id, quest);
    return questKeep(held, { quest, missions: missionNodes, tasks: tasksOf, nodes });
}

export function questTreeStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly offered: QuestsOffered;
    readonly endpoint: string;
    readonly edits: QuestEdits;
    readonly access: QuestAccess;
    readonly folds: QuestFolds;
    readonly idCreate: () => string;
    readonly viewerId: () => string | null;
    /** Absent for the tree of them all. */
    readonly scope?: QuestTreeScope;
}): QuestTreeStore {
    const { access, edits, folds, scope } = deps;
    /** As the server last answered. */
    let held: ReadonlyMap<string, QuestTreeQuest> = new Map();
    let teamView: QuestView | null = null;
    let nodeViews: ReadonlyMap<string, QuestView> = new Map();
    let people: ReadonlyMap<string, QuestPerson> = new Map();
    /** Quests to read again, and whether all are. */
    const dirty = new Set<string>();
    let dirtyAll = true;
    /** When the reader's own edits of a quest were last answered, against the reads under way. */
    let clock = 0;
    const answeredAt = new Map<string, number>();
    /** Quests edited here since the server last counted their progress. */
    const recount = new Set<string>();
    let filter = QUEST_TREE_FILTER_NONE;
    let filterText = "";
    let filterSettle: ReturnType<typeof setTimeout> | undefined;
    /** What the reader folded while this filter is on, and what they edited, which stays listed. */
    let filterFolds = new Map<string, boolean>();
    let filterKept = new Set<string>();
    /** Counts what changes the listing of every quest under a filter at once. */
    let filterEpoch = 0;
    const segments = new Map<string, QuestSegment>();
    let segmentsBy: readonly unknown[] = [];
    let holding = false;
    /** Refused edits' rows, until the rows are listed without them. */
    let undone: readonly string[] = [];
    let disposed = false;

    let snapshot: QuestTreeSnapshot = {
        grant: { losses: 0 },
        availability: questMissionsAvailability(deps.sync, deps.offered),
        loading: true,
        complete: false,
        error: null,
        offline: false,
        quests: held,
        teamView: null,
        nodeViews,
        rows: [],
        undone: new Set(),
        filter,
        filterText,
        filtered: false,
        matches: 0,
        statuses: [],
        ownerIds: [],
        assigneeIds: [],
        people,
        viewerId: deps.viewerId(),
        creating: null,
        renaming: null,
        failures: edits.failures(),
    };

    const publish = (next: Partial<QuestTreeSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            (Object.keys(merged) as (keyof QuestTreeSnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        snapshot = merged;
        subscribers.notify();
    };

    const viewsOf = (node: QuestNode): Pick<QuestView, QuestNodeKind> =>
        (node.missionId === null ? undefined : nodeViews.get(node.missionId)) ??
        nodeViews.get(node.id) ??
        nodeViews.get(node.questId) ??
        teamView ??
        VIEW_NONE;

    /**
     * Whether a node the server listed is, or may be, one the reader is making,
     * whose answer is still to come. Its row is there already, so a second one
     * waits until the answer, or the event of it, says which node is whose.
     */
    const twin = (edit: QuestCreateEdit, id: string): boolean =>
        edit.committed
            ? edit.committed.has(id)
            : edit.started === true &&
              snapshot.complete &&
              !edits.madeHere(id) &&
              ![...snapshot.quests.values()].some((quest) => quest.nodes.has(id));

    /** The quests with the reader's edits, in order. Unchanged ones stay the same objects. */
    const questsEdited = (): ReadonlyMap<string, QuestTreeQuest> => {
        const pending = edits.pending();
        if (pending.length === 0 && recount.size === 0) return held;
        const byQuest = new Map<string, QuestEdit[]>();
        const all = new Map(held);
        let order: readonly string[] = [...held.keys()];
        for (const edit of pending) {
            const questId = edits.idOf(edit.questId);
            byQuest.set(questId, [...(byQuest.get(questId) ?? []), edit]);
            if (edit.kind === "create") {
                const made = edit.nodes[0];
                if (made?.kind === "quest" && !scope) {
                    order = order.filter((id) => !twin(edit, id));
                    all.set(made.id, questBuild(made, [], []));
                    order = questOrderMove(order, made.id, edit.after);
                }
            } else if (edit.change.after !== undefined && all.has(edits.idOf(edit.nodeId))) {
                const after = edit.change.after;
                order = questOrderMove(
                    order,
                    edits.idOf(edit.nodeId),
                    after === null ? null : edits.idOf(after),
                );
            }
        }
        return new Map(
            order.flatMap((id) => {
                const quest = all.get(id);
                if (!quest) return [];
                const edited = questEdited(
                    quest,
                    byQuest.get(id) ?? [],
                    recount.has(id),
                    edits.idOf,
                    twin,
                );
                return [[id, questKeep(snapshot.quests.get(id), edited)] as const];
            }),
        );
    };

    const words = (): readonly string[] => filter.text.toLowerCase().split(/\s+/u).filter(Boolean);

    /**
     * Lists the tree under the filter and the folds, keeping every row that
     * says the same. A quest nothing changed for keeps its rows without being
     * walked, so an act on one quest costs that quest, not all of them.
     */
    const rowsOf = (
        quests: ReadonlyMap<string, QuestTreeQuest>,
        creating: QuestCreating | null,
    ): Pick<QuestTreeSnapshot, "rows" | "matches" | "filtered"> => {
        const viewer = deps.viewerId();
        const text = words();
        const statuses = new Set(filter.statuses);
        const filtered =
            text.length > 0 ||
            statuses.size > 0 ||
            filter.blockedOnMe ||
            filter.ownerId !== null ||
            filter.assigneeId !== null;
        const matched = (node: QuestNode): boolean => {
            if (filterKept.has(node.id)) return true;
            if (statuses.size > 0 && !statuses.has(node.status)) return false;
            if (filter.blockedOnMe && (viewer === null || !node.blockedOn.includes(viewer)))
                return false;
            if (filter.ownerId !== null && node.ownerUserId !== filter.ownerId) return false;
            if (
                filter.assigneeId !== null &&
                !node.assignees.some(
                    (actor) => actor.kind === "user" && actor.id === filter.assigneeId,
                )
            )
                return false;
            if (text.length === 0) return true;
            const title = titleLower(node);
            return text.every((word) => title.includes(word));
        };
        const listed = (nodes: readonly QuestNode[]): readonly QuestNode[] =>
            filter.archived || nodes.every((node) => !node.archived)
                ? nodes
                : nodes.filter((node) => !node.archived);

        const branch = (node: QuestNode, children: readonly QuestBranch[]): QuestBranch => {
            const match = !filtered || matched(node);
            return {
                node,
                match,
                below: children.some((child) => child.match || child.below),
                matches: children.reduce((sum, child) => sum + child.matches, match ? 1 : 0),
                children,
            };
        };
        const missionBranch = (quest: QuestTreeQuest, mission: QuestNode): QuestBranch =>
            branch(
                mission,
                listed(quest.tasks.get(mission.id) ?? NODES_NONE).map((task) => branch(task, [])),
            );
        const createAdd = (
            add: (row: QuestTreeRow) => void,
            kind: QuestNodeKind,
            parentId: string | null,
            depth: number,
        ): void => {
            if (creating?.kind === kind && creating.parentId === parentId)
                add({ type: "create", key: `create:${kind}`, kind, depth });
        };
        const oneList = (
            add: (row: QuestTreeRow) => void,
            one: QuestBranch,
            depth: number,
            position: number,
            setSize: number,
        ): void => {
            const { node } = one;
            const child: QuestNodeKind | undefined =
                node.kind === "quest" ? "mission" : node.kind === "mission" ? "task" : undefined;
            const adding = creating !== null && creating.parentId === node.id;
            const open =
                child !== undefined &&
                (adding ||
                    (filtered
                        ? (filterFolds.get(node.id) ?? one.below)
                        : (folds.get(node.id) ?? node.kind === "quest")));
            const views = viewsOf(node);
            add({
                type: "node",
                key: edits.keyOf(node.id),
                node,
                view: views[node.kind],
                views,
                depth,
                expandable: one.children.length > 0,
                open: open && (one.children.length > 0 || adding),
                position,
                setSize,
                context: !one.match,
                pending: edits.idOf(node.id) === node.id && node.id.startsWith(MADE_PREFIX),
            });
            if (!open || child === undefined) return;
            // One opened with nothing in it that matches shows all it holds.
            list(add, one.children, depth + 1, !filtered || !one.below);
            createAdd(add, child, node.id, depth + 1);
        };
        const list = (
            add: (row: QuestTreeRow) => void,
            branches: readonly QuestBranch[],
            depth: number,
            all: boolean,
        ): void => {
            const shown = all ? branches : branches.filter((one) => one.match || one.below);
            shown.forEach((one, index) => oneList(add, one, depth, index + 1, shown.length));
        };
        /** Adds rows, taking the old object for one that says the same. */
        const keeper = (old: readonly QuestTreeRow[], into: QuestTreeRow[]) => {
            const before = new Map(old.map((row) => [row.key, row]));
            return (row: QuestTreeRow): void => {
                const kept = before.get(row.key);
                into.push(kept !== undefined && rowSame(kept, row) ? kept : row);
            };
        };

        const rows: QuestTreeRow[] = [];
        let matches = 0;
        if (!scope) {
            const by = [teamView, nodeViews, filter, filterEpoch, viewer];
            const kept = by.every((part, index) => part === segmentsBy[index]);
            segmentsBy = by;
            for (const id of segments.keys()) if (!quests.has(id)) segments.delete(id);
            const parts = listed([...quests.values()].map((quest) => quest.quest)).flatMap(
                (node) => {
                    const quest = quests.get(node.id);
                    if (!quest) return [];
                    const old = segments.get(node.id);
                    const same = kept && old?.quest === quest;
                    return [
                        {
                            quest,
                            old,
                            same,
                            branch: same
                                ? old.branch
                                : branch(
                                      node,
                                      listed(quest.missions).map((mission) =>
                                          missionBranch(quest, mission),
                                      ),
                                  ),
                        },
                    ];
                },
            );
            const shown = parts.filter(({ branch: { match, below } }) => match || below);
            // One left out is kept as this filter found it, and without a place, so
            // that it is listed anew once it shows.
            for (const { quest, same, branch: one } of parts)
                if (!same && !one.match && !one.below)
                    segments.set(quest.quest.id, {
                        quest,
                        branch: one,
                        open: [],
                        writing: false,
                        position: 0,
                        setSize: 0,
                        rows: [],
                    });
            for (const part of parts) matches += part.branch.matches;
            createAdd((row) => rows.push(row), "quest", null, 0);
            shown.forEach(({ quest, old, same, branch: one }, index) => {
                const open = [quest.quest, ...quest.missions].map((node) => folds.get(node.id));
                const writing = creating !== null && quest.nodes.has(creating.parentId ?? "");
                if (
                    same &&
                    old &&
                    !writing &&
                    !old.writing &&
                    old.position === index + 1 &&
                    old.setSize === shown.length &&
                    open.every((fold, at) => fold === old.open[at])
                ) {
                    for (const row of old.rows) rows.push(row);
                    return;
                }
                const own: QuestTreeRow[] = [];
                oneList(keeper(old?.rows ?? [], own), one, 0, index + 1, shown.length);
                segments.set(quest.quest.id, {
                    quest,
                    branch: one,
                    open,
                    writing,
                    position: index + 1,
                    setSize: shown.length,
                    rows: own,
                });
                for (const row of own) rows.push(row);
            });
        } else {
            const add = keeper(snapshot.rows, rows);
            const quest = quests.get(scope.questId);
            const missionId =
                scope.missionId === undefined ? undefined : edits.idOf(scope.missionId);
            const branches = !quest
                ? []
                : missionId === undefined
                  ? listed(quest.missions).map((mission) => missionBranch(quest, mission))
                  : listed(quest.tasks.get(missionId) ?? NODES_NONE).map((task) =>
                        branch(task, []),
                    );
            for (const one of branches) matches += one.matches;
            list(add, branches, 0, false);
            createAdd(
                add,
                missionId === undefined ? "mission" : "task",
                missionId ?? scope.questId,
                0,
            );
        }
        const same =
            rows.length === snapshot.rows.length &&
            rows.every((row, index) => row === snapshot.rows[index]);
        return { rows: same ? snapshot.rows : rows, matches, filtered };
    };

    /** Everything that follows from the quests, the views, the edits, the filter and the folds. */
    const derive = (next: Partial<QuestTreeSnapshot> = {}): void => {
        const quests = questsEdited();
        const changed = quests !== snapshot.quests || nodeViews !== snapshot.nodeViews;
        const creating = next.creating === undefined ? snapshot.creating : next.creating;
        const listed = holding ? {} : rowsOf(quests, creating);
        const back = holding || undone.length === 0 ? {} : { undone: new Set(undone) };
        if (!holding) undone = [];
        publish({
            ...next,
            ...listed,
            ...back,
            quests,
            teamView,
            nodeViews,
            people,
            filter,
            filterText,
            viewerId: deps.viewerId(),
            failures: edits.failures(),
            ...(changed || snapshot.teamView !== teamView
                ? {
                      statuses: listKept(snapshot.statuses, statusesOf(teamView, nodeViews)),
                      ownerIds: listKept(snapshot.ownerIds, personsAll(quests, "owners")),
                      assigneeIds: listKept(snapshot.assigneeIds, personsAll(quests, "assignees")),
                  }
                : {}),
        });
    };

    const pageAdopt = (
        page: QuestTreePage,
        into: Map<string, QuestTreeQuest>,
        mark: number,
    ): void => {
        const missions = byQuestOf(page.missions);
        const tasks = byQuestOf(page.tasks);
        for (const quest of page.quests) {
            // Lost while this answer was on its way.
            if (!access.adopts(quest.id, mark)) continue;
            for (const node of [
                quest,
                ...(missions.get(quest.id) ?? NODES_NONE),
                ...(tasks.get(quest.id) ?? NODES_NONE),
            ])
                access.nodeKnown(node.id, quest.id);
            into.set(
                quest.id,
                questKeep(
                    held.get(quest.id),
                    questBuild(
                        quest,
                        missions.get(quest.id) ?? NODES_NONE,
                        tasks.get(quest.id) ?? NODES_NONE,
                    ),
                ),
            );
        }
    };
    const peopleAdd = (page: QuestTreePage): void => {
        const added = page.users.filter((user) => !deepEqual(people.get(user.id), user));
        if (added.length > 0)
            people = new Map([...people, ...added.map((user) => [user.id, user] as const)]);
    };
    const ordered = (
        quests: ReadonlyMap<string, QuestTreeQuest>,
    ): ReadonlyMap<string, QuestTreeQuest> =>
        new Map(
            [...quests.values()]
                .sort((left, right) => questNodeOrder(left.quest, right.quest))
                .map((quest) => [quest.quest.id, quest]),
        );
    /** The views of a read, over the held ones of quests it did not read. */
    const viewsAdopt = (page: QuestTreePage, into: Map<string, QuestView>): void => {
        if (!teamView || !deepEqual(teamView, page.teamView)) teamView = page.teamView;
        for (const [id, view] of page.nodeViews) {
            const before = nodeViews.get(id);
            into.set(id, before && deepEqual(before, view) ? before : view);
        }
    };
    const viewsSet = (next: ReadonlyMap<string, QuestView>): void => {
        if (
            next.size !== nodeViews.size ||
            [...next].some(([id, view]) => nodeViews.get(id) !== view)
        )
            nodeViews = next;
    };

    const pageGet = async (
        signal: AbortSignal,
        query: Readonly<Record<string, string>>,
    ): Promise<QuestTreePage> => {
        const params = new URLSearchParams(query);
        if (filter.archived) params.set("includeArchived", "true");
        const search = params.toString();
        const page = questTreePageRead(
            deps.endpoint,
            await deps.request(
                "GET",
                `v0/quests/tree${search === "" ? "" : `?${search}`}`,
                undefined,
                undefined,
                signal,
            ),
        );
        if (!page) throw new UserError(t().quests.unreadable);
        return page;
    };

    /** Reads every quest, page by page; the first time each page shows as it arrives. */
    const allRead = async (signal: AbortSignal): Promise<void> => {
        const startedAt = clock;
        const mark = access.mark();
        const first = held.size === 0;
        const quests = new Map<string, QuestTreeQuest>();
        const views = new Map<string, QuestView>();
        let cursor: string | null = null;
        do {
            const page: QuestTreePage = await pageGet(signal, {
                ...(scope ? { questId: edits.idOf(scope.questId) } : {}),
                ...(cursor === null ? {} : { cursor }),
            });
            if (signal.aborted) return;
            pageAdopt(page, quests, mark);
            viewsAdopt(page, views);
            peopleAdd(page);
            cursor = page.next;
            if (first && cursor !== null) {
                held = ordered(quests);
                viewsSet(new Map(views));
                derive({ loading: false, complete: false, error: null });
            }
        } while (cursor !== null);
        // What the reader changed meanwhile is newer than this answer.
        for (const [id, quest] of held)
            if ((answeredAt.get(id) ?? -1) > startedAt && !quests.has(id)) quests.set(id, quest);
        for (const [id, at] of answeredAt) {
            const quest = held.get(id);
            if (at <= startedAt || !quest) continue;
            quests.set(id, quest);
            dirty.add(id);
        }
        for (const id of recount) if (!dirty.has(id)) recount.delete(id);
        // One not listed any more may be archived, or not the reader's to see.
        for (const [id, quest] of held)
            if (!quests.has(id) && (filter.archived || !quest.quest.archived)) access.check(id);
        held = ordered(quests);
        viewsSet(views);
    };

    /** Reads one quest again; one the reader may no longer see leaves the tree. */
    const questRead = async (signal: AbortSignal, id: string): Promise<void> => {
        const startedAt = clock;
        const mark = access.mark();
        let page: QuestTreePage | null;
        try {
            page = await pageGet(signal, { questId: id });
        } catch (error) {
            if (!(error instanceof HappyCloudRequestRefusal) || error.status !== 404) throw error;
            page = null;
        }
        if (signal.aborted) return;
        if (!page) {
            access.lost(id);
            return;
        }
        if ((answeredAt.get(id) ?? -1) > startedAt) {
            dirty.add(id);
            return;
        }
        const quests = new Map(held);
        const views = new Map(nodeViews);
        views.delete(id);
        for (const mission of held.get(id)?.missions ?? []) views.delete(mission.id);
        quests.delete(id);
        pageAdopt(page, quests, mark);
        viewsAdopt(page, views);
        peopleAdd(page);
        recount.delete(id);
        held = ordered(quests);
        viewsSet(views);
    };

    const follow = questFollowCreate({
        sync: deps.sync,
        reset() {
            dirtyAll = true;
        },
        concerns(hint) {
            // Updates alone change nothing a tree shows; what they change says so itself.
            if (hint.parts && [...hint.parts].every((part) => part === "feed")) return false;
            if (hint.questId === null) dirtyAll = true;
            else if (scope && hint.questId !== edits.idOf(scope.questId)) return false;
            else dirty.add(hint.questId);
            return true;
        },
        connected(connected) {
            publish({
                offline: !connected,
                availability: questMissionsAvailability(deps.sync, deps.offered),
            });
        },
        async read(signal) {
            const availability = questMissionsAvailability(deps.sync, deps.offered);
            if (availability !== "available") {
                publish({
                    availability,
                    ...(availability === "unknown" ? {} : { loading: false }),
                });
                return availability === "unknown" ? "retry" : "done";
            }
            const all = dirtyAll || scope !== undefined || dirty.size > DIRTY_MOST;
            const ids = [...dirty];
            dirty.clear();
            dirtyAll = false;
            try {
                if (all) await allRead(signal);
                else for (const id of ids) await questRead(signal, id);
            } catch (error) {
                if (signal.aborted) return "done";
                if (all) dirtyAll = true;
                else for (const id of ids) dirty.add(id);
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    // The quest is gone, or quests were turned off here.
                    if (scope) access.check(edits.idOf(scope.questId));
                    forget();
                    dirtyAll = false;
                    publish({ loading: false, complete: true });
                    return "done";
                }
                publish({ availability, loading: false, error: happyAgentUserError(error) });
                return "retry";
            }
            if (signal.aborted) return "done";
            derive({ availability, loading: false, complete: true, error: null });
            if (dirty.size > 0) follow.readSoon();
            return "done";
        },
    });
    const subscribers = questSubscribers(follow, access);
    /** Drops what is being typed in a quest that has no row for it any more. */
    const typingForget = (questId: string): void => {
        const { creating, renaming } = snapshot;
        if (creating?.parentId && access.questOf(creating.parentId) === questId)
            snapshot = { ...snapshot, creating: null };
        if (renaming && access.questOf(renaming.id) === questId)
            snapshot = { ...snapshot, renaming: null };
    };
    /** The reader lost something: no row is held for a drag, or drawn from before, any longer. */
    const lostDerive = (next: Partial<QuestTreeSnapshot> = {}): void => {
        holding = false;
        derive({ ...next, grant: { losses: snapshot.grant.losses + 1 } });
    };
    /** Drops everything read, to be read again when next shown. */
    const forget = (): void => {
        held = new Map();
        teamView = null;
        nodeViews = new Map();
        people = new Map();
        segments.clear();
        dirty.clear();
        recount.clear();
        dirtyAll = true;
        clock += 1;
        lostDerive({ loading: true, complete: false, error: null });
    };
    const holdStop = access.hold({
        questId: () => (scope ? edits.idOf(scope.questId) : null),
        nodeId: () => (scope?.missionId ? edits.idOf(scope.missionId) : null),
        followed: subscribers.active,
        forget(gone) {
            if (gone && scope) typingForget(edits.idOf(scope.questId));
            forget();
            if (gone) publish({ loading: false, complete: true });
        },
        questForget(questId) {
            typingForget(questId);
            // The rows of one quest are of no other.
            if (scope) return;
            // A read that did not list it any more may have taken it out already.
            const quest = held.get(questId);
            if (quest) {
                held = new Map([...held].filter(([id]) => id !== questId));
                nodeViews = new Map([...nodeViews].filter(([id]) => !quest.nodes.has(id)));
            }
            segments.delete(questId);
            recount.delete(questId);
            dirty.delete(questId);
            answeredAt.delete(questId);
            lostDerive();
        },
    });

    const concerned = (questId: string): boolean =>
        scope === undefined || edits.idOf(questId) === edits.idOf(scope.questId);
    const editsStop = edits.listen({
        doubted(questId) {
            if (questId === null) dirtyAll = true;
            else if (concerned(questId)) dirty.add(edits.idOf(questId));
            follow.readSoon();
        },
        changed(refused) {
            if (refused) undone = [...undone, ...refused.map((id) => edits.keyOf(edits.idOf(id)))];
            derive();
        },
        settled(edit, nodes) {
            if (!concerned(edit.questId)) return;
            clock += 1;
            if (edit.kind === "create")
                edit.nodes.forEach((made, index) => {
                    const node = nodes[index];
                    const open = folds.get(made.id);
                    if (node && open !== undefined) folds.set(node.id, open);
                    if (node && filterKept.delete(made.id)) {
                        filterKept.add(node.id);
                        filterEpoch += 1;
                    }
                });
            const quests = new Map(held);
            // Its answer never came, but the server said it was made: it stands as it was
            // written until it is read.
            const answered =
                nodes.length > 0 || edit.kind !== "create"
                    ? nodes
                    : edit.nodes.flatMap((made) => {
                          const id = edits.idOf(made.id);
                          const questId = edits.idOf(made.questId);
                          return id === made.id || quests.get(questId)?.nodes.has(id)
                              ? []
                              : [
                                    {
                                        ...made,
                                        id,
                                        questId,
                                        missionId:
                                            made.missionId === null
                                                ? null
                                                : edits.idOf(made.missionId),
                                    },
                                ];
                      });
            if (nodes.length === 0) dirty.add(edits.idOf(edit.questId));
            for (const node of answered) {
                const quest = quests.get(node.questId);
                if (quest) quests.set(node.questId, questNodePut(quest, node));
                else if (node.kind === "quest" && !scope)
                    quests.set(node.id, questBuild(node, [], []));
                answeredAt.set(node.questId, clock);
                recount.add(node.questId);
                dirty.add(node.questId);
            }
            held = ordered(quests);
            const { creating, renaming } = snapshot;
            derive({
                // What is being written under a node made here follows it to its new ID.
                ...(creating?.parentId && edits.idOf(creating.parentId) !== creating.parentId
                    ? { creating: { ...creating, parentId: edits.idOf(creating.parentId) } }
                    : {}),
                ...(renaming && edits.idOf(renaming.id) !== renaming.id
                    ? { renaming: { ...renaming, id: edits.idOf(renaming.id) } }
                    : {}),
            });
            follow.readSoon();
        },
    });
    const foldsStop = folds.listen(() => derive());

    const nodeOf = (id: string): QuestNode | undefined => {
        const known = edits.idOf(id);
        for (const quest of snapshot.quests.values()) {
            const node = quest.nodes.get(known);
            if (node) return node;
        }
        return undefined;
    };
    /** Lists the rows by this, and by the words typed so far. */
    const filterSet = (next: Partial<Omit<QuestTreeFilter, "text">>): void => {
        clearTimeout(filterSettle);
        filter = { ...filter, ...next, text: filterText };
        filterFolds = new Map();
        filterKept = new Set();
        derive();
    };
    const changeSend = (node: QuestNode, change: QuestNodeChange): void => {
        // What the reader changes stays listed, whatever the filter says of it now.
        if (snapshot.filtered) {
            filterKept.add(node.id);
            filterEpoch += 1;
        }
        edits.nodeChange(node, change);
    };
    const statusFirst = (view: QuestKindView): QuestStatusView | undefined =>
        view.statuses.find((status) => status.enabled && status.category === "todo") ??
        view.statuses.find((status) => status.enabled);
    const nodeMake = (
        kind: QuestNodeKind,
        title: string,
        questId: string | null,
        missionId: string | null,
    ): QuestNode => {
        const id = `${MADE_PREFIX}${deps.idCreate()}`;
        const now = Date.now();
        const place = { id, kind, questId: questId ?? id, missionId };
        const view =
            (missionId === null ? undefined : nodeViews.get(missionId)) ??
            (questId === null ? undefined : nodeViews.get(questId)) ??
            teamView;
        const status = view === null ? undefined : statusFirst(view[kind]);
        return {
            ...place,
            title,
            status: status?.id ?? "",
            category: status?.category ?? "todo",
            fields: {},
            blockedOn: [],
            blockedReason: null,
            assignees: [],
            ownerUserId: kind === "quest" ? deps.viewerId() : null,
            rank: "",
            archived: false,
            workers: [],
            openNeeds: { me: 0, people: 0, human: 0 },
            createdAt: now,
            updatedAt: now,
            version: 0,
            ...(kind === "quest"
                ? {
                      quest: {
                          taskId: null,
                          agentId: id,
                          avatar: null,
                          private: false,
                          spend: { costUsd: 0, costComplete: true, creditsUsd: 0 },
                      },
                  }
                : {}),
        };
    };
    const create = (titles: readonly string[]): void => {
        const creating = snapshot.creating;
        const named = titles.map((title) => title.trim()).filter(Boolean);
        if (!creating || named.length === 0) return;
        const made: QuestNode[] = [];
        if (creating.kind === "quest") {
            for (const title of named) {
                const node = nodeMake("quest", title, null, null);
                made.push(node);
                edits.questCreate(node, held);
            }
        } else if (creating.parentId !== null) {
            const parent = nodeOf(creating.parentId);
            if (!parent) return;
            const known = held.get(parent.questId)?.nodes ?? new Map();
            if (creating.kind === "mission")
                for (const title of named) {
                    const node = nodeMake("mission", title, parent.questId, null);
                    made.push(node);
                    edits.missionCreate(node, known);
                }
            else
                for (let start = 0; start < named.length; start += CREATE_MOST) {
                    const nodes = named
                        .slice(start, start + CREATE_MOST)
                        .map((title) => nodeMake("task", title, parent.questId, parent.id));
                    made.push(...nodes);
                    edits.tasksCreate(nodes, known);
                }
        }
        // A new one stays listed under a filter it does not match, until the filter changes.
        for (const node of made) filterKept.add(node.id);
        filterEpoch += 1;
        derive({ creating: { ...creating, text: "" } });
    };

    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        treeRetry() {
            if (snapshot.error === null) return;
            if (snapshot.quests.size === 0) publish({ loading: true, error: null });
            follow.readNow();
        },
        filterTextUpdate(text) {
            filterText = text;
            publish({ filterText });
            clearTimeout(filterSettle);
            filterSettle = setTimeout(() => {
                if (filter.text !== filterText) filterSet({});
            }, FILTER_SETTLE_MS);
        },
        filterStatusToggle(statusId) {
            filterSet({
                statuses: filter.statuses.includes(statusId)
                    ? filter.statuses.filter((id) => id !== statusId)
                    : [...filter.statuses, statusId],
            });
        },
        filterBlockedOnMeUpdate: (blockedOnMe) => filterSet({ blockedOnMe }),
        filterOwnerUpdate: (ownerId) => filterSet({ ownerId }),
        filterAssigneeUpdate: (assigneeId) => filterSet({ assigneeId }),
        filterArchivedUpdate(archived) {
            if (filter.archived === archived) return;
            filterSet({ archived });
            dirtyAll = true;
            follow.readNow();
        },
        filterClear() {
            const archived = filter.archived;
            filterText = "";
            filterSet({ ...QUEST_TREE_FILTER_NONE, archived });
        },
        nodeFoldUpdate(id, open) {
            if (snapshot.filtered) {
                filterFolds.set(id, open);
                filterEpoch += 1;
                derive();
            } else folds.set(id, open);
        },
        nodeChange(id, change) {
            const node = nodeOf(id);
            if (node) changeSend(node, change);
        },
        nodeMove(id, place) {
            const node = nodeOf(id);
            if (!node || place.after === node.id) return;
            const missionId =
                place.missionId !== undefined && place.missionId !== node.missionId
                    ? place.missionId
                    : undefined;
            if (missionId === undefined && place.after === undefined) return;
            changeSend(node, {
                ...(missionId === undefined ? {} : { missionId }),
                ...(place.after === undefined ? {} : { after: place.after }),
            });
        },
        nodeStep(id, by) {
            const node = nodeOf(id);
            if (!node) return;
            const quest = snapshot.quests.get(node.questId);
            const shown = new Set(
                snapshot.rows.flatMap((row) => (row.type === "node" ? [row.node.id] : [])),
            );
            const siblings =
                node.kind === "quest"
                    ? [...snapshot.quests.values()].map((one) => one.quest)
                    : node.kind === "mission"
                      ? (quest?.missions ?? NODES_NONE)
                      : (quest?.tasks.get(node.missionId ?? "") ?? NODES_NONE);
            const listed = siblings.filter((other) => shown.has(other.id));
            const at = listed.findIndex((other) => other.id === node.id);
            const passed = listed[at + by];
            if (at >= 0 && passed) {
                const index = siblings.indexOf(passed);
                // Up: after whatever stands before the one passed, listed or not.
                const after = by === 1 ? passed.id : (siblings[index - 1]?.id ?? null);
                changeSend(node, { after: after === node.id ? null : after });
                return;
            }
            if (node.kind !== "task" || !quest || scope?.missionId !== undefined) return;
            const missions = quest.missions.filter((mission) => shown.has(mission.id));
            const next =
                missions[missions.findIndex((mission) => mission.id === node.missionId) + by];
            if (!next) return;
            // Its new mission opens, so it does not leave the reader's sight.
            if (snapshot.filtered) {
                filterFolds.set(next.id, true);
                filterEpoch += 1;
            } else folds.set(next.id, true);
            changeSend(node, {
                missionId: next.id,
                ...(by === 1 ? { after: null } : {}),
            });
        },
        createOpen(kind, parentId) {
            if (parentId !== null && !snapshot.filtered) folds.set(parentId, true);
            const creating = snapshot.creating;
            derive({
                creating: {
                    kind,
                    parentId,
                    // Words already written move with it rather than go.
                    text: creating?.text ?? "",
                },
            });
        },
        createTextUpdate(text) {
            if (snapshot.creating) publish({ creating: { ...snapshot.creating, text } });
        },
        createSubmit() {
            if (snapshot.creating) create([snapshot.creating.text]);
        },
        createLinesSubmit: create,
        createClose() {
            if (snapshot.creating) derive({ creating: null });
        },
        renameOpen(id) {
            const node = nodeOf(id);
            if (node) publish({ renaming: { id: node.id, text: node.title } });
        },
        renameTextUpdate(text) {
            if (snapshot.renaming) publish({ renaming: { ...snapshot.renaming, text } });
        },
        renameSubmit() {
            const renaming = snapshot.renaming;
            if (!renaming) return;
            const node = nodeOf(renaming.id);
            const title = renaming.text.trim();
            publish({ renaming: null });
            if (node && title !== "" && title !== node.title) changeSend(node, { title });
        },
        renameClose() {
            if (snapshot.renaming) publish({ renaming: null });
        },
        rowsHoldUpdate(on) {
            if (holding === on) return;
            holding = on;
            if (!on) derive();
        },
        failureRetry: (id) => edits.failureRetry(id),
        failureDismiss: (id) => edits.failureDismiss(id),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            clearTimeout(filterSettle);
            editsStop();
            foldsStop();
            holdStop();
            subscribers.dispose();
        },
    };
}

/** What marks an ID made here, until the server gives the node its own. */
const MADE_PREFIX = "new-";

/** Whether a node is one made here that the server has not named yet. */
export const questNodeMade = (id: string): boolean => id.startsWith(MADE_PREFIX);

function rowSame(left: QuestTreeRow, right: QuestTreeRow): boolean {
    if (left.type === "create")
        return right.type === "create" && left.kind === right.kind && left.depth === right.depth;
    if (right.type === "create") return false;
    return (
        left.node === right.node &&
        left.views === right.views &&
        left.depth === right.depth &&
        left.expandable === right.expandable &&
        left.open === right.open &&
        left.position === right.position &&
        left.setSize === right.setSize &&
        left.context === right.context &&
        left.pending === right.pending
    );
}

/** Titles as the filter reads them, for as long as a node is the same. */
const titlesLower = new WeakMap<QuestNode, string>();

function titleLower(node: QuestNode): string {
    const known = titlesLower.get(node);
    if (known !== undefined) return known;
    const title = node.title.toLowerCase();
    titlesLower.set(node, title);
    return title;
}

const listKept = <T>(before: readonly T[], after: readonly T[]): readonly T[] =>
    deepEqual(before, after) ? before : after;

/** Every status in use by some view, once each, in the order work goes through them. */
function statusesOf(
    teamView: QuestView | null,
    nodeViews: ReadonlyMap<string, QuestView>,
): readonly QuestStatusView[] {
    const statuses = new Map<string, QuestStatusView>();
    for (const view of [...(teamView ? [teamView] : []), ...nodeViews.values()])
        for (const kind of [view.quest, view.mission, view.task])
            for (const status of kind.statuses)
                if (status.enabled && !statuses.has(status.id)) statuses.set(status.id, status);
    return [...statuses.values()].sort(
        (left, right) =>
            CATEGORY_ORDER.indexOf(left.category) - CATEGORY_ORDER.indexOf(right.category) ||
            left.order - right.order,
    );
}

/** Who owns something in a quest, and whom it is assigned to. */
interface QuestPersons {
    readonly owners: ReadonlySet<string>;
    readonly assignees: ReadonlySet<string>;
}

/** Kept for as long as the quest is the same. */
const questPersons = new WeakMap<QuestTreeQuest, QuestPersons>();

function personsOf(quest: QuestTreeQuest): QuestPersons {
    const known = questPersons.get(quest);
    if (known) return known;
    const owners = new Set<string>();
    const assignees = new Set<string>();
    for (const node of quest.nodes.values()) {
        if (node.ownerUserId !== null) owners.add(node.ownerUserId);
        for (const actor of node.assignees) if (actor.kind === "user") assignees.add(actor.id);
    }
    const persons = { owners, assignees };
    questPersons.set(quest, persons);
    return persons;
}

function personsAll(
    quests: ReadonlyMap<string, QuestTreeQuest>,
    who: keyof QuestPersons,
): readonly string[] {
    const ids = new Set<string>();
    for (const quest of quests.values()) for (const id of personsOf(quest)[who]) ids.add(id);
    return [...ids].sort();
}
