import { t } from "happy-desktop-i18n";
import { use, useSyncExternalStore, type ReactNode } from "react";
import { AppChannelNamesContext, AppResourcesContext } from "../sharesContext";
import { imageCopy } from "../imageCopy";
import { useLinkPreviews } from "../linkPreviews";
import { useStickers } from "../stickersContext";
import {
    artifactTitlesStoreNoop,
    messageReferencesCreate,
    type MessageReferenceEntities,
    type MessageReferenceSurfaces,
} from "../messageReferences";
import { useHappyMessagingChannelCalls } from "../calls/AppHappyCalls";
import {
    conversationInlinePagesCreate,
    inlineArtifactsStoreNoop,
} from "../conversationInlinePages";
import {
    happyMessagingChannelItems,
    happyMessagingChannelTitle,
    happyMessagingSideStoreCreate,
    happyMessagingUnread,
    type HappyAgentAgentTitlesStore,
    type HappyAgentArtifactId,
    type HappyAgentArtifactTitlesStore,
    type HappyAgentGroupId,
    type HappyAgentInlineArtifactsStore,
    type HappyCallsHistoryStore,
    type HappyCallsStore,
    type HappyMessagingChannelItem,
    type HappyMessagingChannelId,
    type HappyMessagingChannelStore,
    type HappyMessagingFileDigest,
    type HappyMessagingJoinedChannel,
    type HappyMessagingNotifyLevel,
    type HappyMessagingPerson,
    type HappyMessagingSettingsView,
    type HappyMessagingSideSnapshot,
    type HappyMessagingSideStore,
    type HappyMessagingSnapshot,
    type HappyMessagingStore,
    type HappyMessagingMessage,
    type HappyMessagingMessageId,
    type HappyMessagePinsSnapshot,
    type HappyMessagePinsStore,
    type HappyReceiptsStore,
    type HappyTypingSnapshot,
    type HappyTypingStore,
    happyAgentEntityTile,
} from "happy-desktop-state";
import { conversationReceiptsOf, useReceipts } from "./receipts";
import { typingSentence } from "./typingSentence";
import {
    Banner,
    HappyMessagingBrowseDialog,
    HappyMessagingChannelAbout,
    HappyMessagingChannelCreateDialog,
    HappyMessagingChannelPage,
    type HappyMessagingChannelPageProps,
    HappyMessagingChannelSettingsDialog,
    HappyMessagingDmCreateDialog,
    TabbedPane,
    TaskLayout,
    type LinkOpenHandler,
    type LinkOpenPlacement,
    type MenuItem,
    type SidebarItem,
    type SidebarSection,
    type TabItem,
    PersonOpenContext,
    shareMenuItem,
} from "happy-desktop-ui";

const MESSAGING_ROW_PREFIX = "messaging:";
export const messagingRowId = (id: string) => `${MESSAGING_ROW_PREFIX}${id}`;

/** The channel or direct message a sidebar row stands for, if it is one. */
export function messagingRowChannelId(rowId: string): HappyMessagingChannelId | undefined {
    return rowId.startsWith(MESSAGING_ROW_PREFIX)
        ? (rowId.slice(MESSAGING_ROW_PREFIX.length) as HappyMessagingChannelId)
        : undefined;
}

/** The Direct messages heading's menu item that shows one hidden direct message again. */
const MESSAGING_MENU_SHOW_PREFIX = "show:";

/** The direct message a Direct messages heading menu item shows again, if it is one. */
export function messagingSectionMenuShown(actionId: string): HappyMessagingChannelId | undefined {
    return actionId.startsWith(MESSAGING_MENU_SHOW_PREFIX)
        ? (actionId.slice(MESSAGING_MENU_SHOW_PREFIX.length) as HappyMessagingChannelId)
        : undefined;
}

function initialsOf(name: string): string {
    return name
        .split(/\s+/u)
        .slice(0, 2)
        .map((word) => word.charAt(0))
        .join("");
}

