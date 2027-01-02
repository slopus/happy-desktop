import type { ReactNode } from "react";
import { formatDate, t } from "happy-desktop-i18n";
import type { HappyAgentProjectTaskOpened, HappyAgentProjectTasksStore } from "happy-desktop-state";
import { Button } from "../../Button";
import { MenuButton } from "../../MenuButton";
import { Modal } from "../../Modal";
import { TextField } from "../../TextField";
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
    projectTaskThreadItems,
    type ProjectTaskHost,
} from "./projectTaskPresentation";

export interface ProjectTaskDialogProps {
    readonly opened: HappyAgentProjectTaskOpened;
    readonly host: ProjectTaskHost;
    readonly actions: HappyAgentProjectTasksStore;
    readonly readOnly?: boolean;
}

/** One property: its name on the leading column, what it is beside it. */
function Property(props: { label: string; hint?: string; children: ReactNode }) {
    return (
        <div className="happy-project-task__property">
            <span className="happy-project-task__label">{props.label}</span>
            <div className="happy-project-task__value">
                {props.children}
                {props.hint === undefined ? null : (
                    <p className="happy-project-task__hint">{props.hint}</p>
                )}
            </div>
        </div>
    );
}

/** What somebody else wrote over the text being written here, and which to keep. */
function Conflict(props: Pick<ProjectTaskDialogProps, "opened" | "host" | "actions">) {
    const { conflict } = props.opened;
    if (conflict === undefined) return null;
    const words = t().projectTasks;
    const { byUserId, field, theirs } = conflict;
    return (
        <div className="happy-project-task__conflict" role="alert">
            <p className="happy-project-task__hint">
                {byUserId === null
                    ? words.conflict({ field })
                    : words.conflictBy({
                          field,
                          name: projectTaskPersonName(props.host, byUserId),
                      })}
            </p>
            <p className="happy-project-task__theirs">{theirs}</p>
            <div className="happy-project-task__answers">
                <Button onClick={props.actions.conflictTheirsTake} size="small" variant="secondary">
                    {words.useTheirs}
                </Button>
                <Button onClick={props.actions.conflictMineKeep} size="small" variant="primary">
                    {words.keepMine}
                </Button>
            </div>
        </div>
    );
}

/**
 * ProjectTaskDialog — one task of a project, opened from the list: its title,
 * all that is set of it, and its details. What is chosen applies at once; a
 * text is kept when its field is left or the dialog closes.
 */
