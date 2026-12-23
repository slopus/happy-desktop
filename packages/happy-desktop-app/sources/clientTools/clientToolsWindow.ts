import {
    featureAvailabilityStoreNone,
    featureAvailable,
    formatHappyReferenceUrl,
    happyAgentDraftAppended,
    happyAgentHandbookLinkFormat,
    happyMessageLinkParse,
    parseHappyUrl,
    type HappyAgentArtifactId,
    type HappyAgentClientToolTab,
    type HappyAgentClientToolView,
    type HappyAgentClientToolsWindow,
    type HappyAgentGroupId,
    type HappyAgentSessionId,
    type HappyAgentSessionLocation,
    type HappyAgentSettingsStore,
} from "happy-desktop-state";
import type {
    AppHappyAgentDirectoryStore,
    AppHappyAgentEntry,
    AppHappyAgentSession,
} from "../AppHappyAgentView";
import {
    messageReferenceChannelNames,
    messageReferenceEntities,
    messageReferenceSurfaceNames,
} from "../messageReferences";
import type { HappyAgentChatWindow } from "../navigation/happyAgentChatWindow";
import {
    happyAgentRoutePath,
    happyAgentRoutePathParse,
    type HappyAgentRoute,
} from "../navigation/happyAgentRoute";
import {
    happyAgentRouterConversationOpen,
    happyAgentRouterFocused,
    happyAgentRouterHappyLinkOpen,
    happyAgentRouterWebLinkBeside,
    happyAgentRouterWebLinkOpen,
    happyAgentRouterWorkspaceVisible,
    type HappyAgentLinkOpened,
    type HappyAgentRouter,
} from "../navigation/happyAgentRouter";

/** What a host gives one connection's client tools to act in its window. */
export interface AppClientToolsHost {
    readonly happyAgentId: string;
    readonly happyAgents: Pick<
        AppHappyAgentDirectoryStore,
        "get" | "subscribe" | "happyAgentActivate"
    >;
    /** The connection's own router; undefined until its surface exists. */
    readonly router: () => HappyAgentRouter | undefined;
    readonly settings: Pick<HappyAgentSettingsStore, "get">;
    /** Opens a web address in the person's own browser. */
    readonly externalLinkOpen: (url: string) => Promise<void> | void;
    /** Set in a window that shows one conversation and nothing else. */
    readonly chatWindow?: HappyAgentChatWindow;
    /** Opens a conversation, by its route path, in a window of its own. */
    readonly chatWindowOpen?: (path: string) => Promise<void>;
}

const REFUSALS: Readonly<
    Record<Extract<HappyAgentLinkOpened, { kind: "refused" }>["reason"], string>
> = {
    unsupported: "This app can't open that link.",
    otherServer: "That link belongs to another server.",
    notFound: "Nothing with that link was found on this server.",
    noAccess: "The person has no access to that conversation.",
    notReady: "This server is not connected in the app right now.",
    superseded: "The person went somewhere else before it opened.",
};

/** How long a page may take to come up before what is on screen is read anyway. */
const SETTLE_MS = 3_000;

/** How long a conversation no listing holds may take to be read by its id. */
const LOCATION_READ_MS = 10_000;

/**
 * Acts in one window for the agents of one connection, through the same
 * router and stores the person's own clicks go through.
 */
