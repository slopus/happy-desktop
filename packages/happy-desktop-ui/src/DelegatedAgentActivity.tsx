import type { CSSProperties } from "react";
import type { DelegatedAgentSummary } from "happy-desktop-state";
import { elapsedTimeFormat } from "./elapsedTimeFormat";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";
import { usePeekLink } from "./peekLinks";

export type DelegatedAgentActivityProps = {
    child: DelegatedAgentSummary;
    /**
     * Reference epoch millis a running child clocks its elapsed time against.
     * The owner supplies one shared clock so no row runs a timer of its own.
     */
    now?: number;
    /** Freezes the preparing spinner on one frame for deterministic fixtures. */
    spinnerFrame?: number;
    /** Opens the selected child session. */
    onSelect?: (sessionId: string) => void;
    /** The side panel uses the same row grammar with its own 8px inset. */
    placement?: "transcript" | "panel";
    /** Optional panel wording for a settled child. */
    completedLabel?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const STATUS_LABELS: Record<DelegatedAgentSummary["status"], string> = {
    idle: "Idle",
    queued: "Queued",
    running: "Running",
    completed: "Completed",
    aborted: "Stopped",
    suspended: "Suspended",
    error: "Failed",
    archived: "Closed",
};

const TOKENS = new Intl.NumberFormat("en-US");

function taskLabel(child: DelegatedAgentSummary): string {
    return child.taskName ?? child.description;
}

/**
 * How long this child has been working. A run still going counts up from when
 * it started against the shared clock; a settled one keeps what it recorded.
 */
function childElapsed(child: DelegatedAgentSummary, now: number | undefined): number | undefined {
    if (child.status === "running" && child.activeSince !== undefined && now !== undefined)
        return (child.elapsedMs ?? 0) + Math.max(0, now - child.activeSince);
    return child.elapsedMs;
}

/** Compact visible state label used in the row's facts line. */
function statusLabel(status: DelegatedAgentSummary["status"]): string {
    return STATUS_LABELS[status].toLocaleLowerCase("en-US");
}

/**
 * One delegated child in the same grammar as ordinary tool activity. The task
 * and model are the Agent call's arguments; elapsed and token facts sit beneath
 * them, aligned with the tool name rather than the glyph. Only a child still
 * being prepared spins.
 */
export function DelegatedAgentActivity(props: DelegatedAgentActivityProps) {
    const child = props.child;
    const preparing = child.status === "idle" || child.status === "queued";
    const elapsed = childElapsed(child, props.now);
    const status =
        child.status === "completed"
            ? (props.completedLabel ?? STATUS_LABELS.completed).toLocaleLowerCase("en-US")
            : statusLabel(child.status);
    const label = taskLabel(child);
    // The child's chat peeks where the host peeks, from the transcript and
    // the Activity tab alike: a look at it leaves the reader where they are.
    const peek = usePeekLink(
        props.onSelect
            ? { kind: "reference", reference: { kind: "agent", id: child.sessionId } }
            : undefined,
    );
    const className = ["happy-delegated-agent", props.className].filter(Boolean).join(" ");
    const accessibleFacts = [
        `model ${child.modelId}`,
        child.status === "completed"
            ? (props.completedLabel ?? STATUS_LABELS.completed)
            : STATUS_LABELS[child.status],
        ...(elapsed === undefined ? [] : [elapsedTimeFormat(elapsed)]),
        ...(child.totalTokens === undefined ? [] : [`${TOKENS.format(child.totalTokens)} tokens`]),
    ];
    const accessibleLabel = `${props.onSelect ? "Open delegated task" : "Delegated task"} ${label}, ${accessibleFacts.join(", ")}`;
    // In a panel listing the glyph is drawn at the size of its neighbours' marks.
    const glyphSize = props.placement === "panel" ? 16 : 12;
    const rowContent = (
        <>
            <span
                aria-hidden="true"
                className="happy-delegated-agent__glyph"
                data-happy-desktop-ui="delegated-agent-glyph"
            >
                {preparing ? (
                    <Spinner
                        frame={props.spinnerFrame}
                        label={`Preparing ${label}`}
                        size={glyphSize}
                        tone="muted"
                        variant="circle"
                    />
                ) : (
                    <Icon name="agents" size={glyphSize} />
                )}
            </span>
            <span className="happy-delegated-agent__content">
                <span className="happy-delegated-agent__primary">
                    <span className="happy-delegated-agent__verb">Agent</span>
                    <span className="happy-delegated-agent__arguments">
                        <span className="happy-delegated-agent__task">{label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="happy-delegated-agent__model">{child.modelId}</span>
                    </span>
                </span>
                <span className="happy-delegated-agent__meta">
                    <span>{status}</span>
                    {elapsed === undefined ? null : (
                        <>
                            <span aria-hidden="true">·</span>
                            <span>{elapsedTimeFormat(elapsed)}</span>
                        </>
                    )}
                    {child.totalTokens === undefined ? null : (
                        <>
                            <span aria-hidden="true">·</span>
                            <span>{TOKENS.format(child.totalTokens)} tokens</span>
                        </>
                    )}
                </span>
            </span>
        </>
    );

    return (
        <div
            className={className}
            data-happy-desktop-ui="delegated-agent"
            data-placement={props.placement ?? "transcript"}
            data-status={child.status}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.onSelect ? (
                <button
                    aria-label={accessibleLabel}
                    className="happy-delegated-agent__row"
                    data-interactive=""
                    onClick={(event) => {
                        if (peek) peek.onClick(event);
                        else props.onSelect?.(child.sessionId);
                    }}
                    onContextMenu={peek?.onContextMenu}
                    type="button"
                >
                    {rowContent}
                </button>
            ) : null}
            {props.onSelect ? (
                peek?.menu
            ) : (
                <div
                    aria-label={accessibleLabel}
                    className="happy-delegated-agent__row"
                    role="group"
                >
                    {rowContent}
                </div>
            )}
        </div>
    );
}
