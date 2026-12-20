import type {
    PipelineAuthor,
    PipelineNode,
    PipelineNodeKind,
    PipelineNodeRunState,
    PipelineRunRelative,
    PipelineRunState,
    PipelineRunTrigger,
    PipelineSchema,
} from "happy-desktop-state";
import { useRef, type PointerEvent } from "react";
import { elapsedTimeFormat } from "../../elapsedTimeFormat";
import type { IconName } from "../../Icon";
import { formatCurrency, formatNumber, t } from "happy-desktop-i18n";

/** How the pipeline surfaces name moments, people, and other pipelines, supplied by the app. */
export interface PipelineLabels {
    readonly time: (at: number) => string;
    readonly author: (author: PipelineAuthor | null) => string;
    /** Another pipeline's name, for a `pipeline` node. */
    readonly pipeline: (pipelineId: string) => string;
    /** An agent's name, for who started a run. */
    readonly agent: (agentId: string) => string;
}

/** How long the pointer rests on a run's row before the run is read ahead of an open. */
const PIPELINE_RUN_INTENT_DWELL_MS = 100;

/**
 * Pointer handlers for a list of run rows: a pointer that rests on a row
 * reports its run, one only passing over reports nothing, and neither does a
 * row taken off the screen while the pointer rested. One row can be pointed at
 * at a time, so one timer serves the list.
 */
export function usePipelineRunIntent(onRunIntent: ((runId: string) => void) | undefined) {
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    return (runId: string) =>
        onRunIntent === undefined
            ? {}
            : {
                  onPointerEnter: (event: PointerEvent<HTMLElement>) => {
                      const row = event.currentTarget;
                      clearTimeout(timer.current);
                      timer.current = setTimeout(() => {
                          if (row.isConnected) onRunIntent(runId);
                      }, PIPELINE_RUN_INTENT_DWELL_MS);
                  },
                  onPointerLeave: () => clearTimeout(timer.current),
              };
}

export const PIPELINE_KIND_ICON: Record<PipelineNodeKind, IconName> = {
    code: "code",
    agent: "agents",
    pipeline: "pipeline",
};

/** What kind of step a node is, in a word. */
export function pipelineKindLabel(kind: PipelineNodeKind): string {
    return t().surfaces.pipelines.kind[kind];
}

/** The second line of a node's card: what kind of step it is. */
export function pipelineNodeSummary(node: PipelineNode, labels: PipelineLabels): string {
    const words = t().surfaces.pipelines;
    switch (node.kind) {
        case "code":
            return words.kind.code;
        case "agent":
            return node.model === null ? words.kind.agent : words.agentModel({ model: node.model });
        case "pipeline":
            return words.runsPipeline({ pipeline: labels.pipeline(node.pipelineId) });
    }
}

/** A run's state in a word. */
export function pipelineRunStateLabel(state: PipelineRunState): string {
    return t().surfaces.pipelines.runState[state];
}

/** A state's colour role: the CSS reads it from `data-tone`. */
export type PipelineTone = "neutral" | "active" | "success" | "danger";

export const PIPELINE_RUN_STATE_TONE: Record<PipelineRunState, PipelineTone> = {
    queued: "neutral",
    running: "active",
    succeeded: "success",
    failed: "danger",
    aborted: "neutral",
    superseded: "neutral",
};

/** A node's state in a run, in a word. */
export function pipelineNodeStateLabel(state: PipelineNodeRunState): string {
    return t().surfaces.pipelines.nodeState[state];
}

export const PIPELINE_NODE_STATE_TONE: Record<PipelineNodeRunState, PipelineTone> = {
    pending: "neutral",
    running: "active",
    succeeded: "success",
    failed: "danger",
    skipped: "neutral",
    aborted: "neutral",
};

/** How a child run is tied to the run on screen: the nodes waiting on it. */
export function pipelineChildVia(nodeIds: readonly string[]): string {
    const words = t().surfaces.pipelines.childVia;
    if (nodeIds.length === 0) return words.started;
    if (nodeIds.length === 1) return words.node({ node: nodeIds[0]! });
    // A batch run several nodes joined.
    return words.nodes({
        nodes: nodeIds.slice(0, -1).join(t().surfaces.pipelines.listSeparator),
        last: nodeIds.at(-1)!,
    });
}

/**
 * Where a child run stands: `short` for the pipeline node's card on the
 * timeline, `text` for a row with room for its newest status line, and how far
 * through its nodes it is when that is known.
 */
export function pipelineRunRelativeProgress(relative: PipelineRunRelative): {
    readonly short: string;
    readonly text: string;
    readonly progress: number | null;
} {
    const words = t().surfaces.pipelines.child;
    if (relative.state === "queued")
        return { short: words.queued, text: words.queuedText, progress: null };
    if (relative.state !== "running") {
        return {
            short: words.state({ state: relative.state }),
            text: pipelineRunStateLabel(relative.state),
            progress: null,
        };
    }
    const total = relative.nodesTotal;
    const count =
        total === null
            ? words.nodesDone({ count: relative.nodesEnded })
            : words.nodesOf({ ended: relative.nodesEnded, count: total });
    return {
        short: count,
        text: relative.status === null ? count : `${count} · ${relative.status.text}`,
        progress: total === null || total === 0 ? null : relative.nodesEnded / total,
    };
}

