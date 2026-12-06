import type { HappyAgentTask, HappyAgentTaskId } from "./happyAgentTypes.js";

declare const happyAgentTaskPinGroupIdBrand: unique symbol;

/**
 * Branded identifier of one of the reader's pin groups. The client names a new
 * group itself (2-96 lowercase letters and digits, starting with a letter), so
 * a retried creation finds the group its first attempt made.
 */
export type HappyAgentTaskPinGroupId = string & {
    readonly [happyAgentTaskPinGroupIdBrand]: true;
};

/** The longest group name the server takes, after trimming. */
export const HAPPY_AGENT_TASK_PIN_GROUP_NAME_MAX = 64;

/** The two glyph families every Happy client draws group marks from. */
export type HappyAgentTaskPinGlyphFamily = "ionicons" | "octicons";

/** A group's glyph: an upstream glyph name in one of the two families. */
export interface HappyAgentTaskPinGlyph {
    readonly family: HappyAgentTaskPinGlyphFamily;
    readonly name: string;
}

/**
 * A group's mark: a glyph the reader picked, or a picture they uploaded,
 * served from `url` and painted from `thumbhash` until it loads.
 */
export type HappyAgentTaskPinIcon =
    | { readonly kind: "glyph"; readonly glyph: HappyAgentTaskPinGlyph }
    | { readonly kind: "image"; readonly url: string; readonly thumbhash: string };

/** One of the reader's own pin groups, with its tasks in the reader's order. Never empty. */
export interface HappyAgentTaskPinGroup {
    readonly id: HappyAgentTaskPinGroupId;
    readonly name: string;
    readonly icon: HappyAgentTaskPinIcon | null;
    /** Folded shut; kept by the server, so it follows the reader to every device. */
    readonly collapsed: boolean;
    readonly taskIds: readonly HappyAgentTaskId[];
}

/**
 * Everything the reader has pinned on one server, in their order. Private to
 * them: nobody else reads or is told of it. `revision` only grows.
 */
export interface HappyAgentTaskPins {
    readonly revision: number;
    readonly groups: readonly HappyAgentTaskPinGroup[];
}

/** Where a task is pinned: into a group the reader has, or into one made for it. */
export type HappyAgentTaskPinTarget =
    | {
          readonly kind: "group";
          readonly groupId: HappyAgentTaskPinGroupId;
          /** The pinned task it lands after in that group; null puts it first. */
          readonly afterTaskId: HappyAgentTaskId | null;
      }
    | {
          readonly kind: "newGroup";
          readonly name: string;
          readonly glyph: HappyAgentTaskPinGlyph | null;
          /** A picture to give the new group once it is made. */
          readonly image?: Blob;
      };

/**
 * One change to the reader's pins, stated the way the server takes it: every
 * place is absolute, so applying a change twice leaves what applying it once
 * did. That is what lets a change still on its way be laid over any later
 * state the server reports, its own answer included, without moving anything.
 */
export type HappyAgentTaskPinChange =
    | {
          readonly kind: "taskPinned";
          readonly taskId: HappyAgentTaskId;
          readonly groupId: HappyAgentTaskPinGroupId;
          readonly afterTaskId: HappyAgentTaskId | null;
          /** Set when the group is made by this change, after `afterGroupId`. */
          readonly newGroup?: {
              readonly name: string;
              readonly glyph: HappyAgentTaskPinGlyph | null;
              readonly afterGroupId: HappyAgentTaskPinGroupId | null;
          };
      }
    | { readonly kind: "taskUnpinned"; readonly taskId: HappyAgentTaskId }
    | {
          readonly kind: "groupUpdated";
          readonly groupId: HappyAgentTaskPinGroupId;
          readonly name?: string;
          /** A glyph, or null to clear the mark; left out keeps it. */
          readonly glyph?: HappyAgentTaskPinGlyph | null;
          readonly collapsed?: boolean;
      }
    | {
          readonly kind: "groupMoved";
          readonly groupId: HappyAgentTaskPinGroupId;
          readonly afterGroupId: HappyAgentTaskPinGroupId | null;
      }
    | { readonly kind: "groupDeleted"; readonly groupId: HappyAgentTaskPinGroupId };

