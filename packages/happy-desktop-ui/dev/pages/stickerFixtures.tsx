import {
    agentAuthor,
    happyAgentConversationProject,
    happyAgentOwnerAuthor,
    type ChatElement,
    type ComposerSnapshot,
    type ConversationSticker,
    type HappyAgentSticker,
    type HappyAgentStickerId,
    type HappyAgentStickerPack,
    type HappyAgentStickerPackId,
    type HappyMessagingChannelId,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingFileDigest,
    type HappyMessagingMessageId,
} from "happy-desktop-state";
import { useState } from "react";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { HappyMessagingChannelPage } from "../../src/pages/messaging/HappyMessagingChannelPage";
import type { ComposerStickers, EmojiStickerTab } from "../../src/StickerPicker";

/*
 * Stickers drawn for this Blueprint, transparent WebP of every shape: a square
 * one, a tall one, a wide one, and one of twenty frames that plays once.
 */
const packId = "blueprint-shelf" as HappyAgentStickerPackId;

function sticker(
    id: string,
    file: string,
    digest: string,
    size: number,
    [width, height]: readonly [number, number],
    thumbhash: string,
    emoji: readonly string[],
    description: string,
    animated = false,
): HappyAgentSticker {
    return {
        id: id as HappyAgentStickerId,
        packId,
        emoji,
        description,
        image: { digest, url: file, width, height, thumbhash, size, animated },
    };
}

export const stickerMug = sticker(
    "mug",
    new URL("../assets/sticker-mug.webp", import.meta.url).href,
    "a4e6f054b1063f3ea9d76e04a06dfde9d03a77098a4dc03f113ec4fa6d368382",
    4388,
    [256, 256],
    "oeqCDQImXHlVen/EO6ZgagqnCWVxinKphw==",
    ["☕", "👋"],
    "A smiling red mug with steam rising: good morning",
);
export const stickerCactus = sticker(
    "cactus",
    new URL("../assets/sticker-cactus.webp", import.meta.url).href,
    "d3fcce90574a1a1cc578e3eadfcf994c048c495d366b9e1a02b7da15d1f1b5ab",
    4064,
    [200, 496],
    "YNmBEgpHSIb36FeIgI84+AeIdoh2eHg=",
    ["🌵"],
    "A tall cactus in a pot with a pink flower on its head",
);
export const stickerDog = sticker(
    "dog",
    new URL("../assets/sticker-dog.webp", import.meta.url).href,
    "301254f237b4d5a50b78a539c2ad4ebc7cb4c1640c8cdad40690e3e76002982b",
    3980,
    [512, 190],
    "W3qCAoA2aLGWWHBPWfOURVdJZomAmYk=",
    ["🐶", "🌭"],
    "A very long sausage dog standing still",
);
export const stickerStar = sticker(
    "star",
    new URL("../assets/sticker-star.webp", import.meta.url).href,
    "202b712da50a937357362fe7328fbd73306c6c84ccc0a4c1638ee1402f22c4c2",
    67424,
    [256, 256],
    "Z22CBQAjmEeLdHUJ9/d3WA+XCIdzioDciA==",
    ["🎉", "⭐"],
    "A yellow star hopping among confetti: well done",
    true,
);

export const stickerPack: HappyAgentStickerPack = {
    id: packId,
    kind: "catalog",
    title: "Kitchen shelf",
    authorName: "Remy Chen",
    added: true,
    stickers: [stickerMug, stickerStar, stickerCactus, stickerDog],
};

/** Packs enough to scroll, the strip included; every one shows the same four pictures. */
export const stickerPacks: readonly HappyAgentStickerPack[] = [
    ["Kitchen shelf", 4],
    ["Houseplants", 9],
    ["Long dogs", 6],
    ["Release day", 14],
    ["Good morning", 5],
    ["Small wins", 11],
    ["Weather", 7],
    ["Desk", 8],
    ["Weekend", 12],
    ["Travel", 6],
].map(([title, count], pack) => ({
    ...stickerPack,
    id: `blueprint-pack-${String(pack)}` as HappyAgentStickerPackId,
    kind: pack === 0 ? "catalog" : "personal",
    title: String(title),
    stickers: Array.from({ length: Number(count) }, (_, index) => {
        const of = stickerPack.stickers[(index + pack) % stickerPack.stickers.length]!;
        return { ...of, id: `${of.id}-${String(pack)}-${String(index)}` as HappyAgentStickerId };
    }),
}));

