/** The scheme, host and port an address names; undefined while it names none. */
function serverOf(address: string): string | undefined {
    try {
        // `URL` lowercases the host and drops the scheme's own port.
        const { protocol, hostname, port } = new URL(address);
        return hostname === "" ? undefined : `${protocol}//${hostname.replace(/\.$/u, "")}:${port}`;
    } catch {
        return undefined;
    }
}

/**
 * Whether two endpoints are on one server: the same scheme, host and port,
 * whatever their paths. An empty one is the vendor's own API, which is only
 * ever the same as another empty one.
 */
export function happyAgentEndpointServerSame(left: string, right: string): boolean {
    const [before, after] = [left.trim(), right.trim()];
    if (before === after) return true;
    if (before === "" || after === "") return false;
    const server = serverOf(before);
    return server !== undefined && server === serverOf(after);
}
