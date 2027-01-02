import {
    projectOverviewAppTabId,
    type HappyAgentProjectOverviewApp,
} from "../teamProjects/projectOverview.js";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import {
    COMPOSER_QUOTE_MAX_COUNT,
    composerQuoteTextClip,
    type ComposerMessageQuote,
    type ComposerQuoteSource,
} from "../modules/composer/composerState.js";
import {
    happyAgentCarriedDraftParse,
    happyAgentCarriedDraftStore,
    type HappyAgentCarriedDraft,
    type HappyAgentCarriedDraftMemory,
} from "./happyAgentCarriedDraft.js";
import type { HappyAgentFileTabKind } from "./happyAgentWorkspaceStore.js";
import type {
    HappyAgentBrowserNetworkId,
    HappyAgentGroupId,
    HappyAgentSessionId,
} from "./happyAgentTypes.js";
import type { HappyAgentBrowserRecent, HappyAgentViewPlacement } from "./happyAgentPanelStore.js";
import { happyAgentTaskLayoutParse, type HappyAgentTaskLayout } from "./happyAgentTaskLayout.js";

/** One file tab remembered for a group, enough to reopen it as it was left. */
export interface HappyAgentFileTabMemory {
    readonly path: string;
    readonly kind: HappyAgentFileTabKind;
    /**
     * The tab was a glance rather than a document the reader settled on. It is
     * remembered all the same: closing the window is not a decision to throw the
     * file away, and a preview that came back as a permanent tab would be a
     * different tab than the one that was on screen.
     */
    readonly preview?: boolean;
}

/**
 * One restorable tab destination in the reader's local most-recently-visited list.
 * `visitedAt` is when it was last visited, in epoch milliseconds; a visit recorded
 * before it was kept has none.
 */
export type HappyAgentRecentTabMemory = { readonly visitedAt?: number } & (
    | {
          readonly type: "session";
          readonly groupId: HappyAgentGroupId;
          readonly sessionId: HappyAgentSessionId;
      }
    | {
          readonly type: "file";
          readonly groupId: HappyAgentGroupId;
          readonly path: string;
          /** The newest presentation used for this path; revisiting replaces the older one. */
          readonly fileKind: HappyAgentFileTabKind;
      }
    /** An artifact the reader opened, in a viewer or as its live page; it belongs to no group. */
    | {
          readonly type: "artifact";
          readonly artifactId: HappyAgentArtifactId;
      }
);

/** One browser tab remembered for a group's panel, by where it was left. */
export type HappyAgentPanelBrowserMemory = HappyAgentPanelBrowserMemoryBase &
    (
        | {
              /** The network the page was bound to when it opened; it never moves to another. */
              readonly networkId: HappyAgentBrowserNetworkId;
              readonly local?: undefined;
          }
        | {
              /** The page is in the person's own profile, on no agent's network. */
              readonly local: true;
              readonly networkId?: undefined;
          }
    );

interface HappyAgentPanelBrowserMemoryBase {
    readonly url: string;
    readonly label: string;
    /** The agent the page was opened for. */
    readonly agentId: HappyAgentSessionId;
    /**
     * Which strip the page was being read in. Absent means the panel, which is
     * where every page opens and where every page remembered before this was
     * written down was.
     */
    readonly placement?: HappyAgentViewPlacement;
    /** The live artifact the page is, which it is reached through; absent for a workspace page. */
    readonly artifactId?: HappyAgentArtifactId;
}

/** One artifact a group was reading, and the version it was on. */
export interface HappyAgentPanelArtifactMemory {
    readonly artifactId: HappyAgentArtifactId;
    /** The version it was held on; absent, it follows the latest. */
    readonly version?: number;
}

/**
 * Which of a panel's views was on screen. A terminal is deliberately not one of
 * them: it is a live process, and there is nothing to reattach to once the
 * window that owned it is gone.
 */
export type HappyAgentPanelViewMemory =
    | { readonly type: "activity" }
    /** The browser tab at this index in `browsers`. */
    | { readonly type: "browser"; readonly index: number }
    /** The panel's artifact tab, which `artifactView` names. */
    | { readonly type: "artifact" };

/**
 * How one group's panel was arranged: whether it was showing at all, how wide,
 * the pages it had open, and which view was in front.
 */
export interface HappyAgentPanelMemory {
    readonly open: boolean;
    readonly browsers: readonly HappyAgentPanelBrowserMemory[];
    readonly active: HappyAgentPanelViewMemory;
    /** Pages the group's browser visited, most recent first. */
    readonly recent?: readonly HappyAgentBrowserRecent[];
    /** What the panel's artifact tab was showing, when it was open. */
    readonly artifactView?: HappyAgentPanelArtifactMemory;
    /** Artifacts the reader moved into the main content, as tabs of their own, in strip order. */
    readonly artifactTabs?: readonly HappyAgentPanelArtifactMemory[];
}

