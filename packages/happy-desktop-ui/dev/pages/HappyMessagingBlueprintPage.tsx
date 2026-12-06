import { useState, type ReactNode } from "react";
import {
    type HappyMessagingChannel,
    type HappyMessagingChannelId,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingFile,
    type HappyMessagingFileDigest,
    type HappyMessagingMessageId,
    type HappyMessagingPerson,
    type ConversationEntry,
} from "happy-desktop-state";
import { AppShell } from "../../src/AppShell";
import { ConversationView } from "../../src/ConversationView";
import { ConversationDock } from "../../src/ConversationDock";
import { PanelHeader } from "../../src/PanelHeader";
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
    isDefault: false,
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
        attachments: [],
        version: "1",
    })),
    sending: [],
    older: "none",
    unreadFromSeq: 3,
    draft: "",
    draftAttachments: [],
    mentionCandidates: [],
} satisfies HappyMessagingChannelSnapshot;
const handlers = {
    onDraftChange: noop,
    onDraftSubmit: noop,
    onAttachmentsAdd: noop,
    onAttachmentRemove: noop,
    onAttachmentRetry: noop,
    onAttachmentDownload: async () => undefined,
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

const fixtureDigest = (character: string): HappyMessagingFileDigest =>
    `sha256:${character.repeat(64)}`;
const fixtureThumb = "1QcSHQRnh493V4dIh4eXh1h4kJUI";
const fixturePhoto: HappyMessagingFile = {
    kind: "photo",
    name: "North shore.jpg",
    mime: "image/jpeg",
    size: 1842000,
    digest: fixtureDigest("a"),
    photo: { width: 1440, height: 960, thumbhash: fixtureThumb, preview: null },
};
const fixturePhotoTwo: HappyMessagingFile = {
    ...fixturePhoto,
    name: "Trail overlook.jpg",
    digest: fixtureDigest("b"),
};
const fixtureVideo: HappyMessagingFile = {
    kind: "video",
    name: "Release walkthrough.mp4",
    mime: "video/mp4",
    size: 67108864,
    digest: fixtureDigest("c"),
    video: {
        width: 1280,
        height: 720,
        durationMs: 83250,
        codec: "h264",
        hasAudio: true,
        poster: {
            digest: fixtureDigest("d"),
            mime: "image/jpeg",
            width: 1280,
            height: 720,
            size: 41300,
            thumbhash: fixtureThumb,
        },
    },
};
const fixturePdf: HappyMessagingFile = {
    kind: "document",
    name: "Launch checklist.pdf",
    mime: "application/pdf",
    size: 1560000,
    digest: fixtureDigest("e"),
    document: { pages: 8 },
};
// Simple synthetic images for the workbench only: no remote assets or timers.
function fixturePicture(sky: string, back: string, front: string): string {
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><path fill="${sky}" d="M0 0h640v400H0z"/><path fill="${back}" d="M0 260 132 100l80 106 95-132 167 153 72-91 94 104v160H0z"/><path fill="${front}" d="M0 298q172-51 330 3t310-11v110H0z"/></svg>`)}`;
}
const fixturePictures = new Map([
    [fixturePhoto.digest, fixturePicture("#d6ded5", "#7e9b99", "#426f75")],
    [fixturePhotoTwo.digest, fixturePicture("#f1dce0", "#967f94", "#5e657b")],
    [fixtureVideo.digest, fixturePicture("#cadbe5", "#7294ad", "#3a586f")],
]);
const attachmentExamples = [
    { text: "Two photos from the scout.", attachments: [fixturePhoto, fixturePhotoTwo] },
    { text: "", attachments: [fixtureVideo, fixturePdf] },
];
const attachmentMessages = snapshot.messages
    .slice(0, 2)
    .map((message, index) => ({ ...message, ...attachmentExamples[index]! }));

const comparisonMessages: HappyMessagingChannelSnapshot["messages"] = snapshot.messages.map(
    (message, index) => {
        if (index === 0) return { ...message, text: "The **release notes** are ready to check." };
        if (index === 2)
            return {
                ...message,
                text: "[Ada Park](happy://users/ada) can you check the **last section**?",
                editedAt: time + 480_000,
            };
        if (index === 3)
            return { ...message, text: "", status: "deleted", deletedAt: time + 500_000 };
        return message;
    },
);
const agentEntries: readonly ConversationEntry[] = comparisonMessages
    .slice(0, 3)
    .map((message, index) => ({
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: `comparison-${message.id}`,
            chatId: "release-agent",
            changePts: message.version,
            sequence: String(message.seq),
            createdAt: new Date(message.createdAt).toISOString(),
            sender:
                index === 1
                    ? { id: "ada", username: "ada", displayName: "Ada Park", kind: "human" }
                    : {
                          id: "release-bot",
                          username: "release-bot",
                          displayName: "Release bot",
                          kind: "agent",
                      },
            text:
                index === 2
                    ? "I tightened the **last section** and checked the examples."
                    : message.text,
            reactions: [],
            attachments: [],
        },
    }));

