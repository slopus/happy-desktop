import { t } from "happy-desktop-i18n";
import {
    RouterProvider,
    createRootRouteWithContext,
    createRoute,
    createRouter,
    type ErrorComponentProps,
    Navigate,
    Outlet,
    redirect,
    type HistoryState,
    type RouterHistory,
    useLocation,
    useMatches,
    useNavigate,
    useParams,
    useRouteContext,
    useRouter,
} from "@tanstack/react-router";
import { happyAgentRouteVisit } from "./happyAgentLayoutRoute";
import { happyAgentHistoryCreate, type HappyAgentRouterHistory } from "./happyAgentHistory";
import type { HappyAgentChatWindow } from "./happyAgentChatWindow";
import {
    happyAgentRoutePageSame,
    happyAgentRoutePath,
    happyAgentProjectPageIdParse,
    happyAgentRoutePathParse,
    happyAgentRouteQuest,
    happyAgentRouteWithQuest,
    type HappyAgentQuestPlace,
    type HappyAgentRoute,
} from "./happyAgentRoute";
import {
    happyAgentBesideCreate,
    type HappyAgentBeside,
    type HappyAgentBesidePane,
} from "./happyAgentBeside";
import { useSyncExternalStore } from "react";
import { HappyAgentOnboardingBoundary } from "../components/HappyAgentOnboardingBoundary";
import {
    happyAgentAutomatonIdRead,
    happyAgentAutomatonLocation,
    happyAgentBotAttention,
    happyAgentFileLinkParse,
    happyAgentProviderAddPageOf,
    happyAgentComputerMonitorLinkParse,
    happyAgentComputerMonitorPageOf,
    happyAgentHandbookLinkParse,
    happyAgentSpaceLinkParse,
    happyAgentSidebarFolderKey,
    happyMessageLinkParse,
    happyAgentSpaceIdValid,
    happyAgentSidebarItemKeyRead,
    type HappyAgentPeekTarget,
    happyAgentSurfaceCatalogStoreNoop,
    formatHappyReferenceUrl,
    happyNetworkExplain,
    parseHappyUrl,
} from "happy-desktop-state";
import type {
    AppearanceStore,
    HappyAgentArtifactId,
    CommandPaletteStore,
    ExperimentsStore,
    ProjectsVisibilityStore,
    GptLiveStore,
    HappyAgentGroupId,
    UsageAnalyticsStore,
    KeepAwakeStore,
    StatusBarStore,
    DesktopNotificationsStore,
    HappyAgentFileTabKind,
    HappyAgentNavigationOrderStore,
    HappyAgentSidebarCollapseStore,
    HappyAgentSidebarItemKey,
    HappyAgentSidebarVisibilityStore,
    HappyAgentAttentionStore,
    HappyAgentClientToolsAllowedStore,
    HappyAgentSessionId,
    HappyAgentSessionLocation,
    HappyAgentSettingsStore,
    HappyAgentSurfaceCatalogSnapshot,
    HappyAgentSurfaceId,
    HappyAgentSurfaces,
    HappyAgentVaultItemId,
    TitleShimmerStore,
    HappyAgentWindowStore,
    FeedbackStore,
    HappyAgentWorkspaceStore,
    HappyMessagingChannelId,
    HappyMessagingMessageId,
    HappyMessagingSideStore,
    HappyMessagingSnapshot,
    HappyNetworkExplanation,
} from "happy-desktop-state";
import {
    Button,
    Modal,
    ModalOverlay,
    CloudServerAccessScreen,
    EmptyState,
    SplashScreen,
    ViewErrorFallback,
    WindowDragRegion,
    type BrowserContentRenderer,
    type HappyAgentLinkedSetting,
    type HtmlPreviewRenderer,
    type LivePerformanceStore,
    type ConsoleWatchStore,
    type MediaWindowOpener,
} from "happy-desktop-ui";
import { artifactBesideOpen } from "../artifactOpen";
import { WindowPlaceContext } from "../windowPlace";
import { happyNetworkPortalSignInOpen } from "../happyNetworkBrowser";
import { useFeatureAvailable } from "../featureAvailable";
import { messageReferenceEntities, messageReferenceSurfaceNames } from "../messageReferences";
import {
    AppHappyAgentView,
    fileTabKind,
    HappyAgentNotAvailablePage,
    happyAgentSignInEmpty,
    type AppBuildIdentity,
    type AppHappyAgentDirectoryStore,
    type AppHappyAgentAppVersions,
    type AppHappyAgentUpdate,
} from "../AppHappyAgentView";
import type { AppBugReportHost } from "../bugReport";
import type { CallMicrophoneAccess } from "../calls/callMedia";
import {
    AppHappyAgentSettingsView,
    type AppCloudWebSession,
    HAPPY_AGENT_SETTINGS_DEFAULT_CATEGORY,
    happyAgentSettingsCategoryExists,
    happyAgentSettingsPageOpen,
    happyAgentSettingsSectionOf,
    HAPPY_AGENT_SETTINGS_MOVED_CATEGORIES,
    type AppHappyAgentDaemonStore,
    type AppHappyAgentDebugStore,
    type AppHappyAgentProfilerStore,
} from "../views/AppHappyAgentSettingsView";
import type {
    AppHappyAgentOutageStore,
    AppHappyAgentReleaseNotesStore,
    AppHappyAgentUpdateStore,
} from "../agentUpdate";
import type { AppSidebarAnnouncementStore } from "../sidebarAnnouncement";

/**
 * Everything the local route tree needs that the URL does not address: the
 * directory of Happy Agents this window can work in — each carrying its own connection,
 * workspace, host, clock, and model catalog — the window's own preferences, and
 * the appearance selection. It is the local counterpart of `AppRouterContext`
 * and is supplied to `RouterProvider` once the directory exists, so the router
 * can be constructed before any Happy Agent connects.
 */
export interface HappyAgentRouterContext {
    /** The Happy Cloud session on the open server; see `AppCloudWebSession`. */
    readonly cloudWebSession?: AppCloudWebSession;

    /** This router fills the pane beside the window's own, so its view draws the content alone. */
    readonly beside?: boolean;

    /** A remote daemon uses its own setup inside this connection's router. */
    readonly connectionOnboarding?: boolean;
    /** Native Chromium guest renderer, present only in packaged Electron. */
    readonly browserContent?: BrowserContentRenderer;
    /**
     * Forgets every cookie, sign-in and stored page of the person's own
     * browser profile, where web links opened from Happy load. Present only in
     * a host that keeps one.
     */
    readonly browserDataClear?: () => Promise<void>;
    /** Renders one HTML workspace file as a page, in a host that has an engine. */
    readonly htmlPreview?: HtmlPreviewRenderer;
    /** The host's isolated guest for an HTML artifact served as a site. */
    readonly artifactPage?: HtmlPreviewRenderer;
    /**
     * Shows one workspace picture or recording in a window outside this one.
     * Present only in a shell that has separate windows to open, which is
     * packaged Electron.
     */
    readonly mediaWindow?: MediaWindowOpener;
    /**
     * Opens one web address in the machine's own browser rather than in an
     * embedded tab. Present only in a shell that can ask its host to, which is
     * packaged Electron; a browser tab opens links its own way.
     */
    readonly externalLinkOpen?: (url: string) => void;
    readonly debug?: AppHappyAgentDebugStore;
    /** Live renderer diagnostics, present only in an explicitly debug-launched desktop window. */
    readonly performance?: LivePerformanceStore;
    /** The console mark and its switch; absent from production builds. */
    readonly consoleWatch?: ConsoleWatchStore;
    readonly daemon?: AppHappyAgentDaemonStore;
    /**
     * Set on a server other than the one `daemon` runs: Settings then lists that
     * agent as this computer's, beside the server's own version.
     */
    readonly daemonElsewhere?: boolean;
    /** The local Happy Agent update card, beside `daemon` and only with it. */
    readonly agentUpdate?: AppHappyAgentUpdateStore;
    readonly agentReleaseNotes?: AppHappyAgentReleaseNotesStore;
    /** The local Happy Agent's outage, beside `daemon` and only with it. */
    readonly agentOutage?: AppHappyAgentOutageStore;
    /** News on the sidebar footer's row, on every server's surface. */
    readonly sidebarAnnouncement?: AppSidebarAnnouncementStore;
    readonly profiler?: AppHappyAgentProfilerStore;
    readonly happyAgents: AppHappyAgentDirectoryStore;
    /** Present in a window that shows one conversation and nothing else. */
    readonly chatWindow?: HappyAgentChatWindow;
    /**
     * Opens a conversation, by its route path, in a window of its own. Present
     * only in a shell with such windows, and only in its main window.
     */
    readonly chatWindowOpen?: (path: string) => void;
    /** This build's development identity; absent in the packaged product. */
    readonly buildIdentity?: AppBuildIdentity;
    /** What the host knows about this app, for a bug report's context line. */
    readonly bugReportHost?: AppBugReportHost;
    /** The report to the Happy team this window is writing. */
    readonly feedback?: FeedbackStore;
    readonly appearance: AppearanceStore;
    /** The window's own local preferences: default model, effort, and permissions. */
    readonly settings: HappyAgentSettingsStore;
    /**
     * Where this window remembers the order the reader arranged the sidebar's
     * pinned rows in. Absent in a host that keeps no such record, which leaves
     * the rows in the order the window offers them.
     */
    readonly navigationOrder?: HappyAgentNavigationOrderStore;
    /**
     * Where this window remembers which sidebar rows the reader folded shut.
     * Absent in a host that keeps no such record, which leaves every row open.
     */
    readonly sidebarCollapse?: HappyAgentSidebarCollapseStore;
    /**
     * Which bots the reader muted or hid, and when each connection chimes:
     * each connection's own user settings for the reader, in one window store
     * shared by every connection. Absent in a host that keeps no such record,
     * which offers none of those controls.
     */
    readonly attention?: HappyAgentAttentionStore;
    /** What agents may always do in this app, for Settings. Absent in a host that offers them no tools. */
    readonly clientToolsAllowed?: HappyAgentClientToolsAllowedStore;
    /** Whether this window's left side is folded away; shared by every connection. */
    readonly sidebarVisibility?: HappyAgentSidebarVisibilityStore;
    /**
     * Whether this window offers the features that are not finished yet. Absent
     * in a host that remembers no such choice, which withholds them.
     */
    readonly experiments?: ExperimentsStore;
    /**
     * Whether the sidebar leaves the Projects sections out, for every
     * connection. Absent in a host that remembers no such choice, which shows them.
     */
    readonly projectsVisibility?: ProjectsVisibilityStore;
    /** Whether this window sends product analytics events. Absent where it sends none. */
    readonly usageAnalytics?: UsageAnalyticsStore;
    /** Window-owned GPT-Live opt-in; unrelated to coding-provider settings. */
    readonly gptLive?: GptLiveStore;
    /**
     * Whether this computer is held out of sleep, and the choice behind it.
     * Absent in a host that cannot hold the machine awake, which leaves the
     * footer without the control rather than with one wired to nothing.
     */
    readonly keepAwake?: KeepAwakeStore;
    /** The shell's leave for a voice call to use the microphone; absent in the browser. */
    readonly callMicrophone?: CallMicrophoneAccess;
    /** Which optional controls the sidebar's status bar shows. */
    readonly statusBar?: StatusBarStore;
    /** The window's Dock badge and subtask dot switches. */
    readonly notifications?: DesktopNotificationsStore;
    /** Window-local preference for animated activity titles. */
    readonly titleShimmer?: TitleShimmerStore;
    /**
     * What the window's command palette is showing and asking. Absent in a host
     * that offers no palette, which leaves Command-K unbound.
     */
    readonly commandPalette?: CommandPaletteStore;
    /**
     * Which shell hosts this router. The Electron window has no native title bar,
     * so the workspace draws the traffic-light inset and drag lanes itself; the
     * browser development mode renders ordinary web chrome.
     */
    readonly platform?: "desktop" | "web";
    /**
     * The window's own chrome state. Full screen takes the native controls away,
     * so the inset the workspace reserves for them has to follow the window
     * rather than the platform.
     */
    readonly windowState?: HappyAgentWindowStore;
    /** Desktop-shell update state; absent when this route tree runs as plain web UI. */
    readonly update?: AppHappyAgentUpdate;
    readonly onUpdateApply?: () => void;
    /** The renderer and native app versions, for Settings; absent outside the desktop shell. */
    readonly appVersions?: AppHappyAgentAppVersions;
}

/** A server this device could not get through to, explained by what the network probe found. */
function HappyAgentUnreachable(props: {
    readonly explanation: HappyNetworkExplanation;
    readonly onRetry?: () => void;
}) {
    const { explanation } = props;
    return (
        <>
            <WindowDragRegion />
            <EmptyState
                data-testid="happy-agent-unreachable"
                description={explanation.message}
                icon="shield"
                size="panel"
                title={explanation.title}
                {...(props.onRetry
                    ? { action: { label: t().common.action.tryAgain, onClick: props.onRetry } }
                    : {})}
                {...(explanation.portalSignIn
                    ? {
                          secondaryAction: {
                              label: t().app.network.portalSignIn,
                              onClick: happyNetworkPortalSignInOpen,
                          },
                      }
                    : {})}
            />
        </>
    );
}

const rootRoute = createRootRouteWithContext<HappyAgentRouterContext>()({
    component: HappyAgentRoot,
});

function HappyAgentRoot() {
    const context = useRouteContext({ strict: false }) as HappyAgentRouterContext;
    if (!context.happyAgents) return null;
    return <HappyAgentRootContent context={context} />;
}

function PhoneNotificationLinkNotice() {
    const store = useRouter().history.phoneNotificationLink;
    if (!useSyncExternalStore(store.subscribe, store.get, store.get)) return null;
    return (
        <ModalOverlay onDismiss={store.noticeDismiss} onEscape={store.noticeDismiss}>
            <Modal
                title={t().app.settings.categories.sharing.label}
                onClose={store.noticeDismiss}
                size="small"
                footer={
                    <Button onClick={store.noticeDismiss} variant="primary">
                        {t().common.action.close}
                    </Button>
                }
            >
                {t().app.links.phoneNotifications}
            </Modal>
        </ModalOverlay>
    );
}

