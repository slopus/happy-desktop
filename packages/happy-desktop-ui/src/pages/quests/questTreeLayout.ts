import {
    QUEST_PREDICATE_STATUS,
    type QuestFieldView,
    type QuestKindView,
    type QuestNodeKind,
    type QuestTreeRow,
} from "happy-desktop-state";
import { questFieldOfPeople } from "./questFieldValues";
import { questFieldsIn } from "./QuestFields";

/*
 * Where everything in a tree of quests stands: the lanes of a row, which hold
 * still from row to row, and the slots a dragged row may be let go in. Pure
 * arithmetic over the rows and the list's width.
 */

/** Every row is this tall. */
export const QUEST_ROW_HEIGHT = 36;
export const QUEST_ROW_GAP = 2;
export const QUEST_ROW_PITCH = QUEST_ROW_HEIGHT + QUEST_ROW_GAP;
/** How far each level stands in from the one it belongs to. */
export const QUEST_ROW_INDENT = 20;
/** The names over the lanes, which stay at the top as the rows scroll under them. */
export const QUEST_HEAD_HEIGHT = 24;

/** Lanes hold these widths whatever is in them, so a value arriving moves nothing. */
const LANE_GAP = 8;
const LANE_PROGRESS = 104;
const LANE_PROGRESS_SHORT = 40;
const LANE_MARK = 36;
const LANE_MORE = 28;
/** The button in it, which the row's own inset follows. */
const LANE_ACT = 24;
/** The fold, the mark, and the row's own insets and gaps. */
const ROW_CHROME = 8 + 20 + 4 + 20 + 8;
const STATUS_GLYPH = 28;

/** The least room a title keeps before a lane gives way to it. */
const titleLeast = (width: number): number => (width >= 720 ? 160 : width >= 480 ? 140 : 96);

function laneWidth(field: QuestFieldView): number {
    if (field.predicate === QUEST_PREDICATE_STATUS) return 108;
    // One face, or as many as stand over each other.
    if (questFieldOfPeople(field)) return field.many ? 56 : 44;
    if (field.options) return 76;
    switch (field.component) {
        case "badge":
            return 76;
        case "date":
            return 84;
        case "number":
            return 56;
        case "progress":
            return 88;
        default:
            return field.valueType === "boolean" ? 48 : 112;
    }
}

/** What one lane holds in a row of each kind; a kind whose view has nothing for it leaves it empty. */
export type QuestLaneFields = Readonly<Partial<Record<QuestNodeKind, QuestFieldView>>>;

export interface QuestRowLane {
    readonly key: string;
    readonly fields: QuestLaneFields;
    readonly width: number;
    /** The status without its words, where there is no room for them. */
    readonly glyphOnly: boolean;
}

export interface QuestRowLanes {
    readonly fields: readonly QuestRowLane[];
    /** `short` is the count without its bar. */
    readonly progress: "full" | "short" | "none";
    readonly marks: boolean;
}

/** The view of every kind a tree may list. */
export type QuestTreeViews = QuestTreeNodeRow["views"];

/** What the rows of one tree share: how deep they go, and whether some have progress. */
export interface QuestTreeShape {
    readonly depth: number;
    readonly progress: boolean;
}

/** A tree of quests goes two levels down, a quest's own missions one, and a mission's tasks none. */
export function questTreeShape(rows: readonly QuestTreeRow[]): QuestTreeShape {
    const first = rows[0];
    const kind = first?.type === "node" ? first.node.kind : first?.kind;
    return kind === "quest"
        ? { depth: 2, progress: true }
        : { depth: kind === "mission" ? 1 : 0, progress: kind === "mission" };
}

const KINDS: readonly QuestNodeKind[] = ["quest", "mission", "task"];

/** What a row of one kind shows, in its view's order. It always says its status, also in a view that lists it nowhere. */
function rowFields(view: QuestKindView): readonly QuestFieldView[] {
    const fields = questFieldsIn(view, "row");
    const status = view.fields.find((field) => field.predicate === QUEST_PREDICATE_STATUS);
    return status && !fields.includes(status) ? [status, ...fields] : fields;
}

/**
 * The fields of several kinds in one line of lanes: a field two kinds share
 * stands in one lane wherever their orders allow it, and each kind still reads
 * in its own order (the shortest line that holds every kind's own).
 */
function lanesMerge(views: QuestTreeViews, kinds: readonly QuestNodeKind[]): QuestLaneFields[] {
    let lanes: { readonly predicate: string; readonly fields: QuestLaneFields }[] = [];
    for (const kind of kinds) {
        const own = rowFields(views[kind]);
        // How many lanes the rest of both can share, from each pair of places on.
        const shared = Array.from({ length: lanes.length + 1 }, () =>
            new Array<number>(own.length + 1).fill(0),
        );
        for (let at = lanes.length - 1; at >= 0; at -= 1)
            for (let to = own.length - 1; to >= 0; to -= 1)
                shared[at]![to] =
                    lanes[at]!.predicate === own[to]!.predicate
                        ? shared[at + 1]![to + 1]! + 1
                        : Math.max(shared[at + 1]![to]!, shared[at]![to + 1]!);
        const merged: typeof lanes = [];
        let at = 0;
        let to = 0;
        while (at < lanes.length || to < own.length) {
            const lane = lanes[at];
            const field = own[to];
            if (lane && field && lane.predicate === field.predicate) {
                merged.push({ ...lane, fields: { ...lane.fields, [kind]: field } });
                at += 1;
                to += 1;
            } else if (lane && (!field || shared[at + 1]![to]! >= shared[at]![to + 1]!)) {
                merged.push(lane);
                at += 1;
            } else if (field) {
                merged.push({ predicate: field.predicate, fields: { [kind]: field } });
                to += 1;
            }
        }
        lanes = merged;
    }
    return lanes.map((lane) => lane.fields);
}

