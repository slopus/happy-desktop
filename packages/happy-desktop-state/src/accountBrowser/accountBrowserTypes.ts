/*
 * The account browser: the person's own Chrome, run by their Happy Agent on
 * this computer with a profile of its own, that they sign in to their
 * accounts with. Desktop and phone are two viewers of the one session; the
 * daemon streams the active tab's page as JPEG frames and takes input back.
 *
 * These are the client's typed terms for that session. A transport turns the
 * daemon's wire messages into them and back; nothing above the transport sees
 * a URL, a token or a wire shape.
 */

declare const accountBrowserTabIdBrand: unique symbol;
declare const accountBrowserPromptIdBrand: unique symbol;
declare const accountBrowserDownloadIdBrand: unique symbol;

/** One tab of the account browser, named by the daemon. */
export type AccountBrowserTabId = string & { readonly [accountBrowserTabIdBrand]: true };
/** One question the page asked that has to be answered outside it. */
export type AccountBrowserPromptId = string & { readonly [accountBrowserPromptIdBrand]: true };
export type AccountBrowserDownloadId = string & {
    readonly [accountBrowserDownloadIdBrand]: true;
};

export interface AccountBrowserTab {
    readonly id: AccountBrowserTabId;
    /** The committed main-frame address; empty for a new tab. */
    readonly url: string;
    readonly title: string;
    /** An image address for the page's icon, once the page named one. */
    readonly favicon: string | null;
    readonly loading: boolean;
    readonly canGoBack: boolean;
    readonly canGoForward: boolean;
}

/** One viewer of the session: this window, a phone, another window. */
export interface AccountBrowserViewer {
    readonly id: string;
    /** What the viewer called itself: "Mac", "iPhone". */
    readonly name: string | null;
    readonly controlling: boolean;
    /** Whether this is the viewer reading the snapshot. */
    readonly self: boolean;
}

/** The browser application the daemon runs. */
export interface AccountBrowserApplication {
    /** "Google Chrome". */
    readonly name: string;
    readonly version: string;
}

/** Why Chrome last exited without being asked to. */
export interface AccountBrowserCrash {
    readonly message: string;
    /** When it exited, in epoch milliseconds. */
    readonly at: number;
    /** Whether the daemon is starting it again by itself. */
    readonly restarting: boolean;
}

/** What the daemon's Chrome is doing. */
export type AccountBrowserRuntime =
    /** Not running. A viewer opening the stream starts it. */
    | { readonly state: "stopped" }
    | { readonly state: "starting" }
    | { readonly state: "running" }
    /**
     * The same profile is open as an ordinary Chrome window on this computer,
     * without automation, for what the headless browser cannot do. No frames
     * come until that window is closed.
     */
    | { readonly state: "window" }
    | { readonly state: "stopping" }
    /** No supported browser is installed on this computer; the daemon's words why. */
    | { readonly state: "unavailable"; readonly message: string };

/** CSS size of the region a viewer shows the page in, and its pixel density. */
export interface AccountBrowserViewport {
    readonly width: number;
    readonly height: number;
    readonly deviceScaleFactor: number;
}

/** The page's layout size, in CSS pixels: the controller's viewport. */
export interface AccountBrowserPageSize {
    readonly width: number;
    readonly height: number;
}

/** One frame of the active tab's page. */
export interface AccountBrowserFrame {
    /** Names the frame for its acknowledgement. */
    readonly seq: number;
    readonly tabId: AccountBrowserTabId;
    /** The encoded picture. Its pixel size is in the image itself. */
    readonly image: Blob;
    /** The page's layout size the picture shows, in CSS pixels. */
    readonly page: AccountBrowserPageSize;
}

/** A point on the last frame, as fractions of its width and height from its top left. */
export interface AccountBrowserFramePoint {
    readonly x: number;
    readonly y: number;
}