/** A composer's stickers whose tab is this specimen's own. */
export function useStickerFixture(
    input: Partial<ComposerStickers> & { readonly tab?: EmojiStickerTab } = {},
): ComposerStickers {
    const [tab, setTab] = useState<EmojiStickerTab>(input.tab ?? "stickers");
    return {
        packs: stickerPacks,
        recent: [stickerStar, stickerDog, stickerMug],
        serverRecent: [stickerCactus, stickerMug, stickerStar, stickerDog],
        assistant: { name: "Happy", onOpen: () => undefined },
        onSend: () => undefined,
        ...input,
        tab,
        onTabChange: setTab,
    };
}

function markOf(item: HappyAgentSticker): ConversationSticker {
    return {
        digest: item.image.digest,
        description: item.description,
        emoji: item.emoji,
        animated: item.image.animated,
        stickerId: item.id,
        ...(item.packId ? { packId: item.packId } : {}),
    };
}

const noop = () => undefined;
const started = Date.UTC(2026, 11, 22, 16, 4);

const composer: ComposerSnapshot = {
    agentUserIds: [],
    attachments: [],
    capabilities: { commands: [], mentions: false, shellMode: false },
    focused: false,
    mentionCandidates: [],
    revision: 0,
    scopeId: "stickers",
    submission: { status: "idle" },
    text: "",
};

function userSticker(id: string, item: HappyAgentSticker): ChatElement {
    return {
        kind: "user_message",
        id,
        messageId: id,
        runId: id,
        groupId: id,
        createdAt: started,
        delivery: "sent",
        authority: "server",
        identity: null,
        text: "",
        files: [
            {
                attachment: item.image.digest,
                name: `${item.id}.webp`,
                mimeType: "image/webp",
                size: item.image.size,
                image: item.image,
                sticker: markOf(item),
            },
        ],
    };
}

/** What a run of the agent's is made of: a sticker it sent with its tool, and words. */
function agentRun(id: string, items: readonly HappyAgentSticker[], text: string): ChatElement[] {
    const turn = { runId: id, groupId: id, createdAt: started + 60_000 };
    return [
        {
            ...turn,
            kind: "tool_call",
            id: `${id}-send`,
            toolCallId: `${id}-send`,
            name: "send_sticker",
            arguments: {},
            argumentsComplete: true,
            status: "succeeded",
            presentation: {
                kind: "media",
                items: items.map((item) => ({
                    kind: "image" as const,
                    name: `${item.id}.webp`,
                    mimeType: "image/webp",
                    size: item.image.size,
                    width: item.image.width,
                    height: item.image.height,
                    thumbhash: item.image.thumbhash,
                    url: item.image.url,
                    sticker: markOf(item),
                })),
            },
        },
        {
            ...turn,
            kind: "agent_text",
            id: `${id}-text`,
            messageId: `${id}-text`,
            text,
            complete: true,
        },
        {
            ...turn,
            kind: "group_end",
            id: `${id}-end`,
            outcome: "success",
            reason: "completed",
            startedAt: turn.createdAt,
            endedAt: turn.createdAt + 3000,
            elapsedMs: 3000,
            turnStartedAt: turn.createdAt,
            turnElapsedMs: 3000,
            modelTurn: true,
        },
    ];
}

/** An agent's conversation in stickers: the person's, the agent's own, and its words. */
export function StickerAgentConversation(props: {
    /** Names the plays, which are remembered: each specimen plays its own. */
    readonly id: string;
    readonly own: readonly HappyAgentSticker[];
    readonly agent: readonly HappyAgentSticker[];
    readonly packs?: readonly HappyAgentStickerPack[];
}) {
    const [draft, setDraft] = useState("");
    const [sent, setSent] = useState<readonly HappyAgentSticker[]>([]);
    const stickers = useStickerFixture({
        ...(props.packs ? { packs: props.packs } : {}),
        onSend: (item) => setSent((before) => [...before, item]),
    });
    const elements: readonly ChatElement[] = [
        ...props.own.map((item, index) => userSticker(`${props.id}-own-${String(index)}`, item)),
        ...agentRun(`${props.id}-run`, props.agent, "The release is out. Every check passed."),
        ...sent.map((item, index) => userSticker(`${props.id}-sent-${String(index)}`, item)),
    ];
    const entries = happyAgentConversationProject({
        sessionId: props.id,
        elements,
        expandedGroupIds: new Set(),
        showReasoning: false,
        subagents: [],
        ephemeral: [],
        pendingUserInputs: [],
        answeredUserInputs: [],
    });
    return (
        <ConversationView
            activityTreatment="focused"
            agentAuthor={agentAuthor}
            dock={
                <ConversationDock
                    composer={{ ...composer, scopeId: props.id, text: draft }}
                    composerPlaceholder="Message Happy"
                    composerStickers={stickers}
                    onComposerSend={noop}
                    onComposerValueChange={setDraft}
                />
            }
            conversationId={props.id}
            entries={entries}
            onStickerPackOpen={noop}
            style={{ flex: "1 1 auto", minWidth: 0 }}
            viewerId={happyAgentOwnerAuthor.id}
        />
    );
}

