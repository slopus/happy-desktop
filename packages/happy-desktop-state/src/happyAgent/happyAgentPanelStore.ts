import type { HappyAgentNetworkWatch } from "../links/linksStore.js";
import type {
    HappyAgentTerminalHandle,
    HappyAgentTerminalStore,
} from "./happyAgentTerminalStore.js";
import type { HappyAgentArtifactId, HappyAgentArtifactLive } from "../artifacts/artifactTypes.js";
import { happyAgentBrowserUrl } from "./happyAgentBrowserUrl.js";
import { happyCloudInviteLinkRedact } from "../happyLinks/happyCloudInviteLink.js";
import type {
    HappyAgentBrowserNetworkId,
    HappyAgentBrowserPlace,
    HappyAgentCompute,
    HappyAgentGroupId,
    HappyAgentSessionId,
} from "./happyAgentTypes.js";
import type { HappyAgentPanelChatHandle, HappyAgentPanelChatStore } from "./happyAgentPanelChat.js";
import type { HappyAgentPanelMemory } from "./happyAgentWorkspaceMemory.js";
import {
    happyAgentTaskLayoutSizeSame,
    type HappyAgentTaskLayoutSize,
    type HappyAgentTaskLayoutTabId,
} from "./happyAgentTaskLayout.js";
import { t } from "happy-desktop-i18n";
import { UserError } from "../types.js";

declare const happyAgentPanelTabIdBrand: unique symbol;

/** Branded identifier of one tab in the workspace panel, minted by this store. */
export type HappyAgentPanelTabId = string & { readonly [happyAgentPanelTabIdBrand]: true };

/**
 * What a tool tab holds. An artifact is one only once the reader moved it out
 * of the panel's artifact tab into the main content; in the panel it is that
 * one replaceable tab rather than a tool tab of its own. A chat is another
 * conversation read beside the open one.
 */
export type HappyAgentPanelTabKind = "terminal" | "browser" | "artifact" | "chat";

/**
 * Which of the workspace's two tab strips a view is being shown in.
 *
 * Placement is a property of the view, not of the strip drawing it: a terminal
 * moved into the main content is the same terminal running the same shell under
 * the same id, and only where it is drawn has changed. Saying that in one field
 * is what makes moving one a change of placement rather than closing a tab here
 * and opening a different one there.
 */
export type HappyAgentViewPlacement = "panel" | "main";

/**
 * Why a browser tab's page is closed: the compute its agent's server runs it
 * on was detached from the agent, or the computer it is held to went offline.
 * Only a Happy Cloud agent has compute, so only its pages close this way. The
 * server says so in the agent's stated compute, or by refusing a page's
 * tunnel.
 */
export type HappyAgentBrowserClosure = "computeDetached" | "computeOffline";

interface HappyAgentPanelTabSnapshotBase {
    readonly id: HappyAgentPanelTabId;
    /** Tab strip label. A terminal's is its ordinal, not its shell's window title. */
    readonly label: string;
    /** Which strip is drawing this tab. Every tab is born in the panel. */
    readonly placement: HappyAgentViewPlacement;
}

export type HappyAgentPanelTabSnapshot =
    | (HappyAgentPanelTabSnapshotBase & {
          readonly kind: "terminal";
      })
    | (HappyAgentPanelTabSnapshotBase & {
          readonly kind: "browser";
          /** Authoritative workspace network boundary. */
          readonly workspaceId: HappyAgentGroupId;
          /**
           * The agent the tab was opened for, fixed when it opened. Reading
           * another of the workspace's chats never moves it.
           */
          readonly agentId: HappyAgentSessionId;
          /**
           * The network the tab is bound to, named once by the agent's Happy
           * Agent and never replaced: a different network is a different tab.
           * Absent until it has been named.
           */
          readonly networkId?: HappyAgentBrowserNetworkId;
          /** Last committed main-frame location, restored if the surface remounts. */
          readonly url: string;
          /**
           * Present while the page is closed because its agent's compute went
           * away. Nothing is loaded for it; it opens again at `url` when the
           * compute is back.
           */
          readonly closed?: HappyAgentBrowserClosure;
          /**
           * How many times the page was opened again after a closure. A
           * reopened page is a new page with its own guest, so this is part of
           * its identity.
           */
          readonly reopenings: number;
          /**
           * Present when the page is in the person's own profile: loaded
           * directly from this computer, on no agent's network, its sign-ins
           * kept between visits. Such a page has no network and no compute
           * closes it.
           */
          readonly local?: true;
          /**
           * The computer a link named, when one opened this page. The page is
           * reached through whichever network that computer is on now, asked
           * for on every open, so the tab has no network and is not kept for
           * the next run. The agent's own compute never closes it.
           */
          readonly computer?: HappyAgentBrowserComputer;
          /**
           * The live artifact this page is. Its traffic leaves only through
           * that artifact's own restricted proxy, on the network the artifact
           * was made on (`networkId`), in a browser profile of the artifact's
           * own, never the workspace browser's.
           */
          readonly artifactId?: HappyAgentArtifactId;
      })
    | (HappyAgentPanelTabSnapshotBase & {
          readonly kind: "chat";
          /** The conversation the tab reads. */
          readonly agentId: HappyAgentSessionId;
      })
    | (HappyAgentPanelTabSnapshotBase & {
          readonly kind: "artifact";
          readonly artifactId: HappyAgentArtifactId;
          /** The version it was on when it moved; absent, it follows the latest. */
          readonly version?: number;
      });

/** The computer a page is on, as it was named when the page was opened. */
export interface HappyAgentBrowserComputer {
    readonly id: string;
    readonly name: string;
}

/** A page this group's browser visited, for its new tab to offer again. */
export interface HappyAgentBrowserRecent {
    readonly url: string;
    readonly label: string;
}

export interface HappyAgentBrowserUpdate {
    /** Last committed main-frame location. */
    readonly url?: string;
    /** Page title reported by Chromium. Empty titles fall back to the host name. */
    readonly title?: string;
}

/**
 * What Activity is split into: the work and its subtasks, its computer's files,
 * the files the task's agents share, and where it runs.
 */
export type HappyAgentActivitySection = "threads" | "files" | "context" | "compute";

/**
 * The panel as the workspace renders it: whether it is showing at all, the tabs
 * belonging to the project or worktree currently addressed, and which of them is
 * selected. A tab's live contents are deliberately absent — a terminal repaints
 * many times a second, and folding that into this snapshot would re-render the
 * whole workspace on every frame — so a tab body reads its own store through
 * `terminal`.
 */
export interface HappyAgentPanelSnapshot {
    readonly open: boolean;
    readonly taskSide?: HappyAgentTaskSideSnapshot;
    readonly tabs: readonly HappyAgentPanelTabSnapshot[];
    /** Every live browser, including other groups, until its tab truly closes. */
    readonly browserTabs: readonly Extract<HappyAgentPanelTabSnapshot, { kind: "browser" }>[];
    /** The section the permanent Activity tab shows, under its own tabs. */
    readonly activitySection: HappyAgentActivitySection;
    /**
     * Pages the addressed group's browser visited, most recent first. Pages
     * share one browser per group, so this is that browser's history.
     */
    readonly browserRecent: readonly HappyAgentBrowserRecent[];
    /** Whether the transient Usage tab is open for this conversation. */
    readonly usageViewOpen: boolean;
    /**
     * Whether the Devices tab is open. It belongs to the workspace rather than
     * to one conversation, because what it bridges reaches the workspace's
     * machine, so moving between that workspace's sessions keeps it.
     */
    readonly devicesViewOpen: boolean;
    /**
     * The file this viewer last asked a task's Files to show, from a file
     * tab's "Reveal in Files". Files marks it while no file of its own pane is
     * in front.
     */
    readonly filesRevealPath?: string;
    /**
     * The permanent Activity tab, the permanent list of the chat's artifacts, the
     * transient tool preview, the transient file viewer, or one live tool tab.
     */
    readonly activeViewId:
        | "artifacts"
        | "activity"
        | "usage"
        | "devices"
        | "preview"
        | "change"
        | "file"
        | "artifact"
        | HappyAgentPanelTabId;
    /** Conversation entry selected into the replaceable Preview tab. */
    readonly previewEntryId?: string;
    /**
     * One file that entry's tool call presented, by its media position: the
     * tab previews that file instead of the call.
     */
    readonly previewMediaIndex?: number;
    /**
     * The file whose changes in this conversation the transient change tab
     * shows, as one diff of everything its edits did. It is the destination
     * for a changed file where no Git checkout keeps a diff of its own.
     */
    readonly changeViewPath?: string;
    /**
     * A workspace file is open in the transient viewer tab. Which file it is
     * belongs to the workspace store, which reads it; this only says the tab
     * exists, so the two never disagree about the file being shown.
     */
    readonly fileViewOpen: boolean;
    /**
     * The artifact a conversation link opened in the transient artifact tab,
     * and the version it named when it named one. Absent, the tab is closed.
     */
    readonly artifactView?: HappyAgentPanelArtifactView;
    /**
     * Why a new terminal cannot be opened here, or absent when one can. A shell
     * runs in the checkout, so a checkout that is not there cannot host one; the
     * owner supplies the sentence with the scope, since it is the one that knows
     * the group's state. Terminals already running are untouched by it.
     */
    readonly terminalRefusal?: string;
}

/**
 * The addressed Cloud task's side pane as this viewer has it: shown or folded,
 * and what is in front. Activity is its pinned tab and is always there, so the
 * pane is never empty; a project's Overview, while there is one, and its Inbox
 * stand before it, and the new tab is there while `startOpen`.
 */
