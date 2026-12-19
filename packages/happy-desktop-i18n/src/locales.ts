/**
 * The languages Happy Desktop speaks: the same ten as the Happy phone apps.
 * English is the source every other catalog is checked against.
 */
export const LOCALES = [
    "en",
    "ru",
    "pl",
    "es",
    "it",
    "pt",
    "ca",
    "zh-Hans",
    "zh-Hant",
    "ja",
] as const;

export type Locale = (typeof LOCALES)[number];

/**
 * The CLDR cardinal plural categories each language distinguishes, as
 * `Intl.PluralRules(locale).resolvedOptions().pluralCategories` reports them.
 * A plural message in a catalog must give exactly these forms.
 */
export interface LocalePluralCategories {
    en: "one" | "other";
    ru: "one" | "few" | "many" | "other";
    pl: "one" | "few" | "many" | "other";
    es: "one" | "many" | "other";
    it: "one" | "many" | "other";
    pt: "one" | "many" | "other";
    ca: "one" | "many" | "other";
    "zh-Hans": "other";
    "zh-Hant": "other";
    ja: "other";
}

/** Every language by its own name, as a language picker lists it. */
export const LOCALE_NATIVE_NAMES: { readonly [L in Locale]: string } = {
    en: "English",
    ru: "Русский",
    pl: "Polski",
    es: "Español",
    it: "Italiano",
    pt: "Português",
    ca: "Català",
    "zh-Hans": "简体中文",
    "zh-Hant": "繁體中文",
    ja: "日本語",
};

/** The BCP 47 tag `Intl` formats a language with when nothing more regional is known. */
const LOCALE_TAGS: { readonly [L in Locale]: string } = {
    en: "en",
    ru: "ru",
    pl: "pl",
    es: "es",
    it: "it",
    pt: "pt",
    ca: "ca",
    "zh-Hans": "zh-Hans",
    "zh-Hant": "zh-Hant",
    ja: "ja",
};

export function localeTag(locale: Locale): string {
    return LOCALE_TAGS[locale];
}

export function localeIs(value: unknown): value is Locale {
    return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * The catalog one BCP 47 tag reads in, or undefined when Happy does not speak
 * its language. Chinese is split by script: Taiwan, Hong Kong and Macau, or an
 * explicit `Hant`, read Traditional; every other Chinese reads Simplified.
 */
export function localeOfTag(tag: string): Locale | undefined {
    let parts: Intl.Locale;
    try {
        parts = new Intl.Locale(tag);
    } catch {
        return undefined;
    }
    const language = parts.language.toLowerCase();
    if (language === "zh") {
        const script = parts.maximize().script;
        return script === "Hant" ? "zh-Hant" : "zh-Hans";
    }
    return localeIs(language) ? language : undefined;
}

/**
 * The nearest of the ten to a person's preferred languages, in their order of
 * preference, else English.
 */
export function localeMatch(languages: readonly string[]): Locale {
    for (const tag of languages) {
        const locale = localeOfTag(tag);
        if (locale !== undefined) return locale;
    }
    return "en";
}

/**
 * The tag `Intl` formats with for a chosen language: the person's own regional
 * variant of it when their system prefers one (English chosen on an `en-GB`
 * system keeps day-month dates and a 24-hour clock), else the language's tag.
 */
export function localeFormatTag(locale: Locale, languages: readonly string[]): string {
    for (const tag of languages) {
        if (localeOfTag(tag) !== locale) continue;
        try {
            return new Intl.Locale(tag).toString();
        } catch {
            break;
        }
    }
    return localeTag(locale);
}
