import { useState, type ReactNode } from "react";
import { agentAuthor, happyAgentOwnerAuthor, type ConversationEntry } from "happy-desktop-state";
import { AppShell } from "../../src/AppShell";
import { BrowserPanel } from "../../src/BrowserPanel";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { FloatingChat } from "../../src/FloatingChat";
import { HappyAgentArtifactHtmlFrame } from "../../src/pages/artifacts/HappyAgentArtifactHtmlFrame";
import { HappyAgentDocumentSurfacePage } from "../../src/pages/surfaces/HappyAgentDocumentSurfacePage";
import { PaneControls, type PaneControl } from "../../src/PaneControls";
import { Sidebar } from "../../src/Sidebar";
import { TabbedPane } from "../../src/TabbedPane";
import { TabCarried, type TabItem } from "../../src/Tabs";
import {
    TaskLayout,
    type TaskLayoutDropTarget,
    type TaskLayoutSplitSize,
} from "../../src/TaskLayout";
import type { TransferZoneState } from "../../src/tabTransfer";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { useDocumentAlone } from "./documentFixtures";
import {
    CHAT_ENTRIES,
    COMPOSER,
    DOCUMENT_USER,
    FUNNEL_HTML,
    PLAN_INLINE,
    PLAN_MARKDOWN,
    PRICING_ENTRIES,
    PricingPageStandIn,
    SIDEBAR_SECTIONS,
    TASK_ID,
} from "./taskLayoutFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-066";

const WINDOW = { width: 1440, height: 900 } as const;
const noop = () => undefined;

/* The things this task's tabs point at. */
const CHAT: TabItem = { id: "chat", label: "Plan the 2.0 launch", icon: "chat" };
const PRICING_CHAT: TabItem = { id: "chat-pricing", label: "Pricing FAQ", icon: "chat" };
const PLAN: TabItem = { id: "plan", label: "Launch plan", icon: "doc" };
const PRICING: TabItem = { id: "pricing", label: "happy.engineering/pricing", icon: "globe" };
const FUNNEL: TabItem = { id: "funnel", label: "Signup funnel", icon: "code" };

type PaneName = "main" | "side";

/**
 * A pane's own controls. They act on the tab the pane shows: close it, send
 * it to the other pane, or open its menu.
 */
function controlsOf(pane: PaneName, split: boolean): readonly PaneControl[] {
    return [
        { id: "close", icon: "close", label: "Close" },
        ...(split
            ? [
                  pane === "main"
                      ? { id: "move", icon: "panel-expand" as const, label: "Move to the side" }
                      : { id: "move", icon: "panel-collapse" as const, label: "Move to main" },
              ]
            : [{ id: "move", icon: "panel-expand" as const, label: "Open to the side" }]),
        { id: "more", icon: "more", label: "More" },
    ];
}

/** The task's chat, or its subtask's, as a pane's content. */
function Chat(props: {
    readonly id: string;
    readonly entries?: readonly ConversationEntry[];
    readonly placeholder?: string;
}) {
    return (
        <ConversationView
            agentAuthor={agentAuthor}
            conversationId={props.id}
            dock={
                <ConversationDock
                    composer={{ ...COMPOSER, scopeId: props.id }}
                    composerPlaceholder={props.placeholder ?? "Message Happy…"}
                    onComposerSend={noop}
                    onComposerValueChange={noop}
                    running={false}
                />
            }
            entries={props.entries ?? CHAT_ENTRIES}
            inlinePages={{
                artifacts: PLAN_INLINE,
                artifactsRequest: noop,
                artifactsContentRequest: noop,
                artifactOpen: noop,
                pageOpen: noop,
            }}
            onToolMediaOpen={noop}
            running={false}
            style={{ flex: "1 1 auto", minWidth: 0 }}
            viewerId={happyAgentOwnerAuthor.id}
        />
    );
}

/** The plan document, open for writing: a rich document's own page, with no header. */
function Plan() {
    const window = useDocumentAlone(PLAN_MARKDOWN, DOCUMENT_USER);
    return (
        <HappyAgentDocumentSurfacePage
            content={{
                kind: "live",
                ydoc: window.ydoc,
                user: window.user,
                presence: window.presence,
                onPresence: window.onPresence,
                sync: "saved",
            }}
            focusOnType={false}
        />
    );
}

