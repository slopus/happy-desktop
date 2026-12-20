import { partitionComponentProps } from "./componentProps";
import { type CSSProperties } from "react";
import { agentTraceKindIcon, type AgentTraceRowKind } from "./AgentTraceRow";
import { Badge, type BadgeVariant } from "./Badge";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { SURFACE_HEADER_HEIGHT } from "./InfoPanel";
import { ScrollArea } from "./Scrollbar";
import { Toolbar } from "./Toolbar";
import { t } from "happy-desktop-i18n";
export type AgentTracePanelStatus = "pending" | "running" | "complete" | "failed";
export interface AgentTracePanelEntry {
    readonly id: string;
    readonly kind: AgentTraceRowKind;
    readonly title: string;
    readonly detail?: string;
    readonly status: "running" | "complete" | "failed";
    /** Epoch milliseconds when the activity occurred. */
    readonly occurredAt: number;
    readonly completedAt?: number;
}
export interface AgentTracePanelProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    /** Header title, e.g. the agent display name. */
    readonly title: string;
    /** Turn status; drives the header badge. */
    readonly status: AgentTracePanelStatus;
    readonly entries: readonly AgentTracePanelEntry[];
    /** Durable entry count (may equal entries.length). */
    readonly entryCount: number;
    /** Initial load only. */
    readonly loading?: boolean;
    /** Load failure message. */
    readonly error?: string;
    readonly onClose?: () => void;
    readonly closeLabel?: string;
}
type StatusBadge = { variant: BadgeVariant; label: string };
function statusBadges(): Record<AgentTracePanelStatus, StatusBadge> {
    const words = t().conversation.agentTrace;
    return {
        pending: { variant: "neutral", label: words.pending },
        running: { variant: "accent", label: words.running },
        complete: { variant: "success", label: words.complete },
        failed: { variant: "danger", label: words.failed },
    };
}
/**
 * HH:MM:SS in UTC via plain epoch math (no Intl, no local time zone), so the
 * same epoch renders one deterministic string in every engine and test run.
 */
function formatUtcClock(epochMs: number): string {
    const totalSeconds = Math.floor(epochMs / 1_000);
    const daySeconds = ((totalSeconds % 86_400) + 86_400) % 86_400;
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${pad(Math.floor(daySeconds / 3_600))}:${pad(Math.floor((daySeconds % 3_600) / 60))}:${pad(daySeconds % 60)}`;
}
/**
 * C-068 AgentTracePanel — the right-sidebar activity trace for one agent turn:
 * an activity log, not a chat. A 56px surface header (shared height with
 * ChannelHeader and InfoPanel) carries the agent title, the step
 * count, a turn-status badge, and a close button; below it a full-bleed
 * scrollport body lists entries (kind glyph, title, mono detail, UTC
 * timestamp, status dot) or a centered loading/error/empty state. Props only —
 * the app supplies entries and the close handler; no timers or animation.
 */
export function AgentTracePanel(props: AgentTracePanelProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "title",
        "status",
        "entries",
        "entryCount",
        "loading",
        "error",
        "onClose",
        "closeLabel",
    ]);
    const badge = () => statusBadges()[local.status];
    return (
        <section
            className={["happy-agent-trace-panel", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="agent-trace-panel"
            data-status={local.status}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <Toolbar
                className="happy-agent-trace-panel__header"
                height={SURFACE_HEADER_HEIGHT}
                subtitle={`${local.entryCount} ${local.entryCount === 1 ? "step" : "steps"}`}
                title={local.title}
                trailing={
                    <>
                        <Badge
                            className="happy-agent-trace-panel__badge"
                            label={badge().label}
                            variant={badge().variant}
                        />
                        {local.onClose ? (
                            <Button
                                aria-label={local.closeLabel ?? t().conversation.agentTrace.close}
                                icon="close"
                                iconOnly
                                onClick={() => local.onClose?.()}
                                size="small"
                                variant="ghost"
                            />
                        ) : null}
                    </>
                }
            />
            <ScrollArea
                className="happy-agent-trace-panel__body"
                data-happy-desktop-ui="agent-trace-panel-body"
                viewportClassName="happy-agent-trace-panel__body-viewport"
            >
                {local.loading ? (
                    <div
                        className="happy-agent-trace-panel__state"
                        data-happy-desktop-ui="agent-trace-panel-state"
                        data-state="loading"
                    >
                        {t().conversation.agentTrace.loading}
                    </div>
                ) : local.error !== undefined ? (
                    <div
                        className="happy-agent-trace-panel__state"
                        data-happy-desktop-ui="agent-trace-panel-state"
                        data-state="error"
                    >
                        {local.error}
                    </div>
                ) : local.entries.length === 0 ? (
                    <div
                        className="happy-agent-trace-panel__state"
                        data-happy-desktop-ui="agent-trace-panel-state"
                        data-state="empty"
                    >
                        {t().conversation.agentTrace.empty}
                    </div>
                ) : (
                    <div
                        className="happy-agent-trace-panel__entries"
                        data-happy-desktop-ui="agent-trace-panel-entries"
                    >
                        {local.entries.map((entry) => (
                            <div
                                className="happy-agent-trace-panel__entry"
                                data-happy-desktop-ui="agent-trace-panel-entry"
                                data-kind={entry.kind}
                                data-status={entry.status}
                                key={entry.id}
                            >
                                <span
                                    aria-hidden="true"
                                    className="happy-agent-trace-panel__entry-dot-lane"
                                >
                                    <span
                                        className="happy-agent-trace-panel__entry-dot"
                                        data-happy-desktop-ui="agent-trace-panel-entry-dot"
                                    />
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="happy-agent-trace-panel__entry-icon"
                                    data-happy-desktop-ui="agent-trace-panel-entry-icon"
                                >
                                    <Icon name={agentTraceKindIcon(entry.kind)} size={14} />
                                </span>
                                <span className="happy-agent-trace-panel__entry-main">
                                    <span
                                        className="happy-agent-trace-panel__entry-title"
                                        data-happy-desktop-ui="agent-trace-panel-entry-title"
                                    >
                                        {entry.title}
                                    </span>
                                    {entry.detail !== undefined ? (
                                        <span
                                            className="happy-agent-trace-panel__entry-detail"
                                            data-happy-desktop-ui="agent-trace-panel-entry-detail"
                                        >
                                            {entry.detail}
                                        </span>
                                    ) : null}
                                </span>
                                <span
                                    className="happy-agent-trace-panel__entry-time"
                                    data-happy-desktop-ui="agent-trace-panel-entry-time"
                                >
                                    {formatUtcClock(entry.occurredAt)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </ScrollArea>
        </section>
    );
}
