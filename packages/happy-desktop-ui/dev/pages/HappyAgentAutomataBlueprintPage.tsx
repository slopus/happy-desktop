import { useState, type ReactNode } from "react";
import {
    happyAgentAutomatonLog,
    happyAgentConversationAgentAuthor,
    happyAgentConversationProject,
    type ChatElement,
    type ComposerSnapshot,
    type ConversationEntry,
    type HappyAgentAutomatonId,
    type HappyAgentAutomatonStatus,
    type HappyAgentCanvasArrow,
    type HappyAgentCanvasSide,
    type HappyAgentCanvasWidgetId,
    type HappyAgentTranscriptDisplay,
} from "happy-desktop-state";
import { ComposerModelControl } from "../../src/ComposerModelControl";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { EmptyState } from "../../src/EmptyState";
import type { HappyAgentActivityCardProps } from "../../src/HappyAgentActivityCard";
import { happyAgentComposerModelControlProps } from "../../src/happyAgentComposerModelControl";
import {
    HappyAgentAutomatonPage,
    type HappyAgentAutomatonView,
} from "../../src/pages/automata/HappyAgentAutomatonPage";
import { HappyAgentAutomatonStatusCard } from "../../src/pages/automata/HappyAgentAutomatonStatusCard";
import { AppShell } from "../../src/AppShell";
import { Sidebar, type SidebarSection } from "../../src/Sidebar";
import { releaseDocument } from "../activityFixtures";
import coast from "../assets/genui/assets/coast.jpg?url";
import releaseNotesPdf from "../assets/automata/release-notes.pdf?url";
import { HappyAgentBotSettingsDialog } from "../../src/HappyAgentBotSettingsDialog";
import type { HappyAgentAutomatonCanvasLayerProps } from "../../src/pages/automata/HappyAgentAutomatonCanvasLayer";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { happyAgentMenus } from "./happyAgentChatFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-069";

const WINDOW = { width: 1280, height: 720 } as const;
const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 16, 18, 0);
const noop = () => undefined;

const AUTOMATON_ID = "a1automatonreleasewatch1" as HappyAgentAutomatonId;
const ROOT_AGENT = "a1rootagent0000000000001";

const status = (
    state: HappyAgentAutomatonStatus["state"],
    rest: Partial<HappyAgentAutomatonStatus> = {},
): HappyAgentAutomatonStatus => ({
    state,
    outcome: null,
    title: "Watching the desktop preview",
    summary: "Build 2026.12.4-preview.2 is notarizing; I'll post when it reaches the update feed.",
    status: null,
    updatedAt: NOW - 2 * MINUTE,
    agentId: "a1rootagent0000000000001",
    ...rest,
});

const STATUSES: readonly { readonly label: string; readonly status: HappyAgentAutomatonStatus }[] =
    [
        {
            label: "Paused · as created",
            status: status("paused", {
                title: "Starting",
                summary: "Waiting for its first goal.",
                agentId: null,
                updatedAt: NOW - 20_000,
            }),
        },
        { label: "Ongoing", status: status("ongoing") },
        {
            label: "Ongoing · agent's label and icon",
            status: status("ongoing", { status: { label: "Notarizing", icon: "bolt" } }),
        },
        {
            label: "Blocked · agent's label",
            status: status("blocked", {
                title: "Waiting for release approval",
                summary: "The preview is built and signed. It needs Steve to approve publishing.",
                status: { label: "Needs Steve" },
                updatedAt: NOW - 14 * MINUTE,
            }),
        },
        {
            label: "Paused",
            status: status("paused", {
                title: "Waiting for the nightly build",
                summary: "Nothing to do until tonight's build lands around 02:00.",
                updatedAt: NOW - 3 * 60 * MINUTE,
            }),
        },
        {
            label: "Completed · success",
            status: status("completed", {
                outcome: "success",
                title: "Preview published",
                summary: "2026.12.4-preview.2 is live on the update feed and verified on macOS.",
                updatedAt: NOW - 26 * 60 * MINUTE,
            }),
        },
        {
            label: "Completed · failure",
            status: status("completed", {
                outcome: "failure",
                title: "Notarization failed",
                summary:
                    "Apple rejected the bundle: the helper is not signed with the hardened runtime.",
            }),
        },
        {
            label: "Completed · canceled",
            status: status("completed", {
                outcome: "canceled",
                title: "Release called off",
                summary: "Steve asked to skip this preview.",
            }),
        },
    ];