/** The row a channel or direct message is drawn as, wherever the reader's chats are listed. */
export function messagingChannelRow(
    { channel, read }: HappyMessagingJoinedChannel,
    snapshot: HappyMessagingSnapshot,
): SidebarItem {
    const dm = channel.kind === "dm";
    const ids = channel.dmUserIds?.filter((id) => id !== snapshot.viewerId) ?? [];
    const title = happyMessagingChannelTitle(channel, snapshot.people, snapshot.viewerId);
    const face = ids.length === 1 && ids[0] ? snapshot.people.get(ids[0]) : undefined;
    return {
        id: messagingRowId(channel.id),
        kind: "project",
        label: dm ? title : (channel.name ?? ""),
        ...(dm
            ? face?.imageUrl
                ? { imageUrl: face.imageUrl }
                : ids.length > 1
                  ? {
                        contextAvatars: ids.slice(0, 3).map((id) => {
                            const person = snapshot.people.get(id);
                            return {
                                id,
                                label: person?.name ?? t().app.who.someone,
                                placeholderSeed: id,
                                ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
                            };
                        }),
                    }
                  : {
                        initials: initialsOf(title),
                    }
            : channel.avatar
              ? {
                    imageUrl: channel.avatar.url,
                    ...(channel.avatar.icon
                        ? { imageTile: happyAgentEntityTile(channel.avatar.icon) }
                        : {}),
                }
              : { icon: channel.visibility === "private" ? "lock" : "hash" }),
        reorderable: false,
        unread: happyMessagingUnread(read),
        ...(read.unread > 0 ? { badge: read.unread, badgeTone: "unread" } : {}),
    };
}

/** The row of someone the reader has no direct message with yet, as that message's would be. */
export function messagingPersonRow(person: HappyMessagingPerson): SidebarItem {
    return {
        id: messagingRowId(person.id),
        kind: "project",
        label: person.name,
        ...(person.imageUrl
            ? { imageUrl: person.imageUrl }
            : { initials: initialsOf(person.name) }),
    };
}

export function messagingSections(snapshot: HappyMessagingSnapshot): SidebarSection[] {
    if (snapshot.status !== "ready") return [];
    const rows = (entries: readonly HappyMessagingJoinedChannel[]): SidebarSection["items"] =>
        entries.map((entry) => messagingChannelRow(entry, snapshot));
    // Channels, hidden or not joined, are found through the window's search;
    // hidden direct messages from their heading, which offers them while there
    // are any.
    const hiddenDms = snapshot.hidden.filter(({ channel }) => channel.kind === "dm");
    const words = t().app.messaging;
    return [
        {
            id: "messaging-channels",
            label: words.channels,
            items: rows(snapshot.channels),
            ...(snapshot.failure ? { error: snapshot.failure.message } : {}),
            ...(snapshot.channelCreate
                ? { action: { icon: "plus", label: words.newChannel } }
                : {}),
        },
        {
            id: "messaging-dms",
            label: words.directMessages,
            items: rows(snapshot.dms),
            action: { icon: "plus", label: words.newDirectMessage },
            ...(hiddenDms.length === 0
                ? {}
                : {
                      secondaryAction: {
                          icon: "eye-off",
                          label: words.hiddenDirectMessages,
                          reveal: "hover",
                          menuItems: [
                              { kind: "label", label: words.hiddenDirectMessages },
                              ...hiddenDms.map(
                                  ({ channel }): MenuItem => ({
                                      kind: "item",
                                      id: `${MESSAGING_MENU_SHOW_PREFIX}${channel.id}`,
                                      label: words.show({
                                          name: happyMessagingChannelTitle(
                                              channel,
                                              snapshot.people,
                                              snapshot.viewerId,
                                          ),
                                      }),
                                      icon: "eye",
                                  }),
                              ),
                          ],
                      },
                  }),
        },
    ];
}

function levels(): readonly { id: HappyMessagingNotifyLevel; label: string }[] {
    const words = t().app.messaging;
    return [
        { id: "all", label: words.levelAll },
        { id: "mentions", label: words.levelMentions },
        { id: "none", label: words.levelNone },
    ];
}

/** A channel's menu action that opens the picker of its name and icon. */
export const MESSAGING_MENU_EDIT = "edit";
/** A channel's menu action that opens the Share sheet for it. */
export const MESSAGING_MENU_SHARE = "share";

/** The parts of a channel's settings its menu opens, by the menu action that opens each. */
const settingsViews = {
    settings: "about",
    members: "members",
    "members-add": "add",
} as const satisfies Record<string, HappyMessagingSettingsView>;

/**
 * What a channel's or direct message's sidebar row and tab offer. A channel's
 * name, topic, visibility, archiving, and people are in its settings, which
 * the page itself no longer shows a header for; a direct message has none.
 */
