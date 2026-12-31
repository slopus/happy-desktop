import type { CSSProperties, ReactNode } from "react";
import type {
    HappyAgentBackgroundProcess,
    HappyAgentGoal,
    HappyAgentGoalStatus,
    SubagentSummary,
    HappyAgentTodo,
    HappyAgentTaskStatus,
} from "happy-desktop-state";
import { Button } from "./Button";
import { ChangeStats } from "./ChangeStats";
import { CompactActivityRow } from "./CompactActivityRow";
import { changeCountLabel } from "./countText";
import { DelegatedAgentActivity } from "./DelegatedAgentActivity";
import { Icon } from "./Icon";
import { ScrollArea } from "./Scrollbar";
import { t } from "happy-desktop-i18n";

/** Where a cloud conversation's shell, file and git tools run. */
export type HappyAgentActivityCompute =
    | { readonly kind: "none" }
    | {
          readonly kind: "computer";
          /** The computer's name. */
          readonly label: string;
          /** Absent until the server has said. */
          readonly online?: boolean;
      };

/**
 * A repository a cloud conversation's agent checked out, or is checking out. A
 * failed checkout is not listed: its failure is told on the tool call that ran it.
 */
export interface HappyAgentActivityRepository {
    readonly id: string;
    readonly name: string;
    readonly branch: string;
    readonly checkout: "pending" | "ready";
    /** The agent may read it but not push to it. */
    readonly readOnly?: boolean;
    /** Its row opens the repository's own dialog, through `onRepositoryOpen`. */
    readonly openable?: boolean;
    /** What the agent changed in it, once Git has counted; nothing changed draws no counts. */
    readonly changes?: {
        readonly files: number;
        readonly added: number;
        readonly deleted: number;
    };
}