/**
 * What a reader opened in a project's strip: a conversation, by its agent, or
 * an app pinned on the project's Overview.
 */
export type HappyAgentTeamProjectTab = string | HappyAgentProjectOverviewApp;

/**
 * What one project or worktree was left looking like: the tab that was being
 * read, the order tabs were last read in, and the files that were open in it.
 * The history is what makes a closed tab fall back to the one behind it rather
 * than to an arbitrary row.
 */
export interface HappyAgentGroupTabMemory {
    /** The tab that was on screen: a session id, or a file tab id. */
    readonly activeTabId?: string;
    /** Tab ids, most recently read first. */
    readonly history: readonly string[];
    /** The group's open file tabs, in strip order. */
    readonly files: readonly HappyAgentFileTabMemory[];
    /**
     * Where the reader dragged each tab, as a fractional order key by tab id.
     * Only tabs that have actually been moved appear: an untouched strip has no
     * keys at all and reads in the order its tabs arrived, which is what makes a
     * new tab open last without anything being written down for it.
     *
     * The keys are minted here rather than read from the daemon because this is
     * one strip of mixed things — sessions, files, whatever else lands in it —
     * and the daemon only knows about sessions. It could never order a strip it
     * can only see half of.
     */
    readonly order?: { readonly [tabId: string]: string };
    /** How the group's right-hand panel was arranged. */
    readonly panel?: HappyAgentPanelMemory;
    /** What the reader opened as tabs of a project's strip, in the order they opened it. */
    readonly threadTabs?: readonly HappyAgentTeamProjectTab[];
    /**
     * What was typed into the group's composer and never sent. It is kept here
     * rather than in the daemon because the daemon has nowhere to keep it: the
     * session this message would start does not exist yet, and creating one to
     * hold a sentence would leave an empty session behind every time somebody
     * began a thought and walked away from it.
     */
    readonly draft?: string;
}

/**
 * How long an unsent group draft may be before it stops being remembered. A
 * message is a message, not a document; this is far past anything anyone types
 * into a composer and well inside what the host's storage will hold.
 */
export const HAPPY_AGENT_GROUP_DRAFT_MAX_LENGTH = 100_000;

/** The reader's layout of one Cloud task's or subtask's window, by its own agent. */
export interface HappyAgentTaskLayoutMemory {
    readonly agentId: string;
    readonly layout: HappyAgentTaskLayout;
}

/**
 * Everything one Happy Agent's window remembers between runs about where the reader
 * was: each group's open and recently read tabs. Chat read state is durable Happy Agent
 * state and deliberately does not have a second local copy here.
 */
export interface HappyAgentWorkspaceMemoryDocument {
    readonly groups: { readonly [groupId: string]: HappyAgentGroupTabMemory | undefined };
    /** Restorable session, file and artifact destinations, most recently visited first. */
    readonly recentTabs?: readonly HappyAgentRecentTabMemory[];
    /** The Surfaces whose shared chat the reader left open beside them, oldest first. */
    readonly surfaceChatsShown?: readonly string[];
    /** The Surfaces the reader widened to the whole pane, oldest first. */
    readonly surfacesExpanded?: readonly string[];
    /**
     * How the reader left each Cloud task and subtask window that shows more
     * than its plain chat, least recently changed first. A layout is the
     * reader's on this machine alone; nothing of it reaches the server.
     */
    readonly taskLayouts?: readonly HappyAgentTaskLayoutMemory[];
    /**
     * Quotes waiting in unsent drafts, by the conversation or group the draft
     * writes into, least recently changed first. They are small words, unlike
     * a draft's files, so a window that closes or crashes mid-thought gets
     * them back.
     */
    readonly quoteDrafts?: readonly HappyAgentQuoteDraftMemory[];
    /** The message each unsent draft forwards or answers, least recently changed first. */
    readonly carriedDrafts?: readonly HappyAgentCarriedDraftMemory[];
}

/** The quotes one unsent draft holds. */
export interface HappyAgentQuoteDraftMemory {
    /** The conversation or group the draft writes into. */
    readonly draftId: string;
    readonly quotes: readonly ComposerMessageQuote[];
}

/**
 * Where that memory is kept. The state package never names a storage medium: the
 * host supplies one, and omitting it leaves the memory alive for this client's
 * lifetime only.
 */
