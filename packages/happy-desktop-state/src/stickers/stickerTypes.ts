import type { ConversationSticker } from "../conversation/conversationEntry.js";
import type { UserError } from "../types.js";

declare const happyAgentStickerIdBrand: unique symbol;
declare const happyAgentStickerPackIdBrand: unique symbol;

/** A sticker's id, as the server minted it. */
export type HappyAgentStickerId = string & { readonly [happyAgentStickerIdBrand]: true };
/** A sticker pack's id, as the server minted it. */
export type HappyAgentStickerPackId = string & { readonly [happyAgentStickerPackIdBrand]: true };

/** The picture of a sticker, as the server measured it. */
export interface HappyAgentStickerImage {
    /** Lowercase hexadecimal SHA-256 of its bytes. */
    readonly digest: string;
    /** Its bytes on this connection's authenticated origin; the same digest is always the same bytes. */
    readonly url: string;
    readonly width: number;
    readonly height: number;
    readonly thumbhash: string;
    readonly size: number;
    readonly animated: boolean;
}

/** A sticker the reader may send (happy-cluster, `docs/stickers.md`). */
export interface HappyAgentSticker {
    readonly id: HappyAgentStickerId;
    /** The pack it is in, when the server names it. */
    readonly packId?: HappyAgentStickerPackId;
    /** The emoji it stands for, its main one first. */
    readonly emoji: readonly string[];
    /** What it shows and means. */
    readonly description: string;
    readonly image: HappyAgentStickerImage;
}

/** `personal` is the reader's own, `catalog` one published to every server. */
export type HappyAgentStickerPackKind = "personal" | "catalog";

export interface HappyAgentStickerPack {
    readonly id: HappyAgentStickerPackId;
    readonly kind: HappyAgentStickerPackKind;
    readonly title: string;
    /** Who made it, as they asked to be named; absent when the server names nobody. */
    readonly authorName?: string;
    /** It is one of the packs in the reader's picker. */
    readonly added: boolean;
    readonly stickers: readonly HappyAgentSticker[];
}

/**
 * Whether this server keeps stickers: not known until it has said what it can
 * do, and `unsupported` for one whose health does not say `capabilities.stickers`.
 */
export type HappyAgentStickersAvailability = "unknown" | "available" | "unsupported";

/** One pack asked for by id, for the page a sent sticker opens. */
export type HappyAgentStickerPackRead =
    | { readonly status: "loading" }
    | { readonly status: "ready"; readonly pack: HappyAgentStickerPack }
    /** Taken down, or not the reader's to see. */
    | { readonly status: "missing" }
    | { readonly status: "failed"; readonly error: UserError };

/** Everything the picker offers, followed while anything subscribes. */
export interface HappyAgentStickersSnapshot {
    readonly availability: HappyAgentStickersAvailability;
    /**
     * Whether there is any sticker here for the reader: the server's own word,
     * never worked out from the lists. Until the first read answers it is what
     * the server said last time, and `false` when nothing was kept. Where it is
     * `false` stickers are offered nowhere; a sent one still opens its pack.
     */
    readonly available: boolean;
    /** The reader's packs in their own order. */
    readonly packs: readonly HappyAgentStickerPack[];
    /** What the reader sent, the last one first. */
    readonly recent: readonly HappyAgentSticker[];
    /** What was sent where every member can read it, the last one first. */
    readonly serverRecent: readonly HappyAgentSticker[];
    /** The first read has not answered yet. */
    readonly loading: boolean;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
    /** The pack whose page is open, and what is known of it; `null` when none is. */
    readonly openPack: {
        readonly id: HappyAgentStickerPackId;
        readonly read: HappyAgentStickerPackRead;
    } | null;
}

/**
 * The reader's stickers. The constructor opens nothing; the first subscriber
 * reads them and follows `stickers.updated` and `stickers.recents.updated`.
 * Nothing here changes a pack: that is the Chief of Staff's own tools.
 */
export interface HappyAgentStickersStore {
    get(): HappyAgentStickersSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens a pack's read-only page: one already held at once, any other read by id. */
    packOpen(id: HappyAgentStickerPackId): void;
    packClose(): void;
}

/**
 * Where the server's last `available` is kept, so a window that opens offers
 * stickers, or none, before its first read has answered. The host supplies the
 * storage; without it nothing is kept.
 */
export interface HappyAgentStickersAvailablePersistence {
    read(): boolean | undefined;
    write(available: boolean): void;
}

/** One server's stickers. The store is materialized on first access. */
export interface HappyAgentStickers {
    /** Whether the server keeps stickers, as its health last said; read without following anything. */
    availability(): HappyAgentStickersAvailability;
    list(): HappyAgentStickersStore;
    /** Reads them again if anyone follows them: the server refused one they still list. */
    refresh(): void;
    [Symbol.dispose](): void;
}

/** What marks a message's picture as this sticker, for the copy shown before the server's own. */
export function happyAgentStickerMark(sticker: HappyAgentSticker): ConversationSticker {
    return {
        digest: sticker.image.digest,
        description: sticker.description,
        emoji: sticker.emoji,
        animated: sticker.image.animated,
        stickerId: sticker.id,
    };
}