export function appClientToolsWindowCreate(host: AppClientToolsHost): HappyAgentClientToolsWindow {
    const { chatWindow, happyAgentId } = host;
    const entry = (): AppHappyAgentEntry | undefined =>
        host.happyAgents.get().happyAgents.find((candidate) => candidate.id === happyAgentId);
    const session = (): AppHappyAgentSession => {
        const found = entry()?.session;
        if (!found) throw new Error(REFUSALS.notReady);
        return found;
    };
    const router = (): HappyAgentRouter => {
        const found = host.router();
        if (!found) throw new Error(REFUSALS.notReady);
        return found;
    };
    /** Whether the person is looking at this connection rather than another. */
    const shown = (): boolean =>
        (host.happyAgents.get().activeHappyAgentId ?? happyAgentId) === happyAgentId;
    /** Brings this connection to the front, as choosing it in the rail does. */
    const activate = (): void => {
        if (!shown()) host.happyAgents.happyAgentActivate(happyAgentId);
    };
    const settled = async (target: HappyAgentRouter, signal: AbortSignal): Promise<void> => {
        const until = Date.now() + SETTLE_MS;
        do await new Promise((resolve) => setTimeout(resolve, 50));
        while (!signal.aborted && target.state.status === "pending" && Date.now() < until);
    };
    const routeOpen = async (route: HappyAgentRoute, signal: AbortSignal): Promise<void> => {
        const target = router();
        const path = happyAgentRoutePath(route);
        activate();
        if (target.history.location.pathname !== path) target.history.push(path);
        await settled(target, signal);
        if (target.history.location.pathname !== path)
            throw new Error("The app went somewhere else instead.");
    };

    /**
     * Where a conversation is opened, found as a link to it finds it: among
     * all the listings, tasks and their subtasks included, or else read by id.
     */
    const locationRead = async (agentId: string): Promise<HappyAgentSessionLocation> => {
        const { workspace } = session();
        const at = (groupId: string): HappyAgentSessionLocation => ({
            groupId: groupId as HappyAgentGroupId,
            sessionId: agentId as HappyAgentSessionId,
        });
        const listed = messageReferenceEntities(workspace.get().list).agents.get(agentId);
        if (listed) return at(listed.groupId);
        const titles = workspace.agentTitles();
        titles.request([agentId]);
        const until = Date.now() + LOCATION_READ_MS;
        for (;;) {
            const read = titles.get().get(agentId);
            if (read?.type === "ready") return at(read.workspaceId);
            if (read?.type === "private") throw new Error(REFUSALS.noAccess);
            if (read?.type === "missing" || Date.now() >= until)
                throw new Error("No such conversation was found on this server.");
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
    };

    /** The path of the conversation a link names, or words for the agent on why there is none. */
    const conversationPath = async (url: string): Promise<string> => {
        const current = session();
        const message = happyMessageLinkParse(url);
        const link = message ? undefined : parseHappyUrl(url);
        if (link?.instanceId !== undefined && link.instanceId !== entry()?.instanceId)
            throw new Error(REFUSALS.otherServer);
        const reference = link?.type === "reference" ? link.reference : undefined;
        const agentId =
            message?.kind === "agent"
                ? message.agentId
                : reference?.kind === "agent"
                  ? reference.id
                  : undefined;
        if (agentId !== undefined) {
            const location = await locationRead(agentId);
            return happyAgentRoutePath({
                kind: "chat",
                happyAgentId,
                groupId: location.groupId,
                chatId: location.sessionId,
            });
        }
        const channelId =
            message?.kind === "channel"
                ? message.channelId
                : reference?.kind === "surface"
                  ? reference.id
                  : undefined;
        const messaging = current.messaging?.()?.get();
        const channel = [
            ...(messaging?.channels ?? []),
            ...(messaging?.dms ?? []),
            ...(messaging?.hidden ?? []),
        ].some((joined) => joined.channel.id === channelId);
        if (channelId === undefined || !channel)
            throw new Error(
                "Only a link to a conversation opens in a window of its own: an agent, or a channel or direct message the person is in.",
            );
        return happyAgentRoutePath({ kind: "messagingChannel", happyAgentId, channelId });
    };

    const { chatWindowOpen } = host;
    return {
        ready: () => entry()?.session !== undefined && host.router() !== undefined,
        subscribe(listener) {
            let shown: AppHappyAgentSession | undefined;
            let releases: readonly (() => void)[] = [];
            const follow = (): void => {
                const next = entry()?.session;
                if (next === shown) return;
                shown = next;
                for (const release of releases) release();
                // A chat window has no sections, so these say nothing about it.
                releases =
                    next === undefined || chatWindow
                        ? []
                        : [
                              next.featureAvailability?.()?.subscribe(listener),
                              next.automata?.()?.list().subscribe(listener),
                          ].flatMap((release) => release ?? []);
            };
            const unsubscribe = host.happyAgents.subscribe(() => {
                follow();
                listener();
            });
            follow();
            return () => {
                unsubscribe();
                for (const release of releases) release();
            };
        },
        tabs: () => (chatWindow ? [] : tabsOf(entry())),
        drafts: chatWindow === undefined || chatWindow.agentId !== undefined,
        ...(chatWindow?.agentId === undefined ? {} : { draftAgentId: chatWindow.agentId }),
        viewRead() {
            // Another server's names are not this server's to learn.
            if (!shown()) return { kind: "other_server" };
            const route = happyAgentRoutePathParse(
                happyAgentRouterFocused(router()).history.location.pathname,
            );
            return route ? viewOf(route, session()) : { kind: "other" };
        },
        async linkOpen(url, signal) {
            session();
            if (chatWindow && !chatWindow.linkHere(url))
                throw new Error(
                    "This window shows one conversation, and that link leads out of it. Use the app's main window.",
                );
            if (parseHappyUrl(url)?.type === "file" && !happyAgentRouterWorkspaceVisible(router()))
                throw new Error("A file opens beside a conversation. Open a conversation first.");
            activate();
            const target = happyAgentRouterFocused(router());
            const opening = happyAgentRouterHappyLinkOpen(target, url, happyAgentId);
            const opened = opening.kind === "pending" ? await opening.settled : opening;
            if (opened.kind === "refused") throw new Error(REFUSALS[opened.reason]);
            await settled(target, signal);
        },
        tabOpen: (tab, signal) => routeOpen(tabRoute(tab, happyAgentId), signal),
        async draftAppend(text, agentId, signal) {
            const { workspace } = session();
            const target = router();
            /** Whether the message box on screen, of this conversation where one is named, holds the text. */
            const shownIn = (sessionId: HappyAgentSessionId | undefined): boolean => {
                if (!shown()) return false;
                const route = happyAgentRoutePathParse(target.history.location.pathname);
                const { conversation, taskCreate } = workspace.get();
                if (route?.kind === "taskCreate")
                    return (
                        sessionId === undefined &&
                        taskCreate?.composer.get().text.includes(text) === true
                    );
                return (
                    route?.kind === "chat" &&
                    conversation.type === "ready" &&
                    conversation.value.conversationId === route.chatId &&
                    (sessionId === undefined || sessionId === route.chatId) &&
                    conversation.value.composer.get().text.includes(text)
                );
            };
            const shownWait = async (sessionId?: HappyAgentSessionId): Promise<boolean> => {
                await settled(target, signal);
                const until = Date.now() + SETTLE_MS;
                while (!shownIn(sessionId) && !signal.aborted && Date.now() < until)
                    await new Promise((resolve) => setTimeout(resolve, 50));
                return shownIn(sessionId);
            };
            if (agentId !== undefined) {
                const location = await locationRead(agentId);
                if (signal.aborted) return { shown: false };
                await workspace.draftAppend(location.sessionId, text);
                if (signal.aborted) return { shown: false };
                activate();
                // The draft holds the text by now, whatever becomes of opening it.
                happyAgentRouterConversationOpen(target, happyAgentId, location).catch(
                    () => undefined,
                );
                return { shown: await shownWait(location.sessionId) };
            }
            activate();
            if (workspace.get().taskDraftsSupported === true) {
                workspace.taskDraftOpen(text);
                // The new task tells nobody whether it was made, so only seeing
                // the text there says that it was kept.
                if (await shownWait()) return { shown: true };
                throw new Error(
                    "The new task did not open in time. The text may still appear in one: ask the person before trying again.",
                );
            }
            workspace.taskCreateOpen();
            const composer = workspace.get().taskCreate?.composer;
            if (!composer) throw new Error("A new task can't be started here right now.");
            const appended = happyAgentDraftAppended(composer.get().text, text);
            if (appended !== undefined) workspace.taskCreateMessageUpdate(appended);
            void target.navigate({ params: { happyAgentId }, to: "/tasks/new/$happyAgentId" });
            return { shown: await shownWait() };
        },
        async webPageOpen(url) {
            const target = host.router();
            const focused = target && happyAgentRouterFocused(target);
            // Beside the conversation on screen, when that is where the person's
            // links open and there is one of this server's to open it beside.
            if (
                focused &&
                shown() &&
                host.settings.get().linkOpenPlacement !== "browser" &&
                happyAgentRouterWebLinkBeside(focused)
            )
                happyAgentRouterWebLinkOpen(focused, url);
            else await host.externalLinkOpen(url);
        },
        ...(chatWindowOpen
            ? {
                  windowOpen: async (url: string, signal: AbortSignal) => {
                      const path = await conversationPath(url);
                      if (!signal.aborted) await chatWindowOpen(path);
                  },
              }
            : {}),
    };
}

/** The sections the sidebar offers for this server, and Settings. */
function tabsOf(happyAgent: AppHappyAgentEntry | undefined): readonly HappyAgentClientToolTab[] {
    const session = happyAgent?.session;
    if (!session) return [];
    const features = (session.featureAvailability?.() ?? featureAvailabilityStoreNone).get();
    const cloud = happyAgent.happyCloud === true;
    const offered: readonly (readonly [HappyAgentClientToolTab, boolean])[] = [
        ["activity", true],
        ["artifacts", true],
        ["widgets", session.widgets?.()?.availability() === "available"],
        ["handbook", session.handbook?.() !== undefined],
        ["memory", cloud && featureAvailable(features, "memory")],
        ["files", cloud && session.surfaces !== undefined],
        ["automations", session.automata?.()?.list().get().availability === "available"],
        [
            "pipelines",
            session.pipelines?.() !== undefined && featureAvailable(features, "pipelines"),
        ],
        ["settings", true],
    ];
    return offered.flatMap(([tab, shown]) => (shown ? [tab] : []));
}

function tabRoute(tab: HappyAgentClientToolTab, happyAgentId: string): HappyAgentRoute {
    switch (tab) {
        case "activity":
            return { kind: "feed", happyAgentId };
        case "settings":
            return { kind: "settingsSection", section: "general" };
        case "artifacts":
        case "widgets":
        case "handbook":
        case "memory":
        case "files":
        case "automations":
        case "pipelines":
            return { kind: tab, happyAgentId };
    }
}

/** A place as an agent reads it: a link that opens it again, what kind it is, and what it is called. */
function viewOf(route: HappyAgentRoute, session: AppHappyAgentSession): HappyAgentClientToolView {
    const view = (kind: string, url?: string, title?: string): HappyAgentClientToolView => ({
        kind,
        ...(url === undefined ? {} : { url }),
        ...(title ? { title } : {}),
    });
    const entities = () => messageReferenceEntities(session.workspace.get().list);
    switch (route.kind) {
        case "chat":
        case "file": {
            const { chatId } = route;
            if (chatId === undefined)
                return view("workspace", formatHappyReferenceUrl(workspaceRef(route.groupId)));
            const read = session.workspace.agentTitles().get().get(chatId);
            return view(
                "conversation",
                formatHappyReferenceUrl({ kind: "agent", id: chatId }),
                entities().agents.get(chatId)?.label ??
                    (read?.type === "ready" ? read.title : undefined),
            );
        }
        case "group": {
            const project = entities().projects.get(route.groupId);
            return project
                ? view(
                      "project",
                      formatHappyReferenceUrl({ kind: "project", id: route.groupId }),
                      project.label,
                  )
                : view(
                      "workspace",
                      formatHappyReferenceUrl(workspaceRef(route.groupId)),
                      entities().workspaces.get(route.groupId)?.label,
                  );
        }
        case "messagingChannel": {
            const messaging = session.messaging?.()?.get();
            const name = messaging
                ? messageReferenceChannelNames(messaging).get(route.channelId)
                : undefined;
            return view(
                name === undefined ? "direct_message" : "channel",
                formatHappyReferenceUrl({ kind: "surface", id: route.channelId }),
                name,
            );
        }
        case "surface": {
            const catalog = session.surfaces?.catalog().get();
            return view(
                "surface",
                formatHappyReferenceUrl({ kind: "surface", id: route.surfaceId }),
                catalog && messageReferenceSurfaceNames(catalog).get(route.surfaceId),
            );
        }
        case "files": {
            if (route.surfaceId === undefined) return view("files");
            const catalog = session.surfaces?.catalog().get();
            return view(
                "vault",
                formatHappyReferenceUrl({ kind: "surface", id: route.surfaceId }),
                catalog && messageReferenceSurfaceNames(catalog).get(route.surfaceId),
            );
        }
        case "artifact": {
            const read = session.artifacts
                ?.titles()
                .get()
                .get(route.artifactId as HappyAgentArtifactId);
            return view(
                "artifact",
                formatHappyReferenceUrl({ kind: "artifact", id: route.artifactId }),
                read?.type === "ready" ? read.title : undefined,
            );
        }
        case "space":
            return view(
                "space",
                `happy://spaces/${route.spaceId}${route.preview ? "?preview=true" : ""}`,
            );
        case "handbook":
            return route.itemId === undefined
                ? view("handbook")
                : view("handbook_page", happyAgentHandbookLinkFormat(route.itemId));
        case "userProfile":
            return view("person", formatHappyReferenceUrl({ kind: "user", id: route.userId }));
        case "settingsSection": {
            const url = `happy://settings/${route.section}`;
            return view(
                "settings",
                parseHappyUrl(url) === undefined ? undefined : url,
                route.section,
            );
        }
        case "settings":
        case "settingsPlugin":
        case "settingsHandbookItem":
        case "settingsComputerMonitor":
        case "settingsClusterSecret":
            return view("settings");
        case "feed":
            return view("activity");
        case "taskCreate":
            return view("new_task");
        case "botCreate":
            return view("new_bot");
        case "bugReportCreate":
            return view("bug_report");
        case "pipelineRun":
            return view("pipeline_run");
        case "happyAgent":
        case "chats":
        case "home":
            return view("home");
        case "artifacts":
        case "automations":
        case "automaton":
        case "blueprint":
        case "inbox":
        case "memory":
        case "pipeline":
        case "pipelines":
        case "plugin":
        case "plugins":
        case "spaces":
        case "widgets":
            return view(route.kind);
    }
}

function workspaceRef(id: string) {
    return { kind: "workspace", id } as const;
}
