import { t } from "happy-desktop-i18n";
import type {
    HappyMessagingChatDestination,
    HappyMessagingJoinedChannel,
    HappyMessagingSnapshot,
} from "happy-desktop-state";
import {
    localListTime,
    messagingLastMessagePreview,
    type CommandPaletteCommandRow,
    type CommandPaletteResultsSection,
    type SidebarItem,
} from "happy-desktop-ui";
import { commandPaletteTextRank } from "../commandPaletteResults";
import { messagingChannelRow, messagingPersonRow } from "./HappyMessagingView";

/** An agent's conversation the reader may write in, as the sidebar draws it. */
export interface HappyMessagingChatAgent {
    readonly agentId: string;
    /** When it last moved, or 0 where that is not known. */
    readonly at: number;
    readonly row: SidebarItem;
}

/** What choosing one row does: goes to a chat, or makes a direct message with someone first. */
export type HappyMessagingChatChoice = HappyMessagingChatDestination | { readonly userId: string };

/** What a picker of one chat lists from: the chats as they stood when it opened, and what is typed. */
export interface HappyMessagingChatPicker {
    readonly openedAt: number;
    readonly pinned: readonly HappyMessagingChatDestination[];
    readonly recent: readonly HappyMessagingChatDestination[];
    readonly every: readonly HappyMessagingChatDestination[];
    readonly query: string;
    /** The person whose new direct message is being made, or could not be. */
    readonly person?: { readonly userId: string; readonly error?: { readonly message: string } };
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
 * What the picker lists. With nothing typed, the sidebar's own chats; otherwise every chat found by its name or its
 * people, the best match first, then teammates with no direct message yet.
 */
export function messagingChatPickerList(
    snapshot: HappyMessagingSnapshot,
    dialog: HappyMessagingChatPicker,
    agents: readonly HappyMessagingChatAgent[],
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
        // The direct message with the person something could not be shared with says why.
        const others = channel.dmUserIds?.filter((id) => id !== viewerId) ?? [];
        const error =
            others.length === 1 && dialog.person?.userId === others[0]
                ? dialog.person.error
                : undefined;
        return {
            ...rowOf(channel.id, messagingChannelRow(entry, snapshot)),
            ...(error
                ? { preview: error.message, previewTone: "danger" as const }
                : lastMessage
                  ? { preview: messagingLastMessagePreview(lastMessage, people, viewerId) }
                  : {}),
            ...(at === null ? {} : { time: localListTime(at, dialog.openedAt) }),
        };
    };
    const agentOf = new Map(agents.map((agent) => [agent.agentId, agent]));
    /** The rows of the chats that are still there. */
    const held = (chats: readonly HappyMessagingChatDestination[]) =>
        chats.flatMap(
            (
                chat,
            ): readonly {
                readonly chat: HappyMessagingChatDestination;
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
        const pinned = held(dialog.pinned);
        const recent = held(dialog.recent);
        return {
            sections: [
                { id: "pinned", caption: words.pinned, rows: pinned.map(({ row }) => row) },
                { id: "recent", caption: words.recent, rows: recent.map(({ row }) => row) },
            ],
            choices: [...pinned, ...recent].map(({ chat }) => chat),
        };
    }
    /** Those whose name answers the query, best first and otherwise as they came. */
    const found = <Item>(items: readonly Item[], nameOf: (item: Item) => string) =>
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
