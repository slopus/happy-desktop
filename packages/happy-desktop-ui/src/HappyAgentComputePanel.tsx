import type { CSSProperties } from "react";
import type { HappyAgentBackgroundProcess } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { ChangeStats } from "./ChangeStats";
import { CompactActivityRow } from "./CompactActivityRow";
import { changeCountLabel } from "./countText";
import { HappyAgentActivityHeading, HappyAgentActivityTerminals } from "./HappyAgentActivityPanel";
import { ScrollArea } from "./Scrollbar";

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
            <HappyAgentActivityHeading label={words.compute} />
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
            <HappyAgentActivityHeading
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

export type HappyAgentComputePanelProps = {
    /**
     * The computer the conversation's tools run on. Absent where the agent
     * does not join computers; `none` before it has joined one.
     */
    compute?: HappyAgentActivityCompute;
    /** The repositories the agent checked out, one row each. */
    repositories?: readonly HappyAgentActivityRepository[];
    /** The background terminals running on it. */
    terminals?: readonly HappyAgentBackgroundProcess[];
    /** Requests termination of one terminal; omit to hide the control. */
    onTerminalStop?: (processId: number) => void;
    /** Opens the computer's own dialog; absent, its row only reads. */
    onComputeOpen?: () => void;
    /** Opens an `openable` repository's own dialog, by its row's `id`. */
    onRepositoryOpen?: (id: string) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-427 HappyAgentComputePanel — where a cloud conversation's work happens: the
 * computer its tools run on, the repositories it checked out, then its running
 * terminals. It is
 * Activity's Compute section, in Activity's own rows.
 */
export function HappyAgentComputePanel(props: HappyAgentComputePanelProps) {
    return (
        <ScrollArea
            axes="both"
            className={["happy-agent-activity-panel-scroll", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-compute-panel"
            data-testid={props["data-testid"]}
            style={props.style}
            viewportClassName="happy-agent-activity-panel-scroll__viewport"
        >
            <div className="happy-agent-activity-panel-scroll__content">
                <div className="happy-agent-activity" data-placement="panel">
                    {props.compute ? (
                        <ComputeSection compute={props.compute} onOpen={props.onComputeOpen} />
                    ) : null}
                    {props.repositories ? (
                        <RepositorySection
                            onOpen={props.onRepositoryOpen}
                            repositories={props.repositories}
                        />
                    ) : null}
                    {props.terminals ? (
                        <HappyAgentActivityTerminals
                            onStop={props.onTerminalStop}
                            processes={props.terminals}
                        />
                    ) : null}
                </div>
            </div>
        </ScrollArea>
    );
}
