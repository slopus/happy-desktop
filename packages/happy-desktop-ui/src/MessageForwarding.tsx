import {
    agentAuthor,
    type HappyMessagingChannelId,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingForwardedFrom,
    type HappyMessagingForwardedPlace,
    type HappyMessagingQuoted,
} from "happy-desktop-state";
import { createContext } from "react";
import type { HappyMessagingMediaSource } from "./pages/messaging/HappyMessagingAttachments";
import type { MessageReplyTo } from "./Message";
import {
    messagingConversationReferences,
    messagingForwardedName,
    messagingForwardedText,
    messagingMessageExcerpt,
    messagingMessageThumbnail,
    messagingNameMarked,
    type MessagingForwardedPlace,
} from "./pages/messaging/messagingConversation";

/**
 * What an agent's chat needs to say of a message forwarded to it or answered in it:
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

/**
 * Where the reader finds the messages forwarded ones were made from. Apart
 * from `MessageForwarding`, so that a renamed task draws only the lines over
 * forwarded messages again.
 */
export interface MessageForwardedPlaces {
    /** What a place is called now; `undefined` for one the reader cannot open, or not read yet. */
    readonly placeOf: (place: HappyMessagingForwardedPlace) => MessagingForwardedPlace | undefined;
    /** Takes the reader to the message there. */
    readonly onOpen: (place: HappyMessagingForwardedPlace) => void;
}

export const MessageForwardedPlacesContext = createContext<MessageForwardedPlaces | undefined>(
    undefined,
);

/**
 * The message an agent's chat answers, as its quote says it: whose it is, by
 * the name it has in that chat, how it begins, and its first picture.
 */
export function messageQuotedLine(
    { from, message, files }: HappyMessagingQuoted,
    naming: Pick<MessageForwarding, "people" | "viewerId"> | undefined,
): Pick<MessageReplyTo, "author" | "excerpt" | "thumbnail"> {
    const people = naming?.people ?? PEOPLE_NONE;
    const thumbnail = messagingMessageThumbnail(message, (digest) => files.get(digest));
    return {
        author:
            from.agent === null
                ? messagingNameMarked(messagingForwardedName(from, people), from)
                : (from.agent.name ?? agentAuthor.displayName),
        excerpt: messagingMessageExcerpt(
            message,
            messagingConversationReferences(people, naming?.viewerId),
        ),
        ...(thumbnail ? { thumbnail } : {}),
    };
}

const PEOPLE_NONE: MessageForwarding["people"] = new Map();

/** "Forwarded from Ada", and in which channel or chat where that is one the reader can open. */
export function messageForwardedText(
    from: HappyMessagingForwardedFrom,
    { people, channelNames }: Pick<MessageForwarding, "people" | "channelNames">,
    place: MessagingForwardedPlace | undefined,
): string {
    const channel = from.origin ? channelNames.get(from.origin.channelId) : undefined;
    return messagingForwardedText(from, channel, people, place);
}
