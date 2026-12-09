import type {
    AccountBrowserCommand,
    AccountBrowserCrash,
    AccountBrowserDownload,
    AccountBrowserDownloadId,
    AccountBrowserPageSize,
    AccountBrowserPrompt,
    AccountBrowserPromptAnswer,
    AccountBrowserPromptId,
    AccountBrowserRuntime,
    AccountBrowserStreamListener,
    AccountBrowserTabId,
    AccountBrowserTransport,
    AccountBrowserViewport,
} from "./accountBrowserTypes.js";

/*
 * A stand-in for the daemon's account browser, for the Blueprint, the gym and
 * a desktop whose Happy Agent does not serve one yet. It keeps tabs and their
 * history, lays its own pages out on a canvas, encodes them as JPEG frames
 * under the daemon's flow control (one frame out until it is acknowledged),
 * and answers clicks, scrolling, keys and typed text on them. Its pages offer
 * every question a real page can ask the browser. Nothing here touches a
 * network.
 */

/** Things a real session does on its own, played on demand. */
export interface AccountBrowserMockScenario {
    /** A phone sends input, taking control at its own size. */
    phoneControlTake(): void;
    /** The person opened the real Chrome window, or closed it. */
    windowSet(open: boolean): void;
    /** Chrome crashes; with `restarting`, the daemon brings it back shortly. */
    crash(restarting: boolean): void;
    /** Whether this computer has a Chrome-family browser at all. */
    unavailableSet(unavailable: boolean): void;
    /** The daemon goes away, and comes back after `downMs`. */
    disconnect(downMs: number): void;
    /** The page in front asks one of the questions only browser chrome answers. */
    promptAsk(kind: "alert" | "confirm" | "prompt" | "select" | "fileChooser"): void;
    /** A download starts and runs to completion. */
    downloadStart(): void;
}

export interface AccountBrowserMock {
    readonly transport: AccountBrowserTransport;
    readonly scenario: AccountBrowserMockScenario;
}

export interface AccountBrowserMockOptions {
    /** How the browser stands when the first viewer arrives. Default: running. */
    readonly runtime?: "running" | "starting" | "window" | "unavailable" | "crashed";
    /** Another device drives the page from the start. */
    readonly phoneControlling?: boolean;
    /** A question the page in front is already asking. */
    readonly prompt?: "alert" | "confirm" | "prompt" | "select" | "fileChooser";
    /** A download already finished. */
    readonly download?: boolean;
}

interface MockTab {
    readonly id: AccountBrowserTabId;
    history: string[];
    index: number;
    loading: boolean;
    scroll: number;
    /** Text typed into the page's one field, and whether it has the caret. */
    field: string;
    fieldFocused: boolean;
    /** Where the last press landed, in page pixels. */
    mark?: { readonly x: number; readonly y: number };
    /** What the page last heard from a prompt, shown on it. */
    note?: string;
}

interface MockRegion {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly action: () => void;
}

interface MockViewer {
    readonly id: string;
    readonly name: string;
    readonly listener: AccountBrowserStreamListener;
    viewport?: AccountBrowserViewport;
    /** A frame is out and not yet acknowledged, so no other is sent. */
    awaiting: boolean;
    dirty: boolean;
    closed: boolean;
}

const START_URL = "https://start.happy.example/";
const PHONE_ID = "mock-phone";
const PHONE_PAGE: AccountBrowserPageSize = { width: 390, height: 664 };
const DEFAULT_PAGE: AccountBrowserPageSize = { width: 1024, height: 720 };
const LOAD_MS = 450;
const START_MS = 900;

const PAGE_LINKS: readonly { readonly label: string; readonly url: string }[] = [
    { label: "Mail", url: "https://mail.example.com/inbox" },
    { label: "Reddit", url: "https://www.reddit.example/r/happy" },
    { label: "Sign in", url: "https://accounts.example.com/signin" },
];

const PAGE_ASKS: readonly {
    readonly label: string;
    readonly kind: "alert" | "confirm" | "prompt" | "select" | "fileChooser" | "download";
}[] = [
    { label: "alert()", kind: "alert" },
    { label: "confirm()", kind: "confirm" },
    { label: "prompt()", kind: "prompt" },
    { label: "<select>", kind: "select" },
    { label: "Upload a file", kind: "fileChooser" },
    { label: "Download", kind: "download" },
];

