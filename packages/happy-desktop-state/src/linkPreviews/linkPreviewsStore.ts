import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";

/** A picture the server keeps for a link preview, named by the digest of its bytes. */
export type LinkPreviewImageDigest = string & { readonly __brand: "LinkPreviewImageDigest" };

export interface LinkPreviewImage {
    readonly digest: LinkPreviewImageDigest;
    /** Intrinsic pixel size, so the card reserves the picture's box before its bytes arrive. */
    readonly width: number;
    readonly height: number;
    /** Base64 ThumbHash drawn in that box until the picture lands. */
    readonly thumbhash: string;
}

/**
 * What the server read about one link: a page with its title, a picture the
 * link points straight at, or a recording's page with its poster.
 */
export interface LinkPreview {
    /** The link as it was asked for. */
    readonly url: string;
    readonly kind: "page" | "image" | "video";
    readonly siteName?: string;
    readonly title?: string;
    readonly description?: string;
    readonly image?: LinkPreviewImage;
}

export type LinkPreviewState =
    | { readonly status: "loading" }
    | { readonly status: "ready"; readonly preview: LinkPreview }
    /** The link has nothing to show, or the server could not say: no card is drawn. */
    | { readonly status: "none" };

/** Every link asked about on this connection, by the link itself. */
export type LinkPreviewsSnapshot = ReadonlyMap<string, LinkPreviewState>;

/**
 * Link previews for the people's messages on one server connection: one
 * in-memory cache keyed by link, which every transcript on the connection
 * reads through its own single subscription.
 */
export interface LinkPreviewsStore {
    get(): LinkPreviewsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Asks for one link's preview, as a transcript does for the links on
     * screen. A link already asked about is not asked again; one that failed
     * is asked once more, a while later, and never after that.
     */
    previewRequest(url: string): void;
    [Symbol.dispose](): void;
}

/** How long a failed link waits before it may be asked about once more. */
const RETRY_AFTER_MS = 5 * 60_000;
/** Links held before the oldest settled ones are forgotten. */
const CACHE_LIMIT = 1_000;

function object(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function text(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

function dimension(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

function imageRead(value: unknown): LinkPreviewImage | undefined {
    const image = object(value);
    if (!image) return undefined;
    const width = dimension(image.width);
    const height = dimension(image.height);
    if (
        typeof image.digest !== "string" ||
        !/^sha256:[0-9a-f]{64}$/u.test(image.digest) ||
        width === undefined ||
        height === undefined ||
        typeof image.thumbhash !== "string"
    )
        return undefined;
    return {
        digest: image.digest as LinkPreviewImageDigest,
        width,
        height,
        thumbhash: image.thumbhash,
    };
}

/** Reads `GET /v0/link-previews`; anything it cannot show is `undefined`. */
function previewRead(url: string, value: unknown): LinkPreview | undefined {
    const result = object(value);
    const kind = result?.kind;
    if (kind !== "page" && kind !== "image" && kind !== "video") return undefined;
    const siteName = text(result?.siteName);
    const title = text(result?.title);
    const description = text(result?.description);
    const image = imageRead(result?.image);
    // A picture link is its picture, and a page needs something to say.
    if (kind === "image" ? image === undefined : !title && !description && !image) return undefined;
    return {
        url,
        kind,
        ...(siteName ? { siteName } : {}),
        ...(title ? { title } : {}),
        ...(description ? { description } : {}),
        ...(image ? { image } : {}),
    };
}

/** Only absolute web links are previewed; anything else has nothing to read. */
function webUrl(url: string): boolean {
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
        return false;
    }
}

export function linkPreviewsStoreCreate(input: {
    readonly request: HappyCloudRequest;
}): LinkPreviewsStore {
    let snapshot: LinkPreviewsSnapshot = new Map();
    const observers = new Set<() => void>();
    /* When each link that failed did, and whether its one retry is spent. */
    const failures = new Map<string, { readonly at: number; readonly retried: boolean }>();
    const controller = new AbortController();
    let disposed = false;

    const publish = (url: string, state: LinkPreviewState) => {
        if (disposed) return;
        const next = new Map(snapshot);
        next.delete(url);
        next.set(url, state);
        // Map order is first asked first; the oldest settled links go first.
        for (const [key, held] of next) {
            if (next.size <= CACHE_LIMIT) break;
            if (held.status === "loading") continue;
            next.delete(key);
            failures.delete(key);
        }
        snapshot = next;
        for (const observer of observers) observer();
    };
    const load = (url: string, retried: boolean) => {
        void input
            .request(
                "GET",
                `v0/link-previews?url=${encodeURIComponent(url)}`,
                undefined,
                undefined,
                controller.signal,
            )
            .then(
                (value) => {
                    const preview = previewRead(url, value);
                    failures.delete(url);
                    publish(url, preview ? { status: "ready", preview } : { status: "none" });
                },
                () => {
                    // Quietly nothing: the card is an extra, never an error.
                    failures.set(url, { at: Date.now(), retried });
                    publish(url, { status: "none" });
                },
            );
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            observers.add(listener);
            return () => observers.delete(listener);
        },
        previewRequest(url) {
            if (disposed || !webUrl(url)) return;
            const held = snapshot.get(url);
            const failure = failures.get(url);
            if (held !== undefined) {
                if (
                    held.status !== "none" ||
                    failure === undefined ||
                    failure.retried ||
                    Date.now() - failure.at < RETRY_AFTER_MS
                )
                    return;
            }
            const retried = failure !== undefined;
            // Asked from a transcript's layout pass: say so after it, not inside it.
            snapshot = new Map(snapshot).set(url, { status: "loading" });
            queueMicrotask(() => {
                if (disposed) return;
                for (const observer of observers) observer();
            });
            load(url, retried);
        },
        [Symbol.dispose]() {
            disposed = true;
            controller.abort();
            observers.clear();
        },
    };
}
