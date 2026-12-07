import { useState, type ReactNode } from "react";
import {
    agentAuthor,
    happyAgentOwnerAuthor,
    happyAgentPlaceBase,
    happyAgentPlaceLeaveSteps,
    happyAgentPlacePeekCloseSteps,
    happyAgentPlacePeekKeepSteps,
    happyAgentPlacePeekOpenSteps,
    happyAgentPlacePeekRange,
    happyAgentPlaceSnapshotOf,
    happyAgentPlaceStepsApply,
    happyAgentPlaceTraverseSteps,
    type HappyAgentGroupId,
    type HappyAgentPeekId,
    type HappyAgentPeekTarget,
    type HappyAgentPlaceStep,
    type HappyAgentSessionId,
    type HappyAgentWorkspaceInner,
} from "happy-desktop-state";
import { ConversationView } from "../../src/ConversationView";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationChatCard } from "../../src/ConversationChatCard";
import { Menu } from "../../src/Menu";
import type { PaneHeaderChrome } from "../../src/PaneControls";
import { PeekSheet } from "../../src/PeekSheet";
import {
    PeekLinksContext,
    peekMenuItems,
    type PeekLink,
    type PeekLinks,
} from "../../src/peekLinks";
import type { SidebarSection } from "../../src/Sidebar";
import type { TabItem } from "../../src/Tabs";
import { TaskLayout } from "../../src/TaskLayout";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { PeekShown, type PeekShows } from "./PeekSheetPage";
import { CHAT, Pane, PLAN, PRICING_CHAT, Window } from "./TaskLayoutFlowPage";
import {
    CHAT_ENTRIES,
    COMPOSER,
    message,
    PLAN_ID,
    PLAN_INLINE,
    TASK_ID,
} from "./taskLayoutFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-067";

const WINDOW = { width: 1440, height: 900 } as const;
/** The band under each window that writes out the window's stack. */
const STACK_BAND = 72;
const noop = () => undefined;

const SIGN_PATH = "release/windows/sign.ps1";
const GROUP = TASK_ID as HappyAgentGroupId;
const PRICING_AGENT = "task-launch-pricing" as HappyAgentSessionId;

/** The task's chat, with a reply that names a file of its folder. */
const ENTRIES = [
    ...CHAT_ENTRIES,
    message(
        "07",
        false,
        `The signing step is in [sign.ps1](${SIGN_PATH}), and the subtask's notes on pricing are in its chat.`,
    ),
];

/** The three things a peek shows here, as the app's place rules name them. */
const TARGETS: Record<PeekShows, HappyAgentPeekTarget> = {
    document: { kind: "artifact", artifactId: PLAN_ID },
    file: { kind: "file", groupId: GROUP, path: SIGN_PATH, view: "file" },
    chat: { kind: "chat", groupId: GROUP, agentId: PRICING_AGENT },
};
const LABELS: Record<PeekShows, string> = {
    document: "Launch plan",
    file: "sign.ps1",
    chat: "Pricing FAQ",
};

function showsOf(target: HappyAgentPeekTarget): PeekShows {
    return target.kind === "artifact" ? "document" : target.kind;
}

/** A workspace with a stored layout (a Cloud task), or a Happy Agent project with none. */
type Kind = "task" | "project";

/** One entry of the window's stack: the page, and the place inside it. */
interface Entry {
    readonly page: string;
    readonly inner?: HappyAgentWorkspaceInner;
}

/** What the panes hold: main's tabs and front tab, the side's tabs, and the chat floated over main. */
interface Panes {
    readonly main: readonly TabItem[];
    readonly mainActive: string;
    readonly side: readonly TabItem[];
    readonly floating: boolean;
}

/** The window as one flow leaves it: its stack, where each closed peek was left, and its panes. */
interface World {
    readonly kind: Kind;
    readonly entries: readonly Entry[];
    readonly index: number;
    readonly left: ReadonlyMap<HappyAgentPeekId, number>;
    readonly peeks: number;
    readonly panes: Panes;
}