const automaton = (
    state: HappyAgentAutomatonStatus,
    rest: Partial<HappyAgentAutomatonView> = {},
): HappyAgentAutomatonView => ({
    name: "Release watcher",
    face: { placeholderSeed: AUTOMATON_ID },
    status: state,
    log: LOG,
    subtasks: 2,
    archived: false,
    ...rest,
});

/*
 * The automaton's root agent's transcript exactly as the agent routes serve
 * it: the person's messages, and the agent's thinking, its own text, its tool
 * calls and their results, and the `automaton_reply` calls it answers people
 * with. The chat below is this transcript through the app's own projection.
 */
let elementAt = 0;
const element = <T extends ChatElement["kind"]>(
    groupId: string,
    minutesAgo: number,
    rest: Omit<Extract<ChatElement, { kind: T }>, "id" | "groupId" | "runId" | "createdAt">,
): Extract<ChatElement, { kind: T }> =>
    ({
        id: `e${String((elementAt += 1))}`,
        groupId,
        runId: `run-${groupId}`,
        createdAt: NOW - minutesAgo * MINUTE,
        ...rest,
    }) as Extract<ChatElement, { kind: T }>;

const person = (groupId: string, minutesAgo: number, text: string, who: "steve" | "ada") =>
    element<"user_message">(groupId, minutesAgo, {
        kind: "user_message",
        messageId: `m-${groupId}`,
        authority: "server",
        identity: who === "steve" ? null : "u2ada",
        delivery: "sent",
        text,
        ...(who === "ada" ? { profile: { id: "u2ada", name: "Ada Park", avatar: null } } : {}),
    } as never);

const tool = (
    groupId: string,
    minutesAgo: number,
    name: string,
    args: Record<string, unknown>,
    result = "ok",
) =>
    element<"tool_call">(groupId, minutesAgo, {
        kind: "tool_call",
        toolCallId: `call-${String(elementAt)}`,
        name,
        arguments: args,
        argumentsComplete: true,
        status: "succeeded",
        result,
    });

const reply = (groupId: string, minutesAgo: number, text: string) =>
    tool(groupId, minutesAgo, "automaton_reply", { text }, "Sent.");

const log = (groupId: string, minutesAgo: number, text: string) =>
    tool(groupId, minutesAgo, "automaton_log", { text }, "Logged.");

const runEnd = (groupId: string, minutesAgo: number) =>
    element<"group_end">(groupId, minutesAgo, {
        kind: "group_end",
        outcome: "success",
        reason: "completed",
        startedAt: NOW - (minutesAgo + 2) * MINUTE,
        endedAt: NOW - minutesAgo * MINUTE,
        elapsedMs: 2 * MINUTE,
        turnStartedAt: NOW - (minutesAgo + 2) * MINUTE,
        turnElapsedMs: 2 * MINUTE,
        modelTurn: true,
    });

const TRANSCRIPT: readonly ChatElement[] = [
    person("g1", 52, "Watch the desktop preview release and tell me when it's live.", "steve"),
    element<"thinking">("g1", 52, {
        kind: "thinking",
        text: "I should find the release workflow and follow its run.",
        complete: true,
    }),
    tool("g1", 51, "exec_command", {
        command: "gh run list --workflow desktop-release.yml -L 1",
        description: "Find the release run",
    }),
    log("g1", 51, "Release run 4821 started: desktop preview, macOS and Windows."),
    element<"agent_text">("g1", 51, {
        kind: "agent_text",
        messageId: "t1",
        text: "Found run 4821, building now. I'll watch it.",
        complete: true,
    }),
    reply(
        "g1",
        50,
        "On it. The preview build started a few minutes ago; I'll tell you when it's on the update feed.",
    ),
    runEnd("g1", 50),
    person("g2", 31, "Does it include the sidebar fix?", "ada"),
    tool("g2", 30, "exec_command", { command: "git log --oneline v2026.12.3..HEAD" }),
    reply(
        "g2",
        30,
        "Yes. **Sidebar rows no longer jump on drop** is in this build.\n\nIt ships with 11 other changes; the full list is in the release notes.",
    ),
    log("g2", 30, "Confirmed the sidebar drop fix is in this build."),
    runEnd("g2", 30),
    log("g3", 12, "Build finished on all platforms in 18m."),
    log("g3", 9, "Signing done; submitted to Apple for notarization."),
    tool("g3", 5, "web_fetch", { url: "https://github.com/slopus/happy/actions/runs/4821" }),
    tool("g3", 4, "create_subtask", { title: "Verify the preview on macOS" }),
    log("g3", 4, "Started a subtask to check the build on a Mac."),
    tool("g3", 3, "exec_command", {
        command: "xcrun notarytool info 7f1c",
        description: "Check notarization",
    }),
    log("g3", 3, "Notarization in progress (7f1c); checking again in 5 minutes."),
    reply(
        "g3",
        2,
        "Signed and notarizing.\n\nA subtask is checking the build on macOS; I'll post once Apple accepts it.",
    ),
    runEnd("g3", 2),
];

