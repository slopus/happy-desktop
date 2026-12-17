/**
 * A link to one message (docs/sidebar-folders-mentions-presence.md, 9):
 * `happy://agents/<agentId>/messages/<messageId>` in an agent conversation, or
 * `happy://channels/<channelId>/messages/<messageId>` in a channel or direct
 * message. `@slopus/happy-agent-client` does not read either form yet, so they
 * are read here, strictly: anything else is not one.
 */
export type HappyMessageLink =
    | { readonly kind: "agent"; readonly agentId: string; readonly messageId: string }
    | { readonly kind: "channel"; readonly channelId: string; readonly messageId: string };

/** The server's IDs: 2-96 lowercase ASCII letters and digits, starting with a letter. */
const ID = "[a-z][a-z0-9]{1,95}";
const MESSAGE_LINK = new RegExp(`^happy://(agents|channels)/(${ID})/messages/(${ID})$`, "u");

export function happyMessageLinkParse(url: string): HappyMessageLink | undefined {
    const match = MESSAGE_LINK.exec(url);
    if (match === null) return undefined;
    const [, host, id = "", messageId = ""] = match;
    return host === "agents"
        ? { kind: "agent", agentId: id, messageId }
        : { kind: "channel", channelId: id, messageId };
}

/** The link to one message, the form "Copy link" copies. */
export function happyMessageLinkFormat(link: HappyMessageLink): string {
    return link.kind === "agent"
        ? `happy://agents/${link.agentId}/messages/${link.messageId}`
        : `happy://channels/${link.channelId}/messages/${link.messageId}`;
}
