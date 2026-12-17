import {
    happyAgentActivityIdRead,
    happyAgentGenUiImagesRead,
    happyAgentGenUiRenderRead,
} from "../activities/activityRead.js";
import {
    happyAgentGenUiFormAnswerJson,
    happyAgentGenUiFormRead,
    type HappyAgentGenUiForm,
    type HappyAgentGenUiFormAnswers,
} from "../happyAgent/happyAgentGenUiForm.js";
import { happyAgentGenUiFormFieldErrorsRead } from "../happyAgent/happyAgentGenUiFormsStore.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentAutomatonId } from "./automatonTypes.js";
import type {
    HappyAgentCanvasAnchor,
    HappyAgentCanvasArrow,
    HappyAgentCanvasArrowColor,
    HappyAgentCanvasArrowHeads,
    HappyAgentCanvasArrowId,
    HappyAgentCanvasArrowLine,
    HappyAgentCanvasArrowShape,
    HappyAgentCanvasArrowWidth,
    HappyAgentCanvasSide,
    HappyAgentCanvasWidget,
    HappyAgentCanvasWidgetContent,
    HappyAgentCanvasWidgetId,
} from "./canvasTypes.js";

/*
 * The canvas routes and the `automaton.canvas` event (happy-cluster, API.md
 * "Automaton canvas"). The published client names neither yet, so their wire
 * shape is read here alone; everything past it is typed.
 */

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isInteger = (value: unknown): value is number => Number.isInteger(value);
const isNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);

/** One of `values`, or undefined. */
function oneOf<Value extends string | number>(
    values: readonly Value[],
    value: unknown,
): Value | undefined {
    return (values as readonly unknown[]).includes(value) ? (value as Value) : undefined;
}

const SIDES: readonly HappyAgentCanvasSide[] = ["top", "right", "bottom", "left"];
const SHAPES: readonly HappyAgentCanvasArrowShape[] = ["straight", "elbow", "curved"];
const LINES: readonly HappyAgentCanvasArrowLine[] = ["solid", "dashed", "dotted"];
const WIDTHS: readonly HappyAgentCanvasArrowWidth[] = [1, 2, 3];
const COLORS: readonly HappyAgentCanvasArrowColor[] = [
    "text",
    "muted",
    "accent",
    "chart-1",
    "chart-2",
    "chart-3",
    "chart-4",
    "chart-5",
    "chart-6",
];
const HEADS: readonly HappyAgentCanvasArrowHeads[] = ["end", "start", "both", "none"];

/** Where the `n`th picture of a Gen UI widget's render is served from. */
export type HappyAgentCanvasMediaUrl = (
    widgetId: HappyAgentCanvasWidgetId,
    index: number,
) => string;

function contentRead(
    value: unknown,
    widgetId: HappyAgentCanvasWidgetId,
    mediaUrl: HappyAgentCanvasMediaUrl,
): HappyAgentCanvasWidgetContent | undefined {
    const content = recordOf(value);
    switch (content?.kind) {
        case "genui": {
            const render = happyAgentGenUiRenderRead(content.render);
            if (!render) return undefined;
            const images = happyAgentGenUiImagesRead(content.images, (index) =>
                mediaUrl(widgetId, index),
            );
            return {
                kind: "genui",
                render,
                images,
                form: happyAgentGenUiFormRead(content.form) ?? null,
            };
        }
        case "activity": {
            const activityId = happyAgentActivityIdRead(content.activityId);
            return activityId ? { kind: "activity", activityId } : undefined;
        }
        case "html":
            return isString(content.digest) && isNumber(content.size)
                ? { kind: "html", digest: content.digest, size: content.size }
                : undefined;
        case "markdown":
            return isString(content.text) ? { kind: "markdown", text: content.text } : undefined;
        case "file":
            return isString(content.digest) &&
                isString(content.name) &&
                isString(content.mediaType) &&
                isNumber(content.size)
                ? {
                      kind: "file",
                      digest: content.digest,
                      name: content.name,
                      mediaType: content.mediaType,
                      size: content.size,
                  }
                : undefined;
        default:
            return undefined;
    }
}

/** A widget's place and version, without what it shows. */
export interface HappyAgentCanvasWidgetHead extends Omit<HappyAgentCanvasWidget, "content"> {
    readonly kind: HappyAgentCanvasWidgetContent["kind"];
}

const KINDS: readonly HappyAgentCanvasWidgetContent["kind"][] = [
    "genui",
    "activity",
    "html",
    "markdown",
    "file",
];

