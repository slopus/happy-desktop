import { createContext } from "react";
import {
    happyMessageLinkFormat,
    happyMessagingChannelTitle,
    type HappyAgentShareTarget,
    type HappyAgentSharesStore,
    type HappyMessagingSnapshot,
} from "happy-desktop-state";
import type { MessageReferenceResources } from "./messageReferences";

/**
 * The addressed server's Share sheet, for anything drawn under it to open:
 * a message, an attachment, a person, a vault file, a settings page.
 */
export const AppSharesContext = createContext<HappyAgentSharesStore | undefined>(undefined);

/** The longest title a shared message is sent under: its first words. */
const MESSAGE_TITLE_LENGTH = 60;

/**
 * What a message is called when it is shared: its first line, cut to a
 * title's length, as plain words. A message of no words (a photo, a file) is
 * called nothing, and the sheet says it shares a message.
 */
export function messageShareTitle(text: string): string {
    const line =
        text
            .split("\n")
            .map((entry) => entry.trim())
            .find((entry) => entry !== "") ?? "";
    const plain = line.replace(/[*_`~#>[\]]/gu, "").replace(/\(https?:[^)]*\)/gu, "");
    return plain.length > MESSAGE_TITLE_LENGTH
        ? `${plain.slice(0, MESSAGE_TITLE_LENGTH - 1).trimEnd()}…`
        : plain;
}

/** A message as the sheet shares it: called by its first words, reached by its link. */
export function messageShareTarget(
    text: string,
    link: Parameters<typeof happyMessageLinkFormat>[0],
): HappyAgentShareTarget {
    return { kind: "message", title: messageShareTitle(text), url: happyMessageLinkFormat(link) };
}

/**
 * The channels and direct messages the reader is in, by ID, under the titles
 * the sidebar gives them, for a link to one (shared as its surface) to read
 * as and preview with.
 */
export const AppChannelNamesContext = createContext<ReadonlyMap<string, string> | undefined>(
    undefined,
);

/**
 * The computers and repositories of the server on screen, which a link to one
 * reads as and opens; absent anywhere but on a Happy Cloud server. The window
 * subscribes to their names once, for every surface that shows messages.
 */
export const AppResourcesContext = createContext<MessageReferenceResources | undefined>(undefined);

const channelNamesHeld = new WeakMap<HappyMessagingSnapshot, ReadonlyMap<string, string>>();

/** The channel titles of one messaging snapshot, the same map while the snapshot is. */
export function messagingChannelNamesOf(
    snapshot: HappyMessagingSnapshot,
): ReadonlyMap<string, string> {
    const held = channelNamesHeld.get(snapshot);
    if (held !== undefined) return held;
    const names = new Map(
        [...snapshot.channels, ...snapshot.dms, ...snapshot.hidden].map(({ channel }) => [
            channel.id as string,
            happyMessagingChannelTitle(channel, snapshot.people, snapshot.viewerId),
        ]),
    );
    channelNamesHeld.set(snapshot, names);
    return names;
}