function HappyAgentRootContent({ context }: { readonly context: HappyAgentRouterContext }) {
    const directory = useSyncExternalStore(
        context.happyAgents.subscribe,
        context.happyAgents.get,
        context.happyAgents.get,
    );
    const appearance = useSyncExternalStore(
        context.appearance.subscribe,
        context.appearance.get,
        context.appearance.get,
    );
    const entry = directory.happyAgents[0];
    // Sessions survive reconnects. Only the first connection gets a splash;
    // an already materialized workspace must keep its mounted UI and drafts.
    const setup = entry?.setup;
    const outlet = (
        <>
            <Outlet />
            <PhoneNotificationLinkNotice />
        </>
    );
    if (!context.connectionOnboarding) return outlet;
    // A server whose sign-in ended shows nothing but the way back in, even
    // while the session it ended is still being taken down.
    const signIn = entry?.signIn;
    const signInEmpty = signIn ? happyAgentSignInEmpty(signIn) : undefined;
    // While the browser is open the one act is stopping that sign-in.
    const signInAct =
        signIn?.phase === "browser"
            ? context.happyAgents.happyAgentSignInCancel
            : context.happyAgents.happyAgentSignIn;
    // A Happy Cloud server that is not letting its member in says why, in its
    // place, whatever else it has: the sign-in holds, and the directory asks
    // the server again until it lets them in.
    const access = entry?.access;
    // A server that wants a sign-in before its first workspace has nothing to
    // show but the way in, so the window says that rather than waiting. A
    // sign-in that ended comes before a waitlist or a ban: without it the
    // server can't be asked again, nor say it lets its member in.
    const content =
        entry && access && !signInEmpty ? (
            <CloudServerAccessScreen
                access={access.state}
                appearance={appearance.mode}
                {...(context.externalLinkOpen ? { onExternalOpen: context.externalLinkOpen } : {})}
            />
        ) : entry && signInEmpty ? (
            <>
                <WindowDragRegion />
                <EmptyState
                    data-testid="happy-agent-sign-in"
                    description={signInEmpty.description}
                    icon={signInEmpty.icon}
                    size="panel"
                    title={signInEmpty.title}
                    {...(signInEmpty.actionLabel && signInAct
                        ? {
                              action: {
                                  label: signInEmpty.actionLabel,
                                  onClick: () => signInAct(entry.id),
                              },
                          }
                        : {})}
                />
            </>
        ) : entry?.session ? (
            outlet
        ) : entry?.status === "error" &&
          (entry.remoteId !== undefined || entry.webOrigin !== undefined) ? (
            // A server that failed before its first workspace says so in words
            // and offers the one thing to do; what failed is not news to a person.
            // It is this device's network that failed, never the server.
            <HappyAgentUnreachable
                explanation={happyNetworkExplain(
                    entry.network,
                    entry.happyCloud ? "Happy Cloud" : entry.label,
                )}
                {...(context.happyAgents.happyAgentReset
                    ? { onRetry: () => context.happyAgents.happyAgentReset?.(entry.id) }
                    : {})}
            />
        ) : (
            <SplashScreen
                note={
                    entry?.message ??
                    t().app.network.connectingTo({ name: entry?.label ?? "Happy Agent" })
                }
            />
        );
    if (!setup || signInEmpty || access) return content;
    return (
        <HappyAgentOnboardingBoundary
            store={setup.onboarding}
            welcome={setup.welcome}
            appearance={context.appearance}
            profile={setup.profile}
            clock={setup.clock}
            online={entry?.status === "connected"}
            {...(entry ? { serverLabel: entry.label } : {})}
            // The new member has no ID of their own yet, so the server's picks
            // their placeholder, and it holds still while they type.
            placeholderSeed={entry?.remoteId ?? entry?.id ?? "happy-agent"}
            onRetry={setup.retry}
            {...(setup.cloudProviders ? { cloudProviders: setup.cloudProviders } : {})}
            {...(setup.plugins ? { plugins: setup.plugins } : {})}
            {...(setup.payments ? { payments: setup.payments } : {})}
            {...(setup.providers ? { providers: setup.providers } : {})}
            {...(context.externalLinkOpen ? { onExternalOpen: context.externalLinkOpen } : {})}
        >
            {content}
        </HappyAgentOnboardingBoundary>
    );
}

/**
 * The Happy Agent a bare address lands on: the first one in the window, which is the
 * machine this window runs on. The default is read rather than written down so
 * this file never names one Happy Agent as special.
 */
function happyAgentDefaultId(context: HappyAgentRouterContext | undefined): string {
    return context?.happyAgents?.get().happyAgents[0]?.id ?? "local";
}

/**
 * Redirects to one machine's list. The router helper's generic path type does not
 * retain this locally assembled tree, so `happyAgentRouterCreate` checks the path here.
 */
function happyAgentListRedirect(happyAgentId: string): never {
    throw redirect({ params: { happyAgentId }, replace: true, to: "/chats/$happyAgentId" });
}

/** The addressed Happy Agent's workspace store, absent while that Happy Agent is not connected. */
function happyAgentWorkspace(
    context: HappyAgentRouterContext,
    happyAgentId: string,
): HappyAgentWorkspaceStore | undefined {
    context.happyAgents.happyAgentActivate(happyAgentId);
    return context.happyAgents
        .get()
        .happyAgents.find((happyAgent) => happyAgent.id === happyAgentId)?.session?.workspace;
}

/** Whether a Happy Agent is a Happy Cloud server, which has vaults and no Surfaces. */
function happyAgentCloud(
    context: HappyAgentRouterContext,
    happyAgentId: string | undefined,
): boolean {
    return (
        context.happyAgents.get().happyAgents.find((happyAgent) => happyAgent.id === happyAgentId)
            ?.happyCloud === true
    );
}

/** One machine's Surfaces, once it has stores to answer through. */
function happyAgentSurfaces(
    context: HappyAgentRouterContext,
    happyAgentId: string,
): HappyAgentSurfaces | undefined {
    return context.happyAgents
        .get()
        .happyAgents.find((happyAgent) => happyAgent.id === happyAgentId)?.session?.surfaces;
}

const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    beforeLoad: ({ context }) => happyAgentListRedirect(happyAgentDefaultId(context)),
});

const chatsRootRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/chats",
    beforeLoad: ({ context }) => happyAgentListRedirect(happyAgentDefaultId(context)),
});

/**
 * The workspace layout is pathless so the shell, session list, and open
 * transcript keep one instance while the addressed machine and conversation
 * change underneath them. Every address that shows the window — a chat, the
 * inbox, the artifacts, a Surface, a new bot or task, the workbench — sits
 * under it, so moving between them changes only the content region and never
 * remounts the sidebar, its scroll, or its folds.
 */
const workspaceRoute = createRoute({
    component: HappyAgentWorkspaceLayout,
    getParentRoute: () => rootRoute,
    id: "_workspace",
});

/**
 * Addressing one Happy Agent without a conversation releases whichever one was open in
 * it. Materialization is a store concern applied on navigation; the URL alone
 * says which Happy Agent and which conversation that is.
 */
const chatsIndexRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        happyAgentWorkspace(context, params.happyAgentId)?.conversationClose();
    },
    path: "/chats/$happyAgentId",
});

/**
 * Addressing a project or worktree without one of its sessions: the group's tabs
 * are on screen but no session is open, so any previous one is released.
 */
const groupRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        happyAgentWorkspace(context, params.happyAgentId)?.groupOpen(
            params.groupId as HappyAgentGroupId,
        );
    },
    path: "/chats/$happyAgentId/$groupId",
});

/** One of a project's own pages: the project is open, and none of its conversations. */
const projectPageRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        const { happyAgentId, groupId } = params;
        const page = happyAgentProjectPageIdParse(params.pageId);
        if (page === undefined)
            throw redirect({
                params: { groupId, happyAgentId },
                replace: true,
                to: "/chats/$happyAgentId/$groupId",
            });
        happyAgentWorkspace(context, happyAgentId)?.groupOpen(groupId as HappyAgentGroupId, {
            page,
        });
    },
    path: "/chats/$happyAgentId/$groupId/page/$pageId",
});

/** Addressing one session materializes it, releasing the previous one. */
const chatRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        const groupId = params.groupId as HappyAgentGroupId;
        happyAgentWorkspace(context, params.happyAgentId)?.conversationOpen(
            params.chatId as HappyAgentSessionId,
            groupId,
        );
    },
    path: "/chats/$happyAgentId/$groupId/$chatId",
});

/** A file presentation carried explicitly by its durable address. */
function happyAgentFileTabKindParse(value: string): HappyAgentFileTabKind | undefined {
    return value === "file" || value === "diff" || value === "media" || value === "document"
        ? value
        : undefined;
}

/** A file opened over an empty workspace, with no session behind it. */
const groupFileRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        const groupId = params.groupId as HappyAgentGroupId;
        const workspace = happyAgentWorkspace(context, params.happyAgentId);
        const fileKind = happyAgentFileTabKindParse(params.fileKind);
        if (!fileKind)
            throw redirect({
                params: { groupId, happyAgentId: params.happyAgentId },
                replace: true,
                to: "/chats/$happyAgentId/$groupId",
            });
        workspace?.groupOpen(groupId);
        workspace?.filePreview(groupId, params.filePath, fileKind);
    },
    path: "/chats/$happyAgentId/$groupId/file/$fileKind/$filePath",
});

/** A file opened over one addressed session in its workspace. */
const chatFileRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        const groupId = params.groupId as HappyAgentGroupId;
        const workspace = happyAgentWorkspace(context, params.happyAgentId);
        const fileKind = happyAgentFileTabKindParse(params.fileKind);
        if (!fileKind)
            throw redirect({
                params: {
                    chatId: params.chatId,
                    groupId,
                    happyAgentId: params.happyAgentId,
                },
                replace: true,
                to: "/chats/$happyAgentId/$groupId/$chatId",
            });
        // A cloud task shows a file one way: as a shared tab beside its chat.
        // The address then goes back to the chat rather than naming the file.
        if (
            workspace?.taskFileOpen(
                params.chatId as HappyAgentSessionId,
                groupId,
                params.filePath,
                fileKind,
            )
        )
            throw redirect({
                params: { chatId: params.chatId, groupId, happyAgentId: params.happyAgentId },
                replace: true,
                to: "/chats/$happyAgentId/$groupId/$chatId",
            });
        workspace?.conversationOpen(params.chatId as HappyAgentSessionId, groupId);
        workspace?.filePreview(groupId, params.filePath, fileKind);
    },
    path: "/chats/$happyAgentId/$groupId/$chatId/file/$fileKind/$filePath",
});

/**
 * Where a new bot is named on one machine. Arriving materializes the draft — a
 * name written on a previous visit is offered back, because the store keeps it
 * until the bot is actually made — and the surface then holds the whole content
 * region until the reader goes somewhere else or the new bot takes them there.
 */
const botCreateRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        happyAgentWorkspace(context, params.happyAgentId)?.botCreateOpen();
    },
    path: "/bots/new/$happyAgentId",
});

/**
 * Where a new task is made on one machine. Arriving materializes the draft, as
 * the bot route does, and the surface holds the content region until the
 * reader goes elsewhere or the new task takes them there.
 */
const taskCreateRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        happyAgentWorkspace(context, params.happyAgentId)?.taskCreateOpen();
    },
    path: "/tasks/new/$happyAgentId",
});

/**
 * Where a bug report is made on one machine: the task route's surface with
 * the bug report's own draft, so the ordinary new-task draft is left as it was.
 */
const bugReportCreateRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        happyAgentWorkspace(context, params.happyAgentId)?.bugReportCreateOpen();
    },
    path: "/bug-reports/new/$happyAgentId",
});

/**
 * One machine's inbox of agent questions. The Happy Agent is in the address because the
 * queue is that machine's — its agents are the ones waiting — so the window's
 * back and forward move between machines' inboxes rather than between two views
 * of one ambiguous list.
 */
const spacesRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/spaces/$happyAgentId",
});
const spaceRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/spaces/$happyAgentId/$spaceId",
});
const spacePreviewRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/spaces/$happyAgentId/$spaceId/preview",
});

function happyAgentRouterSpaceOpen(
    router: HappyAgentRouter,
    happyAgentId: string,
    spaceId: string,
    preview: boolean,
) {
    const spaces = router.options.context?.happyAgents
        ?.get()
        .happyAgents.find((entry) => entry.id === happyAgentId)
        ?.session?.spaces?.();
    if (!spaces || !happyAgentSpaceIdValid(spaceId)) return;
    spaces.shortcutOpen(spaceId, preview);
    void router.navigate(spaceTo(happyAgentId, spaceId, preview));
}

function spaceTo(happyAgentId: string, spaceId: string, preview: boolean) {
    const params = { happyAgentId, spaceId };
    return preview
        ? { to: "/spaces/$happyAgentId/$spaceId/preview" as const, params }
        : { to: "/spaces/$happyAgentId/$spaceId" as const, params };
}

const inboxRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/inbox/$happyAgentId",
});

/**
 * One machine's published artifacts. The Happy Agent is in the address because
 * the catalog is that machine's, the way its inbox is.
 */
const artifactsRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/artifacts/$happyAgentId",
});

/**
 * One machine's feed for the reader. The Happy Agent is in the address because
 * what happened is that machine's news, the way its artifacts are.
 */
const feedRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/feed/$happyAgentId",
});

/**
 * One person's profile on a Happy Cloud server. The server is in the address
 * because the person is one of its members.
 */
const userProfileRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/people/$happyAgentId/$userId",
});

/** Every quest agents made on a Happy Cloud server. */
const questsRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/quests/$happyAgentId",
});

/**
 * The quest window over a page: which quest, mission, task or post it shows is
 * the rest of the address. It draws nothing here, so the page under it stays
 * mounted, with its scroll and folds, while the window opens, moves and closes.
 */
const QUEST_OVER = "quest/$";
const questsQuestRoute = createRoute({ getParentRoute: () => questsRoute, path: QUEST_OVER });
const chatQuestRoute = createRoute({ getParentRoute: () => chatRoute, path: QUEST_OVER });
const groupFileQuestRoute = createRoute({ getParentRoute: () => groupFileRoute, path: QUEST_OVER });
const chatFileQuestRoute = createRoute({ getParentRoute: () => chatFileRoute, path: QUEST_OVER });
const channelQuestRoute = createRoute({
    getParentRoute: () => messagingChannelRoute,
    path: QUEST_OVER,
});

/** A link's page on one of a Happy Cloud server's computers. */
const computerLinkRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/computer-links/$happyAgentId/$computerId/$address",
});

/**
 * Where a machine's plugins used to be addressed. Plugins live in Settings
 * now, so an old address lands on the same page there.
 */
const pluginsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/plugins/$happyAgentId",
    beforeLoad: () => {
        throw redirect({ params: { section: "plugins" }, replace: true, to: "/settings/$section" });
    },
});
const pluginRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/plugins/$happyAgentId/$pluginId",
    beforeLoad: ({ params }) => {
        throw redirect({
            params: { pluginId: params.pluginId },
            replace: true,
            to: "/settings/plugins/$pluginId",
        });
    },
});

/** The pipelines a Happy Cloud server runs. */
const pipelinesRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/pipelines/$happyAgentId",
});

/** One pipeline on the server that runs it. */
const pipelineRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/pipelines/$happyAgentId/$pipelineId",
});

/** The server's handbook, a page of the window: its home. */
const handbookRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/handbook/$happyAgentId",
});

/** One page of the handbook; each page opened is a step Back returns from. */
const handbookItemRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/handbook/$happyAgentId/$itemId",
});

/** What the server's memory holds, read only: its graph and its tables. */
const memoryRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/memory/$happyAgentId",
});

/** The memory viewer with one entity selected. */
const memoryEntityRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/memory/$happyAgentId/$entityId",
});

/**
 * Every vault on the server the reader can see, in one page, on the first one
 * listed. Arriving shows that one's root, as opening a vault does, so Back from
 * a folder opened here comes out at the root rather than still inside it.
 */
const filesRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        const surfaces = happyAgentSurfaces(context, params.happyAgentId);
        const first = surfaces?.files().get().vaults[0];
        if (first) surfaces!.vault(first.surface.id).folderOpen(null);
    },
    path: "/files/$happyAgentId",
});

/**
 * The Files page with one vault open at its root. Arriving shows the root in
 * the vault's store, so Back from a folder or a file comes out here.
 */
const filesVaultRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        happyAgentSurfaces(context, params.happyAgentId)
            ?.vault(params.surfaceId as HappyAgentSurfaceId)
            .folderOpen(null);
    },
    path: "/files/$happyAgentId/$surfaceId",
});

/**
 * The Files page with one vault open on a folder or a file in it. Arriving
 * opens it in the vault's store, waiting for the vault's tree if it has not
 * been read; so going into folders and opening files are steps Back and
 * Forward walk.
 */
const filesItemRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        happyAgentSurfaces(context, params.happyAgentId)
            ?.vault(params.surfaceId as HappyAgentSurfaceId)
            .itemOpen(params.itemId as HappyAgentVaultItemId);
    },
    path: "/files/$happyAgentId/$surfaceId/$itemId",
});

/** Where the server on screen shows its handbook, or one page of it. */
function handbookRedirect(context: HappyAgentRouterContext | undefined, itemId?: string): never {
    const happyAgentId =
        context?.happyAgents?.get().activeHappyAgentId ?? happyAgentDefaultId(context);
    throw itemId === undefined
        ? redirect({ params: { happyAgentId }, replace: true, to: "/handbook/$happyAgentId" })
        : redirect({
              params: { happyAgentId, itemId },
              replace: true,
              to: "/handbook/$happyAgentId/$itemId",
          });
}

/** One run of a pipeline, live, on the server that runs it. */
const pipelineRunRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/pipeline-runs/$happyAgentId/$runId",
});

/** Every automation on a Happy Cloud server. */
const automationsRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/automata/$happyAgentId",
});

/** Every widget on a Happy Cloud server. */
const widgetsRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/widgets/$happyAgentId",
});

/** The Widgets page with one widget brought into view, as a sidebar card opens it. */
const widgetRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/widgets/$happyAgentId/$widgetId",
});

/**
 * One automaton on the Happy Cloud server that keeps it: its canvas, and its
 * chat beside it. The chat is its root agent's ordinary conversation, opened
 * as any other is, so arriving opens that conversation; a reader who has gone
 * elsewhere by the time the automaton is found stays there.
 */
const automatonRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: async ({ abortController, context, params }) => {
        const workspace = happyAgentWorkspace(context, params.happyAgentId);
        const automatonId = happyAgentAutomatonIdRead(params.automatonId);
        const session = context.happyAgents
            .get()
            .happyAgents.find((happyAgent) => happyAgent.id === params.happyAgentId)?.session;
        const automata = session?.automata?.();
        if (!workspace || !automata || automatonId === undefined) return;
        // One that is gone, or not the reader's, says so on its page.
        const automaton = await automata
            .list()
            .automatonFind(automatonId, abortController.signal)
            .catch(() => null);
        if (automaton === null || abortController.signal.aborted) return;
        const location = happyAgentAutomatonLocation(automaton);
        workspace.conversationOpen(location.sessionId, location.groupId);
    },
    path: "/automata/$happyAgentId/$automatonId",
});

/** One artifact open in the viewer, on the machine that keeps it. */
const artifactRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/artifacts/$happyAgentId/$artifactId",
});

/**
 * One shared Surface — a chat, a vault, or a type this build cannot show — on
 * the machine that keeps it. The Happy Agent is in the address because the Surface
 * is that machine's, the way its artifacts are.
 */
const messagingChannelRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/messaging/$happyAgentId/$channelId",
});

/** Opening a vault is seeing what is new in it. */
function vaultSeen(context: HappyAgentRouterContext, happyAgentId: string, vaultId: string): void {
    context.happyAgents
        .get()
        .happyAgents.find((happyAgent) => happyAgent.id === happyAgentId)
        ?.session?.feed?.subjectSeen({ type: "vault", id: vaultId });
}

/**
 * One vault on a Happy Cloud server, as its own tab. Arriving shows its root
 * in the vault's store, so Back from a folder or a file comes out here.
 */
const vaultRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        vaultSeen(context, params.happyAgentId, params.vaultId);
        happyAgentSurfaces(context, params.happyAgentId)
            ?.vault(params.vaultId as HappyAgentSurfaceId)
            .folderOpen(null);
    },
    path: "/vaults/$happyAgentId/$vaultId",
});

/** A vault's tab on a folder or a file in it, waiting for its tree if it has not been read. */
const vaultItemRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    loader: ({ context, params }) => {
        vaultSeen(context, params.happyAgentId, params.vaultId);
        happyAgentSurfaces(context, params.happyAgentId)
            ?.vault(params.vaultId as HappyAgentSurfaceId)
            .itemOpen(params.itemId as HappyAgentVaultItemId);
    },
    path: "/vaults/$happyAgentId/$vaultId/$itemId",
});

const surfaceRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    // Opening a Surface is seeing what is new in it.
    loader: ({ context, params }) => {
        const entry = context.happyAgents
            .get()
            .happyAgents.find((happyAgent) => happyAgent.id === params.happyAgentId);
        // On Happy Cloud this is an older address, and what it leaves for is what is seen.
        if (entry?.happyCloud !== true)
            entry?.session?.feed?.subjectSeen({ type: "surface", id: params.surfaceId });
    },
    path: "/surfaces/$happyAgentId/$surfaceId",
});

/**
 * A Surface with its shared chat open beside it. The chat is an ordinary
 * conversation, so the address names it, as a chat's own address does — but
 * only the Surface says which conversation that is. Arriving asks the Surface
 * for its chat, which is also what makes its workspace, listed nowhere, known
 * on a window that starts here; the conversation the Surface answers with is
 * the one opened, and an address naming any other is replaced by it.
 *
 * It renders nothing of its own: the Surface's window stays mounted while the
 * chat opens and closes beside it, so the page keeps its scroll, caret, and
 * edit, and the sidebar its own.
 */
const surfaceChatRoute = createRoute({
    getParentRoute: () => surfaceRoute,
    loader: async ({ abortController, context, params }) => {
        const workspace = happyAgentWorkspace(context, params.happyAgentId);
        const surfaces = happyAgentSurfaces(context, params.happyAgentId);
        if (!workspace || !surfaces) return;
        // A chat that cannot be opened says why in its panel; nothing opens.
        const location = await surfaces
            .catalog()
            .chatOpen(params.surfaceId as HappyAgentSurfaceId)
            .catch(() => undefined);
        // A reader who has gone elsewhere meanwhile stays there.
        if (location === undefined || abortController.signal.aborted) return;
        if (location.sessionId !== params.chatAgentId || location.groupId !== params.chatGroupId)
            throw redirect({
                params: {
                    chatAgentId: location.sessionId,
                    chatGroupId: location.groupId,
                    happyAgentId: params.happyAgentId,
                    surfaceId: params.surfaceId,
                },
                replace: true,
                to: "/surfaces/$happyAgentId/$surfaceId/chat/$chatGroupId/$chatAgentId",
            });
        workspace.conversationOpen(location.sessionId, location.groupId);
    },
    path: "chat/$chatGroupId/$chatAgentId",
});

/**
 * The component workbench, addressed without a Happy Agent because it renders component
 * pages rather than anything a machine holds. The route is registered only in a
 * development build, which is also the only build whose sidebar offers it.
 */
const blueprintRoute = createRoute({
    getParentRoute: () => workspaceRoute,
    path: "/blueprint",
});

/** Every setting in one list, with its search: where Settings opens. */
const settingsIndexRoute = createRoute({
    component: HappyAgentSettingsRoute,
    getParentRoute: () => rootRoute,
    path: "/settings",
});

/**
 * One settings category, addressed the same way a conversation is: the URL names
 * which category is open, so the window's back/forward and its permanent category
 * column agree without a second selection living in a store.
 */
const settingsSectionRoute = createRoute({
    component: HappyAgentSettingsRoute,
    getParentRoute: () => rootRoute,
    path: "/settings/$section",
    beforeLoad: ({ context, params }) => {
        // The handbook was a category of Settings; it is a page of the window now.
        if (params.section === "handbook") handbookRedirect(context);
        const moved = HAPPY_AGENT_SETTINGS_MOVED_CATEGORIES[params.section];
        if (moved !== undefined)
            throw redirect({ params: { section: moved }, replace: true, to: "/settings/$section" });
        if (!happyAgentSettingsCategoryExists(params.section))
            throw redirect({
                params: { section: HAPPY_AGENT_SETTINGS_DEFAULT_CATEGORY },
                replace: true,
                to: "/settings/$section",
            });
    },
});

/** One plugin of this window's Happy Agent, open inside Settings › Plugins. */
const settingsPluginRoute = createRoute({
    component: HappyAgentSettingsRoute,
    getParentRoute: () => rootRoute,
    path: "/settings/plugins/$pluginId",
});

/** One installation of a plugin, its setup open over the plugin's page. */
const settingsPluginInstallationRoute = createRoute({
    component: HappyAgentSettingsRoute,
    getParentRoute: () => rootRoute,
    path: "/settings/plugins/$pluginId/$installationId",
});

/** What a settings place keeps of the setting a link named. */
function linkedSettingState(setting: string | undefined): HistoryState {
    return setting === undefined ? {} : { linkedSetting: { id: setting, at: Date.now() } };
}

/** Where a plugin opens: its page, or one installation's setup over it. */
function settingsPluginTo(pluginId: string, installationId?: string) {
    return installationId === undefined
        ? ({ params: { pluginId }, to: "/settings/plugins/$pluginId" } as const)
        : ({
              params: { pluginId, installationId },
              to: "/settings/plugins/$pluginId/$installationId",
          } as const);
}

/** Where one handbook page used to be addressed, inside Settings › Handbook. */
const settingsHandbookItemRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/settings/handbook/$itemId",
    beforeLoad: ({ context, params }) => handbookRedirect(context, params.itemId),
});

/** One Happy Cloud computer's live system monitor, open inside Settings › Compute. */
const settingsComputerMonitorRoute = createRoute({
    component: HappyAgentSettingsRoute,
    getParentRoute: () => rootRoute,
    path: "/settings/compute/$computerId/monitor",
});

/** One Happy Cloud secret, open inside Settings › Secrets, as a tunnel's route links to it. */
const settingsClusterSecretRoute = createRoute({
    component: HappyAgentSettingsRoute,
    getParentRoute: () => rootRoute,
    path: "/settings/secrets/$secretId",
});

const routeTree = rootRoute.addChildren([
    indexRoute,
    chatsRootRoute,
    workspaceRoute.addChildren([
        chatsIndexRoute,
        groupRoute,
        projectPageRoute,
        chatRoute.addChildren([chatQuestRoute]),
        groupFileRoute.addChildren([groupFileQuestRoute]),
        chatFileRoute.addChildren([chatFileQuestRoute]),
        inboxRoute,
        spacesRoute,
        spaceRoute,
        spacePreviewRoute,
        artifactsRoute,
        artifactRoute,
        pipelinesRoute,
        pipelineRoute,
        pipelineRunRoute,
        automationsRoute,
        automatonRoute,
        widgetsRoute,
        widgetRoute,
        handbookRoute,
        handbookItemRoute,
        memoryRoute,
        memoryEntityRoute,
        filesRoute,
        filesVaultRoute,
        filesItemRoute,
        feedRoute,
        userProfileRoute,
        questsRoute.addChildren([questsQuestRoute]),
        computerLinkRoute,
        messagingChannelRoute.addChildren([channelQuestRoute]),
        vaultRoute,
        vaultItemRoute,
        surfaceRoute.addChildren([surfaceChatRoute]),
        botCreateRoute,
        taskCreateRoute,
        bugReportCreateRoute,
        ...(import.meta.env.DEV ? [blueprintRoute] : []),
    ]),
    settingsIndexRoute,
    settingsSectionRoute,
    settingsPluginRoute,
    settingsPluginInstallationRoute,
    settingsHandbookItemRoute,
    settingsComputerMonitorRoute,
    settingsClusterSecretRoute,
    pluginsRoute,
    pluginRoute,
]);

/**
 * Leaves an open Pipelines page for the server's chats once the person
 * uninstalls the Pipelines plugin, wherever they uninstalled it. It replaces
 * the page rather than adding a step that Back would return to.
 */
function PipelinesOffLeave(props: {
    readonly happyAgents: AppHappyAgentDirectoryStore;
    readonly happyAgentId: string;
}) {
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const happyAgent =
        directory.happyAgents.find((entry) => entry.id === props.happyAgentId) ??
        directory.happyAgents[0];
    const enabled = useFeatureAvailable(happyAgent, "pipelines");
    return enabled ? null : (
        <Navigate params={{ happyAgentId: props.happyAgentId }} replace to="/chats/$happyAgentId" />
    );
}

/**
 * Opens as an artifact a Surface address the Happy Agent has no Surface for:
 * documents, todo lists and calendars kept their ids when they became
 * artifacts, so an old `happy://surfaces/<id>` link names the artifact. It replaces the address
 * rather than adding a step Back would return to.
 */
function SurfaceMigratedLeave(props: {
    readonly happyAgents: AppHappyAgentDirectoryStore;
    readonly happyAgentId: string;
    readonly surfaceId: string;
}) {
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const session = directory.happyAgents.find((entry) => entry.id === props.happyAgentId)?.session;
    const surfaces = session?.surfaces?.catalog() ?? happyAgentSurfaceCatalogStoreNoop;
    const surfaceMissing = useSyncExternalStore(
        surfaces.subscribe,
        () => surfaceAbsent(surfaces.get(), props.surfaceId),
        () => surfaceAbsent(surfaces.get(), props.surfaceId),
    );
    return surfaceMissing ? (
        <Navigate
            params={{ artifactId: props.surfaceId, happyAgentId: props.happyAgentId }}
            replace
            to="/artifacts/$happyAgentId/$artifactId"
        />
    ) : null;
}

const ADDRESS_STORE_NONE = { get: () => undefined, subscribe: () => () => undefined };

/**
 * An older `happy://surfaces/<id>` address on a Happy Cloud server, which has
 * no Surfaces: it opens, in its own place in the history, the vault it names;
 * else the channel or direct message the reader is in; else the artifact,
 * since documents, todo lists and calendars kept their ids; else what the
 * server says the link is. One that names none of these is not available.
 */
