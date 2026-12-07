import type {
    ComposerSnapshot,
    ConversationEntry,
    HappyAgentArtifactId,
    HappyAgentInlineArtifactsSnapshot,
} from "happy-desktop-state";
import { agentAuthor, happyAgentOwnerAuthor } from "happy-desktop-state";
import type { BrowserContentProps } from "../../src/BrowserPanel";
import type { DocumentEditorUser } from "../../src/DocumentEditor";
import type { SidebarItem, SidebarSection } from "../../src/Sidebar";

/*
 * One task, drawn in every layout the task-layout pages show: a person and an
 * agent working out a launch plan. Its chat, the plan document the agent
 * wrote, the pricing page a subtask pulled up, and a funnel the agent charted
 * are the things its tabs point at.
 */

export const TASK_ID = "task-launch";
const SUBTASK_PRICING_ID = "task-launch-pricing";

const TOP: readonly SidebarItem[] = [
    {
        icon: "feed",
        tint: "red",
        id: "activity",
        kind: "project",
        label: "Activity",
        reorderable: false,
    },
    {
        icon: "doc",
        tint: "purple",
        id: "artifacts",
        kind: "project",
        label: "Artifacts",
        reorderable: false,
    },
    {
        icon: "pipeline",
        tint: "teal",
        id: "pipelines",
        kind: "project",
        label: "Pipelines",
        reorderable: false,
    },
];

const BOTS: readonly SidebarItem[] = [
    {
        id: "chief",
        kind: "agent",
        label: "Chief of Staff",
        placeholderSeed: "a_chief_of_staff",
        initials: "C",
        reorderable: false,
    },
    {
        id: "joy",
        kind: "agent",
        label: "Your Joy",
        placeholderSeed: "a_joy_steve",
        initials: "J",
        reorderable: false,
    },
];

const TASKS: readonly SidebarItem[] = [
    { id: TASK_ID, initials: "LP", kind: "project", label: "Plan the 2.0 launch" },
    {
        id: SUBTASK_PRICING_ID,
        depth: 1,
        kind: "workspace",
        label: "Pricing FAQ",
    },
    { id: "task-launch-changelog", depth: 1, kind: "workspace", label: "Changelog draft" },
    { id: "task-docs", initials: "OG", kind: "project", label: "Rewrite onboarding guide" },
    { id: "task-windows", initials: "WI", kind: "project", label: "Windows installer signing" },
];

/** The workspace sidebar as the app draws it on Happy Cloud, with the task and its subtasks. */
export const SIDEBAR_SECTIONS: SidebarSection[] = [
    { id: "top", items: [...TOP] },
    { id: "bots", items: [...BOTS] },
    {
        action: { icon: "plus", label: "New task", reveal: "always" },
        id: "tasks",
        label: "Tasks",
        items: [...TASKS],
    },
];

export const COMPOSER: ComposerSnapshot = {
    agentUserIds: [],
    attachments: [],
    capabilities: { commands: [], mentions: false, shellMode: false },
    focused: false,
    mentionCandidates: [],
    revision: 0,
    scopeId: "task-layout",
    submission: { status: "idle" },
    text: "",
};

export const DOCUMENT_USER: DocumentEditorUser = { name: "You", tone: "ocean" };

export const PLAN_ID = "launch-plan" as HappyAgentArtifactId;

export function message(id: string, fromOwner: boolean, text: string): ConversationEntry {
    return {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id,
            chatId: TASK_ID,
            sequence: id,
            changePts: id,
            sender: fromOwner ? happyAgentOwnerAuthor : agentAuthor,
            text,
            attachments: [],
            reactions: [],
            createdAt: "2026-12-04T10:12:00.000Z",
        },
    };
}

/** The call that made the plan, as the transcript holds it: the artifact a reply can be dragged from. */
const planEntry: ConversationEntry = {
    kind: "agentActivity",
    id: "plan-create",
    sequence: "02b",
    activity: {
        kind: "tool",
        tool: {
            toolCallId: "plan-create",
            toolName: "create_artifact",
            arguments: { title: "Launch plan", type: "rich_document" },
            status: "success",
            failed: false,
            presentation: {
                type: "artifact",
                artifactId: PLAN_ID,
                version: 1,
                artifactType: "rich_document",
                title: "Launch plan",
                shows: "latest",
            },
        },
    },
};

