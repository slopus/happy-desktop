import type {
    CalendarEvent,
    CalendarOccurrence,
    CalendarRecurrence,
    CalendarRecurrenceInput,
    CalendarTiming,
    CalendarTimingInput,
    HappyAgentEvent,
    SurfaceDocument,
    Todo,
} from "happy-desktop-client";
import type { HappyAgentSurfaceId } from "../surfaces/surfaceTypes.js";
import type {
    HappyAgentCalendarEvent,
    HappyAgentCalendarEventId,
    HappyAgentCalendarOccurrence,
    HappyAgentCalendarRecurrence,
    HappyAgentCalendarTiming,
    HappyAgentSurfaceDocument,
    HappyAgentSurfaceTodo,
    HappyAgentSurfaceTodoId,
} from "./artifactContentTypes.js";

/*
 * On the wire a todo list, a document and a calendar still name the artifact holding them by
 * `surfaceId`, the id each kept from when it was one; here it is only ever the artifact's.
 */

/** The `todo.*` events an open todo list follows. */
export const HAPPY_AGENT_TODO_EVENT_TYPES = [
    "todo.created",
    "todo.updated",
] as const satisfies readonly HappyAgentEvent["type"][];

/** The event an open document follows. */
export const HAPPY_AGENT_SURFACE_DOCUMENT_EVENT_TYPES = [
    "surface.document.updated",
] as const satisfies readonly HappyAgentEvent["type"][];

/**
 * The events an open calendar follows. They carry whole series, never
 * occurrences, so each one only says the range on screen is read again.
 */
export const HAPPY_AGENT_CALENDAR_EVENT_TYPES = [
    "calendar_event.created",
    "calendar_event.updated",
] as const satisfies readonly HappyAgentEvent["type"][];

/** The calendar a `calendar_event.*` event is about, or `undefined` for any other event. */
export function happyAgentCalendarEventSurfaceOf(
    event: HappyAgentEvent,
): HappyAgentSurfaceId | undefined {
    switch (event.type) {
        case "calendar_event.created":
            return event.payload.event.surfaceId as HappyAgentSurfaceId;
        case "calendar_event.updated":
            return event.payload.surfaceId as HappyAgentSurfaceId;
        default:
            return undefined;
    }
}

export function happyAgentCalendarTimingProject(timing: CalendarTiming): HappyAgentCalendarTiming {
    return timing.kind === "timed"
        ? { kind: "timed", start: timing.start, end: timing.end, timeZone: timing.timeZone }
        : { kind: "allDay", startDate: timing.startDate, endDate: timing.endDate };
}

export function happyAgentCalendarTimingWire(
    timing: HappyAgentCalendarTiming,
): CalendarTimingInput {
    return timing.kind === "timed"
        ? { kind: "timed", start: timing.start, end: timing.end, timeZone: timing.timeZone }
        : { kind: "allDay", startDate: timing.startDate, endDate: timing.endDate };
}

export function happyAgentCalendarRecurrenceProject(
    recurrence: CalendarRecurrence,
): HappyAgentCalendarRecurrence {
    return {
        frequency: recurrence.frequency,
        interval: recurrence.interval,
        weekdays: recurrence.frequency === "weekly" ? recurrence.weekdays : null,
        end:
            recurrence.until !== null
                ? { kind: "until", date: recurrence.until }
                : recurrence.count !== null
                  ? { kind: "count", count: recurrence.count }
                  : { kind: "never" },
    };
}

export function happyAgentCalendarRecurrenceWire(
    recurrence: HappyAgentCalendarRecurrence,
): CalendarRecurrenceInput {
    const end = recurrence.end;
    const bounds = {
        interval: recurrence.interval,
        until: end.kind === "until" ? end.date : null,
        count: end.kind === "count" ? end.count : null,
    };
    return recurrence.frequency === "weekly"
        ? {
              frequency: "weekly",
              ...bounds,
              weekdays: recurrence.weekdays === null ? null : [...recurrence.weekdays],
          }
        : { frequency: recurrence.frequency, ...bounds };
}

export function happyAgentCalendarEventProject(event: CalendarEvent): HappyAgentCalendarEvent {
    return {
        id: event.id as HappyAgentCalendarEventId,
        surfaceId: event.surfaceId as HappyAgentSurfaceId,
        authorUserId: event.authorUserId,
        title: event.title,
        notes: event.notes,
        location: event.location,
        timing: happyAgentCalendarTimingProject(event.timing),
        recurrence:
            event.recurrence === null
                ? null
                : happyAgentCalendarRecurrenceProject(event.recurrence),
        status: event.status,
        deletedAt: event.deletedAt,
        createdAt: event.createdAt,
        updatedAt: event.updatedAt,
        version: event.version,
    };
}

export function happyAgentCalendarOccurrenceProject(
    occurrence: CalendarOccurrence,
): HappyAgentCalendarOccurrence {
    return {
        eventId: occurrence.eventId as HappyAgentCalendarEventId,
        index: occurrence.index,
        timing: happyAgentCalendarTimingProject(occurrence.timing),
    };
}

