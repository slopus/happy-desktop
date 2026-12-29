import { happyAgentGenUiRenderRead } from "../activities/activityRead.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type {
    HappyAgentWidget,
    HappyAgentWidgetId,
    HappyAgentWidgetImage,
    HappyAgentWidgetPageFile,
    HappyAgentWidgetScriptSource,
} from "./widgetTypes.js";

/*
 * Widgets (happy-cluster, "Widgets"): a named live Gen UI card the whole
 * server sees. The published `happy-desktop-client` names neither the routes
 * nor `widget.updated` yet, so this file is the one place their wire shape is
 * read. Everything past it is the typed `HappyAgentWidget`.
 */

/** The SSE event about widgets. A hint: the widget is read again by id, or dropped when deleted. */
export const HAPPY_AGENT_WIDGET_EVENT = "widget.updated" as const;

/** What a `widget.updated` event says, before the widget it names is read again. */
export interface HappyAgentWidgetEvent {
    readonly widgetId: HappyAgentWidgetId;
    readonly version: string;
    readonly deleted: boolean;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);

/** A widget id, or undefined when the value is not one. */
export function happyAgentWidgetIdRead(value: unknown): HappyAgentWidgetId | undefined {
    return isString(value) && value.length > 0 && value.length <= 128
        ? (value as HappyAgentWidgetId)
        : undefined;
}

/** A SHA-256 in lowercase hex; anything else names nothing, and never reaches an address. */
const hashRead = (value: unknown): string | undefined =>
    isString(value) && /^[0-9a-f]{64}$/u.test(value) ? value : undefined;

/** One of a widget's files; undefined when this window cannot read it, and it then keeps its placeholder. */
function fileRead(value: unknown): HappyAgentWidgetPageFile | undefined {
    const entry = recordOf(value);
    const digest = hashRead(entry?.digest);
    if (!digest || !isString(entry?.file) || !/^media\/(?:0|[1-9][0-9]{0,2})$/u.test(entry.file))
        return undefined;
    return { file: entry.file, digest };
}

function imagesRead(value: unknown): HappyAgentWidgetImage[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry) => {
        const file = fileRead(entry);
        const image = recordOf(entry);
        if (
            !file ||
            !isNumber(image?.width) ||
            !isNumber(image.height) ||
            !isString(image.thumbhash)
        )
            return [];
        const { width, height, thumbhash } = image;
        return [{ ...file, width, height, thumbhash }];
    });
}

function pagesRead(value: unknown): HappyAgentWidgetPageFile[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry) =>
        recordOf(entry)?.mimeType === "text/html" ? (fileRead(entry) ?? []) : [],
    );
}

/** A widget's code, or undefined when there is none or this window cannot read it. */
function scriptRead(value: unknown): HappyAgentWidgetScriptSource | undefined {
    const script = recordOf(value);
    if (!script || !isString(script.code)) return undefined;
    const ui = recordOf(script.ui);
    if (script.ui !== undefined && script.ui !== null && !ui) return undefined;
    const files = recordOf(script.files);
    return {
        code: script.code,
        ...(ui ? { ui: JSON.stringify(ui) } : {}),
        ...(files ? { files: JSON.stringify(files) } : {}),
    };
}

/** A widget with its card and files; undefined when the value is not one. */
export function happyAgentWidgetRead(value: unknown): HappyAgentWidget | undefined {
    const widget = recordOf(value);
    const id = happyAgentWidgetIdRead(widget?.id);
    const render = happyAgentGenUiRenderRead(widget?.render);
    const script = scriptRead(widget?.script);
    const preamble = hashRead(widget?.preamble);
    const pageStyle = hashRead(widget?.pageStyle);
    // Only a widget that is code alone comes without its card.
    const codeOnly =
        (widget?.render === undefined || widget.render === null) &&
        script !== undefined &&
        script.ui === undefined;
    if (
        !widget ||
        !id ||
        (!render && !codeOnly) ||
        !isString(widget.name) ||
        !isString(widget.version) ||
        !isString(widget.ownerAgentId) ||
        !isNumber(widget.createdAt) ||
        !isNumber(widget.updatedAt)
    )
        return undefined;
    // One this window cannot read leaves the place its whole card.
    const sidebar = happyAgentGenUiRenderRead(recordOf(widget.renders)?.sidebar);
    return {
        id,
        name: widget.name,
        description: isString(widget.description) ? widget.description : "",
        ...(render ? { render } : {}),
        ...(script ? { script } : {}),
        ...(preamble === undefined ? {} : { preamble }),
        ...(sidebar ? { renders: { sidebar } } : {}),
        images: imagesRead(widget.images),
        pages: pagesRead(widget.pages),
        ...(pageStyle === undefined ? {} : { pageStyle }),
        version: widget.version,
        ownerAgentId: widget.ownerAgentId,
        createdByUserId: isString(widget.createdByUserId) ? widget.createdByUserId : null,
        createdAt: widget.createdAt,
        updatedAt: widget.updatedAt,
    };
}

