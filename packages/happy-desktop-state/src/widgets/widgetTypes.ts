import type { ConversationGenUiDocument } from "../conversation/conversationEntry.js";
import type { AppApiRequest } from "../spaces/appApi.js";
import type { UserError } from "../types.js";

declare const happyAgentWidgetIdBrand: unique symbol;

/** A widget's id, as the server minted it. */
export type HappyAgentWidgetId = string & { readonly [happyAgentWidgetIdBrand]: true };

/**
 * A widget: a named live Gen UI card, shared by the whole server. Its owner
 * agent writes it; every member sees it, pins it in their sidebar, and finds
 * it on the Widgets page.
 */
export interface HappyAgentWidget {
    readonly id: HappyAgentWidgetId;
    /** 1–64 characters. */
    readonly name: string;
    /** 0–500 characters; empty when the agent wrote none. */
    readonly description: string;
    /**
     * The compiled Gen UI render document, the same shape an activity's card
     * carries. Absent only for a widget that is code alone: its `script` makes
     * the whole card.
     */
    readonly render?: ConversationGenUiDocument;
    /**
     * The card where a place draws it differently, by place: `sidebar` with the
     * nodes its author hides there left out. A place absent here draws `render`.
     */
    readonly renders?: { readonly sidebar?: ConversationGenUiDocument };
    /** Code that keeps the card on this device; absent for a widget that is its snapshot alone. */
    readonly script?: HappyAgentWidgetScriptSource;
    /**
     * The SHA-256, in lowercase hex, of the preamble its script runs after.
     * It is the server build's, so it changes with no new `version` and no
     * event. Absent from a server that names none, where scripts cannot start.
     */
    readonly preamble?: string;
    /** The pictures it holds, shown or not; documents name them by `file`. */
    readonly images: readonly HappyAgentWidgetImage[];
    /** The web pages it holds, which `html` elements name by `file`. */
    readonly pages: readonly HappyAgentWidgetPageFile[];
    /**
     * The SHA-256, in lowercase hex, of the base styles its pages are drawn
     * with. As `preamble`, it changes with no new `version` and no event.
     */
    readonly pageStyle?: string;
    /**
     * New on every write (a UUIDv7 on the wire): a copy with another version
     * is out of date. Compared for equality only, never parsed or ordered.
     */
    readonly version: string;
    /** The one agent that writes it. */
    readonly ownerAgentId: string;
    /** The member whose agent made it; `null` when no member did. */
    readonly createdByUserId: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
}

/** A file of a widget. Its bytes are read through `HappyAgentWidgetMedia`. */
interface HappyAgentWidgetFile {
    /** How documents name it: `media/<n>`. The number may move from version to version. */
    readonly file: string;
    /** The SHA-256 of its bytes, which names them on this device for good. */
    readonly digest: string;
}

export interface HappyAgentWidgetImage extends HappyAgentWidgetFile {
    readonly width: number;
    readonly height: number;
    readonly thumbhash: string;
}

export type HappyAgentWidgetPageFile = HappyAgentWidgetFile;

/** A picture's bytes once they are on this device, and an address that draws them here. */
export interface HappyAgentWidgetPictureBytes {
    readonly bytes: Blob;
    readonly url: string;
}

/**
 * One picture of a widget: read from this device, or from the server when it
 * was never here, while anything subscribes. It keeps its identity across
 * versions that keep the picture.
 */
export interface HappyAgentWidgetPicture {
    readonly digest: string;
    get(): HappyAgentWidgetPictureBytes | undefined;
    subscribe(listener: () => void): () => void;
}

/**
 * One web page of a widget, as `HappyAgentWidgetPicture`. What it answers is
 * the whole document, with the base styles the widget named when it was first
 * asked for; it stays the same while anything subscribes.
 */
export interface HappyAgentWidgetPage {
    readonly digest: string;
    /** Aborted once the widget no longer has this page, or its server is gone: nothing keeps it after. */
    readonly ended: AbortSignal;
    get(): string | undefined;
    subscribe(listener: () => void): () => void;
    /** What the page asked under `/api/v1/`, sent as the reader. The page gets no credential. */
    request(input: AppApiRequest): Promise<Response>;
}

/** A widget's files at one version, by the `file` its documents name them with. */
export interface HappyAgentWidgetMedia {
    readonly widgetId: HappyAgentWidgetId;
    picture(file: string): HappyAgentWidgetPicture | undefined;
    page(file: string): HappyAgentWidgetPage | undefined;
}

/**
 * Where widgets' files are kept on this device, by the SHA-256 of their bytes.
 * What it answers is checked, so it may lose or damage one. It drops the least
 * recently read when they take too much room.
 */
export interface HappyAgentWidgetFilePersistence {
    read(digest: string): Promise<Blob | undefined>;
    write(digest: string, bytes: Blob): Promise<void>;
}

/** Where pages' base styles are kept on this device, by hash. */
export interface HappyAgentWidgetPageStylePersistence {
    read(hash: string): string | undefined;
    write(hash: string, text: string): void;
    /** The last one stored or read, whatever its hash. */
    newest(): { readonly hash: string; readonly text: string } | undefined;
}

/**
 * A widget's code, which runs on this device while the widget is on screen.
 * It changes a typed component tree, and the widget core compiles that tree to
 * the documents `render` holds.
 */
export interface HappyAgentWidgetScriptSource {
    readonly code: string;
    /**
     * The authoring tree the code starts with, as JSON text: only the widget
     * core reads it. Without it the code makes the tree itself.
     */
    readonly ui?: string;
    /**
     * The files the code may show, by the `src` it names them with, as the
     * server's own JSON text: only the widget core reads it.
     */
    readonly files?: string;
}

