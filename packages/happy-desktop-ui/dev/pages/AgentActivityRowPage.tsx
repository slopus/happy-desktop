import type { ConversationToolCall } from "happy-desktop-state";
import { AgentActivityRow } from "../../src/AgentActivityRow";
import { ComponentPage, Specimen } from "../kit";
import { agentSpawnNamedRows, agentSpawnRows } from "./agentSpawnFixtures";
import type { MessageReferences } from "../../src/messageReferences";
import {
    artifactReferences,
    createdArtifactTool,
    generatedImageTool,
    generatedImagesTool,
    presentedFilesTool,
    shownModelTool,
    showingModelsTool,
    presentedVideoTool,
    updatedArtifactTool,
} from "./conversationMediaFixtures";
import {
    happyAgentAwaitingTool,
    happyAgentCompactionCompletedTool,
    happyAgentCompactionFailedTool,
    happyAgentCompactionRunningTool,
    happyAgentElevatedTool,
    happyAgentExecTool,
    happyAgentExplorationTool,
    happyAgentFailedTool,
    happyAgentFileCreateTool,
    happyAgentFileDiffTool,
    happyAgentGenericTool,
    happyAgentMcpInterruptedTool,
    happyAgentMcpTool,
    happyAgentRunningTool,
    happyAgentStoppedTool,
    happyAgentTerminalTool,
} from "./happyAgentChatFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-148";

/** Every agent opens, as one the window lists does. */
const SPAWNED_OPENABLE: MessageReferences = {
    view: () => ({ type: "link", label: "", busy: false }),
    open: () => undefined,
};

