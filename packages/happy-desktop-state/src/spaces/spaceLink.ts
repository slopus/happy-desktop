/** A Space on the current server, opened live or as its draft. */
export interface HappyAgentSpaceLink {
    readonly spaceId: string;
    readonly preview: boolean;
}

const PREFIX = "happy://spaces/";
const PREVIEW = "?preview=true";

export function happyAgentSpaceIdValid(value: string): boolean {
    return /^[a-z][a-z0-9]{23}$/u.test(value);
}

/** Only the two internal forms the Space tools supply, with no other query or fragment. */
export function happyAgentSpaceLinkParse(url: string): HappyAgentSpaceLink | undefined {
    if (!url.startsWith(PREFIX)) return undefined;
    const preview = url.endsWith(PREVIEW);
    const spaceId = url.slice(PREFIX.length, preview ? -PREVIEW.length : undefined);
    return happyAgentSpaceIdValid(spaceId) ? { spaceId, preview } : undefined;
}