export function messagingMenuItems(
    entry: HappyMessagingJoinedChannel,
    /** The reader's own Happy has a conversation for this channel. */
    agent = false,
    /**
     * Whether a channel's name and icon may be edited in the picker here: by
     * whoever may change its settings, its admins and the server's owners.
     */
    iconOffered = false,
    /** Whether the Share sheet can be opened for it here. */
    shareOffered = false,
    /** Whether the reader may change it; Edit is greyed out, never hidden, when not. */
    iconEditable = true,
): MenuItem[] {
    const words = t().app.messaging;
    return [
        ...(shareOffered
            ? ([shareMenuItem(MESSAGING_MENU_SHARE), { kind: "separator" }] satisfies MenuItem[])
            : []),
        ...(agent
            ? ([
                  {
                      kind: "item",
                      id: "agent-open",
                      label: t().app.channelAgent.open,
                      icon: "chat",
                  },
                  { kind: "separator" },
              ] satisfies MenuItem[])
            : []),
        ...(entry.channel.kind === "channel"
            ? ([
                  { kind: "item", id: "settings", label: words.channelSettings, icon: "settings" },
                  { kind: "item", id: "members", label: words.members, icon: "users" },
                  { kind: "item", id: "members-add", label: words.addPeople, icon: "plus" },
                  ...(iconOffered
                      ? ([
                            {
                                kind: "item",
                                id: MESSAGING_MENU_EDIT,
                                label: t().app.menu.edit,
                                icon: "edit",
                                ...(iconEditable ? {} : { disabled: true }),
                            },
                        ] satisfies MenuItem[])
                      : []),
                  { kind: "separator" },
              ] satisfies MenuItem[])
            : []),
        happyMessagingUnread(entry.read)
            ? { kind: "item", id: "read", label: words.markRead }
            : { kind: "item", id: "unread", label: words.markUnread },
        { kind: "separator" },
        { kind: "label", label: words.notificationLevel },
        ...levels().map(
            ({ id, label }): MenuItem => ({
                kind: "item",
                id,
                label,
                checked: entry.membership.notify === id,
            }),
        ),
        { kind: "separator" },
        entry.membership.hidden
            ? { kind: "item", id: "show", label: words.showInSidebar, icon: "eye" }
            : { kind: "item", id: "hide", label: words.hideFromSidebar, icon: "eye-off" },
        ...(entry.channel.kind === "channel"
            ? ([
                  { kind: "separator" },
                  { kind: "item", id: "leave", label: words.leaveChannel, danger: true },
              ] satisfies MenuItem[])
            : []),
    ];
}

export function messagingMenuSelect(
    store: HappyMessagingStore,
    channelId: HappyMessagingChannelId,
    action: string,
    /** Shows the channel with one part of its settings open. */
    onSettingsOpen: (channelId: HappyMessagingChannelId, view: HappyMessagingSettingsView) => void,
    /** Opens the picker of the channel's name and icon; absent where icons are not kept. */
    onIcon?: (
        channelId: HappyMessagingChannelId,
        at: { readonly x: number; readonly y: number },
    ) => void,
    /** Opens the Share dialog for the channel; absent where it cannot be shared. */
    onShare?: (channelId: HappyMessagingChannelId) => void,
    /** Where the menu stood, in window coordinates, for the picker it opens. */
    at: { readonly x: number; readonly y: number } = { x: 0, y: 0 },
): void {
    switch (action) {
        case MESSAGING_MENU_SHARE:
            onShare?.(channelId);
            break;
        case MESSAGING_MENU_EDIT:
            onIcon?.(channelId, at);
            break;
        case "settings":
        case "members":
        case "members-add":
            onSettingsOpen(channelId, settingsViews[action]);
            break;
        case "read":
            store.channelReadMark(channelId);
            break;
        case "unread":
            store.channelUnreadMark(channelId);
            break;
        case "leave":
            store.channelLeave(channelId);
            break;
        case "hide":
        case "show":
            store.channelHiddenUpdate(channelId, action === "hide");
            break;
        case "all":
        case "mentions":
        case "none":
            store.channelNotifyUpdate(channelId, action);
            break;
    }
}

/** What the channels the reader is in are called, for where a message was forwarded from. */
export function messagingChannelNames(
    snapshot: HappyMessagingSnapshot,
): ReadonlyMap<HappyMessagingChannelId, string> {
    return new Map(
        [...snapshot.channels, ...snapshot.hidden].flatMap(({ channel }) =>
            channel.name === null ? [] : [[channel.id, channel.name] as const],
        ),
    );
}

