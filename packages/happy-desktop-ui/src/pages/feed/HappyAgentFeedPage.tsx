import { useState, type CSSProperties } from "react";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { EmptyState } from "../../EmptyState";
import type { IconName } from "../../Icon";
import type { LocalTimeZone } from "../../localTime";
import { SegmentedControl } from "../../SegmentedControl";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { FeedVirtualList, type FeedScrollPosition } from "./FeedVirtualList";
import {
    HAPPY_AGENT_FEED_HEADING_HEIGHT,
    HappyAgentFeedHeading,
    HappyAgentFeedRow,
    happyAgentFeedEntryHeight,
} from "./HappyAgentFeedRow";
import {
    feedSlotsByDate,
    type HappyAgentFeedEntry,
    type HappyAgentFeedListState,
    type HappyAgentFeedSlot,
} from "./feedPresentation";

/**
 * Which entries Activity shows: everything on the team, or the reader's
 * highlights — the rich previews made in the tasks they follow.
 */
export type HappyAgentFeedFilter = "all" | "highlights";

export interface HappyAgentFeedPageProps {
    /** Which entries `feed` holds; the owner applies it and keeps the reader's choice. */
    filter: HappyAgentFeedFilter;
    onFilterChange: (filter: HappyAgentFeedFilter) => void;
    /** Whether the Happy Agent keeps highlights, which is what offers the filter. */
    highlights: boolean;
    /** The reader's feed under the filter, newest change first. */
    feed: HappyAgentFeedListState<HappyAgentFeedEntry>;
    /**
     * How many entries on screen are new to the reader on this visit. Being on
     * the page reads them; they stay marked new until the reader leaves.
     */
    unread: number;
    /** The moment every row's time is told against. */
    now: number;
    zone?: LocalTimeZone;
    /**
     * Entries whose long summaries start opened, as if the reader had asked;
     * after that, which are open is the reader's own choice, kept by the page.
     */
    defaultExpanded?: readonly string[];
    /** Opens what an entry is about. */
    onEntryOpen: (entryId: string) => void;
    /** Reads older entries of the feed. */
    onLoadMore: () => void;
    /**
     * Where the reader left the Activity list, which it opens at, so going
     * back to it finds the entry they opened where it was.
     */
    scrollPosition?: FeedScrollPosition | null;
    onScrollPositionChange?: (position: FeedScrollPosition | null) => void;
    /** Why the Happy Agent cannot take the reader's changes right now. */
    unavailable?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

const FILTERS = [
    { value: "highlights", label: "Highlights" },
    { value: "all", label: "All" },
];

/**
 * HappyAgentFeedPage — what happened on the installation, for one reader:
 * new tasks, bots, documents, todo lists, and artifacts, and changes to them,
 * newest change first, in inset grouped cards under the day they happened —
 * the card lists Happy's phones draw. Changes the reader has not looked at
 * fold into one entry per subject, which rises as it takes in more. An
 * artifact with a cover or a summary is drawn as a post, its summary under
 * the row and its cover across the card. All is everything on the team;
 * Highlights narrows it to the posts made in the tasks the reader follows.
 *
 * One header row names the page with the mark its sidebar row wears and,
 * where the Happy Agent keeps highlights, switches between Highlights and
 * All. There is nothing to mark read here: being on the page reads it.
 *
 * It renders what it is handed and reports each act upward; the lists change
 * when the owner's store does, which it does on its own as things happen.
 */
export function HappyAgentFeedPage(props: HappyAgentFeedPageProps) {
    return (
        <div
            className={["happy-agent-feed", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-feed"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-agent-feed__header"
                mark={<Avatar icon="feed" initials="A" size="xs" tint="red" type="agent" />}
                title="Activity"
                {...(props.highlights
                    ? {
                          trailing: (
                              <SegmentedControl
                                  aria-label="Show"
                                  onChange={(value) =>
                                      props.onFilterChange(value as HappyAgentFeedFilter)
                                  }
                                  segments={FILTERS}
                                  size="small"
                                  value={props.filter}
                              />
                          ),
                      }
                    : {})}
            />
            <FeedActivity {...props} />
        </div>
    );
}

function FeedNotice(props: { title: string; error: string | undefined }) {
    if (props.error === undefined) return null;
    return (
        <div className="happy-agent-feed__notice">
            <Banner tone="danger" title={props.title}>
                {props.error}
            </Banner>
        </div>
    );
}

/** An entry's height at the card's width, its summary opened or not, or a heading's. */
const entrySlotHeight = (
    slot: HappyAgentFeedSlot<HappyAgentFeedEntry>,
    width: number,
    expanded: ReadonlySet<string>,
): number =>
    slot.kind === "heading"
        ? HAPPY_AGENT_FEED_HEADING_HEIGHT
        : happyAgentFeedEntryHeight(slot.row, width, expanded.has(slot.row.id));

/**
 * Entries as their date's cards, newest first. Which posts' summaries the
 * reader opened is theirs alone and lasts while the list is on screen.
 */
function FeedEntryCards(props: {
    label: string;
    list: HappyAgentFeedListState<HappyAgentFeedEntry>;
    now: number;
    zone?: LocalTimeZone;
    empty: {
        readonly loading: string;
        readonly title: string;
        readonly description: string;
        readonly icon: IconName;
    };
    loadingTitle: string;
    defaultExpanded?: readonly string[];
    onOpen: (entryId: string) => void;
    onLoadMore: () => void;
    scrollPosition?: FeedScrollPosition | null;
    onScrollPositionChange?: (position: FeedScrollPosition | null) => void;
}) {
    const list = props.list;
    const [expanded, expandedSet] = useState<ReadonlySet<string>>(
        () => new Set(props.defaultExpanded),
    );
    const expandedChange = (entryId: string, open: boolean) =>
        expandedSet((current) => {
            const next = new Set(current);
            if (open) next.add(entryId);
            else next.delete(entryId);
            return next;
        });
    return (
        <FeedVirtualList
            aria-label={props.label}
            empty={
                <EmptyState
                    description={list.loading ? props.empty.loading : props.empty.description}
                    icon={list.loading ? "clock" : props.empty.icon}
                    size="panel"
                    title={list.loading ? props.loadingTitle : props.empty.title}
                />
            }
            // While the list is still being read, it shows as loading rather
            // than as a list with nothing in it yet.
            hasMore={list.loading ? false : list.hasMore}
            loadingMore={list.loading ? false : list.loadingMore}
            onLoadMore={props.onLoadMore}
            {...(props.scrollPosition === undefined
                ? {}
                : { scrollPosition: props.scrollPosition })}
            {...(props.onScrollPositionChange
                ? { onScrollPositionChange: props.onScrollPositionChange }
                : {})}
            renderSlot={(slot, width) =>
                slot.kind === "heading" ? (
                    <HappyAgentFeedHeading label={slot.label} />
                ) : (
                    <HappyAgentFeedRow
                        entry={slot.row}
                        expanded={expanded.has(slot.row.id)}
                        first={slot.first}
                        last={slot.last}
                        now={props.now}
                        onExpandedChange={expandedChange}
                        onOpen={props.onOpen}
                        width={width}
                        {...(props.zone ? { zone: props.zone } : {})}
                    />
                )
            }
            slotHeight={(slot, width) => entrySlotHeight(slot, width, expanded)}
            slots={feedSlotsByDate(list.items, props.now, props.zone)}
        />
    );
}

function FeedActivity(props: HappyAgentFeedPageProps) {
    const feed = props.feed;
    return (
        <>
            <FeedNotice error={feed.error} title="Activity may be out of date" />
            <FeedEntryCards
                empty={
                    props.filter === "highlights"
                        ? {
                              loading: "Reading your highlights.",
                              title: "No highlights yet",
                              description:
                                  "Highlights are artifacts with a picture or summary, from tasks you're in. Switch to All to see everything on your team.",
                              icon: "spark",
                          }
                        : {
                              loading: "Reading what happened on this Happy Agent.",
                              title: "Nothing has happened yet",
                              icon: "feed",
                              description:
                                  "New tasks, bots, documents, todo lists, and artifacts appear here, with every change to them.",
                          }
                }
                label="Activity"
                list={feed}
                {...(props.defaultExpanded ? { defaultExpanded: props.defaultExpanded } : {})}
                loadingTitle="Loading activity…"
                now={props.now}
                onLoadMore={props.onLoadMore}
                onOpen={props.onEntryOpen}
                {...(props.scrollPosition === undefined
                    ? {}
                    : { scrollPosition: props.scrollPosition })}
                {...(props.onScrollPositionChange
                    ? { onScrollPositionChange: props.onScrollPositionChange }
                    : {})}
                {...(props.zone ? { zone: props.zone } : {})}
            />
        </>
    );
}
