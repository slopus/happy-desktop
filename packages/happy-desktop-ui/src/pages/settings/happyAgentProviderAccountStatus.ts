import type { HappyAgentProviderLogin } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { localClockTime, localDaysFrom, localShortDate } from "../../localTime";

/** The colour of the dot before an account's line: what, if anything, needs doing. */
export type HappyAgentProviderAccountTone = "off" | "danger" | "warning" | "ok" | "unknown";

/** How a Codex, Claude, or Grok account has been doing, as the daemon reports it. */
export interface HappyAgentProviderAccountActivity {
    /** Whether the account is signed in, as the latest check found; absent while unknown. */
    readonly signIn?: "signed_in" | "signed_out";
    /** The account answers on the computer's own login rather than one only Happy uses. */
    readonly systemLogin?: boolean;
    /** When an agent last ran on it, or null when none has; absent from an older daemon. */
    readonly lastUsedAt?: number | null;
    /** How its login refreshes; null without one, absent from an older daemon. */
    readonly login?: HappyAgentProviderLogin | null;
    /** When the daemon last read its usage: all an older daemon can say. */
    readonly checkedAt?: number;
}

export interface HappyAgentProviderAccountLine {
    readonly tone: HappyAgentProviderAccountTone;
    readonly text: string;
}

/** A login closer than this to running out is worth a word while refreshing fails. */
const EXPIRY_WARNING_MS = 24 * 60 * 60 * 1000;

/**
 * The one line under an account's name in the list: the first of off, needs
 * sign-in, can't refresh, or how recently it was used. The native clients
 * word it the same, so the copy here is the contract.
 */
export function happyAgentProviderAccountLine(
    enabled: boolean,
    activity: HappyAgentProviderAccountActivity,
    now: number,
): HappyAgentProviderAccountLine {
    const words = t().settingsAccess.providerStatus;
    if (!enabled) return { tone: "off", text: t().common.state.off };
    const refreshError = activity.login?.refreshError ?? null;
    if (activity.signIn === "signed_out" || refreshError?.permanent)
        return {
            tone: "danger",
            text: refreshError
                ? words.needsSignInSince({
                      time: happyAgentProviderSince(refreshError.since, now),
                  })
                : words.needsSignIn,
        };
    if (refreshError) {
        const reason =
            refreshError.code ??
            (refreshError.status === null ? undefined : `HTTP ${String(refreshError.status)}`);
        const expiry = happyAgentProviderExpiryWarning(activity.login, now);
        return {
            tone: "warning",
            text: [
                words.couldntRefresh,
                reason,
                // A login about to run out matters more than when it was tried.
                expiry ?? words.lastTried({ ago: happyAgentProviderAgo(refreshError.at, now) }),
            ]
                .filter(Boolean)
                .join(" · "),
        };
    }
    const tone = activity.signIn === "signed_in" ? "ok" : "unknown";
    // An older daemon says neither when the account was used nor how its login refreshed.
    if (activity.lastUsedAt === undefined)
        return {
            tone,
            text:
                activity.checkedAt === undefined
                    ? activity.signIn === "signed_in"
                        ? words.signedIn
                        : words.notCheckedYet
                    : words.lastChecked({ ago: happyAgentProviderAgo(activity.checkedAt, now) }),
        };
    const used =
        activity.lastUsedAt === null
            ? words.notUsedYet
            : words.used({ ago: happyAgentProviderAgo(activity.lastUsedAt, now) });
    const refreshedAt = activity.login?.refreshedAt ?? null;
    return {
        tone,
        text: [
            activity.systemLogin ? words.systemLogin({ used }) : used,
            refreshedAt === null
                ? undefined
                : words.refreshed({ ago: happyAgentProviderAgo(refreshedAt, now) }),
        ]
            .filter(Boolean)
            .join(" · "),
    };
}

/** "Login expires in 3h", while refreshing fails and the access token has under a day left. */
export function happyAgentProviderExpiryWarning(
    login: HappyAgentProviderLogin | null | undefined,
    now: number,
): string | undefined {
    if (!login?.refreshError || login.expiresAt === null) return undefined;
    const left = login.expiresAt - now;
    if (left <= 0 || left > EXPIRY_WARNING_MS) return undefined;
    return t().settingsAccess.providerStatus.loginExpiresIn({
        span: happyAgentProviderSpan(left),
    });
}

/** "just now", "4m ago", "3h ago", "2d ago", and the short date after a week. */
export function happyAgentProviderAgo(at: number, now: number): string {
    const elapsed = Math.max(0, now - at);
    const words = t().settingsAccess.providerStatus;
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 1) return words.justNow;
    if (minutes < 60) return words.minutesAgo({ count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return words.hoursAgo({ count: hours });
    const days = Math.floor(hours / 24);
    if (days < 7) return words.daysAgo({ count: days });
    return localShortDate(at, now);
}

/** "in 3h", "in 12m", "in 2d", or "Expired 2d ago" once it has passed. */
export function happyAgentProviderUntil(at: number, now: number): string {
    const words = t().settingsAccess.providerStatus;
    return at > now
        ? words.inSpan({ span: happyAgentProviderSpan(at - now) })
        : words.expiredAgo({ ago: happyAgentProviderAgo(at, now) });
}

/** When something began: the time alone today, the short date before. */
export function happyAgentProviderSince(at: number, now: number): string {
    return localDaysFrom(now, at) === 0 ? localClockTime(at) : localShortDate(at, now);
}

function happyAgentProviderSpan(milliseconds: number): string {
    const words = t().settingsAccess.providerStatus;
    const minutes = Math.max(1, Math.floor(milliseconds / 60_000));
    if (minutes < 60) return words.minutes({ count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 48) return words.hours({ count: hours });
    return words.days({ count: Math.floor(hours / 24) });
}
