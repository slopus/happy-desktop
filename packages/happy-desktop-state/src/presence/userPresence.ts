import type { UserPresence, UserStatus } from "happy-desktop-client";

/*
 * Whether a member is online and what they say they are up to, as the server
 * sends both on its users and the reader's own profile.
 */

/** Whether a member is in any of their apps now, and when they last were; `null` is never. */
export type HappyUserPresence = Readonly<UserPresence>;

/** What a member says they are up to: one emoji, a line of text, or both. */
export type HappyUserStatus = Readonly<UserStatus>;

/** The longest text a status takes, as the server counts it. */
export const HAPPY_USER_STATUS_TEXT_LIMIT = 100;

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** `null` for someone who has none, such as a guest, and on a server that says nothing. */
export function happyUserPresenceRead(value: unknown): HappyUserPresence | null {
    const presence = recordOf(value);
    if (typeof presence?.online !== "boolean") return null;
    const { online, lastSeenAt } = presence;
    return { online, lastSeenAt: typeof lastSeenAt === "number" ? lastSeenAt : null };
}

/** `null` for someone who set none, or cleared it. */
export function happyUserStatusRead(value: unknown): HappyUserStatus | null {
    const status = recordOf(value);
    if (status === undefined) return null;
    const emoji = typeof status.emoji === "string" && status.emoji !== "" ? status.emoji : null;
    const text = typeof status.text === "string" ? status.text : "";
    if (emoji === null && text === "") return null;
    return {
        emoji,
        text,
        updatedAt: typeof status.updatedAt === "number" ? status.updatedAt : 0,
    };
}
