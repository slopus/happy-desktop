import { formatDate, t } from "happy-desktop-i18n";
import { useState, type CSSProperties } from "react";
import { Button } from "./Button";
import { ConfirmPopover } from "./ConfirmPopover";
import { Icon } from "./Icon";
import { MenuButton } from "./MenuButton";
import { ModalOverlay } from "./ModalOverlay";
import { Tooltip } from "./Tooltip";
import { taskSelfDestructChoices, type TaskSelfDestructChoice } from "./taskSelfDestruct";

export type HappyAgentPrivateTaskBarProps = {
    /** Its owner shared it with people, who read it too: it says so instead of Private. */
    shared?: boolean;
    /** Who reads it, in the mark's tooltip, where neither "only you" nor `shared` says it. */
    readers?: string;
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
 * C-409 HappyAgentPrivateTaskBar — what an open private task is, among the
 * controls in its header: a lock and "Private", or people and "Shared" once its
 * owner shared it with some, the timer, and Delete.
 *
 * It has no frame of its own; it stands in a `HeaderPill` beside the task's
 * other header controls. The timer is a menu of the timers a private task
 * offers, its glyph alone until one is set and then when the task goes; Delete
 * asks once, in place, and only then says so. The bar owns nothing but
 * whether that question is open.
 */
export function HappyAgentPrivateTaskBar(props: HappyAgentPrivateTaskBarProps) {
    const [confirming, setConfirming] = useState(false);
    const timer =
        props.selfDestructAt === null
            ? undefined
            : t().shell.privateTask.deletesAt({
                  at: formatDate(props.selfDestructAt, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      ...(props.timeZone === undefined ? {} : { timeZone: props.timeZone }),
                  }),
              });
    const words = t().shell.privateTask;
    const audience = props.shared ? words.shared : words.private;
    const onSelfDestructChange = props.onSelfDestructChange;
    const onDelete = props.onDelete;
    return (
        <div
            className={["happy-private-task-bar", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="private-task-bar"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <Tooltip
                label={audience}
                detail={props.readers ?? (props.shared ? words.onlyShared : words.onlyYou)}
                placement="bottom"
            >
                <span
                    className="happy-private-task-bar__mark"
                    data-happy-desktop-ui="private-task-bar-mark"
                >
                    <Icon name={props.shared ? "users" : "lock"} size={14} />
                    <span className="happy-private-task-bar__title">{audience}</span>
                </span>
            </Tooltip>
            <span
                className="happy-private-task-bar__actions"
                data-happy-desktop-ui="private-task-bar-actions"
            >
                {onSelfDestructChange ? (
                    <MenuButton
                        align="end"
                        {...(props.disabled ? { disabled: true } : {})}
                        icon="clock"
                        items={taskSelfDestructChoices().map((choice) => ({
                            kind: "item" as const,
                            id: choice.value,
                            label: choice.label,
                            checked: props.selfDestruct === choice.value,
                        }))}
                        label={t().shell.privateTask.timer}
                        menuLabel={t().shell.privateTask.deleteAfter}
                        onSelect={(id) => onSelfDestructChange(id as TaskSelfDestructChoice)}
                        size="small"
                        {...(timer === undefined ? {} : { text: timer })}
                        variant="ghost"
                    />
                ) : timer !== undefined ? (
                    <span className="happy-private-task-bar__timer">{timer}</span>
                ) : null}
                {onDelete ? (
                    <Tooltip align="end" label={t().common.action.delete} placement="bottom">
                        <Button
                            aria-label={t().common.action.delete}
                            {...(props.disabled ? { disabled: true } : {})}
                            icon="trash"
                            iconOnly
                            onClick={() => setConfirming(true)}
                            size="small"
                            variant="ghost"
                        />
                    </Tooltip>
                ) : null}
            </span>
            {confirming && onDelete ? (
                <ModalOverlay backdrop="clear" onDismiss={() => setConfirming(false)}>
                    <ConfirmPopover
                        confirmLabel={t().common.action.delete}
                        message={t().shell.privateTask.deleteMessage}
                        onCancel={() => setConfirming(false)}
                        onConfirm={() => {
                            setConfirming(false);
                            onDelete();
                        }}
                        title={t().shell.privateTask.deleteTitle}
                        tone="danger"
                    />
                </ModalOverlay>
            ) : null}
        </div>
    );
}
