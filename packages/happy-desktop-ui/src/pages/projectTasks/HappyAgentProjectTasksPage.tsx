import type { CSSProperties } from "react";
import { formatNumber, t } from "happy-desktop-i18n";
import type {
    HappyAgentProjectTask,
    HappyAgentProjectTaskStatus,
    HappyAgentProjectTasksSnapshot,
    HappyAgentProjectTasksStore,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ReorderingList } from "../../ReorderingList";
import { ScrollArea } from "../../Scrollbar";
import { TextField } from "../../TextField";
import { ProjectTaskDialog } from "./ProjectTaskDialog";
import { ProjectTaskRow } from "./ProjectTaskRow";
import type { ProjectTaskHost } from "./projectTaskPresentation";

/** Every row of a section is as tall as the next, which is what lets a drag place rows by slot. */
const ROW_HEIGHT = 40;
/** A section whose rows say a second thing under the title. */
const ROW_HEIGHT_NOTED = 52;

export interface HappyAgentProjectTasksPageProps {
    /** The list as its store holds it, with this window's own changes applied. */
    readonly list: HappyAgentProjectTasksSnapshot;
    /** The store itself: one object for the page's life, so a row is drawn again only when it changed. */
    readonly actions: HappyAgentProjectTasksStore;
    readonly host: ProjectTaskHost;
    /** The reader may only look: no field, menu, drag or delete. */
    readonly readOnly?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentProjectTasksPage — the task list of a project, as a page beside its
 * people's conversations: a field that adds a task, then the tasks by how they
 * stand, what is being worked on first, then what waits and on whom, what is
 * to build, and the done ones folded away. Everyone in the project shares the
 * one order, and a task is dragged among those of its own status.
 *
 * The three sections stand whether or not anything is in them, so a task that
 * moves between them only changes their heights, which glide.
 */
export function HappyAgentProjectTasksPage(props: HappyAgentProjectTasksPageProps) {
    const { actions, host, list } = props;
    const readOnly = props.readOnly === true;
    const words = t().projectTasks;
    const empty =
        list.inProgress.length + list.waiting.length + list.todo.length + list.done.length === 0;
    const row = (task: HappyAgentProjectTask) => (
        <ProjectTaskRow actions={actions} host={host} readOnly={readOnly} task={task} />
    );
    const section = (
        status: Exclude<HappyAgentProjectTaskStatus, "done">,
        tasks: readonly HappyAgentProjectTask[],
    ) => (
        <section className="happy-project-tasks__section" data-status={status}>
            <h2 className="happy-project-tasks__heading">
                {words.status({ status })}
                <span className="happy-project-tasks__count">{formatNumber(tasks.length)}</span>
            </h2>
            <ReorderingList
                aria-label={words.status({ status })}
                data-testid={`project-tasks-${status}`}
                gap={0}
                itemHeight={status === "todo" ? ROW_HEIGHT : ROW_HEIGHT_NOTED}
                itemKey={(task) => task.id}
                items={tasks}
                {...(readOnly ? {} : { onMove: actions.taskMove, onMoveEnd: actions.taskMoveEnd })}
                renderItem={row}
            />
        </section>
    );
    return (
        <div
            className={["happy-project-tasks", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="project-tasks"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ScrollArea
                className="happy-project-tasks__scroll"
                viewportClassName="happy-project-tasks__scroll-viewport"
            >
                <div className="happy-project-tasks__content">
                    {readOnly ? null : (
                        <TextField
                            aria-label={words.add}
                            className="happy-project-tasks__add"
                            data-testid="project-tasks-add"
                            fullWidth
                            leadingIcon="plus"
                            onSubmit={actions.draftSubmit}
                            onValueChange={actions.draftUpdate}
                            placeholder={words.add}
                            size="large"
                            value={list.draft}
                        />
                    )}
                    {list.status === "loading" && empty ? null : empty ? (
                        <EmptyState
                            className="happy-project-tasks__empty"
                            description={readOnly ? words.emptyReadOnly : words.emptyBody}
                            icon="tasks"
                            size="panel"
                            title={words.empty}
                        />
                    ) : (
                        <>
                            {section("in_progress", list.inProgress)}
                            {section("waiting", list.waiting)}
                            {section("todo", list.todo)}
                            {list.done.length === 0 ? null : (
                                <section
                                    className="happy-project-tasks__section"
                                    data-status="done"
                                >
                                    <button
                                        aria-expanded={list.doneShown}
                                        className="happy-project-tasks__heading"
                                        data-testid="project-tasks-done-toggle"
                                        onClick={() => actions.doneShownUpdate(!list.doneShown)}
                                        type="button"
                                    >
                                        {words.status({ status: "done" })}
                                        <span className="happy-project-tasks__count">
                                            {formatNumber(list.done.length)}
                                            {list.doneMore ? "+" : ""}
                                        </span>
                                        <Icon
                                            name={list.doneShown ? "chevron-down" : "chevron-right"}
                                            size={14}
                                        />
                                    </button>
                                    {list.doneShown ? (
                                        <ReorderingList
                                            aria-label={words.status({ status: "done" })}
                                            footer={
                                                list.doneMore ? (
                                                    <div className="happy-project-tasks__more">
                                                        <Button
                                                            loading={list.doneReading}
                                                            onClick={actions.doneMoreRead}
                                                            size="small"
                                                            variant="ghost"
                                                        >
                                                            {words.moreDone}
                                                        </Button>
                                                    </div>
                                                ) : null
                                            }
                                            gap={0}
                                            itemHeight={ROW_HEIGHT}
                                            itemKey={(task) => task.id}
                                            items={list.done}
                                            renderItem={row}
                                        />
                                    ) : null}
                                </section>
                            )}
                        </>
                    )}
                </div>
            </ScrollArea>
            {list.failure === undefined ? null : (
                <div className="happy-project-tasks__failure">
                    <Banner onDismiss={actions.failureDismiss} title={words.failed} tone="danger">
                        {list.failure.message}
                    </Banner>
                </div>
            )}
            {list.opened === undefined ? null : (
                <ModalOverlay onDismiss={actions.taskClose}>
                    <ProjectTaskDialog
                        actions={actions}
                        host={host}
                        opened={list.opened}
                        readOnly={readOnly}
                    />
                </ModalOverlay>
            )}
            {list.deletion === undefined ? null : (
                <ModalOverlay onDismiss={actions.deletionCancel}>
                    <Modal
                        footer={
                            <>
                                <Button onClick={actions.deletionCancel} variant="secondary">
                                    {t().common.action.cancel}
                                </Button>
                                <Button onClick={actions.deletionConfirm} variant="danger">
                                    {words.deleteConfirm}
                                </Button>
                            </>
                        }
                        onClose={actions.deletionCancel}
                        size="small"
                        title={words.deleteTitle({ title: list.deletion.title })}
                        tone="danger"
                    >
                        {words.deleteBody}
                    </Modal>
                </ModalOverlay>
            )}
        </div>
    );
}
