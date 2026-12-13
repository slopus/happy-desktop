import { formatHappyUrl, parseHappyUrl, type HappyLink } from "@slopus/happy-agent-client";
import { happyAgentSpaceLinkParse } from "../spaces/spaceLink.js";
import { markdownOutsideCodeMap } from "./markdownOutsideCode.js";

/*
 * Happy Cloud web links: a link into a Happy Cloud server's web app, which is
 * how anything on that server is shared. Mechanically, the `happy://` link
 * with the server's web origin in place of its scheme:
 *
 *     happy://artifacts/<id>?version=2
 *     https://<name>.happybases.com/artifacts/<id>?version=2
 *
 * No instance, no fragment payload: the server is the host, and the rest is
 * the Happy link grammar of `@slopus/happy-agent-client`, read strictly. A
 * link the grammar refuses, one not written canonically, or one with an
 * instance in it is not a Happy link at all; it stays an ordinary web address.
 *
 * Happy Agent's own links (link.happy.page share links) are a separate form
 * and stay as they are.
 */

/** The domain every Happy Cloud server's web app sits under, as `<name>.<base>`. */
export const HAPPY_CLOUD_WEB_BASE = "happybases.com";

/** The handle Happy Cloud issues a server: the accounts service's own rule. */
const SERVER_NAME = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/u;