export type HappyAgentActivityPanelProps = {
    /**
     * The computer the conversation's tools run on. Absent where the agent
     * does not join computers; `none` before it has joined one.
     */
    compute?: HappyAgentActivityCompute;
    /** The repositories the agent checked out, one row each. */
    repositories?: readonly HappyAgentActivityRepository[];
    /** Opens the computer's own dialog; absent, its row only reads. */
    onComputeOpen?: () => void;
    /** Opens an `openable` repository's own dialog, by its row's `id`. */
    onRepositoryOpen?: (id: string) => void;
    /**
     * What heads the panel: what can be started here, then what the chat
     * changed and published. Present, the panel is never empty.
     */
    leading?: ReactNode;
    /** The session's persistent goal, when one is set (`/goal`). */
    goal?: HappyAgentGoal;
    /** The session task list in display order (`/tasks`). */
    tasks: readonly HappyAgentTodo[];
    /** Delegated subagents for the live monitor (`/agents`). */
    subagents: readonly SubagentSummary[];
    /** Background terminals (`/ps`), running and exited. */
    backgroundProcesses: readonly HappyAgentBackgroundProcess[];
    /** Requests termination of one background terminal (`/stop`); omit to hide the control. */
    onBackgroundProcessStop?: (processId: number) => void;
    /** A new conversation starts with its own Finished disclosure folded. */
    finishedSessionId?: string;
    /** Requested only when the fold contains omitted terminal commands. */
    onFinishedOpen?: () => void;
    /** Opens one delegated child session through the owning workspace. */
    onSubagentSelect?: (sessionId: string) => void;
    /** Reference "now" (epoch millis) for computing subagent elapsed time. */
    now: number;
    /** `panel` fills and scrolls a side-panel tab; the default is inline content. */
    placement?: "content" | "panel";
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

function priorityOrdered<T>(items: readonly T[], priority: (item: T) => number): readonly T[] {
    return items
        .map((item, index) => ({ item, index }))
        .sort(
            (left, right) => priority(left.item) - priority(right.item) || left.index - right.index,
        )
        .map(({ item }) => item);
}

function taskPriority(task: HappyAgentTodo): number {
    return task.status === "in_progress" ? 0 : task.status === "pending" ? 1 : 2;
}

function subagentPriority(subagent: SubagentSummary): number {
    switch (subagent.status) {
        case "running":
            return 0;
        case "queued":
            return 1;
        case "idle":
            return 2;
        case "suspended":
            return 3;
        case "completed":
            return 4;
        case "aborted":
        case "error":
        case "archived":
            return 5;
    }
}

/** Newest first, by when it last moved; ties keep the order they arrived in. */
function newestFirst<T>(items: readonly T[], at: (item: T) => number): readonly T[] {
    return items
        .map((item, index) => ({ item, index }))
        .sort((left, right) => at(right.item) - at(left.item) || left.index - right.index)
        .map(({ item }) => item);
}

function processOutcome(process: HappyAgentBackgroundProcess): string {
    const words = t().conversation.activityPanel;
    if (process.status === "running") return words.running;
    if (process.lost) return words.resultUnknown;
    return process.exitCode === undefined
        ? words.ended
        : words.exit({ code: String(process.exitCode) });
}

/** A section's heading, for what a host leads the panel with. */
export function HappyAgentActivityHeading(props: { label: string }) {
    return <SectionHeading label={props.label} />;
}

function SectionHeading(props: { count?: number; label: string }) {
    return (
        <h3 className="happy-agent-activity__heading">
            <span
                className="happy-agent-activity__heading-label"
                data-happy-desktop-ui="happy-agent-activity-heading-label"
            >
                {props.label}
            </span>
            {props.count === undefined ? null : (
                <span className="happy-agent-activity__count">{props.count}</span>
            )}
        </h3>
    );
}

function GoalSection(props: { goal: HappyAgentGoal }) {
    const { goal } = props;
    const words = t().conversation.activityPanel;
    const status = words.goalStatus[goal.status];
    return (
        <section
            className="happy-agent-activity__section"
            data-happy-desktop-ui="happy-agent-activity-goal"
        >
            <SectionHeading label={words.goal} />
            <div
                className="happy-agent-activity__list"
                data-happy-desktop-ui="happy-agent-activity-list"
            >
                <CompactActivityRow
                    arguments={[goal.objective]}
                    accessibleLabel={words.goalLabel({ objective: goal.objective, status })}
                    icon="tasks"
                    meta={[status]}
                    placement="panel"
                    verb={words.goal}
                />
            </div>
        </section>
    );
}

function TaskRow(props: { task: HappyAgentTodo }) {
    const { task } = props;
    const label = task.status === "in_progress" && task.activeForm ? task.activeForm : task.subject;
    const words = t().conversation.activityPanel;
    const status = words.taskStatus[task.status];
    return (
        <li
            className="happy-agent-activity__task"
            data-happy-desktop-ui="happy-agent-activity-task"
        >
            <CompactActivityRow
                arguments={[label]}
                accessibleLabel={words.taskLabel({ task: label, status })}
                icon="tasks"
                meta={[status]}
                placement="panel"
                verb={words.task}
            />
        </li>
    );
}

function SubagentRow(props: {
    subagent: SubagentSummary;
    now: number;
    onSelect?: (sessionId: string) => void;
}) {
    const { subagent, now } = props;
    return (
        <li
            className="happy-agent-activity__subagent"
            data-happy-desktop-ui="happy-agent-activity-subagent"
        >
            <DelegatedAgentActivity
                child={{
                    sessionId: subagent.id,
                    description: subagent.description,
                    ...(subagent.taskName === undefined ? {} : { taskName: subagent.taskName }),
                    modelId: subagent.modelId,
                    status: subagent.status,
                    ...(subagent.activeSince === undefined
                        ? {}
                        : { activeSince: subagent.activeSince }),
                    ...(subagent.elapsedMs === undefined ? {} : { elapsedMs: subagent.elapsedMs }),
                    ...(subagent.totalTokens === undefined
                        ? {}
                        : { totalTokens: subagent.totalTokens }),
                }}
                completedLabel={t().conversation.activityPanel.done}
                now={now}
                onSelect={props.onSelect}
                placement="panel"
            />
        </li>
    );
}

function BackgroundProcessRow(props: {
    process: HappyAgentBackgroundProcess;
    onStop?: (processId: number) => void;
}) {
    const { process } = props;
    const words = t().conversation.activityPanel;
    return (
        <li
            className="happy-agent-activity__process"
            data-happy-desktop-ui="happy-agent-activity-process"
        >
            <CompactActivityRow
                arguments={[process.command]}
                accessibleLabel={words.terminalLabel({
                    command: process.command,
                    outcome: processOutcome(process),
                })}
                icon="terminal"
                meta={[processOutcome(process), ...(process.cwd === "" ? [] : [process.cwd])]}
                placement="panel"
                trailing={
                    props.onStop && process.status === "running" ? (
                        <span
                            data-happy-desktop-ui="happy-agent-activity-process-stop"
                            data-testid="happy-agent-activity-process-stop"
                        >
                            <Button
                                onClick={() => props.onStop?.(process.id)}
                                size="small"
                                variant="ghost"
                            >
                                {words.stop}
                            </Button>
                        </span>
                    ) : undefined
                }
                verb={words.terminal}
            />
            {process.lost ? (
                <p
                    className="happy-agent-activity__process-note"
                    data-happy-desktop-ui="happy-agent-activity-process-note"
                >
                    {words.resultUnknownDetail}
                </p>
            ) : null}
        </li>
    );
}

function computeLabel(compute: HappyAgentActivityCompute): string {
    const words = t().conversation.activityPanel;
    if (compute.kind === "none") return words.noComputer;
    return compute.online === false
        ? words.runsOnOffline({ computer: compute.label })
        : words.runsOn({ computer: compute.label });
}

function ComputeSection(props: { compute: HappyAgentActivityCompute; onOpen?: () => void }) {
    const { compute } = props;
    const words = t().conversation.activityPanel;
    return (
        <section
            className="happy-agent-activity__section"
            data-happy-desktop-ui="happy-agent-activity-compute"
        >
            <SectionHeading label={words.compute} />
            <div
                className="happy-agent-activity__list"
                data-happy-desktop-ui="happy-agent-activity-list"
            >
                <CompactActivityRow
                    arguments={[compute.kind === "none" ? words.none : compute.label]}
                    accessibleLabel={computeLabel(compute)}
                    {...(props.onOpen ? { onClick: props.onOpen } : {})}
                    icon="terminal"
                    meta={[
                        compute.kind === "none"
                            ? words.joinedWhenNeeded
                            : compute.online === undefined
                              ? words.runsTools
                              : compute.online
                                ? words.online
                                : words.offline,
                    ]}
                    placement="panel"
                    verb={words.computer}
                />
            </div>
        </section>
    );
}

function repositoryLabel(repository: HappyAgentActivityRepository): string {
    const words = t().conversation.activityPanel;
    const where = words.worksIn({ name: repository.name, branch: repository.branch });
    const access = repository.readOnly ? words.readOnlySuffix : "";
    const checkout = repository.checkout === "pending" ? words.checkingOutSuffix : "";
    const changes = repository.changes;
    if (!changes || changes.files === 0) return `${where}${access}${checkout}`;
    return words.withChanges({
        where: `${where}${access}${checkout}`,
        files: words.filesChanged({ count: changes.files }),
        lines: changeCountLabel(changes.added, changes.deleted),
    });
}

function RepositoryRow(props: {
    repository: HappyAgentActivityRepository;
    onOpen?: (id: string) => void;
}) {
    const { repository, onOpen } = props;
    const changes = repository.changes;
    const words = t().conversation.activityPanel;
    return (
        <li
            className="happy-agent-activity__repository"
            data-checkout={repository.checkout}
            data-happy-desktop-ui="happy-agent-activity-repository"
        >
            <CompactActivityRow
                arguments={[repository.name]}
                accessibleLabel={repositoryLabel(repository)}
                {...(onOpen && repository.openable ? { onClick: () => onOpen(repository.id) } : {})}
                icon={repository.readOnly ? "lock" : "repository"}
                meta={[
                    repository.branch,
                    ...(repository.checkout === "pending" ? [words.checkingOut] : []),
                    ...(repository.readOnly ? [words.readOnly] : []),
                ]}
                placement="panel"
                trailing={
                    repository.checkout === "ready" &&
                    changes &&
                    (changes.added > 0 || changes.deleted > 0) ? (
                        <ChangeStats added={changes.added} deleted={changes.deleted} />
                    ) : undefined
                }
                verb={words.repository}
            />
        </li>
    );
}

function RepositorySection(props: {
    repositories: readonly HappyAgentActivityRepository[];
    onOpen?: (id: string) => void;
}) {
    if (props.repositories.length === 0) return null;
    return (
        <section
            className="happy-agent-activity__section"
            data-happy-desktop-ui="happy-agent-activity-repositories"
        >
            <SectionHeading
                count={props.repositories.length}
                label={t().conversation.activityPanel.repositories}
            />
            <ul
                className="happy-agent-activity__list"
                data-happy-desktop-ui="happy-agent-activity-list"
            >
                {props.repositories.map((repository) => (
                    <RepositoryRow
                        key={repository.id}
                        onOpen={props.onOpen}
                        repository={repository}
                    />
                ))}
            </ul>
        </section>
    );
}

function AgentSection(props: {
    agents: readonly SubagentSummary[];
    now: number;
    onSelect?: (sessionId: string) => void;
}) {
    if (props.agents.length === 0) return null;
    return (
        <section
            className="happy-agent-activity__section"
            data-happy-desktop-ui="happy-agent-activity-subagents"
        >
            <SectionHeading
                count={props.agents.length}
                label={t().conversation.activityPanel.agents}
            />
            <ul
                className="happy-agent-activity__list"
                data-happy-desktop-ui="happy-agent-activity-list"
            >
                {props.agents.map((subagent) => (
                    <SubagentRow
                        key={subagent.id}
                        now={props.now}
                        onSelect={props.onSelect}
                        subagent={subagent}
                    />
                ))}
            </ul>
        </section>
    );
}

function TerminalSection(props: {
    processes: readonly HappyAgentBackgroundProcess[];
    onStop?: (processId: number) => void;
    onCommandsRead?: () => void;
}) {
    if (props.processes.length === 0) return null;
    const commandState = props.processes.find((process) => process.commandState)?.commandState;
    return (
        <section
            className="happy-agent-activity__section"
            data-happy-desktop-ui="happy-agent-activity-processes"
        >
            <SectionHeading
                count={props.processes.length}
                label={t().conversation.activityPanel.terminals}
            />
            {commandState ? (
                <div className="happy-agent-activity__empty" role="status">
                    {!props.onCommandsRead ? (
                        t().desktop.connection.agentUnavailable
                    ) : commandState === "loading" ? (
                        t().common.state.loading
                    ) : (
                        <>
                            {commandState === "failed" ? t().common.state.failed : null}
                            <Button size="small" variant="ghost" onClick={props.onCommandsRead}>
                                {commandState === "failed"
                                    ? t().common.action.tryAgain
                                    : t().common.action.showMore}
                            </Button>
                        </>
                    )}
                </div>
            ) : null}
            <ul
                className="happy-agent-activity__list"
                data-happy-desktop-ui="happy-agent-activity-list"
            >
                {props.processes.map((process) =>
                    process.commandState ? null : (
                        <BackgroundProcessRow
                            key={process.id}
                            process={process}
                            onStop={props.onStop}
                        />
                    ),
                )}
            </ul>
        </section>
    );
}

/**
 * HappyAgentActivityPanel — the read-only session activity monitor combining the TUI's
 * `/goal`, `/tasks`, `/agents`, and `/ps` views. What the owner leads with
 * comes first; then where the work happens — the computer its tools run on
 * and the repositories it checked out; then live agents and terminals.
 * Everything that finished is kept after them as a record, newest first,
 * folded behind its count until the reader opens it. An optional
 * selection callback turns agent readouts into session-navigation buttons. Every
 * value flows from the reactive session snapshot (reconciled from
 * `tasks_changed`/`goal_changed`/`subagent_changed`/`background_processes_changed`
 * SSE events), so this component holds no product state and starts no work.
 */
export function HappyAgentActivityPanel(props: HappyAgentActivityPanelProps) {
    const { goal, tasks, subagents, backgroundProcesses } = props;
    const orderedTasks = priorityOrdered(tasks, taskPriority);
    const orderedSubagents = priorityOrdered(subagents, subagentPriority);
    const runningSubagents = orderedSubagents.filter(
        (subagent) =>
            subagent.status === "idle" ||
            subagent.status === "queued" ||
            subagent.status === "running" ||
            subagent.status === "suspended",
    );
    const finishedSubagents = newestFirst(
        subagents.filter(
            (subagent) =>
                subagent.status === "completed" ||
                subagent.status === "aborted" ||
                subagent.status === "error" ||
                subagent.status === "archived",
        ),
        (subagent) => subagent.updatedAt,
    );
    const runningProcesses = backgroundProcesses.filter((process) => process.status === "running");
    const exitedProcesses = newestFirst(
        backgroundProcesses.filter((process) => process.status === "exited"),
        (process) => process.endedAt ?? process.startedAt ?? 0,
    );
    const hasRunning = runningSubagents.length > 0 || runningProcesses.length > 0;
    const hasFinished = finishedSubagents.length > 0 || exitedProcesses.length > 0;
    const empty =
        props.leading === undefined &&
        goal === undefined &&
        tasks.length === 0 &&
        subagents.length === 0 &&
        backgroundProcesses.length === 0;
    const content = (
        <section
            className={["happy-agent-activity", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-activity-panel"
            data-placement={props.placement === "panel" ? "panel" : undefined}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.leading}
            {props.compute ? (
                <ComputeSection compute={props.compute} onOpen={props.onComputeOpen} />
            ) : null}
            {props.repositories ? (
                <RepositorySection
                    onOpen={props.onRepositoryOpen}
                    repositories={props.repositories}
                />
            ) : null}
            {empty ? (
                <p
                    className="happy-agent-activity__empty"
                    data-happy-desktop-ui="happy-agent-activity-empty"
                >
                    {t().conversation.activityPanel.empty}
                </p>
            ) : (
                <>
                    {hasRunning ? (
                        <section
                            className="happy-agent-activity__group"
                            data-happy-desktop-ui="happy-agent-activity-running"
                        >
                            <h2 className="happy-agent-activity__group-heading">
                                {t().conversation.activityPanel.runningHeading}
                            </h2>
                            <div className="happy-agent-activity__group-content">
                                <AgentSection
                                    agents={runningSubagents}
                                    now={props.now}
                                    onSelect={props.onSubagentSelect}
                                />
                                <TerminalSection
                                    processes={runningProcesses}
                                    onStop={props.onBackgroundProcessStop}
                                />
                            </div>
                        </section>
                    ) : null}

                    {goal ? <GoalSection goal={goal} /> : null}

                    {tasks.length > 0 ? (
                        <section
                            className="happy-agent-activity__section"
                            data-happy-desktop-ui="happy-agent-activity-tasks"
                        >
                            <SectionHeading
                                count={tasks.length}
                                label={t().conversation.activityPanel.tasks}
                            />
                            <ul
                                className="happy-agent-activity__list"
                                data-happy-desktop-ui="happy-agent-activity-list"
                            >
                                {orderedTasks.map((task) => (
                                    <TaskRow key={task.id} task={task} />
                                ))}
                            </ul>
                        </section>
                    ) : null}

                    {hasFinished ? (
                        <details
                            key={props.finishedSessionId}
                            className="happy-agent-activity__fold"
                            data-happy-desktop-ui="happy-agent-activity-finished"
                            onToggle={(event) => {
                                if (
                                    event.currentTarget.open &&
                                    exitedProcesses.some((process) => process.commandState)
                                )
                                    props.onFinishedOpen?.();
                            }}
                        >
                            <summary className="happy-agent-activity__fold-summary">
                                <span>{t().conversation.activityPanel.finished}</span>
                                <span className="happy-agent-activity__count">
                                    {finishedSubagents.length + exitedProcesses.length}
                                </span>
                                <Icon name="chevron-right" size={12} />
                            </summary>
                            <div className="happy-agent-activity__group-content">
                                <AgentSection
                                    agents={finishedSubagents}
                                    now={props.now}
                                    onSelect={props.onSubagentSelect}
                                />
                                <TerminalSection
                                    processes={exitedProcesses}
                                    onCommandsRead={props.onFinishedOpen}
                                />
                            </div>
                        </details>
                    ) : null}
                </>
            )}
        </section>
    );
    return props.placement === "panel" ? (
        <ScrollArea
            axes="both"
            className="happy-agent-activity-panel-scroll"
            data-happy-desktop-ui="happy-agent-activity-panel-scroll"
            viewportClassName="happy-agent-activity-panel-scroll__viewport"
        >
            <div className="happy-agent-activity-panel-scroll__content">{content}</div>
        </ScrollArea>
    ) : (
        content
    );
}
