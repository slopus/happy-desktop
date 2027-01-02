import type { ReactNode } from "react";
import { Button } from "./Button";
import { HappyAgentActivityCard, type HappyAgentActivityCardProps } from "./HappyAgentActivityCard";
import { t } from "happy-desktop-i18n";

/** An activity in a group, open or completed, by its stable id. */
export type HappyAgentActivityGroupCard = HappyAgentActivityCardProps & { readonly id: string };

export interface HappyAgentActivityGroupsProps {
    /** The previews the agent has open on its computer, leading the groups. */
    previews?: ReactNode;
    /** The conversation's own agent's open activities. */
    own: readonly HappyAgentActivityGroupCard[];
    /** Its subagents' open activities. */
    subagents: readonly HappyAgentActivityGroupCard[];
    /** Its completed activities, newest first, each drawn as the card it finished with. */
    history: readonly HappyAgentActivityGroupCard[];
    /** Older completed activities exist beyond the last one listed. */
    historyHasMore?: boolean;
    historyLoadingMore?: boolean;
    onHistoryMore?: () => void;
    /** Draws the open cards alone, under no heading. */
    headingsHidden?: boolean;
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
    headingHidden?: boolean;
}) {
    if (props.cards.length === 0) return null;
    return (
        <section
            className="happy-agent-activity-groups__group"
            data-happy-desktop-ui={`happy-agent-activity-groups-${props.part}`}
        >
            {props.headingHidden ? null : (
                <GroupHeading
                    detail={t().conversation.activityGroups.open({ count: props.cards.length })}
                    label={props.label}
                />
            )}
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
 * and the history of what its agent finished, each card as it finished. An empty group is not drawn;
 * with nothing at all, nothing is.
 */
export function HappyAgentActivityGroups(props: HappyAgentActivityGroupsProps) {
    if (
        !props.previews &&
        props.own.length === 0 &&
        props.subagents.length === 0 &&
        props.history.length === 0
    )
        return null;
    const words = t().conversation.activityGroups;
    const finished = props.historyHasMore
        ? words.finishedMore({ count: props.history.length })
        : words.finished({ count: props.history.length });
    return (
        <div
            className="happy-agent-activity-groups"
            data-happy-desktop-ui="happy-agent-activity-groups"
        >
            {props.previews}
            <CardGroup
                cards={props.own}
                headingHidden={props.headingsHidden}
                label={words.thisAgent}
                part="own"
            />
            <CardGroup
                cards={props.subagents}
                headingHidden={props.headingsHidden}
                label={words.subagents}
                part="subagents"
            />
            {props.history.length === 0 ? null : (
                <section
                    className="happy-agent-activity-groups__group"
                    data-happy-desktop-ui="happy-agent-activity-groups-history"
                >
                    <GroupHeading detail={finished} label={words.history} />
                    <div className="happy-agent-activity-groups__cards">
                        {props.history.map(({ id, ...card }) => (
                            <HappyAgentActivityCard key={id} {...card} />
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
                                {words.showOlder}
                            </Button>
                        </div>
                    ) : null}
                </section>
            )}
        </div>
    );
}
