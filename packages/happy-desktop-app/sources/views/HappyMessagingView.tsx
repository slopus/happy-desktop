import { useSyncExternalStore } from "react";
import {
    happyMessagingChannelTitle,
    happyMessagingUnread,
    type HappyMessagingChannelId,
    type HappyMessagingChannelStore,
    type HappyMessagingFileDigest,
    type HappyMessagingJoinedChannel,
    type HappyMessagingNotifyLevel,
    type HappyMessagingSnapshot,
    type HappyMessagingStore,
} from "happy-desktop-state";
import {
    HappyMessagingBrowseDialog,
    HappyMessagingChannelCreateDialog,
    HappyMessagingChannelPage,
    HappyMessagingChannelSettingsDialog,
    HappyMessagingDmCreateDialog,
    type MenuItem,
    type SidebarSection,
} from "happy-desktop-ui";

export const messagingRowId = (id: string) => `messaging:${id}`;

export function messagingSections(snapshot: HappyMessagingSnapshot): SidebarSection[] {
    if (snapshot.status !== "ready") return [];
    const rows = (entries: readonly HappyMessagingJoinedChannel[]): SidebarSection["items"] =>
        entries.map(({ channel, read }) => {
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
                                        label: person?.name ?? "Someone",
                                        placeholderSeed: id,
                                        ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
                                    };
                                }),
                            }
                          : {
                                initials: title
                                    .split(/\s+/u)
                                    .slice(0, 2)
                                    .map((word) => word.charAt(0))
                                    .join(""),
                            }
                    : { icon: channel.visibility === "private" ? "lock" : "hash" }),
                reorderable: false,
                unread: happyMessagingUnread(read),
                ...(read.unread > 0
                    ? { badge: read.unread, badgeTone: read.mentions > 0 ? "accent" : "neutral" }
                    : {}),
            };
        });
    return [
        {
            id: "messaging-channels",
            label: "Channels",
            items: rows(snapshot.channels),
            ...(snapshot.failure ? { error: snapshot.failure.message } : {}),
            secondaryAction: { icon: "search", label: "Browse channels" },
            ...(snapshot.channelCreate ? { action: { icon: "plus", label: "New channel" } } : {}),
        },
        {
            id: "messaging-dms",
            label: "Direct messages",
            items: rows(snapshot.dms),
            action: { icon: "plus", label: "New direct message" },
        },
    ];
}

const levels = [
    { id: "all", label: "All messages" },
    { id: "mentions", label: "Mentions only" },
    { id: "none", label: "Nothing" },
] as const satisfies readonly { id: HappyMessagingNotifyLevel; label: string }[];

export function messagingMenuItems(entry: HappyMessagingJoinedChannel): MenuItem[] {
    return [
        happyMessagingUnread(entry.read)
            ? { kind: "item", id: "read", label: "Mark as read" }
            : { kind: "item", id: "unread", label: "Mark as unread" },
        { kind: "separator" },
        { kind: "label", label: "Notification level" },
        ...levels.map(
            ({ id, label }): MenuItem => ({
                kind: "item",
                id,
                label,
                checked: entry.membership.notify === id,
            }),
        ),
        ...(entry.channel.kind === "channel"
            ? ([
                  { kind: "separator" },
                  { kind: "item", id: "leave", label: "Leave channel", danger: true },
              ] satisfies MenuItem[])
            : []),
    ];
}

export function messagingMenuSelect(
    store: HappyMessagingStore,
    channelId: HappyMessagingChannelId,
    action: string,
): void {
    switch (action) {
        case "read":
            store.channelReadMark(channelId);
            break;
        case "unread":
            store.channelUnreadMark(channelId);
            break;
        case "leave":
            store.channelLeave(channelId);
            break;
        case "all":
        case "mentions":
        case "none":
            store.channelNotifyUpdate(channelId, action);
            break;
    }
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
                    joining={dialog.joining}
                    status={dialog.status}
                    onClose={store.dialogClose}
                    onJoin={(id) => void store.channelJoin(id).then(props.onOpen, () => undefined)}
                />
            );
    }
}

export function HappyMessagingView(props: {
    store: HappyMessagingChannelStore;
    unavailable?: string;
    owner: boolean;
    mediaSource?: (
        digest: HappyMessagingFileDigest,
        variant?: "preview" | "poster",
    ) => string | undefined;
}) {
    const { store } = props;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const { settings, channel } = snapshot;
    const scrollPosition = store.scrollPosition();
    return (
        <>
            <HappyMessagingChannelPage
                channel={snapshot}
                focusOnType={!settings}
                {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
                onDraftChange={store.draftUpdate}
                onDraftSubmit={store.draftSubmit}
                onAttachmentsAdd={store.attachmentAdd}
                onAttachmentRemove={store.attachmentRemove}
                onAttachmentRetry={store.attachmentRetry}
                onAttachmentDownload={store.attachmentDownload}
                {...(props.mediaSource ? { attachmentMediaSource: props.mediaSource } : {})}
                onMentionSelect={store.mentionSelect}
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
                onFailureDismiss={store.failureDismiss}
                onJoin={() => void store.channelJoin().catch(() => undefined)}
                onSettingsOpen={store.settingsOpen}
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
}
