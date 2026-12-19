import { catalogLoaders, en, type Catalog } from "./catalog/index.js";
import { localeFormatTag, localeTag, type Locale } from "./locales.js";
import type { Messages } from "./message.js";

/**
 * The window's one active language. Everything that shows words reads it:
 * `t()` for the catalog and `formatLocale()` for every `Intl` formatter.
 *
 * It is module state rather than React context on purpose. Words are read in
 * components, in presentation helpers and in store-facing projections alike,
 * and one source keeps them from ever disagreeing. Because it is read outside
 * React, a language change must be a lifetime boundary for the tree that
 * shows it: the host remounts its root keyed by `localeCurrent()`, so no
 * memoized render keeps the old words.
 *
 * English is built in. Every other catalog is a separate chunk, loaded by
 * `localeLoad` before `localeActivate` switches to it.
 */

type Listener = () => void;

const loaded = new Map<Locale, unknown>([["en", en]]);
const compiled = new Map<Locale, Messages<Catalog>>();
const listeners = new Set<Listener>();
let current: Locale = "en";
let formatTag = "en";

/** The active language. */
export function localeCurrent(): Locale {
    return current;
}

/** The BCP 47 tag every `Intl` formatter of the window uses. */
export function formatLocale(): string {
    return formatTag;
}

/** Notifies when the active language changes. */
export function localeSubscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Loads a language's catalog; resolves at once for one already loaded. */
export async function localeLoad(locale: Locale): Promise<void> {
    if (loaded.has(locale)) return;
    const catalog = await catalogLoaders[locale]();
    loaded.set(locale, catalog);
}

/**
 * Switches the window to a loaded language. `languages` are the person's
 * preferred languages, which pick the regional variant dates and numbers are
 * formatted in. A language not yet loaded reads as English until it is.
 */
export function localeActivate(locale: Locale, languages: readonly string[] = []): void {
    const next = loaded.has(locale) ? locale : "en";
    const nextTag = next === locale ? localeFormatTag(next, languages) : localeTag("en");
    if (next === current && nextTag === formatTag) return;
    current = next;
    formatTag = nextTag;
    for (const listener of listeners) listener();
}

/** The active language's messages. Call it where words are shown, never at module scope. */
export function t(): Messages<Catalog> {
    let messages = compiled.get(current);
    if (messages === undefined) {
        messages = compile(en, loaded.get(current) ?? en, localeTag(current)) as Messages<Catalog>;
        compiled.set(current, messages);
    }
    return messages;
}

type Params = { readonly [name: string]: string | number };

const numberFormats = new Map<string, Intl.NumberFormat>();
const pluralRules = new Map<string, Intl.PluralRules>();

function interpolate(text: string, params: Params): string {
    return text.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
        const value = params[name];
        if (value === undefined) return match;
        if (typeof value === "string") return value;
        let format = numberFormats.get(formatTag);
        if (format === undefined) {
            format = new Intl.NumberFormat(formatTag);
            numberFormats.set(formatTag, format);
        }
        return format.format(value);
    });
}

function pluralCategory(tag: string, count: number): Intl.LDMLPluralRule {
    let rules = pluralRules.get(tag);
    if (rules === undefined) {
        rules = new Intl.PluralRules(tag);
        pluralRules.set(tag, rules);
    }
    return rules.select(count);
}

/**
 * Turns a catalog into what code reads, walking English so a message the
 * translation lacks at runtime (which its types forbid) still reads in English.
 */
function compile(source: unknown, translated: unknown, tag: string): unknown {
    const value = translated ?? source;
    if (typeof source === "string") {
        const text = typeof value === "string" ? value : source;
        return /\{[A-Za-z0-9_]+\}/.test(text)
            ? (params: Params) => interpolate(text, params)
            : text;
    }
    if (typeof source !== "object" || source === null) return source;
    if ("$plural" in source) {
        const forms = (
            typeof value === "object" && value !== null && "$plural" in value ? value : source
        ).$plural as { readonly [category: string]: string };
        const formsTag = value === source ? "en" : tag;
        return (params: Params) => {
            const count = Number(params.count);
            const form = forms[pluralCategory(formsTag, count)] ?? forms.other ?? "";
            return interpolate(form, params);
        };
    }
    if ("$select" in source) {
        const chosen = (
            typeof value === "object" && value !== null && "$select" in value ? value : source
        ) as { readonly $select: string; readonly cases: { readonly [key: string]: string } };
        return (params: Params) => {
            const key = String(params[chosen.$select]);
            return interpolate(chosen.cases[key] ?? chosen.cases.other ?? key, params);
        };
    }
    const result: { [key: string]: unknown } = {};
    const translatedObject = (typeof value === "object" && value !== null ? value : {}) as {
        readonly [key: string]: unknown;
    };
    for (const [key, child] of Object.entries(source)) {
        result[key] = compile(child, translatedObject[key], tag);
    }
    return result;
}