function CloudSurfaceAddress(props: {
    readonly happyAgents: AppHappyAgentDirectoryStore;
    readonly happyAgentId: string;
    readonly surfaceId: string;
}) {
    const { happyAgentId, surfaceId } = props;
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const session = directory.happyAgents.find((entry) => entry.id === happyAgentId)?.session;
    const vaultStore = session?.surfaces?.catalog() ?? happyAgentSurfaceCatalogStoreNoop;
    const vaults = useSyncExternalStore(vaultStore.subscribe, vaultStore.get, vaultStore.get);
    const messagingStore = session?.messaging?.() ?? ADDRESS_STORE_NONE;
    const messaging = useSyncExternalStore(
        messagingStore.subscribe,
        messagingStore.get,
        messagingStore.get,
    );
    const titlesStore = session?.artifacts?.titles();
    const titles = useSyncExternalStore(
        titlesStore?.subscribe ?? ADDRESS_STORE_NONE.subscribe,
        titlesStore?.get ?? ADDRESS_STORE_NONE.get,
        titlesStore?.get ?? ADDRESS_STORE_NONE.get,
    );
    const previewsStore = session?.linkPreviews?.();
    const previews = useSyncExternalStore(
        previewsStore?.subscribe ?? ADDRESS_STORE_NONE.subscribe,
        previewsStore?.get ?? ADDRESS_STORE_NONE.get,
        previewsStore?.get ?? ADDRESS_STORE_NONE.get,
    );
    const channel = (
        <Navigate
            params={{ channelId: surfaceId, happyAgentId }}
            replace
            to="/messaging/$happyAgentId/$channelId"
        />
    );
    if (vaults.surfaces.some((vault) => vault.id === surfaceId))
        return (
            <Navigate
                params={{ happyAgentId, vaultId: surfaceId }}
                replace
                to="/vaults/$happyAgentId/$vaultId"
            />
        );
    if (messaging && messagingHolds(messaging, surfaceId)) return channel;
    // Nothing is said until everything that could name it has been read.
    if (
        session === undefined ||
        vaults.availability === "checking" ||
        messaging?.status === "loading"
    )
        return <WindowDragRegion />;
    const artifactId = surfaceId as HappyAgentArtifactId;
    const artifact = titles?.get(artifactId);
    if (titlesStore && artifact === undefined) {
        titlesStore.request([artifactId]);
        return <WindowDragRegion />;
    }
    if (artifact?.type === "ready")
        return (
            <Navigate
                params={{ artifactId: surfaceId, happyAgentId }}
                replace
                to="/artifacts/$happyAgentId/$artifactId"
            />
        );
    const url = `happy://surfaces/${surfaceId}`;
    const preview = previews?.get(url);
    // Asked once however often this renders, and after it, since asking publishes.
    if (previewsStore && preview === undefined)
        queueMicrotask(() => previewsStore.previewRequest(url));
    if (preview?.status === "loading") return <WindowDragRegion />;
    if (
        preview?.status === "happy" &&
        preview.preview.access &&
        preview.preview.type === "channel" &&
        messaging !== undefined &&
        messaging.status !== "unavailable"
    )
        return channel;
    return <HappyAgentNotAvailablePage />;
}

/** Whether the reader is in the channel or direct message `channelId` names. */
function messagingHolds(messaging: HappyMessagingSnapshot, channelId: string): boolean {
    return [...messaging.channels, ...messaging.dms, ...messaging.hidden].some(
        (joined) => joined.channel.id === channelId,
    );
}

/** Whether a catalog that has been read holds no Surface by this id, nor one being made. */
function surfaceAbsent(catalog: HappyAgentSurfaceCatalogSnapshot, surfaceId: string): boolean {
    return (
        catalog.availability === "available" &&
        !catalog.surfaces.some((surface) => surface.id === surfaceId) &&
        !catalog.createsRefused.has(surfaceId as HappyAgentSurfaceId)
    );
}

/** Whether the window's stack has a place behind and ahead of the one shown, as `0|1` flags. */
function historySteps(history: RouterHistory): string {
    const index = history.location.state.__TSR_index;
    return `${index > 0 ? "1" : "0"}|${index < history.length - 1 ? "1" : "0"}`;
}

function HappyAgentWorkspaceLayout() {
    // Read loosely because this component renders under several routes, which
    // makes every context member optional; the provider supplies all of them
    // together, so it is read back as the whole context it was given.
    const context = useRouteContext({ strict: false }) as unknown as HappyAgentRouterContext;
    const navigate = useNavigate();
    const router = useRouter();
    // Where Back and Forward can go in this window's own stack, as `back|forward`
    // so the snapshot is a stable value between moves.
    // While a split shows they are the focused pane's, which falls back to the
    // window's once it has nowhere behind it.
    const beside = happyAgentRouterBeside(router);
    const stepsRead = () => historySteps(happyAgentRouterStepping(router, "back").history);
    const stepsAheadRead = () => historySteps(happyAgentRouterStepping(router, "forward").history);
    const steps = useSyncExternalStore(
        (listener) => {
            const windowStop = router.history.subscribe(listener);
            const besideStop = beside.stepsSubscribe(listener);
            return () => {
                windowStop();
                besideStop();
            };
        },
        () => `${stepsRead().slice(0, 1)}|${stepsAheadRead().slice(-1)}`,
        () => `${stepsRead().slice(0, 1)}|${stepsAheadRead().slice(-1)}`,
    );
    // `strict: false` because a Happy Agent's list carries only `happyAgentId`, and a group
    // carries no `chatId`.
    const params = useParams({ strict: false });
    // What the content region shows, by the routes matched under this one
    // layout: the window around it stays the same instance at every address.
    const matches = useMatches();
    const matched = new Set<string>(matches.map((match) => match.routeId));
    const quest = happyAgentRouteQuest(
        happyAgentRoutePathParse(matches[matches.length - 1]?.pathname ?? "/"),
    );
    const shows = {
        spaces:
            matched.has(spacesRoute.id) ||
            matched.has(spaceRoute.id) ||
            matched.has(spacePreviewRoute.id),
        artifacts: matched.has(artifactsRoute.id) || matched.has(artifactRoute.id),
        blueprint: matched.has(blueprintRoute.id),
        botCreate: matched.has(botCreateRoute.id),
        feed: matched.has(feedRoute.id),
        inbox: matched.has(inboxRoute.id),
        pipelines:
            matched.has(pipelinesRoute.id) ||
            matched.has(pipelineRoute.id) ||
            matched.has(pipelineRunRoute.id),
        automations: matched.has(automationsRoute.id),
        automaton: matched.has(automatonRoute.id),
        widgets: matched.has(widgetsRoute.id) || matched.has(widgetRoute.id),
        handbook: matched.has(handbookRoute.id) || matched.has(handbookItemRoute.id),
        memory: matched.has(memoryRoute.id) || matched.has(memoryEntityRoute.id),
        files:
            matched.has(filesRoute.id) ||
            matched.has(filesVaultRoute.id) ||
            matched.has(filesItemRoute.id),
        messagingChannel: matched.has(messagingChannelRoute.id),
        vault: matched.has(vaultRoute.id) || matched.has(vaultItemRoute.id),
        surface: matched.has(surfaceRoute.id),
        taskCreate: matched.has(taskCreateRoute.id),
        bugReportCreate: matched.has(bugReportCreateRoute.id),
        userProfile: matched.has(userProfileRoute.id),
        quests: matched.has(questsRoute.id),
        computerLink: matched.has(computerLinkRoute.id),
    };
    // The router is constructed before RouterProvider supplies the real context,
    // so the very first render of a deep-linked URL can arrive with an empty
    // context; the provider's context lands on the next synchronous pass.
    if (!context.happyAgents) return null;
    const view = (
        <AppHappyAgentView
            onHappyLinkOpen={(url) => {
                if (context.chatWindow?.linkTake(url)) return;
                // In the pane with focus: a link in the sidebar is beside both.
                happyAgentRouterHappyLinkOpen(happyAgentRouterFocused(router), url);
            }}
            onWebLinkBeside={(url) => {
                const focused = happyAgentRouterFocused(router);
                if (!happyAgentRouterWebLinkBeside(focused)) return false;
                happyAgentRouterWebLinkOpen(focused, url);
                return true;
            }}
            pageSideKey={pageSideKeyOf(matched)}
            {...(context.chatWindow ? { chatWindow: context.chatWindow } : {})}
            {...(context.chatWindowOpen
                ? {
                      onChatWindowOpen: (route: HappyAgentRoute) =>
                          context.chatWindowOpen?.(happyAgentRoutePath(route)),
                  }
                : {})}
            navigationHistory={{
                canGoBack: steps.startsWith("1"),
                canGoForward: steps.endsWith("1"),
                onBack: () => happyAgentRouterStepping(router, "back").history.back(),
                onForward: () => happyAgentRouterStepping(router, "forward").history.forward(),
            }}
            {...(context.beside
                ? { pane: "beside" as const }
                : // A window of one conversation shows it alone, in a split or not.
                  context.chatWindow
                  ? {}
                  : {
                        beside: {
                            focus: beside.focus,
                            adopt: beside.adopt,
                            paneOf: (happyAgentId, item) => {
                                const pane = beside.paneOf(context.happyAgents, happyAgentId, item);
                                return pane ? (
                                    <HappyAgentBesideView
                                        context={context}
                                        key={item}
                                        pane={pane}
                                    />
                                ) : undefined;
                            },
                        },
                    })}
            workspacePlace={router.history.workspacePlace}
            appearance={context.appearance}
            browserContent={context.browserContent}
            buildIdentity={context.buildIdentity}
            {...(context.bugReportHost ? { bugReportHost: context.bugReportHost } : {})}
            {...(context.feedback ? { feedback: context.feedback } : {})}
            performance={context.performance}
            {...(context.consoleWatch ? { consoleWatch: context.consoleWatch } : {})}
            htmlPreview={context.htmlPreview}
            {...(context.artifactPage ? { artifactPage: context.artifactPage } : {})}
            mediaWindow={context.mediaWindow}
            {...(context.externalLinkOpen ? { onExternalLinkOpen: context.externalLinkOpen } : {})}
            chatId={params.chatId}
            groupId={params.groupId}
            projectPageId={
                matched.has(projectPageRoute.id)
                    ? happyAgentProjectPageIdParse(params.pageId)
                    : undefined
            }
            onProjectPageSelect={(happyAgentId, groupId, pageId) =>
                void navigate({
                    params: { groupId, happyAgentId, pageId },
                    to: "/chats/$happyAgentId/$groupId/page/$pageId",
                })
            }
            {...(context.daemon ? { daemon: context.daemon } : {})}
            {...(context.agentUpdate ? { agentUpdate: context.agentUpdate } : {})}
            {...(context.agentOutage ? { agentOutage: context.agentOutage } : {})}
            {...(context.sidebarAnnouncement
                ? { sidebarAnnouncement: context.sidebarAnnouncement }
                : {})}
            {...(context.agentReleaseNotes ? { agentReleaseNotes: context.agentReleaseNotes } : {})}
            {...(context.experiments ? { experiments: context.experiments } : {})}
            {...(context.projectsVisibility
                ? { projectsVisibility: context.projectsVisibility }
                : {})}
            {...(context.gptLive ? { gptLive: context.gptLive } : {})}
            {...(context.keepAwake ? { keepAwake: context.keepAwake } : {})}
            {...(context.callMicrophone ? { callMicrophone: context.callMicrophone } : {})}
            {...(context.statusBar ? { statusBar: context.statusBar } : {})}
            {...(context.notifications ? { notifications: context.notifications } : {})}
            {...(context.titleShimmer ? { titleShimmer: context.titleShimmer } : {})}
            {...(context.commandPalette ? { commandPalette: context.commandPalette } : {})}
            {...(context.navigationOrder ? { navigationOrder: context.navigationOrder } : {})}
            {...(context.sidebarCollapse ? { sidebarCollapse: context.sidebarCollapse } : {})}
            {...(context.attention ? { attention: context.attention } : {})}
            {...(context.sidebarVisibility ? { sidebarVisibility: context.sidebarVisibility } : {})}
            settings={context.settings}
            botCreateOpen={shows.botCreate}
            taskCreateOpen={shows.taskCreate}
            bugReportCreateOpen={shows.bugReportCreate}
            inboxOpen={shows.inbox}
            spacesOpen={shows.spaces}
            {...(shows.spaces && params.spaceId && happyAgentSpaceIdValid(params.spaceId)
                ? { spaceId: params.spaceId, spacePreview: matched.has(spacePreviewRoute.id) }
                : {})}
            onSpacesOpen={(happyAgentId) =>
                void navigate({ to: "/spaces/$happyAgentId", params: { happyAgentId } })
            }
            onSpaceOpen={(happyAgentId, spaceId, preview) =>
                happyAgentRouterSpaceOpen(router, happyAgentId, spaceId, preview)
            }
            artifactsOpen={shows.artifacts}
            feedOpen={shows.feed}
            onPluginOpen={(pluginId, installationId) =>
                void navigate(settingsPluginTo(pluginId, installationId))
            }
            handbookOpen={shows.handbook}
            {...(shows.handbook && params.itemId !== undefined
                ? { handbookItemId: params.itemId }
                : {})}
            onHandbookOpen={(happyAgentId, itemId) =>
                void navigate(handbookTo(happyAgentId, itemId))
            }
            memoryOpen={shows.memory}
            {...(shows.memory && params.entityId !== undefined
                ? { memoryEntityId: params.entityId }
                : {})}
            onMemoryOpen={(happyAgentId, entityId) =>
                void (entityId === undefined
                    ? navigate({ params: { happyAgentId }, to: "/memory/$happyAgentId" })
                    : navigate({
                          params: { happyAgentId, entityId },
                          to: "/memory/$happyAgentId/$entityId",
                      }))
            }
            filesOpen={shows.files}
            {...(shows.files && params.surfaceId !== undefined
                ? {
                      filesVaultId: params.surfaceId,
                      filesVaultAddress:
                          params.itemId === undefined ? (
                              <Navigate
                                  params={{
                                      happyAgentId:
                                          params.happyAgentId ?? happyAgentDefaultId(context),
                                      vaultId: params.surfaceId,
                                  }}
                                  replace
                                  to="/vaults/$happyAgentId/$vaultId"
                              />
                          ) : (
                              <Navigate
                                  params={{
                                      happyAgentId:
                                          params.happyAgentId ?? happyAgentDefaultId(context),
                                      itemId: params.itemId,
                                      vaultId: params.surfaceId,
                                  }}
                                  replace
                                  to="/vaults/$happyAgentId/$vaultId/$itemId"
                              />
                          ),
                  }
                : {})}
            onFilesOpen={(happyAgentId, surfaceId, itemId) =>
                void (surfaceId === undefined
                    ? navigate({ params: { happyAgentId }, to: "/files/$happyAgentId" })
                    : itemId === undefined
                      ? navigate({
                            params: { happyAgentId, surfaceId },
                            to: "/files/$happyAgentId/$surfaceId",
                        })
                      : navigate({
                            params: { happyAgentId, surfaceId, itemId },
                            to: "/files/$happyAgentId/$surfaceId/$itemId",
                        }))
            }
            onComputerMonitorOpen={(computerId) =>
                void navigate(settingsComputerMonitorTo(computerId))
            }
            pipelinesOpen={shows.pipelines}
            {...(shows.pipelines && params.pipelineId !== undefined
                ? { pipelineId: params.pipelineId }
                : {})}
            {...(shows.pipelines && params.runId !== undefined
                ? { pipelineRunId: params.runId }
                : {})}
            onPipelineRunOpen={(happyAgentId, runId) =>
                void navigate({
                    params: { happyAgentId, runId },
                    to: "/pipeline-runs/$happyAgentId/$runId",
                })
            }
            onPipelinesOpen={(happyAgentId) =>
                void navigate({ params: { happyAgentId }, to: "/pipelines/$happyAgentId" })
            }
            onPipelineOpen={(happyAgentId, pipelineId) =>
                void navigate({
                    params: { happyAgentId, pipelineId },
                    to: "/pipelines/$happyAgentId/$pipelineId",
                })
            }
            widgetsOpen={shows.widgets}
            {...(shows.widgets && params.widgetId !== undefined
                ? { widgetId: params.widgetId }
                : {})}
            onWidgetsOpen={(happyAgentId, widgetId) =>
                void (widgetId === undefined
                    ? navigate({ params: { happyAgentId }, to: "/widgets/$happyAgentId" })
                    : navigate({
                          params: { happyAgentId, widgetId },
                          to: "/widgets/$happyAgentId/$widgetId",
                      }))
            }
            automationsOpen={shows.automations}
            onAutomationsOpen={(happyAgentId) =>
                void navigate({ params: { happyAgentId }, to: "/automata/$happyAgentId" })
            }
            {...(shows.automaton && params.automatonId !== undefined
                ? { automatonId: params.automatonId }
                : {})}
            onAutomatonOpen={(happyAgentId, automatonId) =>
                void navigate({
                    params: { happyAgentId, automatonId },
                    to: "/automata/$happyAgentId/$automatonId",
                })
            }
            {...(shows.artifacts && params.artifactId !== undefined
                ? { artifactId: params.artifactId }
                : {})}
            {...(shows.userProfile && params.userId !== undefined
                ? { userProfileId: params.userId }
                : {})}
            questsOpen={shows.quests}
            {...(quest === undefined ? {} : { questShown: quest })}
            {...(quest !== undefined && router.history.questBehind()
                ? {
                      onQuestBack: () =>
                          void happyAgentRouterStepping(router, "back").history.questBack(),
                  }
                : {})}
            onQuestShow={(happyAgentId, place, replace) =>
                happyAgentRouterQuestShow(router, happyAgentId, place, { replace })
            }
            onQuestClose={() => happyAgentRouterQuestClose(router)}
            onPageLinkOpen={(url) => {
                if (context.chatWindow?.linkTake(url)) return;
                happyAgentRouterHappyLinkOpen(router, url, undefined, true);
            }}
            onQuestsOpen={(happyAgentId) =>
                void navigate({ params: { happyAgentId }, to: "/quests/$happyAgentId" })
            }
            {...(shows.computerLink &&
            params.computerId !== undefined &&
            params.address !== undefined
                ? { computerLink: { computerId: params.computerId, address: params.address } }
                : {})}
            onComputerLinkOpen={(happyAgentId, { computerId, url }) =>
                void navigate({
                    params: { address: url, computerId, happyAgentId },
                    to: "/computer-links/$happyAgentId/$computerId/$address",
                })
            }
            onUserProfileOpen={(happyAgentId, userId) =>
                void navigate({
                    params: { happyAgentId, userId },
                    to: "/people/$happyAgentId/$userId",
                })
            }
            {...(shows.messagingChannel && params.channelId !== undefined
                ? { messagingChannelId: params.channelId }
                : {})}
            onMessagingChannelOpen={(happyAgentId, channelId) =>
                void navigate({
                    params: { happyAgentId, channelId },
                    to: "/messaging/$happyAgentId/$channelId",
                })
            }
            {...(shows.vault && params.vaultId !== undefined ? { vaultId: params.vaultId } : {})}
            onVaultOpen={(happyAgentId, vaultId, itemId) =>
                happyAgentRouterVaultOpen(router, happyAgentId, vaultId, itemId)
            }
            {...(shows.surface && params.surfaceId !== undefined
                ? {
                      surfaceId: params.surfaceId,
                      surfaceAddress: (
                          <CloudSurfaceAddress
                              happyAgentId={params.happyAgentId ?? happyAgentDefaultId(context)}
                              happyAgents={context.happyAgents}
                              surfaceId={params.surfaceId}
                          />
                      ),
                  }
                : {})}
            {...(shows.surface &&
            params.chatGroupId !== undefined &&
            params.chatAgentId !== undefined
                ? { surfaceChat: { groupId: params.chatGroupId, chatId: params.chatAgentId } }
                : {})}
            onSurfaceOpen={(happyAgentId, surfaceId) =>
                happyAgentRouterSurfaceOpen(router, context, happyAgentId, surfaceId)
            }
            onSurfaceChatShow={(happyAgentId, surfaceId, chat) =>
                surfaceChatShow(
                    router,
                    happyAgentId,
                    surfaceId,
                    chat === undefined
                        ? undefined
                        : {
                              groupId: chat.groupId as HappyAgentGroupId,
                              sessionId: chat.chatId as HappyAgentSessionId,
                          },
                )
            }
            blueprintOpen={shows.blueprint}
            // Offered only where the route exists, which is what puts the
            // workbench row in a development sidebar and nowhere else.
            {...(import.meta.env.DEV
                ? { onBlueprintOpen: () => void navigate({ to: "/blueprint" }) }
                : {})}
            onBotCreateOpen={(happyAgentId) =>
                void navigate({ params: { happyAgentId }, to: "/bots/new/$happyAgentId" })
            }
            // A server that makes draft tasks gets a new thread at once, as a
            // draft the workspace turns the window to; an older one is given
            // the surface a task is made on with its first message.
            onTaskCreateOpen={(happyAgentId) => {
                const workspace = happyAgentWorkspace(context, happyAgentId);
                if (workspace?.get().taskDraftsSupported === true) workspace.taskDraftOpen();
                else void navigate({ params: { happyAgentId }, to: "/tasks/new/$happyAgentId" });
            }}
            onBugReportCreateOpen={(happyAgentId) =>
                void navigate({ params: { happyAgentId }, to: "/bug-reports/new/$happyAgentId" })
            }
            onInboxOpen={() =>
                void navigate({
                    params: { happyAgentId: params.happyAgentId ?? happyAgentDefaultId(context) },
                    to: "/inbox/$happyAgentId",
                })
            }
            onArtifactsOpen={() =>
                void navigate({
                    params: { happyAgentId: params.happyAgentId ?? happyAgentDefaultId(context) },
                    to: "/artifacts/$happyAgentId",
                })
            }
            onFeedOpen={() =>
                void navigate({
                    params: { happyAgentId: params.happyAgentId ?? happyAgentDefaultId(context) },
                    to: "/feed/$happyAgentId",
                })
            }
            onArtifactOpen={(happyAgentId, artifactId) =>
                void navigate({
                    params: { artifactId, happyAgentId },
                    to: "/artifacts/$happyAgentId/$artifactId",
                })
            }
            onArtifactClose={(happyAgentId) => happyAgentRouterArtifactClose(router, happyAgentId)}
            onUpdateApply={context.onUpdateApply}
            platform={context.platform}
            happyAgentId={params.happyAgentId ?? happyAgentDefaultId(context)}
            happyAgents={context.happyAgents}
            update={context.update}
            windowState={context.windowState}
            onChatSelect={(happyAgentId, groupId, chatId, replace) =>
                void navigate(
                    groupId === undefined
                        ? { params: { happyAgentId }, replace, to: "/chats/$happyAgentId" }
                        : chatId
                          ? {
                                params: { chatId, groupId, happyAgentId },
                                replace,
                                to: "/chats/$happyAgentId/$groupId/$chatId",
                            }
                          : {
                                params: { groupId, happyAgentId },
                                replace,
                                to: "/chats/$happyAgentId/$groupId",
                            },
                )
            }
            onChatClose={(happyAgentId, groupId, chatId, fallbackChatId) => {
                const changed = router.history.sessionForget(
                    happyAgentId,
                    groupId,
                    chatId,
                    fallbackChatId,
                );
                if (changed && router.history.subscribers.size === 0)
                    void router.load({ action: { type: "REPLACE" } });
                return changed;
            }}
            onGroupClose={(happyAgentId, groupId) =>
                happyAgentRouterGroupForget(router, happyAgentId, groupId)
            }
            onPlaceClose={() => {
                const shown = happyAgentRoutePathParse(router.history.location.pathname);
                if (shown) happyAgentRouterPlaceForget(router, shown);
            }}
            onEntryForget={(happyAgentId, key) => {
                const happyAgent = context.happyAgents
                    .get()
                    .happyAgents.find((entry) => entry.id === happyAgentId);
                if (happyAgent) happyAgentRouterEntryForget(router, happyAgent, key);
            }}
            onFileClose={(happyAgentId, groupId, path) => {
                // The route helper owns history repair; the surface owns the
                // tab bytes and closes those immediately after this callback.
                happyAgentRouterFileForget(router, happyAgentId, groupId, path);
            }}
            onFileSelect={(happyAgentId, groupId, chatId, path, fileKind, replace) => {
                if (chatId) {
                    void navigate({
                        params: { chatId, fileKind, filePath: path, groupId, happyAgentId },
                        replace,
                        to: "/chats/$happyAgentId/$groupId/$chatId/file/$fileKind/$filePath",
                    });
                    return;
                }
                void navigate({
                    params: { fileKind, filePath: path, groupId, happyAgentId },
                    replace,
                    to: "/chats/$happyAgentId/$groupId/file/$fileKind/$filePath",
                });
            }}
            onSettingsOpen={() => void navigate({ to: "/settings" })}
            {...(context.browserDataClear
                ? {
                      onBrowserSettingsOpen: () =>
                          void navigate({
                              params: { section: "browser" },
                              to: "/settings/$section",
                          }),
                  }
                : {})}
            // Settings has one destination per category, and the palette offers
            // them by name. The address stays this file's business: the view is
            // handed the one destination it asked for and never the router.
            onSettingsSectionOpen={(section, setting) =>
                void navigate({
                    params: {
                        section: happyAgentSettingsCategoryExists(section)
                            ? section
                            : HAPPY_AGENT_SETTINGS_DEFAULT_CATEGORY,
                    },
                    state: linkedSettingState(setting),
                    to: "/settings/$section",
                })
            }
        />
    );
    return (
        <>
            {shows.pipelines ? (
                <PipelinesOffLeave
                    happyAgentId={params.happyAgentId ?? happyAgentDefaultId(context)}
                    happyAgents={context.happyAgents}
                />
            ) : null}
            {shows.surface &&
            params.surfaceId !== undefined &&
            !happyAgentCloud(context, params.happyAgentId) ? (
                <SurfaceMigratedLeave
                    happyAgentId={params.happyAgentId ?? happyAgentDefaultId(context)}
                    happyAgents={context.happyAgents}
                    surfaceId={params.surfaceId}
                />
            ) : null}
            <WindowPlaceContext value={router}>{view}</WindowPlaceContext>
        </>
    );
}

