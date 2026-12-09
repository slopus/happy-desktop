import {
    Fragment,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    type ClipboardEvent,
    type CompositionEvent,
    type FormEvent,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
    type RefObject,
} from "react";
import type {
    AccountBrowserActions,
    AccountBrowserFrame,
    AccountBrowserFrames,
    AccountBrowserModifiers,
    AccountBrowserMouseButton,
    AccountBrowserPageSize,
    AccountBrowserPrompt,
    AccountBrowserSnapshot,
    AccountBrowserTab,
} from "happy-desktop-state";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import type { MenuItem } from "./Menu";
import { MenuButton } from "./MenuButton";
import { Modal } from "./Modal";
import { Spinner } from "./Spinner";
import { Tabs, type TabItem } from "./Tabs";
import { TextField } from "./TextField";
import { Ionicon } from "./vectorIcons/VectorIcon";

export interface AccountBrowserPanelProps {
    readonly snapshot: AccountBrowserSnapshot;
    readonly actions: AccountBrowserActions;
    readonly frames: AccountBrowserFrames;
    /** Opens an address outside the app, in the person's default browser. */
    onExternalOpen(url: string): void;
    /** Whether the panel is on screen; a hidden panel keeps its place but takes no keys. */
    readonly active?: boolean;
}

const CHROME_DOWNLOAD_URL = "https://www.google.com/chrome/";

/**
 * Shortcuts with ⌘ that belong to the page rather than the app: editing it
 * understands. Everything else with ⌘ is the app's — ⌘K, ⌘W, ⌘, and the
 * rest keep working while the page has the keyboard. ⌘C, ⌘X and ⌘V come
 * through the clipboard events instead.
 */
const PAGE_COMMAND_KEYS = new Set([
    "a",
    "z",
    "b",
    "i",
    "u",
    "Enter",
    "Backspace",
    "Delete",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
]);

