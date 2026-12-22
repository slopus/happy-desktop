import type { FileBlock } from "happy-desktop-client";
import { t } from "happy-desktop-i18n";

import type { ConversationSticker } from "../conversation/conversationEntry.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type {
    HappyAgentSticker,
    HappyAgentStickerId,
    HappyAgentStickerPack,
    HappyAgentStickerPackId,
} from "./stickerTypes.js";

/*
 * Stickers (happy-cluster, `docs/stickers.md`): this file is the one place the
 * wire shape of `/v0/stickers` and of a picture's `sticker` mark is read.
 */

/** The SSE events about stickers. Hints: the reader's stickers are read again. */
export const HAPPY_AGENT_STICKER_EVENTS = ["stickers.updated", "stickers.recents.updated"] as const;

/** The address of a sticker's bytes, by digest, for one the reader may use. */
export function happyAgentStickerImagePath(digest: string): string {
    return `v0/stickers/images/${encodeURIComponent(digest)}`;
}

/** Why the server refused a sticker, by its own name for it. */
export type StickerRefusal = "sticker_alone" | "sticker_not_found" | "sticker_changed";

/** The refusal about a sticker an error is, from either of the connection's transports. */
export function stickerRefusalOf(error: unknown): StickerRefusal | undefined {
    const code = recordOf(error)?.code;
    return code === "sticker_alone" || code === "sticker_not_found" || code === "sticker_changed"
        ? code
        : undefined;
}

/** What the reader is told of a sticker that was not sent. */
export function stickerRefusalMessage(code: string | undefined): string {
    const words = t().conversation.stickers;
    return code === "sticker_not_found" ? words.gone : words.notSent;
}

const recordOf = (value: unknown): Record<string, unknown> | undefined =>
    typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
const isId = (value: unknown): value is string =>
    typeof value === "string" && value.length > 0 && value.length <= 128;
const isSize = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 1;
const emojiRead = (value: unknown): readonly string[] =>
    Array.isArray(value)
        ? value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0)
        : [];

/**
 * The `file` block the server resolves a sticker being sent to, for the row
 * drawn until its message arrives.
 */
export function stickerEchoBlock(sticker: HappyAgentSticker): FileBlock {
    const { image } = sticker;
    return {
        type: "file",
        attachment: image.digest,
        name: "sticker.webp",
        mimeType: "image/webp",
        size: image.size,
        kind: "image",
        width: image.width,
        height: image.height,
        thumbhash: image.thumbhash,
        ...(image.animated ? { animated: true as const } : {}),
        sticker: {
            description: sticker.description,
            emoji: [...sticker.emoji],
            stickerId: sticker.id,
        },
    };
}

/** The bare hexadecimal digest, however the route that gave it writes one. */
export function happyAgentStickerDigestOf(digest: string): string {
    return digest.startsWith("sha256:") ? digest.slice("sha256:".length) : digest;
}

/** What a picture's `sticker` mark says, or undefined when the picture is not a sticker. */
export function conversationStickerRead(
    value: unknown,
    picture: { readonly digest: string; readonly animated: boolean },
): ConversationSticker | undefined {
    const mark = recordOf(value);
    if (!mark || typeof mark.description !== "string") return undefined;
    return {
        digest: happyAgentStickerDigestOf(picture.digest),
        description: mark.description,
        emoji: emojiRead(mark.emoji),
        animated: picture.animated,
        ...(isId(mark.stickerId) ? { stickerId: mark.stickerId } : {}),
        ...(isId(mark.packId) ? { packId: mark.packId } : {}),
    };
}

