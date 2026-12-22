import { t } from "happy-desktop-i18n";
import {
    happyMessagingChannelTitle,
    type HappyMessagingChannelId,
    type HappyMessagingDialog,
    type HappyMessagingForwarding,
    type HappyMessagingJoinedChannel,
    type HappyMessagingSidebarChats,
    type HappyMessagingSnapshot,
    type HappyMessagingStore,
} from "happy-desktop-state";
import {
    HappyMessagingForwardPicker,
    localListTime,
    messagingLastMessagePreview,
    type CommandPaletteCommandRow,
    type CommandPaletteResultsSection,
    type SidebarItem,
    type SidebarSection,
} from "happy-desktop-ui";
import { commandPaletteIndexMove, commandPaletteTextRank } from "../commandPaletteResults";
import { SIDEBAR_LAYOUT_RECENTS_SECTION } from "../sidebarLayoutSections";
import {
    messagingChannelRow,
    messagingPersonRow,
    messagingRowChannelId,
} from "./HappyMessagingView";

type ForwardDialog = Extract<HappyMessagingDialog, { readonly kind: "forward" }>;

/** What choosing one row does: opens a chat, or makes a direct message with someone. */
type ForwardChoice = { readonly channelId: HappyMessagingChannelId } | { readonly userId: string };

/** The chats a sidebar draws, pinned and recent, in its own order; a split counts as its two. */
export function messagingSidebarChats(
    sections: readonly SidebarSection[],
): HappyMessagingSidebarChats {
    const chatsOf = (recents: boolean) =>
        sections
            .filter(({ id }) => (id === SIDEBAR_LAYOUT_RECENTS_SECTION) === recents)
            .flatMap(({ items }) => items)
            .flatMap((item): readonly SidebarItem[] => item.halves ?? [item])
            .flatMap(({ id }) => messagingRowChannelId(id) ?? []);
    return { pinned: chatsOf(false), recent: chatsOf(true) };
}

/** A sidebar row's mark and name, as a two-line list draws them. */
function rowOf(id: string, item: SidebarItem): CommandPaletteCommandRow {
    return {
        kind: "command",
        id,
        title: item.label,
        ...(item.contextAvatars?.length
            ? {
                  faces: item.contextAvatars.map((face) => ({
                      id: face.id,
                      initials: face.initials ?? face.label.slice(0, 1).toUpperCase(),
                      ...(face.imageUrl ? { imageUrl: face.imageUrl } : {}),
                      ...(face.placeholderSeed ? { placeholderSeed: face.placeholderSeed } : {}),
                  })),
              }
            : {
                  avatar: {
                      initials: item.initials ?? item.label.slice(0, 1).toUpperCase(),
                      type: "agent",
                      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
                      ...(item.icon ? { icon: item.icon } : {}),
                  },
              }),
    };
}

/**
 * What the picker lists. With nothing typed, the sidebar's own chats but the
 * one the message is in; otherwise every chat found by its name or its
 * people, the best match first, then teammates with no direct message yet.
 */