type Act =
    | { readonly kind: "peek"; readonly shows: PeekShows }
    | { readonly kind: "close" }
    | { readonly kind: "back" }
    | { readonly kind: "forward" }
    | { readonly kind: "main" }
    | { readonly kind: "split" };

const TASK_PAGE = "Plan the 2.0 launch";
const PROJECT_PAGE = "Fix token rotation race";

function worldCreate(kind: Kind): World {
    return {
        kind,
        entries: [{ page: kind === "task" ? TASK_PAGE : PROJECT_PAGE }],
        index: 0,
        left: new Map(),
        peeks: 0,
        panes: {
            // A project's chat is the same chat tab, under its own name.
            main: [kind === "task" ? CHAT : { ...CHAT, label: PROJECT_PAGE }],
            mainActive: CHAT.id,
            side: [],
            floating: false,
        },
    };
}

function stackOf(world: World) {
    return { inners: world.entries.map((entry) => entry.inner), index: world.index };
}

function stepsApply(world: World, steps: readonly HappyAgentPlaceStep[]): World {
    const next = happyAgentPlaceStepsApply(
        world,
        steps,
        (inner, base) => ({ page: base.page, inner }),
        (entry) => entry.inner,
    );
    return { ...world, entries: next.entries, index: next.index };
}

/** The file's tab, once it is kept. */
const SIGN: TabItem = { id: "sign", label: "sign.ps1", icon: "doc" };

/** The tab a kept peek's thing becomes. */
function tabOf(shows: PeekShows): TabItem {
    return shows === "document" ? PLAN : shows === "chat" ? PRICING_CHAT : SIGN;
}

/** One thing the reader did, run through the same rules the window's history runs. */
function act(world: World, step: Act): World {
    const stack = stackOf(world);
    const inner = world.entries[world.index]?.inner;
    const peek = inner?.kind === "peek" ? inner : undefined;
    switch (step.kind) {
        case "peek": {
            // From inside a peek, the next place of the same one.
            const peekId = peek?.peekId ?? (`peek-${String(world.peeks + 1)}` as HappyAgentPeekId);
            return {
                ...stepsApply(world, happyAgentPlacePeekOpenSteps(peekId, TARGETS[step.shows])),
                peeks: peek ? world.peeks : world.peeks + 1,
            };
        }
        case "close": {
            const closed = happyAgentPlacePeekCloseSteps(stack);
            const left = new Map(world.left);
            if (peek && closed.leftAt !== undefined) left.set(peek.peekId, closed.leftAt);
            return { ...stepsApply(world, closed.steps), left };
        }
        case "back":
        case "forward":
            return stepsApply(
                world,
                happyAgentPlaceTraverseSteps(
                    stack,
                    step.kind === "back" ? -1 : 1,
                    () => true,
                    (peekId) => world.left.get(peekId),
                ),
            );
        case "split": {
            if (!peek) return world;
            const kept = stepsApply(world, happyAgentPlacePeekKeepSteps(stack, "side"));
            return {
                ...kept,
                panes: { ...world.panes, side: [tabOf(showsOf(peek.target))] },
            };
        }
        case "main": {
            if (!peek) return world;
            const shows = showsOf(peek.target);
            const kept = stepsApply(world, happyAgentPlacePeekKeepSteps(stack, "main"));
            if (shows === "chat") {
                // A chat kept as main is the reader going to it: a page of its own.
                const left = stepsApply(kept, happyAgentPlaceLeaveSteps(stackOf(kept)));
                return {
                    ...left,
                    entries: [...left.entries.slice(0, left.index + 1), { page: "Pricing FAQ" }],
                    index: left.index + 1,
                    panes: {
                        main: [PRICING_CHAT],
                        mainActive: PRICING_CHAT.id,
                        side: [],
                        floating: false,
                    },
                };
            }
            const tab = tabOf(shows);
            return {
                ...kept,
                panes:
                    world.kind === "task"
                        ? // The task's main held its chat alone, so the chat floats over the thing.
                          { ...world.panes, main: [tab], mainActive: tab.id, floating: true }
                        : // With no stored layout, the thing is a main tab beside the chat.
                          {
                              ...world.panes,
                              main: [...world.panes.main, tab],
                              mainActive: tab.id,
                          },
            };
        }
    }
}