/** Where the page is drawn in the region, in CSS pixels from its top left. */
interface FrameBox {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/**
 * C-392 AccountBrowserPanel — the person's own browser, drawn from the frames
 * their Happy Agent streams from its Chrome.
 *
 * Only the page is in the frames, so the panel draws everything around it:
 * the tabs, the address and the navigation, who is driving the page, and the
 * questions a page asks that only a browser's own chrome can answer. Input
 * goes back as the daemon's terms: pointer and wheel at fractions of the
 * frame, keys the page should see as keys, and composed text as one
 * insertion, so any layout and input method types what it would anywhere.
 *
 * Key rules: ⌘L, ⌘T, ⌘R and ⌘[ ⌘] drive this browser's own chrome; ⌘C, ⌘X
 * and ⌘V copy and paste through this computer's clipboard; editing with ⌘
 * (⌘A, ⌘Z, ⌘⇧Z, ⌘B/I/U, ⌘ with arrows) reaches the page; any other ⌘
 * shortcut stays the app's. Every key without ⌘ is the page's, Escape and
 * Tab included.
 */
export function AccountBrowserPanel(props: AccountBrowserPanelProps) {
    const { snapshot, actions } = props;
    const state = snapshot.state;
    const tabs = state?.tabs ?? [];
    const activeTab = tabs.find((tab) => tab.id === snapshot.activeTabId);
    const runtime = state?.runtime;
    const live = snapshot.connection === "open" && runtime?.state === "running";
    const watching =
        live && snapshot.controller !== undefined && snapshot.controller.self === false;
    const [draft, draftSet] = useState<{ readonly tabId: string; readonly text: string }>();
    const [addressAsked, addressAskedSet] = useState(0);
    const keyboard = useRef<HTMLTextAreaElement>(null);
    const address = activeTab
        ? draft?.tabId === activeTab.id
            ? draft.text
            : activeTab.url === "about:blank"
              ? ""
              : activeTab.url
        : "";

    const addressFocus = () => addressAskedSet((asked) => asked + 1);
    const menu: MenuItem[] = [
        ...(watching
            ? [
                  {
                      kind: "item" as const,
                      id: "control",
                      icon: "mobile" as const,
                      label: "Take control",
                  },
              ]
            : []),
        {
            kind: "item",
            id: "window",
            icon: "open-external",
            label: "Open in a window on this computer",
            disabled: !live,
        },
    ];

    return (
        <section
            className="happy-account-browser"
            data-happy-desktop-ui="account-browser"
            hidden={props.active === false}
        >
            <div
                className="happy-account-browser__tabs"
                data-happy-desktop-ui="account-browser-tabs"
            >
                {tabs.length > 0 ? (
                    <Tabs
                        activeId={snapshot.activeTabId ?? ""}
                        className="happy-account-browser__strip"
                        closeLabel="Close tab"
                        closePresentation="overlay"
                        onClose={(id) => actions.tabClose(id as AccountBrowserTab["id"])}
                        onSelect={(id) => actions.tabActivate(id as AccountBrowserTab["id"])}
                        size="small"
                        tabs={tabs.map(tabItem)}
                    />
                ) : (
                    <div className="happy-account-browser__strip" />
                )}
                <div className="happy-account-browser__new-tab">
                    <Button
                        aria-label="New tab"
                        disabled={!live}
                        icon="plus"
                        iconOnly
                        onClick={() => {
                            actions.tabCreate();
                            addressFocus();
                        }}
                        size="small"
                        title="New tab"
                        variant="ghost"
                    />
                </div>
            </div>
            <div
                className="happy-account-browser__toolbar"
                data-happy-desktop-ui="account-browser-toolbar"
            >
                <Button
                    aria-label="Back"
                    disabled={!live || !activeTab?.canGoBack}
                    iconOnly
                    onClick={() => activeTab && actions.tabBack(activeTab.id)}
                    size="small"
                    variant="ghost"
                >
                    <Ionicon name="arrow-back-outline" size={14} />
                </Button>
                <Button
                    aria-label="Forward"
                    disabled={!live || !activeTab?.canGoForward}
                    iconOnly
                    onClick={() => activeTab && actions.tabForward(activeTab.id)}
                    size="small"
                    variant="ghost"
                >
                    <Ionicon name="arrow-forward-outline" size={14} />
                </Button>
                <Button
                    aria-label={activeTab?.loading ? "Stop loading" : "Reload"}
                    disabled={!live || !activeTab}
                    iconOnly
                    onClick={() => {
                        if (!activeTab) return;
                        if (activeTab.loading) actions.tabStop(activeTab.id);
                        else actions.tabReload(activeTab.id);
                    }}
                    size="small"
                    variant="ghost"
                >
                    <Ionicon
                        name={activeTab?.loading ? "close-outline" : "reload-outline"}
                        size={14}
                    />
                </Button>
                <TextField
                    aria-label="Address and search"
                    autoFocus={addressAsked > 0}
                    className="happy-account-browser__address"
                    disabled={!live || !activeTab}
                    fullWidth
                    key={addressAsked}
                    leadingIcon={address.startsWith("https://") ? "lock" : "globe"}
                    onBlur={() => draftSet(undefined)}
                    onSubmit={() => {
                        const typed = address.trim();
                        if (!activeTab || !typed) return;
                        actions.tabNavigate(activeTab.id, typed);
                        draftSet(undefined);
                        keyboard.current?.focus({ preventScroll: true });
                    }}
                    onValueChange={(text) => activeTab && draftSet({ tabId: activeTab.id, text })}
                    placeholder="Search or enter an address"
                    size="small"
                    value={address}
                />
                <MenuButton
                    align="end"
                    icon="more"
                    items={menu}
                    label="Browser options"
                    onSelect={(id) => {
                        if (id === "control") actions.controlTake();
                        else if (id === "window") actions.windowOpen();
                    }}
                    overlay
                    placement="below"
                    size="small"
                    variant="ghost"
                />
            </div>
            {snapshot.demo ? (
                <div
                    className="happy-account-browser__control"
                    data-happy-desktop-ui="account-browser-demo"
                    role="note"
                >
                    <Icon name="spark" size={14} />
                    <span className="happy-account-browser__control-text">
                        Demo pages: Happy Agent on this computer doesn’t run a browser yet.
                    </span>
                </div>
            ) : null}
            {watching ? (
                <div
                    className="happy-account-browser__control"
                    data-happy-desktop-ui="account-browser-control"
                    role="status"
                >
                    <Icon name="mobile" size={14} />
                    <span className="happy-account-browser__control-text">
                        {snapshot.controller?.name ?? "Another device"} is in control
                    </span>
                    <Button onClick={() => actions.controlTake()} size="small" variant="secondary">
                        Take control
                    </Button>
                </div>
            ) : null}
            {snapshot.failure ? (
                <div className="happy-account-browser__failure">
                    <Banner onDismiss={() => actions.failureDismiss()} tone="danger">
                        {snapshot.failure}
                    </Banner>
                </div>
            ) : null}
            <AccountBrowserPage
                actions={actions}
                active={props.active !== false}
                frames={props.frames}
                keyboard={keyboard}
                live={live}
                onAddressFocus={addressFocus}
                page={snapshot.page}
                tabId={activeTab?.id}
                tabLoading={activeTab?.loading === true}
            >
                <AccountBrowserCover
                    actions={actions}
                    onExternalOpen={props.onExternalOpen}
                    snapshot={snapshot}
                />
                {live ? (
                    <AccountBrowserPrompts
                        actions={actions}
                        prompts={snapshot.prompts}
                        tabId={activeTab?.id}
                    />
                ) : null}
            </AccountBrowserPage>
            {snapshot.downloads.length > 0 ? (
                <ul
                    className="happy-account-browser__downloads"
                    data-happy-desktop-ui="account-browser-downloads"
                >
                    {snapshot.downloads.map((download) => (
                        <li className="happy-account-browser__download" key={download.id}>
                            <Ionicon name="download-outline" size={14} />
                            <span
                                className="happy-account-browser__download-name"
                                title={download.fileName}
                            >
                                {download.fileName}
                            </span>
                            <span className="happy-account-browser__download-state">
                                {download.state === "completed"
                                    ? sizeLabel(download.receivedBytes)
                                    : download.state === "canceled"
                                      ? "Canceled"
                                      : download.totalBytes
                                        ? `${Math.floor((download.receivedBytes / download.totalBytes) * 100)}%`
                                        : sizeLabel(download.receivedBytes)}
                            </span>
                            {download.state === "completed" ? (
                                <Button
                                    onClick={() => actions.downloadSave(download.id)}
                                    size="small"
                                    variant="ghost"
                                >
                                    Save
                                </Button>
                            ) : null}
                            <Button
                                aria-label={`Dismiss ${download.fileName}`}
                                icon="close"
                                iconOnly
                                onClick={() => actions.downloadDismiss(download.id)}
                                size="small"
                                variant="ghost"
                            />
                        </li>
                    ))}
                </ul>
            ) : null}
        </section>
    );
}

function tabItem(tab: AccountBrowserTab): TabItem {
    return {
        id: tab.id,
        label: tab.title || tabHost(tab.url) || "New tab",
        busy: tab.loading,
        labelShimmer: false,
        closable: true,
        ...(tab.favicon ? { imageMark: { src: tab.favicon } } : { icon: "globe" as const }),
    };
}

function tabHost(url: string): string {
    try {
        return new URL(url).host;
    } catch {
        return "";
    }
}

function sizeLabel(bytes: number): string {
    if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
    return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/**
 * Whatever stands in for the page while there is none to drive: the browser
 * starting, missing, open in a window of its own, stopped, or out of reach.
 */
function AccountBrowserCover(props: {
    readonly snapshot: AccountBrowserSnapshot;
    readonly actions: AccountBrowserActions;
    onExternalOpen(url: string): void;
}) {
    const { snapshot, actions } = props;
    const runtime = snapshot.state?.runtime;
    const crash = snapshot.state?.crash ?? null;
    const working = (title: string) => (
        <div
            className="happy-account-browser__cover"
            data-happy-desktop-ui="account-browser-cover"
            role="status"
        >
            <div className="happy-account-browser__working">
                <Spinner label={title} size={16} tone="muted" />
                <span>{title}</span>
            </div>
        </div>
    );
    const empty = (content: Parameters<typeof EmptyState>[0]) => (
        <div
            className="happy-account-browser__cover"
            data-happy-desktop-ui="account-browser-cover"
            role="status"
        >
            <EmptyState size="inline" {...content} />
        </div>
    );
    switch (snapshot.connection) {
        case "idle":
        case "connecting":
            return working("Connecting to Happy Agent");
        case "unsupported":
            return empty({
                icon: "browser",
                title: "Personal browser is not available",
                description:
                    "This Happy Agent does not run a browser of its own yet. Update Happy Agent on this computer to use it.",
            });
        case "reconnecting":
            return empty({
                icon: "unlink",
                title: "Happy Agent is not reachable",
                description:
                    "The browser keeps running on this computer. It comes back here as soon as Happy Agent answers.",
            });
        case "open":
            break;
    }
    if (!runtime) return working("Connecting to Happy Agent");
    switch (runtime.state) {
        case "running":
            return null;
        case "starting":
            return working(
                crash?.restarting
                    ? "Chrome quit unexpectedly. Starting it again"
                    : "Starting Chrome",
            );
        case "stopping":
            return working("Closing Chrome");
        case "stopped":
            return crash
                ? empty({
                      icon: "alert",
                      title: "Chrome quit unexpectedly",
                      description: `${crash.message} Your tabs and sign-ins are kept.`,
                      action: { label: "Start again", onClick: () => actions.start() },
                  })
                : empty({
                      icon: "browser",
                      title: "The browser is closed",
                      description: "Your tabs and sign-ins are kept for when it opens again.",
                      action: { label: "Open browser", onClick: () => actions.start() },
                  });
        case "window":
            return empty({
                icon: "open-external",
                title: "Open in a window on this computer",
                description:
                    "Finish there what this panel can't do, such as signing in with a passkey or adding an extension. Close the window to bring the browser back here.",
                action: { label: "Close the window", onClick: () => actions.windowClose() },
            });
        case "unavailable":
            return empty({
                icon: "browser",
                title: "Google Chrome is needed",
                description: `${runtime.message} Install Chrome, then come back here: the browser starts on its own.`,
                action: {
                    label: "Get Google Chrome",
                    icon: "open-external",
                    onClick: () => props.onExternalOpen(CHROME_DOWNLOAD_URL),
                },
                secondaryAction: { label: "Check again", onClick: () => actions.start() },
            });
    }
}

/**
 * The page itself: the latest frame drawn into the region at this display's
 * density, and the capture that turns pointer, wheel, keys and text into
 * input for the page.
 */
function AccountBrowserPage(props: {
    readonly actions: AccountBrowserActions;
    readonly frames: AccountBrowserFrames;
    readonly keyboard: RefObject<HTMLTextAreaElement | null>;
    readonly live: boolean;
    readonly active: boolean;
    readonly page: AccountBrowserPageSize | null;
    readonly tabId: string | undefined;
    readonly tabLoading: boolean;
    onAddressFocus(): void;
    readonly children: ReactNode;
}) {
    const { actions, keyboard } = props;
    const region = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    /** Where the last frame was drawn, for reading pointer positions back onto it. */
    const box = useRef<FrameBox | undefined>(undefined);
    const pressed = useRef(new Set<string>());
    const composing = useRef(false);
    const [caret, caretSet] = useState({ x: 0, y: 0 });
    const ack = useEffectEvent((seq: number) => actions.frameAck(seq));
    const viewport = useEffectEvent((width: number, height: number, deviceScaleFactor: number) => {
        if (width > 0 && height > 0) actions.viewportUpdate({ width, height, deviceScaleFactor });
    });

    // eslint-disable-next-line happy-react/no-layout-effect -- the frames arrive from an external store many times a second and are drawn straight into a canvas, never through React state
    useLayoutEffect(() => {
        const host = region.current;
        const target = canvas.current;
        if (!host || !target) return;
        const context = target.getContext("2d");
        if (!context) return;
        let bitmap: ImageBitmap | undefined;
        /** The layout size, in CSS pixels, of the page the bitmap shows. */
        let page: AccountBrowserPageSize | undefined;
        let decoding = false;
        let waiting: AccountBrowserFrame | undefined;
        let disposed = false;
        const draw = () => {
            const width = host.clientWidth;
            const height = host.clientHeight;
            const scale = window.devicePixelRatio || 1;
            const pixelWidth = Math.max(1, Math.round(width * scale));
            const pixelHeight = Math.max(1, Math.round(height * scale));
            if (target.width !== pixelWidth) target.width = pixelWidth;
            if (target.height !== pixelHeight) target.height = pixelHeight;
            context.clearRect(0, 0, pixelWidth, pixelHeight);
            if (!bitmap || !page) {
                box.current = undefined;
                return;
            }
            // Laid out at this panel's own size, the page fills it edge to edge.
            // Laid out at another viewer's, it keeps its proportions: scaled to
            // fit and centred, never stretched.
            const fills = Math.abs(page.width - width) <= 1 && Math.abs(page.height - height) <= 1;
            const fit = Math.min(width / page.width, height / page.height) * scale;
            const drawnWidth = fills ? pixelWidth : Math.round(page.width * fit);
            const drawnHeight = fills ? pixelHeight : Math.round(page.height * fit);
            const x = Math.floor((pixelWidth - drawnWidth) / 2);
            const y = Math.floor((pixelHeight - drawnHeight) / 2);
            context.imageSmoothingEnabled = drawnWidth !== bitmap.width;
            context.imageSmoothingQuality = "high";
            context.drawImage(bitmap, x, y, drawnWidth, drawnHeight);
            box.current = {
                x: x / scale,
                y: y / scale,
                width: drawnWidth / scale,
                height: drawnHeight / scale,
            };
        };
        const take = (frame: AccountBrowserFrame, acknowledge: boolean) => {
            if (decoding) {
                // Only the newest frame is worth drawing; one passed over is
                // still acknowledged, or the daemon would wait for it forever.
                if (waiting) ack(waiting.seq);
                waiting = frame;
                return;
            }
            decoding = true;
            createImageBitmap(frame.image)
                .then(
                    (next) => {
                        if (disposed) {
                            next.close();
                            return;
                        }
                        bitmap?.close();
                        bitmap = next;
                        page = frame.page;
                        draw();
                    },
                    () => undefined,
                )
                .finally(() => {
                    if (acknowledge && !disposed) ack(frame.seq);
                    decoding = false;
                    const next = waiting;
                    waiting = undefined;
                    if (next && !disposed) take(next, true);
                });
        };
        const latest = props.frames.frameLatest();
        if (latest) take(latest, false);
        const unsubscribe = props.frames.frameSubscribe((frame) => take(frame, true));
        const report = () => {
            draw();
            viewport(host.clientWidth, host.clientHeight, window.devicePixelRatio || 1);
        };
        const observer = new ResizeObserver(report);
        observer.observe(host);
        // A window moved to a display of another density resizes nothing.
        const density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
        density.addEventListener("change", report);
        report();
        return () => {
            disposed = true;
            unsubscribe();
            observer.disconnect();
            density.removeEventListener("change", report);
            bitmap?.close();
        };
    }, [props.frames]);

    const wheel = useEffectEvent((event: WheelEvent) => {
        if (!props.live) return;
        const point = pointOf(event.clientX, event.clientY);
        if (!point) return;
        event.preventDefault();
        // Lines and pages are turned into pixels the way Chrome turns them.
        const unit =
            event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? (box.current?.height ?? 800) : 1;
        actions.wheelSend({
            point,
            deltaX: event.deltaX * unit,
            deltaY: event.deltaY * unit,
            modifiers: modifiersOf(event),
        });
    });
    // eslint-disable-next-line happy-react/no-layout-effect -- a wheel listener must be non-passive to keep the scroll in the page, which React's onWheel cannot be
    useLayoutEffect(() => {
        const host = region.current;
        if (!host) return;
        const listener = (event: WheelEvent) => wheel(event);
        host.addEventListener("wheel", listener, { passive: false });
        return () => host.removeEventListener("wheel", listener);
    }, []);

    /** A point in the window as fractions of the drawn frame, or nothing off it. */
    function pointOf(clientX: number, clientY: number, clamp = false) {
        const host = region.current;
        const drawn = box.current;
        if (!host || !drawn) return undefined;
        const bounds = host.getBoundingClientRect();
        let x = (clientX - bounds.left - drawn.x) / drawn.width;
        let y = (clientY - bounds.top - drawn.y) / drawn.height;
        if (clamp) {
            x = Math.min(1, Math.max(0, x));
            y = Math.min(1, Math.max(0, y));
        } else if (x < 0 || x > 1 || y < 0 || y > 1) return undefined;
        return { x, y };
    }

    const pointer = (event: PointerEvent<HTMLDivElement>, type: "down" | "up" | "move") => {
        if (!props.live) return;
        const dragging = event.currentTarget.hasPointerCapture(event.pointerId);
        const point = pointOf(event.clientX, event.clientY, dragging || type === "up");
        if (!point) return;
        const button: AccountBrowserMouseButton =
            type === "move"
                ? event.buttons & 1
                    ? "left"
                    : event.buttons & 2
                      ? "right"
                      : event.buttons & 4
                        ? "middle"
                        : "none"
                : buttonOf(event.button);
        actions.pointerSend({
            type,
            point,
            button,
            clickCount: type === "move" ? 0 : Math.max(1, event.detail || 1),
            modifiers: modifiersOf(event),
        });
    };

    const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (!props.live) return;
        if (event.nativeEvent.isComposing || event.keyCode === 229 || event.key === "Dead") return;
        const key = event.key;
        const command = event.metaKey && !event.ctrlKey;
        if (command && !event.altKey) {
            const lower = key.toLowerCase();
            const chrome =
                lower === "l"
                    ? props.onAddressFocus
                    : lower === "t" && !event.shiftKey
                      ? () => actions.tabCreate()
                      : lower === "r" && !event.shiftKey && props.tabId
                        ? () => actions.tabReload(props.tabId as AccountBrowserTab["id"])
                        : key === "[" && props.tabId
                          ? () => actions.tabBack(props.tabId as AccountBrowserTab["id"])
                          : key === "]" && props.tabId
                            ? () => actions.tabForward(props.tabId as AccountBrowserTab["id"])
                            : undefined;
            if (chrome) {
                event.preventDefault();
                event.stopPropagation();
                chrome();
                return;
            }
            // The clipboard events that follow these do the copying.
            if (lower === "c" || lower === "x" || lower === "v") {
                event.stopPropagation();
                return;
            }
        }
        if (command && !PAGE_COMMAND_KEYS.has(key.length === 1 ? key.toLowerCase() : key)) return;
        event.preventDefault();
        event.stopPropagation();
        const printable = !event.metaKey && !event.ctrlKey && Array.from(key).length === 1;
        pressed.current.add(event.code);
        actions.keySend({
            type: "down",
            key,
            code: event.code,
            keyCode: event.keyCode,
            ...(printable ? { text: key } : key === "Enter" ? { text: "\r" } : {}),
            modifiers: modifiersOf(event),
        });
    };

    const keyUp = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (!pressed.current.delete(event.code)) return;
        event.preventDefault();
        actions.keySend({
            type: "up",
            key: event.key,
            code: event.code,
            keyCode: event.keyCode,
            modifiers: modifiersOf(event),
        });
    };