function contentOf(tab: TabItem, scope: string): ReactNode {
    switch (tab.id) {
        case CHAT.id:
            return <Chat id={`${scope}-chat`} />;
        case PRICING_CHAT.id:
            return (
                <Chat
                    entries={PRICING_ENTRIES}
                    id={`${scope}-pricing-chat`}
                    placeholder="Message Pricing FAQ…"
                />
            );
        case PLAN.id:
            return <Plan />;
        case PRICING.id:
            return (
                <BrowserPanel
                    active
                    initialUrl="https://happy.engineering/pricing"
                    renderContent={PricingPageStandIn}
                />
            );
        default:
            return (
                <HappyAgentArtifactHtmlFrame
                    assets={new Map()}
                    entryPath="index.html"
                    omitted={[]}
                    reason={{ type: "no-guest" }}
                    text={FUNNEL_HTML}
                    title="Signup funnel"
                />
            );
    }
}

/**
 * One pane, with the chrome its tabs call for and nothing kept about it:
 * a lone chat has none, a lone document or page has its controls standing in
 * the band the strip would take, and two or more tabs have the strip.
 */
function Pane(props: {
    readonly scope: string;
    readonly pane: PaneName;
    readonly split: boolean;
    readonly tabs: readonly TabItem[];
    readonly active?: string;
    readonly dropState?: TransferZoneState;
    readonly dropIndex?: number;
}) {
    const [selected, setSelected] = useState(props.active);
    const active = props.tabs.find((tab) => tab.id === selected) ?? props.tabs[0]!;
    const loneChat = props.tabs.length === 1 && active.icon === "chat";
    return (
        <TabbedPane
            activeId={active.id}
            barHeld={!loneChat}
            barHidden={props.tabs.length <= 1}
            barOverlay
            closeLabel="Close tab"
            closePresentation="overlay"
            dropIndex={props.dropIndex}
            dropState={props.dropState}
            onClose={noop}
            onReorder={noop}
            onSelect={setSelected}
            overflowFade
            size="medium"
            tabSizing="content"
            tabs={[...props.tabs]}
            trailing={
                loneChat ? undefined : (
                    <PaneControls
                        controls={controlsOf(props.pane, props.split)}
                        label={`${active.label} pane`}
                        onControl={noop}
                    />
                )
            }
        >
            {contentOf(active, `${props.scope}-${props.pane}`)}
        </TabbedPane>
    );
}

/** The window as the app assembles it: shell, sidebar, and the task as the main lane. */
function Window(props: { readonly children: ReactNode }) {
    return (
        <div style={{ display: "flex", transform: "translateZ(0)", width: "100%", height: "100%" }}>
            <AppShell
                navigationChrome="integrated"
                navigationHistory={{
                    canGoBack: true,
                    canGoForward: false,
                    onBack: noop,
                    onForward: noop,
                }}
                sidebar={
                    <Sidebar
                        activeItemId={TASK_ID}
                        brand={false}
                        composeLabel="New task"
                        onCompose={noop}
                        onItemReorder={noop}
                        onItemSelect={noop}
                        searchRow={{ label: "Search", onOpen: noop }}
                        sections={SIDEBAR_SECTIONS}
                    />
                }
                sidebarCollapsedLayout="overlay"
                sidebarCollapsible
                sidebarDefaultWidth={288}
                windowControls
            >
                {props.children}
            </AppShell>
        </div>
    );
}

/** A split whose divider can be dragged, keeping the size it was let go at. */
function Split(props: {
    readonly scope: string;
    readonly main: readonly TabItem[];
    readonly side: readonly TabItem[];
    readonly mainActive?: string;
    readonly sideActive?: string;
    readonly size?: TaskLayoutSplitSize;
    readonly dividerPreview?: TaskLayoutSplitSize;
}) {
    const [size, setSize] = useState<TaskLayoutSplitSize>(
        props.size ?? { kind: "snap", ratio: "3:1" },
    );
    return (
        <TaskLayout
            dividerPreview={props.dividerPreview}
            main={
                <Pane
                    active={props.mainActive}
                    pane="main"
                    scope={props.scope}
                    split
                    tabs={props.main}
                />
            }
            onSizeChange={setSize}
            side={
                <Pane
                    active={props.sideActive}
                    pane="side"
                    scope={props.scope}
                    split
                    tabs={props.side}
                />
            }
            size={size}
        />
    );
}

