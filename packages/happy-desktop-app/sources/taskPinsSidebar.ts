import type {
    HappyAgentFolderEditorMark,
    HappyAgentTask,
    HappyAgentTaskId,
    HappyAgentTaskPinGlyph,
    HappyAgentTaskPinGroup,
    HappyAgentTaskPinGroupEditor,
    HappyAgentTaskPinGroupId,
    HappyAgentTaskPins,
    HappyAgentTaskPinTarget,
} from "happy-desktop-state";
import {
    vectorGlyphOf,
    type MenuItem,
    type SidebarItem,
    type SidebarReorder,
    type TaskPinGroupDialogMark,
    type VectorGlyph,
} from "happy-desktop-ui";

/*
 * The reader's pin groups as the sidebar draws them: one list above Recent in
 * which each group is a heading row, carrying its tasks, so the sidebar's own
 * arranging moves groups, and tasks within and between them.
 */

/** A group heading's row id; a colon cannot appear in a Cloud task ID. */
const GROUP_ROW_PREFIX = "pin-group:";

export function taskPinGroupRowId(groupId: HappyAgentTaskPinGroupId): string {
    return `${GROUP_ROW_PREFIX}${groupId}`;
}

/** The group a row id names, when it is a group heading's. */
export function taskPinGroupRowParse(rowId: string): HappyAgentTaskPinGroupId | undefined {
    return rowId.startsWith(GROUP_ROW_PREFIX)
        ? (rowId.slice(GROUP_ROW_PREFIX.length) as HappyAgentTaskPinGroupId)
        : undefined;
}

/** Every glyph name another client wrote that this one cannot draw stands as a folder. */
const GLYPH_FALLBACK: VectorGlyph = { set: "ionicons", name: "folder-outline" };

export function taskPinGlyphDrawn(glyph: HappyAgentTaskPinGlyph): VectorGlyph {
    return vectorGlyphOf(glyph.family, glyph.name) ?? GLYPH_FALLBACK;
}

export function taskPinGlyphOf(glyph: VectorGlyph): HappyAgentTaskPinGlyph {
    return { family: glyph.set, name: glyph.name };
}

/** A group's heading: its picture or glyph, a folder when it has neither, and its fold. */
export function taskPinGroupSidebarItem(group: HappyAgentTaskPinGroup): SidebarItem {
    return {
        collapsed: group.collapsed,
        id: taskPinGroupRowId(group.id),
        kind: "section",
        label: group.name,
        ...(group.icon?.kind === "image"
            ? { imageUrl: group.icon.url }
            : {
                  glyph: group.icon === null ? GLYPH_FALLBACK : taskPinGlyphDrawn(group.icon.glyph),
              }),
    };
}

/** The dialog's mark, with the glyph resolved for drawing. */
export function taskPinGroupDialogMark(
    mark: HappyAgentTaskPinGroupEditor["mark"] | HappyAgentFolderEditorMark,
): TaskPinGroupDialogMark {
    if (mark.kind === "glyph") return { kind: "glyph", glyph: taskPinGlyphDrawn(mark.glyph) };
    if (mark.kind === "emoji") return { kind: "emoji", value: mark.value };
    if (mark.kind === "image") return { kind: "image", url: mark.url };
    return { kind: "none" };
}

/** Menu row ids a task's and a group's menus dispatch. */
const MENU_PIN_PREFIX = "pin-to:";
export const TASK_PIN_MENU_NEW_GROUP = "pin-new-group";
export const TASK_PIN_MENU_UNPIN = "unpin";
export const TASK_PIN_GROUP_MENU_EDIT = "pin-group-edit";
export const TASK_PIN_GROUP_MENU_ICON_REMOVE = "pin-group-icon-remove";
export const TASK_PIN_GROUP_MENU_DELETE = "pin-group-delete";

/**
 * What a task's menu offers about pinning: the groups it can go to, and a new
 * one; a pinned task also comes out of its group.
 */
