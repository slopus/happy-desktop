import type { CSSProperties, ReactNode } from "react";
import type { PipelineDefinition, PipelineSnapshot, PipelineVersion } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { ScrollArea } from "../../Scrollbar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { PipelineGraph, PipelineGraphLegend } from "./PipelineGraph";
import {
    PipelineDetailSection,
    PipelineFacts,
    PipelineNodeFacts,
    PipelineNodeHeading,
    PipelineNodeWork,
    PipelineTypeText,
} from "./PipelineNodeDetail";
import { pipelineNodeSummary, type PipelineLabels } from "./pipelinePresentation";
import { PipelineRunsList } from "./PipelineRunsList";
import { t } from "happy-desktop-i18n";

export interface HappyAgentPipelinePageProps {
    readonly pipeline: PipelineSnapshot;
    readonly labels: PipelineLabels;
    /** Shows one version's graph; null shows the latest. */
    readonly onVersionSelect: (number: number | null) => void;
    readonly onNodeSelect: (nodeId: string | null) => void;
    readonly onRunOpen: (runId: string) => void;
    /** The pointer rests on a run's row, so it is likely opened next. */
    readonly onRunIntent?: (runId: string) => void;
    readonly onRunsMore: () => void;
    /** Now, for how long a running run has taken so far. */
    readonly now: number;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentPipelinePage — one pipeline, laid out as its runs are: a strip on
 * top draws the graph of the version on screen, each node one row. Below it
 * the main column lists the pipeline's runs, or shows the picked node's source
 * or instructions, beside a narrow column of the pipeline's overview and
 * history, or that node's facts. Picking an older version draws its graph.
 */
export function HappyAgentPipelinePage(props: HappyAgentPipelinePageProps) {
    const snapshot = props.pipeline;
    const pipeline = snapshot.pipeline;
    const shown = snapshot.versionSelected ?? pipeline?.head.number ?? null;
    const load = shown === null ? undefined : snapshot.definitions.get(shown);
    const definition = load?.state === "loaded" ? load.definition : undefined;
    const node = definition?.nodes.find((entry) => entry.id === snapshot.nodeSelected);
    const words = t().surfaces.pipeline;
    return (
        <div
            className={["happy-pipeline-page", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-pipeline"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-pipeline-page__header"
                {...(pipeline
                    ? {
                          subtitle: [
                              words.version({ number: String(pipeline.head.number) }),
                              pipeline.enabled ? null : t().surfaces.pipelines.disabled,
                          ]
                              .filter(Boolean)
                              .join(" · "),
                      }
                    : {})}
                title={
                    pipeline?.name ??
                    (snapshot.loading ? t().surfaces.pipelines.kind.pipeline : words.notFound)
                }
            />
            {pipeline === null ? (
                <div className="happy-pipeline-page__empty">
                    <EmptyState
                        description={
                            snapshot.loading
                                ? words.loadingDescription
                                : snapshot.missing
                                  ? words.missingDescription
                                  : (snapshot.error?.message ?? words.unreadable)
                        }
                        icon={snapshot.loading ? "clock" : "pipeline"}
                        size="panel"
                        title={snapshot.loading ? words.loadingTitle : words.notFound}
                    />
                </div>
            ) : (
                <div className="happy-pipeline-page__stack">
                    <div className="happy-pipeline-page__strip">
                        <div className="happy-pipeline-page__bar">
                            <span className="happy-pipeline-page__version">
                                {shown === pipeline.head.number
                                    ? words.versionLatest({ number: String(shown) })
                                    : words.versionOf({
                                          number: String(shown),
                                          head: String(pipeline.head.number),
                                      })}
                            </span>
                            {shown !== pipeline.head.number ? (
                                <Button
                                    onClick={() => props.onVersionSelect(null)}
                                    size="small"
                                    variant="ghost"
                                >
                                    {words.showLatest}
                                </Button>
                            ) : null}
                            <span className="happy-pipeline-page__bar-end">
                                <PipelineGraphLegend />
                            </span>
                        </div>
                        {definition ? (
                            <PipelineGraph
                                aria-label={words.graphLabel({
                                    name: pipeline.name,
                                    number: String(shown),
                                })}
                                edges={definition.edges}
                                nodes={definition.nodes.map((entry) => ({
                                    id: entry.id,
                                    kind: entry.kind,
                                    detail: pipelineNodeSummary(entry, props.labels),
                                }))}
                                onNodeSelect={props.onNodeSelect}
                                root={definition.root}
                                selectedNodeId={node ? node.id : null}
                            />
                        ) : (
                            <p className="happy-pipeline-page__strip-note">
                                {load?.state === "failed"
                                    ? words.graphUnavailable({ error: load.error.message })
                                    : words.graphLoading}
                            </p>
                        )}
                    </div>
                    <div className="happy-pipeline-page__lower">
                        <section className="happy-pipeline-pane">
                            {node ? (
                                <>
                                    <PipelineNodeHeading
                                        back={{
                                            label: words.runs,
                                            title: words.backToRuns,
                                            onBack: () => props.onNodeSelect(null),
                                        }}
                                        id={node.id}
                                        kind={node.kind}
                                    />
                                    <PipelineNodeWork labels={props.labels} node={node} />
                                </>
                            ) : (
                                <>
                                    <header className="happy-pipeline-pane__header">
                                        <span className="happy-pipeline-pane__title">
                                            {words.runs}
                                        </span>
                                    </header>
                                    <ScrollArea
                                        className="happy-pipeline-pane__scroll"
                                        viewportClassName="happy-pipeline-pane__viewport"
                                    >
                                        <PipelineRunsList
                                            labels={props.labels}
                                            now={props.now}
                                            onRunOpen={props.onRunOpen}
                                            {...(props.onRunIntent
                                                ? { onRunIntent: props.onRunIntent }
                                                : {})}
                                            onRunsMore={props.onRunsMore}
                                            runs={snapshot.runs}
                                        />
                                    </ScrollArea>
                                </>
                            )}
                        </section>
                        <aside className="happy-pipeline-page__side">
                            <ScrollArea
                                className="happy-pipeline-page__inspector-scroll"
                                viewportClassName="happy-pipeline-page__inspector-viewport"
                            >
                                <div className="happy-pipeline-detail__body">
                                    {node && definition ? (
                                        <PipelineNodeFacts
                                            incoming={
                                                definition.edges.filter(
                                                    (edge) => edge.to === node.id,
                                                ).length
                                            }
                                            labels={props.labels}
                                            node={node}
                                        />
                                    ) : (
                                        <>
                                            {snapshot.error ? (
                                                <Banner tone="danger" title={words.outOfDate}>
                                                    {snapshot.error.message}
                                                </Banner>
                                            ) : null}
                                            {pipeline.description ? (
                                                <p className="happy-pipeline-detail__prose">
                                                    {pipeline.description}
                                                </p>
                                            ) : null}
                                            {definition ? (
                                                <PipelineOverview
                                                    definition={definition}
                                                    labels={props.labels}
                                                />
                                            ) : null}
                                            <PipelineDetailSection title={words.versions}>
                                                <PipelineVersions
                                                    head={pipeline.head.number}
                                                    labels={props.labels}
                                                    onVersionSelect={props.onVersionSelect}
                                                    shown={shown}
                                                    versions={snapshot.versions}
                                                />
                                            </PipelineDetailSection>
                                        </>
                                    )}
                                </div>
                            </ScrollArea>
                        </aside>
                    </div>
                </div>
            )}
        </div>
    );
}

function PipelineOverview(props: {
    readonly definition: PipelineDefinition;
    readonly labels: PipelineLabels;
}): ReactNode {
    const definition = props.definition;
    const concurrency = definition.concurrency;
    const words = t().surfaces.pipeline;
    return (
        <>
            <PipelineDetailSection title={words.input}>
                <PipelineTypeText fallback="" schema={definition.input} />
            </PipelineDetailSection>
            <PipelineDetailSection title={words.runs}>
                <PipelineFacts
                    empty=""
                    facts={[
                        [
                            words.startedBy,
                            definition.triggerAgents
                                .map((agentId) => props.labels.agent(agentId))
                                .join(t().surfaces.pipelines.listSeparator) || words.nobodyYet,
                        ],
                        [words.concurrency, words.concurrencyMode[concurrency.mode]],
                        [words.groupedBy, concurrency.group ?? ""],
                        [words.batches, concurrency.batch ? words.batchesMerged : ""],
                    ]}
                />
            </PipelineDetailSection>
        </>
    );
}

function PipelineVersions(props: {
    readonly versions: readonly PipelineVersion[];
    readonly head: number;
    readonly shown: number | null;
    readonly labels: PipelineLabels;
    readonly onVersionSelect: (number: number | null) => void;
}) {
    if (props.versions.length === 0)
        return (
            <p className="happy-pipeline-detail__note">{t().surfaces.pipeline.historyLoading}</p>
        );
    return (
        <div className="happy-pipeline-versions" role="list">
            {props.versions.map((version) => (
                <div className="happy-pipeline-versions__item" key={version.number} role="listitem">
                    <button
                        aria-current={version.number === props.shown ? "true" : undefined}
                        className="happy-pipeline-version"
                        data-happy-desktop-ui="pipeline-version"
                        onClick={() =>
                            props.onVersionSelect(
                                version.number === props.head ? null : version.number,
                            )
                        }
                        type="button"
                    >
                        <span className="happy-pipeline-version__head">
                            <span className="happy-pipeline-version__number">
                                {t().surfaces.pipeline.version({
                                    number: String(version.number),
                                })}
                            </span>
                            {version.number === props.head ? (
                                <span className="happy-pipeline-version__tag">
                                    {t().surfaces.pipeline.latest}
                                </span>
                            ) : null}
                        </span>
                        <span className="happy-pipeline-version__message">
                            {version.message || t().surfaces.pipeline.noMessage}
                        </span>
                        <span className="happy-pipeline-version__meta">
                            {props.labels.author(version.author)} ·{" "}
                            {props.labels.time(version.createdAt)}
                        </span>
                    </button>
                </div>
            ))}
        </div>
    );
}
