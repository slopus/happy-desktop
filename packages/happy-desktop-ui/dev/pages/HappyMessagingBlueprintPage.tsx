import { useState, type ReactNode } from "react";
import {
    HAPPY_MESSAGING_AGENT_CANDIDATE,
    HAPPY_MESSAGING_CHANNEL_CANDIDATE,
    type ConversationGenUiDocument,
    type HappyAgentArtifactId,
    type HappyCall,
    type HappyCallId,
    type HappyCallParticipantId,
    type HappyCallRecordingState,
    type HappyCallState,
    type HappyMessagingAgent,
    type HappyMessagingChannel,
    type HappyMessagingChannelId,
    type HappyMessagingEmbed,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingFile,
    type HappyMessagingFileDigest,
    type HappyMessagingForwardedFrom,
    type HappyMessagingForwarding,
    type HappyMessagingMessage,
    type HappyMessagingMessageId,
    type HappyMessagingPerson,
    type HappyMessagingService,
    type ConversationEntry,
} from "happy-desktop-state";
import { AppShell } from "../../src/AppShell";
import { BrowserPanel } from "../../src/BrowserPanel";
import { Button } from "../../src/Button";
import { ChatAttachmentsList } from "../../src/ChatAttachmentsList";
import type { ChatAttachmentRow } from "../../src/ChatAttachmentsList";
import { EmptyState } from "../../src/EmptyState";
import { HappyAgentActivityPanel } from "../../src/HappyAgentActivityPanel";
import { TaskLayout } from "../../src/TaskLayout";
import { ConversationMediaLightbox } from "../../src/ConversationMediaLightbox";
import { ConversationView } from "../../src/ConversationView";
import { ConversationDock } from "../../src/ConversationDock";
import { Sidebar } from "../../src/Sidebar";
import { TabbedPane } from "../../src/TabbedPane";
import { ConversationPersonTitle } from "../../src/ConversationPersonTitle";
import { lastSeenText } from "../../src/presenceText";
import { WindowOverlayHostContext } from "../../src/WindowOverlay";
import { HappyMessagingChannelAbout } from "../../src/pages/messaging/HappyMessagingChannelAbout";
import {
    HappyMessagingChannelPage,
    type HappyMessagingChannelCalls,
} from "../../src/pages/messaging/HappyMessagingChannelPage";
import { HappyCallJoinBanner } from "../../src/HappyCallJoinBanner";
import { HappyMessagingChannelSettingsDialog } from "../../src/pages/messaging/HappyMessagingChannelSettingsDialog";
import {
    HappyMessagingBrowseDialog,
    HappyMessagingChannelCreateDialog,
    HappyMessagingDmCreateDialog,
} from "../../src/pages/messaging/HappyMessagingDialogs";
import {
    HappyAgentUserProfilePage,
    type HappyAgentUserProfileView,
} from "../../src/pages/people/HappyAgentUserProfilePage";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import type { CommandPaletteResultsSection } from "../../src/CommandPaletteResults";
import { MentionPicker } from "../../src/Composer";
import type { ConversationInlinePages } from "../../src/conversationInlinePages";
import { ReactionsTranscript } from "./messageReactionFixtures";

export const componentNumber = "P-066";

const noop = () => undefined;
/* One line whose time still fits beside it at the 480px cap; a full stop more
   and the time takes the line below. */
const FIT_JUST = "We can ship the phone sign in first and add the code too!";
const windowSize = { width: 1080, height: 700 };
const people: readonly HappyMessagingPerson[] = [
    { id: "u-ada", name: "Ada Park" },
    { id: "u-jamie", name: "Jamie Flores" },
    { id: "u-remy", name: "Remy Chen" },
    { id: "u-noor", name: "Noor Haddad" },
    { id: "u-sam", name: "Sam Okafor" },
    { id: "u-omar", name: "Omar Reyes" },
    { id: "u-finn", name: "Finn Larsen" },
    { id: "u-nina", name: "Nina Volkova" },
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
    createdBy: "u-ada",
    createdAt: time,
    updatedAt: time,
    archivedAt: null,
    lastSeq: 4,
    lastMessageAt: time,
    memberCount: 4,
    isDefault: false,
    agentsWorking: [],
    avatar: null,
    version: "1",
} satisfies HappyMessagingChannel;

type FixtureMessage = {
    readonly authorUserId: string;
    readonly service?: HappyMessagingService;
    /** A call message's call. */
    readonly call?: string;
    readonly agent?: HappyMessagingAgent;
    readonly replyToId?: HappyMessagingMessageId;
    readonly forwardedFrom?: HappyMessagingForwardedFrom;
    readonly viaAgent?: HappyMessagingMessage["viaAgent"];
    readonly embeds?: readonly HappyMessagingEmbed[];
    readonly summonsHappy?: boolean;
    readonly text: string;
    readonly mentions?: readonly string[];
    readonly mentionsChannel?: boolean;
    readonly attachments?: readonly HappyMessagingFile[];
    readonly edited?: boolean;
    readonly deleted?: boolean;
};

/** The channel's messages in order, a minute apart, numbered from one. */
function messagesOf(list: readonly FixtureMessage[]): HappyMessagingChannelSnapshot["messages"] {
    return list.map(
        (message, index): HappyMessagingMessage => ({
            id: `design-message-${String(index)}` as HappyMessagingMessageId,
            channelId: channel.id,
            seq: index + 1,
            authorUserId: message.authorUserId,
            service: message.service ?? null,
            call: message.call === undefined ? null : { callId: message.call as HappyCallId },
            agent: message.agent ?? null,
            replyToId: message.replyToId ?? null,
            forwardedFrom: message.forwardedFrom ?? null,
            ...(message.viaAgent ? { viaAgent: message.viaAgent } : {}),
            embeds: message.deleted ? [] : [...(message.embeds ?? [])],
            summonsHappy: message.summonsHappy ?? false,
            text: message.deleted ? "" : message.text,
            mentions: [...(message.mentions ?? [])],
            mentionsChannel: message.mentionsChannel ?? false,
            status: message.deleted ? "deleted" : "active",
            createdAt: time + index * 60_000,
            editedAt: message.edited ? time + index * 60_000 + 30_000 : null,
            deletedAt: message.deleted ? time + index * 60_000 + 30_000 : null,
            attachments: [...(message.attachments ?? [])],
            version: "1",
        }),
    );
}

const snapshot = {
    channelId: channel.id,
    status: "ready",
    channel,
    membership: { role: "admin", joinedAt: time, notify: "mentions", hidden: false },
    read: { readSeq: 2, lastSeq: 4, unread: 2, mentions: 1, markedUnread: false, updatedAt: time },
    members: people.slice(0, 4).map(({ id }) => ({
        userId: id,
        joinedAt: time,
        role: id === "u-ada" ? "admin" : "member",
    })),
    people: directory,
    viewerId: "u-ada",
    messages: messagesOf([
        {
            authorUserId: "u-jamie",
            text: "I’ve moved the topic and the members up into the tab strip.",
        },
        { authorUserId: "u-ada", text: "Nice. Can we give the member faces a little more room?" },
        {
            authorUserId: "u-remy",
            text: "[Ada Park](happy://users/u-ada) there’s a new draft ready to review.",
            mentions: ["u-ada"],
        },
        { authorUserId: "u-remy", text: "I’ve also left notes on the empty state." },
        {
            authorUserId: "u-jamie",
            text: "@channel design review moves to 3 pm today.",
            mentionsChannel: true,
        },
    ]),
    sending: [],
    arrivals: new Map(),
    older: "none",
    unreadFromSeq: 3,
    draft: "",
    draftAttachments: [],
    mentionCandidates: [],
} satisfies HappyMessagingChannelSnapshot;
/** The channel with everything in it read. */
const read: HappyMessagingChannelSnapshot = (() => {
    const { unreadFromSeq: _from, ...rest } = snapshot;
    return rest;
})();
const handlers = {
    onDraftChange: noop,
    onDraftSubmit: noop,
    onAttachmentsAdd: noop,
    onAttachmentRemove: noop,
    onAttachmentRetry: noop,
    onAttachmentDownload: async () => undefined,
    onMentionSelect: noop,
    onChannelMentionSelect: noop,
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
};

/** A long afternoon in the channel: runs of every length from all four people. */
/* Short runs that alternate between the reader and two others across three
   days, so every gap of the rhythm is on screen: within a run, between runs,
   and around a day's pill and the unread one. */
const rhythmMessages = messagesOf(
    Array.from({ length: 30 }, (_, index): FixtureMessage => {
        const authors = ["u-ada", "u-ada", "u-jamie", "u-ada", "u-remy", "u-remy", "u-ada"];
        const texts = [
            "Morning.",
            "Is the build from last night up?",
            "It is, on the preview channel.",
            "Great, taking a look now.",
            "The sidebar rows look right to me.",
            "Badges too.",
            "Agreed. One thing: the unread pill reads a little heavy next to the date, so I'd keep it as quiet as the day's.",
        ];
        return {
            authorUserId: authors[index % authors.length]!,
            text: texts[index % texts.length]!,
        };
    }),
).map((message, index) => {
    /* The last three days as of now, so their pills read as a reader's do. */
    const createdAt =
        new Date().setHours(9, 0, 0, 0) +
        (Math.floor(index / 10) - 2) * 86_400_000 +
        (index % 10) * 60_000;
    return { ...message, createdAt };
});

/* Bubbles that hug their words: each text from someone else and from the
   reader, so both sides show the same wrap and the same fit. */
const fitTexts = [
    "you just do auth on phone but i guess we can add qr code",
    "you just do auth on phone but i guess we can add a qr code afterwards-if-we-need-it",
    FIT_JUST,
    `${FIT_JUST}.`,
    "Pneumonoultramicroscopicsilicovolcanoconiosissupercalifragilisticexpialidociousantidisestablishment",
    "The notes for the release are up, with the list of what changed since last week, at https://example.com/releases/2026-12/notes",
    "認証は電話で行いますが、あとでQRコードを追加することもできると思います。デスクトップでも同じ流れにしましょう。",
    "🎉🎉🎉",
];
const fitMessages = messagesOf(
    fitTexts.flatMap((text): FixtureMessage[] => [
        { authorUserId: "u-jamie", text },
        { authorUserId: "u-ada", text },
    ]),
);

/* One bubble of each kind, to measure where its ink stands inside it: from
   someone else with the name, from them without, and from the reader. */