export function HappyMessagingDialogs(props: {
    store: HappyMessagingStore;
    snapshot: HappyMessagingSnapshot;
    onOpen: (channelId: HappyMessagingChannelId) => void;
}) {
    const { dialog, people, viewerId } = props.snapshot;
    const { store } = props;
    if (!dialog) return null;
    const error = dialog.error ? { error: dialog.error.message } : {};
    const candidates = [...people.values()].filter((person) => person.id !== viewerId);
    switch (dialog.kind) {
        case "channelCreate":
            return (
                <HappyMessagingChannelCreateDialog
                    {...error}
                    people={candidates}
                    saving={dialog.saving}
                    onClose={store.dialogClose}
                    onSubmit={(draft) =>
                        void store.channelCreate(draft).then(props.onOpen, () => undefined)
                    }
                />
            );
        case "dmCreate":
            return (
                <HappyMessagingDmCreateDialog
                    {...error}
                    people={candidates}
                    saving={dialog.saving}
                    onClose={store.dialogClose}
                    onSubmit={(ids) => void store.dmOpen(ids).then(props.onOpen, () => undefined)}
                />
            );
        case "browse":
            return (
                <HappyMessagingBrowseDialog
                    {...error}
                    channels={dialog.channels}
                    hidden={props.snapshot.hidden.flatMap(({ channel }) =>
                        channel.kind === "channel" ? [channel] : [],
                    )}
                    joining={dialog.joining}
                    status={dialog.status}
                    onClose={store.dialogClose}
                    onJoin={(id) => void store.channelJoin(id).then(props.onOpen, () => undefined)}
                    onShow={(id) => store.channelHiddenUpdate(id, false)}
                />
            );
    }
}

/**
 * What the strip over a channel says about it: its topic and the people in
 * it, each opening that part of its settings. It follows the channel's own
 * store, as the page under it does.
 */
function HappyMessagingAboutSlot(props: { store: HappyMessagingChannelStore }) {
    const { store } = props;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <HappyMessagingChannelAbout
            channel={snapshot}
            onAboutOpen={() => store.settingsOpen("about")}
            onMembersOpen={() => store.settingsOpen("members")}
        />
    );
}

/**
 * The pane a channel or direct message is shown in: one tab that carries its
 * name, as an agent's does, with its topic and people on the strip's trailing
 * lane and its menu on the tab. The page inside draws no header.
 */
export function HappyMessagingPane(props: {
    label: string;
    entry: HappyMessagingJoinedChannel | undefined;
    snapshot: HappyMessagingSnapshot;
    store: HappyMessagingChannelStore | undefined;
    /** The channel's call button, before its topic and people. */
    call?: ReactNode;
    /** Its pinned messages' button, first on the lane. */
    pins?: ReactNode;
    /** Who else is looking at it right now, before its people. */
    viewers?: ReactNode;
    /** Who a one-to-one direct message is with and whether they are online, over the transcript. */
    title?: ReactNode;
    onMenuSelect: (action: string, at: { readonly x: number; readonly y: number }) => void;
    /** Whether its menu offers a new icon for a channel, as `messagingMenuItems` says. */
    iconOffered?: boolean;
    /** Whether the reader may change it; Edit is greyed out, never hidden, when not. */
    iconEditable?: boolean;
    /** Whether its menu offers the Share sheet. */
    shareOffered?: boolean;
    /** Opens the conversation of the reader's own Happy in this channel. */
    onAgentOpen?: (agentId: string) => void;
    children: ReactNode;
}) {
    const channel = props.entry?.channel;
    const others = channel?.dmUserIds?.filter((id) => id !== props.snapshot.viewerId) ?? [];
    const face =
        channel?.kind === "dm" && others.length === 1 && others[0]
            ? props.snapshot.people.get(others[0])?.imageUrl
            : (channel?.avatar?.url ?? undefined);
    const tab: TabItem =
        channel?.kind === "channel" && channel.visibility === "private" && face === undefined
            ? { id: "channel", label: channel.name ?? "", icon: "lock", closable: false }
            : {
                  id: "channel",
                  label: props.label,
                  closable: false,
                  ...(face === undefined ? {} : { imageUrl: face }),
                  ...(channel?.kind === "channel" && channel.avatar?.icon
                      ? { imageTile: happyAgentEntityTile(channel.avatar.icon) }
                      : {}),
              };
    const entry = props.entry;
    return (
        <TabbedPane
            activeId="channel"
            /* One document needs no strip, as in an agent's pane: the band
               goes, the lane's controls stand over the transcript, and what
               scrolls up passes under them with no strip painted. */
            barHidden
            barOverlay
            className="happy-messaging-pane"
            {...(props.title ? { leading: props.title } : {})}
            onSelect={() => {}}
            onTabMenuSelect={(_tab, action, at) => {
                const agentId = props.store?.get().ownAgentId;
                if (action === "agent-open") {
                    if (agentId) props.onAgentOpen?.(agentId);
                } else props.onMenuSelect(action, at);
            }}
            size="medium"
            tabMenuItems={() =>
                entry
                    ? messagingMenuItems(
                          entry,
                          props.onAgentOpen !== undefined && !!props.store?.get().ownAgentId,
                          props.iconOffered === true,
                          props.shareOffered === true,
                          props.iconEditable !== false,
                      )
                    : []
            }
            tabSizing="content"
            tabs={[tab]}
            trailing={
                props.store || props.call || props.pins || props.viewers ? (
                    <>
                        {props.pins}
                        {props.call}
                        {props.viewers}
                        {props.store ? <HappyMessagingAboutSlot store={props.store} /> : null}
                    </>
                ) : undefined
            }
        >
            {props.children}
        </TabbedPane>
    );
}

