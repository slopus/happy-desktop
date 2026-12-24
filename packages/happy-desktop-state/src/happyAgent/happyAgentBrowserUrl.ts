import { happyCloudInviteLinkRedact } from "../happyLinks/happyCloudInviteLink.js";

/**
 * A page's address as a tab holds it: an ordinary web location, or the inert
 * new-tab document we mint ourselves. Whatever a tab holds is shown, offered
 * again among the visited pages, and written down for the next run, so a
 * Happy Cloud invite link is held without its token: the address alone.
 */
export function happyAgentBrowserUrl(candidate: string): string | undefined {
    if (candidate === "about:blank") return candidate;
    try {
        const parsed = new URL(candidate);
        return parsed.protocol === "http:" || parsed.protocol === "https:"
            ? happyCloudInviteLinkRedact(parsed.href)
            : undefined;
    } catch {
        return undefined;
    }
}