export interface HappyAgentTaskSideSnapshot {
    readonly owner: HappyAgentSessionId;
    readonly shown: boolean;
    /**
     * The project's Overview or Inbox, Activity, the new tab, one of this
     * viewer's own views, the layout's side tab, or what the task holds.
     */
    readonly front: "overview" | "inbox" | "activity" | "start" | "local" | "shared" | "content";
    /** The task holds something, such as a document: it is this pane's first tab. */
    readonly content: boolean;
    /** The conversation's project has an Overview: it is this pane's first tab. */
    readonly overview: boolean;
    /** The conversation is one of a project, whose Inbox is always in this pane. */
    readonly inbox: boolean;
    /** Whether the new tab, which offers what can be started, is in the strip. */
    readonly startOpen: boolean;
    /** Where the page the new tab becomes is browsed from. */
    readonly startPlace: HappyAgentBrowserPlace;
    /** Kept even when the last shared tab has closed. */
    readonly size?: HappyAgentTaskLayoutSize;
}

interface SharedTaskSide {
    readonly active: HappyAgentTaskLayoutTabId;
    readonly collapsed: boolean;
    readonly size: HappyAgentTaskLayoutSize | null;
}

/** What the transient artifact tab is showing. */
export interface HappyAgentPanelArtifactView {
    readonly artifactId: HappyAgentArtifactId;
    readonly version?: number;
}

export interface HappyAgentPanelStore {
    get(): HappyAgentPanelSnapshot;
    subscribe(listener: () => void): () => void;

    /**
     * Shows or hides the panel. It never starts anything: a terminal is a process
     * in the user's working directory, and opening a column is not consent to run
     * one. The panel shows its own content and offers to start a terminal.
     */
    panelToggle(): void;
    /** Opens the task's new tab, or goes to the one already open, and shows the pane. */
    taskSideStartShow(): void;
    /** Closes the task's new tab; what the task holds, or Activity, takes the front where it had it. */
    taskSideStartClose(): void;
    /** Chooses where the page the task's new tab becomes is browsed from. */
    taskSideStartPlaceUpdate(place: HappyAgentBrowserPlace): void;
    taskSideShownSet(shown: boolean): void;
    taskSideSharedSelect(): void;
    /** Shows what the task holds, in its own tab. */
    taskSideContentShow(): void;
    /** Shows the project's Overview, in its own tab. */
    taskSideOverviewShow(): void;
    /** Shows the project's Inbox, in its own tab. */
    taskSideInboxShow(): void;
    /** Shows a project's Inbox: now where it is open, else the moment it next is. */
    taskProjectInboxAsk(projectId: string): void;
    /**
     * Says whether a project has an Overview. One that appears moves nobody;
     * one that goes leaves who was on it with Activity.
     */
    taskProjectOverviewApply(projectId: string, has: boolean): void;
    taskSideSizeUpdate(size: HappyAgentTaskLayoutSize): void;
    /** Shows Activity on its Files section and opens the panel. */
    filesSelect(): void;
    /**
     * Selects the permanent list of what the open chat has published and opens
     * the panel. The owner offers the tab only where the Happy Agent has
     * artifacts at all.
     */
    artifactsSelect(): void;
    /**
     * Selects the permanent Activity tab and opens the panel, on `section`
     * or on the one it was left on.
     */
    activitySelect(section?: HappyAgentActivitySection): void;
    /** Opens or selects the transient Usage tab for the current conversation. */
    usageSelect(): void;
    /** Closes the transient Usage tab. */
    usageClose(): void;
    /** Opens or selects the workspace's Devices tab. */
    devicesSelect(): void;
    /** Closes the Devices tab. Nothing it opened is closed with it. */
    devicesClose(): void;
    /** Marks a file in a task's Files; see `filesRevealPath`. */
    filesRevealPathSet(path: string | undefined): void;
    /**
     * Opens or replaces the transient Preview tab with one conversation tool
     * entry, or with one file it presented when `mediaIndex` names it.
     */
    previewOpen(entryId: string, mediaIndex?: number): void;
    /** Closes the transient Preview tab and returns to Activity. */
    previewClose(): void;
    /**
     * Opens or replaces the transient change tab with one file this
     * conversation changed, and opens the panel.
     */
    changeViewOpen(path: string): void;
    /** Closes the transient change tab and returns to Activity. */
    changeViewClose(): void;
    /**
     * Shows the transient file-viewer tab and opens the panel. The workspace
     * store calls this as it starts reading the file, so the tab appears with
     * the file's own loading state rather than after it.
     */
    fileViewOpen(): void;
    /** Closes the file-viewer tab and returns to Activity. */
    fileViewClose(): void;
    /**
     * Shows one other conversation in a panel tab of its own and opens the
     * panel, selecting the tab already reading it rather than adding another.
     */
    chatTabOpen(agentId: HappyAgentSessionId, label: string): void;
    /**
     * Shows Activity's Files section in an open panel the moment `groupId` is
     * the group addressed: the reader is going there to look at its work.
     * Applied at once when it already is.
     */
    filesSelectOnArrival(groupId: HappyAgentGroupId): void;
    /**
     * Shows one artifact — at one version, when a link named one — in the
     * transient artifact tab and opens the panel. Like the file viewer it is a
     * replaceable tab: the next artifact link opened lands in it.
     */
    artifactViewOpen(artifactId: HappyAgentArtifactId, version?: number): void;
    /** Closes the artifact tab and returns to Activity. */
    artifactViewClose(): void;
    /**
     * Moves the artifact tab's artifact into the main content as a tab of its
     * own, at `version` — the one the reader has on screen, or absent to keep
     * following the latest — and returns that tab's id. The panel gives up its
     * artifact tab exactly as closing it would. Nothing moves when the panel
     * has no artifact open or no group is addressed.
     */
    artifactViewDetach(version: number | undefined): HappyAgentPanelTabId | undefined;
    /**
     * Adds an artifact to the main content as a tab of its own, at `version`
     * or following the latest, and returns that tab's id: what detaching it
     * would make, for an artifact the panel is not showing. The panel itself,
     * open or folded and whatever it shows, is left as it is. Nothing is added
     * when no group is addressed.
     */
    artifactTabMainAdd(
        artifactId: HappyAgentArtifactId,
        version: number | undefined,
    ): HappyAgentPanelTabId | undefined;
    /**
     * Moves an artifact tab out of the main content back into the panel's
     * artifact tab, at `version`, and shows it there. The artifact tab is one
     * slot, so whatever it held steps aside.
     */
    artifactTabAttach(tabId: HappyAgentPanelTabId, version: number | undefined): void;
    /**
     * Adds a terminal tab to the open group and selects it. The shell runs in
     * the open session, so there has to be one; the tab itself belongs to the
     * group and stays put as the reader moves between that group's sessions.
     * Given a page's tab, the terminal takes its place, the way a new tab
     * becomes whatever is opened from it.
     */
    terminalAdd(replacing?: HappyAgentPanelTabId): void;
    /**
     * Adds a browser tab to the open group, optionally at one safe web URL, and
     * selects it. It opens in the person's own profile; the reader moves it to
     * the agent's computer with `browserPlaceUpdate`. The tab belongs to the
     * open conversation's agent, so without one nothing is added.
     */
    browserAdd(url?: string): void;
    /**
     * Opens a web link Happy itself offered, such as one clicked in a message,
     * in a tab of the open group in the person's own profile: loaded directly
     * from this computer, never through the agent's compute, its sign-ins kept
     * between visits. A loopback address names the agent's own machine, so it
     * opens on the agent's network.
     */
    browserLinkAdd(url: string): void;
    /**
     * Opens a link to a server on a computer in a tab of the open group,
     * reached through that computer whichever one the agent is on. `agentId`
     * is the conversation it was clicked in.
     */
    computerLinkAdd(
        url: string,
        computer: HappyAgentBrowserComputer,
        agentId: HappyAgentSessionId,
    ): void;
    /**
     * Browses a tab's page from another place, because the reader chose it:
     * nothing else ever moves a page. The page opens again there, at `url` when
     * given, as a new page in that place's own profile. A live artifact's page
     * stays on its own network.
     */
    browserPlaceUpdate(
        tabId: HappyAgentPanelTabId,
        place: HappyAgentBrowserPlace,
        url?: string,
    ): void;
    /**
     * Adds a page another page opened. It belongs where its opener does, to the
     * opener's group and on the opener's agent, whichever group is open now.
     */
    browserPopupAdd(
        url: string,
        groupId: HappyAgentGroupId,
        agentId: HappyAgentSessionId,
        networkId: HappyAgentBrowserNetworkId,
    ): void;
    /**
     * Adds a page a page in the person's own profile opened. It stays in that
     * profile, in the opener's group, even at a loopback address: only a link
     * Happy itself offered may name the agent's machine.
     */
    browserLocalPopupAdd(
        url: string,
        groupId: HappyAgentGroupId,
        agentId: HappyAgentSessionId,
    ): void;
    /** Asks which network reaches a computer link's page now, as the conversation it was clicked in. */
    computerNetwork(tabId: HappyAgentPanelTabId, watch: HappyAgentNetworkWatch): Promise<string>;
    /** Adds a page a computer link's page opened, beside it and on the same computer. */
    computerPopupAdd(tabId: HappyAgentPanelTabId, url: string): void;
    /**
     * Binds a browser tab to the network its agent's Happy Agent named. A tab
     * is bound once; a tab already bound keeps its network.
     */
    browserNetworkBind(tabId: HappyAgentPanelTabId, networkId: HappyAgentBrowserNetworkId): void;
    /**
     * Shows a live artifact's page in a browser tab of the open group bound to
     * that artifact, selecting the tab already showing it rather than adding
     * another, and opens the panel. The tab's agent is the open conversation's,
     * so without one nothing is shown and this returns `false`.
     */
    artifactBrowserOpen(
        artifactId: HappyAgentArtifactId,
        live: HappyAgentArtifactLive,
        label: string,
    ): boolean;
    /** Reconciles Chromium-owned location/title metadata into one browser tab. */
    browserUpdate(tabId: HappyAgentPanelTabId, update: HappyAgentBrowserUpdate): void;
    tabSelect(tabId: HappyAgentPanelTabId): void;
    /**
     * One tab of any group, wherever it is drawn, with the group it belongs
     * to. The snapshot lists only the addressed group's tabs; a tab of a
     * group the reader has left is still there, and this says so.
     */
    tabFind(
        tabId: HappyAgentPanelTabId,
    ):
        | { readonly groupId: HappyAgentGroupId; readonly tab: HappyAgentPanelTabSnapshot }
        | undefined;
    /**
     * What one group's artifact tab shows, whether or not that group is the
     * one addressed; absent while its artifact tab is closed.
     */
    artifactViewOf(group: HappyAgentGroupId): HappyAgentPanelArtifactView | undefined;
    /**
     * Moves one tab to the other strip. Nothing behind it is touched — the shell
     * keeps running, the page keeps its address — because the tab is not being
     * closed and reopened; it is being drawn somewhere else. A tab leaving the
     * panel gives up the panel's selection to whatever is still there, and a tab
     * arriving takes it, so neither strip is left pointing at a tab it no longer
     * draws.
     */
    tabPlacementUpdate(tabId: HappyAgentPanelTabId, placement: HappyAgentViewPlacement): void;
    /** Closes one tab, ending whatever it was running. The last tab takes the pane with it. */
    tabClose(tabId: HappyAgentPanelTabId): void;

