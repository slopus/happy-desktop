import type { TaskPinGroup, TaskPinIcon, TaskPins } from "./types.js";

/*
 * Happy Cloud's pin state (docs/pinned-tasks.md) is not in the protocol
 * package, so it is read whole here, at the boundary, and carried typed from
 * here on. Anything that is not the documented shape is no pin state at all.
 */

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function iconRead(value: unknown): TaskPinIcon | null | undefined {
    if (value === null) return null;
    const icon = recordOf(value);
    if (icon?.kind === "glyph" && typeof icon.name === "string")
        return { kind: "glyph", name: icon.name };
    if (
        icon?.kind === "image" &&
        typeof icon.digest === "string" &&
        typeof icon.mime === "string" &&
        typeof icon.thumbhash === "string"
    )
        return { kind: "image", digest: icon.digest, mime: icon.mime, thumbhash: icon.thumbhash };
    return undefined;
}

function groupRead(value: unknown): TaskPinGroup | undefined {
    const group = recordOf(value);
    if (
        group === undefined ||
        typeof group.id !== "string" ||
        typeof group.name !== "string" ||
        typeof group.collapsed !== "boolean" ||
        !Array.isArray(group.tasks)
    )
        return undefined;
    const icon = iconRead(group.icon ?? null);
    if (icon === undefined) return undefined;
    const taskIds: string[] = [];
    for (const entry of group.tasks) {
        const taskId = recordOf(entry)?.taskId;
        if (typeof taskId !== "string") return undefined;
        taskIds.push(taskId);
    }
    return { id: group.id, name: group.name, icon, collapsed: group.collapsed, taskIds };
}

/** The pin state a bootstrap, an answer or a `task_pins.updated` carries, or undefined. */
export function taskPinsRead(value: unknown): TaskPins | undefined {
    const pins = recordOf(value);
    if (
        pins === undefined ||
        typeof pins.revision !== "number" ||
        !Number.isSafeInteger(pins.revision) ||
        pins.revision < 0 ||
        !Array.isArray(pins.groups)
    )
        return undefined;
    const groups: TaskPinGroup[] = [];
    for (const entry of pins.groups) {
        const group = groupRead(entry);
        if (group === undefined) return undefined;
        groups.push(group);
    }
    return { revision: pins.revision, groups };
}

export function taskPinsEnvelopeRead(value: unknown): TaskPins | undefined {
    return taskPinsRead(recordOf(value)?.taskPins);
}

/**
 * When the caller last unpinned a task, which Happy Cloud adds to a
 * membership; null when never, and on a server without pins.
 */
export function membershipReturnedAt(membership: object): number | null {
    const returnedAt = (membership as { readonly returnedAt?: unknown }).returnedAt;
    return typeof returnedAt === "number" ? returnedAt : null;
}
