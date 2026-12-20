import type { CSSProperties } from "react";
import {
    HAPPY_AGENT_CALENDAR_COUNT_LIMIT,
    HAPPY_AGENT_CALENDAR_INTERVAL_LIMIT,
    HAPPY_AGENT_CALENDAR_LOCATION_LIMIT,
    HAPPY_AGENT_CALENDAR_NOTES_LIMIT,
    HAPPY_AGENT_CALENDAR_TITLE_LIMIT,
    HAPPY_AGENT_CALENDAR_WEEKDAYS,
    calendarDateAdd,
    calendarDateValid,
    calendarDateWeekday,
    type HappyAgentCalendarEditor,
    type HappyAgentCalendarFrequency,
    type HappyAgentCalendarRecurrence,
    type HappyAgentCalendarWeekday,
} from "happy-desktop-state";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { ScrollArea } from "../../Scrollbar";
import { SegmentedControl } from "../../SegmentedControl";
import { Select } from "../../Select";
import { Switch } from "../../Switch";
import { TextField } from "../../TextField";
import { calendarDateLabel } from "./calendarLayout";
import { t } from "happy-desktop-i18n";

/** What the popover tells its owner as the reader edits the event. */
export interface HappyAgentCalendarEditorHandlers {
    readonly onTitleChange: (title: string) => void;
    readonly onAllDayChange: (allDay: boolean) => void;
    readonly onStartDateChange: (date: string) => void;
    readonly onStartMinutesChange: (minutes: number) => void;
    readonly onEndDateChange: (date: string) => void;
    readonly onEndMinutesChange: (minutes: number) => void;
    readonly onTimeZoneChange: (timeZone: string) => void;
    readonly onLocationChange: (location: string) => void;
    readonly onNotesChange: (notes: string) => void;
    readonly onRecurrenceChange: (recurrence: HappyAgentCalendarRecurrence | null) => void;
    readonly onSave: () => void;
    readonly onDelete: () => void;
    readonly onClose: () => void;
}

export interface HappyAgentCalendarEventPopoverProps extends HappyAgentCalendarEditorHandlers {
    editor: HappyAgentCalendarEditor;
    /** The time zones an event can be given, by IANA name. */
    timeZones: readonly string[];
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

function frequencies() {
    const words = t().surfaces.calendar.frequency;
    return [
        { value: "none", label: words.none },
        { value: "daily", label: words.daily },
        { value: "weekly", label: words.weekly },
        { value: "monthly", label: words.monthly },
        { value: "yearly", label: words.yearly },
    ];
}

/** The unit an interval counts in, as it reads after the number. */
function intervalUnit(frequency: HappyAgentCalendarFrequency, interval: number): string {
    const words = t().surfaces.calendar.intervalUnit;
    switch (frequency) {
        case "daily":
            return words.days({ count: interval });
        case "weekly":
            return words.weeks({ count: interval });
        case "monthly":
            return words.months({ count: interval });
        case "yearly":
            return words.years({ count: interval });
    }
}

/**
 * A weekday's narrow mark and its full name for the reader's assistive tech,
 * in the reader's language: 1 January 2024 was a Monday, so Monday first.
 */
function weekdayLabel(day: HappyAgentCalendarWeekday, width: "narrow" | "long"): string {
    const date = `2024-01-${String(1 + HAPPY_AGENT_CALENDAR_WEEKDAYS.indexOf(day)).padStart(2, "0")}`;
    return calendarDateLabel(date, { weekday: width });
}

function minutesText(minutes: number): string {
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function minutesParse(text: string): number | undefined {
    const match = /^(\d{2}):(\d{2})/u.exec(text);
    if (match === null) return undefined;
    const minutes = Number(match[1]) * 60 + Number(match[2]);
    return minutes >= 0 && minutes < 1_440 ? minutes : undefined;
}

function wholeOf(text: string, low: number, high: number): number | undefined {
    if (!/^\d+$/u.test(text)) return undefined;
    return Math.min(high, Math.max(low, Number(text)));
}

/** A date chosen with the platform's own date picker, drawn as the house field. */
function CalendarDateInput(props: {
    "aria-label": string;
    value: string;
    onChange: (date: string) => void;
}) {
    return (
        <span className="happy-calendar-field" data-happy-desktop-ui="calendar-field">
            <input
                aria-label={props["aria-label"]}
                className="happy-calendar-field__input"
                onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (calendarDateValid(value)) props.onChange(value);
                }}
                type="date"
                value={props.value}
            />
        </span>
    );
}