export function taskPinMenuItems(
    pins: HappyAgentTaskPins,
    taskId: HappyAgentTaskId,
): readonly MenuItem[] {
    const current = pins.groups.find((group) => group.taskIds.includes(taskId));
    const others = pins.groups.filter((group) => group !== current);
    return [
        { kind: "separator" },
        ...(current
            ? ([{ kind: "item", id: TASK_PIN_MENU_UNPIN, label: "Unpin", icon: "pin" }] as const)
            : []),
        { kind: "label", label: current ? "Move to group" : "Pin to group" },
        ...others.map(
            (group): MenuItem => ({
                kind: "item",
                id: `${MENU_PIN_PREFIX}${group.id}`,
                label: group.name,
                icon: "folder",
            }),
        ),
        { kind: "item", id: TASK_PIN_MENU_NEW_GROUP, label: "New group…", icon: "plus" },
    ];
}

/** The group a task's menu row pins to, when the row is one. */
export function taskPinMenuGroup(actionId: string): HappyAgentTaskPinGroupId | undefined {
    return actionId.startsWith(MENU_PIN_PREFIX)
        ? (actionId.slice(MENU_PIN_PREFIX.length) as HappyAgentTaskPinGroupId)
        : undefined;
}

/**
 * A group heading's menu: rename it in place (the sidebar's own rename row,
 * `renameId`), change or take away its mark, or delete it.
 */
export function taskPinGroupMenuItems(group: HappyAgentTaskPinGroup, renameId: string): MenuItem[] {
    return [
        { kind: "item", id: renameId, label: "Rename group", icon: "edit" },
        { kind: "item", id: TASK_PIN_GROUP_MENU_EDIT, label: "Change icon…", icon: "image" },
        ...(group.icon === null
            ? []
            : ([
                  {
                      kind: "item",
                      id: TASK_PIN_GROUP_MENU_ICON_REMOVE,
                      label: group.icon.kind === "image" ? "Remove picture" : "Remove icon",
                      icon: "close",
                  },
              ] as const)),
        { kind: "separator" },
        {
            kind: "item",
            id: TASK_PIN_GROUP_MENU_DELETE,
            label: "Delete group",
            icon: "trash",
            danger: true,
        },
    ];
}

/** What one move in the pinned list asks for, in the pins' own terms. */
export type TaskPinMove =
    | {
          readonly kind: "group";
          readonly groupId: HappyAgentTaskPinGroupId;
          readonly afterGroupId: HappyAgentTaskPinGroupId | null;
      }
    | {
          readonly kind: "task";
          readonly taskId: HappyAgentTaskId;
          readonly target: Extract<HappyAgentTaskPinTarget, { kind: "group" }>;
      };

/**
 * The move the sidebar reported in the pinned list, against the pins it was
 * drawn from. A group lands after the group whose heading it follows; a task
 * lands first in the group whose heading it follows, or after the task it
 * follows, in that task's group. The sidebar lands no row above the first
 * heading, so a task always has a group.
 */
export function taskPinMoveResolve(
    pins: HappyAgentTaskPins,
    tasks: readonly HappyAgentTask[],
    move: Pick<SidebarReorder, "id" | "afterId">,
): TaskPinMove | undefined {
    const taskOf = (rowId: string) => tasks.find((task) => task.workspaceId === rowId);
    const groupOfTask = (taskId: HappyAgentTaskId) =>
        pins.groups.find((group) => group.taskIds.includes(taskId));
    const movedGroup = taskPinGroupRowParse(move.id);
    if (movedGroup !== undefined) {
        if (move.afterId === null)
            return { kind: "group", groupId: movedGroup, afterGroupId: null };
        const afterGroup = taskPinGroupRowParse(move.afterId);
        const afterTask = taskOf(move.afterId);
        const after = afterGroup ?? (afterTask && groupOfTask(afterTask.id)?.id);
        return after === undefined
            ? undefined
            : { kind: "group", groupId: movedGroup, afterGroupId: after };
    }
    const moved = taskOf(move.id);
    if (moved === undefined || move.afterId === null) return undefined;
    const afterGroup = taskPinGroupRowParse(move.afterId);
    if (afterGroup !== undefined)
        return {
            kind: "task",
            taskId: moved.id,
            target: { kind: "group", groupId: afterGroup, afterTaskId: null },
        };
    const afterTask = taskOf(move.afterId);
    const group = afterTask === undefined ? undefined : groupOfTask(afterTask.id);
    if (afterTask === undefined || group === undefined) return undefined;
    return {
        kind: "task",
        taskId: moved.id,
        target: { kind: "group", groupId: group.id, afterTaskId: afterTask.id },
    };
}
