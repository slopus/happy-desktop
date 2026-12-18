import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type {
    HappyAgentPreview,
    HappyAgentPreviewClosedReason,
    HappyAgentPreviewId,
    HappyAgentPreviewKind,
    HappyAgentPreviewState,
    HappyPreviewRelay,
    HappyPreviewViewerSession,
} from "./previewTypes.js";

/*
 * Computer previews (happy-cluster, "Computer previews"): the one place
 * their routes and wire shapes are read. Everything past this file is the
 * typed `HappyAgentPreview` and `HappyPreviewViewerSession`, so a change of
 * the server's shapes is a change here alone.
 */

/** The SSE event about a preview. It is a hint: the preview is read again by id. */
export const HAPPY_AGENT_PREVIEW_EVENT = "previews.preview.updated" as const;

const KINDS: ReadonlySet<string> = new Set<HappyAgentPreviewKind>(["web", "screen"]);
const STATES: ReadonlySet<string> = new Set<HappyAgentPreviewState>(["starting", "open", "closed"]);
const CLOSED_REASONS: ReadonlySet<string> = new Set<HappyAgentPreviewClosedReason>([
    "agent",
    "archived",
    "computer_left",
    "ended",
    "failed",
]);
const PREVIEW_ID = /^[a-z][a-z0-9]{23}$/u;
const VIEWER_ID = /^[0-9a-f]{32}$/u;
const BASE64_KEY = /^[A-Za-z0-9+/]{43}=$/u;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);
const isPositiveInt = (value: unknown): value is number =>
    typeof value === "number" && Number.isSafeInteger(value) && value > 0;

/** A preview id, or undefined when the value is not one. */
export function happyAgentPreviewIdRead(value: unknown): HappyAgentPreviewId | undefined {
    return isString(value) && PREVIEW_ID.test(value) ? (value as HappyAgentPreviewId) : undefined;
}

/** A preview as the server sends it, or undefined when the value is not one. */
export function happyAgentPreviewRead(value: unknown): HappyAgentPreview | undefined {
    const preview = recordOf(value);
    const id = happyAgentPreviewIdRead(preview?.id);
    if (
        !preview ||
        !id ||
        !isString(preview.agentId) ||
        !isString(preview.computerId) ||
        !isString(preview.kind) ||
        !KINDS.has(preview.kind) ||
        !isString(preview.title) ||
        !isString(preview.state) ||
        !STATES.has(preview.state) ||
        !isNumber(preview.createdAt) ||
        !isNumber(preview.updatedAt)
    )
        return undefined;
    const kind = preview.kind as HappyAgentPreviewKind;
    const state = preview.state as HappyAgentPreviewState;
    const web = recordOf(preview.web);
    const screen = recordOf(preview.screen);
    // A preview's kind and its details come together; either without the other is not a preview.
    if (kind === "web") {
        if (
            !web ||
            !isPositiveInt(web.port) ||
            web.port > 65_535 ||
            !isString(web.path) ||
            !web.path.startsWith("/")
        )
            return undefined;
    } else if (
        !screen ||
        !isPositiveInt(screen.width) ||
        !isPositiveInt(screen.height) ||
        typeof screen.control !== "boolean" ||
        (screen.display !== undefined && screen.display !== null && !isString(screen.display))
    )
        return undefined;
    const closedReason =
        isString(preview.closedReason) && CLOSED_REASONS.has(preview.closedReason)
            ? (preview.closedReason as HappyAgentPreviewClosedReason)
            : null;
    return {
        id,
        agentId: preview.agentId,
        computerId: preview.computerId,
        kind,
        title: preview.title,
        state,
        closedReason: state === "closed" ? (closedReason ?? "ended") : null,
        web: kind === "web" ? { port: web!.port as number, path: web!.path as string } : null,
        screen:
            kind === "screen"
                ? {
                      display: isString(screen!.display) ? screen!.display : null,
                      width: screen!.width as number,
                      height: screen!.height as number,
                      control: screen!.control as boolean,
                  }
                : null,
        createdAt: preview.createdAt,
        updatedAt: preview.updatedAt,
        closedAt:
            state === "closed"
                ? isNumber(preview.closedAt)
                    ? preview.closedAt
                    : preview.updatedAt
                : null,
    };
}

/** The preview an `previews.preview.updated` event names, or undefined for one not readable. */
export function happyAgentPreviewEventRead(
    payload: unknown,
): { readonly id: HappyAgentPreviewId; readonly agentId: string } | undefined {
    const preview = recordOf(recordOf(payload)?.preview);
    const id = happyAgentPreviewIdRead(preview?.id);
    return id && isString(preview?.agentId) ? { id, agentId: preview.agentId } : undefined;
}

function relayRead(value: unknown): HappyPreviewRelay | undefined {
    const relay = recordOf(value);
    if (
        !relay ||
        !isString(relay.url) ||
        !Array.isArray(relay.protocols) ||
        !relay.protocols.every(isString) ||
        relay.protocols.length === 0 ||
        !isNumber(relay.expiresAt)
    )
        return undefined;
    return {
        url: relay.url,
        token: isString(relay.token) && relay.token !== "" ? relay.token : null,
        protocols: relay.protocols,
        expiresAt: relay.expiresAt,
    };
}