const inkTexts: readonly { text: string; edited?: boolean }[] = [
    { text: "Ok" },
    { text: "hello" },
    { text: "gypsy jumped" },
    { text: "HELLO" },
    { text: "The build from last night is on the preview channel, with the new sidebar rows." },
    {
        text: "Here is the plan for Friday. We ship the phone sign in first, then the code, and the desktop follows the same flow a week later. I have left notes on every screen that changes, and the two that do not are marked so. Tell me if any of it reads wrong and I will fix it before the review.",
    },
    { text: "🎉🎉🎉" },
    { text: "Moved to Friday", edited: true },
    { text: `${FIT_JUST}.` },
];
const inkMessages = messagesOf(
    inkTexts.flatMap((message): FixtureMessage[] => [
        { authorUserId: "u-jamie", ...message },
        { authorUserId: "u-jamie", ...message },
        { authorUserId: "u-ada", ...message },
    ]),
);

/* What the server posts itself among the bubbles: someone joining and leaving,
   in this client's words with their live name; a line about nobody; a type
   this client does not know; and someone it no longer knows, which both read
   as the server's text. */
const serviceMessages = messagesOf([
    {
        authorUserId: "u-noor",
        service: { type: "member.joined", userId: "u-noor" },
        text: "Noor Haddad joined the server.",
    },
    { authorUserId: "u-noor", text: "Hi all! Happy to be here." },
    { authorUserId: "u-ada", text: "Welcome, Noor!" },
    {
        authorUserId: "u-sam",
        service: { type: "member.joined", userId: "u-sam" },
        text: "Sam Okafor joined the server.",
    },
    {
        authorUserId: "system",
        service: { type: "unknown", serverType: "server.renamed", userId: null },
        text: "The server is now called Happy Design.",
    },
    { authorUserId: "u-jamie", text: "New name, nice." },
    { authorUserId: "u-jamie", text: "Same channels though?" },
    {
        authorUserId: "u-remy",
        service: { type: "member.left", userId: "u-remy" },
        text: "Remy Chen left the server.",
    },
    {
        authorUserId: "u-remy",
        service: { type: "unknown", serverType: "channel.pinned", userId: "u-remy" },
        text: "Remy Chen pinned a message.",
    },
    {
        authorUserId: "u-gone",
        service: { type: "member.joined", userId: "u-gone" },
        text: "Lee Moreau joined the server.",
    },
    { authorUserId: "u-ada", text: "Same channels." },
]);

/* What a side pane's profile tab shows for someone: what the server's profile
   route gives, worded. Nobody's email: the server gives none. */
const jobTitles: Readonly<Record<string, string>> = {
    "u-noor": "Support engineer",
    "u-remy": "Product designer",
    "u-jamie": "Desktop engineer",
    "u-sam": "Growth",
};
function profileOf(userId: string): HappyAgentUserProfileView {
    const known = userId !== "u-sam";
    return {
        name: directory.get(userId)?.name ?? "Someone",
        placeholderSeed: userId,
        ...(jobTitles[userId] ? { jobTitle: jobTitles[userId] } : {}),
        serverRole: userId === "u-ada" ? "Owner" : "Member",
        tasks: known ? { total: 14, active: 2 } : { total: 0, active: 0 },
        activeDays: known ? 9 : 0,
        lastActive: known ? "12m" : "Never",
        recentTasks: known
            ? [
                  { id: "task-1", name: "Onboarding copy pass", meta: "Working · 12m" },
                  { id: "task-2", name: "Members search in Settings", meta: "3h" },
                  { id: "task-3", name: "Unread badge sizes", meta: "Archived · Sat" },
              ]
            : [],
    };
}

/* A channel whose messages name someone, for opening them from a mention. */
const mentionMessages = messagesOf([
    { authorUserId: "u-jamie", text: "The onboarding copy is in review." },
    {
        authorUserId: "u-jamie",
        text: "[Remy Chen](happy://users/u-remy) can you take the second step?",
        mentions: ["u-remy"],
    },
    { authorUserId: "u-remy", text: "On it this afternoon." },
    { authorUserId: "u-ada", text: "Thanks both." },
]);

/* Seven people whose IDs hash to the seven name colours, in the palette's order. */
const paletteMessages = messagesOf(
    ["u-remy", "u-jamie", "u-sam", "u-omar", "u-noor", "u-finn", "u-nina"].map(
        (authorUserId, tone): FixtureMessage => ({
            authorUserId,
            text: `My name takes colour ${String(tone)}, from my user ID.`,
        }),
    ),
);

const manyMessages = messagesOf(
    Array.from({ length: 36 }, (_, index): FixtureMessage => {
        const authors = [
            "u-jamie",
            "u-jamie",
            "u-remy",
            "u-ada",
            "u-ada",
            "u-noor",
            "u-remy",
            "u-remy",
            "u-remy",
        ];
        const lines = [
            "Morning. The build from last night is on the preview channel.",
            "It has the new sidebar rows and the unread badges.",
            "I’ll go through the settings pages this afternoon.",
            "Thanks. I’m still on the onboarding copy, so shout if anything there looks off.",
            "The second step reads a little long to me.",
            "Agreed on the second step. I can take a pass at it once the review is in, and I’d rather cut a sentence than shrink the type.",
            "Both fine by me.",
            "One more thing on the badges: 99+ needs the wider pill.",
            "Filed it.",
        ];
        return {
            authorUserId: authors[index % authors.length]!,
            text: lines[index % lines.length]!,
        };
    }),
);

const fixtureDigest = (character: string): HappyMessagingFileDigest =>
    `sha256:${character.repeat(64)}`;
