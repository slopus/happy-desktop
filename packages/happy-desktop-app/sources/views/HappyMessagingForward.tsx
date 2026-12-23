import { t } from "happy-desktop-i18n";
import {
    type HappyMessagingChannelId,
    type HappyMessagingDialog,
    type HappyMessagingForwardDestination,
    type HappyMessagingForwarding,
    type HappyMessagingJoinedChannel,
    type HappyMessagingSidebarChats,
    type HappyMessagingSnapshot,
    type HappyMessagingStore,
} from "happy-desktop-state";
import {
    HappyMessagingForwardPicker,
    MessageForwardingContext,
    localListTime,
    messagingLastMessagePreview,
    type CommandPaletteCommandRow,
    type CommandPaletteResultsSection,
    type SidebarItem,
    type MessageForwarding,
    type SidebarSection,
} from "happy-desktop-ui";
import { useSyncExternalStore, type ReactNode } from "react";
import { commandPaletteIndexMove, commandPaletteTextRank } from "../commandPaletteResults";
import { SIDEBAR_LAYOUT_RECENTS_SECTION } from "../sidebarLayoutSections";
import {
    messagingChannelNames,
    messagingChannelRow,
    messagingPersonRow,
    messagingRowChannelId,
} from "./HappyMessagingView";

type ForwardDialog = Extract<HappyMessagingDialog, { readonly kind: "forward" }>;

/** An agent's conversation the reader may write in, as the sidebar draws it. */
export interface HappyMessagingForwardAgent {
    readonly agentId: string;
    /** When it last moved, or 0 where that is not known. */
    readonly at: number;
    readonly row: SidebarItem;
}

/** What choosing one row does: goes to a chat, or makes a direct message with someone first. */
export type HappyMessagingChatChoice =
    | HappyMessagingForwardDestination
    | { readonly userId: string };

/** What a picker of one chat lists from: the chats as they stood when it opened, and what is typed. */
export interface HappyMessagingChatPicker {
    readonly openedAt: number;
    readonly pinned: readonly HappyMessagingForwardDestination[];
    readonly recent: readonly HappyMessagingForwardDestination[];
    readonly every: readonly HappyMessagingForwardDestination[];
    readonly query: string;
    /** The person whose new direct message is being made, or could not be. */
    readonly person?: { readonly userId: string; readonly error?: { readonly message: string } };
    /** The chat left out while nothing is typed: the one the thing already is in. */
    readonly source?: HappyMessagingChannelId;
}

/**
 * The chats a sidebar draws, pinned and recent, in its own order; a split
 * counts as its two. Its pages, Spaces, and widgets are none.
 */
export function messagingSidebarChats(
    sections: readonly SidebarSection[] | undefined,
    agents: readonly HappyMessagingForwardAgent[],
): HappyMessagingSidebarChats {
    const agentOfRow = new Map(agents.map(({ row, agentId }) => [row.id, agentId]));
    const chatOf = ({ id }: SidebarItem): HappyMessagingForwardDestination | undefined => {
        const channelId = messagingRowChannelId(id);
        if (channelId !== undefined) return { kind: "channel", channelId };
        const agentId = agentOfRow.get(id);
        return agentId === undefined ? undefined : { kind: "agent", agentId };
    };
    const chatsOf = (shown: readonly SidebarSection[], recents: boolean) =>
        shown
            .filter(({ id }) => (id === SIDEBAR_LAYOUT_RECENTS_SECTION) === recents)
            .flatMap(({ items }) => items)
            .flatMap((item): readonly SidebarItem[] => item.halves ?? [item])
            .flatMap((item) => chatOf(item) ?? []);
    return {
        ...(sections === undefined
            ? {}
            : {
                  sidebar: { pinned: chatsOf(sections, false), recent: chatsOf(sections, true) },
              }),
        agents: agents.map(({ agentId, at }) => ({ agentId, at })),
    };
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
                      ...(item.placeholderSeed ? { placeholderSeed: item.placeholderSeed } : {}),
                      ...(item.grayscale ? { grayscale: true } : {}),
                  },
              }),
    };
}

/**
 * What the picker lists. With nothing typed, the sidebar's own chats but the
 * one the message is in; otherwise every chat found by its name or its
 * people, the best match first, then teammates with no direct message yet.
 */