export function accountBrowserMockCreate(
    options: AccountBrowserMockOptions = {},
): AccountBrowserMock {
    const viewers = new Set<MockViewer>();
    let viewerCounter = 0;
    let tabCounter = 0;
    let promptCounter = 0;
    let downloadCounter = 0;
    let seq = 0;
    const tabNew = (url: string): MockTab => {
        tabCounter += 1;
        return {
            id: `mock-tab-${tabCounter}` as AccountBrowserTabId,
            history: [url],
            index: 0,
            loading: false,
            scroll: 0,
            field: "",
            fieldFocused: false,
        };
    };
    const tabs: MockTab[] = [
        tabNew(START_URL),
        tabNew("https://mail.example.com/inbox"),
        tabNew("https://www.reddit.example/r/happy"),
    ];
    let activeId: AccountBrowserTabId = tabs[0]!.id;
    /** The viewer driving the page: one of `viewers`, the phone, or nobody. */
    let controllerId: string | null = options.phoneControlling ? PHONE_ID : null;
    let runtime: AccountBrowserRuntime =
        options.runtime === "unavailable"
            ? {
                  state: "unavailable",
                  message: "Google Chrome, Microsoft Edge or Brave is needed for this browser.",
              }
            : options.runtime === "crashed"
              ? { state: "starting" }
              : { state: options.runtime ?? "running" };
    let crash: AccountBrowserCrash | null =
        options.runtime === "crashed"
            ? { message: "Chrome quit unexpectedly.", at: Date.now(), restarting: true }
            : null;
    let unavailable = options.runtime === "unavailable";
    let down = false;
    let prompts: AccountBrowserPrompt[] = [];
    let downloads: AccountBrowserDownload[] = [];
    let regions: MockRegion[] = [];

    const tabActive = (): MockTab | undefined => tabs.find((tab) => tab.id === activeId);
    const urlOf = (tab: MockTab): string => tab.history[tab.index] ?? "";

    const page = (): AccountBrowserPageSize => {
        if (controllerId === PHONE_ID) return PHONE_PAGE;
        const controller = [...viewers].find((viewer) => viewer.id === controllerId);
        const sized =
            controller?.viewport ?? [...viewers].find((viewer) => viewer.viewport)?.viewport;
        return sized
            ? { width: Math.round(sized.width), height: Math.round(sized.height) }
            : DEFAULT_PAGE;
    };

    const stateSend = (): void => {
        const shared = {
            runtime,
            application: unavailable ? null : { name: "Google Chrome", version: "158.0.7212.4" },
            crash,
            tabs: tabs.map((tab) => ({
                id: tab.id,
                url: urlOf(tab),
                title: titleOf(urlOf(tab)),
                favicon: faviconOf(urlOf(tab)),
                loading: tab.loading,
                canGoBack: tab.index > 0,
                canGoForward: tab.index < tab.history.length - 1,
            })),
            activeTabId: activeId,
            prompts,
            downloads,
        };
        const everyone = [
            ...[...viewers].map((viewer) => ({ id: viewer.id, name: viewer.name })),
            ...(controllerId === PHONE_ID ? [{ id: PHONE_ID, name: "iPhone" }] : []),
        ];
        for (const viewer of viewers) {
            if (viewer.closed) continue;
            viewer.listener.event({
                type: "state",
                state: {
                    ...shared,
                    viewers: everyone.map((entry) => ({
                        ...entry,
                        controlling: entry.id === controllerId,
                        self: entry.id === viewer.id,
                    })),
                },
            });
        }
        repaint();
    };

    const repaint = (): void => {
        for (const viewer of viewers) viewer.dirty = true;
        queueMicrotask(() => {
            if (runtime.state !== "running") return;
            for (const viewer of viewers) void frameSend(viewer);
        });
    };

    const frameSend = async (viewer: MockViewer): Promise<void> => {
        if (viewer.closed || viewer.awaiting || !viewer.dirty || runtime.state !== "running")
            return;
        const tab = tabActive();
        if (!tab) return;
        viewer.dirty = false;
        viewer.awaiting = true;
        const size = page();
        // The page is captured at the density of whoever looks at it.
        const scale = Math.min(2, viewer.viewport?.deviceScaleFactor ?? 1);
        const canvas = new OffscreenCanvas(
            Math.max(1, Math.round(size.width * scale)),
            Math.max(1, Math.round(size.height * scale)),
        );
        const context = canvas.getContext("2d")!;
        context.scale(scale, scale);
        regions = pageDraw(context, tab, size);
        const image = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
        if (viewer.closed) return;
        seq += 1;
        viewer.listener.frame({ seq, tabId: tab.id, image, page: size });
    };

    /** Lays one page out and paints it; returns where it can be clicked. */
    const pageDraw = (
        context: OffscreenCanvasRenderingContext2D,
        tab: MockTab,
        size: AccountBrowserPageSize,
    ): MockRegion[] => {
        const url = urlOf(tab);
        const host = hostOf(url);
        const hue = hueOf(host);
        const drawn: MockRegion[] = [];
        const font = (px: number, weight = 400) =>
            `${weight} ${px}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
        const pad = 20;
        const width = Math.max(120, size.width - pad * 2);
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, size.width, size.height);
        context.save();
        context.translate(0, -tab.scroll);
        // The site's own header.
        context.fillStyle = `hsl(${hue} 55% 42%)`;
        context.fillRect(0, 0, size.width, 56);
        context.fillStyle = "#ffffff";
        context.font = font(18, 600);
        context.textBaseline = "middle";
        context.fillText(host, pad, 28);
        let y = 92;
        context.textBaseline = "alphabetic";
        context.fillStyle = "#111111";
        context.font = font(24, 700);
        context.fillText(titleOf(url), pad, y, width);
        y += 24;
        context.fillStyle = "#666666";
        context.font = font(13);
        context.fillText(url, pad, y, width);
        y += 24;
        // One field, the way a search box or a sign-in form has one.
        const field = { x: pad, y, width: Math.min(width, 420), height: 36 };
        context.strokeStyle = tab.fieldFocused ? `hsl(${hue} 70% 45%)` : "#bbbbbb";
        context.lineWidth = tab.fieldFocused ? 2 : 1;
        context.beginPath();
        context.roundRect(field.x, field.y, field.width, field.height, 6);
        context.stroke();
        context.font = font(15);
        context.textBaseline = "middle";
        context.fillStyle = tab.field ? "#111111" : "#999999";
        context.fillText(
            tab.field || "Type here: any language, emoji too",
            field.x + 10,
            field.y + field.height / 2,
            field.width - 20,
        );
        if (tab.fieldFocused) {
            const caret = field.x + 10 + context.measureText(tab.field).width + 1;
            context.fillStyle = "#111111";
            context.fillRect(Math.min(caret, field.x + field.width - 8), field.y + 9, 1.5, 18);
        }
        drawn.push({ ...field, action: () => (tab.fieldFocused = true) });
        y += field.height + 32;
        const section = (
            heading: string,
            items: readonly { readonly label: string; readonly action: () => void }[],
        ): void => {
            context.textBaseline = "alphabetic";
            context.fillStyle = "#111111";
            context.font = font(15, 600);
            context.fillText(heading, pad, y);
            y += 12;
            let x = pad;
            for (const item of items) {
                context.font = font(14, 500);
                const box = {
                    x,
                    y,
                    width: context.measureText(item.label).width + 24,
                    height: 32,
                };
                if (x > pad && x + box.width > pad + width) {
                    x = pad;
                    y += 40;
                    box.x = x;
                    box.y = y;
                }
                context.fillStyle = `hsl(${hue} 60% 95%)`;
                context.strokeStyle = `hsl(${hue} 45% 70%)`;
                context.lineWidth = 1;
                context.beginPath();
                context.roundRect(box.x, box.y, box.width, box.height, 6);
                context.fill();
                context.stroke();
                context.fillStyle = `hsl(${hue} 60% 28%)`;
                context.textBaseline = "middle";
                context.fillText(item.label, box.x + 12, box.y + box.height / 2);
                context.textBaseline = "alphabetic";
                drawn.push({ ...box, action: item.action });
                x += box.width + 8;
            }
            y += 64;
        };
        section(
            "Go to",
            PAGE_LINKS.map((link) => ({
                label: link.label,
                action: () => navigate(tab, link.url),
            })),
        );
        section(
            "Ask the browser",
            PAGE_ASKS.map((ask) => ({
                label: ask.label,
                action: () =>
                    ask.kind === "download" ? downloadStart() : promptAsk(ask.kind, tab),
            })),
        );
        context.font = font(14);
        if (tab.note) {
            context.fillStyle = `hsl(${hue} 60% 30%)`;
            context.fillText(tab.note, pad, y, width);
            y += 32;
        }
        // Enough page below to scroll through.
        context.fillStyle = "#444444";
        for (let line = 1; line <= 40; line += 1) {
            context.fillText(
                `${line}. A line of ${host}, there to be scrolled past.`,
                pad,
                y,
                width,
            );
            y += 24;
        }
        context.restore();
        if (tab.mark) {
            context.strokeStyle = `hsl(${hue} 80% 45%)`;
            context.lineWidth = 2;
            context.beginPath();
            context.arc(tab.mark.x, tab.mark.y - tab.scroll, 10, 0, Math.PI * 2);
            context.stroke();
        }
        // Regions are hit in the visible page's coordinates.
        return drawn.map((region) => ({ ...region, y: region.y - tab.scroll }));
    };

    const navigate = (tab: MockTab, url: string): void => {
        tab.history = [...tab.history.slice(0, tab.index + 1), url];
        tab.index = tab.history.length - 1;
        loadStart(tab);
    };

    const loadStart = (tab: MockTab): void => {
        tab.loading = true;
        tab.scroll = 0;
        tab.field = "";
        tab.fieldFocused = false;
        delete tab.mark;
        delete tab.note;
        stateSend();
        setTimeout(() => {
            tab.loading = false;
            stateSend();
        }, LOAD_MS);
    };

    const promptAsk = (
        kind: "alert" | "confirm" | "prompt" | "select" | "fileChooser",
        tab = tabActive(),
        send = true,
    ): void => {
        if (!tab) return;
        promptCounter += 1;
        const id = `mock-prompt-${promptCounter}` as AccountBrowserPromptId;
        const dialog = (message: string, defaultValue: string | null = null) =>
            ({
                id,
                tabId: tab.id,
                kind: "dialog",
                dialog: kind as "alert" | "confirm" | "prompt",
                message,
                defaultValue,
                url: urlOf(tab),
            }) as const;
        prompts = [
            ...prompts,
            kind === "alert"
                ? dialog("Your changes were saved.")
                : kind === "confirm"
                  ? dialog("Leave this conversation? You can come back to it any time.")
                  : kind === "prompt"
                    ? dialog("What should this folder be called?", "Receipts 2026")
                    : kind === "select"
                      ? {
                            id,
                            tabId: tab.id,
                            kind: "select",
                            selectedIndex: 1,
                            options: [
                                {
                                    index: 0,
                                    label: "Choose a country",
                                    disabled: true,
                                    group: null,
                                },
                                { index: 1, label: "Germany", disabled: false, group: "Europe" },
                                { index: 2, label: "Russia", disabled: false, group: "Europe" },
                                { index: 3, label: "Spain", disabled: false, group: "Europe" },
                                { index: 4, label: "Japan", disabled: false, group: "Asia" },
                                { index: 5, label: "Singapore", disabled: false, group: "Asia" },
                            ],
                        }
                      : {
                            id,
                            tabId: tab.id,
                            kind: "fileChooser",
                            multiple: true,
                            accept: "image/*,.pdf",
                        },
        ];
        if (send) stateSend();
    };

    const promptSettle = (promptId: AccountBrowserPromptId, answer: AccountBrowserPromptAnswer) => {
        const prompt = prompts.find((entry) => entry.id === promptId);
        if (!prompt) return;
        prompts = prompts.filter((entry) => entry.id !== promptId);
        const tab = tabs.find((entry) => entry.id === prompt.tabId);
        if (tab) tab.note = noteOf(prompt, answer);
        stateSend();
    };

    const downloadStart = (finished = false): void => {
        downloadCounter += 1;
        const id = `mock-download-${downloadCounter}` as AccountBrowserDownloadId;
        const totalBytes = 2_400_000;
        const update = (receivedBytes: number) => {
            const download: AccountBrowserDownload = {
                id,
                fileName: `statement-${downloadCounter}.pdf`,
                state: receivedBytes >= totalBytes ? "completed" : "inProgress",
                receivedBytes,
                totalBytes,
            };
            downloads = downloads.some((entry) => entry.id === id)
                ? downloads.map((entry) => (entry.id === id ? download : entry))
                : [...downloads, download];
            return download;
        };
        if (finished) {
            update(totalBytes);
            return;
        }
        let received = 0;
        update(received);
        stateSend();
        const step = () => {
            received = Math.min(totalBytes, received + 400_000);
            const download = update(received);
            stateSend();
            if (download.state === "inProgress") setTimeout(step, 250);
        };
        setTimeout(step, 250);
    };

    const runtimeStart = (): void => {
        runtime = { state: "starting" };
        stateSend();
        setTimeout(() => {
            if (runtime.state !== "starting") return;
            runtime = unavailable
                ? {
                      state: "unavailable",
                      message: "Google Chrome, Microsoft Edge or Brave is needed for this browser.",
                  }
                : { state: "running" };
            if (!unavailable) crash = null;
            stateSend();
        }, START_MS);
    };

    const controlBy = (viewer: MockViewer): void => {
        if (controllerId === viewer.id) return;
        controllerId = viewer.id;
        stateSend();
    };

    const commandApply = (viewer: MockViewer, command: AccountBrowserCommand): void => {
        const tab = tabActive();
        const running = runtime.state === "running";
        const target = (tabId: AccountBrowserTabId) => tabs.find((entry) => entry.id === tabId);
        switch (command.type) {
            case "viewport":
                viewer.viewport = command.viewport;
                if (controllerId === null) controllerId = viewer.id;
                stateSend();
                return;
            case "frameAck":
                viewer.awaiting = false;
                void frameSend(viewer);
                return;
            case "controlTake":
                controlBy(viewer);
                return;
            case "pointer": {
                if (!tab || !running) return;
                controlBy(viewer);
                const { input } = command;
                if (input.type !== "down" || input.button !== "left") return;
                const size = page();
                const x = input.point.x * size.width;
                const y = input.point.y * size.height;
                tab.mark = { x, y: y + tab.scroll };
                tab.fieldFocused = false;
                regions
                    .find(
                        (region) =>
                            x >= region.x &&
                            x <= region.x + region.width &&
                            y >= region.y &&
                            y <= region.y + region.height,
                    )
                    ?.action();
                repaint();
                return;
            }
            case "wheel":
                if (!tab || !running) return;
                controlBy(viewer);
                tab.scroll = Math.max(0, Math.min(1200, tab.scroll + command.input.deltaY));
                repaint();
                return;
            case "key": {
                if (!tab || !running) return;
                controlBy(viewer);
                const { input } = command;
                if (input.type !== "down" || !tab.fieldFocused) return;
                if (input.key === "Backspace")
                    tab.field = Array.from(tab.field).slice(0, -1).join("");
                else if (input.key === "a" && input.modifiers.meta) tab.field = "";
                else if (input.key === "Enter" && tab.field.trim())
                    navigate(tab, `https://search.example/?q=${encodeURIComponent(tab.field)}`);
                // A key with text types it, as Chrome does for a key event that carries one.
                else if (input.text !== undefined && input.key !== "Enter") tab.field += input.text;
                repaint();
                return;
            }
            case "textInsert":
            case "paste":
                if (!tab || !running) return;
                controlBy(viewer);
                if (tab.fieldFocused) tab.field += command.text;
                repaint();
                return;
            case "copy":
                if (!tab) return;
                viewer.listener.event({ type: "clipboard", text: tab.field || urlOf(tab) });
                if (command.cut && tab.fieldFocused) {
                    tab.field = "";
                    repaint();
                }
                return;
            case "tabNavigate": {
                const entry = target(command.tabId);
                if (entry) navigate(entry, command.url);
                return;
            }
            case "tabBack":
            case "tabForward": {
                const entry = target(command.tabId);
                if (!entry) return;
                const next = entry.index + (command.type === "tabBack" ? -1 : 1);
                if (next < 0 || next >= entry.history.length) return;
                entry.index = next;
                loadStart(entry);
                return;
            }
            case "tabReload": {
                const entry = target(command.tabId);
                if (entry) loadStart(entry);
                return;
            }
            case "tabStop": {
                const entry = target(command.tabId);
                if (!entry) return;
                entry.loading = false;
                stateSend();
                return;
            }
            case "tabCreate": {
                const created = tabNew(command.url ?? START_URL);
                tabs.push(created);
                activeId = created.id;
                stateSend();
                return;
            }
            case "tabClose": {
                const index = tabs.findIndex((entry) => entry.id === command.tabId);
                if (index === -1) return;
                tabs.splice(index, 1);
                prompts = prompts.filter((prompt) => prompt.tabId !== command.tabId);
                // A browser always has a tab: closing the last opens a new one.
                if (tabs.length === 0) tabs.push(tabNew(START_URL));
                if (activeId === command.tabId)
                    activeId = (tabs[Math.min(index, tabs.length - 1)] ?? tabs[0]!).id;
                stateSend();
                return;
            }
            case "tabActivate":
                if (!target(command.tabId)) return;
                activeId = command.tabId;
                stateSend();
                return;
            case "promptAnswer":
                promptSettle(command.promptId, command.answer);
                return;
            case "windowOpen":
                scenario.windowSet(true);
                return;
            case "stop":
                runtime = { state: "stopping" };
                crash = null;
                stateSend();
                setTimeout(() => {
                    runtime = { state: "stopped" };
                    stateSend();
                }, 300);
                return;
            case "start":
                if (runtime.state === "stopped" || runtime.state === "unavailable") runtimeStart();
                return;
        }
    };

    const scenario: AccountBrowserMockScenario = {
        phoneControlTake() {
            controllerId = PHONE_ID;
            stateSend();
        },
        windowSet(open) {
            runtime = { state: "starting" };
            stateSend();
            setTimeout(() => {
                runtime = open ? { state: "window" } : { state: "running" };
                stateSend();
            }, 700);
        },
        crash(restarting) {
            crash = { message: "Chrome quit unexpectedly.", at: Date.now(), restarting };
            runtime = restarting ? { state: "starting" } : { state: "stopped" };
            stateSend();
            if (restarting) setTimeout(runtimeStart, 1_500);
        },
        unavailableSet(next) {
            unavailable = next;
            runtimeStart();
        },
        disconnect(downMs) {
            down = true;
            for (const viewer of [...viewers]) {
                viewer.closed = true;
                viewers.delete(viewer);
                viewer.listener.ended("disconnected");
            }
            setTimeout(() => (down = false), downMs);
        },
        promptAsk(kind) {
            promptAsk(kind);
        },
        downloadStart() {
            downloadStart();
        },
    };

    if (options.prompt) promptAsk(options.prompt, tabs[0], false);
    if (options.download) downloadStart(true);

    const transport: AccountBrowserTransport = {
        open(name, listener) {
            viewerCounter += 1;
            const viewer: MockViewer = {
                id: `mock-viewer-${viewerCounter}`,
                name,
                listener,
                awaiting: false,
                dirty: true,
                closed: false,
            };
            setTimeout(() => {
                if (viewer.closed) return;
                if (down) {
                    viewer.closed = true;
                    listener.ended("disconnected");
                    return;
                }
                viewers.add(viewer);
                listener.opened();
                stateSend();
                // The first viewer starts a browser that was starting.
                if (runtime.state === "starting" && viewers.size === 1)
                    setTimeout(runtimeStart, crash ? 1_500 : 0);
            }, 120);
            return {
                send(command) {
                    if (!viewer.closed) commandApply(viewer, command);
                },
                close() {
                    viewer.closed = true;
                    viewers.delete(viewer);
                    if (controllerId === viewer.id) controllerId = null;
                },
            };
        },
        async downloadRead(downloadId) {
            const download = downloads.find((entry) => entry.id === downloadId);
            return new Blob([`A stand-in for ${download?.fileName ?? "a download"}.`], {
                type: "text/plain",
            });
        },
    };

    return { transport, scenario };
}

