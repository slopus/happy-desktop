import type { UserError } from "../types.js";

declare const happyAgentPreviewIdBrand: unique symbol;

/**
 * A computer preview's id, as the server minted it: a CUID2, 24 lowercase
 * letters and digits starting with a letter, like agent and activity ids.
 */
export type HappyAgentPreviewId = string & { readonly [happyAgentPreviewIdBrand]: true };

/**
 * What a preview shows: a web page served on a port of the agent's
 * computer, or a stream of a display or an app running there.
 */
export type HappyAgentPreviewKind = "web" | "screen";

/** Where a preview stands. `closed` is final: a closed preview never opens again. */
export type HappyAgentPreviewState = "starting" | "open" | "closed";

/**
 * Why a preview closed: its agent closed it, the agent was archived, its
 * computer was left, the stream ended on its computer, or it failed to start.
 */
export type HappyAgentPreviewClosedReason =
    | "agent"
    | "archived"
    | "computer_left"
    | "ended"
    | "failed";

/** A web preview's page: a port of the agent's own computer and the path it opened. */
export interface HappyAgentPreviewWeb {
    readonly port: number;
    readonly path: string;
}

/** A screen preview's source as its computer reported it. */
export interface HappyAgentPreviewScreen {
    /** The display streamed (Linux, `:99`), or `null` for an app (macOS). */
    readonly display: string | null;
    readonly width: number;
    readonly height: number;
    /** Whether the computer applies input sent to it. */
    readonly control: boolean;
}

/**
 * Something running on an agent's computer that the agent opened for people
 * to see. Only the agent starts one; anyone who can see the agent may view it.
 */
export interface HappyAgentPreview {
    readonly id: HappyAgentPreviewId;
    readonly agentId: string;
    readonly computerId: string;
    readonly kind: HappyAgentPreviewKind;
    readonly title: string;
    readonly state: HappyAgentPreviewState;
    /** `null` until the preview closes. */
    readonly closedReason: HappyAgentPreviewClosedReason | null;
    /** Present exactly when `kind` is `web`. */
    readonly web: HappyAgentPreviewWeb | null;
    /** Present exactly when `kind` is `screen`. */
    readonly screen: HappyAgentPreviewScreen | null;
    readonly createdAt: number;
    readonly updatedAt: number;
    readonly closedAt: number | null;
}

/**
 * Whether this server keeps previews: not known until it has said what it
 * can do, and `unsupported` for one whose health does not say
 * `capabilities.previews`.
 */
export type HappyAgentPreviewsAvailability = "unknown" | "available" | "unsupported";

/** One agent's previews that are starting or open, as its Activity and header show them. */
export interface HappyAgentPreviewsAgentSnapshot {
    readonly availability: HappyAgentPreviewsAvailability;
    /** Starting and open previews, oldest first, so each keeps its place as others come. */
    readonly items: readonly HappyAgentPreview[];
    /** The first read has not answered yet. */
    readonly loading: boolean;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
}

export interface HappyAgentPreviewsAgentStore {
    get(): HappyAgentPreviewsAgentSnapshot;
    subscribe(listener: () => void): () => void;
}

/**
 * One preview, read by id and followed while anything subscribes: what a
 * preview's own tab shows, including after it closed.
 */
export type HappyAgentPreviewReadSnapshot =
    | { readonly type: "loading" }
    | { readonly type: "ready"; readonly value: HappyAgentPreview }
    | { readonly type: "missing" }
    | { readonly type: "error"; readonly error: UserError };

/*
 * Screen streams (happy-stream-v1). The server hands a viewer session out
 * only in a response, never in an event: its keys and relay credential are
 * held by the screen store and the media it opens, and nothing else.
 */

/** The relay a screen stream goes through, exactly as the server gave it. */
export interface HappyPreviewRelay {
    /** Dialed verbatim; it may carry the credential. Never built or parsed. */
    readonly url: string;
    /** A credential presented in SETUP, when the server gives one. */
    readonly token: string | null;
    /** The MoQ versions to offer, as `@moq/net` names them; only these. */
    readonly protocols: readonly string[];
    /** When the relay stops accepting this credential, in epoch milliseconds. */
    readonly expiresAt: number;
}

/** What a viewer needs to watch, and perhaps control, one screen stream. */
export interface HappyPreviewViewerSession {
    readonly previewId: HappyAgentPreviewId;
    /** 32 lowercase hex digits, the viewer's own sender name. */
    readonly viewerId: string;
    readonly relay: HappyPreviewRelay;
    /** The host's broadcast, subscribed to. */
    readonly broadcast: string;
    /** This viewer's own broadcast, published. */
    readonly publish: string;
    /** `happy-calls-frame-v1`, the preview's media key (base64), and the host's sender name. */
    readonly media: {
        readonly scheme: "happy-calls-frame-v1";
        readonly key: string;
        readonly sender: string;
    };
    /** This viewer's input key (base64), or `null` when it may not control. */
    readonly control: { readonly inputKey: string } | null;
    /** When the session ends unless renewed, in epoch milliseconds. */
    readonly expiresAt: number;
}

/** How a screen viewer's own media connection stands. */
export type HappyPreviewScreenMediaStatus = "connecting" | "live" | "reconnecting";

