import { t } from "happy-desktop-i18n";
import type {
    HappyAgentProjectTask,
    HappyAgentProjectTaskAutonomy,
    HappyAgentProjectTaskPriority,
    HappyAgentProjectTaskStatus,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import type { MenuItem } from "../../Menu";
import { Ionicon, type IoniconName } from "../../vectorIcons/VectorIcon";

/** Someone in the project, as its tasks draw them. */
export interface ProjectTaskPerson {
    readonly userId: string;
    readonly name: string;
    readonly initials: string;
    readonly seed: string;
    readonly imageUrl?: string;
}

/** A thread of the project, as its tasks name it. */
export interface ProjectTaskThread {
    readonly agentId: string;
    readonly title: string;
    readonly running: boolean;
}

/** What the window around a project's tasks says of whom and what they name. */
export interface ProjectTaskHost {
    readonly viewerId: string | undefined;
    /** Everyone a task may be given to, in the order to list them. */
    readonly members: readonly ProjectTaskPerson[];
    /** Someone by user ID, still a member or not; absent for one this window does not know. */
    readonly person: (userId: string) => ProjectTaskPerson | undefined;
    /** The threads a task may be given, in the order to list them. */
    readonly threads: readonly ProjectTaskThread[];
    readonly onThreadOpen: (agentId: string) => void;
}

export const projectTaskPersonName = (host: ProjectTaskHost, userId: string): string =>
    userId === host.viewerId
        ? t().projectTasks.you
        : host.person(userId)?.name || t().projectTasks.someone;

/** On whom and for what a task waits, in one line. */
export function projectTaskWaitingText(host: ProjectTaskHost, task: HappyAgentProjectTask): string {
    const { waitingFor, waitingOnUserId } = task;
    if (waitingOnUserId === null) return waitingFor ?? "";
    const name = projectTaskPersonName(host, waitingOnUserId);
    return waitingFor === null ? name : t().projectTasks.waitingOnFor({ name, what: waitingFor });
}

/* ---- Marks ---------------------------------------------------------------- */

/** Each status has a shape of its own, so it is told without its colour. */
const STATUS_GLYPH: Record<HappyAgentProjectTaskStatus, IoniconName> = {
    todo: "ellipse-outline",
    in_progress: "contrast-outline",
    waiting: "pause-circle",
    done: "checkmark-circle",
};
const PRIORITY_GLYPH: Record<HappyAgentProjectTaskPriority, IoniconName> = {
    urgent: "alert-circle",
    high: "arrow-up-outline",
    medium: "remove-outline",
    low: "arrow-down-outline",
};
const AUTONOMY_GLYPH: Record<HappyAgentProjectTaskAutonomy, IoniconName> = {
    ask_first: "hand-left-outline",
    review: "eye-outline",
    full: "flash-outline",
};

export function ProjectTaskStatusGlyph(props: { status: HappyAgentProjectTaskStatus }) {
    return (
        <span aria-hidden="true" className="happy-project-task-glyph" data-status={props.status}>
            <Ionicon name={STATUS_GLYPH[props.status]} size={16} />
        </span>
    );
}

export function ProjectTaskPriorityGlyph(props: { priority: HappyAgentProjectTaskPriority }) {
    return (
        <span
            aria-hidden="true"
            className="happy-project-task-glyph"
            data-priority={props.priority}
        >
            <Ionicon name={PRIORITY_GLYPH[props.priority]} size={14} />
        </span>
    );
}

export function ProjectTaskAutonomyGlyph(props: { autonomy: HappyAgentProjectTaskAutonomy }) {
    return (
        <span aria-hidden="true" className="happy-project-task-glyph">
            <Ionicon name={AUTONOMY_GLYPH[props.autonomy]} size={14} />
        </span>
    );
}

/** A person's face, or an empty place for one where a task is nobody's. */
export function ProjectTaskFace(props: { host: ProjectTaskHost; userId: string | null }) {
    const person = props.userId === null ? undefined : props.host.person(props.userId);
    return props.userId === null ? (
        <span aria-hidden="true" className="happy-project-task-glyph">
            <Ionicon name="person-circle-outline" size={20} />
        </span>
    ) : (
        <Avatar
            aria-hidden="true"
            initials={person?.initials ?? ""}
            placeholderSeed={person?.seed ?? props.userId}
            size="xs"
            {...(person?.imageUrl === undefined ? {} : { imageUrl: person.imageUrl })}
        />
    );
}

/* ---- Menus ---------------------------------------------------------------- */

const STATUSES: readonly HappyAgentProjectTaskStatus[] = ["todo", "in_progress", "waiting", "done"];
const PRIORITIES: readonly HappyAgentProjectTaskPriority[] = ["urgent", "high", "medium", "low"];
const AUTONOMIES: readonly HappyAgentProjectTaskAutonomy[] = ["ask_first", "review", "full"];

const choices = <Id extends string>(
    ids: readonly Id[],
    label: (id: Id) => string,
    current: Id,
): MenuItem[] => ids.map((id) => ({ kind: "item", id, label: label(id), checked: id === current }));

export const projectTaskStatusItems = (current: HappyAgentProjectTaskStatus): MenuItem[] =>
    choices(STATUSES, (status) => t().projectTasks.status({ status }), current);

export const projectTaskPriorityItems = (current: HappyAgentProjectTaskPriority): MenuItem[] =>
    choices(PRIORITIES, (priority) => t().projectTasks.priority({ priority }), current);

export const projectTaskAutonomyItems = (current: HappyAgentProjectTaskAutonomy): MenuItem[] =>
    choices(AUTONOMIES, (autonomy) => t().projectTasks.autonomy({ autonomy }), current);

/** The choice a menu's row stands for; undefined for any other row. */
export const projectTaskStatusOf = (id: string): HappyAgentProjectTaskStatus | undefined =>
    STATUSES.find((status) => status === id);
export const projectTaskPriorityOf = (id: string): HappyAgentProjectTaskPriority | undefined =>
    PRIORITIES.find((priority) => priority === id);
export const projectTaskAutonomyOf = (id: string): HappyAgentProjectTaskAutonomy | undefined =>
    AUTONOMIES.find((autonomy) => autonomy === id);

const NONE = "none";
const ONE = "one:";

/** Everyone in the project by their face, then nobody. */
export function projectTaskPeopleItems(host: ProjectTaskHost): MenuItem[] {
    return [
        ...host.members.map(
            ({ userId, initials, seed, imageUrl }): MenuItem => ({
                kind: "item",
                id: `${ONE}${userId}`,
                label: projectTaskPersonName(host, userId),
                person: { initials, seed, ...(imageUrl === undefined ? {} : { imageUrl }) },
            }),
        ),
        { kind: "separator" },
        { kind: "item", id: NONE, label: t().projectTasks.nobody },
    ];
}

export function projectTaskThreadItems(host: ProjectTaskHost, current: string | null): MenuItem[] {
    return [
        ...host.threads.map(
            ({ agentId, title }): MenuItem => ({
                kind: "item",
                id: `${ONE}${agentId}`,
                label: title,
                checked: agentId === current,
            }),
        ),
        ...(host.threads.length > 0 ? [{ kind: "separator" } as const] : []),
        { kind: "item", id: NONE, label: t().projectTasks.noThread, checked: current === null },
    ];
}

/** Whom or what a row of either menu names; `null` for none. */
export const projectTaskNamed = (id: string): string | null =>
    id.startsWith(ONE) ? id.slice(ONE.length) : null;