export const PLAN_INLINE: HappyAgentInlineArtifactsSnapshot = new Map([
    [
        PLAN_ID,
        {
            type: "ready",
            title: "Launch plan",
            status: "active",
            artifactType: "rich_document",
            latestVersion: 3,
            display: "side",
        },
    ],
]);

/** The task's chat: a short exchange about the plan document. */
export const CHAT_ENTRIES: readonly ConversationEntry[] = [
    message(
        "01",
        true,
        "Draft a launch plan for 2.0. Desktop ships first, mobile reaches parity two weeks later. Keep it to one page.",
    ),
    message(
        "02",
        false,
        "Here is a first draft. It has four sections: goals, timeline, risks, and open questions. The timeline assumes the desktop preview goes out on January 12.",
    ),
    planEntry,
    message(
        "03",
        true,
        "Move the public beta a week later. Design needs the onboarding pass first. And who owns pricing?",
    ),
    message(
        "04",
        false,
        "Done. The public beta is now January 26, and mobile parity moved to February 9 to keep the two-week gap.\n\nPricing has no owner yet, so it is listed under open questions. I started a subtask, **Pricing FAQ**, to pull the current pricing page for reference.",
    ),
    message("05", true, "Good. Add a risk about the Windows installer."),
    message(
        "06",
        false,
        "Added under Risks: the Windows installer still needs code signing, which takes about five business days. There is a checkpoint for it on January 14, so a slip shows up before the preview does.",
    ),
];

/** The subtask's chat, for a second chat tab. */
export const PRICING_ENTRIES: readonly ConversationEntry[] = [
    message(
        "p1",
        false,
        "Reading the current pricing page. It lists three plans: Free, Pro at $20 a seat, and Team at $32 a seat with shared compute.",
    ),
    message(
        "p2",
        false,
        "The FAQ there has six questions. Two are out of date for 2.0: the one about bringing your own key, and the one about mobile access.",
    ),
];

export const PLAN_MARKDOWN = `# Launch plan: Happy 2.0

Desktop ships first. Mobile reaches parity two weeks later. Everything here is the plan of record until the go/no-go on January 9.

## Goals

- Ship the desktop preview to everyone on the wait list.
- Reach mobile parity for chats, tasks, and artifacts.
- Keep first-run setup under two minutes on a clean machine.

## Timeline

- **January 12.** Desktop preview goes out to the wait list.
- **January 14.** Checkpoint: Windows installer signed.
- **January 26.** Public beta, after the onboarding design pass.
- **February 9.** Mobile parity on iOS and Android.
- **February 23.** General availability and the launch post.

## Risks

- **Windows installer.** Code signing takes about five business days. If the certificate is not issued by January 14, the preview ships on macOS and Linux first.
- **Onboarding.** The design pass moves the beta by a week. A second pass would move it again.
- **Store review.** The iOS build needs at least three days in review before February 9.

## Open questions

- Who owns pricing? The current page still describes 1.x plans.
- Does the launch post go out with the beta or with general availability?
- Which regions get the preview on day one?

## Rollout

The preview goes to the wait list in three waves, a day apart, so a bad build reaches a third of the list at most. Each wave waits on the crash-free rate of the one before it.

## After launch

A week after general availability we write up what moved, what slipped, and what the plan missed, and fold it into the next one.
`;

const PLANS = [
    { name: "Free", price: "$0", unit: "", points: ["One computer", "Your own models"] },
    {
        name: "Pro",
        price: "$20",
        unit: "per seat",
        points: ["Every computer you own", "Mobile access"],
    },
    {
        name: "Team",
        price: "$32",
        unit: "per seat",
        points: ["Shared compute", "Bots and pipelines"],
    },
] as const;

const QUESTIONS = [
    "Can I bring my own key?",
    "Does mobile cost extra?",
    "What happens when a seat is removed?",
] as const;