const GLYPH_NAME = /^[A-Za-z0-9._-]{1,64}$/u;

/**
 * A glyph as every client writes it on the wire: a bare Ionicons name, or
 * `octicons:<name>`. `ionicons:<name>` is read too. Undefined for a name no
 * client could resolve; one that merely names no glyph is still a glyph, and
 * the app that draws it decides what stands in.
 */
export function happyAgentTaskPinGlyphRead(value: string): HappyAgentTaskPinGlyph | undefined {
    const colon = value.indexOf(":");
    const prefix = colon < 0 ? "" : value.slice(0, colon);
    const name = colon < 0 ? value : value.slice(colon + 1);
    if (!GLYPH_NAME.test(name)) return undefined;
    if (colon < 0 || prefix === "ionicons") return { family: "ionicons", name };
    if (prefix === "octicons") return { family: "octicons", name };
    return undefined;
}

/** The glyph as the wire names it: Ionicons bare, Octicons prefixed. */
export function happyAgentTaskPinGlyphWire(glyph: HappyAgentTaskPinGlyph): string {
    return glyph.family === "ionicons" ? glyph.name : `octicons:${glyph.name}`;
}

/** The pins with one more change laid over them; the very same object when it changes nothing. */
export function happyAgentTaskPinsApply(
    pins: HappyAgentTaskPins,
    change: HappyAgentTaskPinChange,
): HappyAgentTaskPins {
    switch (change.kind) {
        case "taskPinned": {
            let groups = pins.groups;
            if (!groups.some((group) => group.id === change.groupId)) {
                if (change.newGroup === undefined) return pins;
                const made: HappyAgentTaskPinGroup = {
                    id: change.groupId,
                    name: change.newGroup.name,
                    icon:
                        change.newGroup.glyph === null
                            ? null
                            : { kind: "glyph", glyph: change.newGroup.glyph },
                    collapsed: false,
                    taskIds: [],
                };
                groups = groupInsert(groups, made, change.newGroup.afterGroupId);
            }
            const target = groups.find((group) => group.id === change.groupId)!;
            const placed = target.taskIds.filter((id) => id !== change.taskId);
            if (change.afterTaskId !== null && !placed.includes(change.afterTaskId)) return pins;
            const at = change.afterTaskId === null ? 0 : placed.indexOf(change.afterTaskId) + 1;
            const taskIds = [...placed.slice(0, at), change.taskId, ...placed.slice(at)];
            if (groups === pins.groups && idsSame(taskIds, target.taskIds)) return pins;
            return {
                revision: pins.revision,
                groups: groups.flatMap((group) => {
                    if (group.id === change.groupId) return [{ ...group, taskIds }];
                    return taskRemoved(group, change.taskId);
                }),
            };
        }
        case "taskUnpinned": {
            if (!pins.groups.some((group) => group.taskIds.includes(change.taskId))) return pins;
            return {
                revision: pins.revision,
                groups: pins.groups.flatMap((group) => taskRemoved(group, change.taskId)),
            };
        }
        case "groupUpdated": {
            const group = pins.groups.find((entry) => entry.id === change.groupId);
            if (group === undefined) return pins;
            const next: HappyAgentTaskPinGroup = {
                ...group,
                ...(change.name === undefined ? {} : { name: change.name }),
                ...(change.glyph === undefined
                    ? {}
                    : {
                          icon:
                              change.glyph === null
                                  ? null
                                  : { kind: "glyph" as const, glyph: change.glyph },
                      }),
                ...(change.collapsed === undefined ? {} : { collapsed: change.collapsed }),
            };
            if (
                next.name === group.name &&
                next.collapsed === group.collapsed &&
                iconSame(next.icon, group.icon)
            )
                return pins;
            return {
                revision: pins.revision,
                groups: pins.groups.map((entry) => (entry === group ? next : entry)),
            };
        }
        case "groupMoved": {
            const group = pins.groups.find((entry) => entry.id === change.groupId);
            if (group === undefined || change.afterGroupId === change.groupId) return pins;
            const rest = pins.groups.filter((entry) => entry !== group);
            if (
                change.afterGroupId !== null &&
                !rest.some((entry) => entry.id === change.afterGroupId)
            )
                return pins;
            const groups = groupInsert(rest, group, change.afterGroupId);
            if (groups.every((entry, index) => entry === pins.groups[index])) return pins;
            return { revision: pins.revision, groups };
        }
        case "groupDeleted": {
            if (!pins.groups.some((group) => group.id === change.groupId)) return pins;
            return {
                revision: pins.revision,
                groups: pins.groups.filter((group) => group.id !== change.groupId),
            };
        }
    }
}