function TranscriptComparison() {
    const [draft, setDraft] = useState("");
    const [sent, setSent] = useState<HappyMessagingChannelSnapshot["sending"]>([]);
    return (
        <div style={{ display: "flex", flex: 1, minHeight: 0, transform: "translateZ(0)" }}>
            <HappyMessagingChannelPage
                {...handlers}
                channel={{ ...snapshot, draft, messages: comparisonMessages, sending: sent }}
                onDraftChange={setDraft}
                onDraftSubmit={() => {
                    if (!draft.trim()) return;
                    setSent([
                        ...sent,
                        {
                            id: `comparison-send-${sent.length}` as HappyMessagingMessageId,
                            text: draft,
                            createdAt: time + 600_000,
                            mentions: [],
                            attachments: [],
                        },
                    ]);
                    setDraft("");
                }}
            />
            <div
                style={{
                    display: "flex",
                    flex: 1,
                    minWidth: 0,
                    minHeight: 0,
                    flexDirection: "column",
                    borderInlineStart: "1px solid var(--divider)",
                }}
            >
                <PanelHeader>Release bot</PanelHeader>
                <ConversationView
                    conversationId="release-agent"
                    viewerId="ada"
                    entries={agentEntries}
                    dock={
                        <ConversationDock
                            composer={{
                                scopeId: "release-agent",
                                text: "",
                                revision: 0,
                                focused: false,
                                submission: { status: "idle" },
                                agentUserIds: [],
                                attachments: [],
                                mentionCandidates: [],
                                capabilities: { commands: [], mentions: false, shellMode: false },
                            }}
                            onComposerValueChange={noop}
                            onComposerSend={noop}
                        />
                    }
                />
            </div>
        </div>
    );
}

function DialogWindow(props: { children: ReactNode }) {
    // Fixed overlays belong to this specimen's window, not the workbench.
    return (
        <div style={{ display: "flex", flex: 1, transform: "translateZ(0)" }}>{props.children}</div>
    );
}

export function HappyMessagingBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            title="Happy Messaging"
            width={1368}
            summary="Channels and direct messages, unread messages, and the dialogs that find and manage conversations."
        >
            <FullScreenSpecimen
                detail="The same transcript, width, and composer in a channel and an agent chat. The channel adds people, unread history, and message actions."
                label="Channel and agent chat"
                number="11"
                screen="shared-transcript"
                window={{ width: 1320, height: 760 }}
            >
                <TranscriptComparison />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Two photo tiles, a video poster with duration, and a PDF card with its size and page count."
                label="Message attachments"
                number="09"
                screen="message-attachments"
                window={{ width: 1080, height: 860 }}
            >
                <DialogWindow>
                    <HappyMessagingChannelPage
                        channel={{ ...snapshot, messages: attachmentMessages, unreadFromSeq: 2 }}
                        attachmentMediaSource={(digest) => fixturePictures.get(digest)}
                        {...handlers}
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The draft reserves each file’s row through preparation, upload, failure, and completion."
                label="Attachment uploads"
                number="10"
                screen="attachment-uploads"
                window={windowSize}
            >
                <HappyMessagingChannelPage
                    channel={{
                        ...snapshot,
                        draftAttachments: [
                            {
                                id: "ready",
                                name: fixturePhoto.name,
                                size: fixturePhoto.size,
                                status: "ready",
                                file: fixturePhoto,
                            },
                            {
                                id: "uploading",
                                name: fixtureVideo.name,
                                size: fixtureVideo.size,
                                status: "uploading",
                                sent: 27262976,
                                total: fixtureVideo.size,
                            },
                            {
                                id: "failed",
                                name: fixturePdf.name,
                                size: fixturePdf.size,
                                status: "failed",
                                message: "Couldn’t reach the server.",
                            },
                            {
                                id: "preparing",
                                name: "Reference.heic",
                                size: 3171140,
                                status: "preparing",
                            },
                        ],
                    }}
                    {...handlers}
                />
            </FullScreenSpecimen>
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
                                            unread: true,
                                            badge: 2,
                                            badgeTone: "unread",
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
                                            unread: true,
                                            badge: 100,
                                            badgeTone: "unread",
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
                                            unread: true,
                                        },
                                        {
                                            id: "remy",
                                            kind: "project",
                                            label: "Remy Chen",
                                            initials: "RC",
                                            unread: true,
                                            badge: 4,
                                            badgeTone: "unread",
                                        },
                                    ],
                                },
                                {
                                    id: "agent-chats",
                                    label: "Agent chats",
                                    items: [
                                        {
                                            id: "release-bot",
                                            kind: "agent",
                                            label: "Release bot",
                                            initials: "RB",
                                            unread: true,
                                            unreadMentioned: true,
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
