import { useState } from "react";
import { Button } from "../../src/Button";
import { HappyAgentActivityPanel } from "../../src/HappyAgentActivityPanel";
import {
    HappyAgentActivityCard,
    HappyAgentActivityStatusPill,
    type HappyAgentActivityAgent,
    type HappyAgentActivityCardProps,
} from "../../src/HappyAgentActivityCard";
import { HappyAgentActivityGroups } from "../../src/HappyAgentActivityGroups";
import { HappyAgentActivityHistoryRow } from "../../src/HappyAgentActivityHistoryRow";
import { HappyAgentActivityLive } from "../../src/HappyAgentActivityLive";
import { HappyAgentFeedPage } from "../../src/pages/feed/HappyAgentFeedPage";
import {
    blockedDocument,
    designDocument,
    pausedDocument,
    releaseDocument,
    researchDocument,
    screenshotsDocument,
    triageDocument,
} from "../activityFixtures";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { base, entries, ready } from "./HappyAgentFeedBlueprintPage";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-401";

/** Every time is told against this moment, so each capture is the same. */
const NOW = 1_760_100_000_000;
const MINUTE = 60_000;

const agent = (
    name: string,
    place: string,
    tint: HappyAgentActivityAgent["face"]["tint"],
    initials: string,
): HappyAgentActivityAgent => ({
    name,
    place,
    face: { type: "agent", initials, ...(tint ? { placeholderSeed: `${tint}-${initials}` } : {}) },
});

const releaseBot = agent("Release Bot", "Bot", "orange", "RB");
const designTask = agent("Design Gen UI activities", "Task · Steve", "blue", "DA");

type Card = HappyAgentActivityCardProps & { readonly id: string };

const card = (
    id: string,
    props: Omit<HappyAgentActivityCardProps, "now" | "still" | "outcome" | "status"> &
        Partial<Pick<HappyAgentActivityCardProps, "outcome" | "status">>,
): Card => ({ id, now: NOW, still: true, outcome: null, status: null, ...props });

const release = card("release", {
    title: "Desktop 2026.12.3 preview",
    agent: releaseBot,
    render: releaseDocument,
    state: "ongoing",
    status: { label: "Signing", icon: "lock" },
    updatedAt: NOW - 40_000,
});
const blocked = card("blocked", {
    title: "Sidebar.chaos flake in WebKit",
    agent: agent("Fix flaky sidebar chaos test", "Subtask of Sidebar polish", "green", "FT"),
    render: blockedDocument,
    state: "blocked",
    status: { label: "Needs Steve", icon: "user" },
    updatedAt: NOW - 18 * MINUTE,
});
const design = card("design", {
    title: "Activities: backend + desktop",
    agent: designTask,
    render: designDocument,
    state: "ongoing",
    updatedAt: NOW - 10_000,
});
const research = card("research", {
    title: "Research 4 new sign-ups",
    agent: agent("Chief of Staff", "Bot", "purple", "CS"),
    render: researchDocument,
    state: "ongoing",
    updatedAt: NOW - 2 * MINUTE,
});
const triage = card("triage", {
    title: "Triage Discord #bugs",
    agent: agent("Support Bot", "Bot", "teal", "SB"),
    render: triageDocument,
    state: "ongoing",
    updatedAt: NOW - 5 * MINUTE,
});
const paused = card("paused", {
    title: "Move producers to hc-events",
    agent: agent("Move events to hc-events", "Task · Kirill", "indigo", "HE"),
    render: pausedDocument,
    state: "paused",
    status: { label: "Until Tue", icon: "clock" },
    updatedAt: NOW - 3 * 60 * MINUTE,
});
const screenshots = card("screenshots", {
    title: "Screenshots of 4 screens",
    agent: agent("Render screenshots", "Subtask of Design Gen UI activities", "red", "BM"),
    render: screenshotsDocument,
    state: "ongoing",
    updatedAt: NOW - 12_000,
});

const LIVE: readonly Card[] = [release, blocked, design, research, triage, paused];

const liveCards = (cards: readonly Card[]) =>
    cards.map(({ id, ...props }) => ({ id, content: <HappyAgentActivityCard {...props} /> }));

const agentCount = (cards: readonly Card[]) => new Set(cards.map((each) => each.agent.name)).size;

/** Completed activities as the side panel keeps them: each the card it finished with. */
const finished: readonly Card[] = [
    card("finished-release", {
        title: "Desktop 2026.12.2",
        agent: releaseBot,
        render: releaseDocument,
        state: "completed",
        outcome: "success",
        status: { label: "Shipped", icon: "check" },
        updatedAt: NOW - 2 * 60 * MINUTE,
    }),
    card("finished-paused", {
        title: "Move producers to hc-events",
        agent: designTask,
        render: pausedDocument,
        state: "completed",
        outcome: "canceled",
        updatedAt: NOW - 5 * 60 * MINUTE,
    }),
];

/** Completed activities, with the real outcome's colour beside the agent's own words. */
const history = [
    {
        id: "h-survey",
        title: "Survey existing Activity surfaces",
        outcome: "success",
        status: null,
        summary: "12 min, three surfaces found",
    },
    {
        id: "h-prototype",
        title: "Prototype in real renderer",
        outcome: "canceled",
        status: null,
        summary: "Fonts not vendored, used mockups",
    },
    {
        id: "h-install",
        title: "Install desktop dependencies",
        outcome: "failure",
        status: null,
        summary: "Sandbox has no registry access",
    },
    {
        id: "h-postgres",
        title: "Upgrade staging Postgres to 17",
        outcome: "failure",
        status: { label: "Rolled back", icon: "arrow-down" },
        summary: "Replica lag exceeded 30 s",
    },
] as const;

