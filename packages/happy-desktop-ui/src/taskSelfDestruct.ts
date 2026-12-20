import { formatNumber, t } from "happy-desktop-i18n";

/**
 * The self-destruct timers a private task offers, in the order they are
 * offered: none, an hour, a day, a week, or thirty days.
 */
export type TaskSelfDestructChoice = "off" | "1h" | "1d" | "7d" | "30d";

/** Each timer with the words it is offered in. */
export function taskSelfDestructChoices(): readonly {
    readonly value: TaskSelfDestructChoice;
    readonly label: string;
}[] {
    const span = (count: number, unit: "hour" | "day") =>
        formatNumber(count, { style: "unit", unit, unitDisplay: "long" });
    return [
        { value: "off", label: t().common.state.off },
        { value: "1h", label: span(1, "hour") },
        { value: "1d", label: span(1, "day") },
        { value: "7d", label: span(7, "day") },
        { value: "30d", label: span(30, "day") },
    ];
}
