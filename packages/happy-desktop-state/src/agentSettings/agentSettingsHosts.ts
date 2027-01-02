const LABEL = /^[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/u;

/** A host as the server keeps it, or undefined for a line that is not one. */
function hostRead(line: string): string | undefined {
    const wildcard = line.startsWith("*.");
    let name = (wildcard ? line.slice(2) : line).toLowerCase();
    // A name in another script goes as the ASCII name the network knows it by.
    if (/\P{ASCII}/u.test(name) && !/[\s/:@?#*%]/u.test(name))
        try {
            name = new URL(`https://${name}`).hostname;
        } catch {
            return undefined;
        }
    const labels = name.split(".");
    if (name.length > 253 || !labels.every((label) => LABEL.test(label))) return undefined;
    // `*.com` would cover a whole top-level domain; the server says what else it refuses.
    if (wildcard && labels.length < 2) return undefined;
    return wildcard ? `*.${name}` : name;
}

/**
 * The hosts a text names, one on a line, each once and in the order typed, and
 * the lines that name none: an address with a scheme, a port or a path, say.
 */
export function happyAgentAgentNetworkHostsRead(text: string): {
    readonly hosts: readonly string[];
    readonly invalid: readonly string[];
} {
    const hosts = new Set<string>();
    const invalid: string[] = [];
    for (const entry of text.split(/\r?\n/u)) {
        const line = entry.trim();
        if (line === "") continue;
        const host = hostRead(line);
        if (host === undefined) invalid.push(line);
        else hosts.add(host);
    }
    return { hosts: [...hosts], invalid };
}
