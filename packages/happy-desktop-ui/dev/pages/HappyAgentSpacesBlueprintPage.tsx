import type {
    ConversationGenUiDocument,
    HappyAgentSessionId,
    HappyAgentSpace,
    HappyAgentSpaceChange,
    HappyAgentSpaceId,
    HappyAgentSpaceMembersSheet,
    HappyAgentSpaceNode,
    HappyAgentSpaceNodeId,
    HappyAgentSpaceSnapshot,
    HappyAgentSpacesSnapshot,
} from "happy-desktop-state";
import { HappyAgentSpaceMembersDialog } from "../../src/pages/spaces/HappyAgentSpaceMembersDialog";
import { HappyAgentSpacePage } from "../../src/pages/spaces/HappyAgentSpacePage";
import { HappyAgentSpacesPage } from "../../src/pages/spaces/HappyAgentSpacesPage";
import type { SpaceLabels } from "../../src/pages/spaces/spacePresentation";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-066";

const WINDOW = { width: 1100, height: 760 } as const;
const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 4, 18, 0);

/** Fixed, so the specimens never depend on the clock. */
const labels: SpaceLabels = {
    time: (at) => {
        const minutes = Math.round((NOW - at) / MINUTE);
        if (minutes < 60) return `${String(minutes)}m`;
        if (minutes < 60 * 24) return `${String(Math.round(minutes / 60))}h`;
        return `${String(Math.round(minutes / 60 / 24))}d`;
    },
    actor: (actor) =>
        actor.agentId === "agent_research"
            ? "Market research"
            : actor.agentId === "agent_writer"
              ? "Launch copywriter"
              : actor.userId === "user_ana"
                ? "Ana"
                : "You",
};

const SPACE_ID = "space_launch" as HappyAgentSpaceId;

const space: HappyAgentSpace = {
    id: SPACE_ID,
    name: "Q1 launch",
    description: "Everything for the January launch: research, copy, and the release checklist.",
    role: "admin",
    members: [
        { kind: "user", id: "user_ana", role: "admin" },
        { kind: "user", id: "user_ben", role: "edit" },
        { kind: "team", id: "team_design", role: "view" },
    ],
    nodeCount: 4,
    agentCount: 2,
    version: "v12",
    createdAt: NOW - 3 * 24 * 60 * MINUTE,
    updatedAt: NOW - 4 * MINUTE,
};

const checklist = {
    genuiRender: 1,
    compiler: "1.0.0",
    root: "root",
    fallback: "Release checklist",
    elements: {
        root: { type: "box", props: { gap: "items" }, children: ["progress", "list"] },
        progress: {
            type: "box",
            props: { gap: "related" },
            children: ["progressLabel", "progressBar"],
        },
        progressLabel: {
            type: "text",
            props: { role: "label", spans: [{ text: "3 of 5 done" }] },
        },
        progressBar: { type: "bar", props: { value: 0.6, tone: "positive" } },
        list: {
            type: "box",
            props: { gap: "none", divide: "full" },
            children: ["one", "two", "three", "four", "five"],
        },
        one: {
            type: "text",
            props: { role: "item", spans: [{ text: "✓ Pricing page approved" }] },
        },
        two: { type: "text", props: { role: "item", spans: [{ text: "✓ Press kit sent" }] } },
        three: { type: "text", props: { role: "item", spans: [{ text: "✓ Demo video cut" }] } },
        four: { type: "text", props: { role: "item", spans: [{ text: "Launch post" }] } },
        five: { type: "text", props: { role: "item", spans: [{ text: "Status page" }] } },
    },
} as unknown as ConversationGenUiDocument;

const research = {
    genuiRender: 1,
    compiler: "1.0.0",
    root: "root",
    fallback: "Research",
    elements: {
        root: {
            type: "box",
            props: { gap: "items" },
            children: ["status", "metric", "trend", "ask"],
        },
        status: {
            type: "text",
            props: {
                role: "body",
                spans: [{ text: "Reading 14 competitor launch posts. 9 done." }],
            },
        },
        metric: {
            type: "box",
            props: { gap: "tight" },
            children: ["metricLabel", "metricValue"],
        },
        metricLabel: {
            type: "text",
            props: { role: "label", spans: [{ text: "Mentions this week" }] },
        },
        metricValue: { type: "text", props: { role: "value", spans: [{ text: "1,284" }] } },
        trend: {
            type: "spark",
            props: { values: [3, 5, 4, 8, 7, 11, 14, 13, 18], tone: "info" },
        },
        ask: {
            type: "button",
            props: {
                label: "Summarize so far",
                action: { type: "message", text: "Summarize what you have so far" },
            },
        },
    },
} as unknown as ConversationGenUiDocument;

