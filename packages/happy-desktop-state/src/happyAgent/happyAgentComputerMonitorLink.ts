const PREFIX = "happy://settings/";

const PAGE = /^compute\/([^/?#]+)\/monitor$/u;

/**
 * The computer a Happy Cloud settings page `compute/<computerId>/monitor`
 * names, whose system monitor it opens inside Settings › Compute.
 *
 * These pages are not in happy-agent-client's settings list yet, so its parser
 * leaves them unread and this one reads them.
 */
export function happyAgentComputerMonitorLinkParse(page: string): string | undefined {
    const encoded = PAGE.exec(page)?.[1];
    if (encoded === undefined) return undefined;
    try {
        const computerId = decodeURIComponent(encoded);
        return computerId === "" ? undefined : computerId;
    } catch {
        return undefined;
    }
}

/** The computer monitor page a `happy://settings/…` URL names, or nothing for any other URL. */
export function happyAgentComputerMonitorPageOf(url: string): string | undefined {
    if (!url.startsWith(PREFIX)) return undefined;
    const page = url.slice(PREFIX.length);
    return happyAgentComputerMonitorLinkParse(page) === undefined ? undefined : page;
}