function flow(kind: Kind, acts: readonly Act[]): World {
    return acts.reduce(act, worldCreate(kind));
}

/** The task's chat, its own composer under it. */
function TaskChat(props: { readonly scope: string }) {
    return (
        <ConversationView
            agentAuthor={agentAuthor}
            conversationId={`${props.scope}-chat`}
            dock={
                <ConversationDock
                    composer={{ ...COMPOSER, scopeId: `${props.scope}-chat` }}
                    composerPlaceholder="Message Happy…"
                    onComposerSend={noop}
                    onComposerValueChange={noop}
                    running={false}
                />
            }
            entries={ENTRIES}
            inlinePages={{
                artifacts: PLAN_INLINE,
                artifactsRequest: noop,
                artifactsContentRequest: noop,
                artifactOpen: noop,
                pageOpen: noop,
            }}
            onFileOpen={noop}
            onToolMediaOpen={noop}
            running={false}
            style={{ flex: "1 1 auto", minWidth: 0 }}
            viewerId={happyAgentOwnerAuthor.id}
        />
    );
}

/** The chat floated over a kept thing, folded to its composer. */
function Floating(props: { readonly scope: string }) {
    return (
        <ConversationChatCard
            dock={
                <ConversationDock
                    composer={{ ...COMPOSER, scopeId: `${props.scope}-floating` }}
                    composerPlaceholder="Message Happy…"
                    onComposerSend={noop}
                    onComposerValueChange={noop}
                    running={false}
                />
            }
            history={null}
            label="Chat with Happy"
            onOpenChange={noop}
            open={false}
        />
    );
}

/** The sidebar of a Happy Agent project on this computer: no task, no stored layout. */
const PROJECT_SECTIONS: SidebarSection[] = [
    {
        id: "projects",
        label: "Projects",
        items: [
            { id: "prj-happy", initials: "HA", kind: "project", label: "happy" },
            { id: "ses-token", depth: 1, kind: "workspace", label: PROJECT_PAGE },
            { id: "ses-docs", depth: 1, kind: "workspace", label: "Update the README" },
        ],
    },
];

/** The window's stack, written out under it: the cursor's entry marked, a closed peek's place noted. */
function StackBand(props: { readonly world: World }) {
    const { world } = props;
    const snapshot = happyAgentPlaceSnapshotOf(stackOf(world));
    const where =
        snapshot.focus === "peek" && snapshot.peek
            ? `peek ${String(snapshot.peek.index + 1)} of ${String(snapshot.peek.count)}`
            : snapshot.focus;
    return (
        <div
            data-happy-desktop-ui="peek-flow-stack"
            style={{
                alignItems: "center",
                background: "var(--surface-raised, var(--surface))",
                borderTop: "1px solid var(--divider)",
                display: "flex",
                flexWrap: "wrap",
                font: "12px/18px var(--font-mono, ui-monospace, monospace)",
                gap: "6px",
                height: `${String(STACK_BAND)}px`,
                padding: "0 16px",
            }}
        >
            <b style={{ marginRight: "6px" }}>Stack</b>
            {world.entries.map((entry, index) => {
                const inner = entry.inner;
                const label =
                    inner === undefined
                        ? entry.page
                        : inner.kind === "side"
                          ? "side"
                          : `peek ${LABELS[showsOf(inner.target)]}`;
                const range =
                    inner?.kind === "peek"
                        ? happyAgentPlacePeekRange(stackOf(world), index)
                        : undefined;
                const left =
                    inner?.kind === "peek" && range?.from === index
                        ? world.left.get(inner.peekId)
                        : undefined;
                return (
                    <span
                        key={index}
                        style={{
                            border: "1px solid var(--divider)",
                            borderRadius: "6px",
                            fontWeight: index === world.index ? 700 : 400,
                            opacity: index > world.index ? 0.55 : 1,
                            outline: index === world.index ? "2px solid var(--accent)" : "none",
                            padding: "2px 8px",
                        }}
                    >
                        {label}
                        {left === undefined ? "" : ` · left at ${String(left + 1)}`}
                    </span>
                );
            })}
            <span style={{ marginLeft: "auto" }}>
                focus: {where} · base {String(happyAgentPlaceBase(stackOf(world)))}
            </span>
        </div>
    );
}

