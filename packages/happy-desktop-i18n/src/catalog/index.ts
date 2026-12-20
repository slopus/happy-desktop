import type { Locale } from "../locales.js";
import type { Translation } from "../message.js";
import en from "./en/index.js";

export { en };

/** The English catalog's shape, which every language's messages follow. */
export type Catalog = typeof en;

/** A language's whole catalog: every namespace, each checked against English for that language. */
export type CatalogTranslation<L extends Locale> = {
    readonly [K in keyof Catalog]: Translation<L>;
};

/**
 * Each language as its own chunk, so a window carries only the one it reads.
 * English is built in.
 */
export const catalogLoaders: { readonly [L in Locale]: () => Promise<unknown> } = {
    en: async () => en,
    de: async () => (await import("./de/index.js")).default,
    fr: async () => (await import("./fr/index.js")).default,
    ko: async () => (await import("./ko/index.js")).default,
    ru: async () => (await import("./ru/index.js")).default,
    pl: async () => (await import("./pl/index.js")).default,
    es: async () => (await import("./es/index.js")).default,
    it: async () => (await import("./it/index.js")).default,
    pt: async () => (await import("./pt/index.js")).default,
    ca: async () => (await import("./ca/index.js")).default,
    "zh-Hans": async () => (await import("./zh-Hans/index.js")).default,
    "zh-Hant": async () => (await import("./zh-Hant/index.js")).default,
    ja: async () => (await import("./ja/index.js")).default,
};
