import { useSyncExternalStore } from "react";
import {
    happyAgentTeamProjectThreads,
    type HappyAgentProjectTasksStore,
} from "happy-desktop-state";
import { HappyAgentProjectTasksPage, type ProjectTaskHost } from "happy-desktop-ui";
import { teamProjectFaceOf, type TeamProjectView } from "../teamProjects";

/** A project's task list, read and followed while it is on screen. */
export function HappyAgentProjectTasksSurface(props: {
    readonly tasks: HappyAgentProjectTasksStore;
    readonly view: TeamProjectView;
    readonly onThreadOpen: (agentId: string) => void;
}) {
    const { tasks, view } = props;
    const list = useSyncExternalStore(tasks.subscribe, tasks.get, tasks.get);
    const person: ProjectTaskHost["person"] = (userId) => {
        const face = teamProjectFaceOf(userId, view.people, view.task);
        return face.name === "" ? undefined : { userId, ...face };
    };
    return (
        <HappyAgentProjectTasksPage
            actions={tasks}
            data-testid="project-tasks-page"
            host={{
                viewerId: view.viewerId,
                members: (view.project?.members ?? []).map(({ userId }) => ({
                    userId,
                    ...teamProjectFaceOf(userId, view.people, view.task),
                })),
                person,
                threads: happyAgentTeamProjectThreads(view.task).map(({ conversation }) => ({
                    agentId: conversation.id,
                    title: conversation.title ?? "",
                    running: conversation.activity === "running",
                })),
                onThreadOpen: props.onThreadOpen,
            }}
            list={list}
            readOnly={view.task.canEdit === false || view.task.archived}
        />
    );
}
