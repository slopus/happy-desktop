import type { CSSProperties } from "react";
import {
    pipelineRunAbortable,
    pipelineRunChildIds,
    pipelineRunChildNodes,
    type PipelineNodeLogSnapshot,
    type PipelineRunSnapshot,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { ScrollArea } from "../../Scrollbar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { PipelineGraphLegend } from "./PipelineGraph";
import { PipelineDetailSection, PipelineFacts, PipelineNodeHeading } from "./PipelineNodeDetail";
import { PipelineNodeLog } from "./PipelineNodeLog";
import { PipelineNodeRunFacts, PipelineValue } from "./PipelineNodeRunDetail";
import { PipelineRunRelativeRow } from "./PipelineRunRelativeRow";
import { PipelineTimeline } from "./PipelineTimeline";
import {
    pipelineNodeStateLabel,
    PIPELINE_NODE_STATE_TONE,
    pipelineRunStateLabel,
    PIPELINE_RUN_STATE_TONE,
    PipelineStateMark,
    pipelineChildVia,
    pipelineDurationOf,
    pipelineTriggerText,
    type PipelineLabels,
} from "./pipelinePresentation";
import { t } from "happy-desktop-i18n";

export interface HappyAgentPipelineRunPageProps {
    readonly run: PipelineRunSnapshot;
    /**
     * The log the page shows, and whose: the node the reader picked, or the one
     * working now (or that failed). Absent before any node has run.
     */
    readonly log?: { readonly nodeId: string; readonly snapshot: PipelineNodeLogSnapshot };
    readonly labels: PipelineLabels;
    /** Now, for how long running work has taken so far. */
    readonly now: number;
    readonly onNodeSelect: (nodeId: string | null) => void;
    readonly onAbort: () => void;
    /** Opens another run: a child, or the parent that started this one. */
    readonly onRunOpen: (runId: string) => void;
    readonly onPipelineOpen: (pipelineId: string) => void;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentPipelineRunPage — one run of a pipeline, live. A timeline on top
 * lays the run out in time around "now": what finished, what is working on
 * the now line, and what can still run ahead of it.
 * Below it the shown node's log takes most of the page, beside a narrow column
 * of the run's facts and that node's input, output or failure, status history
 * and computers. Abort is the only control, live while the run is queued or
 * running.
 */
export function HappyAgentPipelineRunPage(props: HappyAgentPipelineRunPageProps) {
    const snapshot = props.run;
    const run = snapshot.run;
    const definition =
        snapshot.definition?.state === "loaded" ? snapshot.definition.definition : undefined;
    const nodeRuns = new Map(run?.nodes.map((node) => [node.nodeId, node]));
    const shownId = props.log?.nodeId ?? snapshot.nodeSelected;
    const shown = shownId === null ? undefined : nodeRuns.get(shownId);
    const shownDefinition = definition?.nodes.find((entry) => entry.id === shownId);
    const abortable = run !== null && pipelineRunAbortable(run.state);
    const childRunIds = run === null ? [] : pipelineRunChildIds(run);
    const shownKind = shown?.kind ?? shownDefinition?.kind;
    const words = t().surfaces.pipelineRun;
    return (
        <div
            className={["happy-pipeline-page", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-pipeline-run"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-pipeline-page__header"
                {...(run ? { subtitle: words.subtitle({ version: String(run.version) }) } : {})}
                title={
                    run
                        ? props.labels.pipeline(run.pipelineId)
                        : snapshot.loading
                          ? words.run
                          : words.notFound
                }
                {...(run
                    ? {
                          trailing: (
                              <Button
                                  disabled={!abortable}
                                  loading={snapshot.abort.state === "sending"}
                                  onClick={props.onAbort}
                                  size="small"
                                  {...(abortable ? {} : { title: words.abortDisabled })}
                                  variant="danger"
                              >
                                  {words.abort}
                              </Button>
                          ),
                      }
                    : {})}
            />
            {run === null ? (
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
                            <PipelineStateMark
                                label={pipelineRunStateLabel(run.state)}
                                tone={PIPELINE_RUN_STATE_TONE[run.state]}
                            />
                            <span className="happy-pipeline-page__version">
                                {[
                                    props.labels.time(run.createdAt),
                                    pipelineDurationOf(run.startedAt, run.endedAt, props.now),
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                            <span className="happy-pipeline-page__bar-end">
                                <PipelineGraphLegend />
                            </span>
                        </div>
                        {definition ? (
                            <PipelineTimeline
                                aria-label={words.timelineLabel({
                                    pipeline: props.labels.pipeline(run.pipelineId),
                                })}
                                definition={definition}
                                labels={props.labels}
                                now={props.now}
                                onNodeSelect={(nodeId) => {
                                    // The node already shown by default stays shown when pressed.
                                    if (nodeId === null && snapshot.nodeSelected === null) return;
                                    props.onNodeSelect(nodeId);
                                }}
                                relatives={snapshot.relatives}
                                run={run}
                                selectedNodeId={shownId}
                            />
                        ) : (
                            <p className="happy-pipeline-page__strip-note">
                                {snapshot.definition?.state === "failed"
                                    ? t().surfaces.pipeline.graphUnavailable({
                                          error: snapshot.definition.error.message,
                                      })
                                    : words.graphLoading}
                            </p>
                        )}
                    </div>
                    <div className="happy-pipeline-page__lower">
                        <section className="happy-pipeline-pane">
                            {shownId !== null && shownKind !== undefined ? (
                                <PipelineNodeHeading
                                    id={shownId}
                                    kind={shownKind}
                                    {...(snapshot.nodeSelected === null
                                        ? {}
                                        : { onClose: () => props.onNodeSelect(null) })}
                                >
                                    <PipelineStateMark
                                        label={pipelineNodeStateLabel(shown?.state ?? "pending")}
                                        tone={PIPELINE_NODE_STATE_TONE[shown?.state ?? "pending"]}
                                    />
                                    <span className="happy-pipeline-pane__subtitle">
                                        {shown
                                            ? (pipelineDurationOf(
                                                  shown.startedAt,
                                                  shown.endedAt,
                                                  props.now,
                                              ) ?? "")
                                            : ""}
                                    </span>
                                </PipelineNodeHeading>
                            ) : null}
                            {props.log &&
                            shown?.state !== "pending" &&
                            shown?.state !== "skipped" ? (
                                <PipelineNodeLog
                                    aria-label={words.logLabel({ node: props.log.nodeId })}
                                    // A new node's log is a new reading position.
                                    key={props.log.nodeId}
                                    live={shown?.state === "running"}
                                    log={props.log.snapshot}
                                    startedAt={shown?.startedAt ?? null}
                                />
                            ) : (
                                <p className="happy-pipeline-log__empty">
                                    {shown?.state === "skipped"
                                        ? words.nodeSkipped
                                        : shown?.state === "pending"
                                          ? words.nodeNotStarted
                                          : words.noNodeStarted}
                                </p>
                            )}
                        </section>
                        <aside className="happy-pipeline-page__side">
                            <ScrollArea
                                className="happy-pipeline-page__inspector-scroll"
                                viewportClassName="happy-pipeline-page__inspector-viewport"
                            >
                                <div className="happy-pipeline-detail__body">
                                    {snapshot.abort.state === "failed" ? (
                                        <Banner tone="danger" title={words.notAborted}>
                                            {snapshot.abort.error.message}
                                        </Banner>
                                    ) : null}
                                    {snapshot.error ? (
                                        <Banner tone="danger" title={words.outOfDate}>
                                            {snapshot.error.message}
                                        </Banner>
                                    ) : null}
                                    <PipelineDetailSection title={words.run}>
                                        <PipelineFacts
                                            empty=""
                                            facts={[
                                                [
                                                    t().surfaces.pipeline.startedBy,
                                                    pipelineTriggerText(run.trigger, props.labels),
                                                ],
                                                [words.group, run.group ?? ""],
                                                [
                                                    words.batch,
                                                    definition?.concurrency.batch &&
                                                    Array.isArray(run.input)
                                                        ? words.batchInputs({
                                                              count: run.input.length,
                                                          })
                                                        : "",
                                                ],
                                                [words.queued, props.labels.time(run.createdAt)],
                                                [
                                                    words.ended,
                                                    run.endedAt === null
                                                        ? ""
                                                        : props.labels.time(run.endedAt),
                                                ],
                                            ]}
                                        />
                                        <div className="happy-pipeline-detail__actions">
                                            <Button
                                                onClick={() => props.onPipelineOpen(run.pipelineId)}
                                                size="small"
                                                variant="secondary"
                                            >
                                                {words.openPipeline}
                                            </Button>
                                        </div>
                                    </PipelineDetailSection>
                                    {run.parentRunId !== null ? (
                                        <PipelineDetailSection title={words.parentRun}>
                                            <div className="happy-pipeline-relatives">
                                                <PipelineRunRelativeRow
                                                    labels={props.labels}
                                                    now={props.now}
                                                    onRunOpen={props.onRunOpen}
                                                    pipelineId={null}
                                                    relative={
                                                        snapshot.relatives.get(run.parentRunId) ??
                                                        null
                                                    }
                                                    runId={run.parentRunId}
                                                    via={
                                                        run.trigger?.kind === "pipeline"
                                                            ? words.startedFromNode({
                                                                  node: run.trigger.nodeId,
                                                              })
                                                            : words.startedThisRun
                                                    }
                                                />
                                            </div>
                                        </PipelineDetailSection>
                                    ) : null}
                                    {childRunIds.length > 0 ? (
                                        <PipelineDetailSection
                                            title={words.childRuns({ count: childRunIds.length })}
                                        >
                                            <div className="happy-pipeline-relatives">
                                                {childRunIds.map((childRunId) => {
                                                    const nodes = pipelineRunChildNodes(
                                                        run,
                                                        childRunId,
                                                    ).map((node) => node.nodeId);
                                                    const made = definition?.nodes.find(
                                                        (node) => node.id === nodes[0],
                                                    );
                                                    return (
                                                        <PipelineRunRelativeRow
                                                            key={childRunId}
                                                            labels={props.labels}
                                                            now={props.now}
                                                            onRunOpen={props.onRunOpen}
                                                            pipelineId={
                                                                made?.kind === "pipeline"
                                                                    ? made.pipelineId
                                                                    : null
                                                            }
                                                            relative={
                                                                snapshot.relatives.get(
                                                                    childRunId,
                                                                ) ?? null
                                                            }
                                                            runId={childRunId}
                                                            via={pipelineChildVia(nodes)}
                                                        />
                                                    );
                                                })}
                                            </div>
                                        </PipelineDetailSection>
                                    ) : null}
                                    {shown ? (
                                        <div className="happy-pipeline-detail__group">
                                            <h3 className="happy-pipeline-detail__group-title">
                                                {shown.nodeId}
                                            </h3>
                                            <PipelineNodeRunFacts
                                                definition={shownDefinition}
                                                labels={props.labels}
                                                leases={run.leases}
                                                node={shown}
                                                now={props.now}
                                                onRunOpen={props.onRunOpen}
                                                relatives={snapshot.relatives}
                                            />
                                        </div>
                                    ) : null}
                                    <div className="happy-pipeline-detail__group">
                                        <h3 className="happy-pipeline-detail__group-title">
                                            {words.theRun}
                                        </h3>
                                        {definition?.concurrency.batch &&
                                        Array.isArray(run.input) ? (
                                            <PipelineDetailSection
                                                title={words.inputs({ count: run.input.length })}
                                            >
                                                <p className="happy-pipeline-detail__note">
                                                    {run.input.length === 1
                                                        ? words.batchOne
                                                        : words.batchMany({
                                                              count: run.input.length,
                                                          })}
                                                </p>
                                                <ol className="happy-pipeline-batch">
                                                    {run.input.map((input: unknown, order) => (
                                                        <li
                                                            className="happy-pipeline-batch__item"
                                                            // A batch only grows at its end, so
                                                            // a position is a stable identity.
                                                            key={order}
                                                        >
                                                            <span className="happy-pipeline-batch__number">
                                                                {order + 1}
                                                            </span>
                                                            <PipelineValue value={input} />
                                                        </li>
                                                    ))}
                                                </ol>
                                            </PipelineDetailSection>
                                        ) : (
                                            <PipelineDetailSection
                                                title={t().surfaces.pipeline.input}
                                            >
                                                <PipelineValue value={run.input} />
                                            </PipelineDetailSection>
                                        )}
                                        {run.result ? (
                                            <PipelineDetailSection title={words.result}>
                                                <PipelineValue value={run.result.outputs} />
                                            </PipelineDetailSection>
                                        ) : null}
                                    </div>
                                </div>
                            </ScrollArea>
                        </aside>
                    </div>
                </div>
            )}
        </div>
    );
}
