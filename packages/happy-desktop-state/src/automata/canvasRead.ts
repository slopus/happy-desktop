import { happyAgentActivityIdRead, happyAgentGenUiRenderRead } from "../activities/activityRead.js";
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

function contentRead(value: unknown): HappyAgentCanvasWidgetContent | undefined {
    const content = recordOf(value);
    switch (content?.kind) {
        case "genui": {
            const render = happyAgentGenUiRenderRead(content.render);
            return render ? { kind: "genui", render } : undefined;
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

/** A widget, or undefined when the value is not a whole one. */
export function happyAgentCanvasWidgetRead(value: unknown): HappyAgentCanvasWidget | undefined {
    const widget = recordOf(value);
    const content = contentRead(widget?.content);
    if (
        !widget ||
        !content ||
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
        content,
        version: widget.version,
        createdAt: widget.createdAt,
        updatedAt: widget.updatedAt,
    };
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
    readonly version: string;
}

/**
 * What one `automaton.canvas` names. `upserted` is `null` when the event
 * carried only ids for its widgets or arrows, and the canvas must be read again.
 */
export interface HappyAgentCanvasEvent {
    readonly automatonId: string;
    readonly version: string;
    readonly upserted: {
        readonly widgets: readonly HappyAgentCanvasWidget[];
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

export function happyAgentCanvasEventRead(payload: unknown): HappyAgentCanvasEvent | undefined {
    const body = recordOf(payload);
    if (!body || !isString(body.automatonId) || !isString(body.version)) return undefined;
    const upserted = recordOf(body.upserted);
    const removed = recordOf(body.removed);
    const widgets = wholeAll(upserted?.widgets, happyAgentCanvasWidgetRead);
    const arrows = wholeAll(upserted?.arrows, happyAgentCanvasArrowRead);
    return {
        automatonId: body.automatonId,
        version: body.version,
        upserted: widgets && arrows ? { widgets, arrows } : null,
        removed: {
            widgets: idsOf<HappyAgentCanvasWidgetId>(removed?.widgets),
            arrows: idsOf<HappyAgentCanvasArrowId>(removed?.arrows),
        },
    };
}

/** The canvas routes over a connection's own, already authenticated transport. */
export interface HappyAgentCanvasApi {
    /** The whole canvas; `null` on a server without canvases. */
    read(
        automatonId: HappyAgentAutomatonId,
        signal?: AbortSignal,
    ): Promise<HappyAgentCanvasRead | null>;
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

export function happyAgentCanvasApiCreate(request: HappyCloudRequest): HappyAgentCanvasApi {
    const path = (id: HappyAgentAutomatonId) => `v0/automata/${encodeURIComponent(id)}/canvas`;
    return {
        async read(automatonId, signal) {
            try {
                const answer = recordOf(
                    await request("GET", path(automatonId), undefined, undefined, signal),
                );
                if (!answer || !isString(answer.version))
                    throw new Error("Happy Cloud answered without the canvas.");
                // One this window cannot read is left out rather than failing the canvas.
                const widgets = Array.isArray(answer.widgets)
                    ? answer.widgets.flatMap((entry) => happyAgentCanvasWidgetRead(entry) ?? [])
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
        async html(automatonId, widgetId, signal) {
            const answer = await request(
                "GET",
                `${path(automatonId)}/widgets/${encodeURIComponent(widgetId)}/html`,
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
                `${path(automatonId)}/widgets/${encodeURIComponent(widgetId)}/file`,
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