export interface HappyAgentWorkspaceMemoryPersistence {
    read(): HappyAgentWorkspaceMemoryDocument | undefined;
    write(document: HappyAgentWorkspaceMemoryDocument): void;
}

/**
 * The workspace's durable navigation memory.
 */
/**
 * Everything one workspace remembers about a group, written one concern at a
 * time. Each writer merges into what is already there, so recording a tab move
 * cannot silently drop a draft and folding the panel away cannot drop the tabs.
 */
export interface HappyAgentWorkspaceMemoryStore {
    groupRead(groupId: HappyAgentGroupId): HappyAgentGroupTabMemory | undefined;
    /** Records the group's open tabs, the one being read, and its recent history. */
    groupTabsWrite(
        groupId: HappyAgentGroupId,
        tabs: {
            readonly activeTabId?: string;
            readonly history: readonly string[];
            readonly files: readonly HappyAgentFileTabMemory[];
        },
    ): void;
    /**
     * Records where the reader dragged the group's tabs. An empty map means the
     * strip is back to arrival order and carries no keys at all.
     */
    groupOrderWrite(groupId: HappyAgentGroupId, order: { readonly [tabId: string]: string }): void;
    /** Records how the group's panel was arranged. */
    groupPanelWrite(groupId: HappyAgentGroupId, panel: HappyAgentPanelMemory): void;
    /** Records what the reader opened in a project's strip; none forgets it. */
    groupThreadTabsWrite(
        groupId: HappyAgentGroupId,
        tabs: readonly HappyAgentTeamProjectTab[],
    ): void;
    /** Drops a group that no longer exists, with everything remembered about it. */
    groupForget(groupId: HappyAgentGroupId): void;
    /**
     * Records what is typed into a group's composer without disturbing its tabs.
     * Empty text forgets the draft, so a group nobody has typed into carries no
     * record of one.
     */
    groupDraftWrite(groupId: HappyAgentGroupId, draft: string): void;
    /** Restorable session, file and artifact destinations most recently visited, newest first. */
    recentTabsRead(): readonly HappyAgentRecentTabMemory[];
    /** Moves one destination to the front, replacing an older visit to the same tab. */
    recentTabRemember(tab: HappyAgentRecentTabMemory): void;
    /** Tells `listener` whenever the recent destinations change; returns its unsubscribe. */
    recentTabsSubscribe(listener: () => void): () => void;
    /** The Surfaces whose shared chat the reader left open beside them. */
    surfaceChatsShownRead(): readonly string[];
    surfaceChatsShownWrite(surfaceIds: readonly string[]): void;
    /** The Surfaces the reader widened to the whole pane. */
    surfacesExpandedRead(): readonly string[];
    surfacesExpandedWrite(surfaceIds: readonly string[]): void;
    /** The reader's layout of the window whose own agent is `agentId`; absent is its plain chat. */
    taskLayoutRead(agentId: HappyAgentSessionId): HappyAgentTaskLayout | undefined;
    /** Records a window's layout; `null`, the plain chat, forgets it. */
    taskLayoutWrite(agentId: HappyAgentSessionId, layout: HappyAgentTaskLayout | null): void;
    /** The quotes an unsent draft held when it was last changed, if it held any. */
    quoteDraftRead(draftId: string): readonly ComposerMessageQuote[] | undefined;
    /** Records a draft's quotes; none forgets the draft. */
    quoteDraftWrite(draftId: string, quotes: readonly ComposerMessageQuote[]): void;
    /** The message an unsent draft forwarded or answered when it was last changed, if any. */
    carriedDraftRead(draftId: string): HappyAgentCarriedDraft | undefined;
    /** Records what a draft forwards or answers; nothing forgets it. */
    carriedDraftWrite(draftId: string, carried: HappyAgentCarriedDraft | undefined): void;
}

/** Tabs one project's strip remembers open; the one opened longest ago is forgotten first. */
const THREAD_TABS_LIMIT = 100;

const FILE_KINDS: readonly HappyAgentFileTabKind[] = ["file", "diff", "document", "media"];
/** Per-group budgets keep one busy workspace from erasing every other workspace's history. */
const RECENT_SESSION_LIMIT_PER_GROUP = 200;
const RECENT_FILE_LIMIT_PER_GROUP = 80;
/** How stale the top visit's time may grow before visiting it again moves it. */
const RECENT_VISIT_REFRESH_MS = 60_000;
/** Artifacts have no group, so they share one budget. */
const RECENT_ARTIFACT_LIMIT = 200;
/** Surfaces remembered with their chat open, or widened; the oldest is forgotten first. */
const SURFACE_CHATS_SHOWN_LIMIT = 500;
const SURFACES_EXPANDED_LIMIT = 500;
/** Windows whose layout is remembered; the one left longest ago is forgotten first. */
const TASK_LAYOUTS_LIMIT = 500;
/** Drafts whose quotes are remembered; the one changed longest ago is forgotten first. */
const QUOTE_DRAFTS_LIMIT = 100;
/** Drafts whose forwarded or answered message is remembered, by the same rule; each may be large. */
const CARRIED_DRAFTS_LIMIT = 20;

