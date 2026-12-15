import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import type { HappyAgentPluginImage } from "./happyAgentPluginsStore.js";

/** What kind of access a picker section offers, in the order the picker lists them. */
export type HappyAgentProviderGroupKind = "subscription" | "api" | "plugin";

export const HAPPY_AGENT_PROVIDER_GROUP_KINDS: readonly HappyAgentProviderGroupKind[] = [
    "subscription",
    "api",
    "plugin",
];

/**
 * The picker section a provider belongs to, as the server assigns it: a
 * vendor's subscriptions, a vendor's API keys, one custom endpoint, or one
 * plugin's provider, which carries the plugin's picture.
 */
export interface HappyAgentProviderGroup {
    readonly id: string;
    readonly name: string;
    readonly kind: HappyAgentProviderGroupKind;
    readonly image?: HappyAgentPluginImage;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** A plugin's picture as the server describes it, `{ digest, thumbhash }`, served from `endpoint`; null without one. */
export function happyAgentPluginImageRead(
    endpoint: string,
    value: unknown,
): HappyAgentPluginImage | null {
    const image = recordOf(value);
    const digest = typeof image?.digest === "string" && image.digest ? image.digest : null;
    if (digest === null) return null;
    const thumbhash =
        typeof image?.thumbhash === "string" && image.thumbhash ? image.thumbhash : null;
    return {
        url: happyAgentImageUrl(
            endpoint,
            `/v0/plugins/images/${encodeURIComponent(digest)}`,
            thumbhash ?? digest,
        ),
        thumbhash,
    };
}

/**
 * A provider's `group` as the server sends it; undefined from a server that
 * does not. Its picture is read only where the server's address is known.
 */
export function happyAgentProviderGroupRead(
    value: unknown,
    endpoint: string | undefined,
): HappyAgentProviderGroup | undefined {
    const group = recordOf(value);
    if (
        typeof group?.id !== "string" ||
        typeof group.name !== "string" ||
        !HAPPY_AGENT_PROVIDER_GROUP_KINDS.includes(group.kind as HappyAgentProviderGroupKind)
    )
        return undefined;
    const image = endpoint === undefined ? null : happyAgentPluginImageRead(endpoint, group.image);
    return {
        id: group.id,
        name: group.name,
        kind: group.kind as HappyAgentProviderGroupKind,
        ...(image ? { image } : {}),
    };
}