export function ProjectTaskDialog(props: ProjectTaskDialogProps) {
    const { actions, host, opened } = props;
    const { task } = opened;
    const readOnly = props.readOnly === true;
    const words = t().projectTasks;
    const status = opened.waitingUnsaid ? "waiting" : task.status;
    const waiting = status === "waiting";
    const thread = host.threads.find((entry) => entry.agentId === task.threadAgentId);
    const face = (userId: string | null): string =>
        userId === null ? words.nobody : projectTaskPersonName(host, userId);
    const date = formatDate(task.createdAt, { dateStyle: "medium" });
    const author = task.createdBy.userId;
    const added =
        author === null
            ? ""
            : author === host.viewerId && task.createdBy.agentId === null
              ? words.addedByYou({ date })
              : author === host.viewerId
                ? words.addedByYourAgent({ date })
                : task.createdBy.agentId === null
                  ? words.addedBy({ name: face(author), date })
                  : words.addedByAgent({ name: face(author), date });
    const pick = {
        overlay: true,
        disabled: readOnly,
        trailingIcon: "chevron-down",
        variant: "secondary",
    } as const;
    return (
        <Modal
            anchorHeight={700}
            data-testid="project-task-dialog"
            frame="anchored"
            onClose={actions.taskClose}
            size="large"
            title={words.one}
        >
            <div className="happy-project-task">
                <TextField
                    aria-label={words.field.title}
                    className="happy-project-task__title"
                    fullWidth
                    onBlur={actions.textCommit}
                    onSubmit={actions.textCommit}
                    onValueChange={actions.titleUpdate}
                    readOnly={readOnly}
                    size="large"
                    value={opened.title}
                />
                {opened.conflict?.field === "title" ? <Conflict {...props} /> : null}
                <div className="happy-project-task__properties">
                    <Property
                        label={words.field.status}
                        {...(opened.waitingUnsaid ? { hint: words.field.waitingHint } : {})}
                    >
                        <MenuButton
                            {...pick}
                            glyph={<ProjectTaskStatusGlyph status={status} />}
                            icon="tasks"
                            items={() => projectTaskStatusItems(status)}
                            label={words.field.status}
                            onSelect={(id) => {
                                const next = projectTaskStatusOf(id);
                                if (next) actions.statusUpdate(task.id, next);
                            }}
                            text={words.status({ status })}
                        />
                    </Property>
                    {waiting ? (
                        <>
                            <Property label={words.field.waitingOn}>
                                <MenuButton
                                    {...pick}
                                    glyph={
                                        <ProjectTaskFace
                                            host={host}
                                            userId={task.waitingOnUserId}
                                        />
                                    }
                                    icon="more"
                                    items={() => projectTaskPeopleItems(host)}
                                    label={words.field.waitingOn}
                                    onSelect={(id) => actions.waitingOnUpdate(projectTaskNamed(id))}
                                    text={face(task.waitingOnUserId)}
                                />
                            </Property>
                            <Property label={words.field.waitingFor}>
                                <TextField
                                    aria-label={words.field.waitingFor}
                                    fullWidth
                                    onBlur={actions.textCommit}
                                    onSubmit={actions.textCommit}
                                    onValueChange={actions.waitingForUpdate}
                                    placeholder={words.field.waitingForPlaceholder}
                                    readOnly={readOnly}
                                    size="small"
                                    value={opened.waitingFor}
                                />
                            </Property>
                        </>
                    ) : null}
                    <Property label={words.field.priority}>
                        <MenuButton
                            {...pick}
                            glyph={<ProjectTaskPriorityGlyph priority={task.priority} />}
                            icon="more"
                            items={() => projectTaskPriorityItems(task.priority)}
                            label={words.field.priority}
                            onSelect={(id) => {
                                const next = projectTaskPriorityOf(id);
                                if (next) actions.priorityUpdate(task.id, next);
                            }}
                            text={words.priority({ priority: task.priority })}
                        />
                    </Property>
                    <Property
                        hint={words.autonomyHint({ autonomy: task.autonomy })}
                        label={words.field.autonomy}
                    >
                        <MenuButton
                            {...pick}
                            glyph={<ProjectTaskAutonomyGlyph autonomy={task.autonomy} />}
                            icon="eye"
                            items={() => projectTaskAutonomyItems(task.autonomy)}
                            label={words.field.autonomy}
                            onSelect={(id) => {
                                const next = projectTaskAutonomyOf(id);
                                if (next) actions.autonomyUpdate(task.id, next);
                            }}
                            text={words.autonomy({ autonomy: task.autonomy })}
                        />
                    </Property>
                    <Property label={words.field.for}>
                        <MenuButton
                            {...pick}
                            glyph={<ProjectTaskFace host={host} userId={task.forUserId} />}
                            icon="more"
                            items={() => projectTaskPeopleItems(host)}
                            label={words.field.for}
                            onSelect={(id) => actions.forUserUpdate(task.id, projectTaskNamed(id))}
                            text={face(task.forUserId)}
                        />
                    </Property>
                    <Property label={words.field.thread}>
                        <div className="happy-project-task__thread">
                            <MenuButton
                                {...pick}
                                icon="chat"
                                items={() => projectTaskThreadItems(host, task.threadAgentId)}
                                label={words.field.thread}
                                menuMaxHeight={320}
                                onSelect={(id) =>
                                    actions.threadUpdate(task.id, projectTaskNamed(id))
                                }
                                text={thread?.title ?? words.noThread}
                            />
                            {thread === undefined ? null : (
                                <Button
                                    onClick={() => host.onThreadOpen(thread.agentId)}
                                    size="small"
                                    variant="ghost"
                                >
                                    {words.openThread}
                                </Button>
                            )}
                        </div>
                    </Property>
                </div>
                <TextField
                    fullWidth
                    label={words.field.details}
                    multiline
                    onBlur={actions.textCommit}
                    onValueChange={actions.detailsUpdate}
                    placeholder={words.field.detailsPlaceholder}
                    readOnly={readOnly}
                    rows={8}
                    value={opened.details}
                />
                {opened.conflict?.field === "details" ? <Conflict {...props} /> : null}
                <div className="happy-project-task__foot">
                    <p className="happy-project-task__hint">{added}</p>
                    {readOnly ? null : (
                        <Button
                            icon="trash"
                            onClick={() => actions.deletionOpen(task.id)}
                            size="small"
                            variant="ghost"
                        >
                            {words.delete}
                        </Button>
                    )}
                </div>
            </div>
        </Modal>
    );
}