/** A widget's head, or undefined when the value has none. */
function widgetHeadRead(value: unknown): HappyAgentCanvasWidgetHead | undefined {
    const widget = recordOf(value);
    const kind = oneOf(KINDS, recordOf(widget?.content)?.kind);
    if (
        !widget ||
        !kind ||
        !isString(widget.id) ||
        !isInteger(widget.x) ||
        !isInteger(widget.y) ||
        !isInteger(widget.w) ||
        !isInteger(widget.h) ||
        widget.w < 1 ||
        widget.h < 1 ||
        !isString(widget.version) ||
        !isNumber(widget.createdAt) ||
        !isNumber(widget.updatedAt)
    )
        return undefined;
    return {
        id: widget.id as HappyAgentCanvasWidgetId,
        x: widget.x,
        y: widget.y,
        w: widget.w,
        h: widget.h,
        title: isString(widget.title) && widget.title !== "" ? widget.title : null,
        kind,
        needsInput: widget.needsInput === true,
        auto: widget.auto === true,
        version: widget.version,
        createdAt: widget.createdAt,
        updatedAt: widget.updatedAt,
    };
}

/** A widget, or undefined when the value is not a whole one. */
export function happyAgentCanvasWidgetRead(
    value: unknown,
    mediaUrl: HappyAgentCanvasMediaUrl,
): HappyAgentCanvasWidget | undefined {
    const head = widgetHeadRead(value);
    if (!head) return undefined;
    const content = contentRead(recordOf(value)?.content, head.id, mediaUrl);
    if (!content) return undefined;
    const { kind: _kind, ...rest } = head;
    return { ...rest, content };
}

function anchorRead(value: unknown): HappyAgentCanvasAnchor | undefined {
    const anchor = recordOf(value);
    const side = oneOf(SIDES, anchor?.side);
    if (!anchor || !side || !isString(anchor.widget) || !isInteger(anchor.index)) return undefined;
    return { widget: anchor.widget as HappyAgentCanvasWidgetId, side, index: anchor.index };
}

/** An arrow, or undefined when the value is not a whole one. */
export function happyAgentCanvasArrowRead(value: unknown): HappyAgentCanvasArrow | undefined {
    const arrow = recordOf(value);
    const from = anchorRead(arrow?.from);
    const to = anchorRead(arrow?.to);
    if (!arrow || !from || !to || !isString(arrow.id)) return undefined;
    return {
        id: arrow.id as HappyAgentCanvasArrowId,
        from,
        to,
        // A field this window does not know reads as the plainest arrow.
        shape: oneOf(SHAPES, arrow.shape) ?? "straight",
        line: oneOf(LINES, arrow.line) ?? "solid",
        width: oneOf(WIDTHS, arrow.width) ?? 1,
        color: oneOf(COLORS, arrow.color) ?? "muted",
        heads: oneOf(HEADS, arrow.heads) ?? "end",
        label: isString(arrow.label) && arrow.label !== "" ? arrow.label : null,
    };
}

/** A whole canvas, as `GET /v0/automata/:id/canvas` answers it. */
export interface HappyAgentCanvasRead {
    readonly widgets: readonly HappyAgentCanvasWidget[];
    readonly arrows: readonly HappyAgentCanvasArrow[];
    /** `null` until the canvas first changes. */
    readonly version: string | null;
}

/**
 * What one `automaton.canvas` names. Arrows and most widgets come whole; a
 * Gen UI or Markdown widget comes as its head alone, in `partial`, and is
 * read from its own route. `upserted` is `null` when an entry could not be
 * read at all, and the canvas must be read again.
 */
export interface HappyAgentCanvasEvent {
    readonly automatonId: string;
    readonly version: string;
    /** The change's own id, when the client that made it sent one. */
    readonly mutationId: string | null;
    readonly upserted: {
        readonly widgets: readonly HappyAgentCanvasWidget[];
        readonly partial: readonly HappyAgentCanvasWidgetHead[];
        readonly arrows: readonly HappyAgentCanvasArrow[];
    } | null;
    readonly removed: {
        readonly widgets: readonly HappyAgentCanvasWidgetId[];
        readonly arrows: readonly HappyAgentCanvasArrowId[];
    };
}

/** Every entry read whole, or undefined when any was only an id or unreadable. */
function wholeAll<Value>(
    values: unknown,
    read: (value: unknown) => Value | undefined,
): Value[] | undefined {
    if (!Array.isArray(values)) return [];
    const out: Value[] = [];
    for (const value of values) {
        const entry = read(value);
        if (entry === undefined) return undefined;
        out.push(entry);
    }
    return out;
}

