import type { HappyMessagingPerson, QuestTreeStore } from "happy-desktop-state";
import type { FakeQuestSeed } from "happy-desktop-state/testing";
import { useSyncExternalStore } from "react";
import type { QuestHost } from "../src/pages/quests/questPresentation";
import coverUrl from "./assets/feed-cover-launch.webp?url";
import steveUrl from "./assets/user-profile-photo.webp?url";

/*
 * One team's quests for the workbench: a relaunch in the middle of its work,
 * one not started, one done, one with a title too long for any row, and a
 * private one. The clock stands still, so a screenshot is the same each time.
 */

export const QUEST_NOW = Date.UTC(2026, 11, 29, 20, 15);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (ms: number): number => QUEST_NOW - ms;

const PEOPLE: readonly HappyMessagingPerson[] = [
    { id: "steve", name: "Steve Korshakov", imageUrl: steveUrl },
    { id: "maya", name: "Maya Okafor" },
    { id: "theo", name: "Theo Lindqvist" },
    { id: "ana", name: "Ana Ribeiro" },
    { id: "jun", name: "Jun Watanabe" },
    { id: "priya", name: "Priya Raghunathan" },
    { id: "sam", name: "Sam Whitlock" },
    { id: "lena", name: "Lena Fischer" },
];
const AGENTS: Readonly<Record<string, string>> = {
    scout: "Pricing scout",
    writer: "Launch writer",
    builder: "Site builder",
    checker: "Link checker",
    relaunch: "Website relaunch",
};

export const questHostFixture: QuestHost = {
    now: QUEST_NOW,
    zone: { timeZone: "America/Los_Angeles" },
    viewerId: "steve",
    people: PEOPLE,
    person: (id) => PEOPLE.find((person) => person.id === id),
    agentName: (id) => AGENTS[id],
    onAgentOpen: () => undefined,
    attachmentUrl: () => coverUrl,
    onAttachmentOpen: () => undefined,
    onAttachmentSave: () => undefined,
    onArtifactOpen: () => undefined,
};

const user = (id: string) => ({ kind: "user", id });
const agent = (id: string, userId = "steve") => ({
    kind: "agent",
    id,
    userId,
    title: AGENTS[id],
});
const worker = (id: string, running: boolean, note: string | null = null) => ({
    agentId: id,
    taskId: id,
    title: AGENTS[id],
    running,
    note,
    since: ago(35 * MINUTE),
});
type Node = FakeQuestSeed["nodes"][number];
const mission = (id: string, questId: string, title: string, more: Partial<Node> = {}): Node => ({
    id,
    kind: "mission",
    questId,
    title,
    status: "in_progress",
    ...more,
});
const task = (id: string, missionId: string, title: string, more: Partial<Node> = {}): Node => ({
    id,
    kind: "task",
    questId: "relaunch",
    missionId,
    title,
    ...more,
});

