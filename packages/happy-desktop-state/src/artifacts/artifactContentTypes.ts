/**
 * Closed product projections of what a todo list, a document and a calendar artifact hold. The
 * wire shapes are projected at the state boundary in `artifactContentProject.ts`; application code
 * and the UI only ever see these.
 */

import type { HappyAgentSurfaceId } from "../surfaces/surfaceTypes.js";

declare const happyAgentSurfaceTodoIdBrand: unique symbol;
declare const happyAgentCalendarEventIdBrand: unique symbol;

/** Branded todo identifier (CUID2 on the wire). */
export type HappyAgentSurfaceTodoId = string & { readonly [happyAgentSurfaceTodoIdBrand]: true };

/** Branded calendar event identifier (CUID2 on the wire). */
export type HappyAgentCalendarEventId = string & {
    readonly [happyAgentCalendarEventIdBrand]: true;
};

interface HappyAgentSurfaceTodoFields {
    readonly id: HappyAgentSurfaceTodoId;
    readonly surfaceId: HappyAgentSurfaceId;
    readonly text: string;
    /**
     * Who wrote it, by installation-local user ID, set once when it is made.
     * `null` when nobody is credited: on a standalone installation, for a
     * todo made before authors were recorded, from a daemon that does not
     * record them, and for a todo this window added until the daemon answers.
     */
    readonly authorUserId: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
    /** The resource version an update must name. */
    readonly version: string;
}

/**
 * One todo. Only an active todo has a place in the list; a completed one keeps
 * when it was completed, and a deleted one is a tombstone that keeps its
 * completion time, if it had one.
 */
export type HappyAgentSurfaceTodo =
    | (HappyAgentSurfaceTodoFields & {
          readonly status: "active";
          readonly orderKey: string;
          readonly completedAt: null;
          readonly deletedAt: null;
      })
    | (HappyAgentSurfaceTodoFields & {
          readonly status: "completed";
          readonly orderKey: null;
          readonly completedAt: number;
          readonly deletedAt: null;
      })
    | (HappyAgentSurfaceTodoFields & {
          readonly status: "deleted";
          readonly orderKey: null;
          readonly completedAt: number | null;
          readonly deletedAt: number;
      });

export type HappyAgentSurfaceTodoStatus = HappyAgentSurfaceTodo["status"];

/**
 * The section heading a todo's text makes, or `undefined` for an ordinary
 * todo. Text that starts with exactly "# " heads a section of its list, and
 * the rest of the text is its label. The daemon stores a heading as an
 * ordinary todo, so this is the one place the rule is read: a heading is never
 * ticked off and never counted among the todos left to do.
 */
export function happyAgentTodoHeading(text: string): string | undefined {
    return text.startsWith("# ") ? text.slice(2) : undefined;
}

/** An active todo: the ones that have a place in the list and can be moved. */
export type HappyAgentSurfaceActiveTodo = Extract<
    HappyAgentSurfaceTodo,
    { readonly status: "active" }
>;

/** A completed todo: listed newest completion first, and never moved. */
export type HappyAgentSurfaceCompletedTodo = Extract<
    HappyAgentSurfaceTodo,
    { readonly status: "completed" }
>;

/**
 * A document Surface's text as the daemon holds it. Every change replaces the
 * whole text and is kept by the daemon as a permanent version.
 */
export interface HappyAgentSurfaceDocument {
    readonly surfaceId: HappyAgentSurfaceId;
    /** Markdown, exactly as written: line endings and whitespace are kept. */
    readonly text: string;
    /** Who made the Surface, or `null` when it credits nobody. */
    readonly authorUserId: string | null;
    /** Who made the latest version, or `null` when it credits nobody. */
    readonly lastEditorUserId: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
    /** The document's own version, which a change must name. */
    readonly version: string;
}

/**
 * When a calendar event or one of its occurrences happens. A timed one is two
 * instants, read on the wall clock of its own IANA time zone; an all-day one is
 * `YYYY-MM-DD` dates, the end exclusive, that cover the same days wherever they
 * are viewed.
 */
export type HappyAgentCalendarTiming =
    | {
          readonly kind: "timed";
          /** Epoch milliseconds. */
          readonly start: number;
          /** Epoch milliseconds, after `start`. */
          readonly end: number;
          readonly timeZone: string;
      }
    | {
          readonly kind: "allDay";
          readonly startDate: string;
          /** The day after the last day it covers. */
          readonly endDate: string;
      };

export type HappyAgentCalendarWeekday =
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday"
    | "sunday";

/** Monday first, the order the daemon keeps them in and the order a week is shown in. */
export const HAPPY_AGENT_CALENDAR_WEEKDAYS: readonly HappyAgentCalendarWeekday[] = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
];

export type HappyAgentCalendarFrequency = "daily" | "weekly" | "monthly" | "yearly";

/** How a series ends: never, after an inclusive date, or after so many occurrences. */
export type HappyAgentCalendarRecurrenceEnd =
    | { readonly kind: "never" }
    | { readonly kind: "until"; readonly date: string }
    | { readonly kind: "count"; readonly count: number };

/**
 * How an event repeats. The daemon expands it; this client never does. The
 * event's own timing is always its first occurrence.
 */
export interface HappyAgentCalendarRecurrence {
    readonly frequency: HappyAgentCalendarFrequency;
    /** Every `interval` days, weeks, months, or years. */
    readonly interval: number;
    /**
     * The days a weekly series falls on, Monday first. `null` on every other
     * frequency, and on a weekly series that follows its start's weekday.
     */
    readonly weekdays: readonly HappyAgentCalendarWeekday[] | null;
    readonly end: HappyAgentCalendarRecurrenceEnd;
}

/**
 * One calendar event: a one-off, or a whole series. A deleted one is a
 * tombstone that keeps every other field.
 */
export interface HappyAgentCalendarEvent {
    readonly id: HappyAgentCalendarEventId;
    readonly surfaceId: HappyAgentSurfaceId;
    /** Who made it, or `null` when it credits nobody, as a todo's author. */
    readonly authorUserId: string | null;
    /** May be blank; it is shown as "(No title)". */
    readonly title: string;
    readonly notes: string | null;
    readonly location: string | null;
    readonly timing: HappyAgentCalendarTiming;
    readonly recurrence: HappyAgentCalendarRecurrence | null;
    readonly status: "active" | "deleted";
    readonly deletedAt: number | null;
    readonly createdAt: number;
    readonly updatedAt: number;
    /** The resource version a change must name. */
    readonly version: string;
}

/**
 * One occurrence of an event in the range being shown, as the daemon expanded
 * it. Its identity is the event with its index, and it holds only for the
 * event version it was read at.
 */
export interface HappyAgentCalendarOccurrence {
    readonly eventId: HappyAgentCalendarEventId;
    /** Zero-based within the series; a one-off event has only 0. */
    readonly index: number;
    readonly timing: HappyAgentCalendarTiming;
}