const fixtureThumb = "1QcSHQRnh493V4dIh4eXh1h4kJUI";
const fixturePhoto: HappyMessagingFile = {
    kind: "photo",
    name: "North shore.jpg",
    mime: "image/jpeg",
    size: 1842000,
    digest: fixtureDigest("a"),
    photo: { width: 1280, height: 800, thumbhash: fixtureThumb, preview: null },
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
/* Pictures and recordings of every shape, between enough talk to scroll: each
   tile's box comes from what its message states, before any of it loads. */
const stablePortrait: HappyMessagingFile = {
    ...fixturePhoto,
    name: "Stairwell.jpg",
    digest: fixtureDigest("1"),
    photo: { width: 900, height: 1600, thumbhash: fixtureThumb, preview: null },
};
const stableLandscape: HappyMessagingFile = {
    ...fixturePhoto,
    name: "Ridge.jpg",
    digest: fixtureDigest("2"),
    photo: { width: 1600, height: 900, thumbhash: fixtureThumb, preview: null },
};
const stablePhoneVideo: HappyMessagingFile =
    fixtureVideo.kind === "video" && fixtureVideo.video.poster
        ? {
              ...fixtureVideo,
              name: "Walkthrough on the phone.mov",
              digest: fixtureDigest("3"),
              video: {
                  ...fixtureVideo.video,
                  width: 1080,
                  height: 1920,
                  poster: { ...fixtureVideo.video.poster, width: 1080, height: 1920 },
              },
          }
        : fixtureVideo;
const stableGrid: readonly HappyMessagingFile[] = [
    { ...stableLandscape, digest: fixtureDigest("4") },
    { ...stablePortrait, digest: fixtureDigest("5") },
    { ...fixturePhoto, digest: fixtureDigest("6") },
];
const stableOwn: HappyMessagingFile = { ...stableLandscape, digest: fixtureDigest("7") };
/* Posted before the server required dimensions and a ThumbHash. */
const stableLegacyPhoto: HappyMessagingFile = {
    ...fixturePhoto,
    name: "Old upload.jpg",
    digest: fixtureDigest("8"),
    photo: { width: 0, height: 0, thumbhash: "", preview: null },
};
const stableLegacyVideo: HappyMessagingFile = {
    ...fixtureVideo,
    name: "Old recording.mp4",
    digest: fixtureDigest("9"),
    ...(fixtureVideo.kind === "video"
        ? { video: { ...fixtureVideo.video, width: 0, height: 0, poster: null } }
        : {}),
} as HappyMessagingFile;
const stableTalk = (count: number, from: number): FixtureMessage[] =>
    Array.from({ length: count }, (_, index) => ({
        authorUserId: ["u-jamie", "u-ada", "u-remy"][(from + index) % 3]!,
        text: [
            "Here is the next batch from the scout.",
            "Looks good. Keep them coming.",
            "The light is better in the second set.",
        ][(from + index) % 3]!,
    }));
const stableMessages = messagesOf([
    ...stableTalk(6, 0),
    { authorUserId: "u-jamie", text: "", attachments: [stablePortrait] },
    { authorUserId: "u-remy", text: "The ridge, for scale.", attachments: [stableLandscape] },
    { authorUserId: "u-noor", text: "", attachments: [stablePhoneVideo] },
    { authorUserId: "u-jamie", text: "", attachments: stableGrid },
    { authorUserId: "u-remy", text: "", attachments: [stableLegacyPhoto] },
    { authorUserId: "u-remy", text: "", attachments: [stableLegacyVideo] },
    ...stableTalk(8, 1),
]);
const stableSlow =
    typeof location !== "undefined" && new URLSearchParams(location.search).has("slowMedia");
const stablePictures = new Map<string, string>(
    [
        stablePortrait,
        stableLandscape,
        stablePhoneVideo,
        ...stableGrid,
        stableOwn,
        stableLegacyPhoto,
        stableLegacyVideo,
    ].map((file, index) => [
        file.digest,
        /* The harness answers these late, so every box is seen before its bytes. */
        stableSlow
            ? `/__slow-media/${String(index)}.svg`
            : fixturePicture(
                  ["#d6ded5", "#f1dce0", "#cadbe5"][index % 3]!,
                  ["#7e9b99", "#967f94", "#7294ad"][index % 3]!,
                  ["#426f75", "#5e657b", "#3a586f"][index % 3]!,
              ),
    ]),
);

/** A channel whose own picture is on its way, then confirmed in place. */
function ChannelMediaStable() {
    const [confirmed, setConfirmed] = useState(false);
    const id = "stable-own" as HappyMessagingMessageId;
    const posted = {
        id,
        text: "",
        mentions: [],
        mentionsChannel: false,
        replyToId: null,
        attachments: [stableOwn],
        createdAt: time + 30 * 60_000,
    };
    return (
        <div style={{ display: "flex", flex: 1, flexDirection: "column", minHeight: 0 }}>
            <div style={{ display: "flex", flex: "none", padding: 8 }}>
                <Button data-testid="media-confirm" onClick={() => setConfirmed(true)} size="small">
                    Confirm the upload
                </Button>
            </div>
            <Channel
                channel={{
                    ...read,
                    messages: confirmed
                        ? [
                              ...stableMessages,
                              {
                                  ...stableMessages[0]!,
                                  ...posted,
                                  seq: stableMessages.length + 1,
                                  authorUserId: "u-ada",
                              },
                          ]
                        : stableMessages,
                    sending: confirmed ? [] : [posted],
                }}
                source={(digest) => stablePictures.get(digest)}
            />
        </div>
    );
}

const attachmentMessages = messagesOf([
    {
        authorUserId: "u-jamie",
        text: "Two photos from the scout.",
        attachments: [fixturePhoto, fixturePhotoTwo],
    },
    { authorUserId: "u-ada", text: "", attachments: [fixtureVideo, fixturePdf] },
    { authorUserId: "u-remy", text: "", attachments: [fixturePhoto] },
    { authorUserId: "u-remy", text: "", attachments: [fixturePhotoTwo, fixturePhoto] },
    { authorUserId: "u-noor", text: "", attachments: [fixtureVideo] },
    { authorUserId: "u-jamie", text: "", attachments: [fixturePdf] },
    { authorUserId: "u-jamie", text: "That’s the checklist for Friday." },
]);

/**
 * The pane a channel is shown in, as the app composes it: one tab carrying
 * its name and, on the strip's trailing lane, its topic and the people in it.
 * The page under the strip has no header of its own.
 */
function ChannelPane(props: {
    channel: HappyMessagingChannelSnapshot;
    /** Who a one-to-one direct message is with, over its transcript. */
    title?: ReactNode;
    children: ReactNode;
}) {
    const shown = props.channel.channel;
    const others = shown?.dmUserIds?.filter((id) => id !== props.channel.viewerId) ?? [];
    return (
        <TabbedPane
            activeId="channel"
            barHidden
            barOverlay
            className="happy-messaging-pane"
            {...(props.title ? { leading: props.title } : {})}
            onSelect={noop}
            size="medium"
            tabSizing="content"
            tabs={[
                {
                    id: "channel",
                    closable: false,
                    label:
                        shown?.kind === "dm"
                            ? others.map((id) => directory.get(id)?.name ?? "Someone").join(", ")
                            : `#${shown?.name ?? ""}`,
                },
            ]}
            trailing={
                <HappyMessagingChannelAbout
                    channel={props.channel}
                    onAboutOpen={noop}
                    onMembersOpen={noop}
                />
            }
        >
            {props.children}
        </TabbedPane>
    );
}

/* ---- A direct message's person ---------------------------------------- */
const personTitles: readonly {
    readonly screen: string;
    readonly label: string;
    readonly detail: string;
    readonly title: ReactNode;
    readonly narrow?: true;
}[] = [
    {
        screen: "dm-title-online",
        label: "Direct message, online",
        detail: "The person is in one of their apps now. What scrolls up fades out under the title.",
        title: (
            <ConversationPersonTitle name="Jamie Flores" state={{ text: "online", active: true }} />
        ),
    },
    {
        screen: "dm-title-last-seen",
        label: "Direct message, last seen",
        detail: "They are away: when they were last online, on the reader's clock.",
        title: (
            <ConversationPersonTitle
                name="Jamie Flores"
                state={{ text: lastSeenText(time - 5 * 60_000, time) }}
            />
        ),
    },
    {
        screen: "dm-title-status",
        label: "Direct message, with a status",
        detail: "Their status emoji stands after the name, and its text after their presence.",
        title: (
            <ConversationPersonTitle
                emoji="🌴"
                name="Jamie Flores"
                state={{ text: "online", active: true }}
                statusText="On vacation until Monday"
            />
        ),
    },
    {
        screen: "dm-title-typing",
        label: "Direct message, typing",
        detail: "Typing takes the line over while it lasts; the name does not move.",
        title: (
            <ConversationPersonTitle
                emoji="🌴"
                name="Jamie Flores"
                state={{ text: "typing…", active: true }}
            />
        ),
    },
    {
        screen: "dm-title-long",
        label: "Direct message, long in a narrow pane",
        detail: "The name and the status text give way; the emoji and the presence stay whole.",
        narrow: true,
        title: (
            <ConversationPersonTitle
                emoji="🧑‍💻"
                name="Alexandrina Featherstonehaugh-Montgomery"
                state={{ text: lastSeenText(time - 5 * 60_000, time) }}
                statusText="Heads down on the release, back for messages after lunch"
            />
        ),
    },
];

/* What Jamie's and Ada's own agents wrote as them, among what they wrote. */
const viaJamie = { agentId: "agent-jamie" } as const;
const viaAda = { agentId: "agent-ada-design" } as const;
const viaAgentMessages = messagesOf([
    { authorUserId: "u-jamie", text: "I’ll ask my agent to send you the summary." },
    {
        authorUserId: "u-jamie",
        viaAgent: viaJamie,
        text: "Here is the summary of the review: three rows are still open, and the rest is done.",
    },
    { authorUserId: "u-jamie", viaAgent: viaJamie, text: "The build is up too." },
    { authorUserId: "u-ada", viaAgent: viaAda, text: "Thanks, I’ll look at it this afternoon." },
    { authorUserId: "u-ada", viaAgent: viaAda, edited: true, text: "Moved to 4 pm." },
    { authorUserId: "u-ada", viaAgent: viaAda, text: "", attachments: [fixturePdf] },
    {
        authorUserId: "u-ada",
        text: "That was me again.",
        replyToId: "design-message-1" as HappyMessagingMessageId,
    },
    {
        authorUserId: "u-remy",
        forwardedFrom: {
            authorUserId: "u-jamie",
            agent: null,
            viaAgent: viaJamie,
            createdAt: time,
            origin: null,
        },
        text: "The build is up too.",
    },
]);

/* ---- @happy agents --------------------------------------------------- */
/* Each member has their own Happy here: Ada's and Remy's answer them in the
   channel, under the name Happy and the member they act for. */
const adaAgent = { agentId: "agent-ada-design", ownerUserId: "u-ada", name: null } as const;
const remyAgent = { agentId: "agent-remy-design", ownerUserId: "u-remy", name: null } as const;
const agentArtifactId = "art-design-review" as HappyAgentArtifactId;
const agentGenUiDocument = {
    genuiRender: 1,
    compiler: "1.0.0",
    root: "root",
    fallback: "Sidebar review: 3 open, 5 done.",
    elements: {
        root: { type: "box", props: { gap: "blocks" }, children: ["title", "pic", "actions"] },
        title: {
            type: "text",
            props: { role: "heading", spans: [{ text: "Sidebar review: 3 open, 5 done" }] },
        },
        pic: {
            type: "image",
            props: {
                file: "media/0",
                width: 1280,
                height: 800,
                thumbhash: fixtureThumb,
                alt: "The new sidebar",
                shape: "landscape",
                role: "figure",
            },
        },
        actions: { type: "box", props: { role: "actions", direction: "row" }, children: ["open"] },
        open: {
            type: "button",
            props: { label: "Open board", action: { type: "message", text: "Open the board" } },
        },
    },
} as unknown as ConversationGenUiDocument;
const agentMessages = messagesOf([
    { authorUserId: "u-jamie", text: "The sidebar rows are in. Notes are on the board." },
    {
        authorUserId: "u-ada",
        text: "@happy can you sum up what is still open on the sidebar review?",
        summonsHappy: true,
    },
    {
        authorUserId: "u-ada",
        agent: adaAgent,
        replyToId: "design-message-1" as HappyMessagingMessageId,
        text: "Three things are still open:\n\n1. **Badges** read heavy next to the date.\n2. The unread pill needs a quieter tint.\n3. Hidden direct messages have no way back yet.\n\nI put the details in the review.",
        embeds: [
            {
                type: "artifact",
                artifactId: agentArtifactId,
                version: null,
                title: "Sidebar review",
                artifactType: "markdown",
            },
        ],
    },
    {
        authorUserId: "u-remy",
        text: "Nice. @Happy, how does it look as a board?",
        summonsHappy: true,
    },
    {
        authorUserId: "u-remy",
        agent: remyAgent,
        replyToId: "design-message-3" as HappyMessagingMessageId,
        text: "Here it is, and the Space the team tracks it in.",
        embeds: [
            {
                type: "genui",
                document: agentGenUiDocument,
                media: [{ index: 0, digest: fixturePhoto.digest, width: 1280, height: 800 }],
            },
            { type: "space", spaceId: "spcdesignboard0000000001", title: "Design board" },
        ],
    },
    { authorUserId: "u-jamie", text: "@happy what changed in the badges since Tuesday?" },
]);
const agentChannel: HappyMessagingChannelSnapshot = {
    ...read,
    channel: {
        ...channel,
        lastSeq: agentMessages.length,
        agentsWorking: [
            {
                agentId: "agent-jamie-design",
                ownerUserId: "u-jamie",
                since: time,
                replyToId: "design-message-5" as HappyMessagingMessageId,
            },
        ],
    },
    messages: agentMessages,
    ownAgentId: adaAgent.agentId,
    mentionCandidates: [
        HAPPY_MESSAGING_AGENT_CANDIDATE,
        HAPPY_MESSAGING_CHANNEL_CANDIDATE,
        ...people.slice(1, 4).map((person) => ({
            id: person.id,
            label: person.name,
            subject: { kind: "person" as const, userId: person.id },
            insertion: `[${person.name}](happy://users/${person.id})`,
        })),
        // Then what every `@` picker names: tasks, bots, chats, artifacts,
        // Spaces, and Surfaces.
        {
            id: "agent:task-badges",
            label: "Badge audit",
            subject: { kind: "agent", owner: "task" },
            insertion: "[Badge audit](happy://agents/taskbadges)",
        },
        {
            id: "agent:bot-release",
            label: "Release bot",
            subject: { kind: "agent", owner: "bot" },
            insertion: "[Release bot](happy://agents/botrelease)",
        },
        {
            id: `artifact:${agentArtifactId}`,
            label: "Sidebar review",
            subject: { kind: "artifact", type: "markdown" },
            insertion: `[Sidebar review](happy://artifacts/${agentArtifactId})`,
        },
        {
            id: "space:spcdesignboard0000000001",
            label: "Design board",
            subject: { kind: "space" },
            insertion: "[Design board](happy://spaces/spcdesignboard0000000001)",
        },
        {
            id: "surface:design-vault",
            label: "Design files",
            subject: { kind: "surface", type: { kind: "vault" } },
            insertion: "[Design files](happy://surfaces/designvault)",
        },
        // Last, the server's computers and repositories.
        {
            id: "computer:core",
            label: "core",
            detail: "Linux · Online",
            subject: { kind: "computer" },
            insertion: "[core](happy://computers/core)",
        },
        {
            id: "repository:desktop",
            label: "happy-desktop",
            detail: "github.com/slopus/happy-desktop",
            subject: { kind: "repository" },
            insertion: "[happy-desktop](happy://repositories/desktop)",
        },
    ],
};
const agentInlinePages: ConversationInlinePages = {
    artifacts: new Map([
        [
            agentArtifactId,
            {
                type: "ready",
                title: "Sidebar review",
                status: "active",
                artifactType: "markdown",
                latestVersion: 2,
                thumbnail: null,
            },
        ],
    ]),
    artifactsRequest: noop,
    artifactOpen: noop,
    spaceOpen: noop,
    pageOpen: noop,
};

/* ---- Replies and forwards --------------------------------------------- */
/* One reply to each kind of message: held above it, older than what is held
   and known only through the lookup, deleted, a photo, a file, and one an
   older server does not say. */
const answered = (id: string) => id as HappyMessagingMessageId;
const replyReferenced = new Map(
    messagesOf([
        {
            authorUserId: "u-noor",
            text: "Before we lock the sidebar: should hidden direct messages come back on their own when someone writes, or wait to be shown again?",
        },
        { authorUserId: "u-jamie", text: "", attachments: [fixturePhotoTwo] },
    ]).map((message, index) => {
        const id = answered(`older-${String(index)}`);
        return [id, { ...message, id, seq: -10 + index }] as const;
    }),
);
const replyMessages = messagesOf([
    { authorUserId: "u-jamie", text: "The sidebar rows are in. Notes are on the board." },
    { authorUserId: "u-remy", text: "The trail from this morning.", attachments: [fixturePhoto] },
    { authorUserId: "u-remy", text: "", deleted: true },
    {
        authorUserId: "u-ada",
        text: "Reading them now, thank you.",
        replyToId: answered("design-message-0"),
    },
    {
        authorUserId: "u-jamie",
        text: "On their own, I think. That is what people expect.",
        replyToId: answered("older-0"),
    },
    {
        authorUserId: "u-noor",
        text: "What a view.",
        replyToId: answered("design-message-1"),
    },
    { authorUserId: "u-ada", text: "This one too.", replyToId: answered("older-1") },
    {
        authorUserId: "u-remy",
        text: "Never mind that one.",
        replyToId: answered("design-message-2"),
    },
    { authorUserId: "u-ada", text: "Agreed.", replyToId: answered("gone") },
]);
const replyChannel: HappyMessagingChannelSnapshot = {
    ...read,
    channel: { ...channel, lastSeq: replyMessages.length },
    messages: replyMessages,
    referenced: replyReferenced,
};
const forwardMessages = messagesOf([
    {
        authorUserId: "u-jamie",
        text: "The release notes are up. Please read them before Friday.",
        forwardedFrom: {
            authorUserId: "u-noor",
            agent: null,
            createdAt: time - 3_600_000,
            origin: {
                channelId: "engineering" as HappyMessagingChannelId,
                messageId: answered("engineering-1"),
            },
        },
    },
    { authorUserId: "u-ada", text: "For the design folks too:" },
    {
        authorUserId: "u-ada",
        text: "",
        attachments: [fixturePhoto],
        forwardedFrom: { authorUserId: "u-remy", agent: null, createdAt: time, origin: null },
    },
    {
        authorUserId: "u-remy",
        text: "Three things are still open on the sidebar review.",
        forwardedFrom: { authorUserId: "u-ada", agent: adaAgent, createdAt: time, origin: null },
        embeds: [
            {
                type: "artifact",
                artifactId: agentArtifactId,
                version: null,
                title: "Sidebar review",
                artifactType: "markdown",
            },
        ],
    },
    {
        authorUserId: "u-ada",
        text: "And mine, passed on.",
        forwardedFrom: { authorUserId: "u-ada", agent: adaAgent, createdAt: time, origin: null },
        embeds: [
            {
                type: "artifact",
                artifactId: agentArtifactId,
                version: null,
                title: "Sidebar review",
                artifactType: "markdown",
            },
        ],
    },
]);
const forwardChannelNames = new Map([["engineering" as HappyMessagingChannelId, "engineering"]]);
/** What is attached to be forwarded: a photo from another chat, with its caption. */
const forwardingPhoto: HappyMessagingForwarding = {
    source: {
        kind: "channel",
        channelId: replyMessages[1]!.channelId,
        messageId: replyMessages[1]!.id,
    },
    message: replyMessages[1]!,
    from: { authorUserId: "u-remy", agent: null, createdAt: time, origin: null },
};
const forwardingBot: HappyMessagingForwarding = {
    source: { kind: "agent", agentId: "release", messageId: "release:answer", files: new Map() },
    message: {
        text: "Signed and notarized. The preview is **live** for everyone on the preview channel.",
        attachments: [],
        embeds: [],
    },
    from: {
        authorUserId: "u-remy",
        agent: { agentId: null, ownerUserId: "u-remy", name: "Release watcher" },
        createdAt: time,
        origin: null,
    },
};
/** A channel in its pane; it posts what is typed, so sending can be tried. */
function Channel(props: {
    channel: HappyMessagingChannelSnapshot;
    source?: (digest: HappyMessagingFileDigest) => string | undefined;
    onPersonOpen?: (userId: string) => void;
    calls?: HappyMessagingChannelCalls;
    inlinePages?: ConversationInlinePages;
    typing?: string;
    title?: ReactNode;
    /** The message the draft answers as the channel opens. */
    replyingTo?: HappyMessagingMessageId;
    /** The message attached to the draft as the channel opens. */
    forwarding?: HappyMessagingForwarding;
}) {
    const [forwarding, setForwarding] = useState(props.forwarding);
    const [draft, setDraft] = useState("");
    const [replyingToId, setReplyingTo] = useState(props.replyingTo);
    const [sent, setSent] = useState<HappyMessagingChannelSnapshot["sending"]>([]);
    const shown = {
        ...props.channel,
        draft,
        sending: [...props.channel.sending, ...sent],
        ...(replyingToId === undefined ? {} : { replyingToId }),
        ...(forwarding === undefined ? {} : { forwarding }),
    };
    return (
        <ChannelPane channel={shown} title={props.title}>
            <HappyMessagingChannelPage
                {...handlers}
                attachmentMediaSource={props.source ?? ((digest) => fixturePictures.get(digest))}
                channel={shown}
                onDraftChange={setDraft}
                onMessageReplyStart={setReplyingTo}
                onMessageReplyCancel={() => setReplyingTo(undefined)}
                onMessageForward={noop}
                onMessageForwardCancel={() => setForwarding(undefined)}
                forwardedMediaSource={() => (digest) => fixturePictures.get(digest)}
                onForwardedFromOpen={noop}
                onMessageReveal={noop}
                channelNames={forwardChannelNames}
                {...(props.onPersonOpen ? { onPersonOpen: props.onPersonOpen } : {})}
                {...(props.calls ? { calls: props.calls } : {})}
                {...(props.inlinePages
                    ? { inlinePages: props.inlinePages, onAgentOpen: noop }
                    : {})}
                {...(props.typing === undefined ? {} : { typing: props.typing })}
                onImageCopy={async () => undefined}
                onDraftSubmit={() => {
                    const post = (patch: { readonly text: string }) => ({
                        createdAt: time + 3_600_000,
                        mentions: [],
                        mentionsChannel: false,
                        attachments: [],
                        replyToId: null,
                        ...patch,
                    });
                    const id = (index: number) =>
                        `sent-${String(sent.length + index)}` as HappyMessagingMessageId;
                    const text = draft.trim();
                    setSent([
                        ...sent,
                        ...(text
                            ? [{ ...post({ text }), id: id(0), replyToId: replyingToId ?? null }]
                            : []),
                        ...(forwarding
                            ? [
                                  {
                                      ...post({ text: forwarding.message.text }),
                                      id: id(1),
                                      attachments: forwarding.message.attachments,
                                      forwarding,
                                  },
                              ]
                            : []),
                    ]);
                    setForwarding(undefined);
                    setReplyingTo(undefined);
                    setDraft("");
                }}
            />
        </ChannelPane>
    );
}

/** A call in the fixtures' channel, `minutes` after the first message, with who joined it. */
function callOf(
    id: string,
    minutes: number,
    patch: Partial<HappyCall> & { readonly joined: readonly string[] },
): HappyCall {
    const startedAt = time + minutes * 60_000;
    const { joined, ...rest } = patch;
    return {
        id: id as HappyCallId,
        channelId: channel.id,
        status: "ended",
        endReason: "hangup",
        startedBy: joined[0] ?? "u-ada",
        startedAt,
        answeredAt: startedAt,
        endedAt: startedAt + 754_000,
        declinedBy: [],
        recording: true,
        participants: joined.map((userId) => ({
            participantId: `${id}-${userId}` as HappyCallParticipantId,
            userId,
            joinedAt: startedAt,
            leftAt: rest.status === "active" ? null : startedAt + 754_000,
            connected: rest.status === "active",
        })),
        ...rest,
    };
}

function recordingOf(
    id: string,
    status: "ready" | "processing" | "failed",
    durationMs = 754_000,
): readonly [HappyCallId, HappyCallRecordingState] {
    return [
        id as HappyCallId,
        {
            status: "loaded",
            recording: { callId: id as HappyCallId, status, durationMs, tracks: [] },
        },
    ];
}

const callActions = {
    playback: { callId: "call-review", status: "paused", positionRead: () => 83_000 },
    onPlay: noop,
    onPause: noop,
    onSeek: noop,
    onJoin: noop,
    clock: () => time + 8 * 60_000 + 125_000,
} as const;

/** A call message, as its starter's client posts it when the call starts. */
const callMessage = (authorUserId: string, call: string): FixtureMessage => ({
    authorUserId,
    call,
    text: "Voice call",
});

const groupCallMessages = messagesOf([
    // A call from before calls were messages, which the server no longer has.
    callMessage("u-remy", "call-gone"),
    { authorUserId: "u-jamie", text: "Quick call about the launch checklist?" },
    callMessage("u-jamie", "call-review"),
    { authorUserId: "u-ada", text: "Thanks, that settled it. Trying again with Noor." },
    callMessage("u-ada", "call-quick"),
    { authorUserId: "u-noor", text: "Sorry, my microphone was off. Calling now." },
    callMessage("u-noor", "call-noor"),
    { authorUserId: "u-remy", text: "Starting the design review, join when you can." },
    callMessage("u-remy", "call-live"),
]);

/** The fixtures' calls by ID, each read. */
function callsHeld(
    calls: readonly HappyCall[],
    gone: readonly string[] = [],
): ReadonlyMap<HappyCallId, HappyCallState> {
    return new Map<HappyCallId, HappyCallState>([
        ...calls.map((call) => [call.id, { status: "loaded", call }] as const),
        ...gone.map((id) => [id as HappyCallId, { status: "missing" }] as const),
    ]);
}

const groupCalls: HappyMessagingChannelCalls = {
    calls: callsHeld(
        [
            callOf("call-review", 2, { joined: ["u-jamie", "u-ada", "u-remy"] }),
            callOf("call-quick", 4, {
                joined: ["u-ada"],
                endedAt: time + 4 * 60_000 + 400,
            }),
            callOf("call-noor", 6, {
                joined: ["u-noor", "u-ada"],
                endedAt: time + 6 * 60_000 + 180_000,
            }),
            callOf("call-live", 8, {
                status: "active",
                endReason: null,
                endedAt: null,
                joined: ["u-remy", "u-jamie"],
            }),
        ],
        ["call-gone"],
    ),
    recordings: new Map([
        recordingOf("call-review", "ready"),
        recordingOf("call-noor", "processing", 180_000),
    ]),
    actions: callActions,
    banner: (
        <HappyCallJoinBanner
            clock={() => time + 8 * 60_000 + 125_000}
            joined={false}
            onJoin={noop}
            people={[
                { id: "u-remy", name: "Remy Chen" },
                { id: "u-jamie", name: "Jamie Flores" },
            ]}
            since={time + 8 * 60_000}
        />
    ),
};

const directCallMessages = messagesOf([
    { authorUserId: "u-jamie", text: "Tried to reach you about the release notes." },
    callMessage("u-jamie", "dm-missed"),
    { authorUserId: "u-ada", text: "In a meeting, calling back in a bit." },
    callMessage("u-ada", "dm-declined"),
    callMessage("u-jamie", "dm-call"),
    { authorUserId: "u-jamie", text: "Notes are in the recording." },
]);

const directCalls: HappyMessagingChannelCalls = {
    calls: callsHeld([
        callOf("dm-missed", 1, {
            channelId: "dm" as HappyMessagingChannelId,
            endReason: "missed",
            answeredAt: null,
            endedAt: time + 1 * 60_000 + 45_000,
            recording: false,
            joined: ["u-jamie"],
        }),
        callOf("dm-declined", 3, {
            channelId: "dm" as HappyMessagingChannelId,
            endReason: "declined",
            answeredAt: null,
            endedAt: time + 3 * 60_000 + 8_000,
            declinedBy: ["u-jamie"],
            recording: false,
            joined: ["u-ada"],
        }),
        callOf("dm-call", 4, {
            channelId: "dm" as HappyMessagingChannelId,
            joined: ["u-jamie", "u-ada"],
            endedAt: time + 4 * 60_000 + 320_000,
        }),
    ]),
    recordings: new Map([recordingOf("dm-call", "failed")]),
    actions: callActions,
};

/** What the channel sent, newest first, as its side pane's Activity lists it. */
const sentRows: readonly ChatAttachmentRow[] = [
    {
        id: "file:pdf",
        title: fixturePdf.name,
        kind: "PDF",
        preview: { type: "icon", icon: "doc" },
        at: time + 50 * 60_000,
        detail: "1.5 MB",
    },
    {
        id: "file:video",
        title: fixtureVideo.name,
        kind: "Video",
        preview: { type: "picture", url: fixturePictures.get(fixtureVideo.digest)! },
        at: time + 40 * 60_000,
    },
    {
        id: "artifact:launch",
        title: "Launch plan",
        kind: "HTML",
        preview: { type: "icon", icon: "code" },
        at: time + 30 * 60_000,
    },
    {
        id: "file:photo",
        title: fixturePhoto.name,
        kind: "Image",
        preview: { type: "picture", url: fixturePictures.get(fixturePhoto.digest)! },
        at: time + 10 * 60_000,
        detail: "41 KB",
    },
];

/**
 * A channel with its side pane beside it, as the app lays it out: what the
 * channel sent leads the pinned Activity, and a link clicked in the channel
 * is a tab after it, at the front.
 */
function ChannelBeside(props: {
    front: "activity" | "page" | "artifact";
    /** The channel's messages; its files and links when absent. */
    messages?: HappyMessagingChannelSnapshot["messages"];
    /** Opens a person's profile as the tab in front, as clicking them does. */
    person?: string;
}) {
    const [selected, setSelected] = useState<string | undefined>(
        props.front === "artifact" ? "artifact:launch" : undefined,
    );
    const [collapsed, setCollapsed] = useState(false);
    const [person, setPerson] = useState(props.person);
    const front = person === undefined ? props.front : "person";
    const layout = (
        <TaskLayout
            defaultSize={{ kind: "ratio", main: 2, side: 1 }}
            main={
                <Channel
                    channel={{ ...read, messages: props.messages ?? attachmentMessages }}
                    onPersonOpen={setPerson}
                />
            }
            mainReadableWidth={420}
            onSideCollapsedChange={setCollapsed}
            side={
                <TabbedPane
                    activeId={front}
                    closeLabel="Close tab"
                    closePresentation="overlay"
                    onClose={(id) => {
                        if (id === "person") setPerson(undefined);
                    }}
                    onSelect={noop}
                    overflowFade
                    size="medium"
                    tabSizing="content"
                    tabs={[
                        {
                            closable: false,
                            pinned: true,
                            icon: "feed",
                            id: "activity",
                            label: "Activity",
                        },
                        ...(props.front === "page"
                            ? [
                                  {
                                      closable: true,
                                      icon: "globe" as const,
                                      id: "page",
                                      label: "github.com",
                                  },
                              ]
                            : []),
                        ...(props.front === "artifact"
                            ? [
                                  {
                                      closable: true,
                                      icon: "package" as const,
                                      id: "artifact",
                                      label: "Launch plan",
                                  },
                              ]
                            : []),
                        ...(person === undefined
                            ? []
                            : [
                                  {
                                      closable: true,
                                      icon: "users" as const,
                                      id: "person",
                                      label: directory.get(person)?.name ?? "Profile",
                                  },
                              ]),
                    ]}
                >
                    {person !== undefined ? (
                        <HappyAgentUserProfilePage
                            key={person}
                            loading={false}
                            onMessage={noop}
                            onTaskOpen={noop}
                            placement="panel"
                            profile={profileOf(person)}
                        />
                    ) : props.front === "page" ? (
                        <BrowserPanel
                            active
                            context={{
                                kind: "local",
                                label: "Local",
                                description:
                                    "Browsed on this device, in your own profile. Pages share sign-ins with each other, and can't reach what runs on your agents' computers.",
                            }}
                            initialUrl="https://github.com/slopus/happy"
                            onExternalOpen={noop}
                            onSettingsOpen={noop}
                            renderContent={() => (
                                <EmptyState
                                    description="A real Chromium guest occupies this region in the desktop app."
                                    icon="globe"
                                    size="panel"
                                    title="github.com"
                                />
                            )}
                        />
                    ) : props.front === "artifact" ? (
                        <EmptyState
                            description="The artifact's own viewer occupies this tab in the app."
                            icon="package"
                            size="panel"
                            title="Launch plan"
                        />
                    ) : (
                        <HappyAgentActivityPanel
                            backgroundProcesses={[]}
                            leading={
                                <ChatAttachmentsList
                                    now={time + 60 * 60_000}
                                    onRowOpen={setSelected}
                                    rows={sentRows}
                                    {...(selected === undefined ? {} : { selectedId: selected })}
                                    zone={{ locale: "en-US", timeZone: "UTC" }}
                                />
                            }
                            now={time + 60 * 60_000}
                            placement="panel"
                            subagents={[]}
                            tasks={[]}
                        />
                    )}
                </TabbedPane>
            }
            sideCollapsed={collapsed}
        />
    );
    // In the window as the app draws it: the sidebar on the ground, the
    // channel and its side pane two cards beside it.
    return (
        <AppShell
            navigationChrome="integrated"
            sidebar={
                <Sidebar activeItemId="design" onItemSelect={noop} sections={sidebarSections} />
            }
        >
            {layout}
        </AppShell>
    );
}

/**
 * A channel opened before anything of it has been read. "Deliver" is the
 * first read landing: the channel, its people, and its newest messages in one
 * change, as its store publishes them.
 */
function ChannelOpening() {
    const [delivered, setDelivered] = useState(false);
    const opening: HappyMessagingChannelSnapshot = {
        channelId: channel.id,
        status: "loading",
        membership: null,
        read: null,
        members: [],
        people: directory,
        viewerId: "u-ada",
        messages: [],
        sending: [],
        arrivals: new Map(),
        older: "none",
        draft: "",
        draftAttachments: [],
        mentionCandidates: [],
    };
    const shown = delivered ? { ...read, messages: read.messages.slice(0, 2) } : opening;
    return (
        <div style={{ display: "flex", flex: 1, minHeight: 0, flexDirection: "column" }}>
            <div style={{ display: "flex", flex: "none", gap: 8, padding: 8 }}>
                <Button
                    data-testid="messaging-opening-toggle"
                    onClick={() => setDelivered(!delivered)}
                    size="small"
                    variant="secondary"
                >
                    {delivered ? "Open it cold again" : "Deliver its first read"}
                </Button>
            </div>
            <ChannelPane channel={shown}>
                <HappyMessagingChannelPage {...handlers} channel={shown} />
            </ChannelPane>
        </div>
    );
}

const agentEntries: readonly ConversationEntry[] = [
    { human: true, text: "Can you check the release notes before they go out?" },
    { human: false, text: "The **release notes** are ready to check." },
    { human: true, text: "Nice. Tighten the last section and send it." },
    { human: false, text: "I tightened the **last section** and checked the examples." },
].map((message, index) => ({
    kind: "message",
    source: "server",
    delivery: "sent",
    message: {
        id: `comparison-${String(index)}`,
        chatId: "release-agent",
        changePts: "1",
        sequence: String(index + 1),
        createdAt: new Date(time + index * 60_000).toISOString(),
        sender: message.human
            ? { id: "u-ada", username: "u-ada", displayName: "Ada Park", kind: "human" }
            : {
                  id: "release-bot",
                  username: "release-bot",
                  displayName: "Release bot",
                  kind: "agent",
              },
        text: message.text,
        reactions: [],
        attachments: [],
    },
}));

/** A long agent conversation, to scroll under the pane's top edge. */
const manyAgentEntries: readonly ConversationEntry[] = Array.from({ length: 10 }, (_, round) =>
    agentEntries.map(
        (entry, index): ConversationEntry =>
            entry.kind === "message"
                ? {
                      ...entry,
                      message: {
                          ...entry.message,
                          id: `comparison-${String(round)}-${String(index)}`,
                          sequence: String(round * agentEntries.length + index + 1),
                      },
                  }
                : entry,
    ),
).flat();

/** The agent's conversation with a picture in it, to open in the viewer. */
const pictureAgentEntries: readonly ConversationEntry[] = agentEntries.map((entry, index) =>
    entry.kind === "message" && index === 0
        ? {
              ...entry,
              message: {
                  ...entry.message,
                  attachments: [
                      {
                          kind: "linked",
                          id: "agent-picture",
                          name: "Ridge.png",
                          source: "agent-picture",
                          mediaType: "image/png",
                          bytes: 248_000,
                          attachmentKind: "image",
                          width: 1280,
                          height: 800,
                          openUrl: fixturePicture("#d8dfd6", "#829c98", "#446f74"),
                      },
                  ],
              },
          }
        : entry,
);

/** An agent's conversation in its pane, for comparison: no header either. */
function AgentChat(props: { entries: readonly ConversationEntry[] }) {
    const [open, setOpen] = useState(false);
    return (
        <TabbedPane
            activeId="chat"
            barHidden
            barOverlay
            onSelect={noop}
            size="medium"
            tabSizing="content"
            tabs={[{ id: "chat", label: "Release bot", closable: false }]}
        >
            <ConversationView
                conversationId={`release-agent-${String(props.entries.length)}`}
                viewerId="u-ada"
                entries={props.entries}
                onImageOpen={() => setOpen(true)}
                overlay={
                    open ? (
                        <ConversationMediaLightbox
                            media={{
                                kind: "image",
                                alt: "Ridge.png",
                                name: "Ridge.png",
                                url: fixturePicture("#d8dfd6", "#829c98", "#446f74"),
                                thumbnail: { width: 1280, height: 800 },
                                index: 0,
                                total: 1,
                            }}
                            onClose={() => setOpen(false)}
                            onCopy={() => Promise.resolve()}
                            onDownload={() => Promise.resolve()}
                            onNext={noop}
                            onPrevious={noop}
                        />
                    ) : undefined
                }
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
        </TabbedPane>
    );
}

/* The same messages in a direct message, a group and an agent's conversation:
   short, long and several lines from the reader, a picture, and a teammate's
   run. The agent's conversation has the agent's reply among them as well. */
const sameBubbles: readonly FixtureMessage[] = [
    { authorUserId: "u-jamie", text: "Morning. Did the build finish?" },
    { authorUserId: "u-jamie", text: "I can wait for it." },
    { authorUserId: "u-ada", text: "Yes." },
    {
        authorUserId: "u-ada",
        text: "It finished a few minutes ago and everything passed, so I am writing up the release notes now and will send them over before lunch for you to read.",
    },
    { authorUserId: "u-ada", text: "Three things left:\nthe notes\nthe screenshots\nthe sign-off" },
    { authorUserId: "u-ada", text: "", attachments: [fixturePhoto] },
    { authorUserId: "u-jamie", text: "Looks great, thank you!" },
];
const sameBubbleEntries: readonly ConversationEntry[] = [
    ...sameBubbles.map(
        (message, index): ConversationEntry => ({
            kind: "message",
            source: "server",
            delivery: "sent",
            message: {
                id: `same-${String(index)}`,
                chatId: "release-agent",
                changePts: "1",
                sequence: String(index + 1),
                createdAt: new Date(time + index * 60_000).toISOString(),
                sender: {
                    id: message.authorUserId,
                    userId: message.authorUserId,
                    username: message.authorUserId,
                    displayName: directory.get(message.authorUserId)?.name ?? "Someone",
                    kind: "human",
                },
                text: message.text,
                reactions: [],
                attachments: (message.attachments ?? []).flatMap((file) =>
                    file.kind === "photo"
                        ? [
                              {
                                  kind: "linked" as const,
                                  id: `same-picture-${String(index)}`,
                                  name: file.name,
                                  source: file.digest,
                                  mediaType: file.mime,
                                  bytes: file.size,
                                  attachmentKind: "image" as const,
                                  width: file.photo.width,
                                  height: file.photo.height,
                                  thumbhash: file.photo.thumbhash,
                                  openUrl: fixturePictures.get(file.digest) ?? "",
                              },
                          ]
                        : [],
                ),
            },
        }),
    ),
    {
        ...agentEntries[1]!,
        ...(agentEntries[1]!.kind === "message"
            ? {
                  message: {
                      ...agentEntries[1]!.message,
                      id: "same-agent",
                      sequence: String(sameBubbles.length + 1),
                      createdAt: new Date(time + sameBubbles.length * 60_000).toISOString(),
                  },
              }
            : {}),
    } as ConversationEntry,
    {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: "same-last",
            chatId: "release-agent",
            changePts: "1",
            sequence: String(sameBubbles.length + 2),
            createdAt: new Date(time + sameBubbles.length * 60_000).toISOString(),
            sender: {
                id: "u-ada",
                userId: "u-ada",
                username: "u-ada",
                displayName: "Ada Park",
                kind: "human",
            },
            text: "Send it.",
            reactions: [],
            attachments: [],
        },
    },
];

