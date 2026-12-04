import type { ReactNode } from "react";
import {
    type HappyMessagingChannel,
    type HappyMessagingChannelId,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingMessageId,
    type HappyMessagingPerson,
} from "happy-desktop-state";
import { AppShell } from "../../src/AppShell";
import { Sidebar } from "../../src/Sidebar";
import { HappyMessagingChannelPage } from "../../src/pages/messaging/HappyMessagingChannelPage";
import { HappyMessagingChannelSettingsDialog } from "../../src/pages/messaging/HappyMessagingChannelSettingsDialog";
import {
    HappyMessagingBrowseDialog,
    HappyMessagingChannelCreateDialog,
    HappyMessagingDmCreateDialog,
} from "../../src/pages/messaging/HappyMessagingDialogs";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "P-066";

const noop = () => undefined;
const windowSize = { width: 1080, height: 700 };
const people: readonly HappyMessagingPerson[] = [
    { id: "ada", name: "Ada Park" },
    { id: "jamie", name: "Jamie Flores" },
    { id: "remy", name: "Remy Chen" },
];
const directory = new Map(people.map((person) => [person.id, person]));
const time = Date.UTC(2026, 10, 20, 15);
const channel = {
    id: "design" as HappyMessagingChannelId,
    kind: "channel",
    name: "design",
    topic: "Desktop design reviews and decisions",
    visibility: "public",
    dmUserIds: null,
    createdBy: "ada",
    createdAt: time,
    updatedAt: time,
    archivedAt: null,
    lastSeq: 4,
    lastMessageAt: time,
    memberCount: 3,
    version: "1",
} satisfies HappyMessagingChannel;
const snapshot = {
    channelId: channel.id,
    status: "ready",
    channel,
    membership: { role: "admin", joinedAt: time, notify: "mentions" },
    read: { readSeq: 2, lastSeq: 4, unread: 2, mentions: 1, markedUnread: false, updatedAt: time },
    members: people.map(({ id }) => ({
        userId: id,
        joinedAt: time,
        role: id === "ada" ? "admin" : "member",
    })),
    people: directory,
    viewerId: "ada",
    messages: [
        {
            authorUserId: "jamie",
            text: "I’ve updated the channel header to keep the topic visible.",
            mentions: [],
        },
        {
            authorUserId: "ada",
            text: "Nice. Can we give the member faces a little more room?",
            mentions: [],
        },
        {
            authorUserId: "remy",
            text: "[Ada Park](happy://users/ada) there’s a new draft ready to review.",
            mentions: ["ada"],
        },
        { authorUserId: "remy", text: "I’ve also left notes on the empty state.", mentions: [] },
    ].map((message, index) => ({
        ...message,
        id: `design-message-${index}` as HappyMessagingMessageId,
        channelId: channel.id,
        seq: index + 1,
        status: "active",
        createdAt: time + index * 60_000,
        editedAt: null,
        deletedAt: null,
        version: "1",
    })),
    sending: [],
    older: "none",
    unreadFromSeq: 3,
    draft: "",
    mentionCandidates: [],
} satisfies HappyMessagingChannelSnapshot;
const handlers = {
    onDraftChange: noop,
    onDraftSubmit: noop,
    onMentionSelect: noop,
    onOlderLoad: noop,
    onBottomVisibleChange: noop,
    onMessageEditStart: noop,
    onMessageEditTextChange: noop,
    onMessageEditCommit: noop,
    onMessageEditCancel: noop,
    onMessageDelete: noop,
    onMessageUnreadMark: noop,
    onFailureDismiss: noop,
    onJoin: noop,
    onSettingsOpen: noop,
};

function DialogWindow(props: { children: ReactNode }) {
    // Fixed overlays belong to this specimen's window, not the workbench.
    return <div style={{ flex: 1, transform: "translateZ(0)" }}>{props.children}</div>;
}

export function HappyMessagingBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            title="Happy Messaging"
            summary="Channels and direct messages, unread messages, and the dialogs that find and manage conversations."
        >
            <FullScreenSpecimen
                detail="The unread divider, a mention of the reader, and consecutive messages from one person."
                label="Channel"
                number="01"
                screen="channel"
                window={windowSize}
            >
                <AppShell
                    sidebar={
                        <Sidebar
                            activeItemId="design"
                            onItemSelect={noop}
                            sections={[
                                {
                                    id: "channels",
                                    label: "Channels",
                                    items: [
                                        {
                                            id: "design",
                                            kind: "project",
                                            icon: "hash",
                                            label: "design",
                                            badge: 2,
                                        },
                                        {
                                            id: "ops",
                                            kind: "project",
                                            icon: "lock",
                                            label: "ops",
                                            unread: true,
                                        },
                                        {
                                            id: "general",
                                            kind: "project",
                                            icon: "hash",
                                            label: "general",
                                            badge: 100,
                                            badgeTone: "neutral",
                                        },
                                    ],
                                },
                                {
                                    id: "dms",
                                    label: "Direct messages",
                                    items: [
                                        {
                                            id: "jamie",
                                            kind: "project",
                                            label: "Jamie Flores",
                                            initials: "JF",
                                        },
                                    ],
                                },
                            ]}
                        />
                    }
                >
                    <HappyMessagingChannelPage channel={snapshot} {...handlers} />
                </AppShell>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A private conversation among people, without a channel settings menu."
                label="Direct message"
                number="02"
                screen="direct-message"
                window={windowSize}
            >
                <HappyMessagingChannelPage
                    channel={{
                        ...snapshot,
                        channel: {
                            ...channel,
                            kind: "dm",
                            name: null,
                            topic: "",
                            visibility: "private",
                            dmUserIds: ["ada", "jamie", "remy"],
                        },
                    }}
                    {...handlers}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Name, topic, visibility, and optional members."
                label="Create a channel"
                number="03"
                screen="create-channel"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyMessagingChannelCreateDialog
                        people={people.slice(1)}
                        saving={false}
                        onSubmit={noop}
                        onClose={noop}
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Pick the people to message."
                label="Start a direct message"
                number="04"
                screen="create-dm"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyMessagingDmCreateDialog
                        people={people.slice(1)}
                        saving={false}
                        onSubmit={noop}
                        onClose={noop}
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Find public channels that you haven’t joined."
                label="Browse channels"
                number="05"
                screen="browse-channels"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyMessagingBrowseDialog
                        status="ready"
                        channels={[
                            channel,
                            {
                                ...channel,
                                id: "engineering" as HappyMessagingChannelId,
                                name: "engineering",
                                topic: "Builds, releases, and code reviews",
                                memberCount: 29,
                            },
                        ]}
                        joining={[]}
                        onJoin={noop}
                        onClose={noop}
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            {(["about", "members", "add"] as const).map((view, index) => (
                <FullScreenSpecimen
                    key={view}
                    detail="Channel settings in their own dialog."
                    label={
                        view === "about" ? "About" : view === "members" ? "Members" : "Add people"
                    }
                    number={`0${index + 6}`}
                    screen={`settings-${view}`}
                    window={windowSize}
                >
                    <DialogWindow>
                        <HappyMessagingChannelSettingsDialog
                            channel={channel}
                            people={directory}
                            members={
                                view === "add" ? snapshot.members.slice(0, 2) : snapshot.members
                            }
                            viewerId="ada"
                            admin
                            view={view}
                            saving={false}
                            onViewChange={noop}
                            onSave={noop}
                            onArchive={noop}
                            onMembersAdd={noop}
                            onMemberRemove={noop}
                            onClose={noop}
                        />
                    </DialogWindow>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