/** The chat floated over the plan: its composer, and its last messages when opened. */
function Overlay(props: { readonly scope: string; readonly expanded: boolean }) {
    const [expanded, setExpanded] = useState(props.expanded);
    const chatId = `${props.scope}-floating-chat`;
    return (
        <TaskLayout
            floating={
                <FloatingChat
                    composer={
                        <ConversationDock
                            composer={{ ...COMPOSER, scopeId: chatId }}
                            composerControls={
                                <PaneControls
                                    controls={[
                                        expanded
                                            ? {
                                                  id: "fold",
                                                  icon: "chevron-down",
                                                  label: "Hide messages",
                                              }
                                            : {
                                                  id: "fold",
                                                  icon: "chevron-up",
                                                  label: "Show messages",
                                              },
                                        {
                                            id: "move",
                                            icon: "panel-expand",
                                            label: "Open chat to the side",
                                        },
                                    ]}
                                    label="Plan the 2.0 launch chat"
                                    onControl={(id) => {
                                        if (id === "fold") setExpanded(!expanded);
                                    }}
                                    tooltipPlacement="top"
                                />
                            }
                            composerPlaceholder="Message Happy…"
                            onComposerSend={noop}
                            onComposerValueChange={noop}
                            placement="floating"
                            running={false}
                        />
                    }
                    expanded={expanded}
                    label="Chat with Happy"
                    transcript={
                        <ConversationView
                            agentAuthor={agentAuthor}
                            conversationId={chatId}
                            entries={CHAT_ENTRIES}
                            inlinePages={{
                                artifacts: PLAN_INLINE,
                                artifactsRequest: noop,
                                artifactsContentRequest: noop,
                                artifactOpen: noop,
                                pageOpen: noop,
                            }}
                            onToolMediaOpen={noop}
                            running={false}
                            style={{ flex: "1 1 auto", minWidth: 0 }}
                            viewerId={happyAgentOwnerAuthor.id}
                        />
                    }
                />
            }
            main={<Pane pane="main" scope={props.scope} split={false} tabs={[PLAN]} />}
        />
    );
}

const DROP_SIDE: TaskLayoutDropTarget = { id: "task-side", label: "Open to the side" };
const DROP_FLOAT: TaskLayoutDropTarget = { id: "task-floating", label: "Float the chat here" };

/**
 * A chat carried out of the sidebar over a task showing its plan. All three
 * places it can land are marked; `over` is the one under the pointer.
 */
function Dragging(props: {
    readonly scope: string;
    readonly over: "strip" | "side" | "floating";
    readonly x: number;
    readonly y: number;
}) {
    const state = (target: typeof props.over): TransferZoneState =>
        props.over === target ? "over" : "armed";
    return (
        <>
            <TaskLayout
                dropTargets={{
                    side: { ...DROP_SIDE, state: state("side") },
                    floating: { ...DROP_FLOAT, state: state("floating") },
                }}
                main={
                    <Pane
                        dropIndex={1}
                        dropState={state("strip")}
                        pane="main"
                        scope={props.scope}
                        split={false}
                        tabs={[PLAN]}
                    />
                }
            />
            <TabCarried over size="medium" tab={PRICING_CHAT} x={props.x} y={props.y} />
        </>
    );
}

interface Screen {
    readonly id: string;
    readonly label: string;
    readonly detail: string;
    readonly content: (scope: string) => ReactNode;
}

