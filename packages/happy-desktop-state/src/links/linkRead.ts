/** The feature flag links are behind, among `GET /v0/config`'s `featureFlags`. */
export const HAPPY_AGENT_LINKS_FEATURE_FLAG = "links";

/** A server on a computer of the Happy Cloud server: `localhost` there, never the reader's own. */
export interface HappyAgentComputerLink {
    readonly type: "computer";
    readonly computerId: string;
    readonly url: string;
}

/** Where a link goes. `other` is a type, or an address, this app cannot open: it is only drawn. */
export type HappyAgentLink =
    | { readonly type: "web"; readonly url: string }
    | HappyAgentComputerLink
    | { readonly type: "other" };

const URL_LIMIT = 2048;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;
/** Ports of the Happy supervisor on every computer. */
const PORTS_RESERVED: ReadonlySet<string> = new Set(["3128", "28975"]);

/** Whether an address is `localhost`, by any of its names. */
export function happyAgentLoopbackUrl(value: string): boolean {
    try {
        return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(value).hostname);
    } catch {
        return false;
    }
}

/** A plain `http` or `https` address, as the browser reads it. */
function pageUrlOf(value: unknown): string | undefined {
    if (typeof value !== "string" || value.length > URL_LIMIT) return undefined;
    // eslint-disable-next-line no-control-regex
    if (/[\s\u0000-\u001f\u007f]/u.test(value)) return undefined;
    try {
        const url = new URL(value);
        return (url.protocol === "http:" || url.protocol === "https:") &&
            url.username === "" &&
            url.password === ""
            ? url.href
            : undefined;
    } catch {
        return undefined;
    }
}

/** A link to a server on one computer, or undefined for anything that is not one. */
export function happyAgentComputerLinkRead(
    computerId: unknown,
    value: unknown,
): HappyAgentComputerLink | undefined {
    const url = pageUrlOf(value);
    return typeof computerId === "string" &&
        UUID.test(computerId) &&
        url !== undefined &&
        happyAgentLoopbackUrl(url) &&
        !PORTS_RESERVED.has(new URL(url).port)
        ? { type: "computer", computerId, url }
        : undefined;
}

/** The link a server sent. Whatever it is, what holds it is still drawn. */
export function happyAgentLinkRead(value: unknown): HappyAgentLink {
    const link =
        typeof value === "object" && value !== null
            ? (value as { readonly type?: unknown; readonly computerId?: unknown; url?: unknown })
            : {};
    if (link.type === "computer")
        return happyAgentComputerLinkRead(link.computerId, link.url) ?? { type: "other" };
    const url = link.type === "web" ? pageUrlOf(link.url) : undefined;
    return url === undefined || happyAgentLoopbackUrl(url)
        ? { type: "other" }
        : { type: "web", url };
}