/** The ids in a list of ids or of objects with one. */
function idsOf<Id extends string>(values: unknown): Id[] {
    if (!Array.isArray(values)) return [];
    return values.flatMap((value) => {
        const id = isString(value) ? value : recordOf(value)?.id;
        return isString(id) ? [id as Id] : [];
    });
}

/** The event's widgets, whole or as heads to read; undefined when one is neither. */
function eventWidgetsRead(
    values: unknown,
    mediaUrl: HappyAgentCanvasMediaUrl,
): { widgets: HappyAgentCanvasWidget[]; partial: HappyAgentCanvasWidgetHead[] } | undefined {
    const widgets: HappyAgentCanvasWidget[] = [];
    const partial: HappyAgentCanvasWidgetHead[] = [];
    if (!Array.isArray(values)) return { widgets, partial };
    for (const value of values) {
        const whole = happyAgentCanvasWidgetRead(value, mediaUrl);
        if (whole) {
            widgets.push(whole);
            continue;
        }
        const head = widgetHeadRead(value);
        if (!head || (head.kind !== "genui" && head.kind !== "markdown")) return undefined;
        partial.push(head);
    }
    return { widgets, partial };
}

export function happyAgentCanvasEventRead(
    payload: unknown,
    mediaUrl: HappyAgentCanvasMediaUrl,
): HappyAgentCanvasEvent | undefined {
    const body = recordOf(payload);
    if (!body || !isString(body.automatonId) || !isString(body.version)) return undefined;
    const upserted = recordOf(body.upserted);
    const removed = recordOf(body.removed);
    const widgets = eventWidgetsRead(upserted?.widgets, mediaUrl);
    const arrows = wholeAll(upserted?.arrows, happyAgentCanvasArrowRead);
    return {
        automatonId: body.automatonId,
        version: body.version,
        mutationId: isString(body.mutationId) ? body.mutationId : null,
        upserted: widgets && arrows ? { ...widgets, arrows } : null,
        removed: {
            widgets: idsOf<HappyAgentCanvasWidgetId>(removed?.widgets),
            arrows: idsOf<HappyAgentCanvasArrowId>(removed?.arrows),
        },
    };
}

/** What the server made of a form's submission. */
export type HappyAgentCanvasFormAnswer =
    /** Recorded: the form answered and the widget as it now stands. */
    | {
          readonly type: "recorded";
          readonly form: HappyAgentGenUiForm | null;
          readonly widget: HappyAgentCanvasWidget | null;
      }
    /** Answered already, by this submission or another. */
    | { readonly type: "answered"; readonly form: HappyAgentGenUiForm | null }
    /** The widget was replaced since the version shown, by this one. */
    | { readonly type: "replaced"; readonly widget: HappyAgentCanvasWidget | null }
    /** Refused, nothing recorded: the fields it names, each with why, or its words alone. */
    | {
          readonly type: "invalid";
          readonly errors: ReadonlyMap<string, string>;
          readonly message: string;
      }
    /** The widget has no form, or the element does not send it. */
    | { readonly type: "absent"; readonly message: string };

/** What the server made of a widget's move. */
export type HappyAgentCanvasMoveAnswer =
    /** Moved: the widget where it now stands. */
    | { readonly type: "moved"; readonly widget: HappyAgentCanvasWidget | null }
    /**
     * Not moved, and the widget as the server has it: it would overlap
     * another, or changed since the version shown.
     */
    | {
          readonly type: "refused";
          readonly widget: HappyAgentCanvasWidget | null;
          readonly message: string;
      }
    /** The widget is gone. */
    | { readonly type: "gone"; readonly message: string };

/** What the server made of a widget's dismissal. */
export type HappyAgentCanvasDismissAnswer =
    /** Removed, with every arrow that went with it. */
    | {
          readonly type: "removed";
          readonly version: string | null;
          readonly widgets: readonly HappyAgentCanvasWidgetId[];
          readonly arrows: readonly HappyAgentCanvasArrowId[];
      }
    /** Kept, with the widget as the server has it when it said so. */
    | {
          readonly type: "refused";
          readonly widget: HappyAgentCanvasWidget | null;
          readonly message: string;
      }
    /** Already gone. */
    | { readonly type: "gone" };

/** One submission of a widget's form; `id` is the same on every retry of it. */
export interface HappyAgentCanvasFormSubmission {
    readonly id: string;
    readonly element: string;
    readonly values: HappyAgentGenUiFormAnswers;
    /** The widget's version the person answered. */
    readonly version: string;
}