const ENTITIES_NONE: MessageReferenceEntities = {
    agents: new Map(),
    workspaces: new Map(),
    projects: new Map(),
};

const TITLES_NONE_SUBSCRIBE = () => () => undefined;
const PINS_NONE: HappyMessagePinsSnapshot = { status: "loading", pins: [], pinned: new Set() };
const pinsNone = () => PINS_NONE;
const TYPING_NONE: HappyTypingSnapshot = { typists: [] };
const typingNone = () => TYPING_NONE;
const PINS_SUBSCRIBE_NONE = () => () => undefined;

/** What a view without a side pane reads in its place: one that never changes. */
const SIDE_NONE: HappyMessagingSideStore = happyMessagingSideStoreCreate();

/** Where a channel's side pane starts, until the reader drags its divider. */
const MESSAGING_SIDE_SIZE = { kind: "ratio", main: 2, side: 1 } as const;

export function HappyMessagingView(props: {
    store: HappyMessagingChannelStore;
    unavailable?: string;
    owner: boolean;
    /**
     * The server's artifacts, which a link in a message names under its live
     * title and closes the bubble with its card; absent, such a link stays
     * as written.
     */
    artifacts?: {
        readonly titles: HappyAgentArtifactTitlesStore;
        /** The artifacts an agent's reply shows as cards, as their titles. */
        readonly inline?: HappyAgentInlineArtifactsStore;
        readonly open: (artifactId: string) => void;
        /** The person opened one beside the channel, which `open` says itself. */
        readonly opened: (artifactId: HappyAgentArtifactId) => void;
        readonly instanceId?: string;
        /** The Happy Cloud server's web origin, whose web links name its artifacts too. */
        readonly webOrigin?: string;
    };
    mediaSource?: (
        digest: HappyMessagingFileDigest,
        variant?: "preview" | "poster",
    ) => string | undefined;
    /** Stands the channel's page in the pane that names it. */
    frame: (page: ReactNode) => ReactNode;
    /**
     * The channel's own side pane, beside it: what the channel sent leads its
     * pinned Activity, and what the reader opens from the channel lands in a
     * tab of it, which shows the pane if it was folded away. Absent, the page
     * stands alone and an artifact opens where `artifacts` opens it.
     */
    side?: {
        readonly store: HappyMessagingSideStore;
        /** The pane, given what the channel sent, newest first, and what the pane shows. */
        readonly pane: (
            items: readonly HappyMessagingChannelItem[],
            shown: HappyMessagingSideSnapshot,
        ) => ReactNode;
    };
    /** Opens a web link where the reader chose, from its own menu. */
    onLinkOpen?: LinkOpenHandler;
    linkOpenDefault?: LinkOpenPlacement;
    /**
     * Opens someone's profile where the channel has no side pane to show it
     * in; absent there, people open nothing.
     */
    onPersonOpen?: (userId: string) => void;
    onSpaceOpen?: (spaceId: string, preview: boolean) => void;
    /** The Surfaces and channels the channel's messages can name, and opening them. */
    referenceSurfaces?: MessageReferenceSurfaces;
    /**
     * The bots, tasks, and chats the channel's messages can name, where
     * opening one goes, and the titles of those the list does not hold.
     */
    referenceAgents?: {
        readonly entities: MessageReferenceEntities;
        readonly open: (groupId: HappyAgentGroupId, agentId?: string) => void;
        readonly titles: HappyAgentAgentTitlesStore;
    };
    /** Opens a `happy://` link, a link to one message among them. */
    onHappyLinkOpen?: (url: string) => void;
    /** Puts a link to one of the channel's messages on the clipboard; absent, none is offered. */
    onMessageLinkCopy?: (messageId: string) => void;
    /** Opens the Share sheet for one message, given its id and its words. */
    onMessageShare?: (messageId: string, text: string) => void;
    /** The server takes reactions; a member of the channel may react. */
    reactions?: boolean;
    /** The server takes answers to messages; a member of the channel may answer. */
    replies?: boolean;
    /** Asks where to forward a message, on a server that forwards them. */
    onMessageForward?: (message: HappyMessagingMessage) => void;
    /** Reads another chat's files, for a message being forwarded from there. */
    forwardedMediaSource?: HappyMessagingChannelPageProps["forwardedMediaSource"];
    /** The names of the reader's channels, for where a message was forwarded from. */
    channelNames?: ReadonlyMap<HappyMessagingChannelId, string>;
    /** Opens the message a forwarded one was made from, in its own channel. */
    onForwardedFromOpen?: (
        channelId: HappyMessagingChannelId,
        messageId: HappyMessagingMessageId,
    ) => void;
    /** The channel's pinned messages, on a server that keeps them; a member may pin. */
    pins?: HappyMessagePinsStore;
    /** The read receipts of the reader's own messages, on a server that keeps them. */
    receipts?: HappyReceiptsStore;
    /** Who is typing in the channel, and the reader's own typing, where the server relays it. */
    typing?: HappyTypingStore;
    /** The window's calls and this channel's own, on a server that has calls. */
    calls?: { readonly store: HappyCallsStore; readonly history: HappyCallsHistoryStore };
}) {
    const { store } = props;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const pinsStore = props.pins;
    const pins = useSyncExternalStore(
        pinsStore?.subscribe ?? PINS_SUBSCRIBE_NONE,
        pinsStore?.get ?? pinsNone,
        pinsStore?.get ?? pinsNone,
    );
    const receiptsStore = props.receipts;
    const receiptsSnapshot = useReceipts(receiptsStore);
    const typingStore = props.typing;
    const typing = useSyncExternalStore(
        typingStore?.subscribe ?? PINS_SUBSCRIBE_NONE,
        typingStore?.get ?? typingNone,
        typingStore?.get ?? typingNone,
    );
    const typingLine =
        typing.typists.length === 0
            ? undefined
            : typingSentence(
                  typing.typists,
                  snapshot.viewerId,
                  (userId) => {
                      const person = snapshot.people.get(userId);
                      return person === undefined
                          ? undefined
                          : {
                                name: person.name,
                                ...(person.imageUrl === undefined
                                    ? {}
                                    : { imageUrl: person.imageUrl }),
                                self: false,
                            };
                  },
                  () => undefined,
              );
    const receipts = receiptsStore
        ? conversationReceiptsOf(
              receiptsStore,
              receiptsSnapshot,
              (userId) => snapshot.people.get(userId)?.name,
          )
        : undefined;
    const calls = useHappyMessagingChannelCalls(props.calls, snapshot.channelId, snapshot.people);
    const sideStore = props.side?.store ?? SIDE_NONE;
    const side = useSyncExternalStore(sideStore.subscribe, sideStore.get, sideStore.get);
    const linkPreviews = useLinkPreviews();
    const stickers = useStickers();
    const artifacts = props.artifacts;
    const titles = useSyncExternalStore(
        artifacts?.titles.subscribe ?? TITLES_NONE_SUBSCRIBE,
        artifacts?.titles.get ?? artifactTitlesStoreNoop.get,
        artifacts?.titles.get ?? artifactTitlesStoreNoop.get,
    );
    // An agent the list does not hold reads as its title once that is read.
    const agentTitlesStore = props.referenceAgents?.titles;
    useSyncExternalStore(
        agentTitlesStore?.subscribe ?? TITLES_NONE_SUBSCRIBE,
        () => agentTitlesStore?.get(),
        () => agentTitlesStore?.get(),
    );
    const channelNames = use(AppChannelNamesContext);
    const resources = use(AppResourcesContext);
    const inlineStore = artifacts?.inline ?? inlineArtifactsStoreNoop;
    const inlineArtifacts = useSyncExternalStore(
        inlineStore.subscribe,
        inlineStore.get,
        inlineStore.get,
    );
    // Beside the channel, in its own side pane, where Activity marks it, when
    // the channel has one.
    const artifactOpen =
        artifacts &&
        ((artifactId: string) => {
            if (props.side === undefined) {
                artifacts.open(artifactId);
                return;
            }
            props.side.store.artifactOpen(artifactId as HappyAgentArtifactId);
            props.side.store.itemSelect(`artifact:${artifactId}`);
            artifacts.opened(artifactId as HappyAgentArtifactId);
        });
    const references =
        artifacts === undefined &&
        !props.onSpaceOpen &&
        !props.onHappyLinkOpen &&
        !props.referenceSurfaces &&
        !props.referenceAgents &&
        !resources
            ? undefined
            : messageReferencesCreate({
                  ...(artifacts?.instanceId === undefined
                      ? {}
                      : { instanceId: artifacts.instanceId }),
                  ...(artifacts?.webOrigin === undefined ? {} : { webOrigin: artifacts.webOrigin }),
                  titles,
                  titlesStore: artifacts?.titles ?? artifactTitlesStoreNoop,
                  entities: props.referenceAgents?.entities ?? ENTITIES_NONE,
                  ...(props.referenceAgents
                      ? {
                            onGroupOpen: props.referenceAgents.open,
                            agentTitles: props.referenceAgents.titles,
                        }
                      : {}),
                  ...(channelNames === undefined ? {} : { channelNames }),
                  onSpaceOpen: props.onSpaceOpen,
                  ...(props.onHappyLinkOpen ? { onMessageLinkOpen: props.onHappyLinkOpen } : {}),
                  ...(props.referenceSurfaces ? { surfaces: props.referenceSurfaces } : {}),
                  resources,
                  onArtifactOpen: artifactOpen,
              });
    // What an agent's reply shows under it: its artifacts and Spaces as cards
    // that open them, as in the agent's own conversation.
    const inlinePages =
        artifactOpen === undefined
            ? undefined
            : conversationInlinePagesCreate({
                  artifacts: inlineArtifacts,
                  store: inlineStore,
                  artifactOpen,
                  ...(props.onSpaceOpen ? { spaceOpen: props.onSpaceOpen } : {}),
                  pageOpen: (url) =>
                      props.side
                          ? props.side.store.pageOpen(url)
                          : props.onLinkOpen?.(url, "browser"),
              });
    const happyLinkOpen = props.onHappyLinkOpen;
    const { settings, channel } = snapshot;
    // A message the reader was just taken to lays the transcript out there.
    const scrollPosition = snapshot.reveal?.position ?? store.scrollPosition();
    // Beside the channel, in its side pane, as anything else opened from it.
    const sideStoreOf = props.side?.store;
    const personOpen = sideStoreOf
        ? (userId: string) => sideStoreOf.personOpen(userId)
        : props.onPersonOpen;
    const page = (
        <>
            <HappyMessagingChannelPage
                {...linkPreviews}
                {...(props.onLinkOpen ? { onLinkOpen: props.onLinkOpen } : {})}
                {...(props.linkOpenDefault ? { linkOpenDefault: props.linkOpenDefault } : {})}
                {...(references ? { references } : {})}
                {...(inlinePages ? { inlinePages } : {})}
                {...(happyLinkOpen
                    ? {
                          onAgentOpen: (agentId: string) =>
                              happyLinkOpen(`happy://agents/${agentId}`),
                      }
                    : {})}
                onMessageReveal={(messageId) =>
                    void store.messageReveal(messageId).catch(() => undefined)
                }
                channel={snapshot}
                {...(stickers
                    ? {
                          stickers: stickers.composer(store.stickerSend),
                          onStickerPackOpen: stickers.packOpen,
                      }
                    : {})}
                focusOnType={!settings}
                {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
                onDraftChange={(text) => {
                    store.draftUpdate(text);
                    typingStore?.typingUpdate(text.trim().length > 0);
                }}
                onDraftSubmit={() => {
                    store.draftSubmit();
                    typingStore?.typingUpdate(false);
                }}
                {...(typingLine === undefined ? {} : { typing: typingLine })}
                onAttachmentsAdd={store.attachmentAdd}
                onAttachmentRemove={store.attachmentRemove}
                onAttachmentRetry={store.attachmentRetry}
                onAttachmentDownload={store.attachmentDownload}
                onImageCopy={imageCopy}
                {...(props.mediaSource ? { attachmentMediaSource: props.mediaSource } : {})}
                onMentionSelect={store.mentionSelect}
                onChannelMentionSelect={store.channelMentionSelect}
                onOlderLoad={store.olderLoad}
                onBottomVisibleChange={store.bottomVisibleUpdate}
                {...(scrollPosition === undefined ? {} : { initialScrollPosition: scrollPosition })}
                onScrollPositionChange={store.scrollPositionUpdate}
                onMessageEditStart={store.messageEditStart}
                onMessageEditTextChange={store.messageEditTextUpdate}
                onMessageEditCommit={store.messageEditCommit}
                onMessageEditCancel={store.messageEditCancel}
                onMessageDelete={store.messageDelete}
                onMessageUnreadMark={store.messageUnreadMark}
                {...(props.onMessageLinkCopy ? { onMessageLinkCopy: props.onMessageLinkCopy } : {})}
                {...(props.onMessageShare ? { onMessageShare: props.onMessageShare } : {})}
                {...(props.replies
                    ? {
                          onMessageReplyStart: store.messageReplyStart,
                          onMessageReplyCancel: store.messageReplyCancel,
                      }
                    : {})}
                onMessageForwardCancel={store.messageForwardCancel}
                {...(props.forwardedMediaSource
                    ? { forwardedMediaSource: props.forwardedMediaSource }
                    : {})}
                {...((forward) =>
                    forward
                        ? {
                              onMessageForward: (messageId: HappyMessagingMessageId) => {
                                  const message = store
                                      .get()
                                      .messages.find((entry) => entry.id === messageId);
                                  if (message) forward(message);
                              },
                          }
                        : {})(props.onMessageForward)}
                {...(props.channelNames ? { channelNames: props.channelNames } : {})}
                {...(props.onForwardedFromOpen
                    ? { onForwardedFromOpen: props.onForwardedFromOpen }
                    : {})}
                {...(props.reactions && snapshot.membership !== null
                    ? { onReactionSet: store.messageReactionSet }
                    : {})}
                {...(receipts ? { receipts } : {})}
                {...(pinsStore
                    ? {
                          pinnedMessageIds: pins.pinned,
                          ...(snapshot.membership !== null
                              ? {
                                    onPinSet: (
                                        messageId: HappyMessagingMessageId,
                                        pinned: boolean,
                                    ) =>
                                        pinned
                                            ? pinsStore.messagePin(messageId)
                                            : pinsStore.messageUnpin(messageId),
                                }
                              : {}),
                      }
                    : {})}
                {...(pins.failure && pinsStore
                    ? {
                          notice: (
                              <Banner
                                  data-testid="pin-failure"
                                  onDismiss={pinsStore.failureDismiss}
                                  title={t().app.messaging.pinFailed}
                                  tone="warning"
                              >
                                  {pins.failure.message}
                              </Banner>
                          ),
                      }
                    : {})}
                {...(personOpen ? { onPersonOpen: personOpen } : {})}
                onFailureDismiss={store.failureDismiss}
                onJoin={() => void store.channelJoin().catch(() => undefined)}
                {...(calls ? { calls } : {})}
            />
            {channel && settings ? (
                <HappyMessagingChannelSettingsDialog
                    channel={channel}
                    members={snapshot.members}
                    people={snapshot.people}
                    {...(snapshot.viewerId === undefined ? {} : { viewerId: snapshot.viewerId })}
                    admin={props.owner || snapshot.membership?.role === "admin"}
                    view={settings.view}
                    saving={settings.saving}
                    {...(settings.error ? { error: settings.error.message } : {})}
                    onViewChange={store.settingsOpen}
                    onClose={store.settingsClose}
                    onMembersAdd={(ids) => void store.membersAdd(ids).catch(() => undefined)}
                    onMemberRemove={(id) => void store.memberRemove(id).catch(() => undefined)}
                    {...(personOpen
                        ? {
                              onMemberOpen: (id: string) => {
                                  store.settingsClose();
                                  personOpen(id);
                              },
                          }
                        : {})}
                    onArchive={() => void store.archive().catch(() => undefined)}
                    onSave={(change) =>
                        void (async () => {
                            if (change.name !== undefined) await store.nameSave(change.name);
                            if (change.topic !== undefined) await store.topicSave(change.topic);
                            if (change.visibility !== undefined)
                                await store.visibilitySave(change.visibility);
                        })().catch(() => undefined)
                    }
                />
            ) : null}
        </>
    );
    if (props.side === undefined) return props.frame(page);
    // The page keeps its place in the tree whether or not the pane is shown,
    // so showing it remounts nothing: its scroll, caret, and draft stay. A
    // person shown in either, as in an artifact the pane holds, opens there.
    return (
        <PersonOpenContext value={personOpen}>
            <TaskLayout
                defaultSize={MESSAGING_SIDE_SIZE}
                main={props.frame(page)}
                mainReadableWidth={420}
                onSideCollapsedChange={(collapsed) => {
                    if (collapsed === side.open) sideStore.openToggle();
                }}
                side={props.side.pane(happyMessagingChannelItems(snapshot.messages), side)}
                sideCollapsed={!side.open}
            />
        </PersonOpenContext>
    );
}