    /** Text that arrived without a key of its own: dictation, the emoji picker, autocorrect. */
    const input = (event: FormEvent<HTMLTextAreaElement>) => {
        if (composing.current || (event.nativeEvent as InputEvent).isComposing) return;
        const text = event.currentTarget.value;
        event.currentTarget.value = "";
        if (props.live) actions.textInsert(text);
    };

    const compositionEnd = (event: CompositionEvent<HTMLTextAreaElement>) => {
        composing.current = false;
        event.currentTarget.value = "";
        if (props.live) actions.textInsert(event.data);
    };

    const clipboard = (
        event: ClipboardEvent<HTMLTextAreaElement>,
        kind: "copy" | "cut" | "paste",
    ) => {
        if (!props.live) return;
        event.preventDefault();
        if (kind === "paste") actions.clipboardPaste(event.clipboardData.getData("text/plain"));
        else actions.clipboardCopy(kind === "cut");
    };

    return (
        <div
            className="happy-account-browser__page"
            data-happy-desktop-ui="account-browser-page"
            data-live={props.live ? "" : undefined}
            onContextMenu={(event) => event.preventDefault()}
            onPointerDown={(event) => {
                if (!props.live || event.target !== canvas.current) return;
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                const bounds = event.currentTarget.getBoundingClientRect();
                // The capture sits under the pointer, so an input method's
                // candidates open beside the field that was clicked.
                caretSet({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
                keyboard.current?.focus({ preventScroll: true });
                pointer(event, "down");
            }}
            onPointerMove={(event) => pointer(event, "move")}
            onPointerUp={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    pointer(event, "up");
                    event.currentTarget.releasePointerCapture(event.pointerId);
                }
            }}
            ref={region}
        >
            <canvas
                aria-label="Page"
                className="happy-account-browser__canvas"
                data-happy-desktop-ui="account-browser-canvas"
                hidden={!props.live}
                ref={canvas}
                role="img"
            />
            <textarea
                aria-label="Page keyboard input"
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                className="happy-account-browser__keyboard"
                data-escape-own=""
                onCompositionEnd={compositionEnd}
                onCompositionStart={() => (composing.current = true)}
                onCopy={(event) => clipboard(event, "copy")}
                onCut={(event) => clipboard(event, "cut")}
                onInput={input}
                onKeyDown={keyDown}
                onKeyUp={keyUp}
                onPaste={(event) => clipboard(event, "paste")}
                ref={keyboard}
                spellCheck={false}
                style={{ left: caret.x, top: caret.y }}
                tabIndex={props.active ? 0 : -1}
            />
            {props.live && props.tabLoading ? (
                <div
                    className="happy-account-browser__progress"
                    data-happy-desktop-ui="account-browser-progress"
                />
            ) : null}
            {props.children}
        </div>
    );
}

