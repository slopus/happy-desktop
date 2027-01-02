import { happyAgentEntityIconRead } from "../happyAgent/happyAgentEntityIcon.js";
import type { HappyAgentEntityIcon } from "../happyAgent/happyAgentTypes.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import {
    taskArtifactLossesCreate,
    taskArtifactsGone,
    type TaskArtifactHolder,
} from "../taskContent/taskArtifactAccess.js";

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

/** What a link into the reader's own server names. */
export type HappyLinkPreviewType =
    | "agent"
    | "message"
    | "channel"
    | "surface"
    | "vault"
    | "vaultFile"
    | "user"
    | "artifact"
    | "space"
    | "workspace"
    | "project"
    | "quest"
    | "computer"
    | "repository"
    | "file"
    | "settings";

const HAPPY_LINK_PREVIEW_TYPES: readonly HappyLinkPreviewType[] = [
    "agent",
    "message",
    "channel",
    "surface",
    "vault",
    "vaultFile",
    "user",
    "artifact",
    "space",
    "workspace",
    "project",
    "quest",
    "computer",
    "repository",
    "file",
    "settings",
];

/** A picture the server shows for a thing on it: an avatar, a photo, or a cover. */
export interface HappyLinkPreviewImage {
    /** Absolute, on the server's own origin, read with the member's own access. */
    readonly url: string;
    readonly width?: number;
    readonly height?: number;
    readonly thumbhash?: string;
    /** Which icon it is, from `happy.image.avatar`; an emoji's `url` is empty and nothing is fetched. */
    readonly icon?: HappyAgentEntityIcon;
}

/**
 * What the server says a link into it names, as the reader may see it
 * (`kind: "happy"`). Without access it says nothing more, and the card says so.
 */
export interface HappyLinkPreview {
    /** The link as it was written. */
    readonly url: string;
    readonly type: HappyLinkPreviewType;
    readonly access: boolean;
    readonly title?: string;
    /** What it is, as "Task · Working" or "Message in #general" says it. */
    readonly subtitle?: string;
    readonly agentRole?: "task" | "bot" | "subtask" | "automaton";
    readonly status?: "working" | "idle";
    readonly image?: HappyLinkPreviewImage;
    /** A message link's own words, on one line. */
    readonly snippet?: string;
}

export type LinkPreviewState =
    | { readonly status: "loading" }
    | { readonly status: "ready"; readonly preview: LinkPreview }
    /** A link into the reader's own server, as the server says it. */
    | { readonly status: "happy"; readonly preview: HappyLinkPreview }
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

function oneOf<Value extends string>(value: unknown, values: readonly Value[]): Value | undefined {
    return (values as readonly unknown[]).includes(value) ? (value as Value) : undefined;
}

/** Reads a `kind: "happy"` entry; a picture's path is taken on the server's own origin. */
function happyPreviewRead(
    url: string,
    value: unknown,
    origin: string | undefined,
): HappyLinkPreview | undefined {
    const result = object(value);
    const happy = object(result?.happy);
    if (result?.kind !== "happy" || !happy || typeof happy.access !== "boolean") return undefined;
    const type = oneOf(happy.type, HAPPY_LINK_PREVIEW_TYPES);
    if (type === undefined) return undefined;
    if (!happy.access) return { url, type, access: false };
    const title = text(happy.title);
    const subtitle = text(happy.subtitle);
    const snippet = text(happy.snippet);
    const agentRole = oneOf(happy.agentRole, ["task", "bot", "subtask", "automaton"] as const);
    const status = oneOf(happy.status, ["working", "idle"] as const);
    const picture = object(happy.image);
    const path = picture?.url;
    let image: HappyLinkPreviewImage | undefined;
    const icon = happyAgentEntityIconRead(picture?.avatar);
    if (icon?.kind === "emoji") image = { url: "", icon };
    else if (typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && origin) {
        const width = dimension(picture?.width);
        const height = dimension(picture?.height);
        const thumbhash = text(picture?.thumbhash);
        image = {
            url: `${origin}${path}`,
            ...(width === undefined ? {} : { width }),
            ...(height === undefined ? {} : { height }),
            ...(thumbhash === undefined ? {} : { thumbhash }),
            ...(icon === undefined ? {} : { icon }),
        };
    }
    return {
        url,
        type,
        access: true,
        ...(title ? { title } : {}),
        ...(subtitle ? { subtitle } : {}),
        ...(agentRole ? { agentRole } : {}),
        ...(status ? { status } : {}),
        ...(image ? { image } : {}),
        ...(snippet ? { snippet } : {}),
    };
}

