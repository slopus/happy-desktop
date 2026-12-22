import type { HappyAgentSticker, HappyAgentStickerPack } from "happy-desktop-state";

/* Built from text: the type checker reads this flag only in a later target than the app's. */
const EMOJI = new RegExp("^\\p{RGI_Emoji}$", "v");

/** An emoji without the marks that only choose how it is drawn: its colour form and skin tone. */
function emojiPlain(emoji: string): string {
    return emoji.replace(/\u{FE0E}|\u{FE0F}|\p{Emoji_Modifier}/gu, "");
}

/** The one emoji a text is and nothing else, or undefined. */
export function stickerEmojiOf(text: string): string | undefined {
    const trimmed = text.trim();
    if (trimmed.length === 0 || trimmed.length > 32) return undefined;
    // Typed without its colour form, as some keyboards do, it is the same emoji.
    return EMOJI.test(trimmed) || EMOJI.test(`${trimmed}\u{FE0F}`) ? trimmed : undefined;
}

/**
 * The stickers a search finds, each once, in the packs' own order: those that
 * stand for an emoji, or whose description or pack's title holds every word.
 */
export function stickersFind(
    packs: readonly HappyAgentStickerPack[],
    query: string,
): readonly HappyAgentSticker[] {
    const emoji = stickerEmojiOf(query);
    const plain = emoji === undefined ? undefined : emojiPlain(emoji);
    const words = query.trim().toLowerCase().split(/\s+/u).filter(Boolean);
    if (words.length === 0) return [];
    const found = new Map<string, HappyAgentSticker>();
    for (const pack of packs) {
        const title = pack.title.toLowerCase();
        for (const sticker of pack.stickers) {
            const text = `${title} ${sticker.description.toLowerCase()}`;
            const matches =
                plain === undefined
                    ? words.every((word) => text.includes(word))
                    : sticker.emoji.some((held) => emojiPlain(held) === plain);
            // The same picture in two packs is offered once.
            if (matches && !found.has(sticker.image.digest))
                found.set(sticker.image.digest, sticker);
        }
    }
    return [...found.values()];
}
