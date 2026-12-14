import {
    HappyAgentActivityMasonry,
    type HappyAgentActivityMasonryCard,
} from "./HappyAgentActivityMasonry";

export interface HappyAgentActivityLiveProps {
    /** The live cards, in the order a new one is placed. */
    cards: readonly HappyAgentActivityMasonryCard[];
    /** How many different agents own them. */
    agentCount: number;
}

/**
 * HappyAgentActivityLive — "Live now" on the Activity page: a heading that
 * counts the open activities and the agents working on them, over their
 * masonry. Nothing is drawn while none are open.
 */
export function HappyAgentActivityLive(props: HappyAgentActivityLiveProps) {
    if (props.cards.length === 0) return null;
    const count = props.cards.length;
    return (
        <section
            aria-label="Live now"
            className="happy-agent-feed-live"
            data-happy-desktop-ui="happy-agent-feed-live"
        >
            <h2 className="happy-agent-feed-live__heading">
                <span aria-hidden="true" className="happy-agent-feed-live__dot" />
                <span className="happy-agent-feed-live__label">Live now</span>
                <span className="happy-agent-feed-live__detail">
                    {`${String(count)} ${count === 1 ? "activity" : "activities"} · ${String(props.agentCount)} ${props.agentCount === 1 ? "agent" : "agents"}`}
                </span>
            </h2>
            <HappyAgentActivityMasonry aria-label="Live activities" cards={props.cards} />
        </section>
    );
}