/** The pane beside the window's own: the window's own view, under the pane's router and workspace. */
function HappyAgentBesideView(props: {
    readonly context: HappyAgentRouterContext;
    readonly pane: HappyAgentBesidePane;
}) {
    const { pane } = props;
    const router = useSyncExternalStore(pane.subscribe, pane.get, pane.get);
    return (
        <RouterProvider
            context={{ ...props.context, beside: true, happyAgents: pane.happyAgents }}
            router={router}
        />
    );
}

/** Where Settings › Compute opens one computer's system monitor. */
function settingsComputerMonitorTo(computerId: string) {
    return { params: { computerId }, to: "/settings/compute/$computerId/monitor" } as const;
}

/** Where one server's handbook opens one page, or its home for none. */
function handbookTo(happyAgentId: string, itemId: string | undefined) {
    return itemId === undefined
        ? ({ params: { happyAgentId }, to: "/handbook/$happyAgentId" } as const)
        : ({ params: { happyAgentId, itemId }, to: "/handbook/$happyAgentId/$itemId" } as const);
}

/**
 * Local route glue. Closing settings returns the reader to where they were
 * before it, however many categories they looked through; a window opened
 * straight onto settings has nowhere behind it and lands on the home address.
 */
function HappyAgentSettingsRoute() {
    const context = useRouteContext({ strict: false }) as unknown as HappyAgentRouterContext;
    const navigate = useNavigate();
    const router = useRouter();
    const params = useParams({ strict: false });
    const linkedSetting = useLocation({ select: (location) => location.state.linkedSetting });
    return (
        <AppHappyAgentSettingsView
            appearance={context.appearance}
            {...(context.externalLinkOpen ? { externalLinkOpen: context.externalLinkOpen } : {})}
            {...(context.browserDataClear ? { browserDataClear: context.browserDataClear } : {})}
            {...(context.cloudWebSession ? { cloudWebSession: context.cloudWebSession } : {})}
            {...(context.appVersions ? { appVersions: context.appVersions } : {})}
            {...(context.daemon ? { daemon: context.daemon } : {})}
            {...(context.daemonElsewhere ? { daemonElsewhere: true } : {})}
            {...(context.debug ? { debug: context.debug } : {})}
            {...(context.consoleWatch ? { consoleWatch: context.consoleWatch } : {})}
            {...(context.profiler ? { profiler: context.profiler } : {})}
            {...(context.experiments ? { experiments: context.experiments } : {})}
            {...(context.projectsVisibility
                ? { projectsVisibility: context.projectsVisibility }
                : {})}
            {...(context.usageAnalytics ? { usageAnalytics: context.usageAnalytics } : {})}
            {...(context.gptLive ? { gptLive: context.gptLive } : {})}
            {...(context.keepAwake ? { keepAwake: context.keepAwake } : {})}
            {...(context.statusBar ? { statusBar: context.statusBar } : {})}
            {...(context.notifications ? { notifications: context.notifications } : {})}
            {...(context.clientToolsAllowed
                ? { clientToolsAllowed: context.clientToolsAllowed }
                : {})}
            {...(context.attention ? { attention: context.attention } : {})}
            onCategorySelect={(section) => {
                // Switching category takes the place of the one open, and of
                // the pages opened inside it: Back leaves settings rather than
                // walking through every category visited.
                router.history.settingsPagesTrim();
                void navigate({ params: { section }, replace: true, to: "/settings/$section" });
            }}
            onSearchOpen={() => {
                router.history.settingsPagesTrim();
                void navigate({ replace: true, to: "/settings" });
            }}
            onClose={() => happyAgentRouterSettingsClose(router)}
            onPluginOpen={(pluginId, installationId) =>
                void navigate(settingsPluginTo(pluginId, installationId))
            }
            onUserProfileOpen={(happyAgentId, userId) =>
                void navigate({
                    params: { happyAgentId, userId },
                    to: "/people/$happyAgentId/$userId",
                })
            }
            onClusterSecretOpen={(secretId) =>
                void navigate({ params: { secretId }, to: "/settings/secrets/$secretId" })
            }
            onAgentOpen={(agentId) =>
                happyAgentRouterHappyLinkOpen(
                    router,
                    formatHappyReferenceUrl({ kind: "agent", id: agentId }),
                )
            }
            onChannelOpen={(channelId) =>
                happyAgentRouterHappyLinkOpen(router, `happy://surfaces/${channelId}`)
            }
            happyAgents={context.happyAgents}
            platform={context.platform}
            {...(params.pluginId === undefined ? {} : { pluginId: params.pluginId })}
            {...(params.installationId === undefined
                ? {}
                : { pluginInstallationId: params.installationId })}
            {...(params.computerId === undefined ? {} : { computerMonitorId: params.computerId })}
            {...(params.secretId === undefined ? {} : { clusterSecretId: params.secretId })}
            {...(linkedSetting ? { linkedSetting } : {})}
            section={
                params.pluginId !== undefined
                    ? "plugins"
                    : params.computerId !== undefined
                      ? "compute"
                      : params.secretId !== undefined
                        ? "secrets"
                        : params.section
            }
            settings={context.settings}
            {...(context.titleShimmer ? { titleShimmer: context.titleShimmer } : {})}
            {...(context.sidebarVisibility ? { sidebarVisibility: context.sidebarVisibility } : {})}
            windowState={context.windowState}
        />
    );
}