/** A viewer session as `POST …/viewer` and its renewal answer, or undefined. */
export function happyPreviewViewerSessionRead(
    previewId: HappyAgentPreviewId,
    value: unknown,
): HappyPreviewViewerSession | undefined {
    const session = recordOf(value);
    const relay = relayRead(session?.relay);
    const media = recordOf(session?.media);
    const control = session?.control === null ? null : recordOf(session?.control);
    if (
        !session ||
        !relay ||
        !isString(session.viewerId) ||
        !VIEWER_ID.test(session.viewerId) ||
        !isString(session.broadcast) ||
        !isString(session.publish) ||
        !media ||
        media.scheme !== "happy-calls-frame-v1" ||
        !isString(media.key) ||
        !BASE64_KEY.test(media.key) ||
        !isString(media.sender) ||
        control === undefined ||
        (control !== null && (!isString(control.inputKey) || !BASE64_KEY.test(control.inputKey))) ||
        !isNumber(session.expiresAt)
    )
        return undefined;
    return {
        previewId,
        viewerId: session.viewerId,
        relay,
        broadcast: session.broadcast,
        publish: session.publish,
        media: { scheme: "happy-calls-frame-v1", key: media.key, sender: media.sender },
        control: control === null ? null : { inputKey: control.inputKey as string },
        expiresAt: session.expiresAt,
    };
}

/** Whether a refusal says the preview is gone or not the reader's to see. */
export function happyAgentPreviewGone(error: unknown): boolean {
    return (
        error instanceof HappyCloudRequestRefusal &&
        (error.status === 403 || error.status === 404 || error.status === 410)
    );
}

/** Whether a refusal says the preview is no longer open. */
export function happyAgentPreviewClosedRefusal(error: unknown): boolean {
    return (
        error instanceof HappyCloudRequestRefusal &&
        error.status === 409 &&
        error.code === "preview_closed"
    );
}

/** The preview routes over a connection's own, already authenticated transport. */
export interface HappyAgentPreviewsApi {
    /** `GET /v0/agents/:agentId/previews?state=open`: an agent's starting and open previews. */
    agentList(agentId: string, signal?: AbortSignal): Promise<readonly HappyAgentPreview[]>;
    /** `GET /v0/previews/:id`: the preview, or `null` when it is gone or not the reader's to see. */
    read(id: HappyAgentPreviewId, signal?: AbortSignal): Promise<HappyAgentPreview | null>;
    /** `POST /v0/previews/:id/viewer`: a new viewer session of a screen preview. */
    viewerCreate(id: HappyAgentPreviewId, signal?: AbortSignal): Promise<HappyPreviewViewerSession>;
    /** `POST /v0/previews/:id/viewer/:viewerId/renew`: the same viewer, with a fresh credential. */
    viewerRenew(
        id: HappyAgentPreviewId,
        viewerId: string,
        signal?: AbortSignal,
    ): Promise<HappyPreviewViewerSession>;
}

export function happyAgentPreviewsApiCreate(request: HappyCloudRequest): HappyAgentPreviewsApi {
    const previewPath = (id: HappyAgentPreviewId) => `v0/previews/${encodeURIComponent(id)}`;
    const sessionOf = (id: HappyAgentPreviewId, answer: unknown): HappyPreviewViewerSession => {
        const session = happyPreviewViewerSessionRead(id, answer);
        if (!session) throw new Error("Happy Cloud answered without a viewer session.");
        return session;
    };
    return {
        async agentList(agentId, signal) {
            const answer = recordOf(
                await request(
                    "GET",
                    `v0/agents/${encodeURIComponent(agentId)}/previews?state=open`,
                    undefined,
                    undefined,
                    signal,
                ),
            );
            if (!answer || !Array.isArray(answer.items))
                throw new Error("Happy Cloud answered without a list of previews.");
            // One the window cannot read is left out rather than failing the list.
            return answer.items.flatMap((item) => happyAgentPreviewRead(item) ?? []);
        },
        async read(id, signal) {
            try {
                const preview = happyAgentPreviewRead(
                    await request("GET", previewPath(id), undefined, undefined, signal),
                );
                if (!preview) throw new Error("Happy Cloud answered without the preview.");
                return preview;
            } catch (error) {
                if (happyAgentPreviewGone(error)) return null;
                throw error;
            }
        },
        viewerCreate: async (id, signal) =>
            sessionOf(
                id,
                await request("POST", `${previewPath(id)}/viewer`, {}, undefined, signal),
            ),
        viewerRenew: async (id, viewerId, signal) =>
            sessionOf(
                id,
                await request(
                    "POST",
                    `${previewPath(id)}/viewer/${encodeURIComponent(viewerId)}/renew`,
                    {},
                    undefined,
                    signal,
                ),
            ),
    };
}
