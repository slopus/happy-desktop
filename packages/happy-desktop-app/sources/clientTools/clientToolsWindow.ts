import {
    featureAvailabilityStoreNone,
    featureAvailable,
    formatHappyReferenceUrl,
    happyAgentDraftAppended,
    happyAgentHandbookLinkFormat,
    happyAgentVaultUrl,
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

/** How long a page, or the text in a message box, may take to be on screen. */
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
    /** Waits until the page a router was sent to is the one on screen. */
    const settled = async (target: HappyAgentRouter, signal: AbortSignal): Promise<void> => {
        const on = await changeWait(
            () => routerSettled(target) || undefined,
            () => [(listener) => target.subscribe("onResolved", listener)],
            SETTLE_MS,
            signal,
        );
        if (!on) throw new Error("The page did not come up in time. It may still appear.");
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
    const locationRead = async (
        agentId: string,
        signal: AbortSignal,
    ): Promise<HappyAgentSessionLocation> => {
        const { workspace } = session();
        const at = (groupId: string): HappyAgentSessionLocation => ({
            groupId: groupId as HappyAgentGroupId,
            sessionId: agentId as HappyAgentSessionId,
        });
        const listed = messageReferenceEntities(workspace.get().list).agents.get(agentId);
        if (listed) return at(listed.groupId);
        const titles = workspace.agentTitles();
        titles.request([agentId]);
        const read = await changeWait(
            () => titles.get().get(agentId),
            () => [titles.subscribe],
            LOCATION_READ_MS,
            signal,
        );
        if (read?.type === "ready") return at(read.workspaceId);
        throw new Error(
            read?.type === "private"
                ? REFUSALS.noAccess
                : "No such conversation was found on this server.",
        );
    };

    /** The path of the conversation a link names, or words for the agent on why there is none. */
    const conversationPath = async (url: string, signal: AbortSignal): Promise<string> => {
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
            const location = await locationRead(agentId, signal);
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
                : reference?.kind === "surface" || reference?.kind === "channel"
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
            const focused = happyAgentRouterFocused(router());
            // While another page is on its way, the one still on screen.
            const { resolvedLocation } = focused.state;
            const route = happyAgentRoutePathParse(
                resolvedLocation?.publicHref.replace(/[?#].*$/u, "") ??
                    focused.history.location.pathname,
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
                if (!shown() || !routerSettled(target)) return false;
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
            const shownWait = async (sessionId?: HappyAgentSessionId): Promise<boolean> =>
                (await changeWait(
                    () => shownIn(sessionId) || undefined,
                    () => {
                        const { conversation, taskCreate } = workspace.get();
                        return [
                            (listener) => target.subscribe("onResolved", listener),
                            host.happyAgents.subscribe,
                            workspace.subscribe,
                            ...(taskCreate ? [taskCreate.composer.subscribe] : []),
                            ...(conversation.type === "ready"
                                ? [conversation.value.composer.subscribe]
                                : []),
                        ];
                    },
                    SETTLE_MS,
                    signal,
                )) === true;
            if (agentId !== undefined) {
                const location = await locationRead(agentId, signal);
                if (signal.aborted) return { shown: false };
                // Written while the conversation comes up, not before: one that is
                // not loaded yet is read from the server first.
                const written = workspace.draftAppend(location.sessionId, text);
                activate();
                happyAgentRouterConversationOpen(target, happyAgentId, location).catch(
                    () => undefined,
                );
                await written;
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
                      const path = await conversationPath(url, signal);
                      if (!signal.aborted) await chatWindowOpen(path);
                  },
              }
            : {}),
    };
}

/** Whether the page a router was last sent to is the one on screen. */
function routerSettled(router: HappyAgentRouter): boolean {
    const { resolvedLocation, status } = router.state;
    // The status alone still says idle in the turn a new page is asked for.
    return (
        status === "idle" &&
        resolvedLocation?.href === router.parseLocation(router.history.location).href
    );
}

type Follow = (listener: () => void) => () => void;

/**
 * What `read` finds, looked for now and again whenever anything `follows`
 * names changes; undefined once the time is up or the call is over. What to
 * follow is asked again after each change, since one change can bring another
 * store into view.
 */
function changeWait<Found>(
    read: () => Found | undefined,
    follows: () => readonly Follow[],
    limitMs: number,
    signal: AbortSignal,
): Promise<Found | undefined> {
    return new Promise((resolve, reject) => {
        let releases: readonly (() => void)[] = [];
        let over = false;
        let queued = false;
        const release = (): void => {
            for (const each of releases) each();
            releases = [];
        };
        const finish = (settle: () => void): void => {
            over = true;
            clearTimeout(timer);
            signal.removeEventListener("abort", stop);
            release();
            settle();
        };
        const stop = (): void => finish(() => resolve(undefined));
        // Once whoever tells of the change has told everybody and is done with it.
        const changed = (): void => {
            if (queued) return;
            queued = true;
            queueMicrotask(() => {
                queued = false;
                if (!over) check();
            });
        };
        const check = (): void => {
            release();
            try {
                const found = read();
                if (found === undefined) releases = follows().map((follow) => follow(changed));
                else finish(() => resolve(found));
            } catch (error) {
                finish(() => reject(error));
            }
        };
        const timer = setTimeout(stop, limitMs);
        signal.addEventListener("abort", stop, { once: true });
        if (signal.aborted) stop();
        else check();
    });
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
        ["quests", session.quests?.()?.get().enabled === true],
        ["settings", true],
    ];
    return offered.flatMap(([tab, shown]) => (shown ? [tab] : []));
}

function tabRoute(tab: HappyAgentClientToolTab, happyAgentId: string): HappyAgentRoute {
    switch (tab) {
        case "activity":
            return { kind: "feed", happyAgentId };
        case "settings":
            return { kind: "settings" };
        case "artifacts":
        case "widgets":
        case "handbook":
        case "memory":
        case "files":
        case "automations":
        case "pipelines":
        case "quests":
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
        case "vault":
        case "files": {
            const vaultId = route.kind === "vault" ? route.vaultId : route.surfaceId;
            if (vaultId === undefined) return view("files");
            const catalog = session.surfaces?.catalog().get();
            return view(
                "vault",
                happyAgentVaultUrl(vaultId, catalog?.vaultLinkHost ?? "surfaces"),
                catalog && messageReferenceSurfaceNames(catalog).get(vaultId),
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
        case "quest": {
            const quest = session
                .quests?.()
                ?.get()
                .quests.find((entry) => entry.id === route.questId);
            return view(
                "quest",
                formatHappyReferenceUrl({ kind: "quest", id: route.questId }),
                quest?.name,
            );
        }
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
        case "computerLink":
        case "inbox":
        case "memory":
        case "pipeline":
        case "pipelines":
        case "plugin":
        case "plugins":
        case "quests":
        case "spaces":
        case "widgets":
            return view(route.kind);
    }
}

function workspaceRef(id: string) {
    return { kind: "workspace", id } as const;
}