/**
 * Creates the router that owns the local window's location lifetime. Local
 * sessions are grouped by the daemon's projects, so their address is the group —
 * the project, or the worktree inside it, by the durable id the daemon assigned
 * it, which keeps a filesystem layout out of the URL and survives a rename — and
 * then the session inside it. The machine comes first, because the same project
 * name may exist on several of them: `/chats/$happyAgentId/$groupId/$chatId`. It stays
 * one stable address, so the UI never keeps a second competing selection in a
 * store.
 */
export function happyAgentRouterCreate(history: HappyAgentRouterHistory = defaultHistory()) {
    const router = createRouter({
        context: undefined as unknown as HappyAgentRouterContext,
        defaultPreload: false,
        history,
        routeTree,
        // The application owns scrolling inside its own scrollports; letting the
        // router restore or reset window scroll would fight them. `false`, not a
        // function answering false: any function turns on the router's tracking
        // of every element that scrolls anywhere in the document, which only that
        // router's own navigation clears. Each connection has its own router, so
        // one not on screen kept every scrolled transcript alive after it closed.
        // What `false` leaves is a reset of the window, which never scrolls.
        scrollRestoration: false,
        scrollToTopSelectors: [],
        defaultErrorComponent: HappyAgentRouteError,
    });
    // Every place the person arrives at, however it was opened (the sidebar,
    // search, ⌘K, a link, a notification), is a visit: its server puts it in
    // the sidebar where it is missing, and a share of it is no longer new. One
    // the window put on screen itself is only seen: a visit would bring back a
    // row the person took out of the sidebar.
    const visit = (route: HappyAgentRoute | undefined): void => {
        const context = router.options.context as HappyAgentRouterContext | undefined;
        if (!context?.happyAgents || !route) return;
        const directory = context.happyAgents.get();
        // Settings is the shown server's.
        const happyAgentId =
            "happyAgentId" in route ? route.happyAgentId : directory.activeHappyAgentId;
        const happyAgent = directory.happyAgents.find((entry) => entry.id === happyAgentId);
        const key = happyAgent && happyAgentRouteVisit(route, happyAgent);
        if (!happyAgent || key === undefined) return;
        const sidebarLayout = happyAgent.session?.sidebarLayout?.();
        if (!history.placeUnasked()) sidebarLayout?.itemVisited(key);
        const item = happyAgentSidebarItemKeyRead(key);
        if (item !== undefined) sidebarLayout?.itemSeen(item);
    };
    router.subscribe("onResolved", (event) => {
        if (!event.pathChanged) return;
        const to = happyAgentRoutePathParse(event.toLocation.pathname);
        const from = event.fromLocation && happyAgentRoutePathParse(event.fromLocation.pathname);
        // The quest window opening over a page is no new visit to it.
        if (to && from && happyAgentRoutePageSame(from, to)) return;
        visit(to);
    });
    // A conversation or artifact peeked over the page is opened too.
    let peeked: HappyAgentPeekTarget | undefined;
    history.workspacePlace.subscribe(() => {
        const target = history.workspacePlace.get().peek?.target;
        if (target === peeked) return;
        peeked = target;
        const shown = happyAgentRoutePathParse(history.location.pathname);
        if (!target || !shown || !("happyAgentId" in shown)) return;
        const { happyAgentId } = shown;
        if (target.kind === "chat")
            visit({
                kind: "chat",
                happyAgentId,
                groupId: target.groupId,
                chatId: target.agentId,
            });
        else if (target.kind === "artifact")
            visit({ kind: "artifact", happyAgentId, artifactId: target.artifactId });
    });
    return router;
}

/** The two panes of each window's router, made when first asked for. */
const besides = new WeakMap<HappyAgentRouter, HappyAgentBeside>();

function happyAgentRouterBeside(router: HappyAgentRouter): HappyAgentBeside {
    let beside = besides.get(router);
    if (beside === undefined) {
        beside = happyAgentBesideCreate(router, {
            routerCreate: happyAgentRouterCreate,
            outputApply(pane, happyAgentId, event) {
                switch (event.type) {
                    case "conversationOpenRequested":
                        void happyAgentRouterConversationOpen(pane, happyAgentId, event.location);
                        return;
                    case "groupOpenRequested":
                        happyAgentRouterGroupOpen(pane, happyAgentId, event.groupId);
                        return;
                    case "groupCloseRequested":
                    case "groupRemoved":
                        happyAgentRouterGroupForget(pane, happyAgentId, event.groupId);
                        return;
                    case "subtasksRemoved":
                        happyAgentRouterSubtasksForget(
                            pane,
                            happyAgentId,
                            event.removed,
                            event.open,
                        );
                        return;
                    default:
                        return;
                }
            },
        });
        besides.set(router, beside);
    }
    return beside;
}

/**
 * The router of the pane with focus. While a split shows that may be the one
 * beside the window's own, and a link opened from outside a page, or a step
 * back, is that pane's; otherwise it is the window's own router.
 */
export function happyAgentRouterFocused(router: HappyAgentRouter): HappyAgentRouter {
    return happyAgentRouterBeside(router).routerFocused();
}

/**
 * The router a step back or forward moves: the focused pane's while it has a
 * place that way, or else the window's own.
 */
export function happyAgentRouterStepping(
    router: HappyAgentRouter,
    direction: "back" | "forward",
): HappyAgentRouter {
    const focused = happyAgentRouterFocused(router);
    return historySteps(focused.history).at(direction === "back" ? 0 : -1) === "1"
        ? focused
        : router;
}

/**
 * What a route shows when it fails outside the content pane's own boundary —
 * the sidebar included. Each Happy Agent has its own router, so this stands
 * in for one server's whole window and leaves the rail and every other server
 * as they were. Reset & reconnect unmounts that window while it shows, so the
 * window comes back mounted against the fresh connection.
 */
function HappyAgentRouteError(props: ErrorComponentProps) {
    const context = useRouteContext({ strict: false }) as HappyAgentRouterContext | undefined;
    const router = useRouter();
    const params = useParams({ strict: false });
    // Rendering again is reloading the address: the boundary resets on load.
    const retry = () => {
        props.reset();
        void router.invalidate();
    };
    const reset = context?.happyAgents?.happyAgentReset;
    return (
        <ViewErrorFallback
            data-testid="happy-agent-route-failed"
            error={props.error}
            onRetry={retry}
            {...(reset
                ? {
                      onReset: () => {
                          reset(params.happyAgentId ?? happyAgentDefaultId(context));
                          retry();
                      },
                  }
                : {})}
            windowDragRegion={context?.platform === "desktop"}
        />
    );
}

/**
 * Reapplies the current address when a connection's stores become available.
 * Before RouterProvider supplies context, its initial load still owns that
 * work: loading early would cache a failed chat loader with no directory.
 */
export function happyAgentRouterConnectionChanged(
    router: HappyAgentRouter,
): Promise<void> | undefined {
    if (!router.options.context?.happyAgents) return;
    return router.invalidate();
}

/**
 * Shows a Surface's shared chat beside it, at the conversation it is, or
 * hides it. The chat is found in the background; a reader who has moved
 * on by the time it answers stays where they went.
 */
function surfaceChatShow(
    router: HappyAgentRouter,
    happyAgentId: string,
    surfaceId: string,
    chat: HappyAgentSessionLocation | undefined,
): void {
    const shown = happyAgentRoutePathParse(router.history.location.pathname);
    if (
        shown?.kind !== "surface" ||
        shown.happyAgentId !== happyAgentId ||
        shown.surfaceId !== surfaceId
    )
        return;
    // Showing or hiding the chat is not a step to go back through.
    void router.navigate(
        chat === undefined
            ? {
                  params: { happyAgentId, surfaceId },
                  replace: true,
                  to: "/surfaces/$happyAgentId/$surfaceId",
              }
            : {
                  params: {
                      chatAgentId: chat.sessionId,
                      chatGroupId: chat.groupId,
                      happyAgentId,
                      surfaceId,
                  },
                  replace: true,
                  to: "/surfaces/$happyAgentId/$surfaceId/chat/$chatGroupId/$chatAgentId",
              },
    );
}

/** Opens a Happy Cloud server's vault as its tab, on a folder or file in it when one is named. */
function happyAgentRouterVaultOpen(
    router: HappyAgentRouter,
    happyAgentId: string,
    vaultId: string,
    itemId?: string,
): void {
    void (itemId === undefined
        ? router.navigate({
              params: { happyAgentId, vaultId },
              to: "/vaults/$happyAgentId/$vaultId",
          })
        : router.navigate({
              params: { happyAgentId, itemId, vaultId },
              to: "/vaults/$happyAgentId/$vaultId/$itemId",
          }));
}

/**
 * Opens one Surface, as its sidebar row does: with its chat beside it if the
 * reader left it open. Every way of opening one — its row, ⌘K, a reference in
 * a message, a link in a page — comes here, and opening one the reader has not
 * joined joins it: it opens at once and takes its place in the sidebar while
 * the join goes to the Happy Agent behind it. A refused join is stated under
 * the sidebar's Surfaces, and the Surface stays open. On Happy Cloud it is a
 * vault, which opens as its tab and is never joined.
 */
export function happyAgentRouterSurfaceOpen(
    router: HappyAgentRouter,
    context: HappyAgentRouterContext,
    happyAgentId: string,
    surfaceId: string,
): void {
    if (happyAgentCloud(context, happyAgentId)) {
        happyAgentRouterVaultOpen(router, happyAgentId, surfaceId);
        return;
    }
    const catalog = happyAgentSurfaces(context, happyAgentId)?.catalog();
    const surfaceJoin = () => {
        const snapshot = catalog?.get();
        if (snapshot === undefined || snapshot.joined.some((surface) => surface.id === surfaceId))
            return;
        catalog?.surfaceJoin(surfaceId as HappyAgentSurfaceId);
    };
    const shown = catalog?.get().chatsShown.has(surfaceId as HappyAgentSurfaceId);
    const found = shown ? catalog?.get().chats.get(surfaceId as HappyAgentSurfaceId) : undefined;
    if (found !== undefined) {
        void router.navigate({
            params: {
                chatAgentId: found.sessionId,
                chatGroupId: found.groupId,
                happyAgentId,
                surfaceId,
            },
            to: "/surfaces/$happyAgentId/$surfaceId/chat/$chatGroupId/$chatAgentId",
        });
        surfaceJoin();
        return;
    }
    void router.navigate({
        params: { happyAgentId, surfaceId },
        to: "/surfaces/$happyAgentId/$surfaceId",
    });
    surfaceJoin();
    // Not found yet in this run: it opens beside the Surface the way
    // the header's Chat opens it, saying so while it is found.
    if (shown && catalog)
        catalog
            .chatOpen(surfaceId as HappyAgentSurfaceId)
            .then((location) => surfaceChatShow(router, happyAgentId, surfaceId, location))
            .catch(() => undefined);
}

/**
 * Shows a quest, mission, task or post in the quest window. It opens over a
 * conversation or the Quests page when one is on screen, and over the Quests
 * page from anywhere else, or when `alone`. What it shows next takes its
 * place, one step Back returns from.
 */
export function happyAgentRouterQuestShow(
    router: HappyAgentRouter,
    happyAgentId: string,
    quest: HappyAgentQuestPlace,
    options: { readonly alone?: boolean; readonly replace?: boolean } = {},
): void {
    const { history } = router;
    const shown = options.alone ? undefined : happyAgentRoutePathParse(history.location.pathname);
    const missions = router.options.context?.happyAgents
        ?.get()
        .happyAgents.find((entry) => entry.id === happyAgentId)
        ?.session?.questMissions?.();
    // Opened anew, the window starts over; a post is on its node's board.
    if (happyAgentRouteQuest(shown) === undefined) missions?.modal().sectionsForget();
    if (quest.kind === "node" && quest.postId !== undefined)
        missions?.modal().sectionUpdate(quest.nodeId, "board");
    const path = happyAgentRoutePath(happyAgentRouteWithQuest(shown, happyAgentId, quest));
    if (options.replace) history.replace(path);
    else history.push(path);
    if (history.subscribers.size === 0) void router.load({ action: { type: "PUSH" } });
}

/** Closes the quest window, leaving the page under it as it was. */
export function happyAgentRouterQuestClose(router: HappyAgentRouter): void {
    if (router.history.questForget() && router.history.subscribers.size === 0)
        void router.load({ action: { type: "REPLACE" } });
}

/** What came of opening a Happy link. The reader is told nothing; an agent that asked is. */
export type HappyAgentLinkOpened =
    | { readonly kind: "opened" }
    | {
          readonly kind: "refused";
          readonly reason:
              | "unsupported"
              | "otherServer"
              | "notFound"
              | "noAccess"
              | "notReady"
              | "superseded";
      };
export type HappyAgentLinkOpening =
    | HappyAgentLinkOpened
    /** Its agent is still being read; `settled` never rejects. */
    | { readonly kind: "pending"; readonly settled: Promise<HappyAgentLinkOpened> };

const LINK_OPENED: HappyAgentLinkOpened = { kind: "opened" };

function linkRefused(
    reason: Extract<HappyAgentLinkOpened, { kind: "refused" }>["reason"],
): HappyAgentLinkOpened {
    return { kind: "refused", reason };
}

/**
 * Opens a Happy link the reader followed in a page the window shows — an
 * artifact or an HTML preview — on the Happy Agent on screen, exactly as the
 * same link in a message opens: an artifact beside the conversation, or in
 * the viewer when no conversation is on screen; an agent on its conversation,
 * a workspace or project where the reader left it, a Surface as its sidebar
 * row does, and a file read-only beside the conversation at the lines it named. A malformed link, one naming something
 * the reader's list does not hold, or a service or person does nothing.
 *
 * `happyAgentId` names the Happy Agent the link belongs to, as for a link from
 * outside the app; absent, it is the one on screen. A link that names an
 * instance opens only on the Happy Agent that is that instance.
 *
 * `asPage` opens the link as a page of its own, whatever is on screen, for a
 * link that is where the window is going rather than one followed from there.
 */
