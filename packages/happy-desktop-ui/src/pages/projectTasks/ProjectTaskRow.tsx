import { memo } from "react";
import { t } from "happy-desktop-i18n";
import type { HappyAgentProjectTask, HappyAgentProjectTasksStore } from "happy-desktop-state";
import { MenuButton } from "../../MenuButton";
import { REORDERING_LIST_STATIC } from "../../ReorderingList";
import {
    ProjectTaskAutonomyGlyph,
    ProjectTaskFace,
    ProjectTaskPriorityGlyph,
    ProjectTaskStatusGlyph,
    projectTaskAutonomyItems,
    projectTaskAutonomyOf,
    projectTaskNamed,
    projectTaskPeopleItems,
    projectTaskPersonName,
    projectTaskPriorityItems,
    projectTaskPriorityOf,
    projectTaskStatusItems,
    projectTaskStatusOf,
    projectTaskWaitingText,
    type ProjectTaskHost,
} from "./projectTaskPresentation";

/** What is under the title: what it waits for, or the thread at work on it. */
function second(host: ProjectTaskHost, task: HappyAgentProjectTask) {
    if (task.status === "waiting")
        return (
            <span
                className="happy-project-task-row__note"
                data-mine={task.waitingOnUserId === host.viewerId ? "" : undefined}
            >
                {projectTaskWaitingText(host, task)}
            </span>
        );
    if (task.status !== "in_progress") return null;
    const thread = host.threads.find((entry) => entry.agentId === task.threadAgentId);
    return (
        <span className="happy-project-task-row__note">
            {thread?.title ?? t().projectTasks.noThread}
        </span>
    );
}

/**
 * One task of a project's list. Its status, priority, autonomy and person are
 * each a menu in a column of its own, the same in every row, and the rest of
 * the row opens it. Without `actions` it is only shown.
 */
export const ProjectTaskRow = memo(function ProjectTaskRow(props: {
    readonly task: HappyAgentProjectTask;
    readonly host: ProjectTaskHost;
    readonly actions: HappyAgentProjectTasksStore;
    readonly readOnly: boolean;
}) {
    const { actions, host, readOnly, task } = props;
    const words = t().projectTasks;
    const { title } = task;
    const status = words.status({ status: task.status });
    const priority = words.priority({ priority: task.priority });
    const autonomy = words.autonomy({ autonomy: task.autonomy });
    const person =
        task.forUserId === null ? words.nobody : projectTaskPersonName(host, task.forUserId);
    return (
        <div
            className="happy-project-task-row"
            data-happy-desktop-ui="project-task-row"
            data-status={task.status}
        >
            <span {...REORDERING_LIST_STATIC}>
                <MenuButton
                    disabled={readOnly}
                    glyph={<ProjectTaskStatusGlyph status={task.status} />}
                    icon="tasks"
                    items={() => projectTaskStatusItems(task.status)}
                    label={words.statusOf({ title, status })}
                    onSelect={(id) => {
                        const next = projectTaskStatusOf(id);
                        if (next) actions.statusUpdate(task.id, next);
                    }}
                    overlay
                />
            </span>
            <button
                className="happy-project-task-row__open"
                onClick={() => actions.taskOpen(task.id)}
                type="button"
            >
                <span className="happy-project-task-row__title">{title}</span>
                {second(host, task)}
            </button>
            <span className="happy-project-task-row__autonomy" {...REORDERING_LIST_STATIC}>
                <MenuButton
                    align="end"
                    disabled={readOnly}
                    glyph={<ProjectTaskAutonomyGlyph autonomy={task.autonomy} />}
                    icon="eye"
                    items={() => projectTaskAutonomyItems(task.autonomy)}
                    label={words.autonomyOf({ title, autonomy })}
                    onSelect={(id) => {
                        const next = projectTaskAutonomyOf(id);
                        if (next) actions.autonomyUpdate(task.id, next);
                    }}
                    overlay
                    text={autonomy}
                />
            </span>
            <span className="happy-project-task-row__priority" {...REORDERING_LIST_STATIC}>
                <MenuButton
                    align="end"
                    disabled={readOnly}
                    glyph={<ProjectTaskPriorityGlyph priority={task.priority} />}
                    icon="more"
                    items={() => projectTaskPriorityItems(task.priority)}
                    label={words.priorityOf({ title, priority })}
                    onSelect={(id) => {
                        const next = projectTaskPriorityOf(id);
                        if (next) actions.priorityUpdate(task.id, next);
                    }}
                    overlay
                    text={priority}
                />
            </span>
            <span {...REORDERING_LIST_STATIC}>
                <MenuButton
                    align="end"
                    disabled={readOnly}
                    glyph={<ProjectTaskFace host={host} userId={task.forUserId} />}
                    icon="more"
                    items={() => projectTaskPeopleItems(host)}
                    label={words.forOf({ title, name: person })}
                    onSelect={(id) => actions.forUserUpdate(task.id, projectTaskNamed(id))}
                    overlay
                />
            </span>
        </div>
    );
});
