import { localeIs, type Locale } from "happy-desktop-i18n";
import type { ConversationGenUiImage } from "../conversation/conversationEntry.js";
import { happyAgentGenUiRenderRead } from "../activities/activityRead.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type {
    HappyAgentWidget,
    HappyAgentWidgetId,
    HappyAgentWidgetTranslation,
} from "./widgetTypes.js";

/*
 * Widgets (happy-cluster, "Widgets"): a named live Gen UI card the whole
 * server sees. The published `happy-desktop-client` names neither the routes
 * nor the `widget.*` events yet, so this file is the one place their wire shape is
 * read. Everything past it is the typed `HappyAgentWidget`.
 */

/** The SSE event about widgets. A hint: the widget is read again by id, or dropped when deleted. */
export const HAPPY_AGENT_WIDGET_EVENT = "widget.updated" as const;

/**
 * The SSE event about a widget's translation into one language. A hint too: the
 * widget keeps its version, so only reading it again shows the new words.
 */
export const HAPPY_AGENT_WIDGET_TRANSLATED_EVENT = "widget.translated" as const;

/** What a `widget.translated` event says. */
export interface HappyAgentWidgetTranslatedEvent {
    readonly widgetId: HappyAgentWidgetId;
    readonly language: Locale;
}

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

/**
 * A widget's pictures at their bytes' addresses: each `media/<n>` its render
 * names is `GET /v0/widgets/:id/media/:n?digest=`, addressed by the picture's
 * digest so a changed one is read again. One this window cannot read is left
 * out and keeps its placeholder.
 */
function imagesRead(value: unknown, mediaUrl: (index: number) => string): ConversationGenUiImage[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry) => {
        const image = recordOf(entry);
        const index = isString(image?.file)
            ? /^media\/(0|[1-9][0-9]{0,2})$/u.exec(image.file)?.[1]
            : undefined;
        if (
            !image ||
            index === undefined ||
            !isString(image.digest) ||
            !isNumber(image.width) ||
            !isNumber(image.height) ||
            !isString(image.thumbhash)
        )
            return [];
        return [
            {
                file: image.file as string,
                url: `${mediaUrl(Number(index))}?digest=${encodeURIComponent(image.digest)}`,
                width: image.width,
                height: image.height,
                thumbhash: image.thumbhash,
            },
        ];
    });
}

const TRANSLATION_STATUSES: readonly HappyAgentWidgetTranslation["status"][] = [
    "original",
    "ready",
    "pending",
    "unavailable",
];

function translationRead(value: unknown): HappyAgentWidgetTranslation | undefined {
    const translation = recordOf(value);
    const status = TRANSLATION_STATUSES.find((known) => known === translation?.status);
    return translation && status && localeIs(translation.language)
        ? { language: translation.language, status }
        : undefined;
}

/** A widget with its card and pictures, read from `endpoint`; undefined when the value is not one. */
export function happyAgentWidgetRead(
    value: unknown,
    endpoint: string,
): HappyAgentWidget | undefined {
    const widget = recordOf(value);
    const id = happyAgentWidgetIdRead(widget?.id);
    const render = happyAgentGenUiRenderRead(widget?.render);
    if (
        !widget ||
        !id ||
        !render ||
        !isString(widget.name) ||
        !isString(widget.version) ||
        !isString(widget.ownerAgentId) ||
        !isNumber(widget.createdAt) ||
        !isNumber(widget.updatedAt)
    )
        return undefined;
    // One this window cannot read leaves the place its whole card.
    const sidebar = happyAgentGenUiRenderRead(recordOf(widget.renders)?.sidebar);
    const translation = translationRead(widget.translation);
    const base = `${endpoint.replace(/\/$/u, "")}/v0/widgets/${encodeURIComponent(id)}/media/`;
    return {
        id,
        name: widget.name,
        description: isString(widget.description) ? widget.description : "",
        render,
        ...(sidebar ? { renders: { sidebar } } : {}),
        images: imagesRead(widget.images, (index) => `${base}${String(index)}`),
        version: widget.version,
        ...(translation ? { translation } : {}),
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

/** What a `widget.translated` event names, or undefined for one this window cannot read. */
export function happyAgentWidgetTranslatedEventRead(
    payload: unknown,
): HappyAgentWidgetTranslatedEvent | undefined {
    const body = recordOf(payload);
    const widgetId = happyAgentWidgetIdRead(body?.widgetId);
    return body && widgetId && localeIs(body.language)
        ? { widgetId, language: body.language }
        : undefined;
}

/**
 * The widget routes over a connection's own, already authenticated transport.
 * A read in a `language` answers in it; one without answers as written, and is
 * the only kind a server without `capabilities.widgetTranslations` is asked for.
 */
export interface HappyAgentWidgetsApi {
    /** `GET /v0/widgets`: every live widget, newest updated first. */
    list(language: Locale | undefined, signal?: AbortSignal): Promise<readonly HappyAgentWidget[]>;
    /** `GET /v0/widgets/:id`: the widget, or `null` when it is deleted or unknown. */
    read(
        id: HappyAgentWidgetId,
        language: Locale | undefined,
        signal?: AbortSignal,
    ): Promise<HappyAgentWidget | null>;
    /** `DELETE /v0/widgets/:id`; a widget already gone counts as deleted. */
    delete(id: HappyAgentWidgetId, mutationId: string): Promise<void>;
}

export function happyAgentWidgetsApiCreate(
    request: HappyCloudRequest,
    /** The server's public address, which a widget's pictures are read from. */
    endpoint: string,
): HappyAgentWidgetsApi {
    const path = (id: HappyAgentWidgetId) => `v0/widgets/${encodeURIComponent(id)}`;
    const inLanguage = (address: string, language: Locale | undefined) =>
        language === undefined ? address : `${address}?language=${encodeURIComponent(language)}`;
    return {
        async list(language, signal) {
            const answer = recordOf(
                await request(
                    "GET",
                    inLanguage("v0/widgets", language),
                    undefined,
                    undefined,
                    signal,
                ),
            );
            if (!answer || !Array.isArray(answer.widgets))
                throw new Error("Happy Cloud answered without a list of widgets.");
            // One the window cannot read is left out rather than failing the list.
            return answer.widgets.flatMap((item) => happyAgentWidgetRead(item, endpoint) ?? []);
        },
        async read(id, language, signal) {
            try {
                const widget = happyAgentWidgetRead(
                    await request(
                        "GET",
                        inLanguage(path(id), language),
                        undefined,
                        undefined,
                        signal,
                    ),
                    endpoint,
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