export function happyAgentRouterHappyLinkOpen(
    router: HappyAgentRouter,
    url: string,
    happyAgentId: string | undefined = router.options.context?.happyAgents?.get()
        .activeHappyAgentId,
    asPage = false,
): HappyAgentLinkOpening {
    linkReadToken += 1;
    const context = router.options.context;
    const directory = context?.happyAgents?.get();
    const target = directory?.happyAgents.find((entry) => entry.id === happyAgentId);
    const session = target?.session;
    if (context === undefined || happyAgentId === undefined || session === undefined)
        return linkRefused("notReady");
    const space = happyAgentSpaceLinkParse(url);
    if (space) {
        if (session.spaces?.() === undefined) return linkRefused("unsupported");
        happyAgentRouterSpaceOpen(router, happyAgentId, space.spaceId, space.preview);
        return LINK_OPENED;
    }
    // A link to one message, a kind happy-agent-client doesn't read yet, opens
    // its conversation as a link to it does, at that message.
    const message = happyMessageLinkParse(url);
    if (message?.kind === "agent") {
        const opening = happyAgentRouterHappyLinkOpen(
            router,
            `happy://agents/${message.agentId}`,
            happyAgentId,
            asPage,
        );
        void session.workspace
            .messageReveal(message.agentId as HappyAgentSessionId, message.messageId)
            .catch(() => undefined);
        return opening;
    }
    if (message?.kind === "channel") {
        void router.navigate({
            params: { channelId: message.channelId, happyAgentId },
            to: "/messaging/$happyAgentId/$channelId",
        });
        // A server that cannot read around a message opens the channel alone.
        if (session.messageWindowSupported?.())
            void session
                .messagingChannel?.(message.channelId as HappyMessagingChannelId)
                ?.messageReveal(message.messageId as HappyMessagingMessageId)
                .catch(() => undefined);
        return LINK_OPENED;
    }
    // A handbook page link is a kind happy-agent-client doesn't read yet. It
    // opens on the server it came from, where the page is the reader's to see
    // or a page that says it isn't here.
    const handbookItemId = happyAgentHandbookLinkParse(url);
    if (handbookItemId !== undefined) {
        if (session.handbook?.() === undefined) return linkRefused("unsupported");
        void router.navigate(handbookTo(happyAgentId, handbookItemId));
        return LINK_OPENED;
    }
    // A provider add link and a computer's monitor are settings pages
    // happy-agent-client doesn't read yet.
    const unlistedPage = happyAgentProviderAddPageOf(url) ?? happyAgentComputerMonitorPageOf(url);
    const link =
        unlistedPage === undefined
            ? parseHappyUrl(url)
            : {
                  type: "settings" as const,
                  page: unlistedPage,
                  setting: undefined,
                  instanceId: undefined,
              };
    if (link === undefined) return linkRefused("unsupported");
    if (link.instanceId !== undefined && link.instanceId !== target?.instanceId)
        return linkRefused("otherServer");
    if (link.type === "file") {
        const file = happyAgentFileLinkParse(url);
        if (file === undefined) return linkRefused("unsupported");
        const fileOpen = () => session.workspace.fileLinkOpen(file, fileTabKind(file.path));
        // A file is read beside a conversation. With none on screen, the one
        // whose file it is opens first, and the file beside it.
        const owner =
            file.target.type === "agent"
                ? `happy://agents/${file.target.agentId}`
                : `happy://workspaces/${file.target.workspaceId}`;
        if (!asPage && happyAgentRouterWorkspaceBeside(router)) {
            fileOpen();
            return LINK_OPENED;
        }
        const opening = happyAgentRouterHappyLinkOpen(router, owner, happyAgentId, asPage);
        const opened = async (result: HappyAgentLinkOpened): Promise<HappyAgentLinkOpened> => {
            if (result.kind !== "opened") return result;
            await router.load();
            fileOpen();
            return result;
        };
        if (opening.kind === "refused") return opening;
        return {
            kind: "pending",
            settled: opening.kind === "pending" ? opening.settled.then(opened) : opened(opening),
        };
    }
    if (link.type === "settings") {
        if (link.page === "notifications") {
            // This is a click explanation, never a destination restored at startup.
            if (asPage) return linkRefused("unsupported");
            router.history.phoneNotificationLink.noticeShow();
            return LINK_OPENED;
        }
        const section = happyAgentSettingsSectionOf(link.page);
        if (section === undefined) return linkRefused("unsupported");
        const computerId = happyAgentComputerMonitorLinkParse(link.page);
        if (computerId !== undefined) {
            if (session.computerMonitor?.(computerId) === undefined) return linkRefused("notFound");
            void router.navigate(settingsComputerMonitorTo(computerId));
            return LINK_OPENED;
        }
        void router.navigate({
            params: { section },
            state: linkedSettingState(link.setting),
            to: "/settings/$section",
        });
        happyAgentSettingsPageOpen(session, link.page);
        return LINK_OPENED;
    }
    // A file in a vault opens in its vault's tab on Happy Cloud, and on the
    // Files page elsewhere, once the vault's tree has been read and its path
    // names an item there.
    if (link.type === "vaultFile") {
        const { vaultId: surfaceId, path } = link.vaultFile;
        // After the vault's page has opened it on its root, which would close the file.
        void (
            target?.happyCloud === true
                ? router.navigate({
                      params: { happyAgentId, vaultId: surfaceId },
                      to: "/vaults/$happyAgentId/$vaultId",
                  })
                : router.navigate({
                      params: { happyAgentId, surfaceId },
                      to: "/files/$happyAgentId/$surfaceId",
                  })
        ).then(() =>
            happyAgentSurfaces(context, happyAgentId)
                ?.vault(surfaceId as HappyAgentSurfaceId)
                .pathOpen(path),
        );
        return LINK_OPENED;
    }
    // A sidebar folder joins the reader's sidebar, on top of the recents of
    // the space on screen unless it already stands there, and opens there.
    if (link.type === "folder") {
        const layout = session.sidebarLayout?.();
        if (!layout?.get().foldersOffered) return linkRefused("unsupported");
        const key = happyAgentSidebarFolderKey(link.folderId);
        layout.folderOpen(link.folderId);
        layout.itemSeen(key);
        context.sidebarCollapse?.rowReveal(key, [key]);
        return LINK_OPENED;
    }
    // A quest, mission or task opens in the quest window: over the conversation
    // on screen, or else over the Quests page. A server without them has the
    // quest's own task alone.
    if (link.type === "questNode") {
        const { questId, nodeId, postId } = link.questNode;
        const support = session.questMissions?.()?.support();
        if (support?.get() === "unknown")
            return linkWait(router, support.subscribe, () => {
                if (support.get() === "unknown") return undefined;
                const opening = happyAgentRouterHappyLinkOpen(router, url, happyAgentId, asPage);
                return opening.kind === "pending" ? undefined : opening;
            });
        if (support?.get() === "available") {
            happyAgentRouterQuestShow(
                router,
                happyAgentId,
                {
                    kind: "node",
                    questId,
                    nodeId,
                    ...(postId === undefined ? {} : { postId }),
                },
                { alone: asPage },
            );
            return LINK_OPENED;
        }
        return happyAgentRouterHappyLinkOpen(
            router,
            `happy://agents/${questId}`,
            happyAgentId,
            asPage,
        );
    }
    // A Space and a message were read above by their own parsers.
    if (link.type !== "reference") return linkRefused("unsupported");
    // A quest is its own task's agent, by the same ID.
    const reference =
        link.reference.kind === "quest"
            ? { ...link.reference, kind: "agent" as const }
            : link.reference;
    const side = happyAgentRouterSide(router);
    switch (reference.kind) {
        case "artifact":
            if (session.artifacts === undefined) return linkRefused("unsupported");
            // In the side pane on screen: the conversation's, a channel's
            // among people, or the page's own. Where there is none the panel
            // would open out of sight, so the artifact opens in the viewer as
            // a step of its own, and Back returns to the page it was followed
            // from. The viewer's address names no version; it shows the latest.
            if (!asPage && side?.happyAgentId === happyAgentId) {
                side.side.artifactOpen(reference.id as HappyAgentArtifactId, reference.version);
                side.side.itemSelect(`artifact:${reference.id}`);
                session.artifacts.opened(reference.id as HappyAgentArtifactId);
            } else if (!asPage && happyAgentRouterWorkspaceBeside(router))
                artifactBesideOpen({
                    place: router,
                    artifacts: session.artifacts,
                    panel: session.workspace.panel,
                    artifactId: reference.id as HappyAgentArtifactId,
                    ...(reference.version === undefined ? {} : { version: reference.version }),
                });
            else
                void router.navigate({
                    params: { artifactId: reference.id, happyAgentId },
                    to: "/artifacts/$happyAgentId/$artifactId",
                });
            return LINK_OPENED;
        case "vault":
            if (session.surfaces === undefined) return linkRefused("unsupported");
            // A Happy Agent's vaults are Surfaces, linked to as such; one named so still opens.
            if (
                target?.happyCloud !== true &&
                !messageReferenceSurfaceNames(session.surfaces.catalog().get()).has(reference.id)
            )
                return linkRefused("notFound");
            happyAgentRouterSurfaceOpen(router, context, happyAgentId, reference.id);
            return LINK_OPENED;
        // Each goes to it in Settings, as its row there opens it. Going there
        // is all a link does: it joins, attaches and changes nothing.
        case "computer":
            if (session.computerMonitor?.(reference.id) === undefined)
                return linkRefused("unsupported");
            void router.navigate(settingsComputerMonitorTo(reference.id));
            return LINK_OPENED;
        case "repository": {
            const repositories = session.repositories?.();
            if (repositories === undefined) return linkRefused("unsupported");
            // After the page is there, which is what shows the repository's dialog.
            void router
                .navigate({ params: { section: "repositories" }, to: "/settings/$section" })
                .then(() => repositories.repositoryOpen(reference.id));
            return LINK_OPENED;
        }
        case "channel":
            if ((session.messaging?.()?.get().status ?? "unavailable") === "unavailable")
                return linkRefused("unsupported");
            void router.navigate({
                params: { channelId: reference.id, happyAgentId },
                to: "/messaging/$happyAgentId/$channelId",
            });
            return LINK_OPENED;
        case "surface": {
            const surfaces = session.surfaces?.catalog();
            const catalog = surfaces?.get();
            // Until the Surfaces are read, one of them would pass for a channel.
            if (surfaces && catalog?.availability === "checking")
                return linkWait(router, surfaces.subscribe, () => {
                    if (surfaces.get().availability === "checking") return undefined;
                    const opening = happyAgentRouterHappyLinkOpen(
                        router,
                        url,
                        happyAgentId,
                        asPage,
                    );
                    return opening.kind === "pending" ? undefined : opening;
                });
            if (catalog && messageReferenceSurfaceNames(catalog).has(reference.id)) {
                happyAgentRouterSurfaceOpen(router, context, happyAgentId, reference.id);
                return LINK_OPENED;
            }
            // On Happy Cloud the address itself finds what the older link names.
            if (target?.happyCloud === true) {
                const channels = session.messaging?.()?.get();
                void (channels && messagingHolds(channels, reference.id)
                    ? router.navigate({
                          params: { channelId: reference.id, happyAgentId },
                          to: "/messaging/$happyAgentId/$channelId",
                      })
                    : router.navigate({
                          params: { happyAgentId, surfaceId: reference.id },
                          to: "/surfaces/$happyAgentId/$surfaceId",
                      }));
                return LINK_OPENED;
            }
            // A channel or a direct message is shared as its surface; it opens
            // among people, where one the reader is not in says so.
            const messaging = session.messaging?.()?.get();
            if (messaging === undefined || messaging.status === "unavailable")
                return linkRefused("notFound");
            void router.navigate({
                params: { channelId: reference.id, happyAgentId },
                to: "/messaging/$happyAgentId/$channelId",
            });
            return LINK_OPENED;
        }
        case "user":
            // A person opens on their profile, on a server whose members have one.
            if (session.messaging?.() === undefined) return linkRefused("unsupported");
            void router.navigate({
                params: { happyAgentId, userId: reference.id },
                to: "/people/$happyAgentId/$userId",
            });
            return LINK_OPENED;
        case "agent":
        case "workspace":
        case "project": {
            // An automaton's own agent talks on the automaton's page.
            const automata =
                reference.kind === "agent"
                    ? session.automata?.()?.list().get().automata
                    : undefined;
            const automaton = automata?.find((held) => held.agentId === reference.id);
            if (automaton !== undefined) {
                void router.navigate({
                    params: { automatonId: automaton.id, happyAgentId },
                    to: "/automata/$happyAgentId/$automatonId",
                });
                return LINK_OPENED;
            }
            const workspace = session.workspace.get();
            const entities = messageReferenceEntities(workspace.list);
            const entity = (
                reference.kind === "agent"
                    ? entities.agents
                    : reference.kind === "workspace"
                      ? entities.workspaces
                      : entities.projects
            ).get(reference.id);
            if (entity === undefined) {
                // An agent no listing holds, read by id, opens its conversation to
                // read: a task the reader left, a subtask of one they are not in.
                if (reference.kind !== "agent") return linkRefused("notFound");
                const titles = session.workspace.agentTitles();
                const open = (): HappyAgentLinkOpened | undefined => {
                    const read = titles.get().get(reference.id);
                    if (read === undefined) return undefined;
                    if (read.type === "missing") return linkRefused("notFound");
                    if (read.type === "private") {
                        // There, and not the reader's: the conversation on screen says so.
                        session.workspace.agentNoAccessShow();
                        return linkRefused("noAccess");
                    }
                    void happyAgentRouterConversationOpen(router, happyAgentId, {
                        groupId: read.workspaceId as HappyAgentGroupId,
                        sessionId: reference.id as HappyAgentSessionId,
                    });
                    return LINK_OPENED;
                };
                const known = open();
                if (known) return known;
                const opening = linkWait(router, titles.subscribe, open);
                titles.request([reference.id]);
                return opening;
            }
            // A bot the reader hid is put back in the sidebar when it is opened.
            const bot = workspace.list.bots.find(
                (entry) => entry.conversation.id === entity.agentId,
            );
            const attention = context.attention;
            if (
                bot !== undefined &&
                attention !== undefined &&
                happyAgentBotAttention(attention.get(), happyAgentId, bot.id) === "hidden"
            )
                attention.botHiddenUpdate(happyAgentId, bot.id, false);
            // A workspace or project opens where the reader left it, the way
            // its sidebar row does; an agent opens on its own conversation.
            const chatId = entity.agentId ?? workspace.groupResume.get(entity.groupId);
            if (chatId === undefined)
                happyAgentRouterGroupOpen(router, happyAgentId, entity.groupId);
            else
                happyAgentRouterConversationOpen(router, happyAgentId, {
                    groupId: entity.groupId,
                    sessionId: chatId as HappyAgentSessionId,
                });
            return LINK_OPENED;
        }
        default:
            // Services open nowhere, in a message or here.
            return linkRefused("unsupported");
    }
}

/**
 * Opens the Happy link this window was opened at, as a page of its own. Called
 * before the window is first drawn, it waits as long as that takes: through a
 * welcome or a setup, until the router has its context, its first address has
 * settled, and the Happy Agent has a session. Opened any earlier the link is
 * refused, or the first address's own redirect replaces it. Returns a stop.
 */