/* A channel's text is Markdown, where a line ends on two spaces; an agent's
   conversation shows what was typed as it was typed. */
const sameBubbleMessages = messagesOf([
    ...sameBubbles.map((message) => ({
        ...message,
        text: message.text.replaceAll("\n", "  \n"),
    })),
    { authorUserId: "u-ada", text: "Send it." },
]);

/** Two panes of one window, a hairline between them. */
function SideBySide(props: { left: ReactNode; right: ReactNode }) {
    return (
        <div style={{ display: "flex", flex: 1, minHeight: 0, transform: "translateZ(0)" }}>
            <div style={{ display: "flex", flex: 1, minWidth: 0, minHeight: 0 }}>{props.left}</div>
            <div
                style={{
                    display: "flex",
                    flex: 1,
                    minWidth: 0,
                    minHeight: 0,
                    borderInlineStart: "1px solid var(--divider)",
                }}
            >
                {props.right}
            </div>
        </div>
    );
}

const dmChannel = {
    ...channel,
    kind: "dm",
    name: null,
    topic: "",
    visibility: "private",
} satisfies HappyMessagingChannel;
const directMessages = messagesOf([
    { authorUserId: "u-jamie", text: "Are you around for the design review at three?" },
    { authorUserId: "u-jamie", text: "I can move it if not." },
    { authorUserId: "u-ada", text: "Three works." },
    { authorUserId: "u-ada", text: "I’ll bring the sidebar notes." },
    { authorUserId: "u-jamie", text: "Perfect, see you then." },
]);

