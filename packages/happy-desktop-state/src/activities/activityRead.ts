import type {
    ConversationGenUiDocument,
    ConversationGenUiImage,
} from "../conversation/conversationEntry.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type {
    HappyAgentLiveActivity,
    HappyAgentLiveActivityHead,
    HappyAgentActivityId,
    HappyAgentActivityOutcome,
    HappyAgentActivityState,
    HappyAgentActivityStatus,
} from "./activityTypes.js";

/*
 * Activities (happy-cluster, "Activities"): a live Gen UI card an agent owns
 * and draws its progress on. The published `@slopus/happy-agent-client` names
 * neither the routes nor the `activity.*` events yet, so this file is the one
 * place their wire shape is read. Everything past it is the typed
 * `HappyAgentLiveActivity`.
 */

/** The SSE events about activities. Each is a hint: the copy is read again by id. */
export const HAPPY_AGENT_ACTIVITY_EVENTS = [
    "activity.created",
    "activity.updated",
    "activity.completed",
    "activity.removed",
] as const;

export type HappyAgentActivityEventType = (typeof HAPPY_AGENT_ACTIVITY_EVENTS)[number];

/** Which of the reader's audiences a list reads: their own, or followed tasks of others. */
export type HappyAgentActivityView = "main" | "team";

/** One page of a list of activities. */
export interface HappyAgentActivityPage {
    readonly items: readonly HappyAgentLiveActivity[];
    readonly nextCursor: string | null;
}

/** What an `activity.*` event says, before the copy it names is read again. */
export type HappyAgentActivityEvent =
    | { readonly kind: "changed"; readonly activity: HappyAgentLiveActivityHead }
    | { readonly kind: "removed"; readonly activityId: HappyAgentActivityId };

const STATES: ReadonlySet<string> = new Set<HappyAgentActivityState>([
    "ongoing",
    "paused",
    "blocked",
    "completed",
]);
const OUTCOMES: ReadonlySet<string> = new Set<HappyAgentActivityOutcome>([
    "success",
    "failure",
    "canceled",
]);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);

function statusRead(value: unknown): HappyAgentActivityStatus | null {
    const status = recordOf(value);
    if (!status) return null;
    const label = isString(status.label) && status.label !== "" ? status.label : undefined;
    const icon = isString(status.icon) && status.icon !== "" ? status.icon : undefined;
    if (label === undefined && icon === undefined) return null;
    return {
        ...(label === undefined ? {} : { label }),
        ...(icon === undefined ? {} : { icon }),
    };
}

/**
 * A compiled Gen UI render document, checked to its envelope: the renderer
 * checks each element's props itself and draws an unknown one leniently.
 */
export function happyAgentGenUiRenderRead(value: unknown): ConversationGenUiDocument | undefined {
    const document = recordOf(value);
    const elements = recordOf(document?.elements);
    if (
        !document ||
        !elements ||
        document.genuiRender !== 1 ||
        !isString(document.compiler) ||
        !isString(document.root) ||
        (document.fallback !== undefined && !isString(document.fallback))
    )
        return undefined;
    for (const element of Object.values(elements)) {
        const entry = recordOf(element);
        if (!entry || !isString(entry.type) || !recordOf(entry.props)) return undefined;
        if (
            entry.children !== undefined &&
            (!Array.isArray(entry.children) || !entry.children.every(isString))
        )
            return undefined;
        const slots = entry.slots === undefined ? undefined : recordOf(entry.slots);
        if (entry.slots !== undefined && !slots) return undefined;
        if (
            slots &&
            !Object.values(slots).every((slot) => Array.isArray(slot) && slot.every(isString))
        )
            return undefined;
    }
    return document as ConversationGenUiDocument;
}

const ACTIVITY_ID = /^[a-z][a-z0-9]+$/;

/** An activity id, or undefined when the value is not one. */
export function happyAgentActivityIdRead(value: unknown): HappyAgentActivityId | undefined {
    return isString(value) && value.length === 24 && ACTIVITY_ID.test(value)
        ? (value as HappyAgentActivityId)
        : undefined;
}

