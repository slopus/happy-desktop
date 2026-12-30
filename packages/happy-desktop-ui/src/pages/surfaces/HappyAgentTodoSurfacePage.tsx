import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import {
    happyAgentTodoHeading,
    type HappyAgentSurfaceActiveTodo,
    type HappyAgentSurfaceCompletedTodo,
    type HappyAgentSurfaceTodoId,
    type HappyAgentSurfacePerson,
    type HappyAgentTodoListSnapshot,
} from "happy-desktop-state";
import { Icon } from "../../Icon";
import { ReorderingList } from "../../ReorderingList";
import { ScrollArea } from "../../Scrollbar";
import { TextField } from "../../TextField";
import { HappyAgentTodoRow } from "./HappyAgentTodoRow";
import type { HappyAgentSurfacePersonView } from "./surfacePresentation";
import { t } from "happy-desktop-i18n";

/**
 * Who wrote a todo, as its row shows them. A todo that credits nobody shows no
 * face, and nor does one whose author has not been read yet, so a face never
 * changes from a placeholder to the person.
 */
function authorOf(
    person: HappyAgentSurfacePerson | undefined,
    todo: HappyAgentSurfaceActiveTodo | HappyAgentSurfaceCompletedTodo,
): { author?: HappyAgentSurfacePersonView } {
    if (person === undefined) return {};
    return {
        author: {
            name: person.name ?? t().surfaces.messaging.someone,
            ...(person.photo ? { photo: person.photo } : {}),
            ...(todo.authorUserId === null ? {} : { userId: todo.authorUserId }),
        },
    };
}

function headingOf(text: string): { heading?: string } {
    const heading = happyAgentTodoHeading(text);
    return heading === undefined ? {} : { heading };
}

/** Every todo row is this tall, which is what lets a drag place rows by slot. */
const ROW_HEIGHT = 40;
const ROW_GAP = 4;