/** What one entry a read or an answer carried says, by its kind. */
function stateRead(url: string, value: unknown, origin: string | undefined): LinkPreviewState {
    const happy = happyPreviewRead(url, value, origin);
    if (happy) return { status: "happy", preview: happy };
    const preview = previewRead(url, value);
    return preview ? { status: "ready", preview } : { status: "none" };
}

/** The agent whose conversation, message in it, or quest a link names. */
function linkAgent(url: string): string | undefined {
    return /^happy:\/\/(?:agents|quests)\/([^/?#]+)/u.exec(url)?.[1];
}

/** What the server says of a link to something the reader may not read. */
const linkLost = (url: string, preview: HappyLinkPreview): LinkPreviewState => ({
    status: "happy",
    preview: { url, type: preview.type, access: false },
});

/** The links among these that say something of an agent in `agentIds`, saying nothing any more. */
function linksLost(
    held: Iterable<readonly [string, LinkPreviewState]>,
    agentIds: ReadonlySet<string>,
): ReadonlyMap<string, LinkPreviewState> {
    const lost = new Map<string, LinkPreviewState>();
    for (const [url, state] of held) {
        const agentId = linkAgent(url);
        if (agentId === undefined || !agentIds.has(agentId)) continue;
        if (state.status === "happy" && state.preview.access)
            lost.set(url, linkLost(url, state.preview));
    }
    return lost;
}

/** Links held before the ones read longest ago are let go. */
const READS_LIMIT = 1_000;

/**
 * The link previews a connection's message reads carried, by link. A read of
 * people's messages names the previews of their links together with them, so
 * a transcript draws each card at its size in the frame that first shows it
 * instead of asking for it afterwards.
 */
export interface LinkPreviewReads {
    /** Every preview held, read longest ago first. */
    held(): Iterable<readonly [string, LinkPreviewState]>;
    /**
     * Told every batch a read carried, synchronously, before the read's
     * messages are published, so the store that follows them changes in the
     * same task as the transcript.
     */
    subscribe(listener: (previews: ReadonlyMap<string, LinkPreviewState>) => void): () => void;
}

export interface LinkPreviewReadsWriter extends LinkPreviewReads {
    /** Connection input: the `linkPreviews` one read carried, as the server wrote them. */
    previewsRead(values: unknown): void;
    /** Connection input: what these agents' conversations are called is not the reader's any more. */
    agentsLost(agentIds: ReadonlySet<string>): void;
}

/** `origin` is the server's own, where a Happy link's picture is read. */
export function linkPreviewReadsCreate(origin?: string): LinkPreviewReadsWriter {
    const held = new Map<string, LinkPreviewState>();
    const listeners = new Set<(previews: ReadonlyMap<string, LinkPreviewState>) => void>();
    return {
        agentsLost(agentIds) {
            const lost = linksLost(held, agentIds);
            if (lost.size === 0) return;
            for (const [url, state] of lost) held.set(url, state);
            for (const listener of listeners) listener(lost);
        },
        held: () => held.entries(),
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        previewsRead(values) {
            if (!Array.isArray(values) || values.length === 0) return;
            const batch = new Map<string, LinkPreviewState>();
            for (const value of values) {
                const url = object(value)?.url;
                if (typeof url !== "string" || url.length === 0) continue;
                batch.set(url, stateRead(url, value, origin));
            }
            if (batch.size === 0) return;
            for (const [url, state] of batch) {
                held.delete(url);
                held.set(url, state);
            }
            for (const url of held.keys()) {
                if (held.size <= READS_LIMIT) break;
                held.delete(url);
            }
            for (const listener of listeners) listener(batch);
        },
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
    /** The server's own origin, where a Happy link's picture is read. */
    readonly origin?: string;
    /**
     * Whether the server previews links into itself (`capabilities.happyLinkPreviews`),
     * so a `happy://` link is asked about too.
     */
    readonly happyPreviews?: () => boolean;
    /** The previews message reads carried, held as read without asking for them. */
    /** It holds what links into conversations are called that it did not before. */
    readonly agentsNamed?: () => void;
    readonly reads?: LinkPreviewReads & Partial<Pick<LinkPreviewReadsWriter, "agentsLost">>;
}): LinkPreviewsStore & {
    readonly taskArtifacts: TaskArtifactHolder;
    /** Some conversations may be another's alone now: asks about the links into them again. */
    agentsReread(): void;
} {
    let snapshot: LinkPreviewsSnapshot = new Map();
    const observers = new Set<() => void>();
    /* When each link that failed did, and whether its one retry is spent. */
    const failures = new Map<string, { readonly at: number; readonly retried: boolean }>();
    const controller = new AbortController();
    let disposed = false;
    const losses = taskArtifactLossesCreate();
    let rereading = false;
    let rereadAgain = false;

    const publish = (url: string, state: LinkPreviewState) => {
        if (disposed) return;
        const known = snapshot.get(url);
        if (known !== undefined && JSON.stringify(known) === JSON.stringify(state)) return;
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
        if (state.status === "happy") input.agentsNamed?.();
    };
    /** `strict` lets go of what it says of a conversation when it gives no answer. */
    const load = (url: string, retried: boolean, strict = false): Promise<void> => {
        const mark = losses.mark();
        return input
            .request(
                "GET",
                `v0/link-previews?url=${encodeURIComponent(url)}`,
                undefined,
                undefined,
                controller.signal,
            )
            .then(
                (value) => {
                    const agentId = linkAgent(url);
                    if (agentId !== undefined && losses.outdated(mark))
                        return load(url, retried, strict);
                    failures.delete(url);
                    const state = stateRead(url, value, input.origin);
                    // Written while its conversation was still the reader's to see.
                    const late = agentId !== undefined && losses.since(mark, agentId);
                    publish(
                        url,
                        late && state.status === "happy" ? linkLost(url, state.preview) : state,
                    );
                },
                () => {
                    const held = snapshot.get(url);
                    if (strict && held?.status === "happy" && !disposed)
                        publish(url, linkLost(url, held.preview));
                    // A message read may have brought it meanwhile; that stands.
                    if (held?.status !== "loading") return;
                    // Quietly nothing: the card is an extra, never an error.
                    failures.set(url, { at: Date.now(), retried });
                    publish(url, { status: "none" });
                },
            );
    };
    /* What a read carried is taken at once, even for a link being asked about:
       its card is drawn now, and the answer on its way says the same. */
    const readsTake = (previews: Iterable<readonly [string, LinkPreviewState]>): boolean => {
        let next: Map<string, LinkPreviewState> | undefined;
        for (const [url, state] of previews) {
            const held = (next ?? snapshot).get(url);
            if (held !== undefined && JSON.stringify(held) === JSON.stringify(state)) continue;
            next ??= new Map(snapshot);
            next.delete(url);
            next.set(url, state);
            failures.delete(url);
        }
        if (next === undefined) return false;
        snapshot = next;
        input.agentsNamed?.();
        return true;
    };
    if (input.reads) readsTake(input.reads.held());
    const readsUnsubscribe = input.reads?.subscribe((previews) => {
        if (disposed || !readsTake(previews)) return;
        for (const observer of observers) observer();
    });
    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            observers.add(listener);
            return () => observers.delete(listener);
        },
        previewRequest(url) {
            if (disposed) return;
            if (!webUrl(url) && !(url.startsWith("happy://") && input.happyPreviews?.() === true))
                return;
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
            void load(url, retried);
        },
        agentsReread() {
            if (disposed || rereading) {
                rereadAgain = true;
                return;
            }
            rereading = true;
            void (async () => {
                do {
                    rereadAgain = false;
                    for (const [url, state] of snapshot) {
                        if (disposed) return;
                        if (state.status === "happy" && linkAgent(url) !== undefined)
                            await load(url, true);
                    }
                } while (rereadAgain);
            })().finally(() => {
                rereading = false;
            });
        },
        taskArtifacts: {
            *named() {
                for (const [url, state] of snapshot) {
                    const agentId = linkAgent(url);
                    if (agentId !== undefined && state.status === "happy" && state.preview.access)
                        yield agentId;
                }
            },
            judged(verdicts) {
                const gone = new Set(taskArtifactsGone(verdicts));
                if (disposed || gone.size === 0) return;
                for (const agentId of gone) losses.lost(agentId);
                input.reads?.agentsLost?.(gone);
                if (!readsTake(linksLost(snapshot, gone))) return;
                for (const observer of observers) observer();
            },
            withheld(agentIds) {
                if (disposed) return;
                void (async () => {
                    for (const [url, state] of snapshot) {
                        if (disposed) return;
                        const agentId = linkAgent(url);
                        if (
                            agentId !== undefined &&
                            agentIds.has(agentId) &&
                            state.status === "happy" &&
                            state.preview.access
                        )
                            await load(url, true, true);
                    }
                })();
            },
            returned(agentIds) {
                if (disposed) return;
                for (const [url, state] of snapshot) {
                    const agentId = linkAgent(url);
                    if (
                        agentId !== undefined &&
                        agentIds.has(agentId) &&
                        state.status === "happy" &&
                        !state.preview.access
                    )
                        void load(url, true);
                }
            },
        },
        [Symbol.dispose]() {
            disposed = true;
            readsUnsubscribe?.();
            controller.abort();
            observers.clear();
        },
    };
}