/** How long something took, or has taken so far while it runs. */
export function pipelineDurationOf(
    startedAt: number | null,
    endedAt: number | null,
    now: number,
): string | null {
    if (startedAt === null) return null;
    return elapsedTimeFormat((endedAt ?? now) - startedAt);
}

/** Who started a run, in words. */
export function pipelineTriggerText(
    trigger: PipelineRunTrigger | null,
    labels: PipelineLabels,
): string {
    const words = t().surfaces.pipelines.trigger;
    if (trigger === null) return t().common.state.unknown;
    return trigger.kind === "agent"
        ? trigger.agentId === null
            ? words.anAgent
            : labels.agent(trigger.agentId)
        : words.parentNode({ node: trigger.nodeId });
}

/** A JSON value as it reads indented; `null` for nothing. */
export function pipelineValueText(value: unknown): string {
    try {
        return JSON.stringify(value, null, 2) ?? "null";
    } catch {
        return String(value);
    }
}

/** A state as a dot and its word. */
export function PipelineStateMark(props: { readonly tone: PipelineTone; readonly label: string }) {
    return (
        <span
            className="happy-pipeline-state"
            data-happy-desktop-ui="pipeline-state"
            data-tone={props.tone}
        >
            <span aria-hidden className="happy-pipeline-state__dot" />
            <span className="happy-pipeline-state__label">{props.label}</span>
        </span>
    );
}

const INLINE_LIMIT = 48;

function literalText(value: string | number | boolean | null): string {
    return typeof value === "string" ? JSON.stringify(value) : String(value);
}

/**
 * A type as one reads it in TypeScript: `{ sha: string; branch?: string }`,
 * `string[]`, `"a" | "b"`, `T | null`. An object too long for one line puts
 * each property on its own, indented.
 */
export function pipelineSchemaText(schema: PipelineSchema, indent = ""): string {
    const nullable = (text: string, isNullable: boolean): string =>
        isNullable ? `${text} | null` : text;
    switch (schema.type) {
        case "null":
            return "null";
        case "array": {
            const items = pipelineSchemaText(schema.items, indent);
            const wrapped = /[ |]/.test(items) && !items.startsWith("{") ? `(${items})` : items;
            return nullable(`${wrapped}[]`, schema.nullable);
        }
        case "object": {
            if (schema.properties.length === 0) return nullable("{}", schema.nullable);
            const inner = `${indent}  `;
            const parts = schema.properties.map(
                (property) =>
                    `${property.name}${property.required ? "" : "?"}: ${pipelineSchemaText(property.schema, inner)}`,
            );
            const inline = `{ ${parts.join("; ")} }`;
            const text =
                inline.length <= INLINE_LIMIT && !inline.includes("\n")
                    ? inline
                    : `{\n${parts.map((part) => `${inner}${part};`).join("\n")}\n${indent}}`;
            return nullable(text, schema.nullable);
        }
        default: {
            const base =
                schema.values === null ? schema.type : schema.values.map(literalText).join(" | ");
            return nullable(base, schema.nullable);
        }
    }
}

/** Seconds as the largest whole unit that fits: `10 min`, `1 h`, `90 s`. */
export function pipelineDurationText(seconds: number): string {
    const words = t().surfaces.pipelines.duration;
    if (seconds % 3600 === 0) return words.hours({ count: seconds / 3600 });
    if (seconds % 60 === 0) return words.minutes({ count: seconds / 60 });
    return words.seconds({ count: seconds });
}

/** What the cluster's failure codes mean, in a few words. */
function pipelineFailureTitles(): Readonly<Record<string, string>> {
    return t().surfaces.pipelines.failure;
}

/**
 * A failure code in words. Agent nodes may fail with a code of their own,
 * which reads as its words: `tests_failed` is "Tests failed".
 */
export function pipelineFailureTitle(code: string): string {
    const known = Object.hasOwn(pipelineFailureTitles(), code)
        ? pipelineFailureTitles()[code]
        : undefined;
    if (known) return known;
    const words = code.replaceAll("_", " ").trim();
    return words ? words[0]!.toUpperCase() + words.slice(1) : t().surfaces.pipelines.failed;
}

/** A token count at a glance: `840`, `12.4k`, `3.1M`. */
export function pipelineTokensText(count: number): string {
    const words = t().surfaces.pipelines.tokens;
    const fixed = (value: number, digits: number) =>
        formatNumber(value, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    if (count < 1_000) return formatNumber(Math.round(count));
    if (count < 1_000_000)
        return words.thousands({ value: fixed(count / 1_000, count < 10_000 ? 1 : 0) });
    return words.millions({ value: fixed(count / 1_000_000, 1) });
}

/** US dollars to the cent, and a hint below a cent. */
export function pipelineCostText(usd: number): string {
    if (usd === 0) return formatCurrency(0, "USD");
    if (usd < 0.01)
        return t().surfaces.pipelines.costBelow({ amount: formatCurrency(0.01, "USD") });
    return formatCurrency(usd, "USD", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