function stickerRead(value: unknown, base: string): HappyAgentSticker | undefined {
    const sticker = recordOf(value);
    const image = recordOf(sticker?.image);
    if (
        !sticker ||
        !image ||
        !isId(sticker.id) ||
        typeof sticker.description !== "string" ||
        typeof image.digest !== "string" ||
        !isSize(image.width) ||
        !isSize(image.height)
    )
        return undefined;
    return {
        id: sticker.id as HappyAgentStickerId,
        ...(isId(sticker.packId) ? { packId: sticker.packId as HappyAgentStickerPackId } : {}),
        emoji: emojiRead(sticker.emoji),
        description: sticker.description,
        image: {
            digest: happyAgentStickerDigestOf(image.digest),
            url: `${base}/${happyAgentStickerImagePath(image.digest)}`,
            width: image.width,
            height: image.height,
            thumbhash: typeof image.thumbhash === "string" ? image.thumbhash : "",
            size: typeof image.size === "number" ? image.size : 0,
            animated: image.animated === true,
        },
    };
}

/** One the window cannot read is left out rather than failing the list. */
function stickersRead(value: unknown, base: string): readonly HappyAgentSticker[] {
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    return value.flatMap((entry) => {
        const sticker = stickerRead(entry, base);
        if (!sticker || seen.has(sticker.id)) return [];
        seen.add(sticker.id);
        return [sticker];
    });
}

function packRead(value: unknown, base: string): HappyAgentStickerPack | undefined {
    const pack = recordOf(value);
    if (
        !pack ||
        !isId(pack.id) ||
        typeof pack.title !== "string" ||
        (pack.kind !== "personal" && pack.kind !== "catalog")
    )
        return undefined;
    return {
        id: pack.id as HappyAgentStickerPackId,
        kind: pack.kind,
        title: pack.title,
        ...(typeof pack.authorName === "string" && pack.authorName.length > 0
            ? { authorName: pack.authorName }
            : {}),
        added: pack.added === true,
        stickers: stickersRead(pack.stickers, base),
    };
}

/** The picker in one read. */
export interface HappyAgentStickersList {
    /** Whether the server has any sticker for the reader, in its own word. */
    readonly available: boolean;
    readonly packs: readonly HappyAgentStickerPack[];
    readonly recent: readonly HappyAgentSticker[];
    readonly serverRecent: readonly HappyAgentSticker[];
}

/** The sticker routes over a connection's own, already authenticated transport. */
export interface HappyAgentStickersApi {
    /** `GET /v0/stickers` */
    list(signal: AbortSignal): Promise<HappyAgentStickersList>;
    /** `GET /v0/stickers/packs/:id`, or `null` when it is gone or not the reader's to see. */
    pack(id: HappyAgentStickerPackId, signal: AbortSignal): Promise<HappyAgentStickerPack | null>;
}

export function happyAgentStickersApiCreate(
    request: HappyCloudRequest,
    /** The server's public address, which stickers' pictures are read from. */
    endpoint: string,
): HappyAgentStickersApi {
    const base = endpoint.replace(/\/$/u, "");
    return {
        async list(signal) {
            const answer = recordOf(
                await request("GET", "v0/stickers", undefined, undefined, signal),
            );
            if (!answer || !Array.isArray(answer.packs))
                throw new Error("Happy Cloud answered without the stickers.");
            return {
                available: answer.available === true,
                packs: answer.packs.flatMap((entry) => packRead(entry, base) ?? []),
                recent: stickersRead(answer.recent, base),
                serverRecent: stickersRead(answer.serverRecent, base),
            };
        },
        async pack(id, signal) {
            try {
                const answer = await request(
                    "GET",
                    `v0/stickers/packs/${encodeURIComponent(id)}`,
                    undefined,
                    undefined,
                    signal,
                );
                const pack = packRead(recordOf(answer)?.pack, base);
                if (!pack) throw new Error("Happy Cloud answered without the sticker pack.");
                return pack;
            } catch (error) {
                if (
                    error instanceof HappyCloudRequestRefusal &&
                    (error.status === 403 || error.status === 404 || error.status === 410)
                )
                    return null;
                throw error;
            }
        },
    };
}
