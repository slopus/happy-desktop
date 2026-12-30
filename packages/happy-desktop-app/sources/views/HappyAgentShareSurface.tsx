import { useSyncExternalStore } from "react";
import {
    happyMessagingStoreNoop,
    type HappyAgentShareGives,
    type HappyAgentSharesStore,
    type HappyMessagingChatDestination,
    type HappyMessagingSnapshot,
} from "happy-desktop-state";
import { HappyAgentShareDialog } from "happy-desktop-ui";
import { commandPaletteIndexMove } from "../commandPaletteResults";
import { messagingChatPickerList, type HappyMessagingChatAgent } from "./HappyMessagingChatPicker";

/**
 * The Share dialog of one connection, while one is open: Copy link, then
 * one chat to send it to. Choosing a chat closes the sheet and hands the owner
 * the chat and what its draft is given, the link or the message being
 * forwarded; choosing a person with no direct message yet makes one first.
 */
export function HappyAgentShareSurface(props: {
    readonly shares: HappyAgentSharesStore;
    /** The people and channels messaging holds; absent where the server has none. */
    readonly messaging?: HappyMessagingSnapshot;
    /** Every agent conversation the reader may write in, as the sidebar draws it. */
    readonly agents: readonly HappyMessagingChatAgent[];
    /** Gives the chat's draft the link or the message, and opens it with the caret there. */
    readonly onSend: (chat: HappyMessagingChatDestination, gives: HappyAgentShareGives) => void;
}) {
    const { shares } = props;
    const snapshot = useSyncExternalStore(shares.subscribe, shares.get, shares.get);
    const dialog = snapshot.dialog;
    if (!dialog) return null;
    const messaging = props.messaging ?? happyMessagingStoreNoop.get();
    const { gives, target } = dialog;
    const { sections, choices } = messagingChatPickerList(
        messaging,
        {
            openedAt: dialog.openedAt,
            pinned: dialog.chats.pinned,
            recent: dialog.chats.recent,
            every: dialog.chats.every,
            query: dialog.query,
            ...(dialog.person ? { person: dialog.person } : {}),
        },
        props.agents,
    );
    const choose = (index: number) => {
        const choice = choices[Math.min(index, choices.length - 1)];
        if (choice === undefined) return;
        if ("kind" in choice) {
            shares.shareClose();
            props.onSend(choice, gives);
        } else
            void shares.personChoose(choice.userId).then((channelId) => {
                if (channelId !== undefined) props.onSend({ kind: "channel", channelId }, gives);
            });
    };
    return (
        <HappyAgentShareDialog
            activeIndex={dialog.activeIndex}
            copied={snapshot.copied}
            onActiveIndexChange={shares.activeIndexUpdate}
            onChoose={choose}
            onClose={shares.shareClose}
            {...(target
                ? {
                      // The clipboard write starts inside the press, which keeps its permission.
                      onCopy: () => void navigator.clipboard?.writeText(shares.linkCopy(target)),
                  }
                : {})}
            {...(gives.kind === "forward" ? { forward: true } : {})}
            onQueryChange={shares.queryUpdate}
            onSelectionMove={(direction) =>
                shares.activeIndexUpdate(
                    commandPaletteIndexMove(dialog.activeIndex, direction, choices.length),
                )
            }
            query={dialog.query}
            sections={sections}
            title={target?.title ?? ""}
        />
    );
}