/** A wall-clock time chosen on a 15-minute step, drawn as the house field. */
function CalendarTimeInput(props: {
    "aria-label": string;
    minutes: number;
    onChange: (minutes: number) => void;
}) {
    return (
        <span className="happy-calendar-field" data-happy-desktop-ui="calendar-field">
            <input
                aria-label={props["aria-label"]}
                className="happy-calendar-field__input"
                onChange={(event) => {
                    const minutes = minutesParse(event.currentTarget.value);
                    if (minutes !== undefined) props.onChange(minutes);
                }}
                step={900}
                type="time"
                value={minutesText(props.minutes)}
            />
        </span>
    );
}

/** A whole number in a range, drawn as the house field. */
function CalendarNumberInput(props: {
    "aria-label": string;
    value: number;
    min: number;
    max: number;
    onChange: (value: number) => void;
}) {
    return (
        <span
            className="happy-calendar-field"
            data-happy-desktop-ui="calendar-field"
            data-width="number"
        >
            <input
                aria-label={props["aria-label"]}
                className="happy-calendar-field__input"
                max={props.max}
                min={props.min}
                onChange={(event) => {
                    const value = wholeOf(event.currentTarget.value, props.min, props.max);
                    if (value !== undefined) props.onChange(value);
                }}
                type="number"
                value={props.value}
            />
        </span>
    );
}

/**
 * HappyAgentCalendarEventPopover — the form a calendar event is made and
 * changed in: its title, whether it is all day, when it starts and ends and in
 * which time zone, where, notes, and how it repeats, with Save and Delete.
 *
 * It holds nothing of its own. Every keystroke goes to the owner, which keeps
 * the draft and says whether it can be saved and why not. An event that is
 * one of a series says so at the top, because there is only the series to
 * change. Escape closes it without saving.
 */