    /**
     * The live store behind a terminal tab, for the view that renders it. It is
     * not part of the snapshot precisely so a terminal's output notifies only its
     * own subscriber.
     */
    terminal(tabId: HappyAgentPanelTabId): HappyAgentTerminalStore | undefined;
    /** The live store behind a chat tab, for the view that renders it. */
    chat(tabId: HappyAgentPanelTabId): HappyAgentPanelChatStore | undefined;

    /**
     * Applies what the workspace has open. This is authoritative input from the
     * panel's owner, not a user action: navigation decides it, and the panel
     * answers by showing that group's arrangement. The conversation comes along
     * because a terminal is a process inside a session, so starting one needs to
     * know which session asked for it.
     *
     * Tabs of other groups keep running, so moving between projects and coming
     * back finds the same terminals; and each group's panel comes back showing
     * what it showed when it was left — its artifact, Activity, Devices, or
     * whichever tab was in front.
     */
    scopeApply(
        groupId: HappyAgentGroupId | undefined,
        conversationId: HappyAgentSessionId | undefined,
        terminalRefusal?: string,
        /** Undefined outside a Cloud layout; null for a task without a shared split. */
        taskSide?: SharedTaskSide | null,
        /** Whether main shows what the task holds, its conversation standing in the pane. */
        taskContent?: boolean,
        /**
         * The project the conversation is one of. Its conversations each have
         * a pane of their own in one window, so moving between them leaves the
         * pane as wide and as open as it stood.
         */
        taskProject?: string,
    ): void;

    /**
     * Applies the compute one agent's server states for it. This is
     * authoritative input from the panel's owner, like `scopeApply`: when the
     * compute is detached or its computer goes offline, every page opened for
     * that agent closes; when it is attached and online again, they open again
     * where they were. A reopened workspace page asks its agent for the
     * network again, since compute attached anew may leave from another one.
     * Undefined says nothing: a Happy Agent states no compute.
     */
    computeApply(agentId: HappyAgentSessionId, compute: HappyAgentCompute | undefined): void;
    /**
     * A computer serving the server's agents changed. An agent's compute is
     * not stated again when its computer comes back online, so a page closed
     * for an offline computer opens again to find out.
     */
    computeRunnersChanged(): void;
    /**
     * The agent's server refused a page's tunnel because the agent's compute
     * is away. This is authoritative input too, and reaches an agent whose
     * stated compute the panel never sees: every page opened for that agent
     * closes. Unless its stated compute says when it is back, the pages open
     * again on a timer to ask, waiting longer each time the asking is refused
     * at once.
     */
    browserTunnelRefused(tabId: HappyAgentPanelTabId, closure: HappyAgentBrowserClosure): void;

    [Symbol.dispose](): void;
}

export interface HappyAgentPanelDeps {
    /** Opens one terminal in a session; the panel owns the returned lease. */
    readonly terminalOpen: (sessionId: HappyAgentSessionId) => HappyAgentTerminalHandle;
    /** Reads one conversation for a chat tab; the panel owns the returned lease. */
    readonly chatOpen?: (agentId: HappyAgentSessionId) => HappyAgentPanelChatHandle;
    /** The reader opened a conversation in a chat tab, as `chatTabOpen` does. */
    readonly chatOpened?: (agentId: HappyAgentSessionId) => void;
    /**
     * How one group's arrangement survives the window. Both are optional so the
     * same store works standalone in a blueprint and in tests, where nothing is
     * remembered and nothing needs to be.
     */
    readonly memoryRead?: (groupId: HappyAgentGroupId) => HappyAgentPanelMemory | undefined;
    readonly memoryWrite?: (groupId: HappyAgentGroupId, memory: HappyAgentPanelMemory) => void;
    /**
     * A file's contents or changes were brought to the front of the panel by
     * someone opening them, after the panel shows them; its owner may size
     * the split for them in the same call.
     */
    readonly detailOpened?: () => void;
    /** An artifact's live page was brought to the front, after the panel shows it. */
    readonly artifactOpened?: (artifactId: HappyAgentArtifactId) => void;
    /** Asks the server which network reaches a computer now; rejects with words for the reader. */
    readonly computerNetwork?: (
        computerId: string,
        watch: HappyAgentNetworkWatch,
        agentId: HappyAgentSessionId,
    ) => Promise<string>;
}

interface Tab {
    readonly id: HappyAgentPanelTabId;
    readonly kind: HappyAgentPanelTabKind;
    label: string;
    readonly groupId: HappyAgentGroupId;
    readonly agentId?: HappyAgentSessionId;
    networkId?: HappyAgentBrowserNetworkId;
    readonly terminal?: HappyAgentTerminalHandle;
    readonly chat?: HappyAgentPanelChatHandle;
    title?: string;
    url?: string;
    readonly artifactId?: HappyAgentArtifactId;
    version?: number;
    placement: HappyAgentViewPlacement;
    /** A browser page closed until its agent's compute is back. */
    closed?: HappyAgentBrowserClosure;
    /** How many times a closed browser page was opened again. */
    reopenings?: number;
    /** A page in the person's own profile, on no agent's network. */
    local?: true;
    /** The computer a link's page is on. */
    readonly computer?: HappyAgentBrowserComputer;
}

/**
 * What a group's panel was showing besides its live tabs when the reader left
 * it, so coming back finds it as it was. A view that belongs to one
 * conversation — Usage, a preview, a change, a file — is not among them: the
 * conversation it belonged to is not necessarily the one coming back.
 */
interface PanelGroupViews {
    readonly activeViewId: HappyAgentPanelSnapshot["activeViewId"];
    readonly artifactView?: HappyAgentPanelArtifactView;
    readonly activitySection: HappyAgentActivitySection | undefined;
    readonly devicesViewShown: boolean;
}

const NO_TABS: readonly HappyAgentPanelTabSnapshot[] = [];
const NO_RECENT: readonly HappyAgentBrowserRecent[] = [];
/** How many visited pages a group's new tab offers. */
const BROWSER_RECENT_LIMIT = 8;
/** How long pages closed by a refused tunnel wait to ask again, by refusals in a row. */
const BROWSER_REPROBE_MS = [5_000, 15_000, 30_000, 60_000] as const;
/** A refusal this soon after the pages opened again to ask is the asking refused. */
const BROWSER_REPROBE_REFUSED_WITHIN_MS = 30_000;

/** Pages of one agent closed by a refused tunnel, and when they ask again. */
interface BrowserTunnelRefusal {
    /** Present while the pages are closed; absent once they opened again to ask. */
    closure?: HappyAgentBrowserClosure;
    /** Refusals in a row, each one soon after the pages asked again. */
    refusals: number;
    timer?: ReturnType<typeof setTimeout>;
    /** When the pages last opened again to ask. */
    probedAt?: number;
}

/**
 * Whether a rebuilt tab says exactly what the one already in the snapshot says.
 * A tab that has not changed keeps its object, so a strip re-renders only the
 * tab that actually moved, was renamed, or went somewhere.
 */
function tabSame(
    before: HappyAgentPanelTabSnapshot | undefined,
    next: HappyAgentPanelTabSnapshot,
): before is HappyAgentPanelTabSnapshot {
    if (
        before === undefined ||
        before.id !== next.id ||
        before.label !== next.label ||
        before.placement !== next.placement
    )
        return false;
    if (before.kind === "browser")
        return (
            next.kind === "browser" &&
            before.url === next.url &&
            before.workspaceId === next.workspaceId &&
            before.agentId === next.agentId &&
            before.networkId === next.networkId &&
            before.artifactId === next.artifactId &&
            before.local === next.local &&
            before.computer === next.computer &&
            before.closed === next.closed &&
            before.reopenings === next.reopenings
        );
    if (before.kind === "artifact")
        return (
            next.kind === "artifact" &&
            before.artifactId === next.artifactId &&
            before.version === next.version
        );
    if (before.kind === "chat") return next.kind === "chat" && before.agentId === next.agentId;
    return next.kind === "terminal";
}

/**
 * The workspace's right-hand panel. It belongs to the project or worktree the
 * reader has open, not to the session they happen to be reading inside it: a
 * terminal runs in the checkout, the files it lists are the checkout's, and a
 * page opened out of one of them is still the same page after the reader moves
 * to the next session in that project. Switching session tabs therefore leaves
 * the panel exactly as it was, while moving to another project shows that
 * project's own arrangement.
 *
 * That arrangement outlives the window: it is read back from the group's memory
 * the first time the group is addressed, so a reopened app finds the panel where
 * it was left. Terminals are the exception and are deliberately not restored —
 * they are live processes, and there is nothing left to reattach to.
 */