/** What the host says about its own work, once a second, for the latency overlay. */
export interface HappyPreviewScreenHostStats {
    readonly captureMs: number | null;
    readonly encodeMs: number | null;
    readonly publishMs: number | null;
    readonly viewers: number | null;
}

/** The latency overlay's numbers, measured by the viewer. */
export interface HappyPreviewScreenStats {
    /** The ladder layer decoded, 0 the sharpest. */
    readonly layer: number;
    readonly width: number;
    readonly height: number;
    readonly fps: number;
    readonly kbps: number;
    readonly decodeMs: number;
    /** `null` until the first clock sample. */
    readonly rttMs: number | null;
    /** Glass to glass, `null` until the clock is known. */
    readonly g2gMs: number | null;
    /** Groups abandoned to stay live, since the stream opened. */
    readonly skippedGroups: number;
    readonly host: HappyPreviewScreenHostStats | null;
}

/** What a screen stream's media tells its store, on its own schedule. */
export interface HappyPreviewScreenMediaHandlers {
    statusUpdated(status: HappyPreviewScreenMediaStatus): void;
    /**
     * The relay would not take the session, or gave up dialing it. The media
     * keeps everything else; a renewed credential (`relayUpdate`) dials again.
     */
    relayRefused(error: UserError): void;
    /** The media stopped for good, such as a browser without a decoder. */
    failed(error: UserError): void;
    statsUpdated(stats: HappyPreviewScreenStats): void;
    /** Whether the streamed app grabbed the pointer, as a game in mouse-look does. */
    pointerCapturedUpdated(captured: boolean): void;
    pointerLockedUpdated(locked: boolean): void;
}

/** One screen stream's open media: relay connection, decoding, input. */
export interface HappyPreviewScreenMedia {
    /** Moves to a renewed relay credential, keeping the stream. */
    relayUpdate(relay: HappyPreviewRelay): void;
    /** Whether the person's input is sent; nothing is when the session has no input key. */
    controlUpdate(enabled: boolean): void;
    audioMutedUpdate(muted: boolean): void;
    /** Whether the overlay's numbers are measured and reported. */
    statsUpdate(enabled: boolean): void;
    /** Locks the pointer to the stream; call it from the person's own click. */
    pointerLockRequest(): void;
    /** Releases every track, timer and connection. Idempotent. */
    close(): void;
}

/**
 * Opens a screen stream's media. The screen store calls it once per viewer
 * session and closes what it returns when the session ends; aborting
 * `signal` while it opens releases whatever it took.
 */
export type HappyPreviewScreenMediaOpen = (
    session: HappyPreviewViewerSession,
    handlers: HappyPreviewScreenMediaHandlers,
    signal: AbortSignal,
) => Promise<HappyPreviewScreenMedia>;

/**
 * Where one screen viewer stands:
 * - `joining`: asking the server for a viewer session.
 * - `connecting`: the media is opening or has not reached the relay.
 * - `live`: frames are arriving.
 * - `reconnecting`: the relay was lost and is dialed again, or waits for a renewed credential.
 * - `closed`: the preview closed; nothing is shown.
 * - `failed`: the viewer could not start; `retry` tries again.
 */
export type HappyPreviewScreenPhase =
    | "joining"
    | "connecting"
    | "live"
    | "reconnecting"
    | "closed"
    | "failed";

export interface HappyPreviewScreenSnapshot {
    readonly phase: HappyPreviewScreenPhase;
    readonly error: UserError | null;
    /** The server gave this viewer an input key. */
    readonly controlAllowed: boolean;
    /** The person's input is sent; only while `controlAllowed`. */
    readonly controlEnabled: boolean;
    readonly audioMuted: boolean;
    readonly statsShown: boolean;
    /** `null` while the overlay is hidden or nothing was measured yet. */
    readonly stats: HappyPreviewScreenStats | null;
    readonly pointerCaptured: boolean;
    readonly pointerLocked: boolean;
}

/**
 * One screen preview's viewer. Subscribing joins: it asks the server for a
 * viewer session, renews it ahead of its expiry, and opens the media; the
 * last unsubscribe leaves. A closed preview leaves on its own.
 */
export interface HappyPreviewScreenStore {
    get(): HappyPreviewScreenSnapshot;
    subscribe(listener: () => void): () => void;
    controlToggle(): void;
    audioMutedToggle(): void;
    statsToggle(): void;
    /** Locks the pointer to the stream; call it from the person's own click. */
    pointerLockRequest(): void;
    /** Joins again after a failure. */
    retry(): void;
}

/**
 * One server's computer previews. Each store is materialized on first access
 * and opens nothing until something subscribes to it.
 */
export interface HappyAgentPreviews {
    /** Whether the server keeps previews, as its health last said. */
    availability(): HappyAgentPreviewsAvailability;
    /** One agent's starting and open previews; kept per agent. */
    agent(agentId: string): HappyAgentPreviewsAgentStore;
    /** One preview followed by id; kept per preview. */
    preview(previewId: HappyAgentPreviewId): {
        get(): HappyAgentPreviewReadSnapshot;
        subscribe(listener: () => void): () => void;
    };
    /** One screen preview's viewer, opening its media through `mediaOpen`; kept per preview. */
    screen(
        previewId: HappyAgentPreviewId,
        mediaOpen: HappyPreviewScreenMediaOpen,
    ): HappyPreviewScreenStore;
    [Symbol.dispose](): void;
}