const copy = {
    genuiRender: 1,
    compiler: "1.0.0",
    root: "root",
    fallback: "Headline options",
    elements: {
        root: { type: "box", props: { gap: "items" }, children: ["title", "a", "b", "c"] },
        title: { type: "text", props: { role: "heading", spans: [{ text: "Headline options" }] } },
        a: {
            type: "text",
            props: { role: "body", spans: [{ text: "1. Work with your agents, together." }] },
        },
        b: {
            type: "text",
            props: { role: "body", spans: [{ text: "2. One canvas for every agent." }] },
        },
        c: {
            type: "text",
            props: { role: "body", spans: [{ text: "3. See the work as it happens." }] },
        },
    },
} as unknown as ConversationGenUiDocument;

const actor = (agentId: string | null, userId: string | null) => ({
    agentId: agentId as HappyAgentSessionId | null,
    userId,
});

const changes: readonly HappyAgentSpaceChange[] = [
    {
        version: 6,
        op: "layout",
        fields: ["x", "y"],
        description: null,
        reason: null,
        actor: actor(null, "user_ana"),
        at: NOW - 4 * MINUTE,
    },
    {
        version: 5,
        op: "update",
        fields: ["genUi"],
        description: "Checked off the demo video.",
        reason: "Ben uploaded the final cut to the press folder.",
        actor: actor("agent_writer", "user_ana"),
        at: NOW - 22 * MINUTE,
    },
    {
        version: 4,
        op: "update",
        fields: ["genUi"],
        description: "Added the status page item.",
        reason: "Ana asked that the status page go live with the launch.",
        actor: actor("agent_writer", "user_ana"),
        at: NOW - 3 * 60 * MINUTE,
    },
    {
        version: 1,
        op: "create",
        fields: [],
        description: "Started the release checklist.",
        reason: "The launch needs one list everybody can see.",
        actor: actor("agent_writer", "user_ana"),
        at: NOW - 2 * 24 * 60 * MINUTE,
    },
];

const base = {
    spaceId: SPACE_ID,
    createdAt: NOW - 2 * 24 * 60 * MINUTE,
    updatedAt: NOW - 4 * MINUTE,
    createdBy: actor("agent_writer", "user_ana"),
    updatedBy: actor("agent_writer", "user_ana"),
    lastChange: null,
};

const nodeList: readonly HappyAgentSpaceNode[] = [
    {
        ...base,
        id: "node_checklist" as HappyAgentSpaceNodeId,
        kind: "genui",
        title: "Release checklist",
        layout: { x: 0, y: 0, width: 320, height: 300, z: 1 },
        version: 6,
        genUi: { mode: "safe", document: checklist },
    },
    {
        ...base,
        id: "node_research" as HappyAgentSpaceNodeId,
        kind: "agent",
        title: "Market research",
        layout: { x: 360, y: 0, width: 340, height: 300, z: 2 },
        version: 18,
        genUi: { mode: "raw", document: research },
        agentId: "agent_research" as HappyAgentSessionId,
        agent: {
            id: "agent_research" as HappyAgentSessionId,
            title: "Market research",
            status: "working",
            archived: false,
        },
    },
    {
        ...base,
        id: "node_writer" as HappyAgentSpaceNodeId,
        kind: "agent",
        title: null,
        layout: { x: 740, y: 0, width: 300, height: 180, z: 3 },
        version: 2,
        genUi: null,
        agentId: "agent_writer" as HappyAgentSessionId,
        agent: {
            id: "agent_writer" as HappyAgentSessionId,
            title: "Launch copywriter",
            status: "idle",
            archived: false,
        },
    },
    {
        ...base,
        id: "node_copy" as HappyAgentSpaceNodeId,
        kind: "genui",
        title: "Headlines",
        layout: { x: 360, y: 340, width: 340, height: 200, z: 4 },
        version: 3,
        genUi: { mode: "safe", document: copy },
    },
];

const nodes = new Map(nodeList.map((node) => [node.id, node]));

