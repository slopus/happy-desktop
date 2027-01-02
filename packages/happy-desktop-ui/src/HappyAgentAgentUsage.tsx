import { formatCompactNumber, formatNumber, formatPercent, t } from "happy-desktop-i18n";
import type { HappyAgentAgentUsageNode, HappyAgentAgentUsageSnapshot } from "happy-desktop-state";
import { Banner } from "./Banner";
import { Box } from "./Box";
import { Icon, type IconName } from "./Icon";
import { Spinner } from "./Spinner";

export interface HappyAgentAgentUsageProps {
    readonly usage: HappyAgentAgentUsageSnapshot;
    /** What the agent at the root is called, which its own row says. */
    readonly rootName: string;
    /** Opens an agent's conversation; absent for one this window cannot open. */
    agentOpen?: (agent: HappyAgentAgentUsageNode) => (() => void) | undefined;
}

/** The deepest an agent's row is set in; those further down line up with it. */
const DEPTH_MAXIMUM = 5;

const KIND_ICONS: Record<HappyAgentAgentUsageNode["kind"], IconName> = {
    root: "chat",
    subtask: "tasks",
    subagent: "agents",
};

/** A share of the whole, with a decimal while it is too small to be told from nothing. */
function shareText(ratio: number): string {
    return formatPercent(ratio, ratio > 0 && ratio < 0.1 ? 1 : 0);
}

/**
 * HappyAgentAgentUsage — what an agent and everything under it spent: how many
 * of its agents are done, its artifacts where they are counted, every token by
 * kind, and each agent's own part, set in under the agent that made it.
 */
export function HappyAgentAgentUsage(props: HappyAgentAgentUsageProps) {
    const words = t().shell.agentSettings;
    const { tree, error } = props.usage;
    if (!tree)
        return error ? (
            <Banner tone="danger" title={words.usageFailed}>
                {error.message}
            </Banner>
        ) : (
            <Box className="happy-agent-settings-dialog__pending">
                <Spinner size={16} />
                <span>{words.usageReading}</span>
            </Box>
        );
    const delegated = tree.agents.filter((agent) => agent.kind !== "root");
    const kinds = [
        { id: "input", label: words.input, count: tree.counts.inputTokens },
        { id: "output", label: words.output, count: tree.counts.outputTokens },
        { id: "cacheRead", label: words.cacheRead, count: tree.counts.cacheReadTokens },
        { id: "cacheWrite", label: words.cacheWrite, count: tree.counts.cacheWriteTokens },
    ];
    return (
        <Box className="happy-agent-agent-usage" data-happy-desktop-ui="happy-agent-agent-usage">
            {error ? (
                <Banner tone="danger" title={words.usageFailed}>
                    {error.message}
                </Banner>
            ) : null}
            <dl className="happy-agent-agent-usage__facts">
                {delegated.length === 0 ? null : (
                    <div className="happy-agent-agent-usage__fact">
                        <dt>{words.done}</dt>
                        <dd>
                            {words.doneOf({
                                done: formatNumber(
                                    delegated.filter((agent) => !agent.running).length,
                                ),
                                total: formatNumber(delegated.length),
                            })}
                        </dd>
                    </div>
                )}
                {tree.artifacts === null ? null : (
                    <div className="happy-agent-agent-usage__fact">
                        <dt>{words.artifacts}</dt>
                        <dd>{formatNumber(tree.artifacts)}</dd>
                    </div>
                )}
                <div className="happy-agent-agent-usage__fact">
                    <dt>{words.tokens}</dt>
                    <dd title={formatNumber(tree.totalTokens)}>
                        {formatCompactNumber(tree.totalTokens)}
                    </dd>
                </div>
            </dl>
            {tree.totalTokens === 0 ? (
                <p className="happy-agent-settings-dialog__text">{words.usageNone}</p>
            ) : (
                <Box className="happy-agent-agent-usage__kinds">
                    <div aria-hidden="true" className="happy-agent-agent-usage__bar">
                        {kinds.map((kind) =>
                            kind.count === 0 ? null : (
                                <span
                                    data-kind={kind.id}
                                    key={kind.id}
                                    style={{ flexGrow: kind.count }}
                                />
                            ),
                        )}
                    </div>
                    <ul className="happy-agent-agent-usage__legend">
                        {kinds.map((kind) => (
                            <li key={kind.id} title={formatNumber(kind.count)}>
                                <span
                                    aria-hidden="true"
                                    className="happy-agent-agent-usage__swatch"
                                    data-kind={kind.id}
                                />
                                <span>{kind.label}</span>
                                <span className="happy-agent-agent-usage__amount">
                                    {formatCompactNumber(kind.count)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Box>
            )}
            <div className="happy-agent-agent-usage__table">
                <div aria-hidden="true" className="happy-agent-agent-usage__head">
                    <span className="happy-agent-agent-usage__agent">{words.agent}</span>
                    <span className="happy-agent-agent-usage__tokens">{words.tokens}</span>
                    <span className="happy-agent-agent-usage__share">{words.share}</span>
                </div>
                <ul className="happy-agent-agent-usage__rows">
                    {tree.agents.map((agent) => (
                        <li key={agent.agentId}>
                            <UsageRow
                                agent={agent}
                                onOpen={props.agentOpen?.(agent)}
                                rootName={props.rootName}
                                total={tree.totalTokens}
                            />
                        </li>
                    ))}
                </ul>
            </div>
            {tree.truncated ? (
                <p className="happy-agent-settings-dialog__text">{words.truncated}</p>
            ) : null}
        </Box>
    );
}

function UsageRow(props: {
    readonly agent: HappyAgentAgentUsageNode;
    readonly rootName: string;
    readonly total: number;
    readonly onOpen: (() => void) | undefined;
}) {
    const words = t().shell.agentSettings;
    const { agent } = props;
    const name =
        agent.kind === "root"
            ? props.rootName
            : agent.title || t().app.activity[agent.kind === "subtask" ? "subtask" : "subagent"];
    const state = agent.running ? words.running : agent.archived ? words.archived : undefined;
    const Row = props.onOpen ? "button" : "div";
    return (
        <Row
            className="happy-agent-agent-usage__row"
            data-agent-kind={agent.kind}
            data-running={agent.running ? "" : undefined}
            {...(props.onOpen ? { onClick: props.onOpen, type: "button" as const } : {})}
        >
            <span
                className="happy-agent-agent-usage__agent"
                style={{ paddingInlineStart: Math.min(agent.depth, DEPTH_MAXIMUM) * 20 }}
            >
                <Icon name={KIND_ICONS[agent.kind]} size={14} />
                <span className="happy-agent-agent-usage__name" title={name}>
                    {name}
                </span>
                {state === undefined ? null : (
                    <span className="happy-agent-agent-usage__state">{state}</span>
                )}
            </span>
            <span
                className="happy-agent-agent-usage__tokens"
                title={formatNumber(agent.totalTokens)}
            >
                {formatCompactNumber(agent.totalTokens)}
            </span>
            <span className="happy-agent-agent-usage__share">
                {shareText(props.total === 0 ? 0 : agent.totalTokens / props.total)}
            </span>
        </Row>
    );
}
