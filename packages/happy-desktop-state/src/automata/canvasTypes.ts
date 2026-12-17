import type { HappyAgentActivityId } from "../activities/activityTypes.js";
import type {
    ConversationGenUiDocument,
    ConversationGenUiImage,
} from "../conversation/conversationEntry.js";
import type {
    HappyAgentGenUiForm,
    HappyAgentGenUiFormAnswers,
    HappyAgentGenUiFormDraft,
} from "../happyAgent/happyAgentGenUiForm.js";
import type { HappyAgentGenUiFormLocal } from "../happyAgent/happyAgentGenUiFormsStore.js";
import type { UserError } from "../types.js";
import type { HappyAgentAutomatonId } from "./automatonTypes.js";

/*
 * An automaton's canvas: the widgets its agent places on the grid and the
 * arrows between them. Every position and size is in grid units, integers,
 * measured from the top-left of the automaton's own card, which stands fixed
 * at `HAPPY_AGENT_CANVAS_BASE`. Negative coordinates are allowed.
 */

declare const happyAgentCanvasWidgetIdBrand: unique symbol;
export type HappyAgentCanvasWidgetId = string & {
    readonly [happyAgentCanvasWidgetIdBrand]: true;
};

declare const happyAgentCanvasArrowIdBrand: unique symbol;
export type HappyAgentCanvasArrowId = string & { readonly [happyAgentCanvasArrowIdBrand]: true };

/** The id arrows name the automaton's own card by. */
export const HAPPY_AGENT_CANVAS_BASE_ID = "base" as HappyAgentCanvasWidgetId;

/** A box on the grid, in grid units. */
export interface HappyAgentCanvasRect {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}

/** Where the automaton's own card stands: the canvas's origin, 12 by 16 units. */
export const HAPPY_AGENT_CANVAS_BASE: HappyAgentCanvasRect = { x: 0, y: 0, w: 12, h: 16 };

/** What a widget shows. */
export type HappyAgentCanvasWidgetContent =
    /**
     * A Gen UI card, drawn as an activity's is, with the pictures its render
     * names as `media/<n>` at the widget's own media route.
     */
    | {
          readonly kind: "genui";
          readonly render: ConversationGenUiDocument;
          readonly images: readonly ConversationGenUiImage[];
          /**
           * Set when the card is a form: open until someone answers it, then
           * `submitted` with what they sent. A replaced widget's form opens again.
           */
          readonly form: HappyAgentGenUiForm | null;
      }
    /** One of the automaton's tree's activities, live. */
    | { readonly kind: "activity"; readonly activityId: HappyAgentActivityId }
    /**
     * A page, read from the widget's own route and run in a sandbox. `digest`
     * changes with its markup; `size` is its length in bytes.
     */
    | { readonly kind: "html"; readonly digest: string; readonly size: number }
    /** Markdown, drawn as the app draws a Markdown document. */
    | { readonly kind: "markdown"; readonly text: string }
    /**
     * A file, such as a PDF, read from the widget's own route and shown in
     * the app's file viewer. `digest` changes with its bytes.
     */
    | {
          readonly kind: "file";
          readonly digest: string;
          readonly name: string;
          readonly mediaType: string;
          readonly size: number;
      };

export interface HappyAgentCanvasWidget extends HappyAgentCanvasRect {
    readonly id: HappyAgentCanvasWidgetId;
    /** A small header inside the card; `null` for none. */
    readonly title: string | null;
    readonly content: HappyAgentCanvasWidgetContent;
    /** Whether the automaton waits on a person here, such as for its form's answers. */
    readonly needsInput: boolean;
    /** Placed by the server itself, such as an open activity's card, rather than by the agent. */
    readonly auto: boolean;
    /** New on every write; compared for equality only. */
    readonly version: string;
    readonly createdAt: number;
    readonly updatedAt: number;
}

export type HappyAgentCanvasSide = "top" | "right" | "bottom" | "left";

/**
 * A grid point on a widget's edge: `index` units from its top-left corner,
 * along the top and bottom edges rightward and the left and right edges down.
 */
export interface HappyAgentCanvasAnchor {
    readonly widget: HappyAgentCanvasWidgetId;
    readonly side: HappyAgentCanvasSide;
    readonly index: number;
}

export type HappyAgentCanvasArrowShape = "straight" | "elbow" | "curved";
export type HappyAgentCanvasArrowLine = "solid" | "dashed" | "dotted";
export type HappyAgentCanvasArrowWidth = 1 | 2 | 3;
export type HappyAgentCanvasArrowColor =
    | "text"
    | "muted"
    | "accent"
    | "chart-1"
    | "chart-2"
    | "chart-3"
    | "chart-4"
    | "chart-5"
    | "chart-6";
