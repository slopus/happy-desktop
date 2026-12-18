/**
 * The self-destruct timers a private task offers, in the order they are
 * offered: none, an hour, a day, a week, or thirty days.
 */
export type TaskSelfDestructChoice = "off" | "1h" | "1d" | "7d" | "30d";

/** Each timer with the words it is offered in. */
export const TASK_SELF_DESTRUCT_CHOICES: readonly {
    readonly value: TaskSelfDestructChoice;
    readonly label: string;
}[] = [
    { value: "off", label: "Off" },
    { value: "1h", label: "1 hour" },
    { value: "1d", label: "1 day" },
    { value: "7d", label: "7 days" },
    { value: "30d", label: "30 days" },
];