/** An activity without its card, or undefined when the value is not one. */
export function happyAgentLiveActivityHeadRead(
    value: unknown,
): HappyAgentLiveActivityHead | undefined {
    const activity = recordOf(value);
    const id = happyAgentActivityIdRead(activity?.id);
    if (
        !activity ||
        !id ||
        !isString(activity.agentId) ||
        !isString(activity.rootAgentId) ||
        !isString(activity.title) ||
        !isString(activity.summary) ||
        !isString(activity.state) ||
        !STATES.has(activity.state) ||
        !isString(activity.version) ||
        !isNumber(activity.createdAt) ||
        !isNumber(activity.updatedAt)
    )
        return undefined;
    const state = activity.state as HappyAgentActivityState;
    const outcome =
        isString(activity.outcome) && OUTCOMES.has(activity.outcome)
            ? (activity.outcome as HappyAgentActivityOutcome)
            : null;
    // Completed and an outcome come together; either without the other is not an activity.
    if ((state === "completed") !== (outcome !== null)) return undefined;
    const completedAt = isNumber(activity.completedAt) ? activity.completedAt : null;
    return {
        id,
        agentId: activity.agentId,
        rootAgentId: activity.rootAgentId,
        title: activity.title,
        summary: activity.summary,
        state,
        outcome,
        status: statusRead(activity.status),
        version: activity.version,
        createdAt: activity.createdAt,
        updatedAt: activity.updatedAt,
        completedAt: state === "completed" ? (completedAt ?? activity.updatedAt) : null,
    };
}

/**
 * A Gen UI card's pictures at their bytes' addresses: each `media/<n>` its
 * `render` names is the `n`th item of the route `mediaUrl` names, addressed
 * by the picture's ThumbHash so a changed one is read again. One this window
 * cannot read is left out and keeps its placeholder.
 */
export function happyAgentGenUiImagesRead(
    value: unknown,
    mediaUrl: (index: number) => string,
): readonly ConversationGenUiImage[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry) => {
        const image = recordOf(entry);
        const index = isString(image?.file)
            ? /^media\/(0|[1-9][0-9]{0,2})$/u.exec(image.file)?.[1]
            : undefined;
        if (
            !image ||
            index === undefined ||
            !isNumber(image.width) ||
            !isNumber(image.height) ||
            !isString(image.thumbhash)
        )
            return [];
        const url = mediaUrl(Number(index));
        return [
            {
                file: image.file as string,
                url: `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(image.thumbhash)}`,
                width: image.width,
                height: image.height,
                thumbhash: image.thumbhash,
            },
        ];
    });
}

/**
 * An activity with its card and the pictures its card names, read from
 * `GET /v0/activities/:id/media/:n` on `endpoint`; undefined when the value
 * is not one.
 */
export function happyAgentActivityRead(
    value: unknown,
    endpoint: string,
): HappyAgentLiveActivity | undefined {
    const head = happyAgentLiveActivityHeadRead(value);
    const render = happyAgentGenUiRenderRead(recordOf(value)?.render);
    if (!head || !render) return undefined;
    const base = `${endpoint.replace(/\/$/u, "")}/v0/activities/${encodeURIComponent(head.id)}/media/`;
    const images = happyAgentGenUiImagesRead(
        recordOf(value)?.images,
        (index) => `${base}${String(index)}`,
    );
    return { ...head, render, images };
}

function pageRead(value: unknown, endpoint: string): HappyAgentActivityPage {
    const page = recordOf(value);
    if (!page || !Array.isArray(page.items))
        throw new Error("Happy Cloud answered without a list of activities.");
    return {
        // One the window cannot read is left out rather than failing the list.
        items: page.items.flatMap((item) => happyAgentActivityRead(item, endpoint) ?? []),
        nextCursor: isString(page.nextCursor) ? page.nextCursor : null,
    };
}