/**
 * The window one flow leaves: its panes, the peek over main when one is open,
 * and its stack under it. `onAct` makes it live: links in the transcript
 * peek, and Back, Forward and the peek's buttons walk the same rules.
 */
function PeekWindow(props: {
    readonly world: World;
    readonly scope: string;
    readonly onAct?: (step: Act) => void;
    /** The right-click menu, drawn where the pointer asked for it. */
    readonly menuAt?: { readonly x: number; readonly y: number };
}) {
    const { world } = props;
    const run = props.onAct ?? noop;
    const snapshot = happyAgentPlaceSnapshotOf(stackOf(world));
    const peek = snapshot.peek;
    const links: PeekLinks = {
        offer: () => ({ split: true }),
        open: (link: PeekLink, how) => {
            const shows: PeekShows =
                link.kind === "reference"
                    ? link.reference.kind === "agent"
                        ? "chat"
                        : "document"
                    : "file";
            run({ kind: "peek", shows });
            if (how !== "peek") run({ kind: how });
        },
    };
    const project = world.kind === "project";
    const own = (tab: TabItem, chrome: PaneHeaderChrome) =>
        tab.id === CHAT.id ? (
            <TaskChat scope={props.scope} />
        ) : tab.id === SIGN.id ? (
            <PeekShown chrome={chrome} scope={props.scope} shows="file" />
        ) : undefined;
    const sheet =
        peek === undefined ? undefined : (
            <PeekSheet
                label={LABELS[showsOf(peek.target)]}
                onClose={() => run({ kind: "close" })}
                onMain={() => run({ kind: "main" })}
                onSplit={() => run({ kind: "split" })}
            >
                <PeekShown scope={`${props.scope}-peek`} shows={showsOf(peek.target)} />
            </PeekSheet>
        );
    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100%", width: "100%" }}>
            <div
                style={{
                    display: "flex",
                    flex: `0 0 ${String(WINDOW.height)}px`,
                    minHeight: 0,
                    overflow: "hidden",
                    position: "relative",
                }}
            >
                <Window
                    {...(project ? { activeItemId: "ses-token", sections: PROJECT_SECTIONS } : {})}
                    history={{
                        canGoBack: world.index > 0,
                        canGoForward: world.index < world.entries.length - 1,
                        onBack: () => run({ kind: "back" }),
                        onForward: () => run({ kind: "forward" }),
                    }}
                >
                    <PeekLinksContext value={links}>
                        <TaskLayout
                            focus={snapshot.focus}
                            {...(world.panes.floating
                                ? { floating: <Floating scope={props.scope} /> }
                                : {})}
                            main={
                                <Pane
                                    active={world.panes.mainActive}
                                    own={own}
                                    key={world.panes.mainActive}
                                    pane="main"
                                    scope={props.scope}
                                    split={world.panes.side.length > 0}
                                    tabs={world.panes.main}
                                />
                            }
                            onAdd={project ? undefined : noop}
                            onSideCollapsedChange={noop}
                            peek={sheet}
                            {...(world.panes.side.length > 0
                                ? {
                                      side: (
                                          <Pane
                                              own={own}
                                              pane="side"
                                              scope={props.scope}
                                              split
                                              tabs={world.panes.side}
                                          />
                                      ),
                                  }
                                : {})}
                        />
                    </PeekLinksContext>
                </Window>
                {props.menuAt ? (
                    // The menu a right-click opens, as its static card where the
                    // pointer asked for it: the rows usePeekLink offers, then the
                    // Copy link LinkContextMenu adds to every link's menu.
                    <Menu
                        items={[
                            ...peekMenuItems(true),
                            { kind: "separator" },
                            { kind: "item", id: "copy-link", label: "Copy link", icon: "copy" },
                        ]}
                        style={{
                            left: `${String(props.menuAt.x)}px`,
                            position: "absolute",
                            top: `${String(props.menuAt.y)}px`,
                            zIndex: 10,
                        }}
                        width={240}
                    />
                ) : null}
            </div>
            <StackBand world={world} />
        </div>
    );
}

