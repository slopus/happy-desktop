import { Avatar } from "../../Avatar";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { PersonOpenButton } from "../../PersonOpen";
import { REORDERING_LIST_STATIC } from "../../ReorderingList";
import { Tooltip } from "../../Tooltip";
import { initialsOf, type HappyAgentSurfacePersonView } from "./surfacePresentation";
import { t } from "happy-desktop-i18n";

/** The todo's text is bounded by the daemon. */
const TEXT_LIMIT = 10_000;

export interface HappyAgentTodoRowProps {
    text: string;
    /**
     * The label when the todo heads a section of the list rather than being
     * something to do. A heading has no checkbox, so it is never ticked off.
     */
    heading?: string;
    completed: boolean;
    /** Who wrote it, once they are known; absent when the todo credits nobody. */
    author?: HappyAgentSurfacePersonView;
    /** The text being typed while the todo is edited in place; absent otherwise. */
    editing?: string;
    /** The todo can only be read: its text is words, and it carries no control. */
    readOnly?: boolean;
    onCompletedChange: (completed: boolean) => void;
    onEditStart: () => void;
    onEditTextChange: (text: string) => void;
    onEditCommit: () => void;
    onEditCancel: () => void;
    onDelete: () => void;
}

/**
 * One todo in a fixed 40px row: its checkbox, its text, the face of who wrote
 * it when that is known, and a delete control that shows while the row is
 * hovered or focused. A heading is the same row with its label in place of
 * the checkbox and text, set apart from the cards around it, and is dragged,
 * edited, and deleted the same way.
 *
 * In a reorderable list the row's body is what is dragged. Its controls — the
 * checkbox, the delete button, and the field while the text is edited — are
 * marked static, so a press on them is only ever a press. A click on the text
 * that never became a drag edits it in place: Enter or leaving the field
 * saves, Escape puts it back.
 */
export function HappyAgentTodoRow(props: HappyAgentTodoRowProps) {
    const heading = props.heading;
    const words = t().surfaces.todo.row;
    return (
        <div
            className="happy-agent-todo-row"
            data-completed={props.completed ? "" : undefined}
            data-editing={props.editing !== undefined ? "" : undefined}
            data-happy-desktop-ui="happy-agent-todo-row"
            data-kind={heading === undefined ? "todo" : "heading"}
            data-read-only={props.readOnly ? "" : undefined}
        >
            {heading === undefined && !props.readOnly ? (
                <span className="happy-agent-todo-row__check" {...REORDERING_LIST_STATIC}>
                    <Checkbox
                        aria-label={
                            props.completed
                                ? words.markNotDone({ text: props.text })
                                : words.markDone({ text: props.text })
                        }
                        checked={props.completed}
                        onChange={props.onCompletedChange}
                    />
                </span>
            ) : null}
            {props.editing !== undefined ? (
                <input
                    {...REORDERING_LIST_STATIC}
                    aria-label={words.textLabel}
                    autoFocus
                    className="happy-agent-todo-row__field"
                    maxLength={TEXT_LIMIT}
                    onBlur={props.onEditCommit}
                    onChange={(event) => props.onEditTextChange(event.currentTarget.value)}
                    onFocus={(event) => event.currentTarget.select()}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            props.onEditCommit();
                        } else if (event.key === "Escape") {
                            event.preventDefault();
                            event.stopPropagation();
                            props.onEditCancel();
                        }
                    }}
                    type="text"
                    value={props.editing}
                />
            ) : props.readOnly ? (
                heading === undefined ? (
                    <span className="happy-agent-todo-row__text" title={props.text}>
                        {props.text}
                    </span>
                ) : (
                    <h2 className="happy-agent-todo-row__heading">
                        <span className="happy-agent-todo-row__heading-label" title={heading}>
                            {heading}
                        </span>
                    </h2>
                )
            ) : heading === undefined ? (
                <button
                    className="happy-agent-todo-row__text"
                    onClick={props.onEditStart}
                    title={props.text}
                    type="button"
                >
                    {props.text}
                </button>
            ) : (
                <h2 className="happy-agent-todo-row__heading">
                    <button
                        className="happy-agent-todo-row__heading-label"
                        onClick={props.onEditStart}
                        title={heading}
                        type="button"
                    >
                        {heading}
                    </button>
                </h2>
            )}
            {props.author && heading === undefined ? (
                // Part of the body, so a press on the face drags the row like
                // a press anywhere else on it.
                <Tooltip
                    className="happy-agent-todo-row__author"
                    label={words.addedBy({ name: props.author.name })}
                    placement="top"
                >
                    <PersonOpenButton
                        {...REORDERING_LIST_STATIC}
                        name={props.author.name}
                        userId={props.author.userId}
                    >
                        <Avatar
                            aria-label={words.addedBy({ name: props.author.name })}
                            imageUrl={props.author.photo?.url}
                            initials={initialsOf(props.author.name)}
                            size="xs"
                        />
                    </PersonOpenButton>
                </Tooltip>
            ) : null}
            {props.readOnly ? null : (
                <Button
                    {...REORDERING_LIST_STATIC}
                    aria-label={
                        heading === undefined
                            ? words.delete({ text: props.text })
                            : words.deleteHeading({ heading })
                    }
                    className="happy-agent-todo-row__delete"
                    icon="trash"
                    iconOnly
                    onClick={props.onDelete}
                    size="small"
                    variant="ghost"
                />
            )}
        </div>
    );
}
