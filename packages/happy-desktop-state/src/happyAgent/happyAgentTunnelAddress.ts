/** Whether a tunnel's `happy-tunnel` is connected to the server now. */
export type HappyAgentTunnelStatus = "online" | "offline";

export type HappyAgentTunnelScheme = "http" | "https";

/** Where a route's requests go, as the tunnel machine reaches it. */
export interface HappyAgentTunnelUpstream {
    readonly scheme: HappyAgentTunnelScheme;
    /** A name or an address; an IPv6 literal without its brackets. */
    readonly host: string;
    readonly port: number;
}

/** An address as a person types it: the upstream, and the path after it. */
export interface HappyAgentTunnelAddress {
    readonly upstream: HappyAgentTunnelUpstream;
    /** `/v1`, or empty when only a host and port were typed. */
    readonly path: string;
}

function schemeOf(value: unknown): HappyAgentTunnelScheme | undefined {
    return value === "http" || value === "https" ? value : undefined;
}

/** An upstream off the wire, or undefined when it is not one. */
export function happyAgentTunnelUpstreamRead(value: unknown): HappyAgentTunnelUpstream | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const { scheme: named, host, port } = value as Record<string, unknown>;
    const scheme = schemeOf(named);
    if (!scheme || typeof host !== "string" || host === "") return undefined;
    if (typeof port !== "number" || !Number.isInteger(port)) return undefined;
    return { scheme, host, port };
}

/** An upstream as people write it, an IPv6 literal bracketed before its port. */
export function happyAgentTunnelUpstreamText(upstream: HappyAgentTunnelUpstream): string {
    const host = upstream.host.includes(":") ? `[${upstream.host}]` : upstream.host;
    return `${upstream.scheme}://${host}:${String(upstream.port)}`;
}

/**
 * Reads `http(s)://host[:port][/path]`, taking `host:port` alone as HTTP, or
 * undefined when it is no address a tunnel can reach.
 */
export function happyAgentTunnelAddressParse(text: string): HappyAgentTunnelAddress | undefined {
    const typed = text.trim();
    if (typed === "" || /\s/u.test(typed)) return undefined;
    let url: URL;
    try {
        url = new URL(typed.includes("://") ? typed : `http://${typed}`);
    } catch {
        return undefined;
    }
    const scheme = schemeOf(url.protocol.slice(0, -1));
    if (!scheme || url.hostname === "" || url.username !== "" || url.password !== "")
        return undefined;
    if (url.search !== "" || url.hash !== "") return undefined;
    const path = happyAgentTunnelPathNormalize(url.pathname);
    if (path === undefined) return undefined;
    return {
        upstream: {
            scheme,
            // An IPv6 literal is bracketed in a URL but not in the upstream.
            host: url.hostname.replace(/^\[(.*)\]$/u, "$1"),
            port: url.port === "" ? (scheme === "https" ? 443 : 80) : Number(url.port),
        },
        path,
    };
}

/**
 * An API's base path as the server takes it: empty, or absolute without a
 * trailing slash. Undefined for one it refuses.
 */
export function happyAgentTunnelPathNormalize(text: string): string | undefined {
    const typed = text.trim().replace(/\/$/u, "");
    if (typed === "") return "";
    const path = typed.startsWith("/") ? typed : `/${typed}`;
    if (path.length > 256 || !/^[\x21-\x7e]+$/u.test(path)) return undefined;
    if (/[?#%\\]|\/\//u.test(path)) return undefined;
    return path.split("/").some((part) => part === "." || part === "..") ? undefined : path;
}

/** An address as its bits and how many there are; undefined for a name. */
function addressBits(host: string): { readonly bits: bigint; readonly width: number } | undefined {
    const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u.exec(host);
    if (v4) {
        const parts = v4.slice(1).map(Number);
        if (parts.some((part) => part > 255)) return undefined;
        return { bits: parts.reduce((sum, part) => (sum << 8n) | BigInt(part), 0n), width: 32 };
    }
    if (!host.includes(":")) return undefined;
    const halves = host.split("::");
    if (halves.length > 2) return undefined;
    const groups = halves.map((half) => (half === "" ? [] : half.split(":")));
    const missing = 8 - groups.reduce((sum, half) => sum + half.length, 0);
    if (halves.length === 2 ? missing < 1 : missing !== 0) return undefined;
    const all = [
        ...(groups[0] ?? []),
        ...Array.from({ length: missing }, () => "0"),
        ...(groups[1] ?? []),
    ];
    if (!all.every((group) => /^[0-9a-f]{1,4}$/iu.test(group))) return undefined;
    return {
        bits: all.reduce((sum, group) => (sum << 16n) | BigInt(`0x${group}`), 0n),
        width: 128,
    };
}

/** One allow rule: `host`, `host:port` or `host:*`, an IPv6 host with a port in brackets. */
function ruleParse(rule: string): { readonly host: string; readonly port: string } {
    const bracketed = /^\[([^\]]+)\](?::(\d+|\*))?$/u.exec(rule);
    if (bracketed) return { host: bracketed[1]!, port: bracketed[2] ?? "*" };
    // More than one colon and no brackets: an IPv6 address or block without a port.
    const plain = /^([^:]+):(\d+|\*)$/u.exec(rule);
    return plain ? { host: plain[1]!, port: plain[2]! } : { host: rule, port: "*" };
}

function ruleCovers(rule: string, upstream: HappyAgentTunnelUpstream): boolean {
    const { host: allowed, port } = ruleParse(rule.trim().toLowerCase());
    if (port !== "*" && Number(port) !== upstream.port) return false;
    const host = upstream.host.toLowerCase().replace(/\.$/u, "");
    if (allowed === host) return true;
    if (allowed.startsWith("*.")) return host.endsWith(allowed.slice(1));
    const [network = "", prefix] = allowed.split("/");
    const block = addressBits(network);
    const address = addressBits(host);
    if (!block || !address || block.width !== address.width) return false;
    const length = prefix === undefined ? block.width : Number(prefix);
    if (!Number.isInteger(length) || length < 0 || length > block.width) return false;
    const shift = BigInt(block.width - length);
    return block.bits >> shift === address.bits >> shift;
}

/**
 * Whether one of a tunnel's reported allow rules clearly covers an upstream.
 * False is not a refusal: a name may resolve to an allowed address on the
 * tunnel's machine, whose answer is the only real one.
 */
export function happyAgentTunnelAllows(
    allow: readonly string[],
    upstream: HappyAgentTunnelUpstream,
): boolean {
    return allow.some((rule) => ruleCovers(rule, upstream));
}
