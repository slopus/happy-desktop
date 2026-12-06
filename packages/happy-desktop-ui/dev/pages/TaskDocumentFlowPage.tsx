import {
    agentAuthor,
    type ConversationEntry,
    type ConversationToolCall,
} from "happy-desktop-state";
import { useState, type ReactNode } from "react";
import type {
    ConversationChatCardPlacement,
    ConversationChatCardState,
} from "../../src/ConversationChatCard";
import { ComposerModelControl } from "../../src/ComposerModelControl";
import { ContextMeter } from "../../src/ContextMeter";
import { ComposerFooterBar, ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { HappyAgentSessionControls } from "../../src/HappyAgentSessionControls";
import { happyAgentComposerModelControlProps } from "../../src/happyAgentComposerModelControl";
import { HappyAgentDocumentSurfacePage } from "../../src/pages/surfaces/HappyAgentDocumentSurfacePage";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { useDocumentAlone } from "./documentFixtures";
import { happyAgentExplorationTool, happyAgentMenus, message } from "./happyAgentChatFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-377";

const REGION = { height: "640px", width: "1000px" };

const noop = () => {};

const ROADMAP = `# Q1 roadmap — desktop app

What we ship between January and March, in the order we ship it.

## 1. One start for everything

- [x] Sidebar's **New** row opens one create page
- [ ] Templates: Task and Document, team templates later
- [ ] Smart suggestions in the same list

## 2. Documents first

A task that made a document is shown as the document, with the chat under it.

- [ ] Full-height live editor
- [ ] Chat opens over the document from above the composer

## 3. Recent

The sidebar's Tasks become **Recent**: tasks and the documents worked on.
`;

const ENTRIES: readonly ConversationEntry[] = [
    message(
        "u1",
        "you",
        "> Help the user create or work on a document. Start a shared document for it right away, and write the work into the document rather than into the chat.\n\nQ1 roadmap for the desktop app",
    ),
    message(
        "a1",
        "agent",
        "I've started **Q1 roadmap — desktop app** with the three themes we discussed. Tell me what to add or reorder.",
        "complete",
    ),
    message("u2", "you", "Add the Recent rename as its own section."),
    message("a2", "agent", "Done — it's section 3 now.", "complete"),
];

function tool(sequence: string, call: ConversationToolCall): ConversationEntry {
    return {
        kind: "agentActivity",
        id: call.toolCallId,
        sequence,
        activity: { kind: "tool", tool: call },
    };
}

const DOCUMENT_READ: ConversationToolCall = {
    toolCallId: "tool-document-read",
    toolName: "read_document",
    arguments: { document: "Q1 roadmap — desktop app" },
    status: "success",
    failed: false,
    display: "Read Q1 roadmap — desktop app",
};

const DOCUMENT_EDIT: ConversationToolCall = {
    toolCallId: "tool-document-edit",
    toolName: "edit_document",
    arguments: { document: "Q1 roadmap — desktop app", section: "3. Recent" },
    status: "success",
    failed: false,
    display: "Changed 3. Recent in Q1 roadmap — desktop app",
};

const SEARCH_RUNNING: ConversationToolCall = {
    toolCallId: "tool-search-running",
    toolName: "web_search",
    arguments: { query: "desktop app release cadence Q1" },
    status: "running",
    failed: false,
    display: "Searching the web…",
};

/** A conversation longer than the card, with the agent's tool calls in it. */
const LONG_ENTRIES: readonly ConversationEntry[] = [
    ...ENTRIES,
    message(
        "u3",
        "you",
        "Under Recent, say what happens to tasks that never made a document, and check the code for how the sidebar sorts today.",
    ),
    tool("31", DOCUMENT_READ),
    tool("32", happyAgentExplorationTool),
    tool("33", DOCUMENT_EDIT),
    message(
        "a3",
        "agent",
        "Added two lines under **3. Recent**:\n\n- A task with no document stays a task and is listed the same way.\n- The list is sorted by last activity, which is what the sidebar already does.\n\nI left the section's first sentence as it was.",
        "complete",
    ),
    message("u4", "you", "Good. Now add rough dates to each section."),
];

/** The same, answered: the turn is over. */
const REPLIED_ENTRIES: readonly ConversationEntry[] = [
    ...LONG_ENTRIES,
    tool("41", { ...DOCUMENT_READ, toolCallId: "tool-document-read-2" }),
    tool("42", { ...DOCUMENT_EDIT, toolCallId: "tool-document-edit-2" }),
    message(
        "a4",
        "agent",
        "Dated all three sections: **One start for everything** in January, **Documents first** in February, and **Recent** in March. The dates are rough; tell me if any section should move.",
        "complete",
    ),
];

/** The same, with the agent in the middle of the turn that answers the last message. */
const WORKING_ENTRIES: readonly ConversationEntry[] = [
    ...LONG_ENTRIES,
    tool("41", { ...DOCUMENT_READ, toolCallId: "tool-document-read-2" }),
    tool("42", SEARCH_RUNNING),
];

function composer(text: string) {
    return {
        agentUserIds: [],
        attachments: [],
        capabilities: { commands: [], mentions: false, shellMode: false },
        focused: false,
        mentionCandidates: [],
        revision: 0,
        scopeId: "task-document",
        submission: { status: "idle" as const },
        text,
    };
}

function region(children: ReactNode) {
    return (
        <div
            style={{
                background: "var(--surface)",
                border: "1px solid var(--surface-pressed-overlay)",
                borderRadius: "8px",
                display: "flex",
                height: REGION.height,
                overflow: "hidden",
                width: REGION.width,
            }}
        >
            {children}
        </div>
    );
}

const READER = { name: "Steve Korshakov", tone: "violet" } as const;

/** The live editor on a document held here, as the task's agent left it. */
function RoadmapPage() {
    const window = useDocumentAlone(ROADMAP, READER);
    return <HappyAgentDocumentSurfacePage content={{ kind: "live", ...window }} />;
}

function TaskDocument(props: {
    state?: ConversationChatCardState;
    placement?: ConversationChatCardPlacement;
    running?: boolean;
    entries?: readonly ConversationEntry[];
}) {
    // The draft and what was sent here are the fixture's own, so the card can
    // be written in: a send adds the message and starts the agent's turn.
    const [draft, setDraft] = useState("");
    const [sent, setSent] = useState<readonly ConversationEntry[]>([]);
    const running = props.running === true || sent.length > 0;
    return (
        <ConversationView
            agentAuthor={agentAuthor}
            viewerId="happy-agent:owner"
            document={<RoadmapPage />}
            documentChat={{
                title: "Q1 roadmap",
                ...(props.state ? { initialState: props.state } : {}),
                ...(props.placement ? { initialPlacement: props.placement } : {}),
            }}
            dock={
                <ConversationDock
                    composer={composer(draft)}
                    composerControls={
                        <ComposerModelControl
                            {...happyAgentComposerModelControlProps(happyAgentMenus, {
                                onEffortChange: noop,
                                onModelChange: noop,
                            })}
                        />
                    }
                    composerFooterControl={
                        <ComposerFooterBar
                            leading={
                                <HappyAgentSessionControls
                                    fields={["permission", "tier"]}
                                    menuPlacement="above"
                                    variant="ghost"
                                    menus={happyAgentMenus}
                                    onEffortChange={noop}
                                    onModelChange={noop}
                                    onPermissionModeChange={noop}
                                    onServiceTierChange={noop}
                                />
                            }
                            trailing={<ContextMeter totalTokens={200_000} usedTokens={16_000} />}
                        />
                    }
                    composerPlaceholder="Message the agent…"
                    onAbort={noop}
                    onComposerAttachmentRemove={noop}
                    onComposerAttachmentsSelect={noop}
                    onComposerSend={() => {
                        setSent((current) => [
                            ...current,
                            message(`sent-${String(current.length)}`, "you", draft),
                        ]);
                        setDraft("");
                    }}
                    onComposerValueChange={setDraft}
                    running={running}
                />
            }
            entries={[...(props.entries ?? ENTRIES), ...sent]}
            running={running}
        />
    );
}

export function TaskDocumentFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A task that made a document is shown as it: the document fills the whole body, live, and the conversation floats over it as a card. The card holds the conversation's own input and opens its history upward when asked and on every send; pressing into the document folds it back to the input. It is moved by its handle and resized by its edges."
            title="Task as its document"
        >
            <Specimen
                detail="the default: the header over a one-row input, centred 16px over the bottom edge · the header is the grip: drag it to move the card, double-click it to open the history"
                label="Input only"
                number="01"
                stage="app"
            >
                {region(<TaskDocument />)}
                <DimensionRule label="card 440 × 94, 24px radius, hairline and a soft lift · header 44px · one rule · input 48px, its fill flush with the card's left, right and bottom edges" />
            </Specimen>
            <Specimen
                detail="the history opened upward from the input, whose bottom edge has not moved · access and speed sit in the input beside the attachment control · the chevron now folds it back"
                label="History open"
                number="02"
                stage="app"
            >
                {region(<TaskDocument state="open" />)}
            </Specimen>
            <Specimen
                detail="dragged by its handle to the right and made narrower and taller by its edges"
                label="Moved and resized"
                number="03"
                stage="app"
            >
                {region(
                    <TaskDocument
                        placement={{ x: 592, bottom: 16, width: 392, height: 600 }}
                        state="open"
                    />,
                )}
            </Specimen>
            <Specimen
                detail="the turn over while the history is folded: the header is the agent's last answer, three lines at most · pressing it opens the history"
                label="Answer in the header"
                number="04"
                stage="app"
            >
                {region(<TaskDocument entries={REPLIED_ENTRIES} />)}
            </Specimen>
            <Specimen
                detail="the agent working while the history is folded: the header says so, and the input offers Stop"
                label="Working"
                number="05"
                stage="app"
            >
                {region(<TaskDocument running />)}
            </Specimen>
            <Specimen
                detail="a conversation longer than the card: the history is the conversation's own transcript, opened at its newest message and scrolled inside the card · tool calls are the transcript's one-line rows"
                label="Long history with tool calls"
                number="06"
                stage="app"
            >
                {region(<TaskDocument entries={LONG_ENTRIES} state="open" />)}
            </Specimen>
            <Specimen
                detail="the agent in the middle of a turn, history open: the running tool call is the last row and the input offers Stop"
                label="Working, history open"
                number="07"
                stage="app"
            >
                {region(<TaskDocument entries={WORKING_ENTRIES} running state="open" />)}
            </Specimen>
            <Specimen
                detail="the same turn with the history folded: the header carries the running tool call as the transcript's own line"
                label="Working, tool call in the header"
                number="08"
                stage="app"
            >
                {region(<TaskDocument entries={WORKING_ENTRIES} running />)}
            </Specimen>
        </ComponentPage>
    );
}
