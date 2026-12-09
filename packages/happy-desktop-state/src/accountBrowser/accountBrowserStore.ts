import type {
    AccountBrowserCommand,
    AccountBrowserDownload,
    AccountBrowserDownloadId,
    AccountBrowserFrame,
    AccountBrowserKeyInput,
    AccountBrowserPageSize,
    AccountBrowserPointerInput,
    AccountBrowserPrompt,
    AccountBrowserPromptAnswer,
    AccountBrowserPromptId,
    AccountBrowserState,
    AccountBrowserStream,
    AccountBrowserTabId,
    AccountBrowserTransport,
    AccountBrowserViewer,
    AccountBrowserViewport,
    AccountBrowserWheelInput,
} from "./accountBrowserTypes.js";

/** How this viewer's stream to the daemon stands. */
export type AccountBrowserConnection =
    /** Nobody is looking, so no stream is open. */
    | "idle"
    | "connecting"
    | "open"
    /** The stream broke; another is tried shortly. */
    | "reconnecting"
    /** This Happy Agent has no account browser. */
    | "unsupported";

export interface AccountBrowserSnapshot {
    readonly connection: AccountBrowserConnection;
    /** The daemon's last word on its browser; absent until it said anything. */
    readonly state?: AccountBrowserState;
    /** The tab shown in front: the daemon's, or one chosen here it has not confirmed yet. */
    readonly activeTabId: AccountBrowserTabId | null;
    /** The viewer driving the page, when one is. */
    readonly controller?: AccountBrowserViewer;
    /** Prompts still to answer here, oldest first. */
    readonly prompts: readonly AccountBrowserPrompt[];
    /** Downloads nobody dismissed here, newest last. */
    readonly downloads: readonly AccountBrowserDownload[];
    /** The page's layout size, as the last frame showed it. */
    readonly page: AccountBrowserPageSize | null;
    /** Something asked for here could not be done, until dismissed. */
    readonly failure?: string;
    /**
     * The pages are a demo: this Happy Agent runs no browser of its own, so a
     * stand-in on this computer answers instead.
     */
    readonly demo: boolean;
}

/** Everything a viewer surface can do with the page. */
export interface AccountBrowserActions {
    /** Says the size the page is shown at here, and its pixel density. */
    viewportUpdate(viewport: AccountBrowserViewport): void;
    /** The frame was drawn, so the daemon may send the next. */
    frameAck(seq: number): void;
    pointerSend(input: AccountBrowserPointerInput): void;
    wheelSend(input: AccountBrowserWheelInput): void;
    keySend(input: AccountBrowserKeyInput): void;
    /** Types committed text into the focused field, as an input method commits it. */
    textInsert(text: string): void;
    /** Asks for the page's selection; it reaches this computer's clipboard when it arrives. */
    clipboardCopy(cut: boolean): void;
    /** Pastes text from this computer's clipboard into the focused field. */
    clipboardPaste(text: string): void;
    /** Takes the page from whoever drives it, so it is laid out at this viewer's size. */
    controlTake(): void;
    tabNavigate(tabId: AccountBrowserTabId, url: string): void;
    tabBack(tabId: AccountBrowserTabId): void;
    tabForward(tabId: AccountBrowserTabId): void;
    tabReload(tabId: AccountBrowserTabId): void;
    tabStop(tabId: AccountBrowserTabId): void;
    tabCreate(url?: string): void;
    tabClose(tabId: AccountBrowserTabId): void;
    tabActivate(tabId: AccountBrowserTabId): void;
    promptAnswer(promptId: AccountBrowserPromptId, answer: AccountBrowserPromptAnswer): void;
    /** Saves a finished download on this computer. */
    downloadSave(downloadId: AccountBrowserDownloadId): void;
    downloadDismiss(downloadId: AccountBrowserDownloadId): void;
    /** Reopens the profile as an ordinary Chrome window on this computer. */
    windowOpen(): void;
    /** Closes that window; the browser comes back here. */
    windowClose(): void;
    /** Starts Chrome when it stopped. */
    start(): void;
    failureDismiss(): void;
}

/** The frames of the active tab. Kept out of the snapshot: they arrive many times a second. */
export interface AccountBrowserFrames {
    /**
     * Delivers each frame as it arrives. The receiver acknowledges it with
     * `frameAck` once drawn; with nobody receiving, the store acknowledges
     * frames itself so the stream never stalls.
     */
    frameSubscribe(listener: (frame: AccountBrowserFrame) => void): () => void;
    /** The last frame of the tab in front, for a surface that mounts after it arrived. */
    frameLatest(): AccountBrowserFrame | undefined;
}

