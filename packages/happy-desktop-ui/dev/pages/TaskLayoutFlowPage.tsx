import { useState, type ReactNode } from "react";
import { agentAuthor, happyAgentOwnerAuthor, type ConversationEntry } from "happy-desktop-state";
import { AppShell, type AppShellProps } from "../../src/AppShell";
import { BrowserPanel } from "../../src/BrowserPanel";
import { ComposerModelControl } from "../../src/ComposerModelControl";
import { ContextMeter } from "../../src/ContextMeter";
import { ComposerFooterBar, ConversationDock } from "../../src/ConversationDock";
import { ConversationChatCard } from "../../src/ConversationChatCard";
import { ConversationView } from "../../src/ConversationView";
import { HappyAgentSessionControls } from "../../src/HappyAgentSessionControls";
import { happyAgentComposerModelControlProps } from "../../src/happyAgentComposerModelControl";
import { renderMessageMarkdown } from "../../src/MessageMarkdown";
import { HappyAgentArtifactHtmlFrame } from "../../src/pages/artifacts/HappyAgentArtifactHtmlFrame";
import { HappyAgentDocumentSurfacePage } from "../../src/pages/surfaces/HappyAgentDocumentSurfacePage";
import { Avatar } from "../../src/Avatar";
import { Button } from "../../src/Button";
import { FileBrowser, type FileBrowserLayout, type FileBrowserScope } from "../../src/FileBrowser";
import { FileEditor } from "../../src/FileEditor";
import { fileTreeFlatten } from "../../src/fileTreeBuild";
import { filePathMatches } from "../../src/fileTreeSearch";
import type { MenuItem } from "../../src/Menu";
import type { PaneHeaderChrome } from "../../src/PaneControls";
import { PaneHeader } from "../../src/PaneControls";
import { Sidebar, type SidebarSection } from "../../src/Sidebar";
import { TabbedPane } from "../../src/TabbedPane";
import { TabCarried, type TabItem } from "../../src/Tabs";
import { ViewerStack } from "../../src/ViewerStack";
import {
    TaskLayout,
    type TaskLayoutDropTarget,
    type TaskLayoutSplitSize,
} from "../../src/TaskLayout";
import type { TabTransferTarget, TransferZoneState } from "../../src/tabTransfer";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { useDocumentAlone } from "./documentFixtures";
import { happyAgentMenus } from "./happyAgentChatFixtures";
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
/** What the lone file tab shows. */
const RELEASE_YAML = `name: Release desktop
on:
  workflow_dispatch:
jobs:
  build:
    runs-on: macos-15
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm release
`;
/** The chat's last answer, which the folded card says. */
const CHAT_REPLY = renderMessageMarkdown(
    "Added under Risks: the Windows installer still needs code signing, which takes about five business days. There is a checkpoint for it on January 14, so a slip shows up before the preview does.",
);

/* The things this task's tabs point at. */
export const CHAT: TabItem = { id: "chat", label: "Plan the 2.0 launch", icon: "chat" };
export const PRICING_CHAT: TabItem = { id: "chat-pricing", label: "Pricing FAQ", icon: "chat" };
export const PLAN: TabItem = { id: "plan", label: "Launch plan", icon: "doc" };
const PRICING: TabItem = { id: "pricing", label: "happy.engineering/pricing", icon: "globe" };
const FUNNEL: TabItem = { id: "funnel", label: "Signup funnel", icon: "code" };
const FILES: TabItem = { id: "files", label: "Files", icon: "files" };
const RELEASE: TabItem = { id: "release", label: "release.yml", icon: "doc" };
/** What main's + opens in the side pane: this viewer's own new tab, offering what can be added. */
const NEW_TAB: TabItem = { id: "new", label: "New tab", icon: "globe" };
/** The same new tab after the Happy Agent refused the document it asked for. */
const NEW_TAB_REFUSED: TabItem = { id: "new-refused", label: "New tab", icon: "globe" };

export type PaneName = "main" | "side";