const canvas: HappyAgentSpaceSnapshot = {
    spaceId: SPACE_ID,
    status: "ready",
    space,
    nodes,
    moving: new Map(),
};

const members: HappyAgentSpaceMembersSheet = {
    loading: false,
    people: new Map([
        ["user_ana", { userId: "user_ana", name: "Ana Ruiz", photo: null }],
        ["user_ben", { userId: "user_ben", name: "Ben Okafor", photo: null }],
        ["user_cy", { userId: "user_cy", name: "Cy Tran", photo: null }],
        ["user_dee", { userId: "user_dee", name: "Dee Park", photo: null }],
    ]),
    teams: [
        { id: "team_design", name: "Design", memberCount: 4 },
        { id: "team_sales", name: "Sales", memberCount: 7 },
    ],
    query: "",
    saving: new Set(),
};

const list: HappyAgentSpacesSnapshot = {
    loading: false,
    spaces: [
        space,
        {
            ...space,
            id: "space_support" as HappyAgentSpaceId,
            name: "Support triage",
            description: "Agents sort incoming tickets and draft replies for review.",
            role: "edit",
            nodeCount: 9,
            agentCount: 3,
            updatedAt: NOW - 2 * 60 * MINUTE,
        },
        {
            ...space,
            id: "space_board" as HappyAgentSpaceId,
            name: "Board deck",
            description: "",
            role: "view",
            nodeCount: 1,
            agentCount: 0,
            updatedAt: NOW - 6 * 24 * 60 * MINUTE,
        },
    ],
};

const noop = () => undefined;
const page = {
    labels,
    genUiActionsSupported: new Set(["message", "open", "copy"] as const),
    onGenUiAction: noop,
    onNodeLayout: noop,
    onNodeDelete: noop,
    onHistoryOpen: noop,
    onMembersOpen: noop,
    onAgentOpen: noop,
    onBack: noop,
};

export function HappyAgentSpacesBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Spaces: shared infinite canvases of Gen UI nodes and agent nodes. The list of Spaces the reader is in; one Space's canvas, which pans and zooms, with nodes editors drag by their headers and resize from their corners; a node's history beside it; and who is in the Space."
            title="Spaces"
            width={WINDOW.width + 64}
        >
            <FullScreenSpecimen
                detail="Every Space the reader is in, newest first, with what it holds and the reader's role."
                label="Spaces list"
                number="01"
                screen="01-spaces-list-1100x760"
                window={WINDOW}
            >
                <HappyAgentSpacesPage labels={labels} onSpaceOpen={noop} spaces={list} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A Space's canvas, fitted to its nodes: two Gen UI nodes, an agent working with its own raw view, and an idle agent that has set none yet."
                label="Canvas"
                number="02"
                screen="02-space-canvas-1100x760"
                window={WINDOW}
            >
                <HappyAgentSpacePage {...page} snapshot={canvas} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A node's history open beside the canvas: what each change did and why, who made it, and when."
                label="Node history"
                number="03"
                screen="03-space-history-1100x760"
                window={WINDOW}
            >
                <HappyAgentSpacePage
                    {...page}
                    snapshot={{
                        ...canvas,
                        history: {
                            nodeId: "node_checklist" as HappyAgentSpaceNodeId,
                            loading: false,
                            changes,
                        },
                    }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A viewer's canvas: the same nodes, with no drag handles, resize grips, or delete, and no message actions."
                label="Viewer"
                number="04"
                screen="04-space-viewer-1100x760"
                window={WINDOW}
            >
                <HappyAgentSpacePage
                    {...page}
                    snapshot={{ ...canvas, space: { ...space, role: "view" } }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A Space with nothing on it yet."
                label="Empty canvas"
                number="05"
                screen="05-space-empty-1100x760"
                window={WINDOW}
            >
                <HappyAgentSpacePage
                    {...page}
                    snapshot={{
                        ...canvas,
                        space: { ...space, nodeCount: 0, agentCount: 0 },
                        nodes: new Map(),
                    }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Who is in the Space, for an admin: each person's or team's role, and the server's people and teams to add."
                label="Members"
                number="06"
                screen="06-space-members-1100x760"
                window={WINDOW}
            >
                <HappyAgentSpacePage {...page} snapshot={canvas} />
                <HappyAgentSpaceMembersDialog
                    onClose={noop}
                    onQueryChange={noop}
                    onRemove={noop}
                    onRoleChange={noop}
                    sheet={members}
                    space={space}
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
