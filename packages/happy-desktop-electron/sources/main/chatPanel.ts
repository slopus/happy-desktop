import {
    globalShortcut,
    nativeImage,
    screen,
    Tray,
    type BrowserWindow,
    type BrowserWindowConstructorOptions,
    type Rectangle,
    type WebContents,
} from "electron";
import {
    CHAT_PANEL_ENABLED_DEFAULT,
    CHAT_PANEL_HOTKEY_DEFAULT,
    hotkeyAccelerator,
} from "happy-desktop-state/host";
import menuBarMark from "../../../happy-desktop-ui/src/assets/brand/menu-bar.png?inline";
import menuBarUnreadMark from "../../../happy-desktop-ui/src/assets/brand/menu-bar-unread.png?inline";
import {
    desktopIpc,
    type DesktopChatPanelState,
    type DesktopChatPanelView,
    type DesktopConfig,
} from "../shared/desktopContract";
import type { ChatWindowSubject } from "./chatWindow";
import type { DesktopWindowBounds } from "./windowLifecycle";

/** The panel's card alone; its page asks for the height its chat takes below it. */
const PANEL_SIZE = { width: 360, height: 136 };
/** What a page may ask for; anything taller scrolls inside it. */
const PANEL_HEIGHT = { min: 80, max: 720 };
/** What a page may ask for its preview: a line, or a few. */
const PREVIEW_HEIGHT = { min: 48, max: 160 };
/**
 * How long a preview is waited for once asked; how long it is held back in case
 * the message is read at once in a window that shows it; how long it stays; and
 * how often it looks again while the pointer keeps it.
 */
const PREVIEW_MS = { asked: 10_000, settle: 400, stay: 6_000, pointer: 1_000 };
/** How far the panel stands from the screen's top edge, or from the menu bar icon. */
const PANEL_GAP = { screen: 12, menuBar: 4 };
/** The menu bar icon's size in points; the mark takes 14 of it, about what others do. */
const MENU_BAR_ICON_SIZE = { width: 20, height: 18 };

/**
 * What makes the panel's window a panel: it takes the keyboard without
 * activating Happy, floats over other apps, and draws no title bar. Its page
 * paints only a tint, over the blur macOS draws of whatever is behind it.
 */
export const chatPanelWindowOptions: BrowserWindowConstructorOptions = {
    type: "panel",
    frame: false,
    titleBarStyle: "default",
    minWidth: PANEL_SIZE.width,
    minHeight: PREVIEW_HEIGHT.min,
    resizable: false,
    // A preview is pressed while another app is the one in use.
    acceptFirstMouse: true,
    backgroundColor: "#00000000",
    vibrancy: "popover",
    // It is used while another app is the active one, where macOS would grey it.
    visualEffectState: "active",
    alwaysOnTop: true,
    fullscreenable: false,
    maximizable: false,
    minimizable: false,
};

/**
 * Where a panel of `size` opens on the screen whose work area is given: below
 * the menu bar icon at `anchor`, else at the top in the middle.
 */
export function chatPanelBounds(
    size: { readonly width: number; readonly height: number },
    workArea: Rectangle,
    anchor?: Rectangle,
): DesktopWindowBounds {
    const top = anchor
        ? Math.max(workArea.y, anchor.y + anchor.height) + PANEL_GAP.menuBar
        : workArea.y + PANEL_GAP.screen;
    const width = Math.min(size.width, workArea.width);
    const height = Math.min(size.height, workArea.y + workArea.height - top);
    const middle = anchor ? anchor.x + anchor.width / 2 : workArea.x + workArea.width / 2;
    const x = Math.min(
        Math.max(Math.round(middle - width / 2), workArea.x),
        workArea.x + workArea.width - width,
    );
    return { x, y: top, width, height };
}

interface ChatPanelWindow {
    readonly key: string;
    readonly window: BrowserWindow;
    /** Its page has a first frame to show. */
    ready: boolean;
}

export interface ChatPanelHost {
    /** Builds the chat window that shows `chat`, with `chatPanelWindowOptions`. */
    windowCreate(
        bounds: DesktopWindowBounds,
        chat: ChatWindowSubject,
    ): { load(): Promise<void>; window: BrowserWindow };
    /** Brings the main window forward, which is all there is to open without a conversation. */
    mainWindowOpen(): void;
    stateChanged(state: DesktopChatPanelState): void;
    /** Whether a chat window of this conversation's own is the one in use. */
    conversationFocused(chat: ChatWindowSubject): boolean;
    /** Whether the panel may have an icon in the menu bar; a hidden run may not. */
    readonly menuBar: boolean;
}

