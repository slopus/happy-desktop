import {
    happyAgentSplitFocusStoreCreate,
    type HappyAgentSidebarItemKey,
    type HappyAgentSplitFocusStore,
    type HappyAgentWorkspaceOutput,
    type HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import type {
    AppHappyAgentDirectorySnapshot,
    AppHappyAgentDirectoryStore,
    AppHappyAgentEntry,
    AppHappyAgentSession,
} from "../AppHappyAgentView";
import { happyAgentHistoryCreate } from "./happyAgentHistory";
import { happyAgentItemRoute, happyAgentRouteItem } from "./happyAgentLayoutRoute";
import {
    happyAgentRoutePath,
    happyAgentRoutePathParse as placeParse,
    type HappyAgentRoute,
} from "./happyAgentRoute";
import type { HappyAgentRouter } from "./happyAgentRouter";

/**
 * The pane beside the window's own while a split shows, holding the split's
 * other item. It has a router of its own over a workspace of its own, so it is
 * the very view opening that item alone shows, and moving inside one pane
 * leaves the other as it was.
 */
export interface HappyAgentBesidePane {
    readonly item: HappyAgentSidebarItemKey;
    readonly router: HappyAgentRouter;
    /** The window's Happy Agents, each with the pane's workspace in place of the window's. */
    readonly happyAgents: AppHappyAgentDirectoryStore;
    /** Holds the pane on screen: it takes places from the window from the first subscriber on, and closes with the last. */
    subscribe(listener: () => void): () => void;
    get(): HappyAgentRouter;
}

/** One window's two panes: which has focus, and the one beside it. */
export interface HappyAgentBeside {
    readonly focus: HappyAgentSplitFocusStore;
    /**
     * The pane for `item`, the same one for as long as the item is; asking for
     * another item's replaces it. A pane reopened stands where it was left.
     */
    paneOf(
        happyAgents: AppHappyAgentDirectoryStore,
        happyAgentId: string,
        item: HappyAgentSidebarItemKey,
    ): HappyAgentBesidePane | undefined;
    /** The router of the pane with focus: the window's own while no split shows. */
    routerFocused(): HappyAgentRouter;
    /** Told whenever the focused pane, or where it can go back to, changes. */
    stepsSubscribe(listener: () => void): () => void;
    /** The window goes on to show, alone, what the pane beside it shows. */
    adopt(): void;
}

/** What the beside pane asks of the router module, which makes and moves every router. */
export interface HappyAgentBesideRouting {
    routerCreate(history: ReturnType<typeof happyAgentHistoryCreate>): HappyAgentRouter;
    /** Does in `router` what the pane's workspace asked for. */
    outputApply(
        router: HappyAgentRouter,
        happyAgentId: string,
        event: HappyAgentWorkspaceOutput,
    ): void;
}

export function happyAgentBesideCreate(
    window: HappyAgentRouter,
    routing: HappyAgentBesideRouting,
): HappyAgentBeside {
    const focus = happyAgentSplitFocusStoreCreate();
    /** Where each item's pane was left, by connection and item. */
    const left = new Map<string, HappyAgentRoute>();
    const stepListeners = new Set<() => void>();
    const stepsChanged = (): void => {
        for (const listener of stepListeners) listener();
    };
    focus.subscribe(stepsChanged);
    let made:
        | {
              readonly pane: HappyAgentBesidePane;
              readonly happyAgentId: string;
              readonly source: AppHappyAgentDirectoryStore;
          }
        | undefined;
    /** The pane on screen, from its first subscriber to its last. */
    let shown: HappyAgentBesidePane | undefined;

    const entryOf = (
        happyAgents: AppHappyAgentDirectoryStore,
        happyAgentId: string,
    ): AppHappyAgentEntry | undefined =>
        happyAgents.get().happyAgents.find((entry) => entry.id === happyAgentId);

    const paneCreate = (
        source: AppHappyAgentDirectoryStore,
        happyAgentId: string,
        item: HappyAgentSidebarItemKey,
    ): HappyAgentBesidePane | undefined => {
        const entry = entryOf(source, happyAgentId);
        const kept = `${happyAgentId}\u0000${item}`;
        const place = left.get(kept) ?? (entry && happyAgentItemRoute(item, entry));
        if (!entry || !place) return undefined;
        const history = happyAgentHistoryCreate({ browser: false, initialEntries: [place] });
        const router = routing.routerCreate(history);
        const workspaceOf = (session: AppHappyAgentSession): HappyAgentWorkspaceStore | undefined =>
            session.workspaceBeside?.((event) => routing.outputApply(router, happyAgentId, event));
        // What is opened in the pane opens there, a link to another item
        // included; only the item the window shows goes to the window, so
        // nothing is shown twice.
        history.placeClaimUpdate((asked) => {
            const current = entryOf(source, happyAgentId);
            const owner = current && happyAgentRouteItem(asked, current);
            const shownThere = placeParse(window.history.location.pathname);
            const windowItem = current && shownThere && happyAgentRouteItem(shownThere, current);
            if (owner === undefined || owner === item || owner !== windowItem) return false;
            focus.focusUpdate("window");
            window.history.push(happyAgentRoutePath(asked));
            return true;
        });
        const sessions = new WeakMap<AppHappyAgentSession, AppHappyAgentSession>();
        const sessionOf = (session: AppHappyAgentSession): AppHappyAgentSession => {
            const known = sessions.get(session);
            if (known) return known;
            const workspace = workspaceOf(session);
            const own = workspace ? { ...session, workspace } : session;
            sessions.set(session, own);
            return own;
        };
        const entries = new WeakMap<AppHappyAgentEntry, AppHappyAgentEntry>();
        let read: AppHappyAgentDirectorySnapshot | undefined;
        let snapshot: AppHappyAgentDirectorySnapshot | undefined;
        const happyAgents: AppHappyAgentDirectoryStore = {
            ...source,
            get() {
                const now = source.get();
                if (snapshot !== undefined && read === now) return snapshot;
                read = now;
                snapshot = {
                    ...now,
                    happyAgents: now.happyAgents.map((happyAgent) => {
                        if (happyAgent.id !== happyAgentId || !happyAgent.session)
                            return happyAgent;
                        const known = entries.get(happyAgent);
                        if (known) return known;
                        const own = { ...happyAgent, session: sessionOf(happyAgent.session) };
                        entries.set(happyAgent, own);
                        return own;
                    }),
                };
                return snapshot;
            },
        };
        const listeners = new Set<() => void>();
        let release: (() => void) | undefined;
        let closed = false;
        const workspace = (): HappyAgentWorkspaceStore | undefined =>
            entryOf(happyAgents, happyAgentId)?.session?.workspace;
        const pane: HappyAgentBesidePane = {
            item,
            router,
            happyAgents,
            get: () => router,
            subscribe(listener) {
                listeners.add(listener);
                if (!release) {
                    shown = pane;
                    // What the pane holds is shown there, wherever it was asked for.
                    window.history.placeClaimUpdate((asked) => {
                        const current = entryOf(source, happyAgentId);
                        if (!current || happyAgentRouteItem(asked, current) !== item) return false;
                        focus.focusUpdate("beside");
                        history.push(happyAgentRoutePath(asked));
                        return true;
                    });
                    let session = entryOf(source, happyAgentId)?.session;
                    const directoryStop = source.subscribe(() => {
                        const next = entryOf(source, happyAgentId)?.session;
                        if (next === session) return;
                        session = next;
                        // A connection made anew opens the pane's place in its new workspace.
                        void router.invalidate();
                    });
                    const historyStop = history.subscribe(stepsChanged);
                    release = () => {
                        directoryStop();
                        historyStop();
                    };
                    if (closed) void router.invalidate();
                    closed = false;
                    stepsChanged();
                }
                return () => {
                    if (!listeners.delete(listener) || listeners.size > 0) return;
                    release?.();
                    release = undefined;
                    closed = true;
                    const route = router.history.location.pathname;
                    const current = entryOf(source, happyAgentId);
                    const at = placeParse(route);
                    if (at && current && happyAgentRouteItem(at, current) === item)
                        left.set(kept, at);
                    // Another item's pane may stand already: it has taken the workspace over.
                    if (made?.pane === pane) workspace()?.conversationClose();
                    if (shown !== pane) return;
                    shown = undefined;
                    window.history.placeClaimUpdate(undefined);
                    focus.focusUpdate("window");
                    stepsChanged();
                };
            },
        };
        return pane;
    };

    return {
        focus,
        paneOf(happyAgents, happyAgentId, item) {
            if (
                made?.happyAgentId === happyAgentId &&
                made.pane.item === item &&
                made.source === happyAgents
            )
                return made.pane;
            const pane = paneCreate(happyAgents, happyAgentId, item);
            if (pane) made = { pane, happyAgentId, source: happyAgents };
            return pane;
        },
        routerFocused: () =>
            shown !== undefined && focus.get().focused === "beside" ? shown.router : window,
        stepsSubscribe(listener) {
            stepListeners.add(listener);
            return () => {
                stepListeners.delete(listener);
            };
        },
        adopt() {
            if (!shown) return;
            const path = shown.router.history.location.pathname;
            window.history.placeClaimUpdate(undefined);
            focus.focusUpdate("window");
            window.history.push(path);
        },
    };
}