/** The masonry live: complete a card and it fades out, add one and it takes the shortest column. */
function LiveMasonry() {
    const [cards, cardsSet] = useState<readonly Card[]>(LIVE);
    const [added, addedSet] = useState(0);
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: "100%" }}>
            <div style={{ display: "flex", gap: 8 }}>
                <Button
                    disabled={cards.length === 0}
                    onClick={() => cardsSet((held) => held.slice(1))}
                    size="small"
                    variant="secondary"
                >
                    Complete the first
                </Button>
                <Button
                    onClick={() => {
                        addedSet(added + 1);
                        cardsSet((held) => [
                            ...held,
                            { ...screenshots, id: `screenshots-${String(added)}` },
                        ]);
                    }}
                    size="small"
                    variant="secondary"
                >
                    Start one
                </Button>
            </div>
            <HappyAgentActivityLive agentCount={agentCount(cards)} cards={liveCards(cards)} />
        </div>
    );
}

/** The conversation side panel's Activity tab with the activity groups leading it. */
function SidePanel() {
    return (
        <div
            style={{
                display: "flex",
                width: 400,
                height: 760,
                background: "var(--surface)",
                borderLeft: "1px solid var(--divider)",
            }}
        >
            <HappyAgentActivityPanel
                backgroundProcesses={[]}
                leading={
                    <HappyAgentActivityGroups
                        history={finished}
                        historyHasMore
                        onHistoryMore={() => undefined}
                        own={[{ ...design, id: design.id }]}
                        subagents={[{ ...screenshots, onAgentOpen: () => undefined }]}
                    />
                }
                now={NOW}
                placement="panel"
                subagents={[]}
                tasks={[]}
            />
        </div>
    );
}

export function HappyAgentActivityBlueprintPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="An agent's live Gen UI progress card, its status pill, the masonry of live cards that leads the Activity page, a completed activity's history row, and the groups of a conversation's Activity tab."
            title="Activities"
            width={1240}
        >
            <Specimen
                detail="Tone follows state and outcome; words and glyph follow the agent's override. A failure labelled “Shipped” is still red."
                label="Status pill"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: 16 }}>
                    <HappyAgentActivityStatusPill outcome={null} state="ongoing" status={null} />
                    <HappyAgentActivityStatusPill outcome={null} state="blocked" status={null} />
                    <HappyAgentActivityStatusPill outcome={null} state="paused" status={null} />
                    <HappyAgentActivityStatusPill
                        outcome="success"
                        state="completed"
                        status={null}
                    />
                    <HappyAgentActivityStatusPill
                        outcome="failure"
                        state="completed"
                        status={null}
                    />
                    <HappyAgentActivityStatusPill
                        outcome="canceled"
                        state="completed"
                        status={null}
                    />
                    <HappyAgentActivityStatusPill
                        outcome={null}
                        state="blocked"
                        status={{ label: "Needs Steve", icon: "user" }}
                    />
                    <HappyAgentActivityStatusPill
                        outcome={null}
                        state="paused"
                        status={{ label: "Until Tue", icon: "clock" }}
                    />
                    <HappyAgentActivityStatusPill
                        outcome="failure"
                        state="completed"
                        status={{ label: "Shipped", icon: "star" }}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="Header opens the agent; body is the agent's Gen UI document; a blocked card wears an amber rim."
                label="Activity card"
                number="02"
                stage="surface"
            >
                <div style={{ display: "flex", gap: 16, padding: 16, alignItems: "flex-start" }}>
                    {[release, blocked].map(({ id, ...props }) => (
                        <div key={id} style={{ width: 420 }}>
                            <HappyAgentActivityCard {...props} onAgentOpen={() => undefined} />
                        </div>
                    ))}
                </div>
            </Specimen>

            <FullScreenSpecimen
                detail="Live now leads the Activity page in the Feed's column: three columns at this width, the Feed's date cards below."
                label="Activity page, live now"
                number="03"
                screen="03-live-1280x900"
                window={{ width: 1280, height: 900 }}
            >
                <HappyAgentFeedPage
                    {...base}
                    feed={ready(entries.map((entry) => ({ ...entry, unread: false })))}
                    leading={<HappyAgentActivityLive agentCount={6} cards={liveCards(LIVE)} />}
                    unread={0}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="A narrower window: two columns."
                label="Activity page, two columns"
                number="04"
                screen="04-live-900x760"
                window={{ width: 900, height: 760 }}
            >
                <HappyAgentFeedPage
                    {...base}
                    feed={ready(entries.map((entry) => ({ ...entry, unread: false })))}
                    leading={<HappyAgentActivityLive agentCount={6} cards={liveCards(LIVE)} />}
                    unread={0}
                />
            </FullScreenSpecimen>

            <Specimen
                detail="Interactive: completing a card fades it out and the cards below glide up once; a new card takes the shortest column and stays there."
                label="Masonry, live"
                number="05"
                stage="surface"
            >
                <div style={{ display: "flex", width: 1000, padding: 16 }}>
                    <LiveMasonry />
                </div>
            </Specimen>

            <Specimen
                detail="The outcome dot keeps the real colour; the words are the agent's label or the default, then the final summary."
                label="History row"
                number="06"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", width: 400, padding: 8 }}>
                    {history.map(({ id, ...row }) => (
                        <HappyAgentActivityHistoryRow key={id} {...row} />
                    ))}
                </div>
            </Specimen>

            <FullScreenSpecimen
                detail="A conversation's Activity tab: This agent, Subagents and History lead it."
                label="Side panel"
                number="07"
                screen="07-side-panel-400x760"
                window={{ width: 400, height: 760 }}
            >
                <SidePanel />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
