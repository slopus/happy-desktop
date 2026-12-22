import type {
    HappyMessagingChannelId,
    HappyMessagingChannelSnapshot,
    HappyMessagingForwardedFrom,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { createContext } from "react";
import type { HappyMessagingMediaSource } from "./pages/messaging/HappyMessagingAttachments";
import { messagingForwardedName } from "./pages/messaging/messagingConversation";

/**
 * What an agent's chat needs to say of a channel's message forwarded to it:
 * the people and channels it names, and where its files are read until it is
 * sent. The app provides it once around its surfaces; absent, as in the
 * blueprint, a forwarded message is from someone and opens nothing.
 */
export interface MessageForwarding {
    readonly people: HappyMessagingChannelSnapshot["people"];
    readonly viewerId?: string;
    /** The names of the channels the reader knows. */
    readonly channelNames: ReadonlyMap<HappyMessagingChannelId, string>;
    readonly sourceOf: (channelId: HappyMessagingChannelId) => HappyMessagingMediaSource;
    /** Takes the reader to where a forwarded message was written. */
    readonly onOriginOpen?: (origin: NonNullable<HappyMessagingForwardedFrom["origin"]>) => void;
}

export const MessageForwardingContext = createContext<MessageForwarding | undefined>(undefined);

/** "Forwarded from Ada", and in which channel where that is one the reader knows. */
export function messageForwardedText(
    from: HappyMessagingForwardedFrom,
    { people, channelNames }: Pick<MessageForwarding, "people" | "channelNames">,
): string {
    const words = t().surfaces.channelReplies;
    const name = messagingForwardedName(from, people);
    const channel = from.origin ? channelNames.get(from.origin.channelId) : undefined;
    return channel === undefined
        ? words.forwardedFrom({ name })
        : words.forwardedFromChannel({ name, channel });
}