export function HappyAgentCalendarEventPopover(props: HappyAgentCalendarEventPopoverProps) {
    const editor = props.editor;
    const draft = editor.draft;
    const recurrence = draft.recurrence;
    const isNew = editor.target.kind === "new";
    const startWeekday = calendarDateValid(draft.startDate)
        ? calendarDateWeekday(draft.startDate)
        : "monday";
    const frequencyChange = (value: string) => {
        if (value === "none") {
            props.onRecurrenceChange(null);
            return;
        }
        const frequency = value as HappyAgentCalendarFrequency;
        props.onRecurrenceChange({
            frequency,
            interval: recurrence?.interval ?? 1,
            weekdays: frequency === "weekly" ? (recurrence?.weekdays ?? null) : null,
            end: recurrence?.end ?? { kind: "never" },
        });
    };
    const weekdayToggle = (day: HappyAgentCalendarWeekday) => {
        if (recurrence === null) return;
        const current = recurrence.weekdays ?? [startWeekday];
        const next = current.includes(day)
            ? current.filter((entry) => entry !== day)
            : HAPPY_AGENT_CALENDAR_WEEKDAYS.filter(
                  (entry) => entry === day || current.includes(entry),
              );
        // A series falls on one day at least; the last one stays.
        if (next.length === 0) return;
        props.onRecurrenceChange({ ...recurrence, weekdays: next });
    };
    const endKindChange = (kind: string) => {
        if (recurrence === null) return;
        const end =
            kind === "until"
                ? {
                      kind: "until" as const,
                      date: calendarDateValid(draft.startDate)
                          ? calendarDateAdd(draft.startDate, 28)
                          : draft.startDate,
                  }
                : kind === "count"
                  ? { kind: "count" as const, count: 10 }
                  : { kind: "never" as const };
        props.onRecurrenceChange({ ...recurrence, end });
    };
    const words = t().surfaces.calendar.editor;
    return (
        <div
            aria-label={isNew ? words.newEvent : words.event}
            className={["happy-calendar-popover", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="calendar-popover"
            data-testid={props["data-testid"]}
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.stopPropagation();
                    props.onClose();
                }
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault();
                    props.onSave();
                }
            }}
            role="dialog"
            style={props.style}
        >
            <div className="happy-calendar-popover__head">
                <TextField
                    aria-label={words.title}
                    autoFocus
                    className="happy-calendar-popover__title"
                    data-testid="happy-agent-calendar-title"
                    fullWidth
                    onSubmit={props.onSave}
                    onValueChange={(value) =>
                        props.onTitleChange(value.slice(0, HAPPY_AGENT_CALENDAR_TITLE_LIMIT))
                    }
                    placeholder={t().surfaces.calendar.noTitle}
                    size="large"
                    value={draft.title}
                />
                <Button
                    aria-label={t().common.action.close}
                    icon="close"
                    iconOnly
                    onClick={props.onClose}
                    size="small"
                    variant="ghost"
                />
            </div>
            <ScrollArea
                className="happy-calendar-popover__scroll"
                viewportClassName="happy-calendar-popover__scroll-viewport"
            >
                <div className="happy-calendar-popover__body">
                    {editor.series ? (
                        <p className="happy-calendar-popover__series">
                            <Icon name="repeat" size={14} />
                            {t().surfaces.calendar.seriesNote}
                        </p>
                    ) : null}
                    <Switch
                        checked={draft.allDay}
                        data-testid="happy-agent-calendar-all-day"
                        label={t().surfaces.calendar.allDay}
                        onChange={props.onAllDayChange}
                        size="small"
                    />
                    <div className="happy-calendar-popover__when">
                        <span className="happy-calendar-popover__label">{words.starts}</span>
                        <div className="happy-calendar-popover__row">
                            <CalendarDateInput
                                aria-label={words.startDate}
                                onChange={props.onStartDateChange}
                                value={draft.startDate}
                            />
                            {draft.allDay ? null : (
                                <CalendarTimeInput
                                    aria-label={words.startTime}
                                    minutes={draft.startMinutes}
                                    onChange={props.onStartMinutesChange}
                                />
                            )}
                        </div>
                        <span className="happy-calendar-popover__label">{words.ends}</span>
                        <div className="happy-calendar-popover__row">
                            <CalendarDateInput
                                aria-label={words.endDate}
                                onChange={props.onEndDateChange}
                                value={draft.endDate}
                            />
                            {draft.allDay ? null : (
                                <CalendarTimeInput
                                    aria-label={words.endTime}
                                    minutes={draft.endMinutes}
                                    onChange={props.onEndMinutesChange}
                                />
                            )}
                        </div>
                        {draft.allDay ? null : (
                            <>
                                <span className="happy-calendar-popover__label">
                                    {words.timeZone}
                                </span>
                                <Select
                                    aria-label={words.timeZone}
                                    fullWidth
                                    onValueChange={props.onTimeZoneChange}
                                    options={(props.timeZones.includes(draft.timeZone)
                                        ? props.timeZones
                                        : [draft.timeZone, ...props.timeZones]
                                    ).map((zone) => ({
                                        value: zone,
                                        label: zone.replaceAll("_", " "),
                                    }))}
                                    size="small"
                                    value={draft.timeZone}
                                />
                            </>
                        )}
                        <span className="happy-calendar-popover__label">{words.repeats}</span>
                        <Select
                            aria-label={words.repeats}
                            data-testid="happy-agent-calendar-frequency"
                            fullWidth
                            onValueChange={frequencyChange}
                            options={frequencies()}
                            size="small"
                            value={recurrence?.frequency ?? "none"}
                        />
                        {recurrence !== null ? (
                            <>
                                <span className="happy-calendar-popover__label">{words.every}</span>
                                <div className="happy-calendar-popover__row">
                                    <CalendarNumberInput
                                        aria-label={words.repeatEvery}
                                        max={HAPPY_AGENT_CALENDAR_INTERVAL_LIMIT}
                                        min={1}
                                        onChange={(interval) =>
                                            props.onRecurrenceChange({ ...recurrence, interval })
                                        }
                                        value={recurrence.interval}
                                    />
                                    <span className="happy-calendar-popover__unit">
                                        {intervalUnit(recurrence.frequency, recurrence.interval)}
                                    </span>
                                </div>
                                {recurrence.frequency === "weekly" ? (
                                    <>
                                        <span className="happy-calendar-popover__label">
                                            {words.on}
                                        </span>
                                        <div
                                            aria-label={words.repeatOn}
                                            className="happy-calendar-popover__weekdays"
                                            role="group"
                                        >
                                            {HAPPY_AGENT_CALENDAR_WEEKDAYS.map((day) => {
                                                const on = (
                                                    recurrence.weekdays ?? [startWeekday]
                                                ).includes(day);
                                                return (
                                                    <button
                                                        aria-label={weekdayLabel(day, "long")}
                                                        aria-pressed={on}
                                                        className="happy-calendar-popover__weekday"
                                                        data-happy-desktop-ui="calendar-weekday"
                                                        key={day}
                                                        onClick={() => weekdayToggle(day)}
                                                        type="button"
                                                    >
                                                        {weekdayLabel(day, "narrow")}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </>
                                ) : null}
                                <span className="happy-calendar-popover__label">{words.ends}</span>
                                <div className="happy-calendar-popover__ends">
                                    <SegmentedControl
                                        onChange={endKindChange}
                                        segments={[
                                            { value: "never", label: words.endNever },
                                            { value: "until", label: words.endOnDate },
                                            { value: "count", label: words.endAfter },
                                        ]}
                                        size="small"
                                        value={recurrence.end.kind}
                                    />
                                    {recurrence.end.kind === "until" ? (
                                        <CalendarDateInput
                                            aria-label={words.repeatUntil}
                                            onChange={(date) =>
                                                props.onRecurrenceChange({
                                                    ...recurrence,
                                                    end: { kind: "until", date },
                                                })
                                            }
                                            value={recurrence.end.date}
                                        />
                                    ) : null}
                                    {recurrence.end.kind === "count" ? (
                                        <div className="happy-calendar-popover__row">
                                            <CalendarNumberInput
                                                aria-label={words.numberOfTimes}
                                                max={HAPPY_AGENT_CALENDAR_COUNT_LIMIT}
                                                min={1}
                                                onChange={(count) =>
                                                    props.onRecurrenceChange({
                                                        ...recurrence,
                                                        end: { kind: "count", count },
                                                    })
                                                }
                                                value={recurrence.end.count}
                                            />
                                            <span className="happy-calendar-popover__unit">
                                                {words.times({ count: recurrence.end.count })}
                                            </span>
                                        </div>
                                    ) : null}
                                </div>
                            </>
                        ) : null}
                    </div>
                    <TextField
                        aria-label={words.location}
                        fullWidth
                        leadingIcon="location"
                        onValueChange={(value) =>
                            props.onLocationChange(
                                value.slice(0, HAPPY_AGENT_CALENDAR_LOCATION_LIMIT),
                            )
                        }
                        placeholder={words.addLocation}
                        size="small"
                        value={draft.location}
                    />
                    <TextField
                        aria-label={words.notes}
                        fullWidth
                        multiline
                        onValueChange={(value) =>
                            props.onNotesChange(value.slice(0, HAPPY_AGENT_CALENDAR_NOTES_LIMIT))
                        }
                        placeholder={words.addNotes}
                        rows={3}
                        size="small"
                        value={draft.notes}
                    />
                </div>
            </ScrollArea>
            <div className="happy-calendar-popover__foot">
                {editor.problem ? (
                    <span className="happy-calendar-popover__problem" role="alert">
                        {editor.problem}
                    </span>
                ) : (
                    <span className="happy-calendar-popover__spacer" />
                )}
                {isNew ? null : (
                    <Button
                        data-testid="happy-agent-calendar-delete"
                        icon="trash"
                        onClick={props.onDelete}
                        size="small"
                        variant="ghost"
                    >
                        {editor.series ? words.deleteSeries : t().common.action.delete}
                    </Button>
                )}
                <Button
                    data-testid="happy-agent-calendar-save"
                    disabled={editor.timing === undefined}
                    onClick={props.onSave}
                    size="small"
                    variant="primary"
                >
                    {t().common.action.save}
                </Button>
            </div>
        </div>
    );
}
