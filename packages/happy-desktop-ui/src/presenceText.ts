import { t } from "happy-desktop-i18n";
import type { HappyUserPresence } from "happy-desktop-state";
import { localClockTime, localDaysFrom, localShortDate, type LocalTimeZone } from "./localTime";

/**
 * When someone was last online, as a chat's title and a profile say it: just
 * now, minutes ago within the hour, the time today and yesterday, and the date
 * before that.
 */
export function lastSeenText(at: number, now: number, zone: LocalTimeZone = {}): string {
    const words = t().shell.presence;
    const minutes = Math.floor(Math.max(0, now - at) / 60_000);
    if (minutes < 1) return words.lastSeenNow;
    if (minutes < 60) return words.lastSeenMinutes({ count: minutes });
    const days = localDaysFrom(now, at, zone);
    if (days === 0) return words.lastSeenAt({ time: localClockTime(at, zone) });
    if (days === -1) return words.lastSeenYesterday({ time: localClockTime(at, zone) });
    return words.lastSeenOn({ date: localShortDate(at, now, zone) });
}

/** "online", or when they were last; nothing for someone never seen or with no presence. */
export function presenceText(
    presence: HappyUserPresence | null,
    now: number,
    zone: LocalTimeZone = {},
): string | undefined {
    if (presence === null) return undefined;
    if (presence.online) return t().shell.presence.online;
    return presence.lastSeenAt === null ? undefined : lastSeenText(presence.lastSeenAt, now, zone);
}