export function messagingChatPickerList(
    snapshot: HappyMessagingSnapshot,
    dialog: HappyMessagingChatPicker,
    agents: readonly HappyMessagingForwardAgent[],
): {
    readonly sections: readonly CommandPaletteResultsSection[];
    readonly choices: readonly HappyMessagingChatChoice[];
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
    const agentOf = new Map(agents.map((agent) => [agent.agentId, agent]));
    /** The rows of the chats that are still there. */
    const held = (chats: readonly HappyMessagingForwardDestination[]) =>
        chats.flatMap(
            (
                chat,
            ): readonly {
                readonly chat: HappyMessagingForwardDestination;
                readonly row: CommandPaletteCommandRow;
            }[] => {
                if (chat.kind === "channel") {
                    const entry = entries.get(chat.channelId);
                    return entry === undefined ? [] : [{ chat, row: chatRow(entry) }];
                }
                const agent = agentOf.get(chat.agentId);
                return agent === undefined
                    ? []
                    : [
                          {
                              chat,
                              row: {
                                  ...rowOf(agent.agentId, agent.row),
                                  preview: null,
                                  ...(agent.at > 0
                                      ? { time: localListTime(agent.at, dialog.openedAt) }
                                      : {}),
                              },
                          },
                      ];
            },
        );
    const query = dialog.query.trim().replace(/^#/u, "").toLowerCase();
    if (query === "") {
        const source = dialog.source;
        const elsewhere = (chats: readonly HappyMessagingForwardDestination[]) =>
            held(chats.filter((chat) => chat.kind !== "channel" || chat.channelId !== source));
        const pinned = elsewhere(dialog.pinned);
        const recent = elsewhere(dialog.recent);
        return {
            sections: [
                { id: "pinned", caption: words.pinned, rows: pinned.map(({ row }) => row) },
                { id: "recent", caption: words.recent, rows: recent.map(({ row }) => row) },
            ],
            choices: [...pinned, ...recent].map(({ chat }) => chat),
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
    const chats = found(held(dialog.every), ({ row }) => row.title);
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
            { id: "chats", rows: chats.map(({ row }) => row) },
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
        choices: [...chats.map(({ chat }) => chat), ...others.map(({ id }) => ({ userId: id }))],
    };
}

/** The picker, on the messaging store's own dialog. */
export function HappyMessagingForwardSurface(props: {
    store: HappyMessagingStore;
    snapshot: HappyMessagingSnapshot;
    dialog: ForwardDialog;
    agents: readonly HappyMessagingForwardAgent[];
    /** Attaches the message to this chat's draft and opens it. */
    onChoose: (
        chat: HappyMessagingForwardDestination,
        forwarding: HappyMessagingForwarding,
    ) => void;
}) {
    const { store, dialog } = props;
    const { sections, choices } = messagingChatPickerList(
        props.snapshot,
        { ...dialog, source: dialog.forwarding.message.channelId },
        props.agents,
    );
    const choose = (index: number) => {
        const choice = choices[Math.min(index, choices.length - 1)];
        if (choice === undefined) return;
        const { forwarding } = dialog;
        if ("kind" in choice) {
            store.dialogClose();
            props.onChoose(choice, forwarding);
        } else
            void store.messageForwardPersonChoose(choice.userId).then((channelId) => {
                if (channelId !== undefined)
                    props.onChoose({ kind: "channel", channelId }, forwarding);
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

/** The channel names each messaging store last had, kept while none changed. */
const namesHeld = new WeakMap<HappyMessagingStore, ReadonlyMap<HappyMessagingChannelId, string>>();

function channelNamesOf(store: HappyMessagingStore): ReadonlyMap<HappyMessagingChannelId, string> {
    const held = namesHeld.get(store);
    const names = messagingChannelNames(store.get());
    if (held?.size === names.size && [...names].every(([id, name]) => held.get(id) === name))
        return held;
    namesHeld.set(store, names);
    return names;
}

/**
 * Gives the agents' chats under it what they say of a message forwarded to
 * them, by the people and channels messaging holds. Read here so that a new
 * message anywhere draws none of them again.
 */
export function HappyMessagingForwardingProvider(props: {
    store: HappyMessagingStore;
    sourceOf: MessageForwarding["sourceOf"];
    onOriginOpen: NonNullable<MessageForwarding["onOriginOpen"]>;
    children: ReactNode;
}) {
    const { store, sourceOf, onOriginOpen } = props;
    const people = useSyncExternalStore(store.subscribe, () => store.get().people);
    const viewerId = useSyncExternalStore(store.subscribe, () => store.get().viewerId);
    const channelNames = useSyncExternalStore(store.subscribe, () => channelNamesOf(store));
    return (
        <MessageForwardingContext
            value={{
                people,
                channelNames,
                sourceOf,
                onOriginOpen,
                ...(viewerId === undefined ? {} : { viewerId }),
            }}
        >
            {props.children}
        </MessageForwardingContext>
    );
}