export function happyAgentPanelStoreCreate(deps: HappyAgentPanelDeps): HappyAgentPanelStore {
    const listeners = new Set<() => void>();
    const tabs: Tab[] = [];
    /** Which live tool tab each group had selected, so returning to it lands there. */
    const activeByGroup = new Map<HappyAgentGroupId, HappyAgentPanelTabId>();
    /** Whether each group's panel was showing, and how wide, when it was left. */
    const chromeByGroup = new Map<HappyAgentGroupId, { open: boolean }>();
    const taskSides = new Map<HappyAgentSessionId, HappyAgentTaskSideSnapshot>();
    const sharedTaskSides = new Map<HappyAgentSessionId, SharedTaskSide>();
    /** What each group's panel was showing when it was left, beside its live tabs. */
    const viewsByGroup = new Map<HappyAgentGroupId, PanelGroupViews>();
    /** Groups whose remembered arrangement has already been read back in this run. */
    const restoredGroupIds = new Set<HappyAgentGroupId>();
    const recentByGroup = new Map<HappyAgentGroupId, readonly HappyAgentBrowserRecent[]>();
    let groupId: HappyAgentGroupId | undefined;
    let conversationId: HappyAgentSessionId | undefined;
    /** Why a shell cannot be started in the current scope; supplied by the owner. */
    let terminalRefusal: string | undefined;
    let open = false;
    let taskSide: HappyAgentTaskSideSnapshot | undefined;
    /** The project the pane's conversation is one of (`scopeApply`). */
    let taskSideProject: string | undefined;
    /** The projects that have an Overview. */
    const overviews = new Set<string>();
    /** The projects whose pane was open here, so what is in front is its reader's own choice. */
    const overviewsPassed = new Set<string>();
    /** The project whose Inbox was asked for before it was open. */
    let inboxAsked: string | undefined;
    /** What a pane shows in front, where it may be an Overview or an Inbox that is not there. */
    const frontStanding = (
        front: HappyAgentTaskSideSnapshot["front"],
        overview: boolean,
        inbox: boolean,
    ): HappyAgentTaskSideSnapshot["front"] =>
        (front === "overview" && !overview) || (front === "inbox" && !inbox) ? "activity" : front;
    /**
     * The widths taken over from the conversation beside, each with what the
     * layout had stored then: one it stores later is the reader's own.
     */
    const taskSideWidths = new Map<
        HappyAgentSessionId,
        {
            readonly stored: HappyAgentTaskLayoutSize | null | undefined;
            readonly size: HappyAgentTaskLayoutSize | undefined;
        }
    >();
    const sizeSame = (
        left: HappyAgentTaskLayoutSize | null | undefined,
        right: HappyAgentTaskLayoutSize | null | undefined,
    ): boolean => happyAgentTaskLayoutSizeSame(left ?? undefined, right ?? undefined);
    const taskSideSet = (next: HappyAgentTaskSideSnapshot): void => {
        if (
            taskSide?.owner === next.owner &&
            taskSide.shown === next.shown &&
            taskSide.front === next.front &&
            taskSide.content === next.content &&
            taskSide.overview === next.overview &&
            taskSide.inbox === next.inbox &&
            taskSide.startOpen === next.startOpen &&
            taskSide.startPlace === next.startPlace &&
            happyAgentTaskLayoutSizeSame(taskSide.size, next.size)
        )
            return;
        taskSide = next;
        taskSides.set(next.owner, next);
        if (next.shown && taskSideProject !== undefined) overviewsPassed.add(taskSideProject);
    };
    const taskSideApply = (
        owner: HappyAgentSessionId | undefined,
        shared: SharedTaskSide | null | undefined,
        content: boolean,
        project: string | undefined,
    ): void => {
        const beside =
            project !== undefined && project === taskSideProject && taskSide?.owner !== owner
                ? taskSide
                : undefined;
        taskSideProject = project;
        if (owner === undefined || shared === undefined) {
            taskSide = undefined;
            return;
        }
        const overview = project !== undefined && overviews.has(project);
        const inbox = project !== undefined;
        if (beside !== undefined) {
            if (shared === null) sharedTaskSides.delete(owner);
            else sharedTaskSides.set(owner, shared);
            taskSideWidths.set(owner, { stored: shared?.size, size: beside.size });
            const { size: _size, ...left } = taskSides.get(owner) ?? {
                owner,
                content,
                overview,
                inbox,
                front: "activity" as const,
                startOpen: false,
                startPlace: "local" as const,
            };
            taskSideSet({
                ...left,
                content,
                overview,
                inbox,
                shown: beside.shown,
                // These are of the whole project, so each stays where it was.
                front: frontStanding(
                    beside.front === "activity" ||
                        beside.front === "overview" ||
                        beside.front === "inbox"
                        ? beside.front
                        : left.front,
                    overview,
                    inbox,
                ),
                ...(beside.size === undefined ? {} : { size: beside.size }),
            });
            return;
        }
        const before = sharedTaskSides.get(owner);
        const left = taskSides.get(owner);
        if (shared === null) sharedTaskSides.delete(owner);
        else sharedTaskSides.set(owner, shared);
        // A new layout selection takes precedence over this window's own views,
        // but a fold, resize, or the same selection again does not.
        const width = taskSideWidths.get(owner);
        const kept = width !== undefined && sizeSame(width.stored, shared?.size);
        if (!kept) taskSideWidths.delete(owner);
        const size = kept ? left?.size : (shared?.size ?? left?.size);
        // What the task holds comes to the front of the pane, which opens for
        // it: when the task is first shown, and when it turns into one on
        // screen. From then on the pane is the reader's to fold.
        const arriving = content && left?.content !== true;
        taskSideSet({
            owner,
            content,
            overview,
            inbox,
            shown: arriving
                ? true
                : shared !== null && shared.collapsed !== before?.collapsed
                  ? !shared.collapsed
                  : (left?.shown ?? false),
            front: arriving
                ? "content"
                : shared !== null && shared.active !== before?.active
                  ? "shared"
                  : left?.front === "content" && !content
                    ? "activity"
                    : frontStanding(left?.front ?? "activity", overview, inbox),
            startOpen: left?.startOpen ?? false,
            startPlace: left?.startPlace ?? "local",
            ...(size === undefined ? {} : { size }),
        });
    };
    /** Turns the pane to the Inbox where that was asked of the project it is of. */
    const inboxAskedShow = (): void => {
        if (inboxAsked === undefined || inboxAsked !== taskSideProject || !taskSide?.inbox) return;
        inboxAsked = undefined;
        taskSideSet({ ...taskSide, shown: true, front: "inbox" });
    };
    const localShow = (): void => {
        open = true;
        if (taskSide) taskSideSet({ ...taskSide, shown: true, front: "local" });
    };
    let activeViewId: HappyAgentPanelSnapshot["activeViewId"] = "activity";
    /**
     * The section chosen in this group. Until one is, a task opens on its
     * threads and a checkout on its files.
     */
    let activitySection: HappyAgentActivitySection | undefined;
    let usageViewShown = false;
    let devicesViewShown = false;
    let filesRevealPath: string | undefined;
    let previewEntryId: string | undefined;
    let previewMediaIndex: number | undefined;
    let previewConversationId: HappyAgentSessionId | undefined;
    let changeViewPath: string | undefined;
    let changeConversationId: HappyAgentSessionId | undefined;
    let fileViewShown = false;
    let artifactView: HappyAgentPanelArtifactView | undefined;
    /** A group whose Files section is shown when it is next addressed. */
    let filesArrivalGroupId: HappyAgentGroupId | undefined;
    let nextTabNumber = 1;
    /**
     * The closure each agent's last stated compute calls for, or undefined
     * while it is attached and online. Pages follow changes of it, never a
     * restatement of the same compute.
     */
    const computeClosures = new Map<HappyAgentSessionId, HappyAgentBrowserClosure | undefined>();
    /** Agents whose pages a refused tunnel closed; stated compute supersedes it. */
    const tunnelRefusals = new Map<HappyAgentSessionId, BrowserTunnelRefusal>();
    /** The closure a page newly opened for an agent starts with. */
    const agentClosure = (agent: HappyAgentSessionId): HappyAgentBrowserClosure | undefined =>
        computeClosures.get(agent) ?? tunnelRefusals.get(agent)?.closure;
    /**
     * Whether a page has been nowhere yet: a new tab offering its start page.
     * It loads nothing, so no compute closes it, and a task with no computer
     * can still be offered what to add; it closes with its agent's other
     * pages once it goes somewhere.
     */
    const browserFresh = (tab: Tab): boolean => (tab.url ?? "about:blank") === "about:blank";
    let disposed = false;
    let snapshot: HappyAgentPanelSnapshot = {
        activeViewId: "activity",
        activitySection: "files",
        usageViewOpen: false,
        devicesViewOpen: false,
        fileViewOpen: false,
        browserRecent: NO_RECENT,
        open: false,
        tabs: NO_TABS,
        browserTabs: [],
    };

    const tabProject = (tab: Tab): HappyAgentPanelTabSnapshot | undefined => {
        const base = { id: tab.id, label: tab.label, placement: tab.placement };
        if (tab.kind === "browser")
            return tab.agentId === undefined
                ? undefined
                : {
                      ...base,
                      kind: tab.kind,
                      url: tab.url ?? "about:blank",
                      workspaceId: tab.groupId,
                      agentId: tab.agentId,
                      reopenings: tab.reopenings ?? 0,
                      ...(tab.closed === undefined ? {} : { closed: tab.closed }),
                      ...(tab.networkId === undefined ? {} : { networkId: tab.networkId }),
                      ...(tab.artifactId === undefined ? {} : { artifactId: tab.artifactId }),
                      ...(tab.local ? { local: true as const } : {}),
                      ...(tab.computer ? { computer: tab.computer } : {}),
                  };
        if (tab.kind === "chat")
            return tab.agentId === undefined
                ? undefined
                : { ...base, kind: tab.kind, agentId: tab.agentId };
        if (tab.kind === "artifact")
            return tab.artifactId === undefined
                ? undefined
                : {
                      ...base,
                      kind: tab.kind,
                      artifactId: tab.artifactId,
                      ...(tab.version === undefined ? {} : { version: tab.version }),
                  };
        return { ...base, kind: "terminal" };
    };

    const project = (): HappyAgentPanelSnapshot => {
        const visible = tabs.filter((tab) => tab.groupId === groupId);
        return {
            activeViewId,
            usageViewOpen: usageViewShown,
            devicesViewOpen: devicesViewShown,
            ...(filesRevealPath === undefined ? {} : { filesRevealPath }),
            fileViewOpen: fileViewShown,
            activitySection: activitySection ?? (taskSide === undefined ? "files" : "threads"),
            browserRecent: (groupId && recentByGroup.get(groupId)) || NO_RECENT,
            ...(artifactView === undefined ? {} : { artifactView }),
            open,
            ...(taskSide === undefined ? {} : { taskSide }),
            browserTabs: tabs.flatMap((tab) =>
                tab.kind === "browser" && tab.agentId !== undefined
                    ? [
                          {
                              id: tab.id,
                              label: tab.label,
                              placement: tab.placement,
                              kind: "browser" as const,
                              url: tab.url ?? "about:blank",
                              workspaceId: tab.groupId,
                              agentId: tab.agentId,
                              reopenings: tab.reopenings ?? 0,
                              ...(tab.closed === undefined ? {} : { closed: tab.closed }),
                              ...(tab.networkId === undefined ? {} : { networkId: tab.networkId }),
                              ...(tab.artifactId === undefined
                                  ? {}
                                  : { artifactId: tab.artifactId }),
                              ...(tab.local ? { local: true as const } : {}),
                              ...(tab.computer ? { computer: tab.computer } : {}),
                          },
                      ]
                    : [],
            ),
            tabs: visible.flatMap((tab) => {
                const projected = tabProject(tab);
                return projected ? [projected] : [];
            }),
            ...(previewEntryId === undefined ? {} : { previewEntryId }),
            ...(previewMediaIndex === undefined ? {} : { previewMediaIndex }),
            ...(changeViewPath === undefined ? {} : { changeViewPath }),
            ...(terminalRefusal === undefined ? {} : { terminalRefusal }),
        };
    };

    const recompute = (): void => {
        const next = project();
        // The count is part of what makes two strips the same strip. Comparing
        // only tab for tab would call a strip unchanged whenever the tabs that
        // remain still match position for position, which is exactly what
        // closing the last tab looks like — and the closed one would then be
        // kept, drawn forever, and answer nothing.
        const tabsSame =
            next.tabs.length === snapshot.tabs.length &&
            next.tabs.every((tab, index) => tabSame(snapshot.tabs[index], tab));
        const browsersSame =
            next.browserTabs.length === snapshot.browserTabs.length &&
            next.browserTabs.every((tab, index) => tabSame(snapshot.browserTabs[index], tab));
        if (
            next.open === snapshot.open &&
            next.taskSide === snapshot.taskSide &&
            next.activeViewId === snapshot.activeViewId &&
            next.usageViewOpen === snapshot.usageViewOpen &&
            next.devicesViewOpen === snapshot.devicesViewOpen &&
            next.filesRevealPath === snapshot.filesRevealPath &&
            next.previewEntryId === snapshot.previewEntryId &&
            next.previewMediaIndex === snapshot.previewMediaIndex &&
            next.changeViewPath === snapshot.changeViewPath &&
            next.fileViewOpen === snapshot.fileViewOpen &&
            next.activitySection === snapshot.activitySection &&
            next.browserRecent === snapshot.browserRecent &&
            next.artifactView === snapshot.artifactView &&
            next.terminalRefusal === snapshot.terminalRefusal &&
            tabsSame &&
            browsersSame
        )
            return;
        // Unchanged rows keep their identity so a tab strip re-renders only the
        // tab that actually changed.
        const projectedTabs = tabsSame
            ? snapshot.tabs
            : next.tabs.map((tab, index) => {
                  const before = snapshot.tabs[index];
                  return before !== undefined && tabSame(before, tab) ? before : tab;
              });
        snapshot = {
            activeViewId: next.activeViewId,
            usageViewOpen: next.usageViewOpen,
            devicesViewOpen: next.devicesViewOpen,
            ...(next.filesRevealPath === undefined
                ? {}
                : { filesRevealPath: next.filesRevealPath }),
            fileViewOpen: next.fileViewOpen,
            activitySection: next.activitySection,
            browserRecent: next.browserRecent,
            ...(next.artifactView === undefined ? {} : { artifactView: next.artifactView }),
            open: next.open,
            ...(next.taskSide === undefined ? {} : { taskSide: next.taskSide }),
            tabs: projectedTabs,
            browserTabs: browsersSame
                ? snapshot.browserTabs
                : next.browserTabs.map((tab) => {
                      const before = snapshot.browserTabs.find((item) => item.id === tab.id);
                      return before && tabSame(before, tab) ? before : tab;
                  }),
            ...(next.previewEntryId === undefined ? {} : { previewEntryId: next.previewEntryId }),
            ...(next.previewMediaIndex === undefined
                ? {}
                : { previewMediaIndex: next.previewMediaIndex }),
            ...(next.changeViewPath === undefined ? {} : { changeViewPath: next.changeViewPath }),
            ...(next.terminalRefusal === undefined
                ? {}
                : { terminalRefusal: next.terminalRefusal }),
        };
        for (const listener of listeners) listener();
    };

    /**
     * Writes the addressed group's arrangement down. Everything restorable is
     * derived from the tabs themselves, so there is no second copy of the panel
     * to keep in step with this one.
     */
    const remember = (group = groupId): void => {
        if (!group || !deps.memoryWrite) return;
        const addressed = group === groupId;
        // A page not yet bound to a network has loaded nothing, so it is not
        // written down; it could only come back on a network named later. A
        // page in the person's own profile has no network to wait for. A
        // computer link's page opens on a click alone, so it does not return.
        const browsers = tabs.flatMap(
            (
                tab,
            ): {
                tab: Tab;
                agentId: HappyAgentSessionId;
                networkId: HappyAgentBrowserNetworkId | undefined;
            }[] =>
                tab.groupId === group && tab.kind === "browser" && tab.agentId !== undefined
                    ? tab.local
                        ? [{ tab, agentId: tab.agentId, networkId: undefined }]
                        : tab.networkId !== undefined
                          ? [{ tab, agentId: tab.agentId, networkId: tab.networkId }]
                          : []
                    : [],
        );
        const left = addressed ? undefined : viewsByGroup.get(group);
        const selected = addressed
            ? activeViewId
            : (left?.activeViewId ?? activeByGroup.get(group));
        const activeIndex = browsers.findIndex(({ tab }) => tab.id === selected);
        const shownArtifact = addressed ? artifactView : left?.artifactView;
        const artifactTabs = tabs.flatMap((tab) =>
            tab.groupId === group && tab.kind === "artifact" && tab.artifactId !== undefined
                ? [
                      {
                          artifactId: tab.artifactId,
                          ...(tab.version === undefined ? {} : { version: tab.version }),
                      },
                  ]
                : [],
        );
        deps.memoryWrite(group, {
            open: addressed ? open : (chromeByGroup.get(group)?.open ?? false),
            browsers: browsers.map(({ tab, agentId, networkId }) => ({
                url: tab.url ?? "about:blank",
                label: tab.label,
                agentId,
                ...(networkId === undefined ? { local: true as const } : { networkId }),
                placement: tab.placement,
                ...(tab.artifactId === undefined ? {} : { artifactId: tab.artifactId }),
            })),
            active:
                activeIndex >= 0
                    ? { type: "browser", index: activeIndex }
                    : selected === "artifact" && shownArtifact !== undefined
                      ? { type: "artifact" }
                      : { type: "activity" },
            ...(recentByGroup.get(group)?.length ? { recent: recentByGroup.get(group) } : {}),
            ...(shownArtifact === undefined ? {} : { artifactView: shownArtifact }),
            ...(artifactTabs.length === 0 ? {} : { artifactTabs }),
        });
    };

    const terminalTabAdd = (group: HappyAgentGroupId, session: HappyAgentSessionId): void => {
        const id = `tab_${nextTabNumber}` as HappyAgentPanelTabId;
        // Terminals are numbered across the workspace rather than per group so a
        // label never silently means two different shells.
        const label = t().desktop.panel.terminalNumbered({ number: String(nextTabNumber) });
        nextTabNumber += 1;
        tabs.push({
            id,
            kind: "terminal",
            label,
            groupId: group,
            placement: "panel",
            terminal: deps.terminalOpen(session),
        });
        activeByGroup.set(group, id);
        activeViewId = id;
    };

    /**
     * Opens a closed page again where it was. A workspace page asks its agent
     * for the network again: compute attached anew may leave from another
     * network, and a page never keeps one its agent no longer names. A live
     * artifact's network is the artifact's, so it stays.
     */
    const browserReopen = (tab: Tab): void => {
        tab.closed = undefined;
        tab.reopenings = (tab.reopenings ?? 0) + 1;
        if (tab.artifactId === undefined) tab.networkId = undefined;
    };

    const tunnelRefusalForget = (agent: HappyAgentSessionId): void => {
        clearTimeout(tunnelRefusals.get(agent)?.timer);
        tunnelRefusals.delete(agent);
    };

    /**
     * Opens an agent's pages closed by a refused tunnel again, so they ask its
     * server whether the compute is back. A refusal soon after counts against
     * the next wait.
     */
    const tunnelRefusalProbe = (agent: HappyAgentSessionId): void => {
        const refusal = tunnelRefusals.get(agent);
        if (disposed || !refusal) return;
        clearTimeout(refusal.timer);
        refusal.timer = undefined;
        refusal.closure = undefined;
        refusal.probedAt = Date.now();
        let changed = false;
        for (const tab of tabs) {
            if (tab.kind !== "browser" || tab.agentId !== agent || tab.closed === undefined)
                continue;
            browserReopen(tab);
            changed = true;
        }
        if (changed) recompute();
    };

    const browserTabAdd = (
        group: HappyAgentGroupId,
        agent: HappyAgentSessionId,
        network: HappyAgentBrowserNetworkId | undefined,
        candidate?: string,
        label?: string,
        artifactId?: HappyAgentArtifactId,
        local = false,
        computer?: HappyAgentBrowserComputer,
    ): boolean => {
        const url = candidate === undefined ? "about:blank" : happyAgentBrowserUrl(candidate);
        if (!url) return false;
        const id = `tab_${nextTabNumber}` as HappyAgentPanelTabId;
        nextTabNumber += 1;
        tabs.push({
            id,
            kind: "browser",
            label: label ?? browserLabel(url),
            groupId: group,
            agentId: agent,
            ...(network === undefined ? {} : { networkId: network }),
            ...(artifactId === undefined ? {} : { artifactId }),
            ...(local ? { local: true as const } : {}),
            ...(computer ? { computer } : {}),
            // The person's own profile is on no compute, so none closes it, and
            // a computer link's page is not on the agent's.
            ...((closed) =>
                closed === undefined || url === "about:blank" || local || computer
                    ? {}
                    : { closed })(agentClosure(agent)),
            placement: "panel",
            url,
        });
        activeByGroup.set(group, id);
        activeViewId = id;
        return true;
    };

    /** A page another page opened, added where its opener is, in its profile. */
    const popupAdd = (
        url: string,
        group: HappyAgentGroupId,
        agent: HappyAgentSessionId,
        network: HappyAgentBrowserNetworkId | undefined,
        local: boolean,
        computer?: HappyAgentBrowserComputer,
    ): void => {
        const add = () =>
            browserTabAdd(group, agent, network, url, undefined, undefined, local, computer);
        if (group === groupId) {
            if (!add()) return;
            localShow();
            remember();
            recompute();
            return;
        }
        // Read the group's own pages back first, so writing this one down
        // does not replace what that group remembered.
        const selected = activeViewId;
        groupRestore(group);
        const added = add();
        activeViewId = selected;
        if (!added) return;
        chromeByGroup.set(group, { ...chromeByGroup.get(group), open: true });
        remember(group);
    };

    /**
     * Reads one group's remembered arrangement back, once, the first time it is
     * addressed. Its pages return where they were left; its terminals do not,
     * because the processes behind them ended with the previous run.
     */
    const groupRestore = (group: HappyAgentGroupId): void => {
        if (restoredGroupIds.has(group)) return;
        restoredGroupIds.add(group);
        const memory = deps.memoryRead?.(group);
        if (!memory) return;
        // Pages written down before invite links were kept out of them are
        // read back without their tokens, and written so from then on.
        if (memory.recent?.length)
            recentByGroup.set(
                group,
                memory.recent.some((page) => happyCloudInviteLinkRedact(page.url) !== page.url)
                    ? memory.recent.map((page) => ({
                          ...page,
                          url: happyCloudInviteLinkRedact(page.url),
                      }))
                    : memory.recent,
            );
        for (const browser of memory.browsers) {
            browserTabAdd(
                group,
                browser.agentId,
                browser.networkId,
                browser.url,
                browser.label,
                browser.artifactId,
                browser.local === true,
            );
            // A page left in the main content comes back to the main content.
            // Where it was being read is part of how the group was arranged.
            const added = tabs.at(-1);
            if (added && browser.placement) added.placement = browser.placement;
        }
        const restored = tabs.filter((tab) => tab.groupId === group && tab.kind === "browser");
        // An artifact moved into the main content comes back there, on the
        // version it was held on.
        for (const artifact of memory.artifactTabs ?? []) {
            tabs.push({
                id: `tab_${nextTabNumber}` as HappyAgentPanelTabId,
                kind: "artifact",
                label: t().desktop.panel.artifact,
                groupId: group,
                placement: "main",
                artifactId: artifact.artifactId,
                ...(artifact.version === undefined ? {} : { version: artifact.version }),
            });
            nextTabNumber += 1;
        }
        const remembered =
            memory.active.type === "browser" ? restored[memory.active.index] : undefined;
        // Only a tab the panel is actually drawing can be the panel's selection.
        const active = remembered?.placement === "panel" ? remembered.id : undefined;
        if (active) activeByGroup.set(group, active);
        else activeByGroup.delete(group);
        chromeByGroup.set(group, {
            open: memory.open,
        });
        if (memory.artifactView !== undefined)
            viewsByGroup.set(group, {
                activeViewId:
                    active ?? (memory.active.type === "artifact" ? "artifact" : "activity"),
                artifactView: memory.artifactView,
                activitySection: undefined,
                devicesViewShown: false,
            });
    };

    /**
     * Shows the open group's tab that `matches`, or adds the one `create`
     * makes, and selects it in an open panel. A tab of this kind reads
     * something else beside the conversation, so it stays in the panel.
     */
    const readerTabShow = (
        matches: (tab: Tab) => boolean,
        create: (id: HappyAgentPanelTabId, group: HappyAgentGroupId) => Tab,
    ): void => {
        if (!groupId) return;
        let tab = tabs.find((candidate) => candidate.groupId === groupId && matches(candidate));
        if (!tab) {
            tab = create(`tab_${nextTabNumber}` as HappyAgentPanelTabId, groupId);
            nextTabNumber += 1;
            tabs.push(tab);
        }
        tab.placement = "panel";
        activeByGroup.set(groupId, tab.id);
        activeViewId = tab.id;
        localShow();
        remember();
        recompute();
    };

    /**
     * Whether the addressed panel can show `view` as it stands: a view it has
     * open, or a tab of this group it draws.
     */
    const viewShowable = (view: HappyAgentPanelSnapshot["activeViewId"]): boolean => {
        switch (view) {
            case "activity":
            case "artifacts":
                return true;
            case "devices":
                return devicesViewShown;
            case "artifact":
                return artifactView !== undefined;
            case "usage":
            case "preview":
            case "change":
            case "file":
                return false;
            default:
                return tabs.some(
                    (tab) =>
                        tab.id === view && tab.groupId === groupId && tab.placement === "panel",
                );
        }
    };

    /** The tab the panel falls back to in this group, if it still draws one. */
    const panelSibling = (group: HappyAgentGroupId): Tab | undefined =>
        tabs.find((tab) => tab.groupId === group && tab.placement === "panel");

    /** Brings Activity to the front of the open pane, on `section` where one is named. */
    const activityShow = (section: HappyAgentActivitySection | undefined): void => {
        if (disposed) return;
        if (section !== undefined) activitySection = section;
        if (taskSide) {
            taskSideSet({ ...taskSide, shown: true, front: "activity" });
            recompute();
            return;
        }
        activeViewId = "activity";
        open = true;
        remember();
        recompute();
    };

    /** Puts a page a group's browser committed at the front of its recent pages. */
    const recentRemember = (group: HappyAgentGroupId, url: string, label: string): void => {
        const before = recentByGroup.get(group) ?? NO_RECENT;
        if (before[0]?.url === url && before[0].label === label) return;
        recentByGroup.set(
            group,
            [{ url, label }, ...before.filter((entry) => entry.url !== url)].slice(
                0,
                BROWSER_RECENT_LIMIT,
            ),
        );
    };

    /**
     * Hands on what a tab no longer in the panel held: its group's selection,
     * and the view in front only when that was the tab itself. A tab behind
     * another view leaves without moving the reader.
     */
    const panelLeave = (tab: Tab): void => {
        const sibling = panelSibling(tab.groupId);
        if (activeByGroup.get(tab.groupId) === tab.id) {
            if (sibling) activeByGroup.set(tab.groupId, sibling.id);
            else activeByGroup.delete(tab.groupId);
        }
        if (activeViewId !== tab.id) return;
        if (sibling) activeViewId = sibling.id;
        else activeViewId = "activity";
    };

    const tabDispose = (index: number): void => {
        const [removed] = tabs.splice(index, 1);
        removed?.terminal?.[Symbol.dispose]();
        removed?.chat?.[Symbol.dispose]();
        if (!removed) return;
        panelLeave(removed);
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },

        panelToggle() {
            if (disposed) return;
            open = !open;
            remember();
            recompute();
        },
        taskSideStartShow() {
            if (disposed || !taskSide) return;
            taskSideSet({ ...taskSide, shown: true, front: "start", startOpen: true });
            recompute();
        },
        taskSideStartClose() {
            if (disposed || !taskSide?.startOpen) return;
            taskSideSet({
                ...taskSide,
                startOpen: false,
                startPlace: "local",
                front:
                    taskSide.front !== "start"
                        ? taskSide.front
                        : taskSide.content
                          ? "content"
                          : "activity",
            });
            recompute();
        },
        taskSideStartPlaceUpdate(place) {
            if (disposed || !taskSide?.startOpen) return;
            taskSideSet({ ...taskSide, startPlace: place });
            recompute();
        },
        taskSideShownSet(shown) {
            if (disposed || !taskSide) return;
            // Opened for the first time in a project that has one, it is on the Overview.
            const first =
                shown &&
                taskSide.overview &&
                taskSide.front === "activity" &&
                taskSideProject !== undefined &&
                !overviewsPassed.has(taskSideProject);
            taskSideSet({ ...taskSide, shown, ...(first ? { front: "overview" } : {}) });
            recompute();
        },
        taskSideSharedSelect() {
            if (disposed || !taskSide) return;
            taskSideSet({ ...taskSide, front: "shared" });
            recompute();
        },
        taskSideContentShow() {
            if (disposed || !taskSide?.content) return;
            taskSideSet({ ...taskSide, shown: true, front: "content" });
            recompute();
        },
        taskSideOverviewShow() {
            if (disposed || !taskSide?.overview) return;
            taskSideSet({ ...taskSide, shown: true, front: "overview" });
            recompute();
        },
        taskSideInboxShow() {
            if (disposed || !taskSide?.inbox) return;
            taskSideSet({ ...taskSide, shown: true, front: "inbox" });
            recompute();
        },
        taskProjectInboxAsk(projectId) {
            if (disposed) return;
            inboxAsked = projectId;
            inboxAskedShow();
            recompute();
        },
        taskProjectOverviewApply(projectId, has) {
            if (disposed || overviews.has(projectId) === has) return;
            if (has) overviews.add(projectId);
            else overviews.delete(projectId);
            if (taskSide === undefined || taskSideProject !== projectId) return;
            taskSideSet({
                ...taskSide,
                overview: has,
                front: frontStanding(taskSide.front, has, taskSide.inbox),
            });
            recompute();
        },
        taskSideSizeUpdate(size) {
            if (disposed || !taskSide) return;
            taskSideSet({ ...taskSide, size });
            recompute();
        },
        filesSelect() {
            activityShow("files");
        },
        artifactsSelect() {
            if (disposed) return;
            activeViewId = "artifacts";
            localShow();
            remember();
            recompute();
        },
        activitySelect(section) {
            activityShow(section);
        },
        usageSelect() {
            if (disposed || !conversationId) return;
            usageViewShown = true;
            activeViewId = "usage";
            localShow();
            remember();
            recompute();
        },
        usageClose() {
            if (disposed || !conversationId || !usageViewShown) return;
            usageViewShown = false;
            if (activeViewId === "usage") activeViewId = "activity";
            remember();
            recompute();
        },
        devicesSelect() {
            if (disposed || !groupId) return;
            devicesViewShown = true;
            activeViewId = "devices";
            localShow();
            remember();
            recompute();
        },
        filesRevealPathSet(path) {
            if (disposed || filesRevealPath === path) return;
            filesRevealPath = path;
            recompute();
        },
        devicesClose() {
            if (disposed || !devicesViewShown) return;
            devicesViewShown = false;
            if (activeViewId === "devices") activeViewId = "activity";
            remember();
            recompute();
        },
        previewOpen(entryId, mediaIndex) {
            if (disposed || !conversationId) return;
            previewEntryId = entryId;
            previewMediaIndex = mediaIndex;
            previewConversationId = conversationId;
            activeViewId = "preview";
            localShow();
            remember();
            recompute();
        },
        previewClose() {
            if (disposed) return;
            previewEntryId = undefined;
            previewMediaIndex = undefined;
            previewConversationId = undefined;
            if (activeViewId === "preview") activeViewId = "activity";
            remember();
            recompute();
        },
        changeViewOpen(path) {
            if (disposed || !conversationId) return;
            changeViewPath = path;
            changeConversationId = conversationId;
            activeViewId = "change";
            localShow();
            remember();
            recompute();
            deps.detailOpened?.();
        },
        changeViewClose() {
            if (disposed) return;
            changeViewPath = undefined;
            changeConversationId = undefined;
            if (activeViewId === "change") activeViewId = "activity";
            remember();
            recompute();
        },
        fileViewOpen() {
            if (disposed) return;
            fileViewShown = true;
            activeViewId = "file";
            localShow();
            remember();
            recompute();
            deps.detailOpened?.();
        },
        fileViewClose() {
            if (disposed) return;
            fileViewShown = false;
            if (activeViewId === "file") activeViewId = "activity";
            remember();
            recompute();
        },
        artifactViewOpen(artifactId, version) {
            if (disposed) return;
            if (artifactView?.artifactId !== artifactId || artifactView.version !== version)
                artifactView = version === undefined ? { artifactId } : { artifactId, version };
            activeViewId = "artifact";
            localShow();
            remember();
            recompute();
        },
        artifactViewClose() {
            if (disposed) return;
            artifactView = undefined;
            if (activeViewId === "artifact") activeViewId = "activity";
            remember();
            recompute();
        },
        artifactTabMainAdd(artifactId, version) {
            if (disposed || !groupId) return undefined;
            const id = `tab_${nextTabNumber}` as HappyAgentPanelTabId;
            nextTabNumber += 1;
            tabs.push({
                id,
                kind: "artifact",
                // The owner names it by the artifact's live title.
                label: t().desktop.panel.artifact,
                groupId,
                placement: "main",
                artifactId,
                ...(version === undefined ? {} : { version }),
            });
            remember();
            recompute();
            return id;
        },
        artifactViewDetach(version) {
            if (disposed || !groupId || artifactView === undefined) return undefined;
            const id = `tab_${nextTabNumber}` as HappyAgentPanelTabId;
            nextTabNumber += 1;
            tabs.push({
                id,
                kind: "artifact",
                // The owner names it by the artifact's live title.
                label: t().desktop.panel.artifact,
                groupId,
                placement: "main",
                artifactId: artifactView.artifactId,
                ...(version === undefined ? {} : { version }),
            });
            artifactView = undefined;
            if (activeViewId === "artifact") activeViewId = "activity";
            remember();
            recompute();
            return id;
        },
        artifactTabAttach(tabId, version) {
            if (disposed) return;
            const index = tabs.findIndex(
                (candidate) => candidate.id === tabId && candidate.kind === "artifact",
            );
            const tab = tabs[index];
            if (!tab?.artifactId) return;
            tabs.splice(index, 1);
            artifactView =
                version === undefined
                    ? { artifactId: tab.artifactId }
                    : { artifactId: tab.artifactId, version };
            activeViewId = "artifact";
            localShow();
            remember();
            recompute();
        },
        terminalAdd(replacing) {
            if (disposed || !groupId || !conversationId || terminalRefusal !== undefined) return;
            terminalTabAdd(groupId, conversationId);
            const replaced = tabs.findIndex(
                (tab) => tab.id === replacing && tab.kind === "browser" && tab.groupId === groupId,
            );
            if (replaced >= 0) tabs.splice(replaced, 1, tabs.pop()!);
            localShow();
            remember();
            recompute();
        },
        browserAdd(url) {
            if (disposed || !groupId || !conversationId) return;
            if (!browserTabAdd(groupId, conversationId, undefined, url, undefined, undefined, true))
                return;
            localShow();
            remember();
            recompute();
        },
        browserLinkAdd(url) {
            if (disposed || !groupId || !conversationId) return;
            const local = !browserLoopback(url);
            if (
                !browserTabAdd(groupId, conversationId, undefined, url, undefined, undefined, local)
            )
                return;
            localShow();
            remember();
            recompute();
        },
        computerLinkAdd(url, computer, agentId) {
            if (disposed || !groupId) return;
            popupAdd(url, groupId, agentId, undefined, false, computer);
        },
        async computerNetwork(tabId, watch) {
            const tab = tabs.find((entry) => entry.id === tabId);
            if (disposed || !tab?.computer || tab.agentId === undefined || !deps.computerNetwork)
                throw new UserError(t().app.links.unsupported);
            return deps.computerNetwork(tab.computer.id, watch, tab.agentId);
        },
        computerPopupAdd(tabId, url) {
            const opener = tabs.find((tab) => tab.id === tabId);
            if (disposed || !opener?.computer || opener.agentId === undefined) return;
            popupAdd(url, opener.groupId, opener.agentId, undefined, false, opener.computer);
        },
        browserPlaceUpdate(tabId, place, candidate) {
            if (disposed) return;
            const tab = tabs.find(
                (entry) => entry.id === tabId && entry.kind === "browser" && !entry.artifactId,
            );
            if (!tab || tab.computer || (tab.local === true) === (place === "local")) return;
            const url = candidate === undefined ? undefined : happyAgentBrowserUrl(candidate);
            if (url !== undefined && url !== "about:blank") tab.url = url;
            tab.local = place === "local" ? true : undefined;
            tab.networkId = undefined;
            // A new tab has no page to open again, and keeps what it offers.
            if (!browserFresh(tab)) {
                browserReopen(tab);
                if (!tab.local && tab.agentId !== undefined) tab.closed = agentClosure(tab.agentId);
            }
            remember(tab.groupId);
            recompute();
        },
        browserPopupAdd(url, group, agent, network) {
            if (disposed) return;
            popupAdd(url, group, agent, network, false);
        },
        browserLocalPopupAdd(url, group, agent) {
            if (disposed) return;
            popupAdd(url, group, agent, undefined, true);
        },
        artifactBrowserOpen(artifactId, live, label) {
            if (disposed || !groupId || !conversationId) return false;
            const agent = conversationId;
            const url = happyAgentBrowserUrl(live.url);
            if (!url) return false;
            readerTabShow(
                (tab) => tab.kind === "browser" && tab.artifactId === artifactId,
                (id, group) => ({
                    id,
                    kind: "browser",
                    label: label.trim().slice(0, 80) || browserLabel(url),
                    groupId: group,
                    agentId: agent,
                    networkId: live.networkId as HappyAgentBrowserNetworkId,
                    artifactId,
                    ...((closed) => (closed === undefined ? {} : { closed }))(agentClosure(agent)),
                    placement: "panel",
                    url,
                }),
            );
            deps.artifactOpened?.(artifactId);
            return true;
        },
        browserNetworkBind(tabId, network) {
            if (disposed) return;
            const tab = tabs.find(
                (candidate) => candidate.id === tabId && candidate.kind === "browser",
            );
            // An answer that arrives after the reader moved the page to their
            // own profile names a network the page is no longer on.
            if (!tab || tab.local || tab.networkId !== undefined) return;
            tab.networkId = network;
            remember(tab.groupId);
            recompute();
        },
        browserUpdate(tabId, update) {
            if (disposed) return;
            const tab = tabs.find(
                (candidate) => candidate.id === tabId && candidate.kind === "browser",
            );
            if (!tab) return;
            const nextUrl = update.url === undefined ? undefined : happyAgentBrowserUrl(update.url);
            if (nextUrl && nextUrl !== tab.url) {
                // A new tab going somewhere is a page its agent's compute serves.
                const closure =
                    browserFresh(tab) && tab.agentId !== undefined && !tab.local && !tab.computer
                        ? agentClosure(tab.agentId)
                        : undefined;
                tab.url = nextUrl;
                tab.title = undefined;
                if (closure !== undefined && tab.closed === undefined) tab.closed = closure;
            }
            if (update.title !== undefined) tab.title = update.title.trim() || undefined;
            tab.label = tab.title ? tab.title.slice(0, 80) : browserLabel(tab.url ?? "about:blank");
            // A new tab opens in the person's own profile, so it offers the
            // pages visited there, never one only the agent's computer reaches.
            if (tab.local && tab.url !== undefined && tab.url !== "about:blank")
                recentRemember(tab.groupId, tab.url, tab.label);
            remember(tab.groupId);
            recompute();
        },
        tabSelect(tabId) {
            if (disposed) return;
            const tab = tabs.find((candidate) => candidate.id === tabId);
            if (!tab) return;
            activeByGroup.set(tab.groupId, tab.id);
            activeViewId = tab.id;
            if (taskSide && tab.placement === "panel") localShow();
            remember();
            recompute();
        },
        tabClose(tabId) {
            if (disposed) return;
            const index = tabs.findIndex((candidate) => candidate.id === tabId);
            if (index < 0) return;
            const closedGroupId = tabs[index]!.groupId;
            tabDispose(index);
            remember(closedGroupId);
            recompute();
        },
        tabPlacementUpdate(tabId, placement) {
            if (disposed) return;
            const tab = tabs.find((candidate) => candidate.id === tabId);
            // An artifact has no tool tab in the panel: it goes back into the
            // artifact tab, through `artifactTabAttach`.
            if (
                !tab ||
                tab.placement === placement ||
                tab.kind === "artifact" ||
                tab.kind === "chat"
            )
                return;
            tab.placement = placement;
            if (placement === "panel") {
                // Arriving is being looked at: the reader moved this tab here,
                // so the panel shows it and opens if it was folded away.
                activeByGroup.set(tab.groupId, tab.id);
                activeViewId = tab.id;
                localShow();
            } else panelLeave(tab);
            remember();
            recompute();
        },

        tabFind(tabId) {
            const tab = tabs.find((candidate) => candidate.id === tabId);
            const projected = tab && tabProject(tab);
            return tab && projected ? { groupId: tab.groupId, tab: projected } : undefined;
        },
        artifactViewOf: (group) =>
            group === groupId ? artifactView : viewsByGroup.get(group)?.artifactView,
        terminal: (tabId) => tabs.find((tab) => tab.id === tabId)?.terminal,
        chat: (tabId) => tabs.find((tab) => tab.id === tabId)?.chat,

        chatTabOpen(agentId, label) {
            if (disposed || !groupId || !deps.chatOpen) return;
            readerTabShow(
                (tab) => tab.kind === "chat" && tab.agentId === agentId,
                (id, group) => ({
                    id,
                    kind: "chat",
                    label,
                    groupId: group,
                    agentId,
                    placement: "panel",
                    chat: deps.chatOpen!(agentId),
                }),
            );
            deps.chatOpened?.(agentId);
        },
        filesSelectOnArrival(group) {
            if (disposed) return;
            if (group !== groupId) {
                filesArrivalGroupId = group;
                return;
            }
            activityShow("files");
        },

        scopeApply(
            nextGroupId,
            nextConversationId,
            nextTerminalRefusal,
            sharedTaskSide,
            taskContent = false,
            taskProject,
        ) {
            if (disposed) return;
            terminalRefusal = nextTerminalRefusal;
            taskSideApply(nextConversationId, sharedTaskSide, taskContent, taskProject);
            inboxAskedShow();
            const conversationChanged = conversationId !== nextConversationId;
            conversationId = nextConversationId;
            if (conversationChanged) {
                usageViewShown = false;
                // Activity is permanent: it stays selected and shows the next conversation's.
                if (activeViewId === "usage") activeViewId = "activity";
            }
            if (previewConversationId !== nextConversationId) {
                previewEntryId = undefined;
                previewMediaIndex = undefined;
                previewConversationId = undefined;
                if (activeViewId === "preview") activeViewId = "activity";
            }
            // A conversation's changes are its own, so its change tab stays behind.
            if (changeConversationId !== nextConversationId) {
                changeViewPath = undefined;
                changeConversationId = undefined;
                if (activeViewId === "change") activeViewId = "activity";
            }
            if (nextGroupId === groupId) {
                recompute();
                return;
            }
            if (groupId) {
                chromeByGroup.set(groupId, { open });
                viewsByGroup.set(groupId, {
                    activeViewId,
                    ...(artifactView === undefined ? {} : { artifactView }),
                    activitySection,
                    devicesViewShown,
                });
            }
            groupId = nextGroupId;
            if (nextGroupId) groupRestore(nextGroupId);
            // The group comes back showing what it showed when it was left. A
            // file was opened out of one conversation's checkout, and Usage
            // and the previews belong to one conversation, so those stay
            // behind with it.
            const left = nextGroupId === undefined ? undefined : viewsByGroup.get(nextGroupId);
            activitySection = left?.activitySection;
            usageViewShown = false;
            devicesViewShown = left?.devicesViewShown ?? false;
            fileViewShown = false;
            artifactView = left?.artifactView;
            const chrome = nextGroupId ? chromeByGroup.get(nextGroupId) : undefined;
            open = chrome?.open ?? false;
            const remembered =
                nextGroupId === undefined ? undefined : activeByGroup.get(nextGroupId);
            const drawn = tabs.find(
                (tab) => tab.id === remembered && tab.placement === "panel",
            )?.id;
            const leftView = left?.activeViewId;
            activeViewId =
                (leftView !== undefined && viewShowable(leftView) ? leftView : undefined) ??
                drawn ??
                "activity";
            if (nextGroupId !== undefined && filesArrivalGroupId === nextGroupId) {
                activityShow("files");
            }
            filesArrivalGroupId = undefined;
            recompute();
        },

        computeApply(agentId, compute) {
            if (disposed || compute === undefined) return;
            const closure: HappyAgentBrowserClosure | undefined =
                compute.kind === "none"
                    ? "computeDetached"
                    : compute.online === false
                      ? "computeOffline"
                      : undefined;
            const known = computeClosures.has(agentId);
            if (known && computeClosures.get(agentId) === closure) return;
            computeClosures.set(agentId, closure);
            // Compute first stated as present says nothing new about pages a
            // refused tunnel closed: it may be the same compute the server
            // just refused, not yet stated as gone. Those pages keep asking.
            if (!known && closure === undefined) return;
            tunnelRefusalForget(agentId);
            let changed = false;
            for (const tab of tabs) {
                if (tab.kind !== "browser" || tab.agentId !== agentId || tab.local || tab.computer)
                    continue;
                if (closure !== undefined) {
                    if (tab.closed === closure || browserFresh(tab)) continue;
                    tab.closed = closure;
                    changed = true;
                } else if (tab.closed !== undefined) {
                    browserReopen(tab);
                    changed = true;
                }
            }
            if (changed) recompute();
        },
        computeRunnersChanged() {
            if (disposed) return;
            let changed = false;
            for (const tab of tabs) {
                if (tab.kind !== "browser" || tab.closed !== "computeOffline") continue;
                const refusal =
                    tab.agentId === undefined ? undefined : tunnelRefusals.get(tab.agentId);
                if (refusal?.closure !== undefined) {
                    // Asking now stands in for the timer's asking.
                    clearTimeout(refusal.timer);
                    refusal.timer = undefined;
                    refusal.closure = undefined;
                    refusal.probedAt = Date.now();
                }
                browserReopen(tab);
                changed = true;
            }
            if (changed) recompute();
        },
        browserTunnelRefused(tabId, closure) {
            if (disposed) return;
            const refused = tabs.find(
                (candidate) => candidate.id === tabId && candidate.kind === "browser",
            );
            const agent = refused?.agentId;
            if (!refused || refused.closed !== undefined || agent === undefined) return;
            const previous = tunnelRefusals.get(agent);
            clearTimeout(previous?.timer);
            const refusals =
                previous?.probedAt !== undefined &&
                Date.now() - previous.probedAt < BROWSER_REPROBE_REFUSED_WITHIN_MS
                    ? previous.refusals + 1
                    : 0;
            const refusal: BrowserTunnelRefusal = { closure, refusals };
            tunnelRefusals.set(agent, refusal);
            for (const tab of tabs)
                if (
                    tab.kind === "browser" &&
                    tab.agentId === agent &&
                    !tab.local &&
                    !tab.computer &&
                    tab.closed === undefined &&
                    !browserFresh(tab)
                )
                    tab.closed = closure;
            refusal.timer = setTimeout(
                () => tunnelRefusalProbe(agent),
                BROWSER_REPROBE_MS[Math.min(refusals, BROWSER_REPROBE_MS.length - 1)],
            );
            recompute();
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            for (const tab of tabs.splice(0)) {
                tab.terminal?.[Symbol.dispose]();
                tab.chat?.[Symbol.dispose]();
            }
            recompute();
            for (const refusal of tunnelRefusals.values()) clearTimeout(refusal.timer);
            tunnelRefusals.clear();
            activeByGroup.clear();
            chromeByGroup.clear();
            taskSides.clear();
            sharedTaskSides.clear();
            viewsByGroup.clear();
            listeners.clear();
        },
    };
}

/**
 * Whether an address names the machine it is loaded from. Opened for an agent,
 * that machine is the agent's: its own dev server, reached on its network.
 */
function browserLoopback(candidate: string): boolean {
    try {
        const host = new URL(candidate).hostname;
        return (
            host === "localhost" ||
            host.endsWith(".localhost") ||
            host === "[::1]" ||
            /^127(?:\.\d{1,3}){3}$/u.test(host)
        );
    } catch {
        return false;
    }
}

function browserLabel(url: string): string {
    if (url === "about:blank") return t().desktop.panel.newTab;
    try {
        return new URL(url).hostname.replace(/^www\./u, "") || t().desktop.panel.browser;
    } catch {
        return t().desktop.panel.browser;
    }
}
