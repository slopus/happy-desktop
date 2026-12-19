import { useState, type ReactNode } from "react";
import {
    HAPPY_AGENT_GEN_UI_FORM_EMPTY,
    type HappyAgentGenUiForm,
    type HappyAgentGenUiFormLocal,
    happyAgentAutomatonLog,
    happyAgentConversationAgentAuthor,
    happyAgentConversationProject,
    type ChatElement,
    type ComposerSnapshot,
    type ConversationEntry,
    type HappyAgentAutomatonId,
    type HappyAgentAutomatonStatus,
    type HappyAgentAutomatonSpanUsage,
    type HappyAgentAutomatonUsage,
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
import {
    HappyAgentAutomationsPage,
    type HappyAgentAutomationsPageEntry,
} from "../../src/pages/automata/HappyAgentAutomationsPage";
import { AppShell } from "../../src/AppShell";
import { Sidebar, type SidebarSection } from "../../src/Sidebar";
import { releaseDocument } from "../activityFixtures";
import coast from "../assets/genui/assets/coast.jpg?url";
import releaseNotesPdf from "../assets/automata/release-notes.pdf?url";
import { HappyAgentBotSettingsDialog } from "../../src/HappyAgentBotSettingsDialog";
import { MarkdownDocument } from "../../src/MarkdownDocument";
import { PaneHeader } from "../../src/PaneControls";
import { PeekSheet } from "../../src/PeekSheet";
import type { HappyAgentAutomatonCanvasLayerProps } from "../../src/pages/automata/HappyAgentAutomatonCanvasLayer";
import type { GenUiFormHost } from "../../src/genUi/genUiFormContext";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { denseCanvas, denseUpdate } from "./automataDenseFixtures";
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

/** An activity card as the automaton's canvas draws it: no author, a subtask named in a caption. */
const HIDDEN_AUTHOR = { author: "hidden" } as const;
const HIDDEN_AUTHOR_SUBTASK = { author: "hidden", caption: "Verify the preview on macOS" } as const;

/**
 * The canvas the server keeps by itself: each open activity of the tree as
 * an activity widget, 12 x 12, in the free spot nearest the root card.
 */
const ACTIVITY_CANVAS: HappyAgentAutomatonCanvasLayerProps = {
    widgets: [
        {
            id: "activity-a-release",
            x: 13,
            y: 0,
            w: 12,
            h: 12,
            title: null,
            needsInput: false,
            body: { kind: "activity", card: { ...ACTIVITIES[0]!, ...HIDDEN_AUTHOR } },
        },
        {
            id: "activity-a-mac",
            x: 13,
            y: 13,
            w: 12,
            h: 12,
            title: null,
            needsInput: false,
            body: { kind: "activity", card: { ...ACTIVITIES[1]!, ...HIDDEN_AUTHOR_SUBTASK } },
        },
    ],
    arrows: [],
};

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
            needsInput: false,
            body: { kind: "genui", render: releaseDocument },
        },
        {
            id: "mac",
            x: 15,
            y: 13,
            w: 11,
            h: 11,
            title: null,
            needsInput: false,
            body: { kind: "activity", card: { ...ACTIVITIES[1]!, ...HIDDEN_AUTHOR_SUBTASK } },
        },
        {
            id: "downloads",
            x: 30,
            y: 0,
            w: 12,
            h: 8,
            title: "Downloads",
            needsInput: false,
            body: { kind: "html", html: { type: "ready", digest: "d1", html: DOWNLOADS_HTML } },
        },
        {
            id: "notes",
            x: 30,
            y: 12,
            w: 12,
            h: 5,
            title: "Notes",
            needsInput: false,
            body: { kind: "genui", render: NOTES_DOCUMENT as never },
        },
        {
            id: "plan",
            x: 0,
            y: 19,
            w: 12,
            h: 9,
            title: "Rollout plan",
            needsInput: false,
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
            needsInput: false,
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

/** The form an automaton asks with, on its canvas or in its chat: which channel, and a note. */
const CHANNEL_FORM = {
    genuiRender: 1,
    compiler: "1.0.0",
    fallback: "Which channel should 2026.12.4 go to?",
    root: "card",
    elements: {
        card: {
            type: "box",
            props: { role: "card", gap: "blocks" },
            children: ["title", "channel", "note", "actions"],
        },
        title: {
            type: "text",
            props: { role: "title", spans: [{ text: "Where should 2026.12.4 go?" }] },
        },
        channel: {
            type: "input",
            props: {
                name: "channel",
                kind: "select",
                label: "Channel",
                required: true,
                multiple: false,
                layout: "list",
                options: [
                    { value: "preview", label: "Preview", description: "Testers, today." },
                    { value: "stable", label: "Stable", description: "Everyone, tomorrow." },
                ],
            },
        },
        note: {
            type: "input",
            props: {
                name: "note",
                kind: "text",
                label: "Note for the release",
                required: false,
                placeholder: "Optional",
            },
        },
        actions: {
            type: "box",
            props: { role: "actions", direction: "row", gap: "inline" },
            children: ["send"],
        },
        send: {
            type: "button",
            props: { label: "Publish", action: { type: "submit" }, variant: "primary" },
        },
    },
} as const;

/** The same form, answered: drawn from the values its submission recorded. */
const CHANNEL_ANSWERED: HappyAgentGenUiForm = {
    mode: "background",
    state: "submitted",
    expiresAt: null,
    submission: {
        element: "send",
        values: new Map<string, import("happy-desktop-state").HappyAgentGenUiFormAnswer>([
            ["channel", { selected: ["preview"], other: null }],
            ["note", "Hold Windows until the installer is signed."],
        ]),
        userId: "u2steve",
        at: NOW - 6 * MINUTE,
    },
};

/** A `gen_ui` call as the chat keeps it: its card, and its form with the state the server keeps. */
const genUiCall = (
    groupId: string,
    minutesAgo: number,
    document: unknown,
    form?: HappyAgentGenUiForm,
): ChatElement => {
    const call = tool(groupId, minutesAgo, "gen_ui", { description: "Show a card" }, "Shown.");
    return {
        ...call,
        presentation: {
            kind: "gen_ui",
            document,
            ...(form
                ? { form: { ...form, toolCall: { agentId: ROOT_AGENT, callId: call.toolCallId } } }
                : {}),
        },
    } as ChatElement;
};

/** The same chat after it asked through a form, answered, and showed where the release stands. */
const ASKING_REPLIES = conversation(
    [
        ...TRANSCRIPT,
        genUiCall("g4", 1, CHANNEL_FORM, CHANNEL_ANSWERED),
        reply("g4", 1, "Publishing to preview. Here's where it stands:"),
        genUiCall("g4", 1, releaseDocument),
        runEnd("g4", 1),
    ],
    "automatonReplies",
);

/** A form host that keeps its answers here and records them after a moment, as a server would. */
function formHostOf(
    form: HappyAgentGenUiForm,
    local: HappyAgentGenUiFormLocal,
    setLocal: (local: HappyAgentGenUiFormLocal) => void,
    answered: (form: HappyAgentGenUiForm) => void,
): GenUiFormHost {
    return {
        state: form.state,
        writable: true,
        submission: form.submission,
        local,
        draftUpdate: (name, draft) =>
            setLocal({ ...local, drafts: new Map(local.drafts).set(name, draft) }),
        errorsUpdate: (errors) => setLocal({ ...local, errors: new Map(errors) }),
        submit: (element, values) => {
            setLocal({ ...local, sending: element });
            return new Promise((done) =>
                setTimeout(() => {
                    setLocal(HAPPY_AGENT_GEN_UI_FORM_EMPTY);
                    answered({
                        ...form,
                        state: "submitted",
                        submission: { element, values, userId: "u2steve", at: Date.now() },
                    });
                    done();
                }, 900),
            );
        },
    };
}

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

/** What a span spent, on the two models its tree runs. */
const spanUsage = (opus: number, sonnet: number): HappyAgentAutomatonSpanUsage => {
    const model = (modelId: string, total: number) => ({
        providerId: "anthropic",
        modelId,
        counts: {
            inputTokens: Math.round(total * 0.06),
            outputTokens: Math.round(total * 0.04),
            cacheReadTokens: Math.round(total * 0.8),
            cacheWriteTokens:
                total -
                Math.round(total * 0.06) -
                Math.round(total * 0.04) -
                Math.round(total * 0.8),
        },
        totalTokens: total,
    });
    const models = [model("claude-opus-5", opus), model("claude-sonnet-5", sonnet)].filter(
        (entry) => entry.totalTokens > 0,
    );
    return { totalTokens: opus + sonnet, models };
};

/** The tokens a busy automaton's tree spent. */
const USAGE: HappyAgentAutomatonUsage = {
    hour: spanUsage(184_200, 0),
    day: spanUsage(2_412_900, 318_400),
    week: spanUsage(14_870_300, 2_102_000),
    total: spanUsage(48_330_100, 6_940_500),
};

/**
 * The page with a canvas people can rearrange: a drop lands at once unless it
 * covers another card, refused for the specimen's sake when it lands left of
 * the root, and an answered form is dismissed after a moment, as a server
 * would answer.
 */
function LivePage(props: {
    readonly view: HappyAgentAutomatonView;
    readonly canvas: HappyAgentAutomatonCanvasLayerProps;
    readonly chat: ReactNode;
    readonly open: boolean;
    /** What its tree spent; `null` shows it not read yet. */
    readonly usage?: HappyAgentAutomatonUsage | null;
    /** Why the stop was refused, which a press of Stop shows here instead of stopping. */
    readonly stopError?: string;
}) {
    // Stop answers after a moment, as a server would, and leaves nothing running.
    const [running, setRunning] = useState(props.view.status.state === "ongoing");
    const [stopping, setStopping] = useState(false);
    const [stopError, setStopError] = useState<string>();
    const [moved, setMoved] = useState<ReadonlyMap<string, { x: number; y: number }>>(new Map());
    const [dismissing, setDismissing] = useState<ReadonlySet<string>>(new Set());
    const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
    const [error, setError] = useState<string>();
    // A widget nothing happened to keeps its object, as the app's do.
    const widgets = props.canvas.widgets
        .filter((widget) => !gone.has(widget.id))
        .map((widget) =>
            moved.has(widget.id) || dismissing.has(widget.id)
                ? { ...widget, ...moved.get(widget.id), dismissing: dismissing.has(widget.id) }
                : widget,
        );
    return (
        <HappyAgentAutomatonPage
            automaton={props.view}
            canvas={{
                ...props.canvas,
                widgets,
                onWidgetMove: (id, x, y) => {
                    setError(undefined);
                    if (x < 0) {
                        setError("The widget can't go left of the root here.");
                        return;
                    }
                    setMoved(new Map(moved).set(id, { x, y }));
                },
                onWidgetDismiss: (id) => {
                    setDismissing(new Set(dismissing).add(id));
                    setTimeout(() => setGone((current) => new Set(current).add(id)), 400);
                },
            }}
            {...(error ? { canvasError: error } : {})}
            usage={props.usage === undefined ? USAGE : props.usage}
            stop={{
                running,
                stopping,
                ...(stopError === undefined ? {} : { error: stopError }),
                onStop: () => {
                    setStopError(undefined);
                    setStopping(true);
                    setTimeout(() => {
                        setStopping(false);
                        if (props.stopError === undefined) setRunning(false);
                        else setStopError(props.stopError);
                    }, 600);
                },
            }}
            model={MODEL}
            onInstructionsOpen={noop}
            chat={props.chat}
            chatOpen={props.open}
            now={NOW}
            onChatOpenChange={noop}
        />
    );
}

/**
 * A busy automaton's canvas for profiling: `count` dense widgets, with one
 * widget's render replaced and a log line added every second, and the page
 * drawn again four times a second as a streaming chat draws it, while
 * the page's address says `?dense=<count>`.
 */
function DenseSpecimen(props: { readonly count: number }) {
    const [state, setState] = useState(() => ({
        canvas: denseCanvas(props.count, NOW),
        log: LOG,
        tick: 0,
        delta: 0,
    }));
    // Live only when asked for by size, so the Blueprint itself stays still.
    const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
    const live = params.get("dense") === String(props.count);
    // `?dense-host=fresh` builds every widget's view and body anew on each
    // draw, as a host that keeps nothing does; `kept` builds the views anew
    // around the bodies it kept, as the app does; otherwise all are kept.
    const host = params.get("dense-host");
    const widgets =
        host === "kept"
            ? state.canvas.widgets.map((widget) => ({ ...widget }))
            : host === "fresh"
              ? state.canvas.widgets.map((widget) => ({
                    ...widget,
                    body:
                        widget.body.kind === "activity" && widget.body.card
                            ? {
                                  kind: "activity" as const,
                                  card: { ...widget.body.card, now: NOW + state.delta * 250 },
                              }
                            : { ...widget.body },
                }))
              : state.canvas.widgets;
    // A new canvas on every draw, as a host drawing a streaming chat hands over.
    const canvas = { widgets, arrows: state.delta >= 0 ? state.canvas.arrows : [] };
    return (
        <div
            ref={(node) => {
                if (!node || !live) return;
                const updates = setInterval(
                    () =>
                        setState((current) => {
                            const tick = current.tick + 1;
                            const index = tick % current.canvas.widgets.length;
                            return {
                                ...current,
                                tick,
                                canvas: {
                                    ...current.canvas,
                                    widgets: current.canvas.widgets.map((widget, at) =>
                                        at === index ? denseUpdate(widget, tick, NOW) : widget,
                                    ),
                                },
                                log: [
                                    ...current.log.slice(-40),
                                    {
                                        id: `dense-${String(tick)}`,
                                        text: `Rechecked suite ${String(index)}: ${String(tick % 7)} failures.`,
                                        at: NOW,
                                    },
                                ],
                            };
                        }),
                    1_000,
                );
                const deltas = setInterval(
                    () => setState((current) => ({ ...current, delta: current.delta + 1 })),
                    250,
                );
                return () => {
                    clearInterval(updates);
                    clearInterval(deltas);
                };
            }}
            style={{ display: "flex", height: "100%", width: "100%" }}
        >
            {page(
                { ...automaton(STATUSES[1]!.status), name: "Test Doctor", log: state.log },
                REPLIES,
                true,
                undefined,
                canvas,
            )}
        </div>
    );
}

function page(
    view: HappyAgentAutomatonView,
    entries: readonly ConversationEntry[],
    open: boolean,
    draft?: string,
    canvas?: HappyAgentAutomatonCanvasLayerProps,
    usage?: { readonly usage?: HappyAgentAutomatonUsage | null; readonly stopError?: string },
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
                <LivePage
                    canvas={canvas ?? ACTIVITY_CANVAS}
                    chat={<AutomatonChat entries={entries} {...(draft ? { draft } : {})} />}
                    open={open}
                    view={view}
                    {...usage}
                />
            </AppShell>
        </div>
    );
}