export const questSeedFixture: FakeQuestSeed = {
    viewerId: "steve",
    users: PEOPLE.map(({ id, name }) => ({ id, name })),
    nodes: [
        {
            id: "relaunch",
            kind: "quest",
            title: "Website relaunch",
            status: "active",
            ownerUserId: "steve",
            fields: { "quest/priority": "high", "quest/due": QUEST_NOW + 16 * DAY },
            workers: [
                worker("builder", true, "Rebuilding the pricing table"),
                worker("scout", true),
                worker("writer", false),
                { hidden: 2 },
            ],
            spend: { costUsd: 41.27, costComplete: false, creditsUsd: 6.5 },
        },
        mission("pages", "relaunch", "New landing pages", {
            assignees: [user("maya"), agent("builder")] as Node["assignees"],
            fields: { "quest/priority": "high", "quest/due": QUEST_NOW + 5 * DAY },
            workers: [worker("builder", true, "Rebuilding the pricing table")],
        }),
        task("hero", "pages", "Write the hero and its three proofs", {
            status: "done",
            assignees: [agent("writer")] as Node["assignees"],
        }),
        task("pricing", "pages", "Rebuild the pricing table so every plan fits on a laptop", {
            status: "in_progress",
            assignees: [agent("builder")] as Node["assignees"],
            workers: [worker("builder", true, "Rebuilding the pricing table")],
            fields: { "quest/priority": "urgent", "quest/due": ago(DAY) },
        }),
        task("legal", "pages", "Get the refund wording approved", {
            status: "blocked",
            blockedOn: ["steve"],
            blockedReason: "Legal wants to know which countries we sell in",
            assignees: [user("theo")] as Node["assignees"],
            fields: { "quest/priority": "high", "quest/risk": "high" },
        }),
        task("dark", "pages", "Check every page in dark mode", {
            fields: { "quest/priority": "low" },
        }),
        task("old", "pages", "Keep the old blog theme", { status: "canceled" }),
        mission("launch", "relaunch", "Launch week", {
            status: "todo",
            assignees: [user("ana")] as Node["assignees"],
            fields: { "quest/priority": "medium" },
        }),
        task("mail", "launch", "Draft the email to customers"),
        task("post", "launch", "Prepare the launch post", {
            status: "in_review",
            assignees: [user("jun"), user("priya"), user("sam")] as Node["assignees"],
        }),
        mission("move", "relaunch", "Move the old content", {
            status: "done",
            workers: [],
        }),
        task("redirects", "move", "Redirect every old address", { status: "done" }),
        task("archive", "move", "Export the comments", { status: "done" }),
        mission("empty", "relaunch", "Translations", { status: "todo" }),
        {
            id: "planning",
            kind: "quest",
            title: "Quarterly planning",
            status: "planned",
            ownerUserId: "steve",
            private: true,
        },
        {
            id: "long",
            kind: "quest",
            title: "Move every customer still on the old billing plan to the new one before the end of the quarter, write to each of them, and answer everyone who writes back",
            status: "blocked",
            blockedOn: ["maya"],
            ownerUserId: "maya",
            fields: { "quest/priority": "urgent", "quest/due": ago(3 * DAY) },
        },
        mission("letters", "long", "Write to each customer", {
            status: "blocked",
            blockedOn: ["maya"],
        }),
        {
            id: "letters-1",
            kind: "task",
            questId: "long",
            missionId: "letters",
            title: "Agree on the new price",
            status: "blocked",
            blockedOn: ["maya"],
        },
        {
            id: "hiring",
            kind: "quest",
            title: "Hire a designer",
            status: "done",
            ownerUserId: "ana",
        },
    ],
    members: {
        relaunch: [
            { agentId: "relaunch", taskId: "relaunch", title: "Website relaunch", running: false },
            worker("builder", true),
            worker("scout", true),
            worker("writer", false),
        ],
        // A subtask of its agent, which is in no quest: only its name is held here.
        subtasks: [worker("checker", true)],
    },
    grants: [
        {
            agentId: "builder",
            nodeId: "pages",
            by: user("steve"),
            at: ago(2 * DAY),
            reason: "Deploys the preview of every landing page",
        },
        { agentId: "checker", nodeId: "launch", by: agent("relaunch"), at: ago(6 * HOUR) },
        { nodeId: "relaunch" },
    ],
    feed: [
        {
            id: "f1",
            nodeId: "pricing",
            at: ago(12 * MINUTE),
            by: agent("builder"),
            kind: "update",
            text: "The table now folds into cards under **900 px**. Two questions are on the board.\n\n- Yearly prices stay on by default\n- The free plan moved to its own line",
            changes: [
                {
                    predicate: "quest/status",
                    label: "Status",
                    from: "todo",
                    to: "in_progress",
                    fromLabel: "To do",
                    toLabel: "In progress",
                },
                { predicate: "quest/priority", label: "Priority", from: "high", to: "urgent" },
            ],
            artifacts: [
                {
                    artifactId: "a1",
                    title: "Pricing page draft",
                    type: "html",
                    by: agent("builder"),
                    at: ago(12 * MINUTE),
                    node: { id: "pricing", kind: "task", title: "Rebuild the pricing table" },
                },
            ],
            attachments: [
                {
                    id: "b".repeat(64),
                    name: "pricing-at-900.png",
                    mimeType: "image/png",
                    size: 184_320,
                    width: 1600,
                    height: 900,
                },
                {
                    id: "c".repeat(64),
                    name: "plan-names.csv",
                    mimeType: "text/csv",
                    size: 2_048,
                },
            ],
        },
        {
            id: "f2",
            nodeId: "pricing",
            at: ago(35 * MINUTE),
            by: agent("builder"),
            kind: "work",
            work: {
                agent: worker("builder", true),
                action: "started",
                nodes: [
                    {
                        id: "pricing",
                        kind: "task",
                        title: "Rebuild the pricing table so every plan fits on a laptop",
                    },
                ],
                note: "Rebuilding the pricing table",
            },
        },
        {
            id: "f0c",
            nodeId: "relaunch",
            at: ago(90 * MINUTE),
            by: user("steve"),
            kind: "grant",
            grant: {
                agent: worker("scout", true),
                action: "taken_back",
                cause: null,
                reason: null,
            },
        },
        {
            id: "f3",
            nodeId: "legal",
            at: ago(3 * HOUR),
            by: user("theo"),
            kind: "update",
            changes: [
                {
                    predicate: "quest/status",
                    label: "Status",
                    from: "in_progress",
                    to: "blocked",
                    fromLabel: "In progress",
                    toLabel: "Blocked",
                },
                {
                    predicate: "quest/blocked_on",
                    label: "Blocked on",
                    from: null,
                    to: [
                        {
                            id: "user:steve",
                            name: "Steve Korshakov",
                            baseType: "user",
                            baseId: "steve",
                        },
                    ],
                },
            ],
        },
        {
            id: "f0b",
            nodeId: "legal",
            at: ago(4 * HOUR),
            by: user("theo"),
            kind: "grant",
            grant: {
                agent: worker("writer", false),
                action: "ended",
                cause: "moved",
                reason: "Sends the terms to the lawyers",
            },
        },
        {
            id: "f4",
            nodeId: "relaunch",
            at: ago(5 * HOUR),
            by: agent("scout"),
            kind: "post",
            postId: "p1",
            text: "Which countries do we sell in on day one?",
        },
        {
            id: "f5",
            nodeId: "relaunch",
            at: ago(DAY),
            by: { kind: "agent", hidden: true },
            kind: "member",
            member: { agent: { hidden: 1 }, action: "joined" },
        },
        {
            id: "f0",
            nodeId: "pages",
            at: ago(2 * DAY),
            by: user("steve"),
            kind: "grant",
            grant: {
                agent: worker("builder", true),
                action: "given",
                cause: null,
                reason: "Deploys the preview of every landing page",
            },
        },
        {
            id: "f6",
            nodeId: "pages",
            at: ago(2 * DAY),
            by: user("maya"),
            kind: "update",
            text: "Copy for the hero is final. Thanks everyone!",
        },
        {
            id: "f7",
            nodeId: "relaunch",
            at: ago(6 * DAY),
            by: user("steve"),
            kind: "created",
        },
    ],
    artifacts: [
        {
            artifactId: "a1",
            title: "Pricing page draft",
            type: "html",
            by: agent("builder"),
            at: ago(12 * MINUTE),
            nodeId: "pricing",
        },
        {
            artifactId: "calculator",
            title: "Price calculator",
            type: "html",
            by: agent("builder"),
            at: ago(HOUR),
            nodeId: "pricing",
            taskArtifact: { agentId: "calculator", taskId: "calculator-task" },
        },
        {
            artifactId: "a2",
            title: "What twelve competitors charge, by plan and by country",
            type: "document",
            by: agent("scout"),
            at: ago(4 * HOUR),
            nodeId: "relaunch",
        },
        {
            artifactId: "a3",
            title: "Launch checklist",
            type: "todo_list",
            by: user("ana"),
            at: ago(3 * DAY),
            nodeId: "launch",
        },
    ],
    posts: [
        {
            id: "p1",
            nodeId: "relaunch",
            title: "Which countries do we sell in on day one?",
            text: "The refund wording and the prices both depend on it. I found three options:\n\n1. **US only**, as today\n2. US and the EU, which needs VAT\n3. Everywhere Stripe works\n\nI'd go with the second. `prices.json` already has euros.",
            by: agent("scout"),
            needs: { kind: "user", userIds: ["steve"] },
            createdAt: ago(5 * HOUR),
            attachments: [
                {
                    id: "d".repeat(64),
                    name: "countries.png",
                    mimeType: "image/png",
                    size: 96_000,
                    width: 1200,
                    height: 675,
                },
            ],
        },
        {
            id: "p2",
            nodeId: "pages",
            title: "Do we keep the blog?",
            text: "It gets 40 visits a day.",
            by: user("maya"),
            needs: { kind: "human" },
            createdAt: ago(DAY),
        },
        {
            id: "p3",
            nodeId: "launch",
            title: "Launch date moved to January 14",
            text: "Everything on the list shifts by a week.",
            by: user("ana"),
            createdAt: ago(3 * DAY),
        },
        {
            id: "p4",
            nodeId: "pages",
            title: "Which font for the headings?",
            by: agent("builder"),
            needs: { kind: "user", userIds: ["maya", "theo"] },
            resolvedAt: ago(2 * DAY),
            resolvedBy: user("maya"),
            createdAt: ago(4 * DAY),
        },
    ],
    comments: [
        {
            id: "c1",
            postId: "p1",
            text: "EU from day one, please. We already have the VAT number.",
            by: user("ana"),
            createdAt: ago(4 * HOUR),
        },
        {
            id: "c2",
            postId: "p1",
            parentId: "c1",
            text: "Then the refund page needs the 14-day rule. I can write it today.",
            by: agent("writer"),
            createdAt: ago(3.8 * HOUR),
        },
        {
            id: "c3",
            postId: "p1",
            parentId: "c2",
            text: "Is 14 days calendar or working days?",
            by: user("theo"),
            needs: { kind: "user", userIds: ["steve"] },
            createdAt: ago(3.5 * HOUR),
        },
        {
            id: "c4",
            postId: "p1",
            parentId: "c1",
            text: "",
            deleted: true,
            by: user("jun"),
            createdAt: ago(3 * HOUR),
        },
        {
            id: "c5",
            postId: "p1",
            parentId: "c4",
            text: "Agreed.",
            by: user("priya"),
            createdAt: ago(2 * HOUR),
        },
        {
            id: "c6",
            postId: "p1",
            text: "Norway is not in the EU, so it needs its own line in the table.",
            by: { kind: "agent", hidden: true },
            createdAt: ago(HOUR),
            editedAt: ago(50 * MINUTE),
        },
        { id: "c7", postId: "p4", text: "Figtree.", by: user("maya"), createdAt: ago(2 * DAY) },
    ],
    workflows: ["relaunch"],
    spend: {
        costUsd: 41.27,
        costComplete: false,
        creditsUsd: 6.5,
        tokens: {
            "claude-code": {
                "claude-opus-5-6": { input: 1_840_000, output: 212_000, cacheRead: 9_400_000 },
            },
            codex: { "gpt-5.6-sol": { input: 620_000, output: 98_000 } },
        },
        byMission: [
            {
                nodeId: "pages",
                title: "New landing pages",
                costUsd: 28.9,
                costComplete: true,
                creditsUsd: 4.1,
                tokens: 8_300_000,
            },
            {
                nodeId: "launch",
                title: "Launch week",
                costUsd: 7.12,
                costComplete: false,
                creditsUsd: 2.4,
                tokens: 2_600_000,
            },
            {
                nodeId: null,
                title: null,
                costUsd: 5.25,
                costComplete: true,
                creditsUsd: 0,
                tokens: 1_270_000,
            },
        ],
        byTask: [
            {
                taskId: "builder",
                agentId: "builder",
                title: "Site builder",
                costUsd: 24.4,
                costComplete: true,
                creditsUsd: 4.1,
                tokens: 7_100_000,
            },
            {
                taskId: "scout",
                agentId: "scout",
                title: "Pricing scout",
                costUsd: 11.87,
                costComplete: false,
                creditsUsd: 0,
                tokens: 3_900_000,
            },
            {
                taskId: null,
                agentId: null,
                title: null,
                hidden: 2,
                costUsd: 5,
                costComplete: true,
                creditsUsd: 2.4,
                tokens: 1_170_000,
            },
        ],
        byDay: [
            { day: "2026-12-26", costUsd: 6.1, costComplete: true, creditsUsd: 0, tokens: 1e6 },
            { day: "2026-12-27", costUsd: 9.4, costComplete: true, creditsUsd: 2, tokens: 3e6 },
            { day: "2026-12-28", costUsd: 14.02, costComplete: false, creditsUsd: 2, tokens: 5e6 },
            { day: "2026-12-29", costUsd: 11.75, costComplete: true, creditsUsd: 2.5, tokens: 3e6 },
        ],
        since: ago(6 * DAY),
    },
};

/** A store's snapshot, with its reads running for as long as the specimen is drawn. */
export function useQuestSnapshot<Snapshot>(store: {
    get(): Snapshot;
    subscribe(listener: () => void): () => void;
}): Snapshot {
    return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** A tree with these quests and missions open, as a reader left it. */
export function questTreeOpen(tree: QuestTreeStore, ids: readonly string[]): QuestTreeStore {
    for (const id of ids) tree.nodeFoldUpdate(id, true);
    return tree;
}