/** The canvas routes over a connection's own, already authenticated transport. */
export interface HappyAgentCanvasApi {
    /** The whole canvas; `null` on a server without canvases. */
    read(
        automatonId: HappyAgentAutomatonId,
        signal?: AbortSignal,
    ): Promise<HappyAgentCanvasRead | null>;
    /** One widget whole; `null` when it is gone. */
    widget(
        automatonId: HappyAgentAutomatonId,
        widgetId: HappyAgentCanvasWidgetId,
        signal?: AbortSignal,
    ): Promise<HappyAgentCanvasWidget | null>;
    /**
     * Moves a widget to `x`, `y` from the version shown; a refusal the
     * server gives no widget with, such as a person who cannot edit, throws.
     */
    widgetMove(
        automatonId: HappyAgentAutomatonId,
        widgetId: HappyAgentCanvasWidgetId,
        move: {
            readonly x: number;
            readonly y: number;
            readonly version: string;
            readonly mutationId: string;
        },
    ): Promise<HappyAgentCanvasMoveAnswer>;
    /** Dismisses an answered form's widget from the version shown; a refusal without a widget throws. */
    widgetDismiss(
        automatonId: HappyAgentAutomatonId,
        widgetId: HappyAgentCanvasWidgetId,
        dismissal: { readonly version: string; readonly mutationId: string },
    ): Promise<HappyAgentCanvasDismissAnswer>;
    /**
     * Sends a widget's form once; what the server made of it, or a throw
     * when it was not known to arrive.
     */
    formSubmit(
        automatonId: HappyAgentAutomatonId,
        widgetId: HappyAgentCanvasWidgetId,
        submission: HappyAgentCanvasFormSubmission,
        signal?: AbortSignal,
    ): Promise<HappyAgentCanvasFormAnswer>;
    /** Where a Gen UI widget's pictures are read from. */
    readonly mediaUrl: (automatonId: HappyAgentAutomatonId) => HappyAgentCanvasMediaUrl;
    /** A page widget's markup. */
    html(
        automatonId: HappyAgentAutomatonId,
        widgetId: HappyAgentCanvasWidgetId,
        signal?: AbortSignal,
    ): Promise<string>;
    /** A file widget's bytes. */
    file(
        automatonId: HappyAgentAutomatonId,
        widgetId: HappyAgentCanvasWidgetId,
        mediaType: string,
        signal?: AbortSignal,
    ): Promise<Blob>;
}