/** The window live: every press goes through the rules, and the stack under it follows. */
function LiveWindow(props: { readonly kind: Kind; readonly scope: string }) {
    const [world, setWorld] = useState(() => worldCreate(props.kind));
    return (
        <PeekWindow
            onAct={(step) => setWorld((current) => act(current, step))}
            scope={props.scope}
            world={world}
        />
    );
}

interface Screen {
    readonly id: string;
    readonly label: string;
    readonly detail: string;
    readonly content: (scope: string) => ReactNode;
}

/** A window as a flow leaves it. A still is a picture: inert, so its open peek or menu never takes the page's Escape or a click meant for the live windows. */
function Still(props: {
    readonly kind: Kind;
    readonly acts: readonly Act[];
    readonly scope: string;
    readonly menuAt?: { readonly x: number; readonly y: number };
}) {
    return (
        <div inert style={{ display: "flex", height: "100%", width: "100%" }}>
            <PeekWindow
                scope={props.scope}
                world={flow(props.kind, props.acts)}
                {...(props.menuAt === undefined ? {} : { menuAt: props.menuAt })}
            />
        </div>
    );
}

function still(kind: Kind, acts: readonly Act[], menuAt?: { x: number; y: number }) {
    return function StillScreen(scope: string) {
        return (
            <Still
                acts={acts}
                kind={kind}
                scope={scope}
                {...(menuAt === undefined ? {} : { menuAt })}
            />
        );
    };
}

const PEEK_PLAN: Act = { kind: "peek", shows: "document" };
const PEEK_SIGN: Act = { kind: "peek", shows: "file" };
const BACK: Act = { kind: "back" };
const FORWARD: Act = { kind: "forward" };
const CLOSE: Act = { kind: "close" };

