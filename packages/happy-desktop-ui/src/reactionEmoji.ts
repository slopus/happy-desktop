import type { EmojiItem } from "./EmojiPicker";

/** Every emoji a reaction can be, in the picker's order, searchable by name and keyword. */
export interface ReactionEmojiCatalog {
    readonly items: readonly EmojiItem[];
    /** The items whose name or a keyword contains every word of the query, in catalog order. */
    search(query: string): readonly EmojiItem[];
}

/** The reactions offered first, before any search. */
export const REACTION_EMOJI_QUICK: readonly string[] = [
    "👍",
    "❤️",
    "😂",
    "🎉",
    "👀",
    "🙏",
    "✅",
    "🔥",
];

let catalog: Promise<ReactionEmojiCatalog> | undefined;

/**
 * The catalog, read once on first use: the Unicode set's data is large, so it
 * is its own chunk, fetched when a picker first opens rather than at start.
 * Each item's ID is the emoji itself, which is what a reaction carries.
 */
export function reactionEmojiCatalog(): Promise<ReactionEmojiCatalog> {
    catalog ??= import("@emoji-mart/data").then((module) => {
        const data = module.default as import("@emoji-mart/data").EmojiMartData;
        const items: EmojiItem[] = [];
        const words: string[] = [];
        for (const category of data.categories)
            for (const id of category.emojis) {
                const emoji = data.emojis[id];
                const native = emoji?.skins[0]?.native;
                if (emoji === undefined || native === undefined) continue;
                items.push({ id: native, char: native, name: emoji.name });
                words.push([emoji.name, id, ...emoji.keywords].join(" ").toLowerCase());
            }
        return {
            items,
            search(query) {
                const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
                if (terms.length === 0) return items;
                return items.filter((_item, index) =>
                    terms.every((term) => words[index]!.includes(term)),
                );
            },
        };
    });
    return catalog;
}