const channelId = "stickers" as HappyMessagingChannelId;
const people = new Map(
    [
        { id: "u-ada", name: "Ada Park" },
        { id: "u-jamie", name: "Jamie Flores" },
        { id: "u-remy", name: "Remy Chen" },
    ].map((person) => [person.id, person]),
);

/**
 * A channel in stickers: other people's, the reader's own, a reply to one,
 * one that is a reply, and one forwarded.
 */
export function StickerChannelConversation(props: {
    readonly id: string;
    readonly messages: readonly {
        readonly author: "u-ada" | "u-jamie" | "u-remy";
        readonly text?: string;
        readonly sticker?: HappyAgentSticker;
        /** The message it answers, by its place in the list. */
        readonly replyTo?: number;
        /** Whose message it forwards. */
        readonly forwardedFrom?: "u-ada" | "u-jamie" | "u-remy";
    }[];
}) {
    const [draft, setDraft] = useState("");
    const stickers = useStickerFixture();
    const id = (index: number) => `${props.id}-${String(index)}` as HappyMessagingMessageId;
    const urls = new Map<string, string>();
    for (const message of props.messages)
        if (message.sticker) urls.set(message.sticker.image.digest, message.sticker.image.url);
    const channel: HappyMessagingChannelSnapshot = {
        channelId,
        status: "ready",
        channel: {
            id: channelId,
            kind: "channel",
            name: "kitchen",
            topic: "",
            visibility: "public",
            dmUserIds: null,
            createdBy: "u-ada",
            createdAt: started,
            updatedAt: started,
            archivedAt: null,
            lastSeq: props.messages.length,
            lastMessageAt: started,
            memberCount: 3,
            isDefault: false,
            agentsWorking: [],
            avatar: null,
            version: "1",
        },
        membership: { role: "member", joinedAt: started, notify: "all", hidden: false },
        read: {
            readSeq: props.messages.length,
            lastSeq: props.messages.length,
            unread: 0,
            mentions: 0,
            markedUnread: false,
            updatedAt: started,
        },
        members: [],
        people,
        viewerId: "u-ada",
        messages: props.messages.map((message, index) => ({
            id: id(index),
            channelId,
            seq: index + 1,
            authorUserId: message.author,
            service: null,
            call: null,
            agent: null,
            replyToId: message.replyTo === undefined ? null : id(message.replyTo),
            forwardedFrom:
                message.forwardedFrom === undefined
                    ? null
                    : {
                          authorUserId: message.forwardedFrom,
                          agent: null,
                          createdAt: started,
                          origin: null,
                      },
            embeds: [],
            summonsHappy: false,
            text: message.text ?? "",
            mentions: [],
            mentionsChannel: false,
            status: "active",
            createdAt: started + index * 60_000,
            editedAt: null,
            deletedAt: null,
            attachments: message.sticker
                ? [
                      {
                          kind: "photo",
                          name: `${message.sticker.id}.webp`,
                          mime: "image/webp",
                          size: message.sticker.image.size,
                          digest: message.sticker.image
                              .digest as string as HappyMessagingFileDigest,
                          photo: {
                              width: message.sticker.image.width,
                              height: message.sticker.image.height,
                              thumbhash: message.sticker.image.thumbhash,
                              preview: null,
                          },
                          sticker: markOf(message.sticker),
                      },
                  ]
                : [],
            version: "1",
        })),
        sending: [],
        arrivals: new Map(),
        older: "none",
        draft,
        draftAttachments: [],
        mentionCandidates: [],
    };
    return (
        <HappyMessagingChannelPage
            attachmentMediaSource={(digest) => urls.get(digest)}
            channel={channel}
            onAttachmentDownload={async () => undefined}
            onAttachmentRemove={noop}
            onAttachmentRetry={noop}
            onAttachmentsAdd={noop}
            onBottomVisibleChange={noop}
            onChannelMentionSelect={noop}
            onDraftChange={setDraft}
            onDraftSubmit={noop}
            onFailureDismiss={noop}
            onJoin={noop}
            onMentionSelect={noop}
            onMessageDelete={noop}
            onMessageEditCancel={noop}
            onMessageEditCommit={noop}
            onMessageEditStart={noop}
            onMessageEditTextChange={noop}
            onMessageUnreadMark={noop}
            onOlderLoad={noop}
            onStickerPackOpen={noop}
            stickers={stickers}
        />
    );
}
