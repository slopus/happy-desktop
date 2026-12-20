import type { HappyAgentAutomatonStatus } from "happy-desktop-state";
import type { CSSProperties, ReactNode } from "react";
import {
    HappyAgentActivityStatusPill,
    happyAgentActivityUpdatedText,
} from "../../HappyAgentActivityCard";
import { t } from "happy-desktop-i18n";

export interface HappyAgentAutomatonStatusCardProps {
    status: HappyAgentAutomatonStatus;
    /** The moment "Updated 2m ago" is told against. */
    now: number;
    /** What the card opens with above the status, such as whose status it is. */
    lead?: ReactNode;
    /** A control at the trailing end of the status's row, such as one that stops it. */
    action?: ReactNode;
    /** What the card closes with below the status, such as a log of its work. */
    foot?: ReactNode;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentAutomatonStatusCard — where an automaton stands, as its agents
 * last wrote it: the activity status pill (its tone the real state and
 * outcome, its words and glyph the agent's when it set them) with when it
 * changed, then the status's title and its one-sentence summary. A blocked
 * automaton wears the warning's amber rim, as a blocked activity does.
 */
export function HappyAgentAutomatonStatusCard(props: HappyAgentAutomatonStatusCardProps) {
    const { status } = props;
    return (
        <section
            aria-label={t().surfaces.automaton.status}
            className={["happy-automaton-status", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-automaton-status"
            data-state={status.state}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.lead}
            <div className="happy-automaton-status__head">
                <HappyAgentActivityStatusPill
                    outcome={status.outcome}
                    state={status.state}
                    status={status.status}
                />
                <span className="happy-automaton-status__updated">
                    {happyAgentActivityUpdatedText(status.updatedAt, props.now)}
                </span>
                {props.action}
            </div>
            <h2 className="happy-automaton-status__title">{status.title}</h2>
            {status.summary === "" ? null : (
                <p className="happy-automaton-status__summary">{status.summary}</p>
            )}
            {props.foot}
        </section>
    );
}
