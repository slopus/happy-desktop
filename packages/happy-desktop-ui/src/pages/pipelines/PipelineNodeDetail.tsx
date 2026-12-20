import type { ReactNode } from "react";
import type {
    PipelineCompute,
    PipelineNode,
    PipelinePermissions,
    PipelineSchema,
} from "happy-desktop-state";
import { Button } from "../../Button";
import { CodeBlock } from "../../CodeBlock";
import { Icon } from "../../Icon";
import { MarkdownDocument } from "../../MarkdownDocument";
import { ScrollArea } from "../../Scrollbar";
import {
    PIPELINE_KIND_ICON,
    pipelineKindLabel,
    pipelineDurationText,
    pipelineSchemaText,
    type PipelineLabels,
} from "./pipelinePresentation";
import { t } from "happy-desktop-i18n";

/** One labelled block of a detail panel. */
export function PipelineDetailSection(props: {
    readonly title: string;
    readonly children: ReactNode;
}) {
    return (
        <section className="happy-pipeline-detail__section">
            <h3 className="happy-pipeline-detail__title">{props.title}</h3>
            {props.children}
        </section>
    );
}

/** A type, set in code type. */
export function PipelineTypeText(props: {
    readonly schema: PipelineSchema | null;
    readonly fallback: string;
}) {
    if (props.schema === null)
        return <p className="happy-pipeline-detail__note">{props.fallback}</p>;
    return (
        <pre className="happy-pipeline-detail__code" data-happy-desktop-ui="pipeline-type">
            {pipelineSchemaText(props.schema)}
        </pre>
    );
}

/** Rows of `label: value`, leaving out empty ones. */
export function PipelineFacts(props: {
    readonly facts: readonly (readonly [label: string, value: string])[];
    readonly empty: string;
}) {
    const facts = props.facts.filter(([, value]) => value !== "");
    if (facts.length === 0) return <p className="happy-pipeline-detail__note">{props.empty}</p>;
    return (
        <dl className="happy-pipeline-detail__facts">
            {facts.map(([label, value]) => (
                <div className="happy-pipeline-detail__fact" key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                </div>
            ))}
        </dl>
    );
}

function listText(values: readonly string[]): string {
    return values.join(t().surfaces.pipelines.listSeparator);
}

/** A permission set as facts: what it grants, and nothing for what it doesn't. */
export function pipelinePermissionFacts(
    permissions: PipelinePermissions,
): (readonly [string, string])[] {
    const grants = (entries: PipelinePermissions["vaults"]) =>
        listText(entries.map((entry) => `${entry.id} (${entry.access})`));
    const compute = permissions.compute;
    const words = t().surfaces.pipelineNode;
    return [
        [words.tools, listText(permissions.tools)],
        [words.vaults, grants(permissions.vaults)],
        [words.secrets, listText(permissions.secrets)],
        [words.repositories, grants(permissions.repositories)],
        [words.messagesAgents, listText(permissions.agents)],
        [words.runsPipelines, listText(permissions.pipelines)],
        [words.reachesHosts, listText(permissions.egressHosts)],
        [words.computePools, listText(compute?.pools ?? [])],
        [words.computers, listText(compute?.computers ?? [])],
        [
            words.atMost,
            compute?.maxLeases == null ? "" : words.computersAtOnce({ count: compute.maxLeases }),
        ],
    ];
}

function computeFacts(compute: PipelineCompute): (readonly [string, string])[] {
    const words = t().surfaces.pipelineNode;
    return [
        [
            words.acquires,
            listText(
                compute.acquire.map((lease) =>
                    "pool" in lease
                        ? words.leaseFromPool({ name: lease.name, pool: lease.pool })
                        : words.leaseOnComputer({ name: lease.name, computer: lease.computer }),
                ),
            ),
        ],
        [words.uses, listText(compute.use)],
        [words.handsOn, listText(compute.pass)],
    ];
}

export interface PipelineNodeFactsProps {
    readonly node: PipelineNode;
    /** How many edges lead into it, which decides whether its join means anything. */
    readonly incoming: number;
    readonly labels: PipelineLabels;
}

/**
 * PipelineNodeFacts — one node of a version, read-only, for the side column:
 * its model, types, what it may reach, the computers it holds, and its limits.
 * Its source or instructions take the main column.
 */