/** The automaton as the identity source names its root agent, as a bot's row names a bot. */
const IDENTITY = {
    name: "Release watcher",
    face: { kind: "placeholder", seed: AUTOMATON_ID },
} as const;
const AUTHOR = happyAgentConversationAgentAuthor(IDENTITY);

const conversation = (
    elements: readonly ChatElement[],
    display: HappyAgentTranscriptDisplay,
): readonly ConversationEntry[] =>
    happyAgentConversationProject({
        elements,
        sessionId: ROOT_AGENT,
        display,
        ...(display === "automatonReplies" ? { agent: IDENTITY } : {}),
        showReasoning: true,
        ephemeral: [],
        pendingUserInputs: [],
        answeredUserInputs: [],
        expandedGroupIds: new Set(["g1", "g2", "g3"]),
        subagents: [],
    });

const REPLIES = conversation(TRANSCRIPT, "automatonReplies");
/** Its card's log: the same transcript's `automaton_log` lines, which the chat never shows. */
const LOG = happyAgentAutomatonLog(TRANSCRIPT, []);
const FULL = conversation(TRANSCRIPT, "full");

/** Its tree's open activities, as the Activity page draws each: its own, then a subtask's. */
const ACTIVITIES: readonly (HappyAgentActivityCardProps & { readonly id: string })[] = [
    {
        id: "a-release",
        title: "Desktop 2026.12.4 preview",
        agent: {
            name: "Release watcher",
            place: "Automaton",
            face: { type: "agent", initials: "RW", placeholderSeed: AUTOMATON_ID },
        },
        render: releaseDocument,
        state: "ongoing",
        outcome: null,
        status: { label: "Notarizing", icon: "lock" },
        updatedAt: NOW - 2 * MINUTE,
        now: NOW,
        still: true,
    },
    {
        id: "a-mac",
        title: "Verify the preview on macOS",
        agent: {
            name: "Verify the preview on macOS",
            place: "Subtask of Release watcher",
            face: { type: "agent", initials: "VP", placeholderSeed: "verify-macos" },
        },
        // A picture the server compiled into the card, served as the activity's media.
        render: {
            genuiRender: 1,
            compiler: "1.0.0",
            fallback: "Installed the preview; the first screen renders.",
            root: "root",
            elements: {
                root: { type: "box", props: { gap: "blocks" }, children: ["title", "pic"] },
                title: {
                    type: "text",
                    props: { role: "title", spans: [{ text: "First launch on macOS 26" }] },
                },
                pic: {
                    type: "image",
                    props: {
                        file: "media/0",
                        width: 1200,
                        height: 900,
                        thumbhash: "1QcSHQRnh493V4dIh4eXh1h4kJUI",
                        alt: "The first screen after launch",
                        shape: "landscape",
                        role: "figure",
                    },
                },
            },
        },
        images: [
            {
                file: "media/0",
                url: coast,
                width: 1200,
                height: 900,
                thumbhash: "1QcSHQRnh493V4dIh4eXh1h4kJUI",
            },
        ],
        state: "ongoing",
        outcome: null,
        status: null,
        updatedAt: NOW - 3 * MINUTE,
        now: NOW,
        still: true,
    },
];

