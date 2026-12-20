import { formatNumber } from "happy-desktop-i18n";
import { surfaceSizeText } from "./surfaceSizeText";

export function systemMonitorBytes(value: number | null): string {
    if (value === null) return "—";
    if (value === 0) return surfaceSizeText(0, 0);
    const index = Math.min(5, Math.max(0, Math.floor(Math.log(value) / Math.log(1024))));
    return surfaceSizeText(value / 1024 ** index, index, index === 0 ? 0 : 1);
}
export const systemMonitorPercent = (value: number | null) =>
    value === null
        ? "—"
        : formatNumber(value / 100, {
              style: "percent",
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
          });
export const systemMonitorRatio = (used: number, total: number) =>
    total > 0 ? (used / total) * 100 : 0;