export interface AccountBrowserStore extends AccountBrowserActions, AccountBrowserFrames {
    get(): AccountBrowserSnapshot;
    /**
     * The first subscriber opens the stream and the last one leaving closes
     * it: a browser nobody is looking at sends nothing.
     */
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

export interface AccountBrowserStoreDeps {
    readonly transport: AccountBrowserTransport;
    /** What other viewers call this one: "Mac". */
    readonly name: string;
    /** Writes text the page copied to this computer's clipboard. */
    readonly clipboardWrite: (text: string) => void;
    /** Hands a downloaded file to this computer, the way a browser saves one. */
    readonly fileSave: (fileName: string, bytes: Blob) => void;
    /**
     * What answers when the Happy Agent has no browser of its own, until it has
     * one: the demo. Without it the snapshot says the browser is unsupported.
     */
    readonly demo?: () => AccountBrowserTransport;
}

const RECONNECT_DELAYS_MS = [500, 1_000, 2_000, 5_000, 10_000] as const;
const UNSUPPORTED_RETRY_MS = 30_000;
/** How long the stream outlives its last viewer, so a remount does not reconnect. */
const IDLE_CLOSE_MS = 2_000;
/** Pointer moves are coalesced to about one per display frame. */
const POINTER_MOVE_INTERVAL_MS = 16;
/** How long a tab chosen here stays in front before the daemon has to agree. */
const ACTIVATION_HOLD_MS = 2_000;
/** A panel being resized reports its size once it settles. */
const VIEWPORT_SETTLE_MS = 120;

const NO_PROMPTS: readonly AccountBrowserPrompt[] = [];
const NO_DOWNLOADS: readonly AccountBrowserDownload[] = [];

/**
 * One viewer of the account browser. It holds what the daemon last said about
 * its Chrome, forwards this viewer's input, and hands frames to whoever draws
 * them.
 *
 * Construction opens nothing; see `subscribe`. The snapshot is the daemon's
 * word, except that a tab chosen here is in front, and an answered prompt or
 * a dismissed download is gone, before the daemon says so.
 */
export function accountBrowserStoreCreate(deps: AccountBrowserStoreDeps): AccountBrowserStore {
    const listeners = new Set<() => void>();
    const frameListeners = new Set<(frame: AccountBrowserFrame) => void>();
    let snapshot: AccountBrowserSnapshot = {
        connection: "idle",
        demo: false,
        activeTabId: null,
        prompts: NO_PROMPTS,
        downloads: NO_DOWNLOADS,
        page: null,
    };
    let state: AccountBrowserState | undefined;
    let stream: AccountBrowserStream | undefined;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let idleClose: ReturnType<typeof setTimeout> | undefined;
    let viewport: AccountBrowserViewport | undefined;
    let viewportFlush: ReturnType<typeof setTimeout> | undefined;
    /** Input already took the page since the daemon last said who controls it. */
    let viewportClaimed = false;
    let latest: AccountBrowserFrame | undefined;
    let pendingMove: AccountBrowserPointerInput | undefined;
    let moveFlush: ReturnType<typeof setTimeout> | undefined;
    let activating: { readonly tabId: AccountBrowserTabId; readonly until: number } | undefined;
    const answered = new Set<AccountBrowserPromptId>();
    const dismissed = new Set<AccountBrowserDownloadId>();
    /** This viewer closed the real window, so the browser starts again once it stops. */
    let restartAfterStop = false;
    let transport = deps.transport;
    let disposed = false;

    const set = (next: Partial<AccountBrowserSnapshot>): void => {
        snapshot = { ...snapshot, ...next };
        for (const listener of [...listeners]) listener();
    };

    /** The daemon's state, with this viewer's own choices laid over it. */
    const project = (): Partial<AccountBrowserSnapshot> => {
        if (!state) return {};
        const current = state;
        if (
            activating &&
            (current.activeTabId === activating.tabId ||
                !current.tabs.some((tab) => tab.id === activating?.tabId) ||
                Date.now() > activating.until)
        )
            activating = undefined;
        for (const id of answered)
            if (!current.prompts.some((prompt) => prompt.id === id)) answered.delete(id);
        const controller = current.viewers.find((viewer) => viewer.controlling);
        return {
            state: current,
            activeTabId: activating?.tabId ?? current.activeTabId,
            controller,
            prompts: listReuse(
                snapshot.prompts,
                current.prompts.filter((prompt) => !answered.has(prompt.id)),
            ),
            downloads: listReuse(
                snapshot.downloads,
                current.downloads.filter((download) => !dismissed.has(download.id)),
            ),
        };
    };

    const send = (command: AccountBrowserCommand): void => {
        if (snapshot.connection !== "open") return;
        stream?.send(command);
    };

    /**
     * The page is laid out at its controller's size, and the daemon applies a
     * viewer's size only while that viewer controls. So it is said again
     * whenever this viewer takes the page, right after the input that took it.
     */
    const viewportSend = (): void => {
        if (viewportFlush) clearTimeout(viewportFlush);
        viewportFlush = undefined;
        if (viewport) send({ type: "viewport", viewport });
    };
    const controlling = (): boolean => snapshot.controller?.self === true;

    const open = (): void => {
        if (disposed || stream) return;
        retry = undefined;
        if (attempt === 0) set({ connection: "connecting" });
        const opened = transport.open(deps.name, {
            opened() {
                if (stream !== opened) return;
                attempt = 0;
                set({ connection: "open" });
                if (viewport) opened.send({ type: "viewport", viewport });
            },
            event(event) {
                if (stream !== opened) return;
                switch (event.type) {
                    case "state": {
                        const wasControlling = controlling();
                        state = event.state;
                        viewportClaimed = false;
                        if (restartAfterStop && state.runtime.state === "stopped") {
                            restartAfterStop = false;
                            opened.send({ type: "start" });
                        } else if (
                            state.runtime.state !== "window" &&
                            state.runtime.state !== "stopping"
                        )
                            restartAfterStop = false;
                        // A frame belongs to its tab: one no longer in front no
                        // longer owns the picture.
                        if (latest && latest.tabId !== state.activeTabId) latest = undefined;
                        set(project());
                        // Control can also arrive from the daemon: an explicit
                        // hand-over, or the previous controller leaving.
                        if (!wasControlling && controlling()) viewportSend();
                        return;
                    }
                    case "clipboard":
                        deps.clipboardWrite(event.text);
                        return;
                    case "failed":
                        set({ failure: event.message });
                        return;
                }
            },
            frame(frame) {
                if (stream !== opened) return;
                latest = frame;
                if (
                    snapshot.page?.width !== frame.page.width ||
                    snapshot.page.height !== frame.page.height
                )
                    set({ page: frame.page });
                if (frameListeners.size === 0) {
                    opened.send({ type: "frameAck", seq: frame.seq });
                    return;
                }
                for (const listener of [...frameListeners]) listener(frame);
            },
            ended(reason) {
                if (stream !== opened) return;
                stream = undefined;
                latest = undefined;
                if (listeners.size === 0) {
                    set({ connection: "idle" });
                    return;
                }
                if (reason === "unsupported") {
                    if (deps.demo && !snapshot.demo) {
                        transport = deps.demo();
                        set({ demo: true });
                        open();
                        return;
                    }
                    set({ connection: "unsupported" });
                    retry = setTimeout(open, UNSUPPORTED_RETRY_MS);
                    return;
                }
                const delay =
                    RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)]!;
                attempt += 1;
                set({ connection: "reconnecting" });
                retry = setTimeout(open, delay);
            },
        });
        stream = opened;
    };

    const close = (): void => {
        idleClose = undefined;
        if (retry) clearTimeout(retry);
        retry = undefined;
        if (moveFlush) clearTimeout(moveFlush);
        moveFlush = undefined;
        pendingMove = undefined;
        if (viewportFlush) clearTimeout(viewportFlush);
        viewportFlush = undefined;
        const closing = stream;
        stream = undefined;
        latest = undefined;
        attempt = 0;
        closing?.close();
        if (snapshot.connection !== "idle") set({ connection: "idle" });
    };

    const moveSend = (): void => {
        moveFlush = undefined;
        const move = pendingMove;
        pendingMove = undefined;
        if (move) send({ type: "pointer", input: move });
    };

    /** Any other input: a move still waiting goes first, so the page sees them in order. */
    const inputSend = (command: AccountBrowserCommand): void => {
        if (moveFlush) clearTimeout(moveFlush);
        moveSend();
        send(command);
        if (!controlling() && !viewportClaimed) {
            viewportClaimed = true;
            viewportSend();
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (idleClose) {
                clearTimeout(idleClose);
                idleClose = undefined;
            }
            if (!stream && !retry) open();
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0 && !idleClose)
                    idleClose = setTimeout(close, IDLE_CLOSE_MS);
            };
        },
        frameSubscribe(listener) {
            frameListeners.add(listener);
            return () => {
                frameListeners.delete(listener);
            };
        },
        frameLatest: () => latest,
        viewportUpdate(next) {
            if (
                viewport &&
                viewport.width === next.width &&
                viewport.height === next.height &&
                viewport.deviceScaleFactor === next.deviceScaleFactor
            )
                return;
            const first = viewport === undefined;
            viewport = next;
            if (first) {
                viewportSend();
                return;
            }
            if (viewportFlush) clearTimeout(viewportFlush);
            viewportFlush = setTimeout(viewportSend, VIEWPORT_SETTLE_MS);
        },
        frameAck(seq) {
            send({ type: "frameAck", seq });
        },
        pointerSend(input) {
            if (input.type === "move") {
                // Any input takes the page, so hovering over a page someone else
                // drives must not; a press, a scroll or a key does.
                if (snapshot.controller?.self !== true && input.button === "none") return;
                pendingMove = input;
                moveFlush ??= setTimeout(moveSend, POINTER_MOVE_INTERVAL_MS);
                return;
            }
            inputSend({ type: "pointer", input });
        },
        wheelSend(input) {
            inputSend({ type: "wheel", input });
        },
        keySend(input) {
            inputSend({ type: "key", input });
        },
        textInsert(text) {
            if (text.length > 0) inputSend({ type: "textInsert", text });
        },
        clipboardCopy(cut) {
            inputSend({ type: "copy", cut });
        },
        clipboardPaste(text) {
            if (text.length > 0) inputSend({ type: "paste", text });
        },
        controlTake() {
            send({ type: "controlTake" });
            viewportSend();
        },
        tabNavigate(tabId, url) {
            send({ type: "tabNavigate", tabId, url });
        },
        tabBack(tabId) {
            send({ type: "tabBack", tabId });
        },
        tabForward(tabId) {
            send({ type: "tabForward", tabId });
        },
        tabReload(tabId) {
            send({ type: "tabReload", tabId });
        },
        tabStop(tabId) {
            send({ type: "tabStop", tabId });
        },
        tabCreate(url) {
            send({ type: "tabCreate", ...(url === undefined ? {} : { url }) });
        },
        tabClose(tabId) {
            send({ type: "tabClose", tabId });
        },
        tabActivate(tabId) {
            if (snapshot.connection !== "open" || snapshot.activeTabId === tabId) return;
            if (!state?.tabs.some((tab) => tab.id === tabId)) return;
            send({ type: "tabActivate", tabId });
            activating = { tabId, until: Date.now() + ACTIVATION_HOLD_MS };
            latest = undefined;
            set(project());
        },
        promptAnswer(promptId, answer) {
            if (!snapshot.prompts.some((prompt) => prompt.id === promptId)) return;
            send({ type: "promptAnswer", promptId, answer });
            answered.add(promptId);
            set(project());
        },
        downloadSave(downloadId) {
            const download = snapshot.downloads.find((entry) => entry.id === downloadId);
            if (!download || download.state !== "completed") return;
            transport.downloadRead(downloadId).then(
                (bytes) => deps.fileSave(download.fileName, bytes),
                () => set({ failure: `${download.fileName} could not be saved.` }),
            );
        },
        downloadDismiss(downloadId) {
            if (dismissed.has(downloadId)) return;
            dismissed.add(downloadId);
            set(project());
        },
        windowOpen() {
            send({ type: "windowOpen" });
        },
        windowClose() {
            if (snapshot.state?.runtime.state !== "window") return;
            // Closing the window stops that Chrome; the browser comes back here
            // by starting again once it has stopped.
            send({ type: "stop" });
            restartAfterStop = true;
        },
        start() {
            send({ type: "start" });
        },
        failureDismiss() {
            if (snapshot.failure !== undefined) set({ failure: undefined });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            if (idleClose) clearTimeout(idleClose);
            close();
            disposed = true;
            listeners.clear();
            frameListeners.clear();
        },
    };
}

/** Keeps the previous list when nothing in it changed, so rows keep their identity. */
function listReuse<T>(previous: readonly T[], next: readonly T[]): readonly T[] {
    if (previous.length === next.length && previous.every((entry, index) => entry === next[index]))
        return previous;
    return next;
}
