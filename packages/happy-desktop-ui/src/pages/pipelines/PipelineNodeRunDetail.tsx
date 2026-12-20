import type {
    PipelineLease,
    PipelineModelUsage,
    PipelineNode,
    PipelineNodeRun,
    PipelineRunRelative,
} from "happy-desktop-state";
import { PipelineDetailSection, PipelineFacts } from "./PipelineNodeDetail";
import { PipelineRunRelativeRow } from "./PipelineRunRelativeRow";
import {
    pipelineCostText,
    pipelineFailureTitle,
    pipelineTokensText,
    pipelineValueText,
    type PipelineLabels,
} from "./pipelinePresentation";
import { formatPercent, t } from "happy-desktop-i18n";

/** A JSON value in a block that scrolls both ways rather than wrapping. */
export function PipelineValue(props: { readonly value: unknown }) {
    return (
        <div className="happy-pipeline-detail__value" data-happy-desktop-ui="pipeline-value">
            <pre className="happy-pipeline-detail__value-text">
                {pipelineValueText(props.value)}
            </pre>
        </div>
    );
}

type Tokens = Omit<PipelineModelUsage, "provider" | "model" | "costUsd">;

/** Tokens in and out. */
function tokensText(usage: Tokens): string {
    return t().surfaces.pipelineUsage.tokensInOut({
        input: pipelineTokensText(usage.input),
        output: pipelineTokensText(usage.output),
    });
}

/** Tokens read from or written to the cache, when there were any. */
function cachedText(usage: Tokens): string {
    const cached = usage.cacheRead + usage.cacheWrite;
    return cached > 0 ? pipelineTokensText(cached) : "";
}