function forwardList(
    snapshot: HappyMessagingSnapshot,
    dialog: ForwardDialog,
): {
    readonly sections: readonly CommandPaletteResultsSection[];
    readonly choices: readonly ForwardChoice[];
} {
    const words = t().surfaces.messaging.forward;
    const { people, viewerId } = snapshot;
    const entries = new Map(
        [...snapshot.channels, ...snapshot.dms, ...snapshot.hidden].map((entry) => [
            entry.channel.id,
            entry,
        ]),
    );
    const chatRow = (entry: HappyMessagingJoinedChannel): CommandPaletteCommandRow => {
        const { lastMessage, channel } = entry;
        const at = lastMessage?.createdAt ?? channel.lastMessageAt;
        return {
            ...rowOf(channel.id, messagingChannelRow(entry, snapshot)),
            ...(lastMessage
                ? { preview: messagingLastMessagePreview(lastMessage, people, viewerId) }
                : {}),
            ...(at === null ? {} : { time: localListTime(at, dialog.openedAt) }),
        };
    };
    const held = (ids: readonly HappyMessagingChannelId[]) =>
        ids.flatMap((id) => entries.get(id) ?? []);
    const query = dialog.query.trim().replace(/^#/u, "").toLowerCase();
    if (query === "") {
        const source = dialog.forwarding.message.channelId;
        const pinned = held(dialog.pinned.filter((id) => id !== source));
        const recent = held(dialog.recent.filter((id) => id !== source));
        return {
            sections: [
                { id: "pinned", caption: words.pinned, rows: pinned.map(chatRow) },
                { id: "recent", caption: words.recent, rows: recent.map(chatRow) },
            ],
            choices: [...pinned, ...recent].map(({ channel }) => ({ channelId: channel.id })),
        };
    }
    /** Those whose name answers the query, best first and otherwise as they came. */
    const found = <Item,>(items: readonly Item[], nameOf: (item: Item) => string) =>
        items
            .flatMap((item) => {
                const rank = commandPaletteTextRank(nameOf(item), query);
                return rank === undefined ? [] : [{ item, rank }];
            })
            .sort((left, right) => left.rank - right.rank)
            .map(({ item }) => item);
    const chats = found(held(dialog.every), ({ channel }) =>
        happyMessagingChannelTitle(channel, people, viewerId),
    );
    const known = new Set(
        [...entries.values()].flatMap(({ channel }) => {
            const others = channel.dmUserIds?.filter((id) => id !== viewerId) ?? [];
            return others.length === 1 ? others : [];
        }),
    );
    const others = found(
        [...people.values()]
            .filter(({ id }) => id !== viewerId && !known.has(id))
            .sort((left, right) => left.name.localeCompare(right.name)),
        ({ name }) => name,
    );
    return {
        sections: [
            { id: "chats", rows: chats.map(chatRow) },
            {
                id: "people",
                caption: words.people,
                rows: others.map((person): CommandPaletteCommandRow => {
                    const error =
                        dialog.person?.userId === person.id ? dialog.person.error : undefined;
                    return {
                        ...rowOf(`person:${person.id}`, messagingPersonRow(person)),
                        ...(error
                            ? { preview: error.message, previewTone: "danger" }
                            : { preview: t().app.palette.directMessage }),
                    };
                }),
            },
        ],
        choices: [
            ...chats.map(({ channel }) => ({ channelId: channel.id })),
            ...others.map(({ id }) => ({ userId: id })),
        ],
    };
}

/** The picker, on the messaging store's own dialog. */
export function HappyMessagingForwardSurface(props: {
    store: HappyMessagingStore;
    snapshot: HappyMessagingSnapshot;
    dialog: ForwardDialog;
    /** Attaches the message to this chat's draft and opens it. */
    onChoose: (channelId: HappyMessagingChannelId, forwarding: HappyMessagingForwarding) => void;
}) {
    const { store, dialog } = props;
    const { sections, choices } = forwardList(props.snapshot, dialog);
    const choose = (index: number) => {
        const choice = choices[Math.min(index, choices.length - 1)];
        if (choice === undefined) return;
        const { forwarding } = dialog;
        if ("channelId" in choice) {
            store.dialogClose();
            props.onChoose(choice.channelId, forwarding);
        } else
            void store.messageForwardPersonChoose(choice.userId).then((channelId) => {
                if (channelId !== undefined) props.onChoose(channelId, forwarding);
            });
    };
    return (
        <HappyMessagingForwardPicker
            activeIndex={dialog.activeIndex}
            onActiveIndexChange={store.messageForwardActiveIndexUpdate}
            onChoose={choose}
            onClose={store.dialogClose}
            onQueryChange={store.messageForwardQueryUpdate}
            onSelectionMove={(direction) =>
                store.messageForwardActiveIndexUpdate(
                    commandPaletteIndexMove(dialog.activeIndex, direction, choices.length),
                )
            }
            query={dialog.query}
            sections={sections}
        />
    );
}
