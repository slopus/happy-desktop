import {
    QUEST_PREDICATE_STATUS,
    type QuestFieldView,
    type QuestKindView,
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

/** Lanes hold these widths whatever is in them, so a value arriving moves nothing. */
const LANE_GAP = 8;
const LANE_PROGRESS = 104;
const LANE_PROGRESS_SHORT = 40;
const LANE_MARK = 36;
const LANE_MORE = 28;
/** The fold, the mark, and the row's own insets and gaps. */
const ROW_CHROME = 8 + 20 + 4 + 20 + 8 + 8;
const STATUS_GLYPH = 28;

/** The least room a title keeps before a lane gives way to it. */
const titleLeast = (width: number): number => (width >= 720 ? 180 : width >= 480 ? 140 : 96);

function laneWidth(field: QuestFieldView): number {
    if (field.predicate === QUEST_PREDICATE_STATUS) return 116;
    if (questFieldOfPeople(field)) return 52;
    if (field.options) return 80;
    switch (field.component) {
        case "badge":
            return 80;
        case "date":
            return 92;
        case "number":
            return 56;
        case "progress":
            return 88;
        default:
            return field.valueType === "boolean" ? 48 : 112;
    }
}

export interface QuestRowLane {
    readonly field: QuestFieldView;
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

/**
 * The lanes a row of this kind has at this width. They are those of the
 * deepest row, so what is in one lane stands under what is in the row above. Its status stays
 * to the end; the other fields give way last one first, each still on the
 * node's own page.
 */
export function questRowLanes(
    view: QuestKindView,
    shape: QuestTreeShape,
    width: number,
): QuestRowLanes {
    const fields = questFieldsIn(view, "row");
    const status = view.fields.find((field) => field.predicate === QUEST_PREDICATE_STATUS);
    // A row always says its status, also in a view that lists it nowhere.
    const wanted =
        status && !fields.some((field) => field === status) ? [status, ...fields] : fields;
    let lanes: QuestRowLane[] = wanted.map((field) => ({
        field,
        width: laneWidth(field),
        glyphOnly: false,
    }));
    let progress: QuestRowLanes["progress"] = shape.progress ? "full" : "none";
    let marks = true;
    const room =
        width -
        ROW_CHROME -
        shape.depth * QUEST_ROW_INDENT -
        titleLeast(width) -
        // One with a level under it has a second act, that adds to it.
        (LANE_MORE + LANE_GAP) * (shape.progress ? 2 : 1);
    const used = (): number =>
        lanes.reduce((sum, lane) => sum + lane.width + LANE_GAP, 0) +
        (progress === "none"
            ? 0
            : (progress === "full" ? LANE_PROGRESS : LANE_PROGRESS_SHORT) + LANE_GAP) +
        (marks ? 2 * (LANE_MARK + LANE_GAP) : 0);
    while (used() > room) {
        const last = lanes.filter((lane) => lane.field !== status).at(-1);
        if (last) lanes = lanes.filter((lane) => lane !== last);
        else if (progress === "full") progress = "short";
        else if (lanes[0] && !lanes[0].glyphOnly)
            lanes = lanes.map((lane) => ({ ...lane, width: STATUS_GLYPH, glyphOnly: true }));
        else if (marks) marks = false;
        else break;
    }
    return { fields: lanes, progress, marks };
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