/**
 * An automaton asking on its canvas: a form that needs input beside its card,
 * answerable here, and the last one it asked, answered. With `delayMs` it
 * begins to need input only after that long, so a person can be writing in
 * the chat first and see the chip instead of losing their place.
 */
function AskingSpecimen(props: { readonly delayMs?: number; readonly draft?: string }) {
    const [form, setForm] = useState<HappyAgentGenUiForm>({
        mode: "background",
        state: "open",
        expiresAt: null,
        submission: null,
    });
    const [local, setLocal] = useState<HappyAgentGenUiFormLocal>(HAPPY_AGENT_GEN_UI_FORM_EMPTY);
    const [asking, setAsking] = useState(props.delayMs === undefined);
    const delayMs = props.delayMs;
    const canvas: HappyAgentAutomatonCanvasLayerProps = {
        widgets: [
            {
                id: "channel",
                x: 15,
                y: 0,
                w: 12,
                h: 15,
                title: "Publish",
                needsInput: asking && form.state === "open",
                body: {
                    kind: "genui",
                    render: CHANNEL_FORM as never,
                    form: formHostOf(form, local, setLocal, setForm),
                },
            },
            {
                id: "last",
                x: 29,
                y: 0,
                w: 12,
                h: 15,
                title: "Last release",
                needsInput: false,
                dismissible: true,
                body: {
                    kind: "genui",
                    render: CHANNEL_FORM as never,
                    form: formHostOf(CHANNEL_ANSWERED, HAPPY_AGENT_GEN_UI_FORM_EMPTY, noop, noop),
                },
            },
        ],
        arrows: [
            arrow("ask", ["base", "right", 4], ["channel", "left", 4], {
                color: "accent",
                label: "asks",
            }),
        ],
    };
    return (
        <div
            ref={(node) => {
                if (!node || delayMs === undefined) return;
                const timer = setTimeout(() => setAsking(true), delayMs);
                return () => clearTimeout(timer);
            }}
            style={{ display: "flex", height: "100%", width: "100%" }}
        >
            {page(automaton(STATUSES[3]!.status), ASKING_REPLIES, true, props.draft, canvas)}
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
                // Only some people see it.
                mark: {
                    icon: "lock",
                    label: "Visible to you and Ada Park",
                    detail: "Ask the Chief of Staff to change who can see it.",
                },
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

/** The Automations page's rows: one ongoing, one blocked and private, one paused, one done. */
const AUTOMATIONS: readonly HappyAgentAutomationsPageEntry[] = [
    {
        id: AUTOMATON_ID,
        name: "Release watcher",
        initials: "RW",
        placeholderSeed: AUTOMATON_ID,
        status: STATUSES[1]!.status,
    },
    {
        id: "a1automatoninboxtriage01",
        name: "Inbox triage",
        initials: "IT",
        placeholderSeed: "a1automatoninboxtriage01",
        status: status("blocked", {
            title: "Needs a label for 3 emails",
            summary: "Three support emails match no rule; tell me where they go.",
            updatedAt: NOW - 14 * MINUTE,
        }),
        audience: {
            label: "Visible to you and Ada Park",
            detail: "Ask the Chief of Staff to change who can see it.",
        },
    },
    {
        id: "a1automatonweeklydigest1",
        name: "Weekly digest",
        initials: "WD",
        placeholderSeed: "a1automatonweeklydigest1",
        status: status("paused", {
            title: "Waiting for Friday",
            summary: "The next digest goes out Friday at 9 AM.",
            updatedAt: NOW - 3 * 60 * MINUTE,
        }),
    },
    {
        id: "a1automatonmigrationrun1",
        name: "Database migration with a name long enough to be cut short at the row's end",
        initials: "DM",
        placeholderSeed: "a1automatonmigrationrun1",
        status: status("completed", {
            outcome: "success",
            title: "Migrated every table, verified row counts and switched reads to the new cluster",
            summary: "All 48 tables moved.",
            updatedAt: NOW - 2 * 24 * 60 * MINUTE,
        }),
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

/** The document the link specimen peeks at. */
const PEEK_DOCUMENT = `# Desktop 2026.12.4 preview

Build **2026.12.4-preview.2** is signed for all three platforms and on its way to the update feed.

## What changed

- Links in an automaton's chat open over the window instead of a panel it does not have.
- The canvas keeps its cards in place while the chat streams.
- Release watcher posts once a preview reaches the feed.

## Steps

1. Build and sign the macOS, Windows and Linux bundles.
2. Notarize the macOS bundle.
3. Publish to the preview channel.
`;

export function HappyAgentAutomataBlueprintPage() {
    const ongoing = STATUSES[1]!.status;
    const blocked = STATUSES[3]!.status;
    const created = STATUSES[0]!.status;
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One automaton: a blank canvas with its face, name, live status, its whole tree's token usage over the last hour, day, week and in all, and a one-click Stop for everything it runs, and beside it its root agent's ordinary conversation, shown with people's messages and its replies alone, with no header of its own."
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
                detail="Its token usage not read yet, each span a dash; Stop is refused by the server, its words under the status, and works again at once."
                label="Usage loading, stop refused"
                number="01b"
                screen="01b-usage-loading-stop-refused-1280x720"
                window={WINDOW}
            >
                {page(automaton(ongoing), REPLIES, true, undefined, undefined, {
                    usage: null,
                    stopError: "Happy Cloud is offline. Try again in a moment.",
                })}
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
                {page(automaton(created, { subtasks: 0, log: [] }), [], true, undefined, {
                    widgets: [],
                    arrows: [],
                })}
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
                detail="The Automations page the sidebar's row opens: every automation on the server, its face, name and status title, its status pill and when it changed. A lock marks one only some people see; a row opens its automation."
                label="Automations page"
                number="00c"
                screen="00c-automations-page-1280x720"
                window={WINDOW}
            >
                <HappyAgentAutomationsPage
                    automations={AUTOMATIONS}
                    error={null}
                    loading={false}
                    now={NOW}
                    onAutomationCreate={noop}
                    onAutomationOpen={noop}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="No automations yet: its one action writes the request into the Chief of Staff's draft and opens it."
                label="Automations page, none yet"
                number="00d"
                screen="00d-automations-page-empty-1280x720"
                window={WINDOW}
            >
                <HappyAgentAutomationsPage
                    automations={[]}
                    error={null}
                    loading={false}
                    now={NOW}
                    onAutomationCreate={noop}
                    onAutomationOpen={noop}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The list could not be read again: the rows it had stay, under the server's words."
                label="Automations page, out of date"
                number="00e"
                screen="00e-automations-page-error-1280x720"
                window={WINDOW}
            >
                <HappyAgentAutomationsPage
                    automations={AUTOMATIONS.slice(0, 2)}
                    error="Happy Cloud is offline. Try again in a moment."
                    loading={false}
                    now={NOW}
                    onAutomationOpen={noop}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Its canvas: a Gen UI checklist, a live activity, a sandboxed page, a note, a Markdown plan and a PDF in the file viewer on the 24px grid around its 12 x 16 card, with arrows of every shape, line, width, colour and head, some to its card. Only three people see this one: its card wears a lock after its name, and who they are is a hover away."
                label="Canvas widgets and arrows"
                number="08"
                screen="08-canvas-1280x720"
                window={WINDOW}
            >
                {page(
                    automaton(ongoing, {
                        audience: {
                            label: "Visible to you, Ada Park and Kirill",
                            detail: "Ask the Chief of Staff to change who can see it.",
                        },
                    }),
                    REPLIES,
                    false,
                    undefined,
                    CANVAS,
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="It asks through Gen UI forms: one that needs input glides into view with focus in its first field, wearing the accent rim, and answers here; the last one it asked shows answered. Its chat shows its Gen UI cards and forms among its replies."
                label="Asking on the canvas"
                number="09"
                screen="09-asking-1280x720"
                window={WINDOW}
            >
                <AskingSpecimen />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A form that begins to need input while someone is writing in the chat takes nothing from them: a chip above the card brings it into view and focuses it when pressed. Type in the composer within 4 seconds to see it."
                label="Needs your input"
                number="10"
                screen="10-needs-input-1280x720"
                window={WINDOW}
            >
                <AskingSpecimen delayMs={4_000} draft="Also let Ada know" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="For profiling: a busy automaton's canvas of 20 dense widgets (stat rows, progress bars, 30-row tables, notes) and arrows, with a live update and log line every second and the page drawn again four times a second, as a streaming chat draws it."
                label="Dense canvas"
                number="11"
                screen="11-dense-1280x720"
                window={WINDOW}
            >
                <DenseSpecimen count={20} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same at three times the size: 60 widgets."
                label="Dense canvas, ×3"
                number="12"
                screen="12-dense-x3-1280x720"
                window={WINDOW}
            >
                <DenseSpecimen count={60} />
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
            <FullScreenSpecimen
                detail="A document a link in the chat names, peeked at over the whole window: the page has no pane beside its chat, so the sheet covers the sidebar too. The dim, Escape, Back and Close put the page back; Make it main opens the document's own page."
                label="Link opened from the chat"
                number="13"
                screen="13-link-peek-1280x720"
                window={WINDOW}
            >
                {/* A containing block, so the window-covering sheet fills this window and not the page. */}
                <div
                    style={{
                        height: "100%",
                        position: "relative",
                        transform: "translateZ(0)",
                        width: "100%",
                    }}
                >
                    {page(automaton(ongoing), REPLIES, true)}
                    <PeekSheet cover="window" label="Release notes" onClose={noop} onMain={noop}>
                        <PaneHeader
                            chrome={{ layout: "lone" }}
                            label="Release notes"
                            title="Release notes"
                        >
                            <MarkdownDocument text={PEEK_DOCUMENT} />
                        </PaneHeader>
                    </PeekSheet>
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
