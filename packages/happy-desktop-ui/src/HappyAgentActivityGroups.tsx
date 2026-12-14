import { Button } from "./Button";
import { HappyAgentActivityCard, type HappyAgentActivityCardProps } from "./HappyAgentActivityCard";
import {
    HappyAgentActivityHistoryRow,
    type HappyAgentActivityHistoryRowProps,
} from "./HappyAgentActivityHistoryRow";

/** An open activity in a group, by its stable id. */
export type HappyAgentActivityGroupCard = HappyAgentActivityCardProps & { readonly id: string };
/** A completed activity in the history, by its stable id. */
export type HappyAgentActivityGroupRow = HappyAgentActivityHistoryRowProps & {
    readonly id: string;
};

export interface HappyAgentActivityGroupsProps {
    /** The conversation's own agent's open activities. */
    own: readonly HappyAgentActivityGroupCard[];
    /** Its subagents' open activities. */
    subagents: readonly HappyAgentActivityGroupCard[];
    /** Its completed activities, newest first. */
    history: readonly HappyAgentActivityGroupRow[];
    /** Older completed activities exist beyond the last one listed. */
    historyHasMore?: boolean;
    historyLoadingMore?: boolean;
    onHistoryMore?: () => void;
}

function GroupHeading(props: { label: string; detail: string }) {
    return (
        <h3 className="happy-agent-activity-groups__heading">
            <span className="happy-agent-activity-groups__label">{props.label}</span>
            <span className="happy-agent-activity-groups__detail">{props.detail}</span>
        </h3>
    );
}

function CardGroup(props: {
    label: string;
    cards: readonly HappyAgentActivityGroupCard[];
    part: string;
}) {
    if (props.cards.length === 0) return null;
    return (
        <section
            className="happy-agent-activity-groups__group"
            data-happy-desktop-ui={`happy-agent-activity-groups-${props.part}`}
        >
            <GroupHeading detail={`${String(props.cards.length)} open`} label={props.label} />
            <div className="happy-agent-activity-groups__cards">
                {props.cards.map(({ id, ...card }) => (
                    <HappyAgentActivityCard key={id} {...card} />
                ))}
            </div>
        </section>
    );
}

/**
 * HappyAgentActivityGroups — one conversation's activities in its side
 * panel's Activity tab: its agent's open cards, its subagents' open cards,
 * and the history of what its agent finished. An empty group is not drawn;
 * with nothing at all, nothing is.
 */
export function HappyAgentActivityGroups(props: HappyAgentActivityGroupsProps) {
    if (props.own.length === 0 && props.subagents.length === 0 && props.history.length === 0)
        return null;
    const finished = `${String(props.history.length)}${props.historyHasMore ? "+" : ""} finished`;
    return (
        <div
            className="happy-agent-activity-groups"
            data-happy-desktop-ui="happy-agent-activity-groups"
        >
            <CardGroup cards={props.own} label="This agent" part="own" />
            <CardGroup cards={props.subagents} label="Subagents" part="subagents" />
            {props.history.length === 0 ? null : (
                <section
                    className="happy-agent-activity-groups__group"
                    data-happy-desktop-ui="happy-agent-activity-groups-history"
                >
                    <GroupHeading detail={finished} label="History" />
                    <div className="happy-agent-activity-groups__rows">
                        {props.history.map(({ id, ...row }) => (
                            <HappyAgentActivityHistoryRow key={id} {...row} />
                        ))}
                    </div>
                    {props.historyHasMore && props.onHistoryMore ? (
                        <div className="happy-agent-activity-groups__more">
                            <Button
                                loading={props.historyLoadingMore === true}
                                onClick={props.onHistoryMore}
                                size="small"
                                variant="ghost"
                            >
                                Show older
                            </Button>
                        </div>
                    ) : null}
                </section>
            )}
        </div>
    );
}