/** Held modifier keys. */
export interface AccountBrowserModifiers {
    readonly alt: boolean;
    readonly ctrl: boolean;
    readonly meta: boolean;
    readonly shift: boolean;
}

export type AccountBrowserMouseButton = "none" | "left" | "middle" | "right";

export interface AccountBrowserPointerInput {
    readonly type: "down" | "up" | "move";
    readonly point: AccountBrowserFramePoint;
    readonly button: AccountBrowserMouseButton;
    /** 1 for a click, 2 for a double click, 3 for a triple click. */
    readonly clickCount: number;
    readonly modifiers: AccountBrowserModifiers;
}

export interface AccountBrowserWheelInput {
    readonly point: AccountBrowserFramePoint;
    /** Scroll distance in CSS pixels. */
    readonly deltaX: number;
    readonly deltaY: number;
    readonly modifiers: AccountBrowserModifiers;
}

/**
 * A key the page should see as a key: an editing or navigation key, or a
 * shortcut. Text is never sent this way; it goes as inserted text so any
 * keyboard layout, input method and emoji arrive as typed.
 */
export interface AccountBrowserKeyInput {
    readonly type: "down" | "up";
    /** `KeyboardEvent.key`. */
    readonly key: string;
    /** `KeyboardEvent.code`. */
    readonly code: string;
    /** The Windows virtual key code Chrome's editing reads keys by. */
    readonly keyCode: number;
    /** What the key types as a key, for the few that type one (Enter's `\r`). */
    readonly text?: string;
    readonly modifiers: AccountBrowserModifiers;
}

export type AccountBrowserDialogKind = "alert" | "confirm" | "prompt" | "beforeunload";

export interface AccountBrowserSelectOption {
    readonly index: number;
    readonly label: string;
    readonly disabled: boolean;
    /** The `<optgroup>` label it sits under, if any. */
    readonly group: string | null;
}

/** A question the page asked in a way only browser chrome can answer. */
export type AccountBrowserPrompt =
    | {
          readonly id: AccountBrowserPromptId;
          readonly tabId: AccountBrowserTabId;
          readonly kind: "dialog";
          readonly dialog: AccountBrowserDialogKind;
          readonly message: string;
          /** A prompt's suggested answer. */
          readonly defaultValue: string | null;
          /** The page that asked. */
          readonly url: string;
      }
    | {
          readonly id: AccountBrowserPromptId;
          readonly tabId: AccountBrowserTabId;
          readonly kind: "select";
          readonly options: readonly AccountBrowserSelectOption[];
          readonly selectedIndex: number | null;
      }
    | {
          readonly id: AccountBrowserPromptId;
          readonly tabId: AccountBrowserTabId;
          readonly kind: "fileChooser";
          readonly multiple: boolean;
          /** The input's `accept` list, as the page wrote it. */
          readonly accept: string | null;
      };

/** One local file handed to a file chooser. */
export interface AccountBrowserFile {
    readonly name: string;
    readonly bytes: Blob;
}

/** How one prompt was answered. */
export type AccountBrowserPromptAnswer =
    | { readonly kind: "dialog"; readonly accept: boolean; readonly text?: string }
    /** `null` leaves the choice as it was. */
    | { readonly kind: "select"; readonly index: number | null }
    /** `null` chooses nothing. */
    | { readonly kind: "fileChooser"; readonly files: readonly AccountBrowserFile[] | null };

export interface AccountBrowserDownload {
    readonly id: AccountBrowserDownloadId;
    readonly fileName: string;
    readonly state: "inProgress" | "completed" | "canceled";
    readonly receivedBytes: number;
    /** Null when the server did not say. */
    readonly totalBytes: number | null;
}

/** The session as the daemon last described it. */
export interface AccountBrowserState {
    readonly runtime: AccountBrowserRuntime;
    readonly application: AccountBrowserApplication | null;
    /** Set while the last exit was a crash, until a start succeeds or the browser is stopped. */
    readonly crash: AccountBrowserCrash | null;
    readonly tabs: readonly AccountBrowserTab[];
    readonly activeTabId: AccountBrowserTabId | null;
    readonly viewers: readonly AccountBrowserViewer[];
    /** Questions the pages asked, oldest first. */
    readonly prompts: readonly AccountBrowserPrompt[];
    readonly downloads: readonly AccountBrowserDownload[];
}