/**
 * The floating panel on macOS that shows the person's Chief of Staff over
 * whatever app they are in: its system-wide hotkey, its menu bar icon, and its
 * one window, which is hidden rather than closed so it opens at once with its
 * draft. The conversation is the one the main window last named. What the agent
 * says there while the panel is away puts a dot on the icon until it is read,
 * and shows for a moment in the same window, small and without the keyboard.
 */
export class ChatPanel {
    private config: DesktopConfig;
    private target?: ChatWindowSubject;
    private panel?: ChatPanelWindow;
    /** The height its page last asked for, in the page's own pixels. */
    private height = PANEL_SIZE.height;
    private view: DesktopChatPanelView = "away";
    /** The preview is on screen, and not only asked for. */
    private previewUp = false;
    private previewTimer?: ReturnType<typeof setTimeout>;
    private unread = false;
    private targetSender?: WebContents;
    private tray?: Tray;
    private accelerator?: string;
    private recorder?: WebContents;
    private state: DesktopChatPanelState = { hotkey: "off" };

    constructor(
        private readonly host: ChatPanelHost,
        config: DesktopConfig,
    ) {
        this.config = config;
        this.apply();
    }

    get(): DesktopChatPanelState {
        return this.state;
    }

    viewGet(): DesktopChatPanelView {
        return this.view;
    }

    /** The panel's window, while there is one. */
    windowGet(): BrowserWindow | undefined {
        const window = this.panel?.window;
        return window && !window.isDestroyed() ? window : undefined;
    }

    configReceived(config: DesktopConfig): void {
        this.config = config;
        this.apply();
    }

    /**
     * The conversation the panel opens from now on, one already open staying
     * until then, and whether it is unread, as the main window's page `sender` knows.
     */
    targetSet(sender: WebContents, target: ChatWindowSubject | undefined, unread: boolean): void {
        this.target = target;
        this.unreadSet(unread);
        if (this.targetSender === sender) return;
        this.targetSender = sender;
        // Without that page nobody would say when it is read.
        sender.once("destroyed", () => {
            if (this.targetSender !== sender) return;
            this.targetSender = undefined;
            this.unreadSet(false);
        });
    }

    private unreadSet(unread: boolean): void {
        if (unread === this.unread) return;
        this.unread = unread;
        this.tray?.setImage(menuBarImage(unread));
    }

    /**
     * Gets a preview of what the agent just said or asked, from a page that is
     * made for it if there is none. The page has it shown once it has the words.
     */
    previewAsk(): void {
        const { target } = this;
        const enabled = this.config.chatPanelEnabled ?? CHAT_PANEL_ENABLED_DEFAULT;
        if (!enabled || !target || this.view === "open") return;
        if (this.host.conversationFocused(target)) return;
        if (this.panel?.key !== target.key) this.windowClose();
        const asked = this.view === "preview";
        this.viewChange("preview");
        // One already on its way shows what is newest when it comes.
        if (this.previewUp) this.previewStay(PREVIEW_MS.stay);
        else if (!asked) this.previewWait(PREVIEW_MS.asked, () => this.hide());
        if (!this.panel) this.windowOpen(this.previewBounds(PREVIEW_HEIGHT.min), target);
    }

    /** The page has a preview this tall, or none any more: it was read elsewhere. */
    previewSet(wanted: number | undefined): void {
        const window = this.windowGet();
        if (!window || this.view !== "preview") return;
        if (wanted === undefined || !Number.isFinite(wanted)) {
            this.hide();
            return;
        }
        const height = Math.min(Math.max(wanted, PREVIEW_HEIGHT.min), PREVIEW_HEIGHT.max);
        if (this.previewUp) {
            const zoom = window.webContents.zoomFactor;
            window.setBounds({ ...window.getBounds(), height: Math.round(height * zoom) });
            return;
        }
        window.setBounds(this.previewBounds(height));
        this.previewWait(PREVIEW_MS.settle, () => {
            this.previewUp = true;
            window.showInactive();
            this.previewStay(PREVIEW_MS.stay);
        });
    }

    /** The preview was pressed: it opens into the chat where it stands. */
    previewOpen(): void {
        if (this.view === "preview") this.show();
    }