/**
 * The widget core as this app carries it: the interpreter, compiled once and
 * shared by every script's Worker, and the address of its JavaScript.
 */
export interface HappyAgentWidgetCore {
    readonly module: WebAssembly.Module;
    /** Absolute, for a Worker to import. */
    readonly glueUrl: string;
}

/**
 * Where preambles, the helper code every script runs after, are kept on this
 * device by the SHA-256 of their bytes. What it answers is checked against
 * the hash, so it may lose or damage one. It keeps the last few used.
 */
export interface HappyAgentWidgetPreamblePersistence {
    read(hash: string): string | undefined;
    write(hash: string, text: string): void;
}

export interface HappyAgentWidgetScriptSnapshot {
    /**
     * What the script last drew, in place of the widget's own `render`. `null`
     * until it draws, and for one that ended without ever drawing.
     */
    readonly render: ConversationGenUiDocument | null;
    /**
     * What the sidebar draws in place of `render`, with the nodes the card
     * hides there left out. `null` when the sidebar draws `render` too.
     */
    readonly sidebar: ConversationGenUiDocument | null;
    /** Whether `render` is this script's and its buttons answer. */
    readonly running: boolean;
    /** Why the last start, tap or timer failed, until one succeeds; for diagnosis, not for display. */
    readonly error: string | null;
}

/** One place that draws a widget, such as its card in the sidebar. */
export interface HappyAgentWidgetScriptPlace {
    /** Whether the card is on screen there. */
    shownUpdate(shown: boolean): void;
    /** The card is no longer drawn there. */
    remove(): void;
}

/**
 * One widget's script at one version: a surface store of its own, because a
 * ticking widget changes far more often than the list it is in, and only its
 * own cards draw that. Every place that draws the widget shares it. It runs on
 * a Worker of its own, started when a place is first on screen, paused while
 * none is or the page is hidden, and ended a minute after the last place goes.
 */
export interface HappyAgentWidgetScript {
    get(): HappyAgentWidgetScriptSnapshot;
    subscribe(listener: () => void): () => void;
    /** Taps the button whose `widget.tap` action names this handler; nothing while it is not running. */
    tap(handler: number): void;
    placeAdd(): HappyAgentWidgetScriptPlace;
}

/**
 * Whether this server keeps widgets: not known until it has said what it can
 * do, and `unsupported` for one whose health does not say `capabilities.widgets`.
 */
export type HappyAgentWidgetsAvailability = "unknown" | "available" | "unsupported";

/** Every live widget on the server, followed while anything subscribes. */
export interface HappyAgentWidgetsSnapshot {
    readonly availability: HappyAgentWidgetsAvailability;
    /**
     * Every live widget, newest `updatedAt` first as last listed: one that
     * changes keeps its place, one made since leads. An entry keeps its
     * object while its version, preamble and page styles are unchanged.
     */
    readonly items: ReadonlyMap<HappyAgentWidgetId, HappyAgentWidget>;
    /**
     * Widgets asked for by id (`widgetsRequest`) that the server says are
     * deleted or unknown, such as one a conversation presented before it was
     * deleted.
     */
    readonly removed: ReadonlySet<HappyAgentWidgetId>;
    /**
     * Widgets whose deletion the reader asked for and the server has not
     * answered yet. They are already out of `items`; one the server refuses
     * comes back where it stood.
     */
    readonly deleting: ReadonlySet<HappyAgentWidgetId>;
    /** The widget whose deletion the reader is being asked to confirm, from the sidebar. */
    readonly deleteConfirm: HappyAgentWidgetId | null;
    /** The first list has not answered yet. */
    readonly loading: boolean;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
    /** The last deletion the server refused or could not be reached for, until dismissed. */
    readonly failure: UserError | null;
}

/**
 * The server's widgets. The constructor opens nothing; the first subscriber
 * lists them and follows `widget.updated`, reading a hinted widget again by id.
 */
export interface HappyAgentWidgetsStore {
    get(): HappyAgentWidgetsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Reads every widget named here that is neither held nor known to be
     * removed, such as one a conversation presented; it never publishes in
     * this call.
     */
    widgetsRequest(ids: readonly HappyAgentWidgetId[]): void;
    /**
     * The widget's running script, one for every place that draws it; undefined
     * for a widget without one. It never publishes in this call.
     */
    widgetScript(widget: HappyAgentWidget): HappyAgentWidgetScript | undefined;
    /** The widget's files, for as long as it is this version. It never publishes in this call. */
    widgetMedia(widget: HappyAgentWidget): HappyAgentWidgetMedia;
    /**
     * Deletes a widget, under one mutation ID for all its attempts. It leaves
     * `items` at once and stays in `deleting` until the server answers; a
     * refusal puts it back where it stood and lands in `failure`.
     */
    widgetDelete(id: HappyAgentWidgetId): void;
    /** Asks the reader to confirm deleting a widget. */
    widgetDeleteConfirmOpen(id: HappyAgentWidgetId): void;
    /** Puts the confirmation away without deleting anything. */
    widgetDeleteConfirmClose(): void;
    failureDismiss(): void;
}

/** One server's widgets. The store is materialized on first access. */
export interface HappyAgentWidgets {
    /** Whether the server keeps widgets, as its health last said; read without following anything. */
    availability(): HappyAgentWidgetsAvailability;
    list(): HappyAgentWidgetsStore;
    [Symbol.dispose](): void;
}
