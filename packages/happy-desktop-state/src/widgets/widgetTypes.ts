import type {
    ConversationGenUiDocument,
    ConversationGenUiImage,
} from "../conversation/conversationEntry.js";
import type { UserError } from "../types.js";
import type { Locale } from "happy-desktop-i18n";

declare const happyAgentWidgetIdBrand: unique symbol;

/** A widget's id, as the server minted it. */
export type HappyAgentWidgetId = string & { readonly [happyAgentWidgetIdBrand]: true };

/**
 * How a widget read in a language stands in it: written in it (`original`),
 * fully translated (`ready`), still being translated (`pending`), or not
 * translatable (`unavailable`). In the last two some words may be as written.
 * It is what the server says, never something a card shows.
 */
export interface HappyAgentWidgetTranslation {
    readonly language: Locale;
    readonly status: "original" | "ready" | "pending" | "unavailable";
}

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
    /** The compiled Gen UI render document, the same shape an activity's card carries. */
    readonly render: ConversationGenUiDocument;
    /**
     * The card where a place draws it differently, by place: `sidebar` with the
     * nodes its author hides there left out. A place absent here draws `render`.
     */
    readonly renders?: { readonly sidebar?: ConversationGenUiDocument };
    /** The pictures `render` and `renders` name by `media/<n>`, at their bytes' addresses. */
    readonly images: readonly ConversationGenUiImage[];
    /**
     * New on every write (a UUIDv7 on the wire): a copy with another version
     * is out of date. Compared for equality only, never parsed or ordered.
     * A translation does not change it: two copies with one version may differ
     * in their words, as `translation` says.
     */
    readonly version: string;
    /** The language the words are in; absent where the server does not translate widgets. */
    readonly translation?: HappyAgentWidgetTranslation;
    /** The one agent that writes it. */
    readonly ownerAgentId: string;
    /** The member whose agent made it; `null` when no member did. */
    readonly createdByUserId: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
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
     * object while its version and its words are unchanged. They are in the
     * window's language where the server translates widgets; after a change of
     * language the held ones stay until the list answers in the new one.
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
 * lists them and follows `widget.updated` and `widget.translated`, reading a
 * hinted widget again by id, and lists them again when the window's language changes.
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