/** The last lanes worked out for a view, which every row of a quest asks for in turn. */
const lanesHeld = new WeakMap<
    QuestTreeViews,
    { readonly depth: number; readonly width: number; readonly lanes: QuestRowLanes }
>();

/**
 * The lanes of a tree at this width. Every kind in it shares them, and they are
 * those of the deepest row, so what is in one lane stands under what is in the
 * row above. The status stays to the end; where all do not fit the bar of the
 * progress goes first, leaving its count, and then the fields give way last one
 * first, each still on the node's own page.
 */
export function questRowLanes(
    views: QuestTreeViews,
    shape: QuestTreeShape,
    width: number,
): QuestRowLanes {
    const held = lanesHeld.get(views);
    if (held && held.depth === shape.depth && held.width === width) return held.lanes;
    const isStatus = (fields: QuestLaneFields): boolean =>
        KINDS.some((kind) => fields[kind]?.predicate === QUEST_PREDICATE_STATUS);
    let lanes: QuestRowLane[] = lanesMerge(views, KINDS.slice(2 - shape.depth)).map(
        (fields, index) => ({
            key: `${String(index)}:${KINDS.map((kind) => fields[kind]?.predicate ?? "").join(":")}`,
            fields,
            width: Math.max(...KINDS.map((kind) => (fields[kind] ? laneWidth(fields[kind]) : 0))),
            glyphOnly: false,
        }),
    );
    let progress: QuestRowLanes["progress"] = shape.progress ? "full" : "none";
    let marks = true;
    const room =
        width -
        ROW_CHROME -
        // The deepest stands in the most; one with a level under it has a second act, that adds to it.
        (shape.progress
            ? Math.max(
                  shape.depth * QUEST_ROW_INDENT,
                  (shape.depth - 1) * QUEST_ROW_INDENT + LANE_MORE + LANE_GAP,
              )
            : 0) -
        titleLeast(width) -
        (LANE_MORE + LANE_GAP);
    const used = (): number =>
        lanes.reduce((sum, lane) => sum + lane.width + LANE_GAP, 0) +
        (progress === "none"
            ? 0
            : (progress === "full" ? LANE_PROGRESS : LANE_PROGRESS_SHORT) + LANE_GAP) +
        (marks ? 2 * (LANE_MARK + LANE_GAP) : 0);
    while (used() > room) {
        const last = lanes.filter((lane) => !isStatus(lane.fields)).at(-1);
        if (progress === "full") progress = "short";
        else if (last) lanes = lanes.filter((lane) => lane !== last);
        else if (lanes[0] && !lanes[0].glyphOnly)
            lanes = lanes.map((lane) => ({ ...lane, width: STATUS_GLYPH, glyphOnly: true }));
        else if (marks) marks = false;
        else break;
    }
    const answer: QuestRowLanes = { fields: lanes, progress, marks };
    lanesHeld.set(views, { depth: shape.depth, width, lanes: answer });
    return answer;
}

/** The names over the lanes, and the room to their right. */
export interface QuestTreeHead {
    /** The name is empty where the rows in sight have different fields in the lane. */
    readonly lanes: readonly {
        readonly key: string;
        readonly name: string;
        readonly width: number;
    }[];
    readonly after: number;
}

/** One name for all kinds, or each of theirs where a view calls them differently. */
const laneName = (lane: QuestRowLane): string =>
    [...new Set(KINDS.flatMap((kind) => lane.fields[kind]?.label ?? []))].join(" / ");

/** How far the lane at `index` ends from the end of the row. */
const laneAfter = (lanes: QuestRowLanes, index: number): number =>
    lanes.fields.slice(index + 1).reduce((sum, lane) => sum + lane.width + LANE_GAP, 0) +
    (lanes.progress === "none"
        ? 0
        : (lanes.progress === "full" ? LANE_PROGRESS : LANE_PROGRESS_SHORT) + LANE_GAP) +
    (lanes.marks ? 2 * (LANE_MARK + LANE_GAP) : 0) +
    LANE_ACT;

/**
 * Whether the lanes have names over them, for the whole list: a status alone
 * needs none, and scrolling to a quest with another view changes no height.
 */
export function questTreeHeaded(
    rows: readonly QuestTreeRow[],
    shape: QuestTreeShape,
    width: number,
): boolean {
    const first = rows.find((row) => row.type === "node");
    return first !== undefined && questRowLanes(first.views, shape, width).fields.length > 1;
}