const SCREENS: readonly Screen[] = [
    {
        id: "t00-live",
        label: "Live · a Cloud task",
        detail: "Try it: the plan's card and the sign.ps1 link peek; ⌘-click splits; right-click offers the menu. Escape, the dim, × and the window's Back close it; Forward reopens it where it was left. The stack under the window follows every press.",
        content: (scope) => <LiveWindow kind="task" scope={scope} />,
    },
    {
        id: "t01-before",
        label: "T1 · A Cloud task, before",
        detail: "The task's chat alone in main. Its stack is the task's page and nothing on it.",
        content: still("task", []),
    },
    {
        id: "t02-open",
        label: "T2 · The plan peeked",
        detail: "A click on the plan's card in the transcript. The chat dims behind the sheet and does not move; the stack gains the peek's first place.",
        content: still("task", [PEEK_PLAN]),
    },
    {
        id: "t03-link-inside",
        label: "T3 · A link inside the peek",
        detail: "A file link inside the plan opens in the same peek, as its next place: Back walks back to the plan.",
        content: still("task", [PEEK_PLAN, PEEK_SIGN]),
    },
    {
        id: "t04-back",
        label: "T4 · Back",
        detail: "The window's Back walks the peek's places: the plan again, sign.ps1 ahead for Forward.",
        content: still("task", [PEEK_PLAN, PEEK_SIGN, BACK]),
    },
    {
        id: "t05-back-back",
        label: "T5 · Back again: closed",
        detail: "Back from the peek's first place closes it. The chat is exactly as it was before the peek; both places stay ahead.",
        content: still("task", [PEEK_PLAN, PEEK_SIGN, BACK, BACK]),
    },
    {
        id: "t06-forward",
        label: "T6 · Forward reopens it",
        detail: "Forward reopens the peek on the plan, where Back left it.",
        content: still("task", [PEEK_PLAN, PEEK_SIGN, BACK, BACK, FORWARD]),
    },
    {
        id: "t07-closed",
        label: "T7 · Closed by ×, Escape or the dim",
        detail: "From sign.ps1, any of the three closes it at once, not one place at a time. The stack keeps where it was left.",
        content: still("task", [PEEK_PLAN, PEEK_SIGN, CLOSE]),
    },
    {
        id: "t08-forward-left",
        label: "T8 · Forward after a close",
        detail: "Forward reopens it at the place it was closed at: sign.ps1, not the plan.",
        content: still("task", [PEEK_PLAN, PEEK_SIGN, CLOSE, FORWARD]),
    },
    {
        id: "t09-menu",
        label: "T9 · Right-click",
        detail: "A right-click on anything the transcript opens: Peek, Open in split (⌘-click), Open as main (⌘O), and Copy link.",
        content: still("task", [], { x: 620, y: 572 }),
    },
    {
        id: "t10-split",
        label: "T10 · Open in split",
        detail: "The peek's split button keeps the plan as a tab in the task's side pane; focus goes there. The peek's places leave the stack, so Back does not undo it.",
        content: still("task", [PEEK_PLAN, { kind: "split" }]),
    },
    {
        id: "t11-main",
        label: "T11 · Make it main",
        detail: "Make it main (⌘O) keeps the plan as main. Main held only the task's chat, so the chat floats over it.",
        content: still("task", [PEEK_PLAN, { kind: "main" }]),
    },
    {
        id: "t12-chat",
        label: "T12 · A subtask's chat peeked",
        detail: "A delegated subtask's card peeks at its chat: the live transcript, no composer.",
        content: still("task", [{ kind: "peek", shows: "chat" }]),
    },
    {
        id: "t13-chat-main",
        label: "T13 · A chat made main",
        detail: "A chat kept as main is the reader going to it: a page of its own on the stack, the task's page behind it.",
        content: still("task", [{ kind: "peek", shows: "chat" }, { kind: "main" }]),
    },
    {
        id: "p00-live",
        label: "Live · a Happy Agent project, no stored layout",
        detail: "Try it on a chat with no stored layout: the same peek, the same stack.",
        content: (scope) => <LiveWindow kind="project" scope={scope} />,
    },
    {
        id: "p01-before",
        label: "P1 · A project chat, before",
        detail: "A Happy Agent project's chat on this computer: no task, no stored layout, the panel folded.",
        content: still("project", []),
    },
    {
        id: "p02-open",
        label: "P2 · The plan peeked",
        detail: "The same peek over the project's chat.",
        content: still("project", [PEEK_PLAN]),
    },
    {
        id: "p03-split",
        label: "P3 · Open in split",
        detail: "Split opens the plan in the panel beside the chat, as a tab of this device's panel.",
        content: still("project", [PEEK_PLAN, { kind: "split" }]),
    },
    {
        id: "p04-main",
        label: "P4 · Make it main",
        detail: "With no stored layout, the plan becomes a main tab beside the chat.",
        content: still("project", [PEEK_PLAN, { kind: "main" }]),
    },
    {
        id: "p05-closed",
        label: "P5 · Closed",
        detail: "Escape from the peek: the project's chat exactly as it was, the peek ahead for Forward.",
        content: still("project", [PEEK_PLAN, CLOSE]),
    },
];

/**
 * The peek in the window it is used in: opened from the transcript, walked
 * by Back and Forward, closed every way, and kept as main or in the side
 * pane, on a Cloud task and on a Happy Agent project with no stored layout.
 * Each window's stack is written out under it, run through the same rules
 * the app's history runs.
 */
export function PeekFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="What a transcript shows opens in a peek over main: a document, a file, or an agent's chat. The window's Back and Forward walk it; nothing under it moves."
            title="Peek"
            width={WINDOW.width + 96}
        >
            {SCREENS.map((screen, index) => (
                <FullScreenSpecimen
                    detail={screen.detail}
                    key={screen.id}
                    label={screen.label}
                    number={String(index + 1).padStart(2, "0")}
                    screen={`${screen.id}-1440x900`}
                    window={{ width: WINDOW.width, height: WINDOW.height + STACK_BAND }}
                >
                    {screen.content(screen.id)}
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
