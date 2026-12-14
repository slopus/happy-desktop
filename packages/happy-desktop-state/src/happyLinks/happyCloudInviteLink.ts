/*
 * Happy Cloud invite links. An invitation is one secret token, carried only in
 * the fragment of one of these addresses:
 *
 *     https://<name>.happybases.com/join#<token> the link people are sent: the server's own page
 *     https://join.happy.engineering/#<token>    the link people used to be sent
 *     https://happybases.com/join#<token>        the link people used to be sent
 *     happy://cloud/join#<token>                 what the web join page opens
 *
 * One grammar reads both, wherever the app meets a link: from the system, in
 * a message, in the app's own browser, in a page the app shows.
 *
 *   - The scheme and host are compared in any letter case. The path is `/join`
 *     exactly, as written, or on join.happy.engineering its root (`/` or
 *     nothing): `/join/`, `/JOIN` and a percent-encoded spelling are other
 *     paths. Userinfo, a port, another host or another path is not an invite
 *     at all.
 *   - The token is read from the fragment and nowhere else. A query is
 *     ignored, because links pick up decorations like `?utm_source=` on their
 *     way to people; a token in the query alone is no token.
 *   - At an invite's address, a fragment that is missing, misshapen or doubled
 *     is an invalid invitation, said so without asking Happy Cloud anything.
 *
 * The token is the whole invitation, so it is never logged, never put in a
 * query string, never kept in navigation history or persisted state, and goes
 * nowhere but Happy Cloud's invite preview and accept.
 */

/** What an invite token looks like: 43 URL-safe characters, and nothing else. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/u;

/**
 * Where an invite lives: scheme and host, in lower case, and the paths it is
 * at there, compared as written, longest first.
 */
const ADDRESSES = [
    { origin: "https://join.happy.engineering", paths: ["/", ""] },
    { origin: "happy://cloud", paths: ["/join"] },
    { origin: "https://happybases.com", paths: ["/join"] },
] as const;

/** A server's own web app, `https://<name>.happybases.com`, whose invitations live at `/join`. */
const SERVER_ORIGIN = /^https:\/\/([a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9]))\.happybases\.com/u;

/** The longest link read at all: the app's cap on any Happy address. */
const LENGTH_MAX = 4096;

/** An invite link as the window acts on it. */
export type HappyCloudInviteLink =
    /** A well-formed invite: Happy Cloud says what it is an invitation to. */
    | { readonly kind: "invite"; readonly token: string }
    /**
     * An invite address whose fragment is not exactly one well-formed token,
     * or which is over-long: said to be invalid without asking Happy Cloud
     * anything.
     */
    | { readonly kind: "invalid" };

/** Whether `token` has the shape of an invite token. */
export function happyCloudInviteTokenValid(token: string): boolean {
    return TOKEN.test(token);
}

/** ASCII letters lowered, and nothing else touched: no other letter folds onto an origin. */
function asciiLower(text: string): string {
    return text.replace(/[A-Z]/gu, (letter) => String.fromCharCode(letter.charCodeAt(0) + 32));
}

/**
 * What follows an invite's address in `url`: nothing, a query, a fragment, or
 * both. Nothing is answered for an address that is not an invite's.
 */
function inviteRest(url: string): string | undefined {
    const server = SERVER_ORIGIN.exec(asciiLower(url.slice(0, 64)));
    if (server !== null) {
        const after = url.slice(server[0].length);
        if (!after.startsWith("/join")) return undefined;
        const rest = after.slice("/join".length);
        return rest === "" || rest.startsWith("#") || rest.startsWith("?") ? rest : undefined;
    }
    for (const { origin, paths } of ADDRESSES) {
        if (asciiLower(url.slice(0, origin.length)) !== origin) continue;
        for (const path of paths) {
            if (!url.startsWith(path, origin.length)) continue;
            const rest = url.slice(origin.length + path.length);
            // `/join/x` and `/joins` are other paths, not this one with a bad token.
            if (rest === "" || rest.startsWith("#") || rest.startsWith("?")) return rest;
        }
    }
    return undefined;
}

/**
 * Reads an invite link, or answers nothing for any other address: another
 * path, another host, another scheme. An address that is an invite's but
 * does not carry exactly one well-formed token in its fragment is `invalid`.
 */
export function happyCloudInviteLinkParse(url: string): HappyCloudInviteLink | undefined {
    const rest = inviteRest(url);
    if (rest === undefined) return undefined;
    if (url.length > LENGTH_MAX) return { kind: "invalid" };
    const fragment = rest.indexOf("#");
    // A query is not read: without a fragment there is no token.
    if (fragment < 0) return { kind: "invalid" };
    const token = rest.slice(fragment + 1);
    return happyCloudInviteTokenValid(token) ? { kind: "invite", token } : { kind: "invalid" };
}

/**
 * An address fit to write down: an invite's with its token and everything
 * else after the address taken off, and any other address as it is. This is
 * what a tab, a history or a list of visited pages keeps, so none of them
 * holds an invitation.
 */
export function happyCloudInviteLinkRedact(url: string): string {
    const rest = inviteRest(url);
    return rest === undefined ? url : url.slice(0, url.length - rest.length);
}

/**
 * The app's own form of an invite link, for handing one from a page the app
 * shows to the window: `happy://cloud/join#<token>`, or the bare address for
 * an invalid one, which the window reads back as invalid.
 */
export function happyCloudInviteLinkFormat(link: HappyCloudInviteLink): string {
    return link.kind === "invite" ? `happy://cloud/join#${link.token}` : "happy://cloud/join";
}