const sidebarSections = [
    {
        id: "channels",
        label: "Channels",
        items: [
            {
                id: "design",
                kind: "project" as const,
                icon: "hash" as const,
                label: "design",
                unread: true,
                badge: 2,
                badgeTone: "unread" as const,
            },
            {
                id: "ops",
                kind: "project" as const,
                icon: "lock" as const,
                label: "ops",
                unread: true,
            },
            {
                id: "general",
                kind: "project" as const,
                icon: "hash" as const,
                label: "general",
                unread: true,
                badge: 100,
                badgeTone: "unread" as const,
            },
        ],
    },
    {
        id: "dms",
        label: "Direct messages",
        items: [
            {
                id: "u-jamie",
                kind: "project" as const,
                label: "Jamie Flores",
                initials: "JF",
                unread: true,
            },
            {
                id: "u-remy",
                kind: "project" as const,
                label: "Remy Chen",
                initials: "RC",
                unread: true,
                badge: 4,
                badgeTone: "unread" as const,
            },
        ],
    },
    {
        id: "agent-chats",
        label: "Agent chats",
        items: [
            {
                id: "release-bot",
                kind: "agent" as const,
                label: "Release bot",
                initials: "RB",
                unread: true,
                unreadMentioned: true,
            },
        ],
    },
];

