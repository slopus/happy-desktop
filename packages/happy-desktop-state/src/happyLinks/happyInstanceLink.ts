import { formatHappyUrl, parseHappyUrl, type HappyLink } from "@slopus/happy-agent-client";
import { happyCloudInviteLinkParse, type HappyCloudInviteLink } from "./happyCloudInviteLink.js";
import { happyCloudWebAppLinkParse, happyCloudWebLinkParse } from "./happyCloudWebLink.js";
import { happyShareLinkParse } from "./happyShareLink.js";

/*
 * Instance links, as the Happy Agent API specifies them: an external link is
 * `happy://<instanceId>/<internal link without "happy://">`, naming the one
 * installation whose health reports that `instanceId`. The grammar is the
 * client's; this module only says what the window does with it.
 */

/** A link from outside the app, as the window can act on it. */
export type HappyExternalLink =
    /** Names one server and something on it; `url` is the internal form its views open. */
    | {
          readonly kind: "instance";
          readonly instanceId: string;
          readonly url: string;
          readonly link: HappyLink;
      }
    /**
     * `https://<name>.happybases.com/<link>`, or the apps' own form of it,
     * `happy://cloud/servers/<name>/<link>`: something on the Happy Cloud
     * server `serverName`, which opens on that server where this app is
     * signed in to it; `url` is the internal form its views open.
     */
    | {
          readonly kind: "cloudWeb";
          readonly serverName: string;
          readonly webOrigin: string;
          readonly url: string;
          readonly link?: HappyLink;
      }
    /**
     * `happy://cloud/servers`: the Happy Cloud account's servers, read afresh.
     * Accepting an invite in the browser hands back to the app with it; it
     * only shows the list, and joining is still the person's press.
     */
    | { readonly kind: "cloudServers" }
    /**
     * `happy://cloud/servers/<name>` or `https://happybases.com/servers/<name>`:
     * one Happy Cloud server of this app's, by its handle. The window opens it,
     * and asks again whether a server still waiting its turn lets its member in.
     */
    | { readonly kind: "cloudServer"; readonly name: string }
    /**
     * `happy://cloud/join#<token>` or `https://happybases.com/join#<token>`: an
     * invitation to a Happy Cloud server, which the window shows and only the
     * person's press accepts. Any page can open such a link, so opening one
     * never joins anything by itself.
     */
    | { readonly kind: "cloudInvite"; readonly invite: HappyCloudInviteLink }
    /** No instance, or anything Happy for desktop does not open from outside. */
    | { readonly kind: "unsupported" };

/** The link to the Happy Cloud servers; with an invite's and a server's, all there is under `happy://cloud`. */
export const HAPPY_CLOUD_SERVERS_URL = "happy://cloud/servers";

/** Where a Happy Cloud server's own link lives, scheme and host, in lower case. */
const CLOUD_SERVER_ORIGINS = ["happy://cloud", "https://happybases.com"] as const;

/** The handle Happy Cloud issues a server: the accounts service's own rule. */
const CLOUD_SERVER_NAME = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/u;

/**
 * Reads `happy://cloud/servers/<name>` or `https://happybases.com/servers/<name>`,
 * with an optional trailing slash, query or fragment, into the server's
 * handle; nothing for any other address, `happy://cloud/servers` included.
 */
export function happyCloudServerLinkParse(url: string): string | undefined {
    for (const origin of CLOUD_SERVER_ORIGINS) {
        // ASCII letters alone are lowered, so no other letter folds onto an origin.
        const prefix = url
            .slice(0, origin.length)
            .replace(/[A-Z]/gu, (letter) => String.fromCharCode(letter.charCodeAt(0) + 32));
        if (prefix !== origin) continue;
        const path = /^\/servers\/([^/?#]+)\/?(?:[?#].*)?$/su.exec(url.slice(origin.length));
        const name = path?.[1];
        if (name !== undefined && CLOUD_SERVER_NAME.test(name)) return name;
    }
    return undefined;
}

/**
 * Reads a `happy://` URL, a link.happy.page share link that carries one, or
 * a Happy Cloud server's web link, that reached the window from the system or
 * a page. Only an instance link
 * can be opened on a server; a link with no instance never is, so it can never
 * be opened on the wrong server. The Cloud servers link and an invite name no
 * server of this app's.
 */
export function happyExternalLinkParse(url: string): HappyExternalLink {
    if (url === HAPPY_CLOUD_SERVERS_URL) return { kind: "cloudServers" };
    const server = happyCloudServerLinkParse(url);
    if (server !== undefined) return { kind: "cloudServer", name: server };
    const invite = happyCloudInviteLinkParse(url);
    if (invite !== undefined) return { kind: "cloudInvite", invite };
    const web = happyCloudWebLinkParse(url) ?? happyCloudWebAppLinkParse(url);
    if (web !== undefined) return { kind: "cloudWeb", ...web };
    const parsed = parseHappyUrl(happyShareLinkParse(url)?.url ?? url);
    if (parsed?.instanceId === undefined) return { kind: "unsupported" };
    const { instanceId, ...link } = parsed;
    return { kind: "instance", instanceId, url: formatHappyUrl(link), link };
}

/**
 * The external form of a Happy link on the server `instanceId` names, for a
 * link that leaves the app. Anything that is not a Happy link, or already
 * names an instance, is returned unchanged.
 */
export function happyExternalLinkFormat(instanceId: string, url: string): string {
    const link = parseHappyUrl(url);
    if (link === undefined || link.instanceId !== undefined) return url;
    try {
        return formatHappyUrl({ ...link, instanceId });
    } catch {
        // An instance the grammar cannot write has no external form.
        return url;
    }
}