export type HappyAgentCanvasArrowHeads = "end" | "start" | "both" | "none";

export interface HappyAgentCanvasArrow {
    readonly id: HappyAgentCanvasArrowId;
    readonly from: HappyAgentCanvasAnchor;
    readonly to: HappyAgentCanvasAnchor;
    readonly shape: HappyAgentCanvasArrowShape;
    readonly line: HappyAgentCanvasArrowLine;
    readonly width: HappyAgentCanvasArrowWidth;
    readonly color: HappyAgentCanvasArrowColor;
    readonly heads: HappyAgentCanvasArrowHeads;
    /** Words at the arrow's midpoint; `null` for none. */
    readonly label: string | null;
}

/** A page widget's markup as read from its route, for the digest it was read at. */
export type HappyAgentCanvasWidgetHtml =
    | { readonly type: "loading"; readonly digest: string }
    | { readonly type: "ready"; readonly digest: string; readonly html: string }
    | { readonly type: "error"; readonly digest: string; readonly error: UserError };

/**
 * A file widget's bytes as read from its route, for the digest it was read
 * at: an object URL this store revokes when the digest changes or the widget
 * leaves.
 */
export type HappyAgentCanvasWidgetFile =
    | { readonly type: "loading"; readonly digest: string }
    | { readonly type: "ready"; readonly digest: string; readonly url: string }
    | { readonly type: "error"; readonly digest: string; readonly error: UserError };

export interface HappyAgentCanvasSnapshot {
    /** `unsupported` on a server without canvases. */
    readonly availability: "unknown" | "available" | "unsupported";
    /** In the server's order; each keeps its object while its version is unchanged. */
    readonly widgets: readonly HappyAgentCanvasWidget[];
    readonly arrows: readonly HappyAgentCanvasArrow[];
    /** The canvas's version as last read; `null` before the first read, or before its first change. */
    readonly version: string | null;
    readonly loading: boolean;
    readonly error: UserError | null;
    /** Each page widget's markup, by widget. */
    readonly html: ReadonlyMap<HappyAgentCanvasWidgetId, HappyAgentCanvasWidgetHtml>;
    /** Each file widget's bytes, by widget. */
    readonly files: ReadonlyMap<HappyAgentCanvasWidgetId, HappyAgentCanvasWidgetFile>;
    /** Why the last move or dismissal of a widget did not stand, in the server's words, until the next. */
    readonly widgetError: UserError | null;
    /** The widgets being dismissed, fading out until the server answers. */
    readonly dismissing: ReadonlySet<HappyAgentCanvasWidgetId>;
    /** Each form widget's local answers and submission, by widget; absent until touched. */
    readonly forms: ReadonlyMap<HappyAgentCanvasWidgetId, HappyAgentGenUiFormLocal>;
}

/**
 * One automaton's canvas, followed live while anything subscribes: read
 * once, then kept current from `automaton.canvas`. People do not edit it;
 * they answer its widgets' forms, which stay on this client until sent.
 */
export interface HappyAgentCanvasStore {
    readonly automatonId: HappyAgentAutomatonId;
    get(): HappyAgentCanvasSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Moves a widget to `x`, `y` in grid units, shown there at once. A move
     * the server refuses puts it back where the server has it, which the
     * canvas glides to, and says why in `widgetError`.
     */
    widgetMove(widgetId: HappyAgentCanvasWidgetId, x: number, y: number): void;
    /**
     * Dismisses an answered form's widget: it fades out at once and leaves
     * when the server removes it; a refusal brings it back and says why in
     * `widgetError`.
     */
    widgetDismiss(widgetId: HappyAgentCanvasWidgetId): void;
    /** Sets one input's local value on a widget's form, and clears that input's mark. */
    formDraftUpdate(
        widgetId: HappyAgentCanvasWidgetId,
        name: string,
        draft: HappyAgentGenUiFormDraft,
    ): void;
    /** Marks the inputs the client's own checks refused; an empty map clears every mark. */
    formErrorsUpdate(widgetId: HappyAgentCanvasWidgetId, errors: ReadonlyMap<string, string>): void;
    /**
     * Sends a widget's answers once, for the version shown. Resolves when the
     * server recorded them, or had an answer already, or replaced the widget,
     * each of which the canvas then shows; rejects with a `UserError` when it
     * refused the fields (now marked) or could not be reached.
     */
    formSubmit(
        widgetId: HappyAgentCanvasWidgetId,
        element: string,
        answers: HappyAgentGenUiFormAnswers,
    ): Promise<void>;
}