/** The pane's rows of a tab's `⋯`: sending it to the other pane. */
function menuOf(pane: PaneName, split: boolean): readonly MenuItem[] {
    return [
        pane === "main"
            ? {
                  kind: "item",
                  id: "move",
                  icon: "panel-expand",
                  label: split ? "Move to the side" : "Open to the side",
              }
            : { kind: "item", id: "move", icon: "panel-collapse", label: "Move to main" },
    ];
}

/** The task's changed files, as the Files tab lists them. */
const CHANGED = [
    { path: "docs/launch-plan.md", gitStatus: "modified", addedLines: 42, deletedLines: 7 },
    { path: "src/pricing/plans.ts", gitStatus: "modified", addedLines: 18, deletedLines: 3 },
    { path: "src/pricing/faq.md", gitStatus: "added", addedLines: 64 },
    { path: "src/onboarding/steps.tsx", gitStatus: "modified", addedLines: 9, deletedLines: 12 },
    { path: "release/windows/sign.ps1", gitStatus: "added", addedLines: 31 },
] as const;

/** The Files tab: the listing's own controls are the pane's header. */
function Files(props: { readonly chrome: PaneHeaderChrome }) {
    const [scope, setScope] = useState<FileBrowserScope>("changed");
    const [layout, setLayout] = useState<FileBrowserLayout>("flat");
    const [query, setQuery] = useState("");
    const matched = CHANGED.filter((entry) => filePathMatches(entry.path, query));
    return (
        <FileBrowser
            addedLines={matched.reduce((sum, entry) => sum + entry.addedLines, 0)}
            count={matched.length}
            deletedLines={matched.reduce(
                (sum, entry) => sum + ("deletedLines" in entry ? entry.deletedLines : 0),
                0,
            )}
            layout={layout}
            nodes={fileTreeFlatten(matched)}
            onLayoutChange={setLayout}
            onScopeChange={setScope}
            onSearchQueryChange={setQuery}
            pane={props.chrome}
            scope={scope}
            searchQuery={query}
        />
    );
}

/** The chats among the task's tabs, which run to the pane's top edge. */
const CHATS: ReadonlySet<string> = new Set([CHAT.id, PRICING_CHAT.id]);

