import { formatHappyMessageUrl, parseHappyUrl } from "happy-desktop-client";

/**
 * A link to one message (docs/sidebar-folders-mentions-presence.md, 9):
 * `happy://agents/<agentId>/messages/<messageId>` in an agent conversation, or
 * `happy://channels/<channelId>/messages/<messageId>` in a channel or direct
 * message. The grammar is `happy-desktop-client`'s; this reads the form with
 * no instance, as the app opens it, strictly: anything else is not one.
 */
export type HappyMessageLink =
    | { readonly kind: "agent"; readonly agentId: string; readonly messageId: string }
    | { readonly kind: "channel"; readonly channelId: string; readonly messageId: string };

export function happyMessageLinkParse(url: string): HappyMessageLink | undefined {
    const link = parseHappyUrl(url);
    if (link?.type !== "message" || link.instanceId !== undefined) return undefined;
    const { kind, ownerId, messageId } = link.message;
    return kind === "agent"
        ? { kind: "agent", agentId: ownerId, messageId }
        : { kind: "channel", channelId: ownerId, messageId };
}

/** The link to one message, the form "Copy link" copies. */
export function happyMessageLinkFormat(link: HappyMessageLink): string {
    return formatHappyMessageUrl(
        link.kind === "agent"
            ? { kind: "agent", ownerId: link.agentId, messageId: link.messageId }
            : { kind: "channel", ownerId: link.channelId, messageId: link.messageId },
    );
}