/**
 * One pane standing in for a window: it has the overlay lane a shell would
 * give it, so a viewer covers this pane and its tab strip, as it covers the
 * window in the app.
 */
function PaneWindow(props: { children: ReactNode }) {
    const [lane, setLane] = useState<HTMLElement | null>(null);
    return (
        <div
            style={{
                display: "flex",
                flex: 1,
                minWidth: 0,
                minHeight: 0,
                transform: "translateZ(0)",
            }}
        >
            <WindowOverlayHostContext value={lane}>{props.children}</WindowOverlayHostContext>
            <div ref={setLane} />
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
                detail="Each member's own @happy agent answers them as Happy, for that member, in a bubble under the line naming what it answers. What it posts follows its words: an artifact's card, a Gen UI card drawn display-only, a Space. Another member's agent at work says so over the composer, and `@happy` reads as a tag."
                label="@happy agents"
                number="01b"
                screen="channel-agents"
                window={{ width: 1080, height: 1200 }}
            >
                <Channel
                    channel={agentChannel}
                    inlinePages={agentInlinePages}
                    source={(digest) => fixturePictures.get(digest)}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A reply carries what it answers over its words, at one height whatever that is: a message held here, one older than the history read, a photo, a deleted one, which opens nothing, and one an older server does not name. Reply in a message's menu puts the same quote over the composer; Escape or its cross puts it away."
                label="Replies"
                number="01d"
                screen="channel-replies"
                window={{ width: 1080, height: 1080 }}
            >
                <Channel channel={replyChannel} replyingTo={answered("older-0")} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Answering a photo with no words: its picture and what it is."
                label="Replying to a photo"
                number="01e"
                screen="channel-reply-photo"
                window={{ width: 760, height: 420 }}
            >
                <Channel
                    channel={{ ...replyChannel, messages: replyMessages.slice(0, 2) }}
                    replyingTo={answered("older-1")}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A forwarded message says whose words it holds, and the channel they were written in where that is public and known here. An agent's name the member it acts for."
                label="Forwarded messages"
                number="01f"
                screen="channel-forwarded"
                window={{ width: 1080, height: 1200 }}
            >
                <Channel
                    channel={{ ...read, messages: forwardMessages }}
                    inlinePages={agentInlinePages}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The chosen chat holds the message until it is sent, alone or after what is typed."
                label="Forwarding a message"
                number="01j"
                screen="channel-forwarding"
                window={{ width: 760, height: 420 }}
            >
                <Channel
                    channel={{ ...replyChannel, messages: replyMessages.slice(0, 1) }}
                    forwarding={forwardingPhoto}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Out of an agent's chat: a bot is named, a task only as Happy for its person."
                label="Forwarding a bot's message"
                number="01k"
                screen="channel-forwarding-agent"
                window={{ width: 760, height: 420 }}
            >
                <Channel
                    channel={{ ...replyChannel, messages: replyMessages.slice(0, 1) }}
                    forwarding={forwardingBot}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Typing `@` offers Happy first, as the reader's own agent; choosing it writes `@happy`."
                label="Summoning Happy"
                number="01c"
                screen="channel-agent-mention"
                window={{ width: 480, height: 280 }}
            >
                <MentionPicker
                    mentions={[
                        {
                            id: HAPPY_MESSAGING_AGENT_CANDIDATE.id,
                            name: HAPPY_MESSAGING_AGENT_CANDIDATE.label,
                            initials: "H",
                            brand: true,
                            description: "Your agent",
                        },
                        {
                            id: HAPPY_MESSAGING_CHANNEL_CANDIDATE.id,
                            name: HAPPY_MESSAGING_CHANNEL_CANDIDATE.label,
                            initials: "C",
                            icon: "users",
                            description: "Notify everyone in this channel",
                        },
                        ...people.slice(1, 4).map((person) => ({
                            id: person.id,
                            name: person.name,
                            initials: person.name.slice(0, 1),
                            person: true,
                            description: "Teammate",
                        })),
                    ]}
                    onSelect={noop}
                    query=""
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The page has no header: the tab and the sidebar row name the channel, and the strip's trailing lane carries its topic and people. A run of someone's messages opens on their name and closes beside their face."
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
                            sections={sidebarSections}
                        />
                    }
                >
                    <Channel channel={snapshot} />
                </AppShell>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same pane, column, and composer in a channel and an agent's conversation. Both rest on the composer; neither draws a header."
                label="Channel and agent chat"
                number="02"
                screen="shared-transcript"
                window={{ width: 1320, height: 760 }}
            >
                <SideBySide
                    left={<Channel channel={read} />}
                    right={<AgentChat entries={agentEntries} />}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same messages in a direct message and in an agent's conversation. The reader's bubbles are one bubble: shape, padding, fill, time, width and trailing edge. Only the wallpaper and the agent's own reply differ."
                label="Same bubbles: direct message and agent chat"
                number="02b"
                screen="same-bubbles-direct"
                window={{ width: 1320, height: 900 }}
            >
                <SideBySide
                    left={
                        <Channel
                            channel={{
                                ...read,
                                channel: { ...dmChannel, dmUserIds: ["u-ada", "u-jamie"] },
                                members: read.members.slice(0, 2),
                                messages: sameBubbleMessages,
                            }}
                        />
                    }
                    right={<AgentChat entries={sameBubbleEntries} />}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same messages in a group and in an agent's conversation. A teammate's run opens on their name in its colour and closes beside their face, in the same lane."
                label="Same bubbles: group and agent chat"
                number="02c"
                screen="same-bubbles-group"
                window={{ width: 1320, height: 900 }}
            >
                <SideBySide
                    left={
                        <Channel
                            channel={{
                                ...read,
                                channel: {
                                    ...dmChannel,
                                    dmUserIds: ["u-ada", "u-jamie", "u-remy"],
                                },
                                members: read.members.slice(0, 3),
                                messages: sameBubbleMessages,
                            }}
                        />
                    }
                    right={<AgentChat entries={sameBubbleEntries} />}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="One message rests just above the composer, in a channel as in an agent's conversation. Sending another adds it underneath with no room held below."
                label="One message"
                number="03"
                screen="one-message"
                window={{ width: 1320, height: 760 }}
            >
                <SideBySide
                    left={
                        <Channel
                            channel={{
                                ...read,
                                messages: messagesOf([{ authorUserId: "u-ada", text: "yo!" }]),
                            }}
                        />
                    }
                    right={<AgentChat entries={agentEntries.slice(0, 1)} />}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A short channel grows upward from the composer."
                label="Three messages"
                number="04"
                screen="three-messages"
                window={windowSize}
            >
                <Channel channel={{ ...read, messages: read.messages.slice(0, 3) }} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A long channel opens on its newest message. Runs of one, two, and three bubbles: the name once, the face once, 4px inside a run and 16px between runs."
                label="Many messages"
                number="05"
                screen="many-messages"
                window={windowSize}
            >
                <Channel channel={{ ...read, messages: manyMessages }} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Scrolled up, a channel and an agent's conversation dissolve under the same veil at the pane's top edge."
                label="Scrolled under the top edge"
                number="05b"
                screen="scrolled-top"
                window={{ width: 1320, height: 760 }}
            >
                <SideBySide
                    left={<Channel channel={{ ...read, messages: manyMessages }} />}
                    right={<AgentChat entries={manyAgentEntries} />}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="You, someone, you: 2px inside a run, 8px between runs, 16px around a day's pill and the unread one. The day on screen keeps its pill under the tab strip."
                label="Rhythm and separators"
                number="05d"
                screen="rhythm"
                window={windowSize}
            >
                <Channel channel={{ ...read, messages: rhythmMessages, unreadFromSeq: 27 }} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="What the server posts itself is one centered, italic, faded line between the bubbles, 36px tall, never part of a run. Joined and left lead with the person's live name, which opens their card as a mention does; a line about nobody, a type this client does not know, and a person it no longer knows read as the server's text. Only admins get Delete on right-click."
                label="Service messages"
                number="05i"
                screen="service-messages"
                window={windowSize}
            >
                <Channel channel={{ ...read, messages: serviceMessages }} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A wrapped bubble is as wide as its widest line, and the time never moves a word: it stands after the last line where it fits and under it where it does not."
                label="Bubbles that hug their words"
                number="05e"
                screen="bubble-fit"
                window={{ width: 1080, height: 1520 }}
            >
                <Channel channel={{ ...read, messages: fitMessages }} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The ink of a bubble's words stands as far from its top as its last baseline does from its bottom, and as far from one side as from the other."
                label="Ink inside a bubble"
                number="05f"
                screen="bubble-ink"
                window={{ width: 1080, height: 2100 }}
            >
                <Channel channel={{ ...read, messages: inkMessages }} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A name's colour is the hash of its author's user ID, one of seven, the same for that person everywhere."
                label="Name colours"
                number="05g"
                screen="name-palette"
                window={windowSize}
            >
                <Channel channel={{ ...read, messages: paletteMessages }} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Every picture and recording keeps the box its message states, under its ThumbHash, before, while and after it loads; one posted without dimensions keeps a 4:3 box."
                label="Media that never moves"
                number="05h"
                screen="media-stable"
                window={windowSize}
            >
                <ChannelMediaStable />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A picture in a channel and one in an agent's conversation open in the same viewer."
                label="The picture viewer, channel and agent"
                number="05c"
                screen="agent-picture"
                window={{ width: 1320, height: 760 }}
            >
                <SideBySide
                    left={
                        <PaneWindow>
                            <Channel channel={{ ...read, messages: attachmentMessages }} />
                        </PaneWindow>
                    }
                    right={
                        <PaneWindow>
                            <AgentChat entries={pictureAgentEntries} />
                        </PaneWindow>
                    }
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Nothing has been said yet."
                label="Empty channel"
                number="06"
                screen="empty-channel"
                window={windowSize}
            >
                <Channel channel={{ ...read, messages: [] }} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Files waiting with a draft, inside the input as in a conversation with an agent: a pasted picture uploading, one being prepared, a large recording being made smaller before it is sent, one uploading, one ready, and one that failed."
                label="Draft attachments"
                number="06b"
                screen="draft-attachments"
                window={windowSize}
            >
                <Channel
                    channel={{
                        ...read,
                        draftAttachments: [
                            {
                                id: "a-picture",
                                name: "Pasted image.png",
                                size: 1_840_000,
                                mime: "image/png",
                                previewUrl: fixturePictures.get(fixturePhotoTwo.digest)!,
                                status: "uploading",
                                sent: 1_100_000,
                                total: 1_840_000,
                            },
                            {
                                id: "a-prep",
                                name: "notes.heic",
                                size: 3_200_000,
                                mime: "image/heic",
                                status: "preparing",
                            },
                            {
                                id: "a-compress",
                                name: "CleanShot 2026-12-09 at 14.02.11.mp4",
                                size: 2_147_000_000,
                                mime: "video/mp4",
                                status: "compressing",
                                progress: 0.42,
                            },
                            {
                                id: "a-upload",
                                name: "walkthrough.mov",
                                size: 84_000_000,
                                mime: "video/quicktime",
                                status: "uploading",
                                sent: 50_331_648,
                                total: 84_000_000,
                            },
                            {
                                id: "a-ready",
                                name: "release-notes.pdf",
                                size: 182_000,
                                mime: "application/pdf",
                                status: "ready",
                                file: fixturePdf,
                            },
                            {
                                id: "a-failed",
                                name: "screen-recording.mov",
                                size: 2_900_000_000,
                                mime: "video/quicktime",
                                status: "failed",
                                message:
                                    "This video is over 500 MB and couldn’t be made smaller to fit.",
                            },
                        ],
                    }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Opened before anything of it has been read, then its first read lands: the messages are on the composer in the frame that first shows them."
                label="Opening a channel"
                number="07"
                screen="opening"
                window={windowSize}
            >
                <ChannelOpening />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="With one other person there is nobody to tell apart: no names and no faces, and the bubbles keep the transcript's own edge."
                label="Direct message"
                number="08"
                screen="direct-message"
                window={windowSize}
            >
                <Channel
                    channel={{
                        ...read,
                        channel: { ...dmChannel, dmUserIds: ["u-ada", "u-jamie"] },
                        members: read.members.slice(0, 2),
                        messages: directMessages,
                    }}
                />
            </FullScreenSpecimen>
            {personTitles.map(({ screen, label, detail, title, narrow }) => (
                <FullScreenSpecimen
                    detail={detail}
                    key={screen}
                    label={label}
                    number="08b"
                    screen={screen}
                    window={{ width: narrow ? 420 : 1080, height: 420 }}
                >
                    <Channel
                        channel={{
                            ...read,
                            channel: { ...dmChannel, dmUserIds: ["u-ada", "u-jamie"] },
                            members: read.members.slice(0, 2),
                            messages: directMessages,
                        }}
                        title={title}
                    />
                </FullScreenSpecimen>
            ))}
            <FullScreenSpecimen
                detail="A message its author's agent wrote as them says so beside its time, in every bubble of a run, edited or not, and on a forward of one, whose mark a long name never cuts; a quote of one, in a bubble and over the composer, marks its author."
                label="Sent with AI"
                number="08c"
                screen="sent-with-ai"
                window={{ width: 900, height: 760 }}
            >
                <Channel
                    channel={{ ...read, messages: viaAgentMessages }}
                    replyingTo={"design-message-2" as HappyMessagingMessageId}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="In a narrow pane a long name is cut before its mark, in a bubble's quote, over the composer, and on a forward."
                label="Sent with AI, a long name"
                number="08d"
                screen="long-name-with-ai"
                window={{ width: 420, height: 640 }}
            >
                <Channel
                    channel={{
                        ...read,
                        messages: viaAgentMessages,
                        people: new Map(directory).set("u-jamie", {
                            id: "u-jamie",
                            name: "Alexandrina Featherstonehaugh-Montgomery of Saint Albans",
                        }),
                    }}
                    replyingTo={"design-message-2" as HappyMessagingMessageId}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A direct message among several people names and shows them as a channel does."
                label="Group direct message"
                number="09"
                screen="group-direct-message"
                window={windowSize}
            >
                <Channel
                    channel={{
                        ...snapshot,
                        channel: { ...dmChannel, dmUserIds: ["u-ada", "u-jamie", "u-remy"] },
                        members: snapshot.members.slice(0, 3),
                    }}
                />
            </FullScreenSpecimen>
            {(["light", "dark"] as const).flatMap((mode) => [
                <FullScreenSpecimen
                    detail="A message's reactions are its bubble's last content: 24px chips 4px apart from the leading edge, 6px under the words. The time ends their last line, or takes one of its own. One the reader put on is solid. The bubble widens to hold them, up to its cap."
                    key={`short-${mode}`}
                    label={`Reactions in bubbles, ${mode}`}
                    number="09b"
                    screen={`reactions-${mode}`}
                    window={{ width: 760, height: 1160 }}
                >
                    <ReactionsTranscript mode={mode} people="group" scene="short" />
                </FullScreenSpecimen>,
                <FullScreenSpecimen
                    detail="Under an artifact's card, which gives them its time, a page's card, a list, and a long send's fold. A message of only pictures or files has no bubble and keeps its reactions under it."
                    key={`rich-${mode}`}
                    label={`Reactions with cards and media, ${mode}`}
                    number="09c"
                    screen={`reactions-rich-${mode}`}
                    window={{ width: 760, height: 2000 }}
                >
                    <ReactionsTranscript mode={mode} people="group" scene="rich" />
                </FullScreenSpecimen>,
                <FullScreenSpecimen
                    detail="In an agent's conversation its answers in bubbles carry them inside."
                    key={`agent-${mode}`}
                    label={`Reactions on an agent's bubbles, ${mode}`}
                    number="09d"
                    screen={`reactions-agent-${mode}`}
                    window={{ width: 760, height: 900 }}
                >
                    <ReactionsTranscript agentBubbles mode={mode} scene="agent" />
                </FullScreenSpecimen>,
                <FullScreenSpecimen
                    detail="An agent's prose has no bubble: its reactions stay under it."
                    key={`prose-${mode}`}
                    label={`Reactions on an agent's prose, ${mode}`}
                    number="09e"
                    screen={`reactions-prose-${mode}`}
                    window={{ width: 760, height: 900 }}
                >
                    <ReactionsTranscript mode={mode} scene="agent" />
                </FullScreenSpecimen>,
            ])}
            <FullScreenSpecimen
                detail="Photos, a recording, and a file, with and without text. A message with no text carries its author's name in a bar over what it shows."
                label="Message attachments"
                number="10"
                screen="message-attachments"
                window={{ width: 1080, height: 1500 }}
            >
                <DialogWindow>
                    <Channel channel={{ ...read, messages: attachmentMessages }} />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Each call stands in the transcript at its call message, as a message of whoever started it: someone else's on the left under their name and beside their face, the reader's own on the right, its card where attachments stand. A call the server no longer has reads as unavailable. A call going on is offered over the composer too."
                label="Calls in a channel"
                number="10e"
                screen="channel-calls"
                window={{ width: 1080, height: 1200 }}
            >
                <DialogWindow>
                    <Channel
                        calls={groupCalls}
                        channel={{ ...read, messages: groupCallMessages }}
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="With one other person: no names or faces, each call on its starter's side — missed, declined, and one whose recording failed."
                label="Calls in a direct message"
                number="10f"
                screen="direct-calls"
                window={{ width: 1080, height: 760 }}
            >
                <DialogWindow>
                    <Channel
                        calls={directCalls}
                        channel={{
                            ...read,
                            channel: { ...dmChannel, dmUserIds: ["u-ada", "u-jamie"] },
                            members: read.members.slice(0, 2),
                            messages: directCallMessages,
                        }}
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A link clicked in the channel opens beside it, in the channel's own side pane: shown if it was folded away, the page a tab of its own at the front, in the reader's own profile. The pane's toggle stands in the channel's top corner."
                label="Side pane: a link opened"
                number="10a"
                screen="side-page"
                window={{ width: 1320, height: 760 }}
            >
                <DialogWindow>
                    <ChannelBeside front="page" />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A Happy link opens the item as a tab of its own, at the front; Activity marks it without coming forward."
                label="Side pane: a Happy link opened"
                number="10b"
                screen="side-artifact"
                window={{ width: 1320, height: 760 }}
            >
                <DialogWindow>
                    <ChannelBeside front="artifact" />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Activity, the pane's pinned first tab: everything the channel sent that opens again, newest first. A row opens its item in a tab of its own."
                label="Side pane: Activity"
                number="10c"
                screen="side-activity"
                window={{ width: 1320, height: 760 }}
            >
                <DialogWindow>
                    <ChannelBeside front="activity" />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A name in a service line opens that person's profile beside the channel, as a tab of its side pane: their face, name, job title and role, a Message button that opens or starts the direct message, their usage and last tasks. Click another name or face to open theirs."
                label="Side pane: a profile, from a service line"
                number="10d"
                screen="side-profile-service"
                window={{ width: 1320, height: 760 }}
            >
                <DialogWindow>
                    <ChannelBeside front="activity" messages={serviceMessages} person="u-noor" />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A mention opens the person it names the same way; resting on it still shows their card. So do an author's name and face."
                label="Side pane: a profile, from a mention"
                number="10e"
                screen="side-profile-mention"
                window={{ width: 1320, height: 760 }}
            >
                <DialogWindow>
                    <ChannelBeside front="activity" messages={mentionMessages} person="u-remy" />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="An edited message, a deleted one, and the reader's own run."
                label="Edited and deleted"
                number="11"
                screen="edited-deleted"
                window={windowSize}
            >
                <Channel
                    channel={{
                        ...read,
                        messages: messagesOf([
                            { authorUserId: "u-jamie", text: "The **release notes** are ready." },
                            {
                                authorUserId: "u-remy",
                                text: "[Ada Park](happy://users/u-ada) can you check the **last section**?",
                                mentions: ["u-ada"],
                                edited: true,
                            },
                            { authorUserId: "u-remy", text: "", deleted: true },
                            { authorUserId: "u-ada", text: "On it." },
                            { authorUserId: "u-ada", text: "Give me ten minutes.", edited: true },
                        ]),
                    }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The draft reserves each file’s row through preparation, upload, failure, and completion."
                label="Attachment uploads"
                number="12"
                screen="attachment-uploads"
                window={windowSize}
            >
                <ChannelPane channel={snapshot}>
                    <HappyMessagingChannelPage
                        channel={{
                            ...snapshot,
                            draftAttachments: [
                                {
                                    id: "ready",
                                    name: fixturePhoto.name,
                                    size: fixturePhoto.size,
                                    mime: fixturePhoto.mime,
                                    status: "ready",
                                    file: fixturePhoto,
                                },
                                {
                                    id: "uploading",
                                    name: fixtureVideo.name,
                                    size: fixtureVideo.size,
                                    mime: fixtureVideo.mime,
                                    status: "uploading",
                                    sent: 27262976,
                                    total: fixtureVideo.size,
                                },
                                {
                                    id: "failed",
                                    name: fixturePdf.name,
                                    size: fixturePdf.size,
                                    mime: fixturePdf.mime,
                                    status: "failed",
                                    message: "Couldn’t reach the server.",
                                },
                                {
                                    id: "preparing",
                                    name: "Reference.heic",
                                    size: 3171140,
                                    mime: "image/heic",
                                    status: "preparing",
                                },
                            ],
                        }}
                        attachmentMediaSource={(digest) => fixturePictures.get(digest)}
                        {...handlers}
                    />
                </ChannelPane>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Name, topic, visibility, and optional members."
                label="Create a channel"
                number="13"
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
                number="14"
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
                number="15"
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
                        hidden={[
                            {
                                ...channel,
                                id: "random" as HappyMessagingChannelId,
                                name: "random",
                                topic: "Anything goes",
                                memberCount: 41,
                            },
                        ]}
                        joining={[]}
                        onJoin={noop}
                        onShow={noop}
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
                    number={String(index + 16)}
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
                            viewerId="u-ada"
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