/** Reads one stored quote, rejecting anything that is not the shape we wrote. */
function quoteParse(value: unknown): ComposerMessageQuote | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.text !== "string") return undefined;
    const codeBlock = record.codeBlock === true;
    const text = composerQuoteTextClip(record.text, codeBlock);
    if (text.length === 0) return undefined;
    const source = record.source as Partial<ComposerQuoteSource> | null | undefined;
    return {
        id: record.id,
        text,
        ...(typeof record.comment === "string" && record.comment.length > 0
            ? { comment: record.comment }
            : {}),
        ...(codeBlock ? { codeBlock } : {}),
        ...(codeBlock && typeof record.language === "string" ? { language: record.language } : {}),
        ...(typeof source?.messageId === "string" &&
        Number.isInteger(source.start) &&
        Number.isInteger(source.end)
            ? { source: { messageId: source.messageId, start: source.start!, end: source.end! } }
            : {}),
    };
}

/** The distinct non-empty strings of a stored list, newest `limit` kept. */
function storedKeysParse(value: unknown, limit: number): readonly string[] {
    if (!Array.isArray(value)) return [];
    return [
        ...new Set(value.filter((key): key is string => typeof key === "string" && key.length > 0)),
    ].slice(-limit);
}

function recentTabsBound(
    tabs: readonly HappyAgentRecentTabMemory[],
): readonly HappyAgentRecentTabMemory[] {
    const sessions = new Map<HappyAgentGroupId, number>();
    const files = new Map<HappyAgentGroupId, number>();
    let artifacts = 0;
    return tabs.filter((tab) => {
        if (tab.type === "artifact") return ++artifacts <= RECENT_ARTIFACT_LIMIT;
        if (tab.type === "session") {
            const count = (sessions.get(tab.groupId) ?? 0) + 1;
            sessions.set(tab.groupId, count);
            return count <= RECENT_SESSION_LIMIT_PER_GROUP;
        }
        const count = (files.get(tab.groupId) ?? 0) + 1;
        files.set(tab.groupId, count);
        return count <= RECENT_FILE_LIMIT_PER_GROUP;
    });
}

/** Reads one stored file tab, rejecting anything that is not the shape we wrote. */
function fileTabParse(value: unknown): HappyAgentFileTabMemory | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as Record<string, unknown>;
    const { path, kind } = record;
    if (typeof path !== "string") return undefined;
    if (typeof kind !== "string" || !FILE_KINDS.includes(kind as HappyAgentFileTabKind))
        return undefined;
    return {
        path,
        kind: kind as HappyAgentFileTabKind,
        ...(record.preview === true ? { preview: true } : {}),
    };
}

function recentTabParse(value: unknown): HappyAgentRecentTabMemory | undefined {
    const tab = recentTabDestinationParse(value);
    if (tab === undefined) return undefined;
    const visitedAt = (value as Record<string, unknown>).visitedAt;
    return typeof visitedAt === "number" && Number.isFinite(visitedAt)
        ? { ...tab, visitedAt }
        : tab;
}

function recentTabDestinationParse(value: unknown): HappyAgentRecentTabMemory | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as Record<string, unknown>;
    const { groupId, type } = record;
    if (type === "artifact") {
        if (typeof record.artifactId !== "string" || record.artifactId.length === 0)
            return undefined;
        return { type, artifactId: record.artifactId as HappyAgentArtifactId };
    }
    if (typeof groupId !== "string" || groupId.length === 0) return undefined;
    if (type === "session") {
        if (typeof record.sessionId !== "string" || record.sessionId.length === 0) return undefined;
        return {
            type,
            groupId: groupId as HappyAgentGroupId,
            sessionId: record.sessionId as HappyAgentSessionId,
        };
    }
    if (type !== "file") return undefined;
    if (typeof record.path !== "string" || record.path.length === 0) return undefined;
    if (
        typeof record.fileKind !== "string" ||
        !FILE_KINDS.includes(record.fileKind as HappyAgentFileTabKind)
    )
        return undefined;
    return {
        type,
        groupId: groupId as HappyAgentGroupId,
        path: record.path,
        fileKind: record.fileKind as HappyAgentFileTabKind,
    };
}