/** An arrow on the fixture canvas: a few fields, the rest as the plainest arrow. */
const arrow = (
    id: string,
    from: readonly [string, HappyAgentCanvasSide, number],
    to: readonly [string, HappyAgentCanvasSide, number],
    rest: Partial<Omit<HappyAgentCanvasArrow, "id" | "from" | "to">>,
): HappyAgentCanvasArrow => ({
    id: id as HappyAgentCanvasArrow["id"],
    from: { widget: from[0] as HappyAgentCanvasWidgetId, side: from[1], index: from[2] },
    to: { widget: to[0] as HappyAgentCanvasWidgetId, side: to[1], index: to[2] },
    shape: "straight",
    line: "solid",
    width: 2,
    color: "muted",
    heads: "end",
    label: null,
    ...rest,
});

/** A page widget's markup, as its route answers it: plain markup and styles. */
const DOWNLOADS_HTML = `<!doctype html><html><head><style>
body{margin:0;padding:12px;font:12px/16px system-ui,sans-serif;color:#333}
h1{font-size:13px;margin:0 0 8px}
.row{display:flex;align-items:center;gap:8px;margin:6px 0}
.row span{width:64px;color:#666}
.bar{height:12px;border-radius:3px;background:#2baccc}
</style></head><body>
<h1>Preview downloads, last 24 h</h1>
<div class="row"><span>macOS</span><div class="bar" style="width:70%"></div>412</div>
<div class="row"><span>Windows</span><div class="bar" style="width:44%"></div>261</div>
<div class="row"><span>Linux</span><div class="bar" style="width:18%"></div>104</div>
<p style="color:#888">Updated by Release watcher every 10 minutes.</p>
</body></html>`;

/** A small Gen UI note, as the agent compiles one. */
const NOTES_DOCUMENT = {
    genuiRender: 1,
    compiler: "1.0.0",
    fallback: "Next: publish once Apple accepts the build.",
    root: "root",
    elements: {
        root: { type: "box", props: { gap: "inline" }, children: ["next", "then"] },
        next: {
            type: "text",
            props: {
                role: "body",
                spans: [
                    { text: "Next: ", strong: true },
                    { text: "publish once Apple accepts the build." },
                ],
            },
        },
        then: {
            type: "text",
            props: { role: "note", spans: [{ text: "Then smoke-test on happy-mac-1." }] },
        },
    },
} as const;

/**
 * A canvas as its agent lays one out: a Gen UI checklist, a live activity
 * and a page beside its card, a note under them, and arrows of every shape,
 * line, width, colour and head, some to its card ("base").
 */
const CANVAS: HappyAgentAutomatonCanvasLayerProps = {
    widgets: [
        {
            id: "checklist",
            x: 15,
            y: 0,
            w: 11,
            h: 10,
            title: "Release checklist",
            body: { kind: "genui", render: releaseDocument },
        },
        {
            id: "mac",
            x: 15,
            y: 13,
            w: 11,
            h: 11,
            title: null,
            body: { kind: "activity", card: { ...ACTIVITIES[1]! } },
        },
        {
            id: "downloads",
            x: 30,
            y: 0,
            w: 12,
            h: 8,
            title: "Downloads",
            body: { kind: "html", html: { type: "ready", digest: "d1", html: DOWNLOADS_HTML } },
        },
        {
            id: "notes",
            x: 30,
            y: 12,
            w: 12,
            h: 5,
            title: "Notes",
            body: { kind: "genui", render: NOTES_DOCUMENT as never },
        },
        {
            id: "plan",
            x: 0,
            y: 19,
            w: 12,
            h: 9,
            title: "Rollout plan",
            body: {
                kind: "markdown",
                text: "## Preview 2026.12.4\n\n1. **Notarize** the macOS build\n2. Publish to the *preview* channel\n3. Smoke-test on `happy-mac-1`\n\n> Hold Windows until the installer is signed.\n\n- [x] Build\n- [ ] Publish\n- [ ] Announce",
            },
        },
        {
            id: "pdf",
            x: 30,
            y: 20,
            w: 12,
            h: 16,
            title: null,
            body: {
                kind: "file",
                name: "release-notes.pdf",
                mediaType: "application/pdf",
                size: 1367,
                file: { type: "ready", digest: "p1", url: releaseNotesPdf },
            },
        },
    ],
    arrows: [
        arrow("a1", ["base", "right", 4], ["checklist", "left", 4], {
            color: "accent",
            label: "tracks",
        }),
        arrow("a2", ["checklist", "bottom", 5], ["mac", "top", 5], {
            line: "dashed",
            width: 1,
            color: "chart-1",
        }),
        arrow("a3", ["base", "right", 12], ["mac", "left", 5], {
            shape: "elbow",
            color: "chart-2",
            label: "subtask",
        }),
        arrow("a4", ["checklist", "right", 3], ["downloads", "left", 3], {
            shape: "curved",
            color: "chart-3",
            label: "feeds",
        }),
        arrow("a5", ["downloads", "bottom", 6], ["notes", "top", 6], {
            shape: "elbow",
            line: "dotted",
            color: "chart-4",
            heads: "both",
        }),
        arrow("a6", ["mac", "right", 7], ["notes", "left", 3], {
            shape: "curved",
            line: "dashed",
            width: 1,
            color: "chart-5",
            heads: "start",
        }),
        arrow("a7", ["notes", "bottom", 3], ["base", "bottom", 6], {
            shape: "elbow",
            width: 3,
            color: "text",
            label: "reports to",
        }),
        arrow("a8", ["checklist", "top", 3], ["downloads", "top", 3], {
            shape: "curved",
            line: "dotted",
            width: 3,
            color: "chart-6",
            heads: "none",
        }),
        arrow("a10", ["base", "bottom", 6], ["plan", "top", 6], {
            color: "chart-2",
            width: 1,
        }),
        arrow("a11", ["notes", "bottom", 9], ["pdf", "top", 9], {
            shape: "curved",
            color: "accent",
            label: "attached",
        }),
        arrow("a9", ["base", "top", 6], ["checklist", "top", 8], {
            shape: "curved",
            line: "dashed",
            width: 1,
            color: "muted",
        }),
    ],
};