export function AgentActivityRowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="One glanceable row per piece of agent activity — a tool call, a reasoning block, or a shell run — with a status dot, verb, subject, and an expandable detail body."
            title="AgentActivityRow"
        >
            <Specimen
                detail="Typed catalog names only · unresolved, running, success, failure, stopped, approval, and another provider · focused production treatment"
                label="Model-aware sub-agent spawning"
                number="spawn"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    {agentSpawnRows.map((tool) => (
                        <AgentActivityRow
                            activity={{ kind: "tool", tool }}
                            key={tool.toolCallId}
                            motion="calm"
                            singleLine
                            treatment="focused"
                        />
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="The agent a spawn made, as the window knows it: its name and face, then what it was asked and its model · a click opens it"
                label="A spawned agent, by its own name"
                number="spawn-named"
                stage="surface"
            >
                <div
                    data-screen="spawn-named"
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    {agentSpawnNamedRows.map((tool) => (
                        <AgentActivityRow
                            activity={{ kind: "tool", tool }}
                            key={tool.toolCallId}
                            motion="calm"
                            references={SPAWNED_OPENABLE}
                            treatment="focused"
                        />
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="Generated pictures, a presented recording and files, and published artifacts · the result sits 8px under the call's line · focused production treatment"
                label="Presented media and artifacts"
                number="media"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    {[
                        generatedImageTool,
                        generatedImagesTool,
                        presentedVideoTool,
                        presentedFilesTool,
                        showingModelsTool,
                        shownModelTool,
                        createdArtifactTool,
                        updatedArtifactTool,
                    ].map((tool) => (
                        <AgentActivityRow
                            activity={{ kind: "tool", tool }}
                            key={tool.toolCallId}
                            motion="calm"
                            onMediaOpen={() => {}}
                            references={artifactReferences}
                            singleLine
                            treatment="focused"
                        />
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="file diff, created file, exec command, and background terminal, expanded"
                label="Rich tool bodies"
                number="01"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentFileDiffTool }}
                        defaultExpanded
                    />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentFileCreateTool }}
                        defaultExpanded
                    />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentExecTool }}
                        defaultExpanded
                    />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentTerminalTool }}
                        defaultExpanded
                    />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentExplorationTool }}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="running, awaiting approval, elevated, failed, stopped, generic, and compaction lifecycle rows collapsed · trailing time reveals on row hover"
                label="Status treatments"
                number="02"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentRunningTool }}
                        time="10:42 AM"
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "tool",
                            tool: {
                                ...happyAgentExecTool,
                                summary: "Run the test suite",
                                summaryKind: "description",
                                commandStatus: "Checking browser layouts · 64%",
                            },
                        }}
                        motion="calm"
                        singleLine
                        treatment="focused"
                    />
                    <AgentActivityRow activity={{ kind: "tool", tool: happyAgentAwaitingTool }} />
                    <AgentActivityRow activity={{ kind: "tool", tool: happyAgentElevatedTool }} />
                    <AgentActivityRow activity={{ kind: "tool", tool: happyAgentFailedTool }} />
                    <AgentActivityRow activity={{ kind: "tool", tool: happyAgentStoppedTool }} />
                    <AgentActivityRow activity={{ kind: "tool", tool: happyAgentGenericTool }} />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentCompactionRunningTool }}
                    />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentCompactionCompletedTool }}
                    />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentCompactionFailedTool }}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="a scheduled wait and a question hold the turn open without working · while they run the glyph stays still instead of spinning · a settled wait keeps the clock"
                label="Waiting without working"
                number="02b"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    <AgentActivityRow activity={{ kind: "tool", tool: happyAgentRunningTool }} />
                    {waitTools.map((tool) => (
                        <AgentActivityRow activity={{ kind: "tool", tool }} key={tool.toolCallId} />
                    ))}
                </div>
            </Specimen>

            <Specimen
                detail="MCP result rows and an interrupted MCP call"
                label="MCP calls"
                number="03"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    <AgentActivityRow activity={{ kind: "tool", tool: happyAgentMcpTool }} />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: happyAgentMcpInterruptedTool }}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="reasoning collapsed and expanded, plus a finished shell run"
                label="Reasoning and shell"
                number="04"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    <AgentActivityRow
                        activity={{
                            kind: "reasoning",
                            text: "The mutex is acquired non-atomically.\n\nA blocking lock removes the window entirely.",
                            streaming: true,
                        }}
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "reasoning",
                            text: "The mutex is acquired non-atomically.\n\nA blocking lock removes the window entirely.",
                            streaming: false,
                        }}
                        defaultExpanded
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "shell",
                            command: "git status --short",
                            output: " M packages/happy-desktop-ui/src/ConversationView.tsx\n",
                            exitCode: 0,
                            running: false,
                            timedOut: false,
                        }}
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "shell",
                            command: "pnpm build",
                            output: "error TS2322: Type mismatch",
                            exitCode: 1,
                            running: false,
                            timedOut: false,
                        }}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="a command wider than its row scrolls sideways behind a 24px fade · detailed rows reveal copy metadata and the focused row overlays its start time without reflow"
                label="Overflowing subject"
                number="05"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "420px",
                    }}
                >
                    <AgentActivityRow activity={{ kind: "tool", tool: longExecTool }} />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: longExecTool }}
                        onToolSelect={() => undefined}
                        singleLine
                    />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: longExecTool }}
                        onToolSelect={() => undefined}
                        singleLine
                        time="10:45 AM"
                        treatment="focused"
                    />
                </div>
            </Specimen>

            <Specimen
                detail="a collaborator's message collapsed to one line, and expanded onto the message it delivered · the sender named and pictured as its own row is: a subtask's generated mark, a bot's picture, a team task's owner initials, a standalone task's glyph · a sender nobody can name falls back to the start of its agent id · an agent's message to itself, a goal continuation or a scheduled note, names no sender, and a result it is owed, such as a pipeline's, reads as its own line"
                label="Agent message"
                number="06"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: "v2eibi1k9zgwde56wwuhrbku",
                            agentName: "Retry policy rewrite",
                            agentFace: { kind: "placeholder", seed: "v2eibi1k9zgwde56wwuhrbku" },
                            text: AGENT_MESSAGE_TEXT,
                        }}
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: "v2eibi1k9zgwde56wwuhrbku",
                            agentName: "Retry policy rewrite",
                            agentFace: { kind: "placeholder", seed: "v2eibi1k9zgwde56wwuhrbku" },
                            text: AGENT_MESSAGE_TEXT,
                        }}
                        defaultExpanded
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: "byf9avtdw66p0lmixwkcut57",
                            agentName: "Release helper",
                            agentFace: { kind: "image", url: BOT_PICTURE },
                            text: AGENT_MESSAGE_TEXT,
                        }}
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: "k3n2b8x0q1w9e7r6t5y4u3i2",
                            agentName: "Fix invoice rounding",
                            agentFace: { kind: "placeholder", seed: "usr_ann" },
                            text: AGENT_MESSAGE_TEXT,
                        }}
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: "p0o9i8u7y6t5r4e3w2q1a2s3",
                            agentName: "Ship the launch checklist",
                            agentFace: { kind: "placeholder", seed: "p0o9i8u7y6t5r4e3w2q1a2s3" },
                            text: AGENT_MESSAGE_TEXT,
                        }}
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: "v2eibi1k9zgwde56wwuhrbku",
                            text: AGENT_MESSAGE_TEXT,
                        }}
                    />
                    {/* The agent to itself: a goal continuation or a message it scheduled. */}
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: "v2eibi1k9zgwde56wwuhrbku",
                            agentName: "Retry policy rewrite",
                            agentFace: { kind: "placeholder", seed: "v2eibi1k9zgwde56wwuhrbku" },
                            self: true,
                            text: "A message you scheduled for now:\n\nCheck whether the nightly build finished.",
                        }}
                    />
                    {/* A result it is owed, told in its own line: a pipeline's. */}
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: "v2eibi1k9zgwde56wwuhrbku",
                            agentName: "Retry policy rewrite",
                            agentFace: { kind: "placeholder", seed: "v2eibi1k9zgwde56wwuhrbku" },
                            textShort: "Pipeline Ship v3 succeeded",
                            self: true,
                            text: 'Pipeline Ship (run run_ship_21) succeeded.\n\nResult: {"announce": {"posted": true}}',
                        }}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="What one agent handed another, as both transcripts show it: the call that started a subtask (a click opens it), a follow-up it sent, and the reply and final report that came back; then the subtask's own transcript, starting from the task it was given · each summary line is one line, its whole text on hover · Show full message opens the message under its summary"
                label="Delegation briefs"
                number="07"
                stage="surface"
            >
                <div
                    data-screen="delegation-briefs"
                    style={{ display: "flex", flexDirection: "column", gap: "0px", width: "720px" }}
                >
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: DELEGATION_SPAWN }}
                        motion="calm"
                        references={DELEGATION_REFERENCES}
                        time="3:56 PM"
                        treatment="focused"
                        singleLine
                    />
                    <AgentActivityRow
                        activity={{ kind: "tool", tool: DELEGATION_FOLLOW_UP }}
                        motion="calm"
                        references={DELEGATION_REFERENCES}
                        time="3:58 PM"
                        treatment="focused"
                        singleLine
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: DELEGATION_CHILD,
                            agentName: "Header & sidebar UI redesign",
                            agentFace: { kind: "placeholder", seed: DELEGATION_CHILD },
                            textShort:
                                "Should the feed group messages by sender, or list them one by one?",
                            text: "Before I build the activity list: should messages from the same sender be grouped under one header, or listed one by one? Grouping saves space but hides the order between senders.",
                        }}
                        references={DELEGATION_REFERENCES}
                        time="4:07 PM"
                        treatment="focused"
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: DELEGATION_CHILD,
                            agentName: "Header & sidebar UI redesign",
                            agentFace: { kind: "placeholder", seed: DELEGATION_CHILD },
                            textShort:
                                "The header and sidebar are redesigned on happy/ui-header; typecheck and build pass. Two follow-ups are open.",
                            text: DELEGATION_REPORT,
                        }}
                        references={DELEGATION_REFERENCES}
                        time="4:31 PM"
                        treatment="focused"
                    />
                </div>
                <div
                    data-screen="delegation-child"
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "0px",
                        marginTop: "32px",
                        width: "720px",
                    }}
                >
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: DELEGATION_PARENT,
                            agentName: "Happy",
                            agentFace: { kind: "placeholder", seed: DELEGATION_PARENT },
                            textShort: DELEGATION_STEPS,
                            text: DELEGATION_BRIEF,
                        }}
                        references={DELEGATION_REFERENCES}
                        time="3:56 PM"
                        treatment="focused"
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "tool",
                            tool: {
                                toolCallId: "child-ask",
                                toolName: "send_agent_message",
                                arguments: {},
                                status: "success",
                                failed: false,
                                brief: {
                                    summary:
                                        "Should the feed group messages by sender, or list them one by one?",
                                    text: "Before I build the activity list: should messages from the same sender be grouped under one header, or listed one by one?",
                                    toAgentId: DELEGATION_PARENT,
                                },
                            },
                        }}
                        motion="calm"
                        references={DELEGATION_REFERENCES}
                        time="4:07 PM"
                        treatment="focused"
                        singleLine
                    />
                    <AgentActivityRow
                        activity={{
                            kind: "agentMessage",
                            agentId: DELEGATION_PARENT,
                            agentName: "Happy",
                            agentFace: { kind: "placeholder", seed: DELEGATION_PARENT },
                            textShort: "Group by sender, newest first.",
                            text: "Yes, group by sender and keep the newest first. Collapse a group after five messages.",
                        }}
                        references={DELEGATION_REFERENCES}
                        time="4:09 PM"
                        treatment="focused"
                    />
                </div>
            </Specimen>
            <Specimen
                detail="Reading which tools the person's apps offer, then using one: running, used, with the site of a web page, and failed"
                label="Tools in the person's own app"
                number="client-tools"
                stage="surface"
            >
                <div
                    data-screen="client-tools"
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        width: "720px",
                    }}
                >
                    {CLIENT_TOOL_ROWS.map((tool) => (
                        <AgentActivityRow
                            activity={{ kind: "tool", tool }}
                            key={tool.toolCallId}
                            motion="calm"
                            treatment="focused"
                        />
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}

const CLIENT_TOOL_ROWS: readonly ConversationToolCall[] = [
    {
        toolCallId: "client-tools-list",
        toolName: "list_client_tools",
        arguments: {},
        status: "success",
        failed: false,
        display: "2 apps connected",
    },
    {
        toolCallId: "client-tools-running",
        toolName: "call_client_tool",
        arguments: { client: "current", tool: "create_draft", arguments: { text: "Hi team" } },
        status: "running",
        failed: false,
        display: "Waiting for the app",
    },
    {
        toolCallId: "client-tools-page",
        toolName: "call_client_tool",
        arguments: {
            client: "current",
            tool: "open_web_page",
            arguments: { url: "https://example.com/pricing?plan=team" },
        },
        status: "success",
        failed: false,
        display: "Opened",
    },
    {
        toolCallId: "client-tools-failed",
        toolName: "call_client_tool",
        arguments: { client: "desktop-2", tool: "switch_tab", arguments: { tab: "files" } },
        status: "failed",
        failed: true,
        display: "That client is not connected.",
    },
];

const DELEGATION_PARENT = "gmx6sbwnm220hu0ph5bn947s";
const DELEGATION_CHILD = "v2eibi1k9zgwde56wwuhrbku";
const DELEGATION_NAMES: Readonly<Record<string, string>> = {
    [DELEGATION_PARENT]: "Happy",
    [DELEGATION_CHILD]: "Header & sidebar UI redesign",
};
/** Both agents open, each by its name. */
const DELEGATION_REFERENCES: MessageReferences = {
    view: (reference) => ({
        type: "link",
        label: (reference.kind === "agent" && DELEGATION_NAMES[reference.id]) || "",
        busy: false,
    }),
    open: () => undefined,
};
const DELEGATION_STEPS =
    "- Move the pin and feed controls into the header\n- Rebuild the sidebar activity section\n- Push happy/ui-header and report what changed";
const DELEGATION_BRIEF =
    "Redesign the conversation header and the sidebar's activity section.\n\n1. Move the pin and feed toggles from the sidebar into the header, right of the title.\n2. Rebuild the sidebar activity section as one list of agent messages, newest first.\n3. Keep every row on the existing activity row rhythm.\n\nPush your branch happy/ui-header and report what changed and what you verified.";
const DELEGATION_REPORT =
    "Header and sidebar redesigned on happy/ui-header; typecheck and build pass. Two follow-ups are open.\n\n- The pin and feed toggles sit right of the title.\n- The activity list groups messages by sender, newest first.\n\nOpen: the empty state needs copy, and the list is not virtualized yet.";
const DELEGATION_SPAWN: ConversationToolCall = {
    toolCallId: "delegation-spawn",
    toolName: "create_subtask",
    arguments: {},
    status: "success",
    failed: false,
    summary: "Header & sidebar UI redesign",
    summaryKind: "subject",
    presentation: {
        type: "agentSpawn",
        agentId: DELEGATION_CHILD,
        agent: {
            name: "Header & sidebar UI redesign",
            face: { kind: "placeholder", seed: DELEGATION_CHILD },
        },
    },
    brief: { summary: DELEGATION_STEPS, text: DELEGATION_BRIEF },
};
const DELEGATION_FOLLOW_UP: ConversationToolCall = {
    toolCallId: "delegation-follow-up",
    toolName: "send_agent_message",
    arguments: {},
    status: "success",
    failed: false,
    brief: {
        summary: "Use the existing Icon set, not new SVGs; skip the empty state for now.",
        text: "Use the existing Icon set for the header toggles, not new SVGs. Skip the empty state for now; we will write its copy separately.",
        toAgentId: DELEGATION_CHILD,
    },
};

/** A bot's own picture, small and plain, as a bot's row would carry it. */
const BOT_PICTURE = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#2563eb"/><circle cx="16" cy="13" r="6" fill="#fde68a"/><rect x="8" y="22" width="16" height="6" rx="3" fill="#fde68a"/></svg>',
)}`;

/** One collaborator's delivered message, envelope and all, as Happy Agent writes it. */
const AGENT_MESSAGE_TEXT = [
    "Message from agent v2eibi1k9zgwde56wwuhrbku:",
    "",
    "Read-only findings (no edits/tests).",
    "",
    "The retry budget is spent before the first backoff, so a failed call retries",
    "immediately three times and then reports the original error.",
].join("\n");

/** A command far wider than a 420px row, so the scroll and its fade are visible. */
const waitTools: readonly ConversationToolCall[] = [
    {
        toolCallId: "tool-wait",
        toolName: "wait",
        arguments: { duration: "1h 30m" },
        status: "running",
        failed: false,
    },
    {
        toolCallId: "tool-wait-until",
        toolName: "wait_until",
        arguments: { at: "18:30" },
        status: "running",
        failed: false,
    },
    {
        toolCallId: "tool-request-user-input",
        toolName: "request_user_input",
        arguments: { questions: [] },
        status: "running",
        failed: false,
    },
    {
        toolCallId: "tool-wait-done",
        toolName: "wait",
        arguments: { minutes: 5 },
        status: "success",
        failed: false,
    },
];

const longExecTool: ConversationToolCall = {
    ...happyAgentExecTool,
    toolCallId: "tool-exec-long",
    presentation: {
        type: "execCommand",
        command: "pnpm --dir packages/happy-desktop-electron build",
        output: "Built the desktop renderer.",
    },
};