/** What an agent node's agent spent: in total, and by model when it used several. */
export function PipelineUsage(props: { readonly usage: readonly PipelineModelUsage[] }) {
    const sum = (field: "input" | "output" | "cacheRead" | "cacheWrite" | "reasoning") =>
        props.usage.reduce((total, entry) => total + entry[field], 0);
    const priced = props.usage.filter((entry) => entry.costUsd !== null);
    const cost = priced.reduce((total, entry) => total + entry.costUsd!, 0);
    const total = {
        input: sum("input"),
        output: sum("output"),
        cacheRead: sum("cacheRead"),
        cacheWrite: sum("cacheWrite"),
        reasoning: sum("reasoning"),
    };
    const single = props.usage.length === 1 ? props.usage[0]! : null;
    const words = t().surfaces.pipelineUsage;
    return (
        <>
            <PipelineFacts
                empty=""
                facts={[
                    [
                        words.cost,
                        priced.length === 0
                            ? words.notPriced
                            : priced.length < props.usage.length
                              ? words.someUnpriced({ cost: pipelineCostText(cost) })
                              : pipelineCostText(cost),
                    ],
                    [words.tokens, tokensText(total)],
                    [words.cached, cachedText(total)],
                    [
                        words.reasoning,
                        total.reasoning > 0 ? pipelineTokensText(total.reasoning) : "",
                    ],
                    [t().surfaces.pipelineNode.model, single?.model ?? ""],
                ]}
            />
            {single ? null : (
                <ul className="happy-pipeline-usage">
                    {props.usage.map((entry) => (
                        <li
                            className="happy-pipeline-usage__model"
                            key={`${entry.provider}/${entry.model}`}
                        >
                            <span className="happy-pipeline-usage__name">{entry.model}</span>
                            <span className="happy-pipeline-usage__spend">
                                {[
                                    entry.costUsd === null ? "" : pipelineCostText(entry.costUsd),
                                    tokensText(entry),
                                    cachedText(entry)
                                        ? words.cachedCount({ tokens: cachedText(entry) })
                                        : "",
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

export interface PipelineNodeRunFactsProps {
    readonly node: PipelineNodeRun;
    /** The node as the run's version defines it, when that has been read. */
    readonly definition: PipelineNode | undefined;
    /** Every lease of the run; those this node held or names are shown. */
    readonly leases: readonly PipelineLease[];
    readonly labels: PipelineLabels;
    /** The run's parent and child runs by ID, as far as they have been read. */
    readonly relatives: ReadonlyMap<string, PipelineRunRelative>;
    /** Now, for how long a running child has taken so far. */
    readonly now: number;
    readonly onRunOpen: (runId: string) => void;
}

/**
 * PipelineNodeRunFacts — one node's execution, for the side column beside its
 * log: why it failed, what it produced and received, every status line it
 * reported, the computers it held, and the child run a pipeline node started.
 */
export function PipelineNodeRunFacts(props: PipelineNodeRunFactsProps) {
    const node = props.node;
    const compute = props.definition?.compute;
    const names = new Set([
        ...(compute?.acquire.map((lease) => lease.name) ?? []),
        ...(compute?.use ?? []),
        ...(compute?.pass ?? []),
    ]);
    const leases = props.leases.filter(
        (lease) => lease.holders.includes(node.nodeId) || names.has(lease.name),
    );
    const words = t().surfaces.pipelineNodeRun;
    return (
        <>
            {node.childRunId !== null ? (
                <PipelineDetailSection title={words.childRun}>
                    <div className="happy-pipeline-relatives">
                        <PipelineRunRelativeRow
                            labels={props.labels}
                            now={props.now}
                            onRunOpen={props.onRunOpen}
                            pipelineId={
                                props.definition?.kind === "pipeline"
                                    ? props.definition.pipelineId
                                    : null
                            }
                            relative={props.relatives.get(node.childRunId) ?? null}
                            runId={node.childRunId}
                            via={null}
                        />
                    </div>
                </PipelineDetailSection>
            ) : null}
            {node.failure ? (
                <PipelineDetailSection title={words.failure}>
                    <div className="happy-pipeline-detail__failure">
                        <span className="happy-pipeline-detail__failure-title">
                            <span className="happy-pipeline-detail__failure-name">
                                {pipelineFailureTitle(node.failure.code)}
                            </span>
                            <span className="happy-pipeline-detail__failure-code">
                                {node.failure.code}
                            </span>
                        </span>
                        {node.failure.message.includes("\n") ? (
                            // A traceback: its lines and their alignment are the message.
                            <pre className="happy-pipeline-detail__failure-text">
                                {node.failure.message}
                            </pre>
                        ) : (
                            <p className="happy-pipeline-detail__prose">
                                {node.failure.message || words.noMessage}
                            </p>
                        )}
                    </div>
                </PipelineDetailSection>
            ) : null}
            {node.usage ? (
                <PipelineDetailSection title={words.usage}>
                    <PipelineUsage usage={node.usage} />
                </PipelineDetailSection>
            ) : node.kind === "agent" && node.state !== "pending" && node.state !== "skipped" ? (
                <PipelineDetailSection title={words.usage}>
                    <p className="happy-pipeline-detail__note">{words.noInference}</p>
                </PipelineDetailSection>
            ) : null}
            {node.output !== null ? (
                <PipelineDetailSection title={t().surfaces.pipelineNode.output}>
                    <PipelineValue value={node.output} />
                </PipelineDetailSection>
            ) : null}
            {node.input !== null ? (
                <PipelineDetailSection title={t().surfaces.pipeline.input}>
                    <PipelineValue value={node.input} />
                </PipelineDetailSection>
            ) : null}
            <PipelineDetailSection title={words.statusHistory}>
                {node.statuses.length === 0 ? (
                    <p className="happy-pipeline-detail__note">{words.noStatus}</p>
                ) : (
                    <ol className="happy-pipeline-statuses">
                        {node.statuses
                            .map((status, order) => ({ status, order }))
                            .reverse()
                            .map(({ status, order }) => (
                                <li
                                    className="happy-pipeline-statuses__item"
                                    // Status lines carry no ID. Counted from the oldest
                                    // with their time, a new line leaves the rest's keys alone.
                                    key={`${String(status.at)}-${String(order)}`}
                                >
                                    <span className="happy-pipeline-statuses__text">
                                        {status.text}
                                        {status.progress === null
                                            ? ""
                                            : ` · ${formatPercent(status.progress)}`}
                                    </span>
                                    <span className="happy-pipeline-statuses__time">
                                        {props.labels.time(status.at)}
                                    </span>
                                </li>
                            ))}
                    </ol>
                )}
            </PipelineDetailSection>
            {leases.length > 0 ? (
                <PipelineDetailSection title={t().surfaces.pipelineNode.computers}>
                    <PipelineFacts
                        empty=""
                        facts={leases.map((lease) => [
                            lease.name,
                            lease.releasedAt === null
                                ? lease.holders.length === 0
                                    ? words.leaseHeldByNobody({ computer: lease.computerId })
                                    : words.leaseHeld({
                                          computer: lease.computerId,
                                          holders: lease.holders.join(
                                              t().surfaces.pipelines.listSeparator,
                                          ),
                                      })
                                : words.leaseReleased({
                                      computer: lease.computerId,
                                      time: props.labels.time(lease.releasedAt),
                                  }),
                        ])}
                    />
                </PipelineDetailSection>
            ) : null}
        </>
    );
}