/** `https://<label>.happybases.com`, in any letter case, followed by its path, query or fragment or nothing. */
const ORIGIN = /^https:\/\/([A-Za-z0-9-]+)\.happybases\.com(?=[/?#]|$)/iu;

const HAPPY_PREFIX = "happy://";

/** The longest link read: the grammar's own cap, plus the longest origin. */
const LENGTH_MAX = 4096 + 64;

/** What a Happy Cloud web link opens. */
export interface HappyCloudWebLinkTarget {
    /** The server's handle, the host's first label. */
    readonly serverName: string;
    /** The server's web origin, `https://<name>.happybases.com`. */
    readonly webOrigin: string;
    /** The internal link it carries, `happy://…`, as the server's views open it. */
    readonly url: string;
    /** What the link names; absent for a Space, which the link grammar does not read yet. */
    readonly link?: HappyLink;
}

/** Whether a server name is one Happy Cloud could have issued. */
export function happyCloudWebServerNameValid(name: string): boolean {
    return SERVER_NAME.test(name);
}

/** The web origin of the Happy Cloud server `name`: `https://<name>.happybases.com`. */
export function happyCloudWebOrigin(name: string): string {
    return `https://${name}.${HAPPY_CLOUD_WEB_BASE}`;
}

/**
 * The web link for an internal Happy link on the server at `webOrigin`, or
 * undefined for anything the grammar cannot write without an instance: a link
 * that names an instance, a malformed one, or one that is not a Happy link.
 */
export function happyCloudWebLinkFormat(webOrigin: string, happyUrl: string): string | undefined {
    const link = parseHappyUrl(happyUrl);
    if (link === undefined || link.instanceId !== undefined) return undefined;
    let canonical: string;
    try {
        canonical = formatHappyUrl(link);
    } catch {
        return undefined;
    }
    if (!canonical.startsWith(HAPPY_PREFIX)) return undefined;
    return `${webOrigin}/${canonical.slice(HAPPY_PREFIX.length)}`;
}

/**
 * What a Happy Cloud web link opens, or undefined for any other address:
 * another host, a userinfo or port, a server name Happy Cloud could not have
 * issued, or a path the Happy link grammar does not read exactly as written.
 */
export function happyCloudWebLinkParse(url: string): HappyCloudWebLinkTarget | undefined {
    if (url.length > LENGTH_MAX) return undefined;
    const origin = ORIGIN.exec(url);
    if (origin === null) return undefined;
    // ASCII letters alone are lowered, so no other letter folds onto a name.
    const serverName = (origin[1] ?? "").replace(/[A-Z]/gu, (letter) =>
        String.fromCharCode(letter.charCodeAt(0) + 32),
    );
    if (!SERVER_NAME.test(serverName)) return undefined;
    const rest = url.slice(origin[0].length);
    if (!rest.startsWith("/")) return undefined;
    return happyCloudWebPathParse(serverName, rest);
}

/**
 * What a path on the Happy Cloud server `serverName`'s web app opens, written
 * as its own address bar holds it (`/artifacts/<id>?version=2`), or undefined
 * for a path that is not exactly a Happy link: the app's root, `/auth/…`, an
 * API path, or anything else.
 */
export function happyCloudWebPathParse(
    serverName: string,
    path: string,
): HappyCloudWebLinkTarget | undefined {
    if (!SERVER_NAME.test(serverName) || !path.startsWith("/") || path.length > LENGTH_MAX)
        return undefined;
    const candidate = `${HAPPY_PREFIX}${path.slice(1)}`;
    const webOrigin = happyCloudWebOrigin(serverName);
    // A Space's link is read by its own strict parser, which takes only its canonical forms.
    if (happyAgentSpaceLinkParse(candidate) !== undefined)
        return { serverName, webOrigin, url: candidate };
    const link = parseHappyUrl(candidate);
    if (link === undefined || link.instanceId !== undefined) return undefined;
    try {
        if (formatHappyUrl(link) !== candidate) return undefined;
    } catch {
        return undefined;
    }
    return { serverName, webOrigin, url: candidate, link };
}

/** Where the apps' own form of a server's web link lives, scheme and host and path, in lower case. */
const APP_PREFIX = "happy://cloud/servers/";

/**
 * The apps' own form of a Happy Cloud server's web link, which a page can
 * hand to an installed app where an https link would only reload the page:
 *
 *     https://<name>.happybases.com/<rest>  ⇄  happy://cloud/servers/<name>/<rest>
 */
export function happyCloudWebAppLinkFormat(target: HappyCloudWebLinkTarget): string {
    return `${APP_PREFIX}${target.serverName}/${target.url.slice(HAPPY_PREFIX.length)}`;
}

/**
 * What the apps' own form of a server's web link opens, read as strictly as
 * the web link itself; undefined for anything else, `happy://cloud/servers/<name>`
 * alone included (the server's own link).
 */
export function happyCloudWebAppLinkParse(url: string): HappyCloudWebLinkTarget | undefined {
    if (url.length > LENGTH_MAX) return undefined;
    const prefix = url
        .slice(0, APP_PREFIX.length)
        .replace(/[A-Z]/gu, (letter) => String.fromCharCode(letter.charCodeAt(0) + 32));
    if (prefix !== APP_PREFIX) return undefined;
    const rest = url.slice(APP_PREFIX.length);
    const slash = rest.indexOf("/");
    if (slash <= 0) return undefined;
    return happyCloudWebPathParse(rest.slice(0, slash), rest.slice(slash));
}

/** What each kind of thing is called to a person, with its article. */
const NOUNS = {
    agent: "an agent",
    artifact: "an artifact",
    workspace: "a workspace",
    project: "a project",
    service: "a service",
    surface: "a Surface",
    user: "a profile",
} as const;

/**
 * What a server's web link names, as a person would say it, with its article:
 * "an artifact", "a file". Read from the link alone, so it says the kind and
 * never the thing's name.
 */
export function happyCloudWebLinkNoun(target: HappyCloudWebLinkTarget): string {
    const link = target.link;
    if (link === undefined) return "a Space";
    switch (link.type) {
        case "reference":
            return NOUNS[link.reference.kind];
        case "file":
            return "a file";
        case "settings":
            return "a settings page";
    }
}

// A web link as Markdown can hold it: never whitespace, brackets, parentheses, or quotes.
const WEB_URL_IN_TEXT =
    /https:\/\/[A-Za-z0-9-]+\.happybases\.com\/[A-Za-z0-9\-._~!$&'*+,;=:@%/?#]+/giu;
const WEB_URL_ANGLED = /<(https:\/\/[A-Za-z0-9-]+\.happybases\.com\/[^\s<>]+)>/giu;
// What GFM leaves off the end of a bare URL as the sentence around it.
const TRAILING_PUNCTUATION = /[?!.,:*_~']+$/u;

/**
 * Markdown with every Happy Cloud web link outside code whose server `here`
 * accepts (by its web origin) written as the internal link it opens, so it
 * reads exactly as that `happy://` link would: a link's destination is
 * replaced, and a bare or angle-bracketed URL becomes an empty-label link that
 * takes its target's title. Any other web link stays as written.
 */
export function happyCloudWebLinksRewrite(
    markdown: string,
    here: (webOrigin: string) => boolean,
): string {
    if (!/\.happybases\.com\//iu.test(markdown)) return markdown;
    const opened = (candidate: string): string | undefined => {
        const target = happyCloudWebLinkParse(candidate);
        return target !== undefined && here(target.webOrigin) ? target.url : undefined;
    };
    return markdownOutsideCodeMap(markdown, (text) =>
        text
            .replace(WEB_URL_ANGLED, (match, url: string) => {
                const happyUrl = opened(url);
                return happyUrl === undefined ? match : `[](${happyUrl})`;
            })
            .replace(WEB_URL_IN_TEXT, (match, offset: number, whole: string) => {
                const before = whole.slice(0, offset);
                if (before.endsWith("<") || before.endsWith("[")) return match;
                if (before.endsWith("](")) return opened(match) ?? match;
                const url = match.replace(TRAILING_PUNCTUATION, "");
                const happyUrl = opened(url);
                return happyUrl === undefined ? match : `[](${happyUrl})${match.slice(url.length)}`;
            }),
    );
}
