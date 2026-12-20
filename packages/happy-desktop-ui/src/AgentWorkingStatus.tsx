import { type CSSProperties } from "react";
import { partitionComponentProps } from "./componentProps";
import { elapsedTimeFormat } from "./elapsedTimeFormat";
import { Icon } from "./Icon";
import { ShimmerText } from "./ShimmerText";
import { Spinner } from "./Spinner";
import { TypedText } from "./TypedText";
import { WaitRing, waitFinishDateLabel, waitRemainingLabel } from "./WaitRing";
import { t } from "happy-desktop-i18n";

export type AgentWorkingPhase =
    | "waiting"
    | "working"
    | "thinking"
    | "generatingTools"
    | "callingTools"
    | "texting"
    /** The turn itself has ended and only the agents it delegated to are still working. */
    | "delegating";

export interface AgentWorkingStatusProps {
    /** Paints the status without changing its stable layout slot or DOM identity. */
    readonly active?: boolean;
    /**
     * The turn is blocked on a structured answer, so a still question mark
     * stands where the loader would and no work animation is shown.
     */
    readonly awaitingInput?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
    /** Elapsed time from request send, supplied by the owning surface clock. */
    readonly elapsedMs?: number;
    /**
     * Humanized activity text from the agent, shown instead of the phase word.
     * Falls back to the phase label when the agent says nothing about its work.
     */
    readonly label?: string;
    /**
     * `typewriter` (default) retypes the phase word when it changes; `calm`
     * changes it in place under one continuous shimmer.
     */
    readonly motion?: "typewriter" | "calm";
    /** Current work projected by the owning product store. */
    readonly phase?: AgentWorkingPhase;
    /**
     * The scheduled wait this turn is sitting inside, measured against the
     * owning surface's clock. While one is running it replaces the spinner, the
     * agent's own "waiting until <time>" label, and the turn clock: a reader
     * watching a wait wants how much longer, not three numbers to subtract.
     */
    readonly wait?: AgentWaitStatus;
    /**
     * The turn is sitting inside a scheduled wait whose end this surface was
     * not told. It is deliberately doing nothing, so a still clock takes the
     * loader's box and the phase reads "Waiting" without shimmer or retyping.
     * A known `wait` outranks it with the ring and the countdown.
     */
    readonly waiting?: boolean;
    readonly style?: CSSProperties;
}

/** One scheduled wait, as both of its ends plus the clock it is measured against. */
export interface AgentWaitStatus {
    /** Epoch ms the wait began at. */
    readonly startedAt: number;
    /** Epoch ms the wait ends at. */
    readonly dueAt: number;
    /** Current time from the owning surface's clock. */
    readonly now: number;
}

/** Fixed virtualized row height, including the status's 4px leading clearance. */
export const AGENT_WORKING_STATUS_ROW_HEIGHT = 36;

/** The phase word a scheduled wait shows in place of "Thinking". */
function waitLabel(wait: AgentWaitStatus): string {
    const remaining = wait.dueAt - wait.now;
    const words = t().conversation.agentWorkingStatus;
    return remaining > 0
        ? words.waitFor({ remaining: waitRemainingLabel(remaining) })
        : words.waitEnding;
}

/** Live footer for one active agent turn: loader, elapsed clock, and phase. */
export function AgentWorkingStatus(props: AgentWorkingStatusProps) {
    const [local] = partitionComponentProps(props, [
        "active",
        "awaitingInput",
        "className",
        "data-testid",
        "elapsedMs",
        "label",
        "motion",
        "phase",
        "style",
        "wait",
        "waiting",
    ]);
    const words = t().conversation.agentWorkingStatus;
    const label = local.label ?? words.phase[local.phase ?? "working"];
    return (
        <div
            aria-hidden={local.active === false ? "true" : undefined}
            aria-live={local.active === false ? undefined : "polite"}
            className={["happy-agent-working-status", local.className].filter(Boolean).join(" ")}
            data-active={local.active === false ? undefined : ""}
            data-awaiting-input={local.awaitingInput ? "" : undefined}
            data-happy-desktop-ui="agent-working-status"
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <span
                className="happy-agent-working-status__state"
                data-happy-desktop-ui="agent-working-status-state"
            >
                {local.awaitingInput ? (
                    <>
                        <Icon
                            className="happy-agent-working-status__icon happy-agent-working-status__icon--question"
                            name="question"
                            size={14}
                        />
                        <span
                            className="happy-agent-working-status__phase"
                            data-happy-desktop-ui="agent-working-status-phase"
                        >
                            {words.waitingForAnswer}
                        </span>
                    </>
                ) : (
                    <>
                        {/* A wait takes the loader's box, because the share of a
                            known interval already spent is the honest version
                            of the same glyph. */}
                        {local.wait ? (
                            <WaitRing
                                className="happy-agent-working-status__ring"
                                finishAt={local.wait.dueAt}
                                now={local.wait.now}
                                size={14}
                                startedAt={local.wait.startedAt}
                            />
                        ) : local.waiting ? (
                            <Icon
                                className="happy-agent-working-status__icon"
                                name="clock"
                                size={14}
                            />
                        ) : (
                            <Spinner
                                className="happy-agent-working-status__spinner"
                                label={label}
                                size={14}
                                tone="muted"
                                variant="braille-2"
                            />
                        )}
                        {local.elapsedMs === undefined ? null : (
                            <>
                                <span
                                    className="happy-agent-working-status__timer"
                                    data-happy-desktop-ui="agent-working-status-timer"
                                >
                                    {elapsedTimeFormat(local.elapsedMs)}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="happy-agent-working-status__separator"
                                >
                                    ·
                                </span>
                            </>
                        )}
                        {local.wait ? (
                            <span
                                className="happy-agent-working-status__phase"
                                data-happy-desktop-ui="agent-working-status-phase"
                                title={words.until({ date: waitFinishDateLabel(local.wait.dueAt) })}
                            >
                                {waitLabel(local.wait)}
                            </span>
                        ) : local.waiting ? (
                            <span
                                className="happy-agent-working-status__phase"
                                data-happy-desktop-ui="agent-working-status-phase"
                            >
                                {words.waiting}
                            </span>
                        ) : (
                            <span
                                className="happy-agent-working-status__phase"
                                data-happy-desktop-ui="agent-working-status-phase-slot"
                            >
                                {local.motion === "calm" ? (
                                    <ShimmerText
                                        data-happy-desktop-ui="agent-working-status-phase"
                                        sweep="sheen"
                                        tone="muted"
                                    >
                                        {label}
                                    </ShimmerText>
                                ) : (
                                    <TypedText
                                        data-happy-desktop-ui="agent-working-status-phase"
                                        value={label}
                                    />
                                )}
                            </span>
                        )}
                    </>
                )}
            </span>
        </div>
    );
}