    /** Below the menu bar icon, or where the hotkey opens the panel while there is none. */
    private previewBounds(height: number): DesktopWindowBounds {
        const anchor = this.tray?.getBounds();
        const display = anchor
            ? screen.getDisplayMatching(anchor)
            : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
        const zoom = this.windowGet()?.webContents.zoomFactor ?? 1;
        const size = {
            width: Math.round(PANEL_SIZE.width * zoom),
            height: Math.round(height * zoom),
        };
        return chatPanelBounds(size, display.workArea, anchor);
    }

    /** Puts the preview away after `ms`, or once the pointer has left it. */
    private previewStay(ms: number): void {
        this.previewWait(ms, () => {
            const bounds = this.windowGet()?.getBounds();
            const pointer = screen.getCursorScreenPoint();
            const over =
                bounds !== undefined &&
                pointer.x >= bounds.x &&
                pointer.x < bounds.x + bounds.width &&
                pointer.y >= bounds.y &&
                pointer.y < bounds.y + bounds.height;
            if (over) this.previewStay(PREVIEW_MS.pointer);
            else this.hide();
        });
    }

    private previewWait(ms: number, then: () => void): void {
        clearTimeout(this.previewTimer);
        this.previewTimer = setTimeout(then, ms);
    }

    /**
     * Lets go of the hotkey while the person presses a new one in `sender`, so
     * pressing the one in use records it instead of opening the panel.
     */
    recordingSet(sender: WebContents, recording: boolean): void {
        if (!recording) {
            if (this.recorder !== sender) return;
            this.recorder = undefined;
            this.apply();
            return;
        }
        if (this.recorder === sender) return;
        this.recorder = sender;
        // A page that goes away mid-recording never says it stopped.
        const ended = () => this.recordingSet(sender, false);
        sender.once("destroyed", ended);
        sender.once("did-navigate", ended);
        this.apply();
    }

    /** Hides the panel, or opens it: below the menu bar icon at `anchor`, else at the top. */
    toggle(anchor?: Rectangle): void {
        if (this.view === "open") this.hide();
        else this.show(anchor);
    }

    hide(): void {
        const window = this.windowGet();
        window?.hide();
        this.viewChange("away");
    }

    /** The page of the panel wants this height. Its top edge stays where it is. */
    heightSet(wanted: number): void {
        const window = this.windowGet();
        if (!window || !Number.isFinite(wanted)) return;
        this.height = Math.min(Math.max(wanted, PANEL_HEIGHT.min), PANEL_HEIGHT.max);
        // Its preview stands there for now, and has a height of its own.
        if (this.view === "preview") return;
        const bounds = window.getBounds();
        const { workArea } = screen.getDisplayMatching(bounds);
        const { width, height } = this.size();
        window.setBounds({
            // The width changes only with the page's zoom, about the middle.
            x: Math.round(bounds.x + (bounds.width - width) / 2),
            y: bounds.y,
            width,
            // Dragged low, it keeps to its screen, but never to nothing.
            height: Math.max(
                PANEL_HEIGHT.min,
                Math.min(height, workArea.y + workArea.height - bounds.y),
            ),
        });
    }

    /** The panel's size on screen, where the page may be zoomed. */
    private size(): { readonly width: number; readonly height: number } {
        const zoom = this.windowGet()?.webContents.zoomFactor ?? 1;
        return {
            width: Math.round(PANEL_SIZE.width * zoom),
            height: Math.round(this.height * zoom),
        };
    }

    /** Closes the panel's window for good; the next opening builds a new one. */
    windowClose(): void {
        const window = this.windowGet();
        this.panel = undefined;
        this.height = PANEL_SIZE.height;
        this.viewChange("away");
        window?.destroy();
    }

    private show(anchor?: Rectangle): void {
        const { target } = this;
        if (!target) {
            this.host.mainWindowOpen();
            return;
        }
        if (this.panel?.key !== target.key) this.windowClose();
        // A preview opens where it stands, by whatever opens it.
        const preview = this.previewUp ? this.windowGet()?.getBounds() : undefined;
        const display = preview
            ? screen.getDisplayMatching(preview)
            : anchor
              ? screen.getDisplayMatching(anchor)
              : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
        const bounds = chatPanelBounds(this.size(), display.workArea, anchor);
        if (preview) {
            bounds.x = preview.x;
            bounds.y = preview.y;
        }
        this.viewChange("open");
        if (!this.panel) {
            this.windowOpen(bounds, target);
            return;
        }
        this.panel.window.setBounds(bounds);
        if (this.panel.ready) this.present(this.panel.window);
    }

