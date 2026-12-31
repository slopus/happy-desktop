import type {
    QuestActorRef,
    QuestFieldScalar,
    QuestFieldValue,
    QuestNode,
    QuestProgress,
    QuestProgressCounts,
    QuestStatusCategory,
} from "./questNodeTypes.js";

/** What one edit changes about a node. Everything left out stays. */
export interface QuestNodeChange {
    readonly title?: string;
    /** A status of the node's view, with its category, which decides what else it changes. */
    readonly status?: { readonly id: string; readonly category: QuestStatusCategory };
    readonly blockedOn?: readonly string[];
    readonly blockedReason?: string | null;
    readonly assignees?: readonly QuestActorRef[];
    readonly ownerUserId?: string | null;
    /** By predicate name; `null` clears. */
    readonly fields?: Readonly<Record<string, QuestFieldValue | null>>;
    /** The mission a task moves to. */
    readonly missionId?: string;
    /** The sibling it stands after; `null` stands first. */
    readonly after?: string | null;
    readonly archived?: boolean;
}

/** One change after another, as one. */
export function questNodeChangeMerge(
    before: QuestNodeChange,
    after: QuestNodeChange,
): QuestNodeChange {
    const merged = { ...before, ...after };
    return before.fields && after.fields
        ? { ...merged, fields: { ...before.fields, ...after.fields } }
        : merged;
}

/** What a change writes, by name. A status decides whom and what the node waits for too. */
export function questNodeChangeNames(change: QuestNodeChange): ReadonlySet<string> {
    const { fields, ...own } = change;
    return new Set([
        ...Object.keys(own),
        ...(change.status === undefined ? [] : ["blockedOn", "blockedReason"]),
        ...Object.keys(fields ?? {}).map((name) => `fields/${name}`),
    ]);
}

/** A change without what is named, and without what goes with it. */
export function questNodeChangeWithout(
    change: QuestNodeChange,
    names: ReadonlySet<string>,
): QuestNodeChange {
    const waits = ["status", "blockedOn", "blockedReason"];
    const status = change.status !== undefined && waits.some((name) => names.has(name));
    const { fields, ...own } = change;
    const left = Object.entries(fields ?? {}).filter(([name]) => !names.has(`fields/${name}`));
    return {
        ...(Object.fromEntries(
            Object.entries(own).filter(
                ([name]) => !names.has(name) && !(status && waits.includes(name)),
            ),
        ) as Omit<QuestNodeChange, "fields">),
        ...(left.length === 0 ? {} : { fields: Object.fromEntries(left) }),
    };
}

/** `node` as the server will answer it once `change` is made; its place is the tree's to change. */
export function questNodeChanged(node: QuestNode, change: QuestNodeChange): QuestNode {
    const status = change.status;
    const unblocked =
        status !== undefined && node.category === "blocked" && status.category !== "blocked";
    let fields = node.fields;
    if (change.fields) {
        const next: Record<string, QuestFieldValue> = { ...fields };
        for (const [name, value] of Object.entries(change.fields)) {
            if (value === null || (Array.isArray(value) && value.length === 0)) delete next[name];
            else next[name] = value;
        }
        fields = next;
    }
    return {
        ...node,
        ...(change.title === undefined ? {} : { title: change.title }),
        ...(status === undefined ? {} : { status: status.id, category: status.category }),
        blockedOn: change.blockedOn ?? (unblocked ? [] : node.blockedOn),
        blockedReason:
            change.blockedReason === undefined
                ? unblocked
                    ? null
                    : node.blockedReason
                : change.blockedReason,
        ...(change.assignees === undefined ? {} : { assignees: change.assignees }),
        ...(change.ownerUserId === undefined ? {} : { ownerUserId: change.ownerUserId }),
        fields,
        ...(change.missionId === undefined ? {} : { missionId: change.missionId }),
        ...(change.archived === undefined ? {} : { archived: change.archived }),
    };
}

function scalarWire(value: QuestFieldScalar): unknown {
    if (typeof value !== "object") return value;
    if ("json" in value) return JSON.parse(value.json) as unknown;
    return value.id;
}

/** A field's value as a write sends it: a link by its entity's ID. */
export function questFieldValueWire(value: QuestFieldValue | null): unknown {
    if (value === null) return null;
    return Array.isArray(value)
        ? (value as readonly QuestFieldScalar[]).map(scalarWire)
        : scalarWire(value as QuestFieldScalar);
}

/** A change as `PATCH /v0/quest-nodes/{node}` takes it, with IDs made here put as the server's. */
export function questNodeChangeWire(
    change: QuestNodeChange,
    idOf: (id: string) => string,
): Record<string, unknown> {
    return {
        ...(change.title === undefined ? {} : { title: change.title }),
        ...(change.status === undefined ? {} : { status: change.status.id }),
        ...(change.blockedOn === undefined ? {} : { blockedOn: change.blockedOn }),
        ...(change.blockedReason === undefined ? {} : { blockedReason: change.blockedReason }),
        ...(change.assignees === undefined ? {} : { assignees: change.assignees }),
        ...(change.ownerUserId === undefined ? {} : { ownerUserId: change.ownerUserId }),
        ...(change.fields === undefined
            ? {}
            : {
                  fields: Object.fromEntries(
                      Object.entries(change.fields).map(([name, value]) => [
                          name,
                          questFieldValueWire(value),
                      ]),
                  ),
              }),
        ...(change.missionId === undefined ? {} : { missionId: idOf(change.missionId) }),
        ...(change.after === undefined
            ? {}
            : { after: change.after === null ? null : idOf(change.after) }),
        ...(change.archived === undefined ? {} : { archived: change.archived }),
    };
}

function countsOf(nodes: Iterable<QuestNode>): QuestProgressCounts {
    const counts = { total: 0, todo: 0, active: 0, blocked: 0, done: 0, canceled: 0 };
    for (const node of nodes) {
        if (node.archived) continue;
        counts[node.category] += 1;
        if (node.category !== "canceled") counts.total += 1;
    }
    return counts;
}

/** Progress by the server's rule: archived ones are left out, canceled ones are not in the total. */
export function questProgressOf(
    tasks: readonly QuestNode[],
    missions?: readonly QuestNode[],
): QuestProgress {
    const people = new Map<string, number>();
    let blockedOnPeople = 0;
    for (const task of tasks) {
        if (task.archived || task.category !== "blocked" || task.blockedOn.length === 0) continue;
        blockedOnPeople += 1;
        for (const userId of task.blockedOn) people.set(userId, (people.get(userId) ?? 0) + 1);
    }
    return {
        ...countsOf(tasks),
        blockedOnPeople,
        blockedOn: [...people]
            .map(([userId, count]) => ({ userId, count }))
            .sort((left, right) => right.count - left.count),
        ...(missions ? { missions: countsOf(missions) } : {}),
    };
}

const bytewise = (left: string, right: string): number =>
    left < right ? -1 : left > right ? 1 : 0;

/** The server's order among siblings. */
export function questNodeOrder(left: QuestNode, right: QuestNode): number {
    return bytewise(left.rank, right.rank) || bytewise(left.id, right.id);
}

/** `ids` with `id` after `after`; first for `null`, and last for one that is not there. */
export function questOrderMove(
    ids: readonly string[],
    id: string,
    after: string | null | undefined,
): readonly string[] {
    const rest = ids.filter((other) => other !== id);
    if (after === null) return [id, ...rest];
    const at = after === undefined ? -1 : rest.indexOf(after);
    return at < 0 ? [...rest, id] : [...rest.slice(0, at + 1), id, ...rest.slice(at + 1)];
}