/** The model it runs on, chosen on its card with the picker every composer has. */
const MODEL = (
    <ComposerModelControl
        {...happyAgentComposerModelControlProps(happyAgentMenus, {
            onEffortChange: noop,
            onModelChange: noop,
        })}
    />
);

function composerOf(text: string, sending: boolean): ComposerSnapshot {
    return {
        agentUserIds: [],
        attachments: [],
        capabilities: { commands: [], mentions: true, shellMode: false },
        focused: false,
        mentionCandidates: [],
        revision: 0,
        scopeId: ROOT_AGENT,
        submission: sending ? { status: "pending", revision: 0 } : { status: "idle" },
        text,
    };
}

/**
 * The conversation the app puts in the panel: the root agent's ordinary one,
 * the ordinary composer at its compact density, the transcript through the
 * projection's `automatonReplies` display.
 */
function AutomatonChat(props: {
    readonly entries: readonly ConversationEntry[];
    readonly draft?: string;
    /** The full transcript draws the agent as prose, as any agent's chat does. */
    readonly full?: boolean;
}) {
    const [text, setText] = useState(props.draft ?? "");
    const [sending, setSending] = useState(false);
    const send = () => {
        setSending(true);
        setTimeout(() => {
            setText("");
            setSending(false);
        }, 1_200);
    };
    return (
        <ConversationView
            agentAuthor={AUTHOR}
            {...(props.full ? {} : { agentMessages: "bubbles" as const })}
            dock={
                <ConversationDock
                    composer={composerOf(text, sending)}
                    // One line that grows, with no pickers: the model is the card's.
                    composerDensity="compact"
                    composerFocusKey={ROOT_AGENT}
                    composerPlaceholder="Message Release watcher…"
                    onComposerSend={send}
                    onComposerValueChange={setText}
                />
            }
            emptyContent={
                <EmptyState
                    description="Ask Release watcher anything. Its work stays out of the chat; only its replies show here."
                    icon="chat"
                    size="panel"
                    title="No messages yet"
                />
            }
            entries={props.entries}
            viewerId="happy-agent:owner"
        />
    );
}