function recentTabKey(tab: HappyAgentRecentTabMemory): string {
    switch (tab.type) {
        case "session":
            return `session\u0000${tab.groupId}\u0000${tab.sessionId}`;
        case "file":
            return `file\u0000${tab.groupId}\u0000${tab.path}`;
        case "artifact":
            return `artifact\u0000${tab.artifactId}`;
    }
}

function recentTabSame(left: HappyAgentRecentTabMemory, right: HappyAgentRecentTabMemory): boolean {
    if (recentTabKey(left) !== recentTabKey(right)) return false;
    if (left.type !== "file") return true;
    if (right.type !== "file") return false;
    return left.fileKind === right.fileKind;
}

function orderParse(value: unknown): { readonly [tabId: string]: string } | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const entries = Object.entries(value as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length > 0,
    );
    return entries.length === 0 ? undefined : Object.fromEntries(entries);
}

function panelParse(value: unknown): HappyAgentPanelMemory | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as Record<string, unknown>;
    const stored = record.active;
    const storedIndex =
        typeof stored === "object" &&
        stored !== null &&
        (stored as Record<string, unknown>).type === "browser" &&
        typeof (stored as Record<string, unknown>).index === "number"
            ? (stored as { index: number }).index
            : undefined;
    let activeIndex: number | undefined;
    const browsers: HappyAgentPanelBrowserMemory[] = [];
    // A page remembered without its agent and network has no network to load
    // from, so it is not brought back on some other one.
    for (const [index, entry] of (Array.isArray(record.browsers)
        ? record.browsers
        : []
    ).entries()) {
        if (typeof entry !== "object" || entry === null) continue;
        const browser = entry as Record<string, unknown>;
        if (typeof browser.url !== "string") continue;
        if (typeof browser.agentId !== "string" || browser.agentId.length === 0) continue;
        const local = browser.local === true;
        if (!local && (typeof browser.networkId !== "string" || browser.networkId.length === 0))
            continue;
        if (index === storedIndex) activeIndex = browsers.length;
        browsers.push({
            url: browser.url,
            label: typeof browser.label === "string" ? browser.label : browser.url,
            agentId: browser.agentId as HappyAgentSessionId,
            ...(local
                ? { local: true as const }
                : { networkId: browser.networkId as HappyAgentBrowserNetworkId }),
            ...(browser.placement === "main" ? { placement: "main" as const } : {}),
            ...(typeof browser.artifactId === "string" && browser.artifactId.length > 0
                ? { artifactId: browser.artifactId as HappyAgentArtifactId }
                : {}),
        });
    }
    const artifactView = panelArtifactParse(record.artifactView);
    const artifactTabs = (Array.isArray(record.artifactTabs) ? record.artifactTabs : []).flatMap(
        (entry) => {
            const artifact = panelArtifactParse(entry);
            return artifact ? [artifact] : [];
        },
    );
    const active: HappyAgentPanelViewMemory =
        activeIndex !== undefined
            ? { type: "browser", index: activeIndex }
            : artifactView !== undefined &&
                typeof stored === "object" &&
                stored !== null &&
                (stored as Record<string, unknown>).type === "artifact"
              ? { type: "artifact" }
              : { type: "activity" };
    const recent = (Array.isArray(record.recent) ? record.recent : []).flatMap(
        (entry): HappyAgentBrowserRecent[] => {
            if (typeof entry !== "object" || entry === null) return [];
            const page = entry as Record<string, unknown>;
            if (typeof page.url !== "string") return [];
            return [
                { url: page.url, label: typeof page.label === "string" ? page.label : page.url },
            ];
        },
    );
    const panel: HappyAgentPanelMemory = {
        open: record.open === true,
        browsers,
        active,
        ...(recent.length === 0 ? {} : { recent }),
        ...(artifactView === undefined ? {} : { artifactView }),
        ...(artifactTabs.length === 0 ? {} : { artifactTabs }),
    };
    return panelMemoryEmpty(panel) ? undefined : panel;
}

function panelArtifactParse(value: unknown): HappyAgentPanelArtifactMemory | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as Record<string, unknown>;
    if (typeof record.artifactId !== "string" || record.artifactId.length === 0) return undefined;
    const version =
        typeof record.version === "number" && Number.isInteger(record.version) && record.version > 0
            ? record.version
            : undefined;
    return {
        artifactId: record.artifactId as HappyAgentArtifactId,
        ...(version === undefined ? {} : { version }),
    };
}

/**
 * A closed panel with nothing in it is the default, and writing it down for
 * every group anyone ever opened would only grow the document.
 */
