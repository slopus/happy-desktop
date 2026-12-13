import { useState } from "react";
import {
    agentAuthor,
    happyAgentConversationProject,
    happyAgentOwnerAuthor,
    type ChatElement,
} from "happy-desktop-state";
import { ConversationView } from "../../src/ConversationView";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-394b";

const noop = () => undefined;
const spaceId = "s12345678901234567890123";
const url = `happy://spaces/${spaceId}`;
const turn = {
    runId: "lunch",
    groupId: "lunch",
    createdAt: new Date(2026, 11, 10, 11, 30).getTime(),
};
const call = { ...turn, kind: "tool_call", argumentsComplete: true, status: "succeeded" } as const;
const elements: readonly ChatElement[] = [
    {
        ...turn,
        kind: "user_message",
        id: "ask",
        messageId: "ask",
        delivery: "sent",
        authority: "server",
        identity: null,
        text: `Add tacos to the [Lunch ballot](${url}) choices.`,
    },
    { ...call, id: "options", toolCallId: "options", name: "list_files", arguments: {} },
    {
        ...call,
        id: "draft",
        toolCallId: "draft",
        name: "save_space_draft",
        arguments: { spaceId },
        presentation: {
            kind: "space",
            space: { spaceId, title: "Lunch ballot", preview: true, version: 3 },
        },
    },
    {
        ...turn,
        kind: "agent_text",
        id: "answer",
        messageId: "answer",
        text: `Tacos are in the [draft](${url}?preview=true). The team can still vote on the current ballot at ${url}.`,
        complete: true,
    },
    {
        ...call,
        id: "live",
        toolCallId: "live",
        name: "read_space",
        arguments: { spaceId },
        presentation: {
            kind: "space",
            space: { spaceId, title: "Lunch ballot", preview: false, version: 2 },
        },
    },
    {
        ...turn,
        kind: "group_end",
        id: "end",
        outcome: "success",
        reason: "completed",
        startedAt: turn.createdAt,
        endedAt: turn.createdAt + 3000,
        elapsedMs: 3000,
        turnStartedAt: turn.createdAt,
        turnElapsedMs: 3000,
        modelTurn: true,
    },
];

function Transcript({ width }: { width: number }) {
    const [expanded, setExpanded] = useState(false);
    const [destination, setDestination] = useState("Choose a card or a link");
    const spaceOpen = (_id: string, preview: boolean) =>
        setDestination(preview ? "Lunch ballot · Draft preview" : "Lunch ballot · Published");
    const expandedGroupIds = new Set(expanded ? [turn.groupId] : []);
    const sessionId = `lunch-${String(width)}`;
    const entries = happyAgentConversationProject({
        sessionId,
        elements,
        expandedGroupIds,
        showReasoning: false,
        subagents: [],
        ephemeral: [],
        pendingUserInputs: [],
        answeredUserInputs: [],
    });
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, width, height: 600 }}>
            <ConversationView
                activityTreatment="focused"
                agentAuthor={agentAuthor}
                conversationId={sessionId}
                entries={entries}
                expandedTurnIds={expandedGroupIds}
                inlinePages={{
                    artifacts: new Map(),
                    artifactsRequest: noop,
                    artifactOpen: noop,
                    pageOpen: noop,
                    spaceOpen,
                }}
                motion="calm"
                onTraceToggle={() => setExpanded(!expanded)}
                references={{ view: () => ({ type: "text", label: "" }), open: noop, spaceOpen }}
                running={false}
                style={{ flex: "1 1 auto", minHeight: 0 }}
                viewerId={happyAgentOwnerAuthor.id}
            />
            <output>{destination}</output>
        </div>
    );
}

export function ConversationSpacesPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Spaces in chat"
            summary="Preview the draft or open the published Lunch ballot. Both results stay in the conversation when the trace folds."
        >
            <Specimen
                label="Lunch ballot"
                number="01"
                detail="600px transcript · 480 × 63px cards"
                stage="surface"
            >
                <Transcript width={600} />
            </Specimen>
            <Specimen
                label="Narrow pane"
                number="02"
                detail="312px transcript · 63px cards"
                stage="surface"
            >
                <Transcript width={312} />
            </Specimen>
        </ComponentPage>
    );
}