export function happyAgentRouterStartLinkOpen(
    router: HappyAgentRouter,
    url: string,
    happyAgentId: string,
): () => void {
    let waiting = true;
    const stop = router.subscribe("onResolved", () =>
        // The router marks the address settled only after it says so.
        queueMicrotask(() => {
            if (!waiting) return;
            const opening = happyAgentRouterHappyLinkOpen(router, url, happyAgentId, true);
            // A session arriving loads the address again, which asks again.
            if (opening.kind === "refused" && opening.reason === "notReady") return;
            waiting = false;
            stop();
        }),
    );
    return () => {
        waiting = false;
        stop();
    };
}

/** How long a link waits for what it names to be read. */
const LINK_READ_WAIT_MS = 10_000;
/** Counts links opened, so a link still waiting on its read gives way to a later one. */
let linkReadToken = 0;

/**
 * A link whose target is not read yet: `open` is asked at each change until it
 * answers, or not at all when the read fails, which the stores do not say, so
 * the wait is bounded. Anything opened meanwhile, by a link or any other way,
 * wins.
 */
function linkWait(
    router: HappyAgentRouter,
    subscribe: (listener: () => void) => () => void,
    open: () => HappyAgentLinkOpened | undefined,
): HappyAgentLinkOpening {
    const token = ++linkReadToken;
    const from = router.state.location.href;
    const superseded = (): boolean =>
        token !== linkReadToken || router.state.location.href !== from;
    let settle: (opened: HappyAgentLinkOpened) => void = () => undefined;
    const settled = new Promise<HappyAgentLinkOpened>((resolve) => {
        settle = resolve;
    });
    const stop = (opened: HappyAgentLinkOpened): void => {
        clearTimeout(timer);
        unsubscribe();
        settle(opened);
    };
    const unsubscribe = subscribe(() => {
        const opened = superseded() ? linkRefused("superseded") : open();
        if (opened) stop(opened);
    });
    const timer = setTimeout(() => stop(linkRefused("notFound")), LINK_READ_WAIT_MS);
    return { kind: "pending", settled };
}

/**
 * Addresses one local session: the single place that turns a session's location
 * into a local URL. The desktop shell never hand-builds one.
 */
export function happyAgentRouterConversationOpen(
    router: HappyAgentRouter,
    happyAgentId: string,
    location: HappyAgentSessionLocation,
    replace = false,
): Promise<void> {
    return router.navigate({
        ...(replace ? { replace: true } : {}),
        params: { chatId: location.sessionId, groupId: location.groupId, happyAgentId },
        to: "/chats/$happyAgentId/$groupId/$chatId",
    });
}

/** The conversation addresses, the workspace proper rather than the window's other pages. */
const CONVERSATION_ROUTES = [
    chatsIndexRoute,
    groupRoute,
    projectPageRoute,
    chatRoute,
    groupFileRoute,
    chatFileRoute,
];

/**
 * The side pane of the channel on screen, and the Happy Agent it is on;
 * undefined while no channel among people is on screen.
 */
function happyAgentRouterMessagingSide(
    router: HappyAgentRouter,
): { readonly happyAgentId: string; readonly side: HappyMessagingSideStore } | undefined {
    const match = router.state.matches.find((candidate) => {
        const id: string = candidate.routeId;
        return id === messagingChannelRoute.id;
    });
    if (match === undefined) return undefined;
    const params = match.params as { happyAgentId?: string; channelId?: string };
    if (params.happyAgentId === undefined || params.channelId === undefined) return undefined;
    const side = router.options.context?.happyAgents
        ?.get()
        .happyAgents.find((entry) => entry.id === params.happyAgentId)
        ?.session?.messagingSide?.(params.channelId as HappyMessagingChannelId);
    return side === undefined ? undefined : { happyAgentId: params.happyAgentId, side };
}

/**
 * The page on screen that has a side pane of its own and no conversation, by
 * the name its pane is kept under; undefined on any other. A conversation, a
 * channel, a Surface and an automaton show what is opened from them their own
 * way, an artifact's own page shows an artifact, and Settings has no pane.
 */
function pageSideKeyOf(matched: Iterable<string>): string | undefined {
    const keys = new Map<string, string>([
        [chatsIndexRoute.id, "start"],
        [botCreateRoute.id, "botCreate"],
        [taskCreateRoute.id, "taskCreate"],
        [bugReportCreateRoute.id, "bugReportCreate"],
        [inboxRoute.id, "inbox"],
        [feedRoute.id, "feed"],
        [userProfileRoute.id, "people"],
        [pipelinesRoute.id, "pipelines"],
        [pipelineRoute.id, "pipelines"],
        [pipelineRunRoute.id, "pipelines"],
        [handbookRoute.id, "handbook"],
        [handbookItemRoute.id, "handbook"],
        [memoryRoute.id, "memory"],
        [memoryEntityRoute.id, "memory"],
        [filesRoute.id, "files"],
        [filesVaultRoute.id, "files"],
        [filesItemRoute.id, "files"],
        [vaultRoute.id, "vault"],
        [vaultItemRoute.id, "vault"],
        [automationsRoute.id, "automations"],
        [widgetsRoute.id, "widgets"],
        [widgetRoute.id, "widgets"],
    ]);
    for (const routeId of matched) {
        const key = keys.get(routeId);
        if (key !== undefined) return key;
    }
    return undefined;
}

/** The side pane on screen that is a channel's or a page's own, and the Happy Agent it is on. */
function happyAgentRouterSide(
    router: HappyAgentRouter,
): { readonly happyAgentId: string; readonly side: HappyMessagingSideStore } | undefined {
    const messagingSide = happyAgentRouterMessagingSide(router);
    if (messagingSide !== undefined) return messagingSide;
    const page = pageSideKeyOf(router.state.matches.map((match) => match.routeId));
    const directory = router.options.context?.happyAgents?.get();
    if (page === undefined || directory === undefined) return undefined;
    const happyAgentId = directory.activeHappyAgentId;
    const side = directory.happyAgents
        .find((entry) => entry.id === happyAgentId)
        ?.session?.pageSide?.(page);
    return happyAgentId === undefined || side === undefined ? undefined : { happyAgentId, side };
}

/**
 * Whether the workspace's side panel is on screen to open something in: the
 * window addresses a conversation or its folder, not the empty workspace.
 */
function happyAgentRouterWorkspaceBeside(router: HappyAgentRouter): boolean {
    return (
        happyAgentRouterWorkspaceVisible(router) &&
        router.state.matches.some(
            (match) => (match.params as { groupId?: string }).groupId !== undefined,
        )
    );
}

/**
 * Opens a web link Happy itself offered, such as one clicked in a message, in
 * a tab of the side pane on screen, in the person's own profile: the open
 * channel's among people, the page's own, or else the workspace's, which
 * follows the chat or task it shows. The pane opens if it was folded away.
 */
export function happyAgentRouterWebLinkOpen(router: HappyAgentRouter, url: string): void {
    const side = happyAgentRouterSide(router);
    if (side !== undefined) {
        side.side.pageOpen(url);
        return;
    }
    const directory = router.options.context?.happyAgents?.get();
    directory?.happyAgents
        .find((entry) => entry.id === directory.activeHappyAgentId)
        ?.session?.workspace.panel.browserLinkAdd(url);
}

/** Whether a web link has a side pane on screen to open in; without one it would open out of sight. */
export function happyAgentRouterWebLinkBeside(router: HappyAgentRouter): boolean {
    return (
        happyAgentRouterSide(router) !== undefined ||
        (happyAgentRouterWorkspaceVisible(router) &&
            router.state.matches.some(
                (match) => (match.params as { chatId?: string }).chatId !== undefined,
            ))
    );
}

/** Uses the router's explicit route identity, never a pathname convention. */
export function happyAgentRouterWorkspaceVisible(router: HappyAgentRouter): boolean {
    // A route's id is given when a router builds the tree, not when the module
    // loads, so it is read at the call.
    const ids = new Set<string>(CONVERSATION_ROUTES.map((route) => route.id));
    return router.state.matches.some((match) => ids.has(match.routeId));
}

/**
 * Leaves an artifact for wherever it was opened from — the catalog, or the chat
 * whose panel listed it. A window opened straight onto an artifact has nowhere
 * behind it, so it lands on the catalog in place rather than growing a step
 * that Back would return to the artifact through.
 */
export function happyAgentRouterArtifactClose(
    router: HappyAgentRouter,
    happyAgentId: string,
): void {
    if (router.history.canGoBack()) {
        router.history.back();
        return;
    }
    void router.navigate({
        params: { happyAgentId },
        replace: true,
        to: "/artifacts/$happyAgentId",
    });
}

/**
 * Addresses a group that holds no conversation yet, such as a worktree the
 * reader has just added. The conversation started in it re-addresses the same
 * group through `happyAgentRouterConversationOpen` once it exists.
 */
export function happyAgentRouterGroupOpen(
    router: HappyAgentRouter,
    happyAgentId: string,
    groupId: string,
): void {
    void router.navigate({
        params: { groupId, happyAgentId },
        to: "/chats/$happyAgentId/$groupId",
    });
}

/**
 * Removes a closed file tab from this window's navigation stack. A current file
 * lands on the nearest surviving destination; a file that was the window's only
 * destination uncovers its addressed session or workspace.
 */
export function happyAgentRouterFileForget(
    router: HappyAgentRouter,
    happyAgentId: string,
    groupId: string,
    path: string,
): void {
    const changed = router.history.fileForget(happyAgentId, groupId, path);
    if (changed && router.history.subscribers.size === 0)
        void router.load({ action: { type: "REPLACE" } });
}

/**
 * Takes bot subtasks the host stopped listing out of this window's navigation.
 * Each removed conversation's remembered addresses go, so Back never reopens a
 * task that was archived. A reader who stood in one is then put on `open`, the
 * nearest conversation above it that is still listed, in place of where they
 * were rather than as a new step.
 */
export function happyAgentRouterSubtasksForget(
    router: HappyAgentRouter,
    happyAgentId: string,
    removed: readonly HappyAgentSessionLocation[],
    open: HappyAgentSessionLocation | undefined,
): void {
    // Read before the stack is repaired: the repair itself moves a reader off
    // a removed conversation, and only one who stood there is moved on again.
    const shown = happyAgentRoutePathParse(router.history.location.pathname);
    const stoodInRemoved =
        (shown?.kind === "chat" || shown?.kind === "file") &&
        shown.happyAgentId === happyAgentId &&
        removed.some((location) => location.sessionId === shown.chatId);
    let changed = false;
    for (const location of removed)
        changed =
            router.history.sessionForget(happyAgentId, location.groupId, location.sessionId) ||
            changed;
    if (open !== undefined && stoodInRemoved) {
        void router.navigate({
            params: { chatId: open.sessionId, groupId: open.groupId, happyAgentId },
            replace: true,
            to: "/chats/$happyAgentId/$groupId/$chatId",
        });
        return;
    }
    if (changed && router.history.subscribers.size === 0)
        void router.load({ action: { type: "REPLACE" } });
}

/**
 * Takes a group that stopped existing out of this window's navigation — archived
 * here, or from another window or machine.
 *
 * Every remembered address naming it goes, not just the one on screen: one
 * archive kills the workspace and each conversation opened inside it. The stack
 * is an array rather than the browser's, so they are removed outright.
 *
 * It moves nobody who was not standing on what went. A Happy Agent reports the removal
 * whether or not this window shows it, so a reader on another project, the Happy Agent's
 * list, or settings keeps their place while dead addresses drop from behind.
 */
export function happyAgentRouterGroupForget(
    router: HappyAgentRouter,
    happyAgentId: string,
    groupId: string,
): void {
    const changed = router.history.groupForget(happyAgentId, groupId);
    // A rendered window is subscribed to its own history and reloads from the
    // notification above. One that is not — a window still starting up — has to
    // be told, the same way the router tells itself when it commits a location
    // with nothing listening.
    if (changed && router.history.subscribers.size === 0)
        void router.load({ action: { type: "REPLACE" } });
}

/**
 * Takes one place that stopped being the reader's out of this window's
 * navigation — a channel left or removed, here or elsewhere, or an entry
 * closed from the sidebar while it was on screen. A reader standing on it
 * lands on the nearest place behind it; anyone else keeps their place.
 */
export function happyAgentRouterPlaceForget(
    router: HappyAgentRouter,
    place: HappyAgentRoute,
): void {
    const changed = router.history.placeForget(place);
    if (changed && router.history.subscribers.size === 0)
        void router.load({ action: { type: "REPLACE" } });
}

/**
 * Takes every place a sidebar entry stands for out of this window's navigation,
 * the entry having been closed: neither Back nor closing another place then
 * lands on it. Other entries of its kind, such as another artifact, stay.
 */
function happyAgentRouterEntryForget(
    router: HappyAgentRouter,
    happyAgent: Parameters<typeof happyAgentRouteVisit>[1],
    key: HappyAgentSidebarItemKey,
): void {
    const changed = router.history.placesForget(
        (route) => happyAgentRouteVisit(route, happyAgent) === key,
    );
    if (changed && router.history.subscribers.size === 0)
        void router.load({ action: { type: "REPLACE" } });
}

/** Forgets every place in one connection whose sign-in ended. */
export function happyAgentRouterConnectionForget(
    router: HappyAgentRouter,
    happyAgentId: string,
): void {
    const changed = router.history.connectionForget(happyAgentId);
    if (changed && router.history.subscribers.size === 0)
        void router.load({ action: { type: "REPLACE" } });
}

/**
 * Closes settings: every settings page leaves this window's navigation and the
 * reader is back where they were before opening it, or on the home address
 * when the window has been nowhere else.
 */
export function happyAgentRouterSettingsClose(router: HappyAgentRouter): void {
    const changed = router.history.settingsForget();
    if (changed && router.history.subscribers.size === 0)
        void router.load({ action: { type: "REPLACE" } });
}

/**
 * Creates deterministic local-router history for application and navigation
 * tests. The starting point is given as a URL because that is what those tests
 * are about — which place a URL addresses — and it is parsed here exactly as one
 * arriving from the document would be.
 */
export function happyAgentMemoryHistoryCreate(
    initialUrl = "/chats/local",
): HappyAgentRouterHistory {
    const route = happyAgentRoutePathParse(initialUrl);
    return happyAgentHistoryCreate({ initialEntries: route ? [route] : [] });
}

/**
 * The stack every window navigates. It is this application's own array rather
 * than the browser's, so an address that stops existing can be removed from it;
 * the document URL only mirrors where the reader is. A window given somewhere to
 * keep it reopens where it was left.
 */
function defaultHistory(): HappyAgentRouterHistory {
    return happyAgentHistoryCreate();
}

export type HappyAgentRouter = ReturnType<typeof happyAgentRouterCreate>;

/**
 * Registers this window's route tree as the one every router helper is typed
 * against. There is exactly one router in this application, so `navigate`,
 * `redirect`, and `useParams` can name its addresses directly and a path or
 * parameter that does not exist stops being a compile error waiting to happen.
 */
declare module "@tanstack/react-router" {
    interface Register {
        router: HappyAgentRouter;
    }
    interface HistoryState {
        /** The setting a link opened this settings page on; the address names the page alone. */
        linkedSetting?: HappyAgentLinkedSetting;
    }
}