/**
 * What the host's Chromium guest would show for the pricing page. Blueprint
 * has no guest, so the page is drawn here: it is a web page, not Happy's own
 * UI, and only borrows the theme's roles so it follows the appearance.
 */
export function PricingPageStandIn(props: BrowserContentProps) {
    return (
        <div
            // The page has arrived: the toolbar offers Reload, not Stop.
            ref={() => props.browserLoadingChanged(false)}
            style={{
                display: "flex",
                flex: "1 1 0%",
                flexDirection: "column",
                minHeight: 0,
                overflow: "hidden",
                background: "var(--groupped-background)",
                color: "var(--text)",
                fontFamily: "var(--happy-font-ui)",
            }}
        >
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "16px 32px",
                    borderBottom: "1px solid var(--divider)",
                    background: "var(--surface)",
                }}
            >
                <strong style={{ fontSize: 17 }}>Happy</strong>
                <span
                    style={{
                        display: "flex",
                        gap: 20,
                        color: "var(--text-secondary)",
                        fontSize: 14,
                    }}
                >
                    <span>Product</span>
                    <span>Pricing</span>
                    <span>Docs</span>
                </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 24, padding: 32 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <strong style={{ fontSize: 32, lineHeight: "40px" }}>Pricing</strong>
                    <span
                        style={{ color: "var(--text-secondary)", fontSize: 16, lineHeight: "24px" }}
                    >
                        Bring the subscriptions you already pay for. Pay us for the team around
                        them.
                    </span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                    {PLANS.map((plan) => (
                        <div
                            key={plan.name}
                            style={{
                                display: "flex",
                                flex: "1 1 144px",
                                flexDirection: "column",
                                gap: 4,
                                padding: 20,
                                border: "1px solid var(--divider)",
                                borderRadius: 12,
                                background: "var(--surface)",
                            }}
                        >
                            <strong style={{ fontSize: 15 }}>{plan.name}</strong>
                            <span style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                                <strong style={{ fontSize: 28, lineHeight: "36px" }}>
                                    {plan.price}
                                </strong>
                                <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>
                                    {plan.unit}
                                </span>
                            </span>
                            {plan.points.map((point) => (
                                <span
                                    key={point}
                                    style={{
                                        color: "var(--text-secondary)",
                                        fontSize: 13,
                                        lineHeight: "20px",
                                    }}
                                >
                                    {point}
                                </span>
                            ))}
                        </div>
                    ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                    <strong style={{ fontSize: 18, lineHeight: "32px" }}>Questions</strong>
                    {QUESTIONS.map((question) => (
                        <span
                            key={question}
                            style={{
                                padding: "12px 0",
                                borderBottom: "1px solid var(--divider)",
                                fontSize: 14,
                            }}
                        >
                            {question}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}

/** An HTML artifact as an agent writes one: a small chart on the artifact's own canvas. */
export const FUNNEL_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
:root{color-scheme:light dark}
body{margin:0;padding:24px 32px 32px;font-family:system-ui,sans-serif;line-height:1.5}
h1{margin:0 0 4px;font-size:22px;letter-spacing:-0.01em}
p{margin:0 0 24px;opacity:0.7;font-size:14px}
.row{display:flex;align-items:center;gap:12px;margin:0 0 10px;font-size:13px}
.row span{flex:none;width:112px}
.row i{display:block;height:24px;border-radius:4px;background:currentColor;opacity:0.82}
.row b{flex:none;font-variant-numeric:tabular-nums}
.note{margin-top:24px;font-size:13px;opacity:0.7}
</style></head><body>
<h1>Signup funnel</h1>
<p>Preview wait list, last 30 days</p>
<div class="row"><span>Visited</span><i style="width:56%"></i><b>18,420</b></div>
<div class="row"><span>Joined the list</span><i style="width:34%"></i><b>6,112</b></div>
<div class="row"><span>Installed</span><i style="width:21%"></i><b>3,780</b></div>
<div class="row"><span>First chat</span><i style="width:16%"></i><b>2,904</b></div>
<div class="row"><span>Day 7</span><i style="width:9%"></i><b>1,611</b></div>
<div class="note">The largest drop is between joining the list and installing: 38% never open the invite.</div>
</body></html>`;