function panelMemoryEmpty(panel: HappyAgentPanelMemory): boolean {
    return (
        !panel.open &&
        panel.browsers.length === 0 &&
        !panel.recent?.length &&
        panel.artifactView === undefined &&
        !panel.artifactTabs?.length
    );
}

function teamProjectTabsParse(value: unknown): readonly HappyAgentTeamProjectTab[] {
    const tabs = new Map<string, HappyAgentTeamProjectTab>();
    for (const entry of Array.isArray(value) ? value.slice(-THREAD_TABS_LIMIT) : []) {
        const app = entry as Partial<HappyAgentProjectOverviewApp> | null;
        if (typeof entry === "string" && entry.length > 0) tabs.set(entry, entry);
        else if (
            (app?.kind === "artifact" || app?.kind === "task" || app?.kind === "space") &&
            typeof app.id === "string" &&
            app.id.length > 0
        ) {
            const kept = { kind: app.kind, id: app.id };
            tabs.set(projectOverviewAppTabId(kept), kept);
        }
    }
    return [...tabs.values()];
}

function groupParse(value: unknown): HappyAgentGroupTabMemory | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as Record<string, unknown>;
    const history = Array.isArray(record.history)
        ? record.history.filter((id): id is string => typeof id === "string")
        : [];
    const files = Array.isArray(record.files)
        ? record.files.flatMap((entry) => {
              const file = fileTabParse(entry);
              return file ? [file] : [];
          })
        : [];
    const activeTabId = typeof record.activeTabId === "string" ? record.activeTabId : undefined;
    const draft =
        typeof record.draft === "string" && record.draft.length > 0
            ? record.draft.slice(0, HAPPY_AGENT_GROUP_DRAFT_MAX_LENGTH)
            : undefined;
    const order = orderParse(record.order);
    const panel = panelParse(record.panel);
    const threadTabs = teamProjectTabsParse(record.threadTabs);
    if (
        history.length === 0 &&
        files.length === 0 &&
        draft === undefined &&
        order === undefined &&
        panel === undefined &&
        threadTabs.length === 0
    )
        return undefined;
    return {
        ...(activeTabId ? { activeTabId } : {}),
        history,
        files,
        ...(order === undefined ? {} : { order }),
        ...(panel === undefined ? {} : { panel }),
        ...(threadTabs.length === 0 ? {} : { threadTabs }),
        ...(draft === undefined ? {} : { draft }),
    };
}

/** True once nothing is left worth keeping a record of this group for. */
function groupEmpty(memory: HappyAgentGroupTabMemory): boolean {
    return (
        memory.history.length === 0 &&
        memory.files.length === 0 &&
        memory.draft === undefined &&
        memory.order === undefined &&
        memory.panel === undefined &&
        memory.threadTabs === undefined
    );
}

/**
 * Creates the memory a Happy Agent's surfaces share, hydrated from the host's storage
 * when it has one. Stored documents come from a previous version of this app and
 * from a file a reader can edit, so every field is parsed rather than trusted;
 * an unreadable document simply means nothing is remembered.
 */