/** What an `activity.*` event names, or undefined for one this window cannot read. */
export function happyAgentActivityEventRead(
    type: HappyAgentActivityEventType,
    payload: unknown,
): HappyAgentActivityEvent | undefined {
    const body = recordOf(payload);
    if (type === "activity.removed") {
        const activityId = happyAgentActivityIdRead(body?.activityId);
        return activityId ? { kind: "removed", activityId } : undefined;
    }
    const activity = happyAgentLiveActivityHeadRead(body?.activity);
    return activity ? { kind: "changed", activity } : undefined;
}

const query = (entries: Record<string, string | number | boolean | undefined>): string => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(entries))
        if (value !== undefined) params.set(key, String(value));
    const text = params.toString();
    return text === "" ? "" : `?${text}`;
};

/** The activity routes over a connection's own, already authenticated transport. */
export interface HappyAgentActivitiesApi {
    /** `GET /v0/activities`: the reader's activities in one view. */
    list(
        options: {
            readonly state: "open" | "completed";
            readonly view: HappyAgentActivityView;
            readonly limit?: number;
            readonly cursor?: string;
        },
        signal?: AbortSignal,
    ): Promise<HappyAgentActivityPage>;
    /** `GET /v0/activities/:id`: the activity, or `null` when it is gone or not the reader's to see. */
    read(id: HappyAgentActivityId, signal?: AbortSignal): Promise<HappyAgentLiveActivity | null>;
    /**
     * `GET /v0/activities/:id` as the reader's lists hold it: `null` as well when
     * it is in neither view, such as one in a task they left or one archived.
     */
    listedRead(
        id: HappyAgentActivityId,
        signal?: AbortSignal,
    ): Promise<HappyAgentLiveActivity | null>;
    /** `GET /v0/agents/:agentId/activities`: one agent's activities, its descendants' with `tree`. */
    agentList(
        agentId: string,
        options: {
            readonly state: "open" | "completed" | "all";
            readonly tree: boolean;
            readonly limit?: number;
            readonly cursor?: string;
        },
        signal?: AbortSignal,
    ): Promise<HappyAgentActivityPage>;
}

export function happyAgentActivitiesApiCreate(
    request: HappyCloudRequest,
    /** The server's public address, which an activity's pictures are read from. */
    endpoint: string,
): HappyAgentActivitiesApi {
    /** One activity, and whether one of the reader's views lists it (`view`; a server without it lists all). */
    const oneRead = async (
        id: HappyAgentActivityId,
        signal: AbortSignal | undefined,
    ): Promise<{ readonly activity: HappyAgentLiveActivity; readonly listed: boolean } | null> => {
        try {
            const answer = await request(
                "GET",
                `v0/activities/${encodeURIComponent(id)}`,
                undefined,
                undefined,
                signal,
            );
            const activity = happyAgentActivityRead(answer, endpoint);
            if (!activity) throw new Error("Happy Cloud answered without the activity.");
            return { activity, listed: recordOf(answer)?.view !== null };
        } catch (error) {
            if (
                error instanceof HappyCloudRequestRefusal &&
                (error.status === 403 || error.status === 404 || error.status === 410)
            )
                return null;
            throw error;
        }
    };
    return {
        list: async (options, signal) =>
            pageRead(
                await request(
                    "GET",
                    `v0/activities${query(options)}`,
                    undefined,
                    undefined,
                    signal,
                ),
                endpoint,
            ),
        read: async (id, signal) => (await oneRead(id, signal))?.activity ?? null,
        listedRead: async (id, signal) => {
            const one = await oneRead(id, signal);
            return one?.listed ? one.activity : null;
        },
        agentList: async (agentId, options, signal) =>
            pageRead(
                await request(
                    "GET",
                    `v0/agents/${encodeURIComponent(agentId)}/activities${query(options)}`,
                    undefined,
                    undefined,
                    signal,
                ),
                endpoint,
            ),
    };
}