    private windowOpen(bounds: DesktopWindowBounds, target: ChatWindowSubject): void {
        const { load, window } = this.host.windowCreate(bounds, target);
        const panel: ChatPanelWindow = { key: target.key, window, ready: false };
        this.panel = panel;
        // Every Space, other apps' full-screen ones included. Electron would
        // otherwise turn Happy into an accessory app and back to do this,
        // which takes its Dock icon away for a moment.
        window.setVisibleOnAllWorkspaces(true, {
            visibleOnFullScreen: true,
            skipTransformProcessType: true,
        });
        window.once("ready-to-show", () => {
            panel.ready = true;
            if (this.panel === panel && this.view === "open") this.present(window);
        });
        // macOS takes it off the screen and puts it back too, with the rest of Happy.
        window.on("hide", () => {
            if (this.panel === panel) this.viewChange("away");
        });
        window.on("show", () => {
            if (this.panel === panel && this.view === "away") this.viewChange("open");
        });
        window.on("closed", () => {
            if (this.panel !== panel) return;
            this.panel = undefined;
            this.viewChange("away");
        });
        // One whose page never came, or died, is retired: asking again builds a new one.
        const failed = () => {
            if (this.panel === panel) this.windowClose();
        };
        window.webContents.on("render-process-gone", failed);
        void load().catch(failed);
    }

    private present(window: BrowserWindow): void {
        window.show();
        window.webContents.focus();
        this.viewSend();
    }

    private viewChange(view: DesktopChatPanelView): void {
        if (view !== "preview") {
            clearTimeout(this.previewTimer);
            this.previewUp = false;
        }
        if (view === this.view) return;
        this.view = view;
        this.viewSend();
    }

    private viewSend(): void {
        this.windowGet()?.webContents.send(desktopIpc.chatPanelViewChanged, this.view);
    }

    private apply(): void {
        const enabled = this.config.chatPanelEnabled ?? CHAT_PANEL_ENABLED_DEFAULT;
        const wanted =
            enabled && !this.recorder
                ? hotkeyAccelerator(this.config.chatPanelHotkey ?? CHAT_PANEL_HOTKEY_DEFAULT)
                : undefined;
        if (this.accelerator !== wanted) {
            if (this.accelerator) globalShortcut.unregister(this.accelerator);
            this.accelerator = undefined;
            if (wanted && hotkeyRegister(wanted, () => this.toggle())) this.accelerator = wanted;
        }
        this.menuBarApply(enabled);
        if (!enabled) this.windowClose();
        // The hotkey let go of for a recording is still the one in use.
        if (this.recorder) return;
        const hotkey = !enabled ? "off" : this.accelerator ? "registered" : "unavailable";
        if (hotkey === this.state.hotkey) return;
        this.state = { hotkey };
        this.host.stateChanged(this.state);
    }

    private menuBarApply(enabled: boolean): void {
        if (!enabled) {
            this.tray?.destroy();
            this.tray = undefined;
        } else if (this.host.menuBar && !this.tray) {
            this.tray = new Tray(menuBarImage(this.unread));
            this.tray.setToolTip("Happy");
            this.tray.on("click", (_event, bounds) => this.toggle(bounds));
        }
    }
}

/** Asks macOS for a system-wide hotkey, and says whether it was given. */
function hotkeyRegister(accelerator: string, pressed: () => void): boolean {
    try {
        return globalShortcut.register(accelerator, pressed);
    } catch (error) {
        console.error(`Happy couldn't register the hotkey ${accelerator}.`, error);
        return false;
    }
}

/**
 * Happy's mark for the menu bar. At rest it is a template image, which macOS
 * colours. One with the unread dot has a colour of its own, so macOS would not,
 * and it cannot say how dark the menu bar is, which follows the wallpaper: the
 * mark then lies on a white tile, legible on any.
 */
function menuBarImage(unread: boolean): Electron.NativeImage {
    const mark = nativeImage.createFromDataURL(unread ? menuBarUnreadMark : menuBarMark);
    const image = nativeImage.createEmpty();
    for (const scaleFactor of [1, 2]) {
        const width = MENU_BAR_ICON_SIZE.width * scaleFactor;
        const height = MENU_BAR_ICON_SIZE.height * scaleFactor;
        image.addRepresentation({
            scaleFactor,
            width,
            height,
            buffer: mark.resize({ width, height, quality: "best" }).toPNG(),
        });
    }
    image.setTemplateImage(!unread);
    return image;
}