export function happyAgentWorkspaceMemoryStoreCreate(
    persistence?: HappyAgentWorkspaceMemoryPersistence,
): HappyAgentWorkspaceMemoryStore {
    const groups = new Map<string, HappyAgentGroupTabMemory>();
    let recentTabs: readonly HappyAgentRecentTabMemory[] = [];
    const recentTabsListeners = new Set<() => void>();
    const recentTabsPublish = (next: readonly HappyAgentRecentTabMemory[]): void => {
        recentTabs = next;
        for (const listener of recentTabsListeners) listener();
    };
    let surfaceChatsShown: readonly string[] = [];
    let surfacesExpanded: readonly string[] = [];
    /** By window, least recently changed first, as `taskLayouts` is kept. */
    const taskLayouts = new Map<string, HappyAgentTaskLayout>();
    /** By draft, least recently changed first, as `quoteDrafts` is kept. */
    const quoteDrafts = new Map<string, readonly ComposerMessageQuote[]>();
    /** The same, for `carriedDrafts`, in the form the host's storage keeps. */
    const carriedDrafts = new Map<string, HappyAgentCarriedDraftMemory>();
    const stored = (() => {
        try {
            return persistence?.read();
        } catch {
            return undefined;
        }
    })();
    if (stored && typeof stored === "object") {
        const document = stored as HappyAgentWorkspaceMemoryDocument;
        const storedGroups = document.groups;
        if (storedGroups && typeof storedGroups === "object")
            for (const [groupId, value] of Object.entries(storedGroups)) {
                const group = groupParse(value);
                if (group) groups.set(groupId, group);
            }
        if (Array.isArray(document.recentTabs)) {
            const seen = new Set<string>();
            recentTabs = recentTabsBound(
                document.recentTabs.flatMap((value) => {
                    const tab = recentTabParse(value);
                    if (!tab) return [];
                    const key = recentTabKey(tab);
                    if (seen.has(key)) return [];
                    seen.add(key);
                    return [tab];
                }),
            );
        }
        surfaceChatsShown = storedKeysParse(document.surfaceChatsShown, SURFACE_CHATS_SHOWN_LIMIT);
        surfacesExpanded = storedKeysParse(document.surfacesExpanded, SURFACES_EXPANDED_LIMIT);
        for (const entry of Array.isArray(document.taskLayouts)
            ? document.taskLayouts.slice(-TASK_LAYOUTS_LIMIT)
            : []) {
            const agentId = (entry as Partial<HappyAgentTaskLayoutMemory> | null)?.agentId;
            if (typeof agentId !== "string" || agentId.length === 0) continue;
            const layout = happyAgentTaskLayoutParse(
                (entry as { readonly layout?: unknown }).layout,
                agentId as HappyAgentSessionId,
            );
            taskLayouts.delete(agentId);
            if (layout !== undefined) taskLayouts.set(agentId, layout);
        }
        for (const entry of Array.isArray(document.quoteDrafts)
            ? document.quoteDrafts.slice(-QUOTE_DRAFTS_LIMIT)
            : []) {
            const draftId = (entry as Partial<HappyAgentQuoteDraftMemory> | null)?.draftId;
            const quotes = (entry as Partial<HappyAgentQuoteDraftMemory> | null)?.quotes;
            if (typeof draftId !== "string" || draftId.length === 0 || !Array.isArray(quotes))
                continue;
            const parsed = quotes
                .flatMap((quote) => quoteParse(quote) ?? [])
                .slice(0, COMPOSER_QUOTE_MAX_COUNT);
            quoteDrafts.delete(draftId);
            if (parsed.length > 0) quoteDrafts.set(draftId, parsed);
        }
        for (const entry of Array.isArray(document.carriedDrafts)
            ? document.carriedDrafts.slice(-CARRIED_DRAFTS_LIMIT)
            : [])
            if (happyAgentCarriedDraftParse(entry)) carriedDrafts.set(entry.draftId, entry);
    }

    const flush = (): void => {
        if (!persistence) return;
        try {
            persistence.write({
                groups: Object.fromEntries(groups),
                recentTabs,
                ...(surfaceChatsShown.length === 0 ? {} : { surfaceChatsShown }),
                ...(surfacesExpanded.length === 0 ? {} : { surfacesExpanded }),
                ...(taskLayouts.size === 0
                    ? {}
                    : {
                          taskLayouts: [...taskLayouts].map(([agentId, layout]) => ({
                              agentId,
                              layout,
                          })),
                      }),
                ...(quoteDrafts.size === 0
                    ? {}
                    : {
                          quoteDrafts: [...quoteDrafts].map(([draftId, quotes]) => ({
                              draftId,
                              quotes,
                          })),
                      }),
                ...(carriedDrafts.size === 0 ? {} : { carriedDrafts: [...carriedDrafts.values()] }),
            });
        } catch {
            // Storage the host refused still keeps this client's memory alive.
        }
    };

    /** Applies one concern's change over whatever else the group remembers. */
    const merge = (groupId: HappyAgentGroupId, next: HappyAgentGroupTabMemory): void => {
        if (groupEmpty(next)) {
            if (!groups.delete(groupId)) return;
            flush();
            return;
        }
        groups.set(groupId, next);
        flush();
    };

    const groupOr = (groupId: HappyAgentGroupId): HappyAgentGroupTabMemory =>
        groups.get(groupId) ?? { history: [], files: [] };

    return {
        groupRead: (groupId) => groups.get(groupId),
        groupTabsWrite(groupId, tabs) {
            const previous = groupOr(groupId);
            merge(groupId, {
                ...previous,
                ...(tabs.activeTabId ? { activeTabId: tabs.activeTabId } : {}),
                history: tabs.history,
                files: tabs.files,
            });
        },
        groupOrderWrite(groupId, order) {
            const previous = groupOr(groupId);
            const { order: _dropped, ...rest } = previous;
            merge(
                groupId,
                Object.keys(order).length === 0 ? rest : { ...rest, order: { ...order } },
            );
        },
        groupPanelWrite(groupId, panel) {
            const previous = groupOr(groupId);
            const { panel: _dropped, ...rest } = previous;
            // The default arrangement is not worth a record: a panel nobody has
            // opened must not keep a group alive in this document.
            merge(groupId, panelMemoryEmpty(panel) ? rest : { ...rest, panel });
        },
        groupThreadTabsWrite(groupId, tabs) {
            const { threadTabs: _dropped, ...rest } = groupOr(groupId);
            merge(
                groupId,
                tabs.length === 0
                    ? rest
                    : { ...rest, threadTabs: tabs.slice(-THREAD_TABS_LIMIT) },
            );
        },
        groupForget(groupId) {
            const groupRemoved = groups.delete(groupId);
            const remainingTabs = recentTabs.filter(
                (tab) => tab.type === "artifact" || tab.groupId !== groupId,
            );
            if (!groupRemoved && remainingTabs.length === recentTabs.length) return;
            if (remainingTabs.length !== recentTabs.length) recentTabsPublish(remainingTabs);
            flush();
        },
        groupDraftWrite(groupId, draft) {
            const previous = groups.get(groupId);
            const next = draft.slice(0, HAPPY_AGENT_GROUP_DRAFT_MAX_LENGTH);
            if ((previous?.draft ?? "") === next) return;
            if (next.length === 0) {
                if (!previous) return;
                const { draft: _dropped, ...rest } = previous;
                // A group whose draft was the only thing worth remembering is
                // forgotten with it rather than left as an empty record.
                merge(groupId, rest);
                return;
            }
            merge(groupId, { ...groupOr(groupId), draft: next });
        },
        recentTabsRead: () => recentTabs,
        recentTabRemember(tab) {
            const key = recentTabKey(tab);
            const visitedAt = Date.now();
            const latest = recentTabs[0];
            // Coming back to the tab already on top only moves its time, and
            // only once a minute: the address is re-applied far more often than
            // anyone could read the difference.
            if (
                latest &&
                recentTabSame(latest, tab) &&
                visitedAt - (latest.visitedAt ?? 0) < RECENT_VISIT_REFRESH_MS
            )
                return;
            recentTabsPublish(
                recentTabsBound([
                    { ...tab, visitedAt },
                    ...recentTabs.filter((entry) => recentTabKey(entry) !== key),
                ]),
            );
            flush();
        },
        recentTabsSubscribe(listener) {
            recentTabsListeners.add(listener);
            return () => {
                recentTabsListeners.delete(listener);
            };
        },
        surfaceChatsShownRead: () => surfaceChatsShown,
        surfaceChatsShownWrite(surfaceIds) {
            surfaceChatsShown = [...new Set(surfaceIds)].slice(-SURFACE_CHATS_SHOWN_LIMIT);
            flush();
        },
        surfacesExpandedRead: () => surfacesExpanded,
        surfacesExpandedWrite(surfaceIds) {
            surfacesExpanded = [...new Set(surfaceIds)].slice(-SURFACES_EXPANDED_LIMIT);
            flush();
        },
        taskLayoutRead: (agentId) => taskLayouts.get(agentId),
        taskLayoutWrite(agentId, layout) {
            if (
                layout === taskLayouts.get(agentId) ||
                (layout === null && !taskLayouts.has(agentId))
            )
                return;
            taskLayouts.delete(agentId);
            if (layout !== null) taskLayouts.set(agentId, layout);
            for (const forgotten of [...taskLayouts.keys()].slice(0, -TASK_LAYOUTS_LIMIT))
                taskLayouts.delete(forgotten);
            flush();
        },
        quoteDraftRead: (draftId) => quoteDrafts.get(draftId),
        quoteDraftWrite(draftId, quotes) {
            if (quotes.length === 0 && !quoteDrafts.has(draftId)) return;
            quoteDrafts.delete(draftId);
            if (quotes.length > 0)
                quoteDrafts.set(draftId, quotes.slice(0, COMPOSER_QUOTE_MAX_COUNT));
            for (const forgotten of [...quoteDrafts.keys()].slice(0, -QUOTE_DRAFTS_LIMIT))
                quoteDrafts.delete(forgotten);
            flush();
        },
        carriedDraftRead: (draftId) =>
            happyAgentCarriedDraftParse(carriedDrafts.get(draftId))?.carried,
        carriedDraftWrite(draftId, carried) {
            const stored = carried && happyAgentCarriedDraftStore(draftId, carried);
            if (stored === undefined && !carriedDrafts.has(draftId)) return;
            carriedDrafts.delete(draftId);
            if (stored) carriedDrafts.set(draftId, stored);
            for (const forgotten of [...carriedDrafts.keys()].slice(0, -CARRIED_DRAFTS_LIMIT))
                carriedDrafts.delete(forgotten);
            flush();
        },
    };
}