export function happyAgentTodoProject(todo: Todo): HappyAgentSurfaceTodo {
    const fields = {
        id: todo.id as HappyAgentSurfaceTodoId,
        surfaceId: todo.surfaceId as HappyAgentSurfaceId,
        text: todo.text,
        // A daemon from before authors leaves the field out; that credits nobody.
        authorUserId: todo.authorUserId ?? null,
        createdAt: todo.createdAt,
        updatedAt: todo.updatedAt,
        version: todo.version,
    };
    switch (todo.status) {
        case "active":
            return {
                ...fields,
                status: "active",
                orderKey: todo.orderKey,
                completedAt: null,
                deletedAt: null,
            };
        case "completed":
            return {
                ...fields,
                status: "completed",
                orderKey: null,
                completedAt: todo.completedAt,
                deletedAt: null,
            };
        case "deleted":
            return {
                ...fields,
                status: "deleted",
                orderKey: null,
                completedAt: todo.completedAt,
                deletedAt: todo.deletedAt,
            };
    }
}

export function happyAgentSurfaceDocumentProject(
    document: SurfaceDocument,
): HappyAgentSurfaceDocument {
    return {
        surfaceId: document.surfaceId as HappyAgentSurfaceId,
        text: document.text,
        authorUserId: document.authorUserId,
        lastEditorUserId: document.lastEditorUserId,
        createdAt: document.createdAt,
        updatedAt: document.updatedAt,
        version: document.version,
    };
}

/** One document change from the event stream: the whole new text, and the version it followed. */
export interface HappyAgentSurfaceDocumentEvent {
    readonly surfaceId: HappyAgentSurfaceId;
    readonly previousVersion: string;
    readonly version: string;
    readonly text: string;
    readonly lastEditorUserId: string | null;
    readonly updatedAt: number;
    /** The mutation ID of the save that made this version, when one was given. */
    readonly mutationId?: string;
}

export function happyAgentSurfaceDocumentEventProject(
    event: HappyAgentEvent,
): HappyAgentSurfaceDocumentEvent | undefined {
    if (event.type !== "surface.document.updated") return undefined;
    const { changes } = event.payload;
    return {
        surfaceId: event.payload.surfaceId as HappyAgentSurfaceId,
        previousVersion: event.payload.previousVersion,
        version: event.payload.version,
        text: changes.text,
        lastEditorUserId: changes.lastEditorUserId,
        updatedAt: changes.updatedAt,
        ...(event.payload.mutationId === undefined ? {} : { mutationId: event.payload.mutationId }),
    };
}

/** The mutable fields a todo update carries; absent fields are unchanged. */
export interface HappyAgentTodoChanges {
    readonly text?: string;
    readonly status?: HappyAgentSurfaceTodo["status"];
    readonly orderKey?: string | null;
    readonly completedAt?: number | null;
    readonly deletedAt?: number | null;
    readonly updatedAt: number;
}

/** One todo change from the event stream, projected out of its wire envelope. */
export type HappyAgentTodoEvent =
    | { readonly type: "created"; readonly todo: HappyAgentSurfaceTodo }
    | {
          readonly type: "updated";
          readonly surfaceId: HappyAgentSurfaceId;
          readonly todoId: HappyAgentSurfaceTodoId;
          readonly previousVersion: string;
          readonly version: string;
          readonly changes: HappyAgentTodoChanges;
      };

export function happyAgentTodoEventProject(
    event: HappyAgentEvent,
): HappyAgentTodoEvent | undefined {
    switch (event.type) {
        case "todo.created":
            return { type: "created", todo: happyAgentTodoProject(event.payload.todo) };
        case "todo.updated": {
            const { changes } = event.payload;
            return {
                type: "updated",
                surfaceId: event.payload.surfaceId as HappyAgentSurfaceId,
                todoId: event.payload.todoId as HappyAgentSurfaceTodoId,
                previousVersion: event.payload.previousVersion,
                version: event.payload.version,
                changes: {
                    updatedAt: changes.updatedAt,
                    ...(changes.text === undefined ? {} : { text: changes.text }),
                    ...(changes.status === undefined ? {} : { status: changes.status }),
                    ...(changes.orderKey === undefined ? {} : { orderKey: changes.orderKey }),
                    ...(changes.completedAt === undefined
                        ? {}
                        : { completedAt: changes.completedAt }),
                    ...(changes.deletedAt === undefined ? {} : { deletedAt: changes.deletedAt }),
                },
            };
        }
        default:
            return undefined;
    }
}

/**
 * A todo with an update's changes applied, or `undefined` when the result is
 * not a todo the daemon could hold — which means the change was not the one
 * this client thought it was, and the todo should be read again.
 */
export function happyAgentTodoChangesApply(
    todo: HappyAgentSurfaceTodo,
    changes: HappyAgentTodoChanges,
    version: string,
): HappyAgentSurfaceTodo | undefined {
    const status = changes.status ?? todo.status;
    const orderKey = changes.orderKey === undefined ? todo.orderKey : changes.orderKey;
    const completedAt = changes.completedAt === undefined ? todo.completedAt : changes.completedAt;
    const deletedAt = changes.deletedAt === undefined ? todo.deletedAt : changes.deletedAt;
    const fields = {
        id: todo.id,
        surfaceId: todo.surfaceId,
        text: changes.text ?? todo.text,
        authorUserId: todo.authorUserId,
        createdAt: todo.createdAt,
        updatedAt: changes.updatedAt,
        version,
    };
    if (status === "active")
        return orderKey === null
            ? undefined
            : { ...fields, status, orderKey, completedAt: null, deletedAt: null };
    if (status === "completed")
        return completedAt === null
            ? undefined
            : { ...fields, status, orderKey: null, completedAt, deletedAt: null };
    return deletedAt === null
        ? undefined
        : { ...fields, status, orderKey: null, completedAt, deletedAt };
}
