import { useState, type CSSProperties } from "react";
import { Button } from "./Button";
import { ConfirmPopover } from "./ConfirmPopover";
import { Icon } from "./Icon";
import { MenuButton } from "./MenuButton";
import { ModalOverlay } from "./ModalOverlay";
import { TASK_SELF_DESTRUCT_CHOICES, type TaskSelfDestructChoice } from "./taskSelfDestruct";

export type HappyAgentPrivateTaskBarProps = {
    /** When the task deletes itself, in ms since the epoch; `null` without a timer. */
    selfDestructAt: number | null;
    /** The timer chosen for it here, checked in the timer's menu; absent, none is. */
    selfDestruct?: TaskSelfDestructChoice;
    /** Sets the timer from now, or clears it with `off`. Absent, the timer is only stated. */
    onSelfDestructChange?: (choice: TaskSelfDestructChoice) => void;
    /** Deletes the task for good, once the reader has confirmed it. Absent, there is no Delete. */
    onDelete?: () => void;
    /** Holds both controls, such as while the Happy Agent is away. */
    disabled?: boolean;
    /** The zone the deletion time is written in; the reader's own by default. */
    timeZone?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-409 HappyAgentPrivateTaskBar — what an open private task is, held above
 * its transcript: a lock and "Private", when it deletes itself, and Delete.
 *
 * The timer is a menu of the timers a private task offers, named by when the
 * task goes; Delete asks once, in place, and only then says so. The bar owns
 * nothing but whether that question is open.
 */
export function HappyAgentPrivateTaskBar(props: HappyAgentPrivateTaskBarProps) {
    const [confirming, setConfirming] = useState(false);
    const timer =
        props.selfDestructAt === null
            ? "No self-destruct timer"
            : `Deletes itself ${new Intl.DateTimeFormat(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  ...(props.timeZone === undefined ? {} : { timeZone: props.timeZone }),
              }).format(props.selfDestructAt)}`;
    const onSelfDestructChange = props.onSelfDestructChange;
    const onDelete = props.onDelete;
    return (
        <div
            className={["happy-private-task-bar", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="private-task-bar"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <span
                className="happy-private-task-bar__mark"
                data-happy-desktop-ui="private-task-bar-mark"
            >
                <Icon name="lock" size={14} />
                <span className="happy-private-task-bar__title">Private</span>
                <span className="happy-private-task-bar__detail">Only you can read it</span>
            </span>
            <span
                className="happy-private-task-bar__actions"
                data-happy-desktop-ui="private-task-bar-actions"
            >
                {onSelfDestructChange ? (
                    <MenuButton
                        align="end"
                        {...(props.disabled ? { disabled: true } : {})}
                        icon="clock"
                        items={TASK_SELF_DESTRUCT_CHOICES.map((choice) => ({
                            kind: "item" as const,
                            id: choice.value,
                            label: choice.label,
                            checked: props.selfDestruct === choice.value,
                        }))}
                        label="Self-destruct timer"
                        menuLabel="Delete itself after"
                        onSelect={(id) => onSelfDestructChange(id as TaskSelfDestructChoice)}
                        size="small"
                        text={timer}
                        variant="ghost"
                    />
                ) : (
                    <span className="happy-private-task-bar__timer">{timer}</span>
                )}
                {onDelete ? (
                    <Button
                        {...(props.disabled ? { disabled: true } : {})}
                        icon="trash"
                        onClick={() => setConfirming(true)}
                        size="small"
                        variant="ghost"
                    >
                        Delete
                    </Button>
                ) : null}
            </span>
            {confirming && onDelete ? (
                <ModalOverlay backdrop="clear" onDismiss={() => setConfirming(false)}>
                    <ConfirmPopover
                        confirmLabel="Delete"
                        message="It is deleted for good, with everything in it. This can’t be undone."
                        onCancel={() => setConfirming(false)}
                        onConfirm={() => {
                            setConfirming(false);
                            onDelete();
                        }}
                        title="Delete this task?"
                        tone="danger"
                    />
                </ModalOverlay>
            ) : null}
        </div>
    );
}