/** What the daemon tells a viewer, besides frames. */
export type AccountBrowserEvent =
    | { readonly type: "state"; readonly state: AccountBrowserState }
    /** The page's selection, copied or cut at this viewer's request. */
    | { readonly type: "clipboard"; readonly text: string }
    /** Something this viewer asked for could not be done; the daemon's words. */
    | { readonly type: "failed"; readonly message: string };

/** What a viewer tells the daemon. */
export type AccountBrowserCommand =
    | { readonly type: "viewport"; readonly viewport: AccountBrowserViewport }
    | { readonly type: "frameAck"; readonly seq: number }
    | { readonly type: "pointer"; readonly input: AccountBrowserPointerInput }
    | { readonly type: "wheel"; readonly input: AccountBrowserWheelInput }
    | { readonly type: "key"; readonly input: AccountBrowserKeyInput }
    /** Committed text, typed into the focused field as one insertion. */
    | { readonly type: "textInsert"; readonly text: string }
    | { readonly type: "copy"; readonly cut: boolean }
    | { readonly type: "paste"; readonly text: string }
    /** Makes this viewer the controller without sending the page anything. */
    | { readonly type: "controlTake" }
    | { readonly type: "tabNavigate"; readonly tabId: AccountBrowserTabId; readonly url: string }
    | { readonly type: "tabBack"; readonly tabId: AccountBrowserTabId }
    | { readonly type: "tabForward"; readonly tabId: AccountBrowserTabId }
    | { readonly type: "tabReload"; readonly tabId: AccountBrowserTabId }
    | { readonly type: "tabStop"; readonly tabId: AccountBrowserTabId }
    | { readonly type: "tabCreate"; readonly url?: string }
    | { readonly type: "tabClose"; readonly tabId: AccountBrowserTabId }
    | { readonly type: "tabActivate"; readonly tabId: AccountBrowserTabId }
    | {
          readonly type: "promptAnswer";
          readonly promptId: AccountBrowserPromptId;
          readonly answer: AccountBrowserPromptAnswer;
      }
    /** Reopens the profile as an ordinary Chrome window on this computer. */
    | { readonly type: "windowOpen" }
    /** Starts Chrome when it is not running. */
    | { readonly type: "start" }
    /** Stops Chrome; closes the ordinary window too when that is what runs. */
    | { readonly type: "stop" };

/** Why a stream ended. */
export type AccountBrowserStreamEnd =
    /** The Happy Agent answered, and it has no account browser. */
    | "unsupported"
    /** The Happy Agent could not be reached, or the stream broke. */
    | "disconnected";

/** Receives one stream's traffic, in order. */
export interface AccountBrowserStreamListener {
    /** The daemon accepted the viewer; its first state is the next event. */
    opened(): void;
    event(event: AccountBrowserEvent): void;
    frame(frame: AccountBrowserFrame): void;
    /** The stream is over; nothing else arrives on it. */
    ended(reason: AccountBrowserStreamEnd): void;
}

export interface AccountBrowserStream {
    /** Sends one command, in order with the others. */
    send(command: AccountBrowserCommand): void;
    /** Ends the stream from this side; `ended` is not reported for it. */
    close(): void;
}

/**
 * How a viewer reaches the daemon's browser. The concrete transport owns the
 * route, the credentials and the wire encoding.
 */
export interface AccountBrowserTransport {
    /** `name` is what other viewers call this one. */
    open(name: string, listener: AccountBrowserStreamListener): AccountBrowserStream;
    /** The bytes of one finished download. */
    downloadRead(downloadId: AccountBrowserDownloadId): Promise<Blob>;
}
