import { createContext } from "react";
import {
    happyMessagingChannelTitle,
    type HappyAgentSharesStore,
    type HappyAgentShareTarget,
    type HappyMessagingSnapshot,
} from "happy-desktop-state";
import type { ShareAction } from "happy-desktop-ui";

/**
 * The addressed server's Share sheet, for anything drawn under it to open:
 * a message, an attachment, a person, a vault file, a settings page.
 */
export const AppSharesContext = createContext<HappyAgentSharesStore | undefined>(undefined);

/**
 * Does what a Share menu's row asks: Copy link puts the target's link on the
 * clipboard, and the window says "Copied" for a moment; Send to… opens the
 * picker of one chat.
 */
export function appShareAct(
    shares: HappyAgentSharesStore,
    target: HappyAgentShareTarget,
    action: ShareAction,
): void {
    if (action === "link") void navigator.clipboard?.writeText(shares.linkCopy(target));
    else shares.shareOpen(target);
}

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

/**
 * The channels and direct messages the reader is in, by ID, under the titles
 * the sidebar gives them, for a link to one (shared as its surface) to read
 * as and preview with.
 */
export const AppChannelNamesContext = createContext<ReadonlyMap<string, string> | undefined>(
    undefined,
);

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