/**
 * What stands over the rows in sight. Quests with a view of their own may have
 * other lanes, so a name is only written where all of them agree.
 */
export function questTreeHead(
    rows: readonly QuestTreeRow[],
    shape: QuestTreeShape,
    width: number,
): QuestTreeHead {
    const sets = new Set<QuestRowLanes>();
    for (const row of rows)
        if (row.type === "node") sets.add(questRowLanes(row.views, shape, width));
    const [first, ...others] = sets;
    if (first === undefined) return { lanes: [], after: 0 };
    return {
        lanes: first.fields.map((lane, index) => {
            const name = laneName(lane);
            const after = laneAfter(first, index);
            const agreed = others.every((other) =>
                other.fields.some(
                    (one, at) => laneName(one) === name && laneAfter(other, at) === after,
                ),
            );
            return { key: lane.key, name: agreed ? name : "", width: lane.width };
        }),
        after: laneAfter(first, first.fields.length - 1),
    };
}

export { LANE_PROGRESS, LANE_PROGRESS_SHORT, LANE_MARK };

/** A row as a tree lists it, without the ones still being written. */
export type QuestTreeNodeRow = Extract<QuestTreeRow, { readonly type: "node" }>;

/** One place a dragged row may be let go in. */
export interface QuestDropSlot {
    /** Where it stands among the rows, those dragged with it left out. */
    readonly index: number;
    /** The mission a task lands in; absent where missions and quests are moved. */
    readonly missionId?: string;
    /** The sibling it stands after; null stands first. */
    readonly after: string | null;
    /** A folded mission it lands in, which opens as it does. */
    readonly opens?: string;
}

export interface QuestDrag {
    readonly row: QuestTreeNodeRow;
    /** Every row but the ones under the dragged one, which it carries unseen. */
    readonly rows: readonly QuestTreeRow[];
    /** In order of `index`. */
    readonly slots: readonly QuestDropSlot[];
}

/** What dragging a row may do: which rows stay, and every slot it can take. */
export function questDragOf(rows: readonly QuestTreeRow[], key: string): QuestDrag | undefined {
    const at = rows.findIndex((row) => row.key === key);
    const row = rows[at];
    if (row?.type !== "node" || row.pending) return undefined;
    let end = at + 1;
    while (end < rows.length && rows[end]!.depth > row.depth) end += 1;
    const rest = [...rows.slice(0, at), ...rows.slice(end)];
    const kept = [...rows.slice(0, at + 1), ...rows.slice(end)];
    const { node } = row;
    const slots: QuestDropSlot[] = [];
    if (node.kind !== "task") {
        // Among its siblings: before each of them, and after the last with all it holds.
        let after: string | null = null;
        let last = -1;
        rest.forEach((other, index) => {
            if (other.type !== "node") return;
            if (node.kind === "mission" && other.node.questId !== node.questId) return;
            if (other.node.kind === node.kind) {
                slots.push({ index, after });
                after = other.node.id;
            }
            last = index;
        });
        slots.push({ index: node.kind === "mission" && last < 0 ? at : last + 1, after });
        return { row, rows: kept, slots };
    }
    const own = rest.some((other) => other.type === "node" && other.node.id === node.missionId);
    if (!own) {
        // The tasks of one mission alone, as its own page lists them.
        let after: string | null = null;
        rest.forEach((other, index) => {
            if (other.type !== "node") return;
            slots.push({ index, after });
            after = other.node.id;
        });
        slots.push({ index: rest.length, after });
        return { row, rows: kept, slots };
    }
    rest.forEach((other, index) => {
        if (
            other.type !== "node" ||
            other.node.kind !== "mission" ||
            other.node.questId !== node.questId ||
            other.pending
        )
            return;
        const missionId = other.node.id;
        // The dragged row was the only one in it: it stands open with nothing left.
        const folded = other.expandable && !other.open;
        slots.push({
            index: index + 1,
            missionId,
            after: null,
            ...(folded ? { opens: missionId } : {}),
        });
        for (let below = index + 1; below < rest.length; below += 1) {
            const task = rest[below]!;
            if (task.depth <= other.depth) break;
            if (task.type === "node")
                slots.push({ index: below + 1, missionId, after: task.node.id });
        }
    });
    return { row, rows: kept, slots };
}

/** The slot whose place is nearest to where the dragged row's middle is. */
export function questDropNearest(
    slots: readonly QuestDropSlot[],
    index: number,
): QuestDropSlot | undefined {
    let low = 0;
    let high = slots.length - 1;
    while (low < high) {
        const middle = (low + high) >> 1;
        if (slots[middle]!.index < index) low = middle + 1;
        else high = middle;
    }
    const after = slots[low];
    const before = slots[low - 1];
    return before && after && index - before.index <= after.index - index ? before : after;
}

/** The rows as they stand while one is dragged over a slot. */
export function questDragRows(drag: QuestDrag, slot: QuestDropSlot): readonly QuestTreeRow[] {
    const rest = drag.rows.filter((row) => row !== drag.row);
    return [...rest.slice(0, slot.index), drag.row, ...rest.slice(slot.index)];
}