const SCREENS: readonly Screen[] = [
    {
        id: "a-chat",
        label: "A · Regular chat",
        detail: "layout: null. The transcript and the composer, with no header and no strip.",
        content: (scope) => <Pane pane="main" scope={scope} split={false} tabs={[CHAT]} />,
    },
    {
        id: "b-split-chat-document",
        label: "B · Split 3:1, chat and a document",
        detail: 'layout: { kind: "split", size: { kind: "snap", ratio: "3:1" } }. Main is a bare chat. The side pane has one document, so it shows only its controls at the top edge.',
        content: (scope) => <Split main={[CHAT]} scope={scope} side={[PLAN]} />,
    },
    {
        id: "c1-overlay-composer",
        label: "C1 · Overlay, composer only",
        detail: 'layout: { kind: "overlay", main, agentId }. The document is main; the chat named by agentId is its composer, floating over the bottom.',
        content: (scope) => <Overlay expanded={false} scope={scope} />,
    },
    {
        id: "c2-overlay-expanded",
        label: "C2 · Overlay, chat opened",
        detail: 'layout: { kind: "overlay", main, agentId }, the floating chat opened to its last messages. The composer has not moved.',
        content: (scope) => <Overlay expanded scope={scope} />,
    },
    {
        id: "d-split-document-chat",
        label: "D · Split 3:1, a document and the chat",
        detail: 'layout: { kind: "split", size: { kind: "snap", ratio: "3:1" } }. The document is main, with its controls; the chat is the side pane, bare.',
        content: (scope) => <Split main={[PLAN]} scope={scope} side={[CHAT]} />,
    },
    {
        id: "e-side-tabs",
        label: "E · Side pane with several tabs",
        detail: 'layout: { kind: "split", size: { kind: "snap", ratio: "1:1" } }. The side pane holds a document, a browser page, and an HTML artifact, so it has a strip. Main is still a bare chat.',
        content: (scope) => (
            <Split
                main={[CHAT]}
                scope={scope}
                side={[PLAN, PRICING, FUNNEL]}
                sideActive={PRICING.id}
                size={{ kind: "snap", ratio: "1:1" }}
            />
        ),
    },
    {
        id: "f-both-tabs",
        label: "F · Both panes with several tabs",
        detail: 'layout: { kind: "split", size: { kind: "snap", ratio: "2:1" } }. Main holds two chats and an HTML artifact; the side pane a document and a browser page.',
        content: (scope) => (
            <Split
                main={[CHAT, PRICING_CHAT, FUNNEL]}
                scope={scope}
                side={[PLAN, PRICING]}
                size={{ kind: "snap", ratio: "2:1" }}
            />
        ),
    },
    {
        id: "g1-drag-strip",
        label: "G1 · Drag over the strip",
        detail: 'layout: { kind: "single" }, a chat carried out of the sidebar. Over the strip: it would be inserted after "Launch plan". The side and floating targets stay marked.',
        content: (scope) => <Dragging over="strip" scope={scope} x={520} y={44} />,
    },
    {
        id: "g2-drag-side",
        label: "G2 · Drag over the right edge",
        detail: 'layout: { kind: "single" }, the same drag over main\'s right edge: dropping here makes the split, with the chat as the side pane.',
        content: (scope) => <Dragging over="side" scope={scope} x={1300} y={420} />,
    },
    {
        id: "g3-drag-floating",
        label: "G3 · Drag over the bottom",
        detail: 'layout: { kind: "single" }, the same drag over main\'s bottom: dropping a chat here makes the overlay. Only a chat arms this target.',
        content: (scope) => <Dragging over="floating" scope={scope} x={720} y={812} />,
    },
    {
        id: "h1-divider-snapped",
        label: "H1 · Divider held on a snap point",
        detail: "The divider held within 12px of 2:1. The five snap points are marked along the top edge and the divider says what it would settle on.",
        content: (scope) => (
            <Split
                dividerPreview={{ kind: "snap", ratio: "2:1" }}
                main={[CHAT]}
                scope={scope}
                side={[PLAN]}
            />
        ),
    },
    {
        id: "h2-divider-free",
        label: "H2 · Divider held between snap points",
        detail: 'The divider held between 2:1 and 3:1. Let go here, the side pane keeps its pixel width: { kind: "fixed", pane: "side", px: 336 }.',
        content: (scope) => (
            <Split
                dividerPreview={{ kind: "fixed", pane: "side", px: 336 }}
                main={[CHAT]}
                scope={scope}
                side={[PLAN]}
            />
        ),
    },
    {
        id: "i1-one-tab",
        label: "I1 · Before a second tab",
        detail: "Each pane has one tab. The chat runs to the top edge; the document starts below a held band, where its controls stand.",
        content: (scope) => <Split main={[CHAT]} scope={scope} side={[PLAN]} size={I_SIZE} />,
    },
    {
        id: "i2-two-tabs",
        label: "I2 · After a second tab arrives in each pane",
        detail: "A second tab arrived in both panes. Each strip is laid over the top of its pane: no line of the transcript or the document has moved, and the controls are where they were.",
        content: (scope) => (
            <Split main={[CHAT, FUNNEL]} scope={scope} side={[PLAN, PRICING]} size={I_SIZE} />
        ),
    },
];

const I_SIZE: TaskLayoutSplitSize = { kind: "snap", ratio: "1:1" };

/**
 * A task's layout in the window it is used in: the regular chat, the chat
 * beside a document, a document with the chat floated over it, panes holding
 * several tabs, a drag over each place it can land, the divider being dragged,
 * and a second tab arriving without moving anything.
 */
export function TaskLayoutFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A task keeps its chat and gains a layout: tabs that point at chats, artifacts, and browser pages, in a main pane, a side pane, or with the chat floated over a document. No pane has a header; its chrome follows from its tabs."
            title="Task layout"
            width={WINDOW.width + 96}
        >
            {SCREENS.map((screen, index) => (
                <FullScreenSpecimen
                    detail={screen.detail}
                    key={screen.id}
                    label={screen.label}
                    number={String(index + 1).padStart(2, "0")}
                    screen={`${screen.id}-1440x900`}
                    window={WINDOW}
                >
                    <Window>{screen.content(screen.id)}</Window>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