function buttonOf(button: number): AccountBrowserMouseButton {
    return button === 0 ? "left" : button === 1 ? "middle" : button === 2 ? "right" : "none";
}

function modifiersOf(event: {
    readonly altKey: boolean;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly shiftKey: boolean;
}): AccountBrowserModifiers {
    return { alt: event.altKey, ctrl: event.ctrlKey, meta: event.metaKey, shift: event.shiftKey };
}

/**
 * The oldest question the page in front asked, in a dialog over the page.
 * A page waits on it, as it would on Chrome's own dialog, so it covers only
 * the page and not the app around it.
 */
function AccountBrowserPrompts(props: {
    readonly prompts: readonly AccountBrowserPrompt[];
    readonly actions: AccountBrowserActions;
    readonly tabId: string | undefined;
}) {
    const prompt = props.prompts.find((entry) => entry.tabId === props.tabId);
    if (!prompt) return null;
    return (
        <div
            className="happy-account-browser__prompt"
            data-happy-desktop-ui="account-browser-prompt"
        >
            <AccountBrowserPromptCard actions={props.actions} key={prompt.id} prompt={prompt} />
        </div>
    );
}

function AccountBrowserPromptCard(props: {
    readonly prompt: AccountBrowserPrompt;
    readonly actions: AccountBrowserActions;
}) {
    const { prompt, actions } = props;
    const [text, textSet] = useState(prompt.kind === "dialog" ? (prompt.defaultValue ?? "") : "");
    const files = useRef<HTMLInputElement>(null);
    switch (prompt.kind) {
        case "dialog": {
            const answer = (accept: boolean) =>
                actions.promptAnswer(prompt.id, {
                    kind: "dialog",
                    accept,
                    ...(prompt.dialog === "prompt" && accept ? { text } : {}),
                });
            const leaving = prompt.dialog === "beforeunload";
            return (
                <Modal
                    footer={
                        <>
                            {prompt.dialog === "alert" ? null : (
                                <Button onClick={() => answer(false)} variant="secondary">
                                    {leaving ? "Stay" : "Cancel"}
                                </Button>
                            )}
                            <Button
                                autoFocus={prompt.dialog !== "prompt"}
                                onClick={() => answer(true)}
                                variant="primary"
                            >
                                {leaving ? "Leave" : "OK"}
                            </Button>
                        </>
                    }
                    onClose={() => answer(false)}
                    size="small"
                    title={leaving ? "Leave this page?" : `${originLabel(prompt.url)} says`}
                >
                    <div className="happy-account-browser__prompt-body">
                        <p className="happy-account-browser__prompt-message">
                            {leaving ? "Changes you made may not be saved." : prompt.message}
                        </p>
                        {prompt.dialog === "prompt" ? (
                            <TextField
                                aria-label="Answer"
                                autoFocus
                                fullWidth
                                onSubmit={() => answer(true)}
                                onValueChange={textSet}
                                value={text}
                            />
                        ) : null}
                    </div>
                </Modal>
            );
        }
        case "select":
            return (
                <Modal
                    onClose={() => actions.promptAnswer(prompt.id, { kind: "select", index: null })}
                    size="small"
                    title="Choose an option"
                >
                    <div
                        aria-label="Options"
                        className="happy-account-browser__options"
                        data-happy-desktop-ui="account-browser-options"
                        role="listbox"
                    >
                        {prompt.options.map((option, position) => {
                            const heading =
                                option.group !== null &&
                                option.group !== prompt.options[position - 1]?.group;
                            const chosen = option.index === prompt.selectedIndex;
                            return (
                                <Fragment key={option.index}>
                                    {heading ? (
                                        <div className="happy-account-browser__option-group">
                                            {option.group}
                                        </div>
                                    ) : null}
                                    <button
                                        aria-selected={chosen}
                                        autoFocus={chosen}
                                        className="happy-account-browser__option"
                                        disabled={option.disabled}
                                        onClick={() =>
                                            actions.promptAnswer(prompt.id, {
                                                kind: "select",
                                                index: option.index,
                                            })
                                        }
                                        role="option"
                                        type="button"
                                    >
                                        <span className="happy-account-browser__option-check">
                                            {chosen ? <Icon name="check" size={14} /> : null}
                                        </span>
                                        <span className="happy-account-browser__option-label">
                                            {option.label}
                                        </span>
                                    </button>
                                </Fragment>
                            );
                        })}
                    </div>
                </Modal>
            );
        case "fileChooser":
            return (
                <Modal
                    footer={
                        <Button autoFocus onClick={() => files.current?.click()} variant="primary">
                            {prompt.multiple ? "Choose files" : "Choose a file"}
                        </Button>
                    }
                    icon="paperclip"
                    onClose={() =>
                        actions.promptAnswer(prompt.id, { kind: "fileChooser", files: null })
                    }
                    size="small"
                    title="The page asks for a file"
                >
                    <p className="happy-account-browser__prompt-message">
                        {prompt.multiple ? "Files you choose" : "The file you choose"} on this
                        computer {prompt.multiple ? "are" : "is"} handed to the page.
                    </p>
                    <input
                        accept={prompt.accept ?? undefined}
                        className="happy-account-browser__files"
                        multiple={prompt.multiple}
                        onChange={(event) => {
                            const chosen = [...(event.currentTarget.files ?? [])];
                            if (chosen.length === 0) return;
                            actions.promptAnswer(prompt.id, {
                                kind: "fileChooser",
                                files: chosen.map((file) => ({ name: file.name, bytes: file })),
                            });
                        }}
                        ref={files}
                        tabIndex={-1}
                        type="file"
                    />
                </Modal>
            );
    }
}

function originLabel(url: string): string {
    try {
        return new URL(url).host || "This page";
    } catch {
        return "This page";
    }
}
