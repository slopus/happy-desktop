import type { HappyAgentActivityState } from "happy-desktop-state";
import {
    HappyAgentActivityStatusPill,
    happyAgentActivityLabel,
    type HappyAgentActivityCondition,
} from "./HappyAgentActivityCard";
import { Tooltip } from "./Tooltip";
import { t } from "happy-desktop-i18n";

export interface HappyAgentActivityHeaderStatusProps {
    /** The conversation's open activities, its own and its subagents', in any order. */
    activities: readonly HappyAgentActivityCondition[];
    /** Shows them: the side pane, on its Activity tab. */
    onOpen: () => void;
}

/** Which open state leads: one needing a person first, then work under way, then a wait. */
const URGENCY: Record<HappyAgentActivityState, number> = {
    blocked: 0,
    ongoing: 1,
    paused: 2,
    completed: 3,
};

/**
 * HappyAgentActivityHeaderStatus — where a conversation's open activities
 * stand, as a control among its header's: the status pill of the most
 * urgent one (blocked, then ongoing, then paused), and how many are open when
 * there are several. Pressing it shows them in the side pane. With none open
 * it draws nothing.
 */
export function HappyAgentActivityHeaderStatus(props: HappyAgentActivityHeaderStatusProps) {
    const open = props.activities.filter((activity) => activity.state !== "completed");
    const lead = open.reduce<HappyAgentActivityCondition | undefined>(
        (best, each) =>
            best === undefined || URGENCY[each.state] < URGENCY[best.state] ? each : best,
        undefined,
    );
    if (lead === undefined) return null;
    const count = open.length;
    const words = t().conversation.activityHeaderStatus;
    const label =
        count > 1
            ? words.labelCount({ status: happyAgentActivityLabel(lead), count })
            : words.label({ status: happyAgentActivityLabel(lead) });
    return (
        <Tooltip align="end" label={words.show} placement="bottom">
            <button
                aria-label={label}
                className="happy-agent-activity-header-status"
                data-happy-desktop-ui="happy-agent-activity-header-status"
                onClick={props.onOpen}
                type="button"
            >
                <HappyAgentActivityStatusPill
                    outcome={lead.outcome}
                    state={lead.state}
                    status={lead.status}
                />
                {count > 1 ? (
                    <span aria-hidden="true" className="happy-agent-activity-header-status__count">
                        {count}
                    </span>
                ) : null}
            </button>
        </Tooltip>
    );
}
