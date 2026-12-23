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
import menuBarMark from "../../../happy-desktop-ui/src/assets/brand/logo-black.png?inline";
import {
    desktopIpc,
    type DesktopChatPanelState,
    type DesktopConfig,
} from "../shared/desktopContract";
import type { ChatWindowSubject } from "./chatWindow";
import type { DesktopWindowBounds } from "./windowLifecycle";

/** The panel's card alone; its page asks for the height its chat takes below it. */
const PANEL_SIZE = { width: 360, height: 136 };
/** What a page may ask for; anything taller scrolls inside it. */
const PANEL_HEIGHT = { min: 80, max: 720 };
/** How far the panel stands from the screen's top edge, or from the menu bar icon. */
const PANEL_GAP = { screen: 12, menuBar: 4 };
/** The mark's size in the menu bar, whose own icons are drawn in about 16 points. */
const MENU_BAR_MARK_SIZE = 14;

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
    minHeight: PANEL_HEIGHT.min,
    resizable: false,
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
    /** Whether the panel may have an icon in the menu bar; a hidden run may not. */
    readonly menuBar: boolean;
}

/**
 * The floating panel on macOS that shows the person's Chief of Staff over
 * whatever app they are in: its system-wide hotkey, its menu bar icon, and its
 * one window, which is hidden rather than closed so it opens at once with its
 * draft. The conversation is the one the main window last named.
 */
export class ChatPanel {
    private config: DesktopConfig;
    private target?: ChatWindowSubject;
    private panel?: ChatPanelWindow;
    /** The height its page last asked for, in the page's own pixels. */
    private height = PANEL_SIZE.height;
    private shown = false;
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

    shownGet(): boolean {
        return this.shown;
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

    /** The conversation the panel opens from now on; one already open stays until then. */
    targetSet(target: ChatWindowSubject | undefined): void {
        this.target = target;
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
        if (this.shown) this.hide();
        else this.show(anchor);
    }

    hide(): void {
        const window = this.windowGet();
        window?.hide();
        this.shownChange(false);
    }

    /** The page of the panel wants this height. Its top edge stays where it is. */
    heightSet(wanted: number): void {
        const window = this.windowGet();
        if (!window || !Number.isFinite(wanted)) return;
        this.height = Math.min(Math.max(wanted, PANEL_HEIGHT.min), PANEL_HEIGHT.max);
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
        this.shownChange(false);
        window?.destroy();
    }

    private show(anchor?: Rectangle): void {
        const { target } = this;
        if (!target) {
            this.host.mainWindowOpen();
            return;
        }
        if (this.panel?.key !== target.key) this.windowClose();
        const display = anchor
            ? screen.getDisplayMatching(anchor)
            : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
        const bounds = chatPanelBounds(this.size(), display.workArea, anchor);
        this.shown = true;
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
            if (this.panel === panel && this.shown) this.present(window);
        });
        // macOS takes it off the screen and puts it back too, with the rest of Happy.
        window.on("hide", () => {
            if (this.panel === panel) this.shownChange(false);
        });
        window.on("show", () => {
            if (this.panel === panel) this.shownChange(true);
        });
        window.on("closed", () => {
            if (this.panel !== panel) return;
            this.panel = undefined;
            this.shownChange(false);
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
        this.shownChange(true);
    }

    private shownChange(shown: boolean): void {
        this.shown = shown;
        this.windowGet()?.webContents.send(desktopIpc.chatPanelShownChanged, shown);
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
            this.tray = new Tray(menuBarImage());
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

/** Happy's mark as a template image, which macOS colours for the menu bar. */
function menuBarImage(): Electron.NativeImage {
    const mark = nativeImage.createFromDataURL(menuBarMark);
    const image = nativeImage.createEmpty();
    for (const scaleFactor of [1, 2]) {
        const side = MENU_BAR_MARK_SIZE * scaleFactor;
        image.addRepresentation({
            scaleFactor,
            width: side,
            height: side,
            buffer: mark.resize({ width: side, height: side, quality: "best" }).toPNG(),
        });
    }
    image.setTemplateImage(true);
    return image;
}
