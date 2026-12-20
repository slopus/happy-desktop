import type { HappyAgentActivityOutcome, HappyAgentActivityStatus } from "happy-desktop-state";
import { happyAgentActivityLabel, happyAgentActivityTone } from "./HappyAgentActivityCard";
import { Icon, type IconName } from "./Icon";
import { t } from "happy-desktop-i18n";

export interface HappyAgentActivityHistoryRowProps {
    title: string;
    outcome: HappyAgentActivityOutcome;
    /** The agent's own words for how it ended; the dot keeps the real outcome's colour. */
    status: HappyAgentActivityStatus | null;
    /** The final summary, one sentence. */
    summary: string;
    /** Opens what the activity was about, such as its agent; the row is then a control. */
    onOpen?: () => void;
}

const OUTCOME_ICONS: Record<HappyAgentActivityOutcome, IconName> = {
    success: "check",
    failure: "close",
    canceled: "close",
};

/** How a completed activity ended, in one line: the label, then the final summary. */
export function happyAgentActivityOutcomeText(
    props: Pick<HappyAgentActivityHistoryRowProps, "outcome" | "status" | "summary">,
): string {
    const label = happyAgentActivityLabel({
        state: "completed",
        outcome: props.outcome,
        status: props.status,
    });
    const summary = props.summary.trim();
    return summary === "" ? label : `${label} · ${summary}`;
}

/**
 * HappyAgentActivityHistoryRow — one completed activity: a dot in the colour
 * of how it really ended, its title, and the agent's label for the outcome
 * (or the default) with its final summary.
 */
export function HappyAgentActivityHistoryRow(props: HappyAgentActivityHistoryRowProps) {
    const tone = happyAgentActivityTone({ state: "completed", outcome: props.outcome });
    const content = (
        <>
            <span
                aria-hidden="true"
                className="happy-agent-activity-history__dot"
                data-happy-desktop-ui="happy-agent-activity-history-dot"
                data-tone={tone}
            >
                <Icon name={OUTCOME_ICONS[props.outcome]} size={12} />
            </span>
            <span className="happy-agent-activity-history__text">
                <span className="happy-agent-activity-history__title">
                    {props.title || t().conversation.activityHistoryRow.untitled}
                </span>
                <span className="happy-agent-activity-history__summary">
                    {happyAgentActivityOutcomeText(props)}
                </span>
            </span>
        </>
    );
    return props.onOpen ? (
        <button
            className="happy-agent-activity-history"
            data-happy-desktop-ui="happy-agent-activity-history"
            onClick={props.onOpen}
            type="button"
        >
            {content}
        </button>
    ) : (
        <div
            className="happy-agent-activity-history"
            data-happy-desktop-ui="happy-agent-activity-history"
        >
            {content}
        </div>
    );
}