/** What a `widget.updated` event names, or undefined for one this window cannot read. */
export function happyAgentWidgetEventRead(payload: unknown): HappyAgentWidgetEvent | undefined {
    const body = recordOf(payload);
    const widgetId = happyAgentWidgetIdRead(body?.widgetId);
    if (!body || !widgetId || !isString(body.version)) return undefined;
    return { widgetId, version: body.version, deleted: body.deleted === true };
}

/** The widget routes over a connection's own, already authenticated transport. */
export interface HappyAgentWidgetsApi {
    /** `GET /v0/widgets`: every live widget, newest updated first. */
    list(signal?: AbortSignal): Promise<readonly HappyAgentWidget[]>;
    /** `GET /v0/widgets/:id`: the widget, or `null` when it is deleted or unknown. */
    read(id: HappyAgentWidgetId, signal?: AbortSignal): Promise<HappyAgentWidget | null>;
    /**
     * `GET /v0/widgets/preambles/:hash`: the bytes the server gives for it, not
     * yet checked, or `null` when it serves no such preamble. The answer may be
     * cached for good, so a try after a failed one has another address.
     */
    preamble(hash: string, attempt: number, signal?: AbortSignal): Promise<Blob | null>;
    /** `GET /v0/widgets/page-styles/:hash`, as `preamble`. */
    pageStyle(hash: string, attempt: number, signal?: AbortSignal): Promise<Blob | null>;
    /** `GET /v0/widgets/:id/media/:n?digest=`, as `preamble`: `null` once another file is there. */
    file(
        id: HappyAgentWidgetId,
        file: HappyAgentWidgetPageFile,
        attempt: number,
        signal?: AbortSignal,
    ): Promise<Blob | null>;
    /** `DELETE /v0/widgets/:id`; a widget already gone counts as deleted. */
    delete(id: HappyAgentWidgetId, mutationId: string): Promise<void>;
}

export function happyAgentWidgetsApiCreate(request: HappyCloudRequest): HappyAgentWidgetsApi {
    const path = (id: HappyAgentWidgetId) => `v0/widgets/${encodeURIComponent(id)}`;
    /** Bytes that never change at their address; `null` when nothing is there. */
    const bytes = async (path: string, accept: string, signal?: AbortSignal) => {
        try {
            const answer = await request("GET", path, undefined, { accept }, signal);
            if (!(answer instanceof Blob))
                throw new Error("Happy Cloud answered without the file.");
            return answer;
        } catch (error) {
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) return null;
            throw error;
        }
    };
    const again = (attempt: number) => (attempt === 0 ? "" : `?attempt=${String(attempt)}`);
    return {
        async list(signal) {
            const answer = recordOf(
                await request("GET", "v0/widgets", undefined, undefined, signal),
            );
            if (!answer || !Array.isArray(answer.widgets))
                throw new Error("Happy Cloud answered without a list of widgets.");
            // One the window cannot read is left out rather than failing the list.
            return answer.widgets.flatMap((item) => happyAgentWidgetRead(item) ?? []);
        },
        async read(id, signal) {
            try {
                const widget = happyAgentWidgetRead(
                    await request("GET", path(id), undefined, undefined, signal),
                );
                if (!widget) throw new Error("Happy Cloud answered without the widget.");
                return widget;
            } catch (error) {
                if (
                    error instanceof HappyCloudRequestRefusal &&
                    (error.status === 403 || error.status === 404 || error.status === 410)
                )
                    return null;
                throw error;
            }
        },
        preamble: (hash, attempt, signal) =>
            bytes(`v0/widgets/preambles/${hash}${again(attempt)}`, "text/plain", signal),
        pageStyle: (hash, attempt, signal) =>
            bytes(`v0/widgets/page-styles/${hash}${again(attempt)}`, "text/css", signal),
        file: (id, { file, digest }, attempt, signal) =>
            bytes(
                `${path(id)}/${file}?digest=${digest}${attempt === 0 ? "" : `&attempt=${String(attempt)}`}`,
                "*/*",
                signal,
            ),
        async delete(id, mutationId) {
            try {
                await request("DELETE", path(id), { mutationId });
            } catch (error) {
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) return;
                throw error;
            }
        },
    };
}
