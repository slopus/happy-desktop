import { formatNumber, t } from "happy-desktop-i18n";

/**
 * A size already divided down to its unit, 1024-based: `unit` 0 is bytes, 1
 * kilobytes, up to 5 for petabytes. The number is in the window's language,
 * the unit in its words ("2 KB", "1,5 МБ").
 */
export function surfaceSizeText(value: number, unit: number, maximumFractionDigits = 1): string {
    const words = t().surfaces.size;
    // Grouped only from five digits on, so "1024 KB" reads as it always has.
    const size = formatNumber(value, { maximumFractionDigits, useGrouping: value >= 10_000 });
    switch (unit) {
        case 0:
            return words.bytes({ size });
        case 1:
            return words.kilobytes({ size });
        case 2:
            return words.megabytes({ size });
        case 3:
            return words.gigabytes({ size });
        case 4:
            return words.terabytes({ size });
        default:
            return words.petabytes({ size });
    }
}