function hostOf(url: string): string {
    try {
        return new URL(url).host || "New tab";
    } catch {
        return url || "New tab";
    }
}

function titleOf(url: string): string {
    const host = hostOf(url);
    if (host.startsWith("mail.")) return "Inbox (3)";
    if (host.startsWith("accounts.")) return "Sign in";
    if (host.startsWith("start.")) return "Start";
    if (host.startsWith("www.reddit.")) return "r/happy";
    if (host.startsWith("search.")) {
        try {
            return `${new URL(url).searchParams.get("q") ?? ""} - Search`;
        } catch {
            return "Search";
        }
    }
    return host;
}

function hueOf(host: string): number {
    let hash = 0;
    for (const char of host) hash = (hash * 31 + char.charCodeAt(0)) % 360;
    return hash;
}

/** A small rounded square in the site's colour, as a page's icon would be. */
function faviconOf(url: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" rx="4" fill="hsl(${hueOf(hostOf(url))} 55% 42%)"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function noteOf(prompt: AccountBrowserPrompt, answer: AccountBrowserPromptAnswer): string {
    switch (answer.kind) {
        case "dialog":
            return answer.text !== undefined && answer.accept
                ? `The page heard: "${answer.text}"`
                : `The page heard: ${answer.accept ? "OK" : "Cancel"}`;
        case "select": {
            const option =
                prompt.kind === "select"
                    ? prompt.options.find((entry) => entry.index === answer.index)
                    : undefined;
            return option ? `Chose ${option.label}` : "Left the choice as it was";
        }
        case "fileChooser":
            return answer.files
                ? `Received ${answer.files.map((file) => `${file.name} (${file.bytes.size} bytes)`).join(", ")}`
                : "No file chosen";
    }
}