/** How a pane's tabs can leave it: the other pane's strip and region. */
interface PaneMoves {
    readonly targets: readonly TabTransferTarget[];
    readonly stripZone: string;
    readonly onTransfer: (tabId: string, zone: string, index?: number) => void;
    readonly onMove: (tabId: string) => void;
    readonly onClose: (tabId: string) => void;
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

function contentOf(tab: TabItem, scope: string, chrome: PaneHeaderChrome): ReactNode {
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
        case NEW_TAB.id:
        case NEW_TAB_REFUSED.id:
            return (
                <BrowserPanel
                    active
                    initialUrl="about:blank"
                    pane={chrome}
                    start={{
                        tools: [
                            { id: "document", icon: "doc", label: "Document", onSelect: noop },
                            { id: "files", icon: "files", label: "Files", onSelect: noop },
                            {
                                id: "page",
                                icon: "globe",
                                label: "Web page",
                                address: true,
                                onSelect: noop,
                            },
                        ],
                        recent: [],
                        ...(tab.id === NEW_TAB_REFUSED.id
                            ? {
                                  refused: {
                                      title: "Could not make a document",
                                      message:
                                          "This Happy Agent could not save the document. Try again.",
                                      onDismiss: noop,
                                  },
                              }
                            : {}),
                    }}
                />
            );
        case PRICING.id:
            return (
                <BrowserPanel
                    active
                    initialUrl="https://happy.engineering/pricing"
                    pane={chrome}
                    renderContent={PricingPageStandIn}
                />
            );
        case RELEASE.id:
            return (
                <FileEditor
                    onDownload={noop}
                    onValueChange={noop}
                    onWrapChange={noop}
                    pane={chrome}
                    path="scripts/release.yml"
                    value={RELEASE_YAML}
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
 * One pane, with the chrome its tabs call for and nothing kept about it: the
 * task's own chat alone has none, any other lone tab its one header row in
 * the band the strip would take, and two or more tabs the strip, with the
 * front view's own controls floating one row below it.
 */
export function Pane(props: {
    readonly scope: string;
    /** What a page draws for a tab itself, with no header around it; undefined leaves the tab's usual content. */
    readonly own?: (tab: TabItem, chrome: PaneHeaderChrome) => ReactNode;
    readonly pane: PaneName;
    readonly split: boolean;
    readonly tabs: readonly TabItem[];
    readonly active?: string;
    readonly dropState?: TransferZoneState;
    readonly dropIndex?: number;
    readonly moves?: PaneMoves;
}) {
    const [selected, setSelected] = useState(props.active);
    const active = props.tabs.find((tab) => tab.id === selected) ?? props.tabs[0]!;
    const chat = CHATS.has(active.id);
    const lone = props.tabs.length <= 1;
    const chrome: PaneHeaderChrome = {
        layout: lone ? "lone" : "strip",
        // This viewer's own new tab is not the task's to move: it only closes.
        ...(active.id === NEW_TAB.id || active.id === NEW_TAB_REFUSED.id
            ? {}
            : { menu: menuOf(props.pane, props.split) }),
        onMenuSelect: (item) => {
            if (item === "move") props.moves?.onMove(active.id);
        },
        onClose: () => props.moves?.onClose(active.id),
    };
    const own = props.own?.(active, chrome);
    const content = own ?? contentOf(active, `${props.scope}-${props.pane}`, chrome);
    return (
        <TabbedPane
            activeId={active.id}
            barFloat={chat}
            barHeld={!(lone && chat)}
            barHidden={lone}
            barOverlay
            closeLabel="Close tab"
            closePresentation="overlay"
            barGrab
            dropIndex={props.dropIndex}
            dropState={props.dropState}
            onClose={props.moves?.onClose ?? noop}
            onReorder={noop}
            onSelect={setSelected}
            onTransfer={props.moves?.onTransfer}
            stripZone={props.moves?.stripZone}
            overflowFade
            size="medium"
            tabSizing="content"
            // A task's strip names its tabs, with no kind icon; its own chat never closes.
            tabs={props.tabs.map(({ icon: _icon, ...tab }) => ({
                ...tab,
                closable: tab.id !== CHAT.id,
            }))}
            transferTargets={props.moves?.targets}
        >
            {own !== undefined ||
            active.id === CHAT.id ||
            active.id === NEW_TAB.id ||
            active.id === NEW_TAB_REFUSED.id ||
            active.id === PRICING.id ||
            active.id === RELEASE.id ? (
                content
            ) : active.id === FILES.id ? (
                <Files chrome={chrome} />
            ) : (
                <PaneHeader
                    chrome={chrome}
                    label={active.label}
                    {...(chat ? {} : { mark: <Avatar initials="QA" size="xs" /> })}
                    title={active.label}
                    {...(active.id === PLAN.id || active.id === FUNNEL.id
                        ? {
                              tools: (
                                  <>
                                      {/* Nobody else is here, so who is takes no room. */}
                                      <ViewerStack now={0} viewers={[]} />
                                      <Button
                                          aria-label="Copy link"
                                          icon="link"
                                          iconOnly
                                          size="small"
                                          variant="ghost"
                                      />
                                  </>
                              ),
                          }
                        : {})}
                >
                    {content}
                </PaneHeader>
            )}
        </TabbedPane>
    );
}

/**
 * The window as the app assembles it: shell, sidebar, and the task as the main
 * lane. In a browser tab there are no window controls, and the folded
 * sidebar's band also offers a new task.
 */
export function Window(props: {
    readonly children: ReactNode;
    readonly sidebarCollapsed?: boolean;
    readonly browserTab?: boolean;
    /** The window's Back and Forward, where a page walks them. */
    readonly history?: AppShellProps["navigationHistory"];
    /** The sidebar's rows and the one in front, where it is not the task. */
    readonly sections?: SidebarSection[];
    readonly activeItemId?: string;
}) {
    return (
        <div style={{ display: "flex", transform: "translateZ(0)", width: "100%", height: "100%" }}>
            <AppShell
                navigationChrome="integrated"
                {...(props.browserTab
                    ? { sidebarCollapsedAction: { label: "New task", onClick: noop } }
                    : {})}
                sidebarOwnsCreate
                navigationHistory={
                    props.history ?? {
                        canGoBack: true,
                        canGoForward: false,
                        onBack: noop,
                        onForward: noop,
                    }
                }
                sidebar={
                    <Sidebar
                        activeItemId={props.activeItemId ?? TASK_ID}
                        brand={false}
                        composeLabel="New task"
                        onCompose={noop}
                        onItemReorder={noop}
                        onItemSelect={noop}
                        searchRow={{ label: "Search", onOpen: noop }}
                        sections={props.sections ?? SIDEBAR_SECTIONS}
                    />
                }
                sidebarCollapsed={props.sidebarCollapsed}
                sidebarCollapsedLayout="overlay"
                sidebarCollapsible
                sidebarDefaultWidth={288}
                windowControls={!props.browserTab}
            >
                {props.children}
            </AppShell>
        </div>
    );
}

/** Moves `tabId` from one list to `index` in another, or to its end. */
function tabsMove(
    from: readonly TabItem[],
    to: readonly TabItem[],
    tabId: string,
    index = to.length,
): readonly [readonly TabItem[], readonly TabItem[]] {
    const tab = from.find((candidate) => candidate.id === tabId);
    if (!tab) return [from, to];
    const next = [...to];
    next.splice(Math.min(index, next.length), 0, tab);
    return [from.filter((candidate) => candidate.id !== tabId), next];
}

/**
 * A live split: the divider can be dragged and keeps the size it was let go
 * at, the side pane folds away, and a tab can be carried to the other pane by
 * its strip, by the band of a pane with one tab, or by the pane's menu.
 */
function Split(props: {
    readonly scope: string;
    readonly main: readonly TabItem[];
    readonly side: readonly TabItem[];
    readonly mainActive?: string;
    readonly sideActive?: string;
    readonly size?: TaskLayoutSplitSize;
    readonly dividerPreview?: TaskLayoutSplitSize;
    readonly sideCollapsed?: boolean;
}) {
    const [size, setSize] = useState<TaskLayoutSplitSize | null>(props.size ?? null);
    const [collapsed, setCollapsed] = useState(props.sideCollapsed === true);
    const [panes, setPanes] = useState({ main: props.main, side: props.side });
    const zones = {
        mainStrip: `${props.scope}-main-strip`,
        sideStrip: `${props.scope}-side-strip`,
        main: `${props.scope}-main`,
        side: `${props.scope}-side`,
    };
    const move = (from: PaneName, tabId: string, index?: number) => {
        const to: PaneName = from === "main" ? "side" : "main";
        const [left, arrived] = tabsMove(panes[from], panes[to], tabId, index);
        setPanes(from === "main" ? { main: left, side: arrived } : { main: arrived, side: left });
    };
    const close = (from: PaneName, tabId: string) =>
        setPanes({ ...panes, [from]: panes[from].filter((tab) => tab.id !== tabId) });
    const movesOf = (pane: PaneName): PaneMoves => {
        const other = pane === "main" ? "side" : "main";
        return {
            onClose: (tabId) => close(pane, tabId),
            onMove: (tabId) => move(pane, tabId),
            onTransfer: (tabId, zone, index) => {
                if (zone === zones[`${other}Strip`] || zone === zones[other])
                    move(pane, tabId, index);
            },
            stripZone: zones[`${pane}Strip`],
            targets: [
                {
                    label: other === "main" ? "main" : "the side pane",
                    side: other === "main" ? "leading" : "trailing",
                    zone: zones[other],
                },
                {
                    label: other === "main" ? "main" : "the side pane",
                    pointerOnly: true,
                    side: other === "main" ? "leading" : "trailing",
                    zone: zones[`${other}Strip`],
                },
            ],
        };
    };
    // A pane emptied by a move leaves the split: the other pane is all of it.
    const only = panes.side.length === 0 ? panes.main : panes.main.length === 0 ? panes.side : null;
    if (only)
        return (
            <TaskLayout
                main={<Pane pane="main" scope={props.scope} split={false} tabs={only} />}
                onAdd={noop}
                onSideCollapsedChange={noop}
            />
        );
    return (
        <TaskLayout
            dividerPreview={props.dividerPreview}
            dropTargets={{
                main: { id: zones.main, label: "Move to main", icon: "panel-collapse" },
                side: { id: zones.side, label: "Move to the side" },
            }}
            main={
                <Pane
                    active={props.mainActive}
                    moves={movesOf("main")}
                    pane="main"
                    scope={props.scope}
                    split
                    tabs={panes.main}
                />
            }
            onAdd={noop}
            onSideCollapsedChange={setCollapsed}
            onSizeChange={setSize}
            side={
                <Pane
                    active={props.sideActive}
                    moves={movesOf("side")}
                    pane="side"
                    scope={props.scope}
                    split
                    tabs={panes.side}
                />
            }
            sideCollapsed={collapsed}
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
            onAdd={noop}
            onSideCollapsedChange={noop}
            floating={
                <ConversationChatCard
                    dock={
                        <ConversationDock
                            composer={{ ...COMPOSER, scopeId: chatId }}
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
                                    trailing={
                                        <ContextMeter totalTokens={200_000} usedTokens={16_000} />
                                    }
                                />
                            }
                            composerPlaceholder="Message Happy…"
                            onComposerAttachmentRemove={noop}
                            onComposerAttachmentsSelect={noop}
                            onComposerSend={noop}
                            onComposerValueChange={noop}
                            running={false}
                        />
                    }
                    history={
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
                    label="Chat with Happy"
                    onOpenChange={setExpanded}
                    open={expanded}
                    reply={CHAT_REPLY}
                />
            }
            main={<Pane pane="main" scope={props.scope} split={false} tabs={[PLAN]} />}
        />
    );
}

const DROP_SPLIT: TaskLayoutDropTarget = { id: "task-split", label: "Open to the side" };
const DROP_FLOAT: TaskLayoutDropTarget = { id: "task-floating", label: "Float the chat here" };

/**
 * A chat carried out of the sidebar over a task showing its plan. All three
 * places it can land are marked; `over` is the one under the pointer.
 */
function Dragging(props: {
    readonly scope: string;
    readonly over: "strip" | "split" | "floating";
    readonly x: number;
    readonly y: number;
}) {
    const state = (target: typeof props.over): TransferZoneState =>
        props.over === target ? "over" : "armed";
    return (
        <>
            <TaskLayout
                dropTargets={{
                    split: { ...DROP_SPLIT, state: state("split") },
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
    /** The window's sidebar folded away, giving the task the whole width. */
    readonly sidebarCollapsed?: boolean;
    /** Drawn in a browser tab rather than the desktop window. */
    readonly browserTab?: boolean;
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
        label: "B · Split, chat and a document",
        detail: 'layout: { kind: "split", size: null, sideCollapsed: false }: nobody has sized it, so it is 2:1. Main is a bare chat. The side pane has one document, so it shows its show and hide control at its leading top corner and its menu and close at the trailing one. A drag from anywhere in that band carries the document.',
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
        label: "D · Split, a document and the chat",
        detail: 'layout: { kind: "split", size: null }. The document is main, with its menu and close; the chat is the side pane, bare but for its hide control.',
        content: (scope) => <Split main={[PLAN]} scope={scope} side={[CHAT]} />,
    },
    {
        id: "d2-wide-document",
        label: "D2 · A document in a wide main",
        detail: "layout: { kind: \"split\", size: { kind: \"fixed\", side: 360 } }, the sidebar folded. Main is wider than the content column, so the document's ⋯, link, and close end on the column's trailing edge, not the pane's; its name stays at the pane's inset.",
        sidebarCollapsed: true,
        content: (scope) => (
            <Split main={[PLAN]} scope={scope} side={[CHAT]} size={{ kind: "fixed", side: 360 }} />
        ),
    },
    {
        id: "d3-strip-folded",
        label: "D3 · A strip in main, the sidebar folded",
        detail: "Two documents in main with the sidebar folded. The strip's first tab starts 24px past the last of the window's controls, at their hairline, however many controls the band draws; a lone document's name starts 12px further on.",
        sidebarCollapsed: true,
        content: (scope) => (
            <Split
                main={[PLAN, FUNNEL]}
                scope={scope}
                side={[CHAT]}
                size={{ kind: "fixed", side: 360 }}
            />
        ),
    },
    {
        id: "d4-strip-folded-browser",
        label: "D4 · The same in a browser tab",
        detail: "The web build: no traffic lights, and the folded band also offers a new task, so it draws four controls from the window's edge. The strip still starts 24px past the last of them.",
        sidebarCollapsed: true,
        browserTab: true,
        content: (scope) => (
            <Split
                main={[PLAN, FUNNEL]}
                scope={scope}
                side={[CHAT]}
                size={{ kind: "fixed", side: 360 }}
            />
        ),
    },
    {
        id: "d5-lone-folded-browser",
        label: "D5 · A lone document in a browser tab",
        detail: "One document in main with the sidebar folded, in a browser tab: its name starts 12px past where the strip would, clear of back and forward.",
        sidebarCollapsed: true,
        browserTab: true,
        content: (scope) => (
            <Split main={[PLAN]} scope={scope} side={[CHAT]} size={{ kind: "fixed", side: 360 }} />
        ),
    },
    {
        id: "e-side-tabs",
        label: "E · Side pane with several tabs",
        detail: 'layout: { kind: "split", size: { kind: "ratio", main: 1, side: 1 } }. The side pane holds a document, a browser page, and an HTML artifact, so it has a strip. Main is still a bare chat.',
        content: (scope) => (
            <Split
                main={[CHAT]}
                scope={scope}
                side={[PLAN, PRICING, FUNNEL]}
                sideActive={PRICING.id}
                size={{ kind: "ratio", main: 1, side: 1 }}
            />
        ),
    },
    {
        id: "e2-add-to-side",
        label: "E2 · Adding to the side",
        detail: "Main's + opens the side pane for this viewer on a new tab of its own, which offers a document, the task's files, or a web page. Alone in the pane it has no strip: its one row is the address and its close. Picking one writes it as a shared tab in front of the side pane, in place of the new tab.",
        content: (scope) => (
            <Split
                main={[CHAT]}
                scope={scope}
                side={[NEW_TAB]}
                size={{ kind: "ratio", main: 2, side: 1 }}
            />
        ),
    },
    {
        id: "e2b-add-refused",
        label: "E2b · Adding to the side, refused",
        detail: "Document makes an untitled document in the task's conversation and opens it once the Happy Agent has it. Refused, the new tab stays as it was and says why under its offers, so none of them moves; it can be asked for again.",
        content: (scope) => (
            <Split
                main={[CHAT]}
                scope={scope}
                side={[NEW_TAB_REFUSED]}
                size={{ kind: "ratio", main: 2, side: 1 }}
            />
        ),
    },
    {
        id: "e3-files",
        label: "E3 · The task's files on the side",
        detail: "A lone Files tab: All Files and Changes lead its one header row, then the listing's own controls, ⋯ and close. The search is not drawn until it is asked for: Command-F (Control-F elsewhere) in the pane the keyboard acts on, while Files is in front there. Its close, or Escape, clears and hides it.",
        content: (scope) => (
            <Split
                main={[CHAT]}
                scope={scope}
                side={[FILES]}
                size={{ kind: "ratio", main: 2, side: 1 }}
            />
        ),
    },
    {
        id: "e4-lone-page",
        label: "E4 · A web page alone in main",
        detail: "A lone browser tab: back, forward, reload and the address taking the free width are its one row, then its ⋯ and close. Under a strip the same controls are the page's one row under the strip.",
        content: (scope) => (
            <Split
                main={[PRICING]}
                scope={scope}
                side={[CHAT]}
                size={{ kind: "ratio", main: 2, side: 1 }}
            />
        ),
    },
    {
        id: "e5-lone-file",
        label: "E5 · A file alone in main",
        detail: "A lone file tab: its glyph and name, then ⋯, the editor's own controls (wrap, download) and close, in one row. Under a strip its controls float like a document's.",
        content: (scope) => (
            <Split
                main={[RELEASE]}
                scope={scope}
                side={[CHAT]}
                size={{ kind: "ratio", main: 2, side: 1 }}
            />
        ),
    },
    {
        id: "f-both-tabs",
        label: "F · Both panes with several tabs",
        detail: 'layout: { kind: "split", size: { kind: "ratio", main: 2, side: 1 } }. Main holds two chats and an HTML artifact; the side pane a document and a browser page.',
        content: (scope) => (
            <Split
                main={[CHAT, PRICING_CHAT, FUNNEL]}
                scope={scope}
                side={[PLAN, PRICING]}
                size={{ kind: "ratio", main: 2, side: 1 }}
            />
        ),
    },
    {
        id: "g1-drag-strip",
        label: "G1 · Drag over the strip",
        detail: 'layout: { kind: "single" }, a chat carried out of the sidebar. Over the strip: it would be inserted after "Launch plan". The split and floating targets stay marked.',
        content: (scope) => <Dragging over="strip" scope={scope} x={520} y={44} />,
    },
    {
        id: "g2-drag-side",
        label: "G2 · Drag over the right edge",
        detail: 'layout: { kind: "single" }, the same drag over main\'s right edge: dropping here makes the split, with the chat as the side pane.',
        content: (scope) => <Dragging over="split" scope={scope} x={1300} y={420} />,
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
        detail: 'The divider held within 12px of 2:1. The three snap points, 1:2, 1:1 and 2:1, are marked along the top edge and the divider says what it would settle on: { kind: "ratio", main: 2, side: 1 }.',
        content: (scope) => (
            <Split
                dividerPreview={{ kind: "ratio", main: 2, side: 1 }}
                main={[CHAT]}
                scope={scope}
                side={[PLAN]}
            />
        ),
    },
    {
        id: "h2-divider-free",
        label: "H2 · Divider held between snap points",
        detail: 'The divider held past 2:1. Let go here, the side pane keeps its pixel width and main follows the window: { kind: "fixed", side: 336 }.',
        content: (scope) => (
            <Split
                dividerPreview={{ kind: "fixed", side: 336 }}
                main={[CHAT]}
                scope={scope}
                side={[PLAN]}
            />
        ),
    },
    {
        id: "h3-side-folded",
        label: "H3 · Side pane folded away",
        detail: 'layout: { kind: "split", sideCollapsed: true }. Main takes the whole width; the side pane stays mounted out of sight, and its show control stands at the far right of the window.',
        content: (scope) => <Split main={[CHAT]} scope={scope} side={[PLAN]} sideCollapsed />,
    },
    {
        id: "i1-one-tab",
        label: "I1 · Before a second tab",
        detail: "Each pane has one tab. The task's chat runs to the top edge with nothing over it; the document starts below a held band, where its one header row stands: its author and name, then ⋯, its link, and close.",
        content: (scope) => <Split main={[CHAT]} scope={scope} side={[PLAN]} size={I_SIZE} />,
    },
    {
        id: "i2-two-tabs",
        label: "I2 · After a second tab arrives in each pane",
        detail: "A second tab arrived in both panes. Each strip takes the band the pane was holding, and the document's ⋯ and link drop one row, ending where they did; close is now the tab's. No line of the transcript or the document has moved.",
        content: (scope) => (
            <Split main={[CHAT, FUNNEL]} scope={scope} side={[PLAN, PRICING]} size={I_SIZE} />
        ),
    },
];

const I_SIZE: TaskLayoutSplitSize = { kind: "ratio", main: 1, side: 1 };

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
                    <Window
                        browserTab={screen.browserTab}
                        sidebarCollapsed={screen.sidebarCollapsed}
                    >
                        {screen.content(screen.id)}
                    </Window>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