export function PipelineNodeFacts(props: PipelineNodeFactsProps) {
    const node = props.node;
    const words = t().surfaces.pipelineNode;
    return (
        <>
            {node.kind === "agent" ? (
                <PipelineDetailSection title={words.model}>
                    <PipelineFacts
                        empty={words.defaultModel}
                        facts={[
                            [words.model, node.model ?? ""],
                            [words.effort, node.effort ?? ""],
                        ]}
                    />
                </PipelineDetailSection>
            ) : null}
            <PipelineDetailSection title={t().surfaces.pipeline.input}>
                <PipelineTypeText fallback={words.inputFallback} schema={node.input} />
            </PipelineDetailSection>
            <PipelineDetailSection title={words.output}>
                <PipelineTypeText fallback={words.notDeclared} schema={node.output} />
            </PipelineDetailSection>
            <PipelineDetailSection title={words.permissions}>
                {node.permissions === null ? (
                    <p className="happy-pipeline-detail__note">{words.noPermissions}</p>
                ) : (
                    <PipelineFacts
                        empty={words.noPermissions}
                        facts={pipelinePermissionFacts(node.permissions)}
                    />
                )}
            </PipelineDetailSection>
            <PipelineDetailSection title={words.compute}>
                {node.compute === null ? (
                    <p className="happy-pipeline-detail__note">{words.noComputer}</p>
                ) : (
                    <PipelineFacts empty={words.noComputer} facts={computeFacts(node.compute)} />
                )}
            </PipelineDetailSection>
            <PipelineDetailSection title={words.limits}>
                <PipelineFacts
                    empty={words.noLimits}
                    facts={[
                        [words.timesOutAfter, pipelineDurationText(node.timeoutSeconds)],
                        [
                            words.runsWhen,
                            props.incoming > 1
                                ? node.join === "all"
                                    ? words.joinAll
                                    : words.joinAny
                                : "",
                        ],
                    ]}
                />
            </PipelineDetailSection>
        </>
    );
}

/**
 * A node's heading over the main column: its glyph, ID, kind, and a way to
 * close it. Where the node stands in for something else, such as the
 * pipeline's runs, `back` names that and returns to it instead of a bare close.
 */
export function PipelineNodeHeading(props: {
    readonly id: string;
    readonly kind: PipelineNode["kind"];
    readonly children?: ReactNode;
    readonly onClose?: () => void;
    readonly back?: {
        readonly label: string;
        /** What the back control says it does, such as "Back to runs". */
        readonly title: string;
        readonly onBack: () => void;
    };
}) {
    return (
        <header className="happy-pipeline-pane__header">
            {props.back ? (
                <span className="happy-pipeline-pane__back">
                    <Button
                        icon="chevron-left"
                        onClick={props.back.onBack}
                        size="small"
                        title={props.back.title}
                        variant="ghost"
                    >
                        {props.back.label}
                    </Button>
                </span>
            ) : null}
            <span className="happy-pipeline-pane__kind" data-kind={props.kind}>
                <Icon name={PIPELINE_KIND_ICON[props.kind]} size={14} />
            </span>
            <span className="happy-pipeline-pane__title">{props.id}</span>
            <span className="happy-pipeline-pane__subtitle">{pipelineKindLabel(props.kind)}</span>
            {props.children}
            {props.onClose ? (
                <span className="happy-pipeline-pane__end">
                    <Button
                        aria-label={t().common.action.close}
                        icon="close"
                        iconOnly
                        onClick={props.onClose}
                        size="small"
                        title={t().common.action.close}
                        variant="ghost"
                    />
                </span>
            ) : null}
        </header>
    );
}

/** What a node does, read-only, for the main column: its source, instructions, or child pipeline. */
export function PipelineNodeWork(props: {
    readonly node: PipelineNode;
    readonly labels: PipelineLabels;
}) {
    const node = props.node;
    return (
        <ScrollArea
            className="happy-pipeline-pane__scroll"
            viewportClassName="happy-pipeline-pane__viewport"
        >
            <div className="happy-pipeline-pane__prose">
                {node.kind === "code" ? (
                    // Code never wraps: a long line scrolls sideways inside the block.
                    <div className="happy-pipeline-pane__source">
                        <CodeBlock lang="python" lineNumbers text={node.source} />
                    </div>
                ) : node.kind === "agent" ? (
                    node.instructions ? (
                        <MarkdownDocument flow="inline" text={node.instructions} />
                    ) : (
                        <p className="happy-pipeline-detail__note">
                            {t().surfaces.pipelineNode.noInstructions}
                        </p>
                    )
                ) : (
                    <p className="happy-pipeline-detail__note">
                        {t().surfaces.pipelineNode.runsChild({
                            pipeline: props.labels.pipeline(node.pipelineId),
                        })}
                    </p>
                )}
            </div>
        </ScrollArea>
    );
}
