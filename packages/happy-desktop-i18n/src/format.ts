import { formatLocale, t } from "./runtime.js";

/**
 * Every date, time, number and list the app shows, formatted in the window's
 * language (`formatLocale()`). UI code formats through these, or passes
 * `formatLocale()` to `Intl` itself, and never names a locale of its own.
 * Fixed machine formats (ISO dates, file names, logs) do not use `Intl` at all.
 *
 * Formatters are cached by locale and options, so calling these in render is cheap.
 */

const cache = new Map<string, unknown>();

function cached<T>(kind: string, options: object | undefined, create: (locale: string) => T): T {
    const locale = formatLocale();
    const key = `${kind}\u0000${locale}\u0000${options === undefined ? "" : JSON.stringify(options)}`;
    let value = cache.get(key) as T | undefined;
    if (value === undefined) {
        value = create(locale);
        cache.set(key, value);
    }
    return value;
}

export function numberFormat(options?: Intl.NumberFormatOptions): Intl.NumberFormat {
    return cached("number", options, (locale) => new Intl.NumberFormat(locale, options));
}

export function dateTimeFormat(options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    return cached("date", options, (locale) => new Intl.DateTimeFormat(locale, options));
}

export function relativeTimeFormat(
    options?: Intl.RelativeTimeFormatOptions,
): Intl.RelativeTimeFormat {
    return cached("relative", options, (locale) => new Intl.RelativeTimeFormat(locale, options));
}

export function listFormat(options?: Intl.ListFormatOptions): Intl.ListFormat {
    return cached("list", options, (locale) => new Intl.ListFormat(locale, options));
}

export function collator(options?: Intl.CollatorOptions): Intl.Collator {
    return cached("collator", options, (locale) => new Intl.Collator(locale, options));
}

/** "1,234" / "1 234" / "1.234". */
export function formatNumber(value: number | bigint, options?: Intl.NumberFormatOptions): string {
    return numberFormat(options).format(value);
}

/** "1.2K" / "1,2 тыс." */
export function formatCompactNumber(value: number, maximumFractionDigits = 1): string {
    return numberFormat({ notation: "compact", maximumFractionDigits }).format(value);
}

/** A ratio as a percentage: 0.42 is "42%" / "42 %". */
export function formatPercent(ratio: number, maximumFractionDigits = 0): string {
    return numberFormat({ style: "percent", maximumFractionDigits }).format(ratio);
}

/** An amount of money: `formatCurrency(12.5, "USD")` is "$12.50" / "12,50 $". */
export function formatCurrency(
    amount: number,
    currency: string,
    options?: Omit<Intl.NumberFormatOptions, "style" | "currency">,
): string {
    return numberFormat({ ...options, style: "currency", currency }).format(amount);
}

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"] as const;

/**
 * A size in bytes with the largest unit that keeps it at least 1: "512 B",
 * "1.5 MB", "1,5 МБ". `base` is 1024 by default, as file sizes are counted.
 */
export function formatBytes(
    bytes: number,
    options: { readonly base?: 1000 | 1024; readonly maximumFractionDigits?: number } = {},
): string {
    const base = options.base ?? 1024;
    let index = 0;
    let value = Math.abs(bytes);
    while (value >= base && index < BYTE_UNITS.length - 1) {
        value /= base;
        index += 1;
    }
    return numberFormat({
        style: "unit",
        unit: BYTE_UNITS[index],
        unitDisplay: "short",
        maximumFractionDigits: options.maximumFractionDigits ?? (index === 0 ? 0 : 1),
    }).format(Math.sign(bytes) * value);
}

/** A date or time with explicit fields: `formatDate(at, { month: "short", day: "numeric" })`. */
export function formatDate(at: number | Date, options: Intl.DateTimeFormatOptions): string {
    return dateTimeFormat(options).format(at);
}

/** The wall-clock time: "3:40 PM" / "15:40". */
export function formatTime(at: number | Date, options?: Intl.DateTimeFormatOptions): string {
    return dateTimeFormat(options ?? { hour: "numeric", minute: "2-digit" }).format(at);
}

/** "in 3 days" / "5 minutes ago" / "yesterday" (`numeric: "auto"` by default). */
export function formatRelativeTime(
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options: Intl.RelativeTimeFormatOptions = { numeric: "auto" },
): string {
    return relativeTimeFormat(options).format(value, unit);
}

/** "a, b, and c" / "a, b и c"; `type: "disjunction"` for "or". */
export function formatList(items: readonly string[], options?: Intl.ListFormatOptions): string {
    return listFormat(options).format(items);
}

/** Compares two strings as the window's language sorts them. */
export function compareText(a: string, b: string, options?: Intl.CollatorOptions): number {
    return collator(options).compare(a, b);
}

/** Show the same per-minute quote in Voice settings and after a rate change. */
export function voiceRateText(pricePerMinuteMicros: number): string {
    const price = formatNumber(pricePerMinuteMicros / 1_000_000, {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 6,
    });
    return t().conversation.call.voiceRate({ price });
}