/** The group with a task taken out of it, or nothing once it held only that task. */
function taskRemoved(
    group: HappyAgentTaskPinGroup,
    taskId: HappyAgentTaskId,
): readonly HappyAgentTaskPinGroup[] {
    if (!group.taskIds.includes(taskId)) return [group];
    const taskIds = group.taskIds.filter((id) => id !== taskId);
    return taskIds.length === 0 ? [] : [{ ...group, taskIds }];
}

function groupInsert(
    groups: readonly HappyAgentTaskPinGroup[],
    group: HappyAgentTaskPinGroup,
    afterGroupId: HappyAgentTaskPinGroupId | null,
): readonly HappyAgentTaskPinGroup[] {
    const at =
        afterGroupId === null ? 0 : groups.findIndex((entry) => entry.id === afterGroupId) + 1;
    return [...groups.slice(0, at), group, ...groups.slice(at)];
}

function idsSame(left: readonly string[], right: readonly string[]): boolean {
    return left.length === right.length && left.every((id, index) => id === right[index]);
}

function iconSame(
    left: HappyAgentTaskPinIcon | null,
    right: HappyAgentTaskPinIcon | null,
): boolean {
    if (left === null || right === null) return left === right;
    if (left.kind === "glyph" && right.kind === "glyph")
        return left.glyph.family === right.glyph.family && left.glyph.name === right.glyph.name;
    if (left.kind === "image" && right.kind === "image")
        return left.url === right.url && left.thumbhash === right.thumbhash;
    return false;
}

/** The group a task is pinned in, if any. */
export function happyAgentTaskPinGroupOf(
    pins: HappyAgentTaskPins,
    taskId: HappyAgentTaskId,
): HappyAgentTaskPinGroup | undefined {
    return pins.groups.find((group) => group.taskIds.includes(taskId));
}

/**
 * The reader's joined tasks in Recent's order: latest first by the later of
 * the task's last activity and when the reader last unpinned it, then by ID.
 * Pinned ones are sorted with the rest; Recent is these without them.
 * `returnedNow` holds tasks this window has just unpinned that the server has
 * not answered for yet; they stand at the very top, in the order given.
 */
export function happyAgentTasksRecent(
    joined: readonly HappyAgentTask[],
    returnedNow: readonly HappyAgentTaskId[],
): readonly HappyAgentTask[] {
    const returned = new Map(returnedNow.map((id, index) => [id as string, index]));
    return [...joined].sort((left, right) => {
        const leftReturned = returned.get(left.id);
        const rightReturned = returned.get(right.id);
        if (leftReturned !== undefined || rightReturned !== undefined) {
            if (leftReturned === undefined) return 1;
            if (rightReturned === undefined) return -1;
            return leftReturned - rightReturned;
        }
        const leftAt = left.membership?.recentAt ?? 0;
        const rightAt = right.membership?.recentAt ?? 0;
        if (leftAt !== rightAt) return rightAt - leftAt;
        return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
    });
}

/** Every task pinned in any of the groups. */
export function happyAgentTaskPinsTaskIds(pins: HappyAgentTaskPins): ReadonlySet<HappyAgentTaskId> {
    const pinned = new Set<HappyAgentTaskId>();
    for (const group of pins.groups) for (const id of group.taskIds) pinned.add(id);
    return pinned;
}