function page(
    view: HappyAgentAutomatonView,
    entries: readonly ConversationEntry[],
    open: boolean,
    draft?: string,
    activities: readonly (HappyAgentActivityCardProps & { readonly id: string })[] = ACTIVITIES,
    canvas?: HappyAgentAutomatonCanvasLayerProps,
): ReactNode {
    // In the window as the app composes it, so the canvas and the chat are
    // the cards they are there, beside the sidebar.
    return (
        <div style={{ display: "flex", height: "100%", width: "100%" }}>
            <AppShell
                sidebar={
                    <Sidebar
                        activeItemId="automaton:watch"
                        onItemSelect={noop}
                        onSectionAction={noop}
                        sections={[...SIDEBAR]}
                    />
                }
                sidebarCollapsible
                windowControls
            >
                <HappyAgentAutomatonPage
                    activities={activities}
                    automaton={view}
                    {...(canvas ? { canvas } : {})}
                    model={MODEL}
                    onInstructionsOpen={noop}
                    chat={<AutomatonChat entries={entries} {...(draft ? { draft } : {})} />}
                    chatOpen={open}
                    now={NOW}
                    onChatOpenChange={noop}
                />
            </AppShell>
        </div>
    );
}

/**
 * The sidebar as the app lists a Cloud server's automata: their own heading
 * under the bots, with no + since only the Chief of Staff makes them, each row wearing its face and,
 * in its activity lane, a spinner while ongoing and the question mark while
 * blocked on a person.
 */
const SIDEBAR: readonly SidebarSection[] = [
    {
        id: "bots",
        label: "Bots",
        items: [
            { id: "chief", kind: "project", label: "Chief of Staff", placeholderSeed: "chief" },
            { id: "notes", kind: "project", label: "Release notes", placeholderSeed: "notes" },
        ],
    },
    {
        id: "automata",
        label: "Automata",
        acceptsDrops: false,
        items: [
            {
                id: "automaton:watch",
                kind: "project",
                label: "Release watcher",
                placeholderSeed: AUTOMATON_ID,
                reorderable: false,
                status: "working",
            },
            {
                id: "automaton:triage",
                kind: "project",
                label: "Inbox triage",
                placeholderSeed: "a1automatoninboxtriage01",
                reorderable: false,
                status: "awaitingInput",
            },
            {
                id: "automaton:digest",
                kind: "project",
                label: "Weekly digest",
                placeholderSeed: "a1automatonweeklydigest1",
                reorderable: false,
            },
        ],
    },
    {
        id: "tasks",
        label: "Recent",
        items: [
            {
                id: "task-docs",
                kind: "project",
                label: "Rewrite onboarding guide",
                placeholderSeed: "task-docs",
            },
        ],
    },
];

/** The same sidebar on a server with no automata yet: one quiet row asks the Chief of Staff. */
const SIDEBAR_EMPTY: readonly SidebarSection[] = SIDEBAR.map((section) =>
    section.id === "automata"
        ? {
              ...section,
              items: [],
              emptyAction: { icon: "spark", label: "Ask the Chief of Staff for one" },
          }
        : section,
);

