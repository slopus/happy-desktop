import { generateKeyBetween } from "./fractionalIndexing.js";
import { orderKeyDecimalBetween } from "./orderKeyDecimal.js";

/**
 * The key between two neighbours, or the lower one when they share a key and nothing fits.
 *
 * A Happy Agent mints decimal keys, which the decimal port matches exactly; a
 * Happy Cloud server mints base-62 keys (`a0`), where the decimal port returns
 * `"undefined…"` keys that sort every moved row last.
 */
export function orderKeyBetween(before: string | null, after: string | null): string {
    try {
        if (!keyDecimal(before) || !keyDecimal(after)) return generateKeyBetween(before, after);
        return orderKeyDecimalBetween(before, after);
    } catch {
        return before ?? after ?? orderKeyDecimalBetween(null, null);
    }
}

function keyDecimal(key: string | null): boolean {
    return key === null || /^[0-9]+$/u.test(key);
}
