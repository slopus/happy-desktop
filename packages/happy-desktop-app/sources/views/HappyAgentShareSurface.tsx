import { useSyncExternalStore } from "react";
import {
    happyAgentShareMarkdown,
    happyMessagingStoreNoop,
    type HappyAgentSharesStore,
    type HappyMessagingForwardDestination,
    type HappyMessagingSnapshot,
} from "happy-desktop-state";
import { HappyAgentShareDialog } from "happy-desktop-ui";
import { commandPaletteIndexMove } from "../commandPaletteResults";
import { messagingChatPickerList, type HappyMessagingForwardAgent } from "./HappyMessagingForward";

/**
 * The Share dialog of one connection, while one is open: Copy link, then
 * one chat to send it to. Choosing a chat closes the sheet and hands the owner
 * the chat and the link as it is written into a draft; choosing a person with
 * no direct message yet makes one first.
 */
export function HappyAgentShareSurface(props: {
    readonly shares: HappyAgentSharesStore;
    /** The people and channels messaging holds; absent where the server has none. */
    readonly messaging?: HappyMessagingSnapshot;
    /** Every agent conversation the reader may write in, as the sidebar draws it. */
    readonly agents: readonly HappyMessagingForwardAgent[];
    /** Opens the chat with `text` written at the end of its draft and the caret after it. */
    readonly onSend: (chat: HappyMessagingForwardDestination, text: string) => void;
}) {
    const { shares } = props;
    const snapshot = useSyncExternalStore(shares.subscribe, shares.get, shares.get);
    const dialog = snapshot.dialog;
    if (!dialog) return null;
    const { sections, choices } = messagingChatPickerList(
        props.messaging ?? happyMessagingStoreNoop.get(),
        {
            openedAt: dialog.openedAt,
            ...dialog.chats,
            query: dialog.query,
            ...(dialog.person ? { person: dialog.person } : {}),
        },
        props.agents,
    );
    const text = happyAgentShareMarkdown(dialog.target.title, dialog.link);
    const choose = (index: number) => {
        const choice = choices[Math.min(index, choices.length - 1)];
        if (choice === undefined) return;
        if ("kind" in choice) {
            shares.shareClose();
            props.onSend(choice, text);
        } else
            void shares.personChoose(choice.userId).then((channelId) => {
                if (channelId !== undefined) props.onSend({ kind: "channel", channelId }, text);
            });
    };
    return (
        <HappyAgentShareDialog
            activeIndex={dialog.activeIndex}
            copied={snapshot.copied}
            onActiveIndexChange={shares.activeIndexUpdate}
            onChoose={choose}
            onClose={shares.shareClose}
            // The clipboard write starts inside the press, which keeps its permission.
            onCopy={() => void navigator.clipboard?.writeText(shares.linkCopy(dialog.target))}
            onQueryChange={shares.queryUpdate}
            onSelectionMove={(direction) =>
                shares.activeIndexUpdate(
                    commandPaletteIndexMove(dialog.activeIndex, direction, choices.length),
                )
            }
            query={dialog.query}
            sections={sections}
            title={dialog.target.title}
        />
    );
}