export function HappyAgentAutomataBlueprintPage() {
    const ongoing = STATUSES[1]!.status;
    const blocked = STATUSES[3]!.status;
    const created = STATUSES[0]!.status;
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One automaton: a blank canvas with its face, name, and live status, and beside it its root agent's ordinary conversation, shown with people's messages and its replies alone, with no header of its own."
            title="Automata"
            width={WINDOW.width + 64}
        >
            <FullScreenSpecimen
                detail="Ongoing, with the chat open: the root agent's own conversation and composer. Its automaton_reply calls read as its messages; its thinking, text, and other tool calls are left out by the projection."
                label="Ongoing, chat open"
                number="01"
                screen="01-ongoing-chat-open-1280x720"
                window={WINDOW}
            >
                {page(automaton(ongoing), REPLIES, true)}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same automaton with the chat folded away: the canvas takes the whole width and the split's own control at its corner opens the chat again."
                label="Ongoing, chat collapsed"
                number="02"
                screen="02-ongoing-chat-collapsed-1280x720"
                window={WINDOW}
            >
                {page(automaton(ongoing), REPLIES, false)}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Blocked on a person, in the agent's own words: the amber rim and the warning pill, with a reply being written in the composer."
                label="Blocked, replying"
                number="03"
                screen="03-blocked-replying-1280x720"
                window={WINDOW}
            >
                {page(automaton(blocked), REPLIES, true, "Approved, go ahead.")}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Just created: paused, “Starting”, waiting for its first goal, with no subtasks and an empty chat."
                label="New, empty chat"
                number="04"
                screen="04-new-empty-chat-1280x720"
                window={WINDOW}
            >
                {page(automaton(created, { subtasks: 0, log: [] }), [], true, undefined, [])}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same transcript twice through the same projection: in full on the left, as any agent's chat shows it, and on the right with the automatonReplies display the automaton's panel uses."
                label="One transcript, two displays"
                number="05"
                screen="05-full-vs-replies-1280x720"
                window={WINDOW}
            >
                <div
                    style={{
                        background: "var(--groupped-background)",
                        display: "flex",
                        gap: "8px",
                        height: "100%",
                        padding: "8px",
                        width: "100%",
                    }}
                >
                    {[FULL, REPLIES].map((entries, index) => (
                        <div
                            className="happy-automaton-chat"
                            key={index}
                            style={{ borderRadius: "12px", flex: "1 1 0%", overflow: "hidden" }}
                        >
                            <AutomatonChat entries={entries} full={entries === FULL} />
                        </div>
                    ))}
                </div>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The Automata heading under the bots, with no + on it: only the Chief of Staff makes automata. Ongoing spins, blocked asks for the reader, anything else rests."
                label="Sidebar"
                number="00"
                screen="00-sidebar-360x420"
                window={{ width: 360, height: 420 }}
            >
                <div
                    style={{
                        background: "var(--groupped-background)",
                        display: "flex",
                        height: "100%",
                        width: "100%",
                    }}
                >
                    <Sidebar
                        activeItemId="automaton:watch"
                        onItemSelect={noop}
                        onSectionAction={noop}
                        sections={[...SIDEBAR]}
                    />
                </div>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="No automata yet: the heading stays, and its one row writes the request into the Chief of Staff's draft and opens it."
                label="Sidebar, none yet"
                number="00b"
                screen="00b-sidebar-empty-360x320"
                window={{ width: 360, height: 320 }}
            >
                <div
                    style={{
                        background: "var(--groupped-background)",
                        display: "flex",
                        height: "100%",
                        width: "100%",
                    }}
                >
                    <Sidebar
                        activeItemId="chief"
                        onItemSelect={noop}
                        onSectionAction={noop}
                        sections={[...SIDEBAR_EMPTY]}
                    />
                </div>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Its canvas: a Gen UI checklist, a live activity, a sandboxed page, a note, a Markdown plan and a PDF in the file viewer on the 24px grid around its 12 x 16 card, with arrows of every shape, line, width, colour and head, some to its card."
                label="Canvas widgets and arrows"
                number="08"
                screen="08-canvas-1280x720"
                window={WINDOW}
            >
                {page(automaton(ongoing), REPLIES, false, undefined, [], CANVAS)}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Instructions open in the editor a bot's settings use, said for an automaton: no picture control, and a hint that it can rewrite them itself."
                label="Instructions"
                number="07"
                screen="07-instructions-1280x720"
                window={WINDOW}
            >
                {/* A containing block, so the overlay fills this window and not the page. */}
                <div
                    style={{
                        height: "100%",
                        position: "relative",
                        transform: "translateZ(0)",
                        width: "100%",
                    }}
                >
                    {page(automaton(ongoing), REPLIES, true)}
                    <HappyAgentBotSettingsDialog
                        instructions={
                            "Watch every desktop release from build to the update feed.\n\nTell people in the chat when a preview is live, and log each step. If a build fails, say why and who should look."
                        }
                        instructionsBytes={190}
                        instructionsMaximumBytes={32 * 1024}
                        name="Release watcher"
                        nameDraft="Release watcher"
                        onClose={noop}
                        onInstructionsChange={noop}
                        onNameChange={noop}
                        onSubmit={noop}
                        placeholderSeed={AUTOMATON_ID}
                        subject="automaton"
                    />
                </div>
            </FullScreenSpecimen>
            <Specimen
                detail="Every state and outcome, as activity pills draw them: the agent's words and glyph when it set them, the default words and a dot otherwise."
                label="Status card"
                number="06"
                stage="surface"
            >
                <div
                    data-screen="06-status-states"
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                        padding: "16px",
                        width: "528px",
                    }}
                >
                    {STATUSES.map((entry) => (
                        <HappyAgentAutomatonStatusCard
                            key={entry.label}
                            now={NOW}
                            status={entry.status}
                        />
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