export function happyAgentCanvasApiCreate(
    request: HappyCloudRequest,
    endpoint: string,
): HappyAgentCanvasApi {
    const path = (id: HappyAgentAutomatonId) => `v0/automata/${encodeURIComponent(id)}/canvas`;
    const widgetPath = (id: HappyAgentAutomatonId, widgetId: HappyAgentCanvasWidgetId) =>
        `${path(id)}/widgets/${encodeURIComponent(widgetId)}`;
    const origin = endpoint.replace(/\/$/u, "");
    const mediaUrl =
        (automatonId: HappyAgentAutomatonId): HappyAgentCanvasMediaUrl =>
        (widgetId, index) =>
            `${origin}/${widgetPath(automatonId, widgetId)}/media/${String(index)}`;
    return {
        mediaUrl,
        async read(automatonId, signal) {
            try {
                const answer = recordOf(
                    await request("GET", path(automatonId), undefined, undefined, signal),
                );
                if (!answer || (answer.version !== null && !isString(answer.version)))
                    throw new Error("Happy Cloud answered without the canvas.");
                const media = mediaUrl(automatonId);
                // One this window cannot read is left out rather than failing the canvas.
                const widgets = Array.isArray(answer.widgets)
                    ? answer.widgets.flatMap(
                          (entry) => happyAgentCanvasWidgetRead(entry, media) ?? [],
                      )
                    : [];
                const arrows = Array.isArray(answer.arrows)
                    ? answer.arrows.flatMap((entry) => happyAgentCanvasArrowRead(entry) ?? [])
                    : [];
                return { widgets, arrows, version: answer.version };
            } catch (error) {
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) return null;
                throw error;
            }
        },
        async widget(automatonId, widgetId, signal) {
            try {
                const answer = recordOf(
                    await request(
                        "GET",
                        widgetPath(automatonId, widgetId),
                        undefined,
                        undefined,
                        signal,
                    ),
                );
                const widget = happyAgentCanvasWidgetRead(answer?.widget, mediaUrl(automatonId));
                if (!widget) throw new Error("Happy Cloud answered without the widget.");
                return widget;
            } catch (error) {
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) return null;
                throw error;
            }
        },
        async widgetMove(automatonId, widgetId, move) {
            const media = mediaUrl(automatonId);
            try {
                const answer = recordOf(
                    await request("PATCH", widgetPath(automatonId, widgetId), {
                        x: move.x,
                        y: move.y,
                        version: move.version,
                        mutationId: move.mutationId,
                    }),
                );
                return {
                    type: "moved",
                    widget: happyAgentCanvasWidgetRead(answer?.widget, media) ?? null,
                };
            } catch (error) {
                if (!(error instanceof HappyCloudRequestRefusal)) throw error;
                const widget = recordOf(error.body)?.widget;
                if (error.status === 409 && widget !== undefined)
                    return {
                        type: "refused",
                        widget: happyAgentCanvasWidgetRead(widget, media) ?? null,
                        message: error.message,
                    };
                if (error.status === 404) return { type: "gone", message: error.message };
                throw error;
            }
        },
        async widgetDismiss(automatonId, widgetId, dismissal) {
            try {
                const answer = recordOf(
                    await request(
                        "DELETE",
                        widgetPath(automatonId, widgetId),
                        { version: dismissal.version, mutationId: dismissal.mutationId },
                        { "if-match": dismissal.version },
                    ),
                );
                const removed = recordOf(answer?.removed);
                return {
                    type: "removed",
                    version: isString(answer?.version) ? answer.version : null,
                    widgets: idsOf<HappyAgentCanvasWidgetId>(removed?.widgets ?? [widgetId]),
                    arrows: idsOf<HappyAgentCanvasArrowId>(removed?.arrows),
                };
            } catch (error) {
                if (!(error instanceof HappyCloudRequestRefusal)) throw error;
                const widget = recordOf(error.body)?.widget;
                if (error.status === 409 && widget !== undefined)
                    return {
                        type: "refused",
                        widget: happyAgentCanvasWidgetRead(widget, mediaUrl(automatonId)) ?? null,
                        message: error.message,
                    };
                if (error.status === 404) return { type: "gone" };
                throw error;
            }
        },
        async formSubmit(automatonId, widgetId, submission, signal) {
            const media = mediaUrl(automatonId);
            const values = Object.fromEntries(
                [...submission.values].map(([name, answer]) => [
                    name,
                    happyAgentGenUiFormAnswerJson(answer),
                ]),
            );
            try {
                const answer = recordOf(
                    await request(
                        "POST",
                        `${widgetPath(automatonId, widgetId)}/form`,
                        {
                            id: submission.id,
                            element: submission.element,
                            values,
                            version: submission.version,
                        },
                        undefined,
                        signal,
                    ),
                );
                return {
                    type: "recorded",
                    form: happyAgentGenUiFormRead(answer?.form) ?? null,
                    widget: happyAgentCanvasWidgetRead(answer?.widget, media) ?? null,
                };
            } catch (error) {
                if (!(error instanceof HappyCloudRequestRefusal)) throw error;
                const body = recordOf(error.body);
                if (error.status === 409)
                    return body?.widget === undefined
                        ? { type: "answered", form: happyAgentGenUiFormRead(body?.form) ?? null }
                        : {
                              type: "replaced",
                              widget: happyAgentCanvasWidgetRead(body.widget, media) ?? null,
                          };
                if (error.status === 422)
                    return {
                        type: "invalid",
                        errors: happyAgentGenUiFormFieldErrorsRead(error.body),
                        message: error.message,
                    };
                if (error.status === 404) return { type: "absent", message: error.message };
                throw error;
            }
        },
        async html(automatonId, widgetId, signal) {
            const answer = await request(
                "GET",
                `${widgetPath(automatonId, widgetId)}/html`,
                undefined,
                { accept: "text/html" },
                signal,
            );
            if (!(answer instanceof Blob))
                throw new Error("Happy Cloud answered without the widget's page.");
            return await answer.text();
        },
        async file(automatonId, widgetId, mediaType, signal) {
            const answer = await request(
                "GET",
                `${widgetPath(automatonId, widgetId)}/file`,
                undefined,
                // Any type but JSON answers with the bytes.
                { accept: mediaType === "application/json" ? "*/*" : mediaType },
                signal,
            );
            if (!(answer instanceof Blob))
                throw new Error("Happy Cloud answered without the widget's file.");
            // The bytes keep the type the widget names, which picks the viewer.
            return answer.type === mediaType ? answer : new Blob([answer], { type: mediaType });
        },
    };
}
