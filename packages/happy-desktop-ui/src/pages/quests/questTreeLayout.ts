import {
    QUEST_PREDICATE_ASSIGNEE,
    QUEST_PREDICATE_BLOCKED_ON,
    QUEST_PREDICATE_OWNER,
    QUEST_PREDICATE_STATUS,
    type QuestFieldView,
    type QuestKindView,
    type QuestNodeKind,
    type QuestTreeQuest,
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
/** The bar alone, whose parts still say how much is done, under way and blocked. */
const LANE_PROGRESS_SHORT = 48;
const LANE_MARK = 36;
const LANE_MORE = 28;
/** The button in it, which the row's own inset follows. */
const LANE_ACT = 24;
/** The fold, the mark, and the row's own insets and gaps. */
const ROW_CHROME = 8 + 20 + 4 + 20 + 8;
const STATUS_GLYPH = 28;

/** The least room a title keeps before a lane gets narrower, or goes, for it. */
const titleLeast = (width: number): number => (width >= 720 ? 240 : width >= 480 ? 140 : 96);
/** The least it keeps before a lane that holds something goes. */
const titleTight = (width: number): number => (width >= 720 ? 180 : titleLeast(width));
/** The room a title has before a lane with nothing in it is drawn, to be filled in place. */
const TITLE_AMPLE = 360;

function laneWidth(field: QuestFieldView): number {
    if (field.predicate === QUEST_PREDICATE_STATUS) return 108;
    // One face, or as many as stand over each other.
    if (questFieldOfPeople(field)) return field.many ? 68 : 44;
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
    /** `short` is the bar without its count. */
    readonly progress: "full" | "short" | "none";
    readonly marks: boolean;
    /** Fields that hold something and have no lane here, for the head to name. */
    readonly left: readonly QuestLaneFields[];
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

/**
 * The fields of several kinds in one line of lanes: a field two kinds share
 * stands in one lane wherever their orders allow it, and each kind still reads
 * in its own order (the shortest line that holds every kind's own).
 */
function lanesMerge(views: QuestTreeViews, kinds: readonly QuestNodeKind[]): QuestLaneFields[] {
    let lanes: { readonly predicate: string; readonly fields: QuestLaneFields }[] = [];
    for (const kind of kinds) {
        const own = questFieldsIn(views[kind], "row");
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

/** Which fields hold something, as `kind:predicate`. */
export type QuestFieldsHeld = ReadonlySet<string>;

const heldName = (kind: QuestNodeKind, predicate: string): string => `${kind}:${predicate}`;

/** What is held in each quest, for as long as the quest is the same. */
const questHeld = new WeakMap<QuestTreeQuest, QuestFieldsHeld>();

function fieldsHeldOf(quest: QuestTreeQuest): QuestFieldsHeld {
    const known = questHeld.get(quest);
    if (known) return known;
    const held = new Set<string>();
    for (const node of quest.nodes.values()) {
        const { fields, kind } = node;
        for (const predicate in fields) {
            const value = fields[predicate];
            if (value !== null && value !== undefined && !(Array.isArray(value) && !value.length))
                held.add(heldName(kind, predicate));
        }
        if (node.assignees.length > 0) held.add(heldName(kind, QUEST_PREDICATE_ASSIGNEE));
        if (node.blockedOn.length > 0) held.add(heldName(kind, QUEST_PREDICATE_BLOCKED_ON));
        if (node.ownerUserId !== null) held.add(heldName(kind, QUEST_PREDICATE_OWNER));
    }
    questHeld.set(quest, held);
    return held;
}

/**
 * The fields something in these quests has a value for, with those of `before`:
 * one that lost its last value keeps its lane while the tree is open. All that
 * is in the quests counts, not what a filter lists, so a filter moves no lane.
 */
export function questFieldsHeld(
    quests: ReadonlyMap<string, QuestTreeQuest>,
    before: QuestFieldsHeld,
): QuestFieldsHeld {
    const held = new Set(before);
    for (const quest of quests.values()) for (const name of fieldsHeldOf(quest)) held.add(name);
    return held.size === before.size ? before : held;
}

/** The last lanes worked out for a view, which every row of a quest asks for in turn. */
const lanesHeld = new WeakMap<
    QuestTreeViews,
    {
        readonly depth: number;
        readonly width: number;
        readonly held: QuestFieldsHeld;
        readonly lanes: QuestRowLanes;
    }
>();

const laneIs = (fields: QuestLaneFields, predicate: string): boolean =>
    KINDS.some((kind) => fields[kind]?.predicate === predicate);

/**
 * The lanes of a tree at this width. Every kind in it shares them, and they are
 * those of the deepest row, so what is in one lane stands under what is in the
 * row above.
 *
 * Where all do not fit, those with nothing in them go first. Then the progress
 * leaves out its count and the title gives a little, before a field that holds
 * something goes. Those go last one first, as the view puts what matters most
 * before what matters less; the head names them, and each is still on the
 * node's own page. How a node stands stays to the end: its status, the parts of
 * its progress, and whom it waits for.
 */
export function questRowLanes(
    views: QuestTreeViews,
    shape: QuestTreeShape,
    width: number,
    held: QuestFieldsHeld,
): QuestRowLanes {
    const last = lanesHeld.get(views);
    if (last && last.depth === shape.depth && last.width === width && last.held === held)
        return last.lanes;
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
        (LANE_MORE + LANE_GAP);
    const used = (): number =>
        lanes.reduce((sum, lane) => sum + lane.width + LANE_GAP, 0) +
        (progress === "none"
            ? 0
            : (progress === "full" ? LANE_PROGRESS : LANE_PROGRESS_SHORT) + LANE_GAP) +
        (marks ? 2 * (LANE_MARK + LANE_GAP) : 0);
    const isStatus = (lane: QuestRowLane): boolean => laneIs(lane.fields, QUEST_PREDICATE_STATUS);
    const mayGo = lanes.filter(
        (lane) => !isStatus(lane) && !laneIs(lane.fields, QUEST_PREDICATE_BLOCKED_ON),
    );
    const isHeld = ({ fields }: QuestRowLane): boolean =>
        KINDS.some((kind) => fields[kind] && held.has(heldName(kind, fields[kind].predicate)));
    const go = (lane: QuestRowLane): void => {
        lanes = lanes.filter((other) => other.key !== lane.key);
    };
    for (const lane of mayGo.filter((one) => !isHeld(one)).reverse())
        if (used() > room - TITLE_AMPLE) go(lane);
    if (progress === "full" && used() > room - titleLeast(width)) progress = "short";
    const wanted = lanes;
    for (const lane of mayGo.reverse()) if (used() > room - titleTight(width)) go(lane);
    if (used() > room - titleTight(width))
        lanes = lanes.map((lane) =>
            isStatus(lane) ? { ...lane, width: STATUS_GLYPH, glyphOnly: true } : lane,
        );
    if (used() > room - titleTight(width)) marks = false;
    if (used() > room - titleTight(width)) lanes = lanes.filter(isStatus);
    const shown = new Set(lanes.map((lane) => lane.key));
    const left = wanted
        .filter((lane) => !shown.has(lane.key) && isHeld(lane))
        .map((lane) => lane.fields);
    const answer: QuestRowLanes = { fields: lanes, progress, marks, left };
    lanesHeld.set(views, { depth: shape.depth, width, held, lanes: answer });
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
    /** Over the progress, where all of them agree and its lane has room for a name; else none. */
    readonly progress: number;
    readonly after: number;
    /** The names of the fields that hold something in these rows and had no room. */
    readonly left: readonly string[];
}

/** One name for all kinds, or each of theirs where a view calls them differently. */
const fieldsName = (fields: QuestLaneFields): string =>
    [...new Set(KINDS.flatMap((kind) => fields[kind]?.label ?? []))].join(" / ");
const laneName = (lane: QuestRowLane): string => fieldsName(lane.fields);

const progressWidth = (lanes: QuestRowLanes): number =>
    lanes.progress === "none" ? 0 : lanes.progress === "full" ? LANE_PROGRESS : LANE_PROGRESS_SHORT;

/** How far the lane at `index` ends from the end of the row. */
const laneAfter = (lanes: QuestRowLanes, index: number): number =>
    lanes.fields.slice(index + 1).reduce((sum, lane) => sum + lane.width + LANE_GAP, 0) +
    (lanes.progress === "none" ? 0 : progressWidth(lanes) + LANE_GAP) +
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
    held: QuestFieldsHeld,
): boolean {
    const first = rows.find((row) => row.type === "node");
    if (first === undefined) return false;
    const { fields, left } = questRowLanes(first.views, shape, width, held);
    return fields.length > 1 || left.length > 0;
}

/**
 * What stands over the rows in sight. Quests with a view of their own may have
 * other lanes, so a name is only written where all of them agree.
 */
export function questTreeHead(
    rows: readonly QuestTreeRow[],
    shape: QuestTreeShape,
    width: number,
    held: QuestFieldsHeld,
): QuestTreeHead {
    const sets = new Set<QuestRowLanes>();
    for (const row of rows)
        if (row.type === "node") sets.add(questRowLanes(row.views, shape, width, held));
    const [first, ...others] = sets;
    if (first === undefined) return { lanes: [], progress: 0, after: 0, left: [] };
    return {
        lanes: first.fields.map((lane, index) => {
            const name = laneName(lane);
            const after = laneAfter(first, index);
            const agreed = others.every((other) =>
                other.fields.some(
                    (one, at) => laneName(one) === name && laneAfter(other, at) === after,
                ),
            );
            // A mark alone is narrower than any name for it, and says its own.
            return {
                key: lane.key,
                name: agreed && !lane.glyphOnly ? name : "",
                width: lane.width,
            };
        }),
        progress: [...sets].every((one) => one.progress === "full" && one.marks === first.marks)
            ? LANE_PROGRESS
            : 0,
        after: laneAfter(first, first.fields.length - 1),
        left: [...new Set([...sets].flatMap((one) => one.left.map(fieldsName)))],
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