export interface HappyAgentTodoSurfacePageProps {
    /** The list as its store holds it, with this window's own changes applied. */
    list: HappyAgentTodoListSnapshot;
    /** The reader may only look at the list: no field, checkbox, drag, edit or delete. */
    readOnly?: boolean;
    onDraftChange: (text: string) => void;
    onDraftSubmit: () => void;
    onTodoCompletedChange: (todoId: HappyAgentSurfaceTodoId, completed: boolean) => void;
    /** An active todo was dragged across a slot; called for every slot it crosses. */
    onTodoMove: (todoId: HappyAgentSurfaceTodoId, toIndex: number) => void;
    onTodoDelete: (todoId: HappyAgentSurfaceTodoId) => void;
    onTodoEditStart: (todoId: HappyAgentSurfaceTodoId) => void;
    onTodoEditTextChange: (text: string) => void;
    onTodoEditCommit: () => void;
    onTodoEditCancel: () => void;
    onCompletedShownChange: (shown: boolean) => void;
    /**
     * Makes the add field the window's place to type, as a chat's composer is:
     * the caret is in it when the list opens, and a character typed while no
     * other control wants it lands in it. Give it to the one list on screen.
     */
    focusOnType?: boolean;
    /**
     * What the cards lie on: the list's own picture, as an artifact's does, or
     * the wallpaper of a chat among people. Defaults to the picture.
     */
    backdrop?: "picture" | "wallpaper";
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** What a row reports. One object for the page's life, so it never draws a row again. */
type TodoActions = Pick<
    HappyAgentTodoSurfacePageProps,
    | "onTodoCompletedChange"
    | "onTodoDelete"
    | "onTodoEditCancel"
    | "onTodoEditCommit"
    | "onTodoEditStart"
    | "onTodoEditTextChange"
>;

/**
 * One todo's row, drawn again only when its own props change: a drag renders
 * the list for each slot it crosses, and a long list may not draw every row then.
 */
const TodoEntry = memo(function TodoEntry(props: {
    readonly todo: HappyAgentSurfaceActiveTodo | HappyAgentSurfaceCompletedTodo;
    readonly person: HappyAgentSurfacePerson | undefined;
    readonly editing: string | undefined;
    readonly readOnly: boolean;
    readonly actions: TodoActions;
}) {
    const { actions, todo } = props;
    return (
        <HappyAgentTodoRow
            {...authorOf(props.person, todo)}
            {...headingOf(todo.text)}
            completed={todo.status === "completed"}
            editing={props.editing}
            onCompletedChange={(completed) => actions.onTodoCompletedChange(todo.id, completed)}
            onDelete={() => actions.onTodoDelete(todo.id)}
            onEditCancel={actions.onTodoEditCancel}
            onEditCommit={actions.onTodoEditCommit}
            onEditStart={() => actions.onTodoEditStart(todo.id)}
            onEditTextChange={actions.onTodoEditTextChange}
            {...(props.readOnly ? { readOnly: true } : {})}
            text={todo.text}
        />
    );
});

/**
 * HappyAgentTodoSurfacePage — one shared todo list, as a todo list artifact's
 * content under the artifact viewer's header: a field that
 * adds to the top of the list, the active todos in the order everyone in the
 * list shares, and the completed ones folded away beneath them. The list is
 * one centred column of cards laid over the list's `backdrop`.
 *
 * It never stands in for the list with a loader or an error: it shows what is
 * held, every change applies at once, and the store carries changes to the
 * Happy Agent in the background, again until they arrive.
 *
 * Only an active todo can be dragged, and only among the active todos; a drag
 * is held inside that list, so it can never land among the completed ones or
 * on the controls below it. Completed todos are listed newest completion first
 * and never move. Checking a todo off fades it out of the active list, and
 * unchecking one puts it back at the end.
 */
export function HappyAgentTodoSurfacePage(props: HappyAgentTodoSurfacePageProps) {
    const list = props.list;
    const readOnly = props.readOnly === true;
    const editing = list.editing;
    const latest = useRef<TodoActions>(props);
    // eslint-disable-next-line happy-react/no-layout-effect -- the rows' stable actions must reach this render's callbacks before any input does
    useLayoutEffect(() => {
        latest.current = props;
    });
    const [actions] = useState(
        (): TodoActions => ({
            onTodoCompletedChange: (id, completed) =>
                latest.current.onTodoCompletedChange(id, completed),
            onTodoDelete: (id) => latest.current.onTodoDelete(id),
            onTodoEditCancel: () => latest.current.onTodoEditCancel(),
            onTodoEditCommit: () => latest.current.onTodoEditCommit(),
            onTodoEditStart: (id) => latest.current.onTodoEditStart(id),
            onTodoEditTextChange: (text) => latest.current.onTodoEditTextChange(text),
        }),
    );
    const row = (todo: HappyAgentSurfaceActiveTodo | HappyAgentSurfaceCompletedTodo) => (
        <TodoEntry
            actions={actions}
            editing={!readOnly && editing?.todoId === todo.id ? editing.text : undefined}
            person={todo.authorUserId === null ? undefined : list.authors.get(todo.authorUserId)}
            readOnly={readOnly}
            todo={todo}
        />
    );
    const wallpaper = props.backdrop === "wallpaper";
    const completedCount = list.completed.length;
    const words = t().surfaces.todo;
    const completed =
        completedCount === 0 ? null : (
            <div
                className="happy-agent-todo-surface__completed"
                data-happy-desktop-ui="happy-agent-todo-surface-completed"
            >
                <button
                    aria-expanded={list.completedShown}
                    className="happy-agent-todo-surface__completed-toggle"
                    data-testid="happy-agent-todo-completed-toggle"
                    onClick={() => props.onCompletedShownChange(!list.completedShown)}
                    type="button"
                >
                    <Icon name={list.completedShown ? "chevron-down" : "chevron-right"} size={14} />
                    {list.completedShown
                        ? words.hideCompleted({ count: completedCount })
                        : words.showCompleted({ count: completedCount })}
                </button>
                {list.completedShown ? (
                    <ReorderingList
                        aria-label={words.completedLabel}
                        data-testid="happy-agent-todo-completed-list"
                        gap={ROW_GAP}
                        itemHeight={ROW_HEIGHT}
                        itemKey={(todo) => todo.id}
                        items={list.completed}
                        renderItem={row}
                    />
                ) : null}
            </div>
        );
    return (
        <div
            className={[
                "happy-agent-todo-surface",
                wallpaper ? "happy-chat-wallpaper" : undefined,
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-backdrop={wallpaper ? "wallpaper" : undefined}
            data-happy-desktop-ui="happy-agent-todo-surface"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ScrollArea
                className="happy-agent-todo-surface__scroll"
                data-happy-desktop-ui="happy-agent-todo-surface-scroll"
                viewportClassName="happy-agent-todo-surface__scroll-viewport"
            >
                <div className="happy-agent-todo-surface__content">
                    {readOnly ? null : (
                        <TextField
                            aria-label={words.add}
                            className="happy-agent-todo-surface__add"
                            data-testid="happy-agent-todo-add"
                            {...(props.focusOnType
                                ? { focusKey: list.surfaceId, focusOnType: true }
                                : {})}
                            fullWidth
                            leadingIcon="plus"
                            onSubmit={props.onDraftSubmit}
                            onValueChange={props.onDraftChange}
                            placeholder={words.add}
                            size="large"
                            value={list.draft}
                        />
                    )}
                    {list.status === "ready" && list.active.length === 0 && completedCount === 0 ? (
                        <p className="happy-agent-todo-surface__empty">
                            {readOnly ? words.emptyReadOnly : words.empty}
                        </p>
                    ) : null}
                    <ReorderingList
                        aria-label={words.listLabel}
                        className="happy-agent-todo-surface__list"
                        data-testid="happy-agent-todo-list"
                        footer={completed}
                        gap={ROW_GAP}
                        itemHeight={ROW_HEIGHT}
                        itemKey={(todo) => todo.id}
                        items={list.active}
                        {...(readOnly
                            ? {}
                            : {
                                  onMove: (key: string, toIndex: number) => {
                                      const todo = list.active.find((entry) => entry.id === key);
                                      if (todo) props.onTodoMove(todo.id, toIndex);
                                  },
                              })}
                        renderItem={row}
                    />
                </div>
            </ScrollArea>
        </div>
    );
}
