import { useState, useSyncExternalStore, type ReactNode } from "react";
import type {
    ConversationEntry,
    HappyMessagingChannel,
    HappyMessagingChannelId,
    HappyMessagingChannelSnapshot,
    HappyMessagingMessage,
    HappyMessagingMessageId,
    HappyMessagingPerson,
    LinkPreview,
    LinkPreviewImageDigest,
    LinkPreviewsSnapshot,
} from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { LinkPreviewCard, type LinkPreviewCardPreview } from "../../src/LinkPreviewCard";
import { linkPreviewCardLayout } from "../../src/linkPreviewLayout";
import { messageArtifactLinkPreview } from "../../src/messageArtifactLinkPreview";
import type { MessageArtifactPreview, MessageReferences } from "../../src/messageReferences";
import {
    messageTextLayoutFontGenerationGet,
    messageTextLayoutFontGenerationSubscribe,
} from "../../src/messageTextLayout";
import { HappyMessagingChannelPage } from "../../src/pages/messaging/HappyMessagingChannelPage";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, DimensionRule, FullScreenSpecimen, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-377";

const noop = () => undefined;

/* Original artwork drawn for this page: gradients and a sun, as SVG, so the
   blueprint loads nothing from the network. */
function artwork(width: number, height: number, from: string, to: string, sun: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="${String(width * 0.7)}" cy="${String(height * 0.35)}" r="${String(Math.min(width, height) * 0.22)}" fill="${sun}"/><path d="M0 ${String(height * 0.8)} Q ${String(width * 0.3)} ${String(height * 0.6)} ${String(width * 0.55)} ${String(height * 0.78)} T ${String(width)} ${String(height * 0.7)} V ${String(height)} H 0 Z" fill="rgba(0,0,0,0.25)"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const images = {
    page: {
        digest: `sha256:${"a".repeat(64)}` as LinkPreviewImageDigest,
        width: 1200,
        height: 630,
        thumbhash: "2CYGLIZQenhbh4ejeJVAXQJGZw==",
        url: artwork(1200, 630, "#143c78", "#5a1e8c", "#fac85a"),
    },
    square: {
        digest: `sha256:${"b".repeat(64)}` as LinkPreviewImageDigest,
        width: 400,
        height: 400,
        thumbhash: "JNoGHwZSe3hfloeiaViJd4iH98mIq6AM",
        url: artwork(400, 400, "#e6783c", "#c8285a", "#fff0c8"),
    },
    photo: {
        digest: `sha256:${"c".repeat(64)}` as LinkPreviewImageDigest,
        width: 1600,
        height: 1067,
        thumbhash: "l7cJFYRBe3hfloeiaViJh1JfAoVW",
        url: artwork(1600, 1067, "#286e5a", "#143246", "#f0e6b4"),
    },
    video: {
        digest: `sha256:${"d".repeat(64)}` as LinkPreviewImageDigest,
        width: 1280,
        height: 720,
        thumbhash: "EXkKHIhQenhah4eUeIVQaQR1Vg==",
        url: artwork(1280, 720, "#1e1e28", "#782828", "#ff7850"),
    },
} as const;
const imageUrls = new Map<string, string>(Object.values(images).map((i) => [i.digest, i.url]));
const imageSource = (digest: LinkPreviewImageDigest) => imageUrls.get(digest);

function imageOf(image: (typeof images)[keyof typeof images]) {
    return {
        digest: image.digest,
        width: image.width,
        height: image.height,
        thumbhash: image.thumbhash,
    };
}

const previews = {
    page: {
        url: "https://happy.engineering/blog/agents-that-ship",
        kind: "page",
        siteName: "Happy Engineering",
        title: "Agents that ship: how we run the release train with a team of agents",
        description:
            "Every desktop release now goes out through a pipeline the agents run end to end, from the changelog to the signed build. Here is how it works and what we learned.",
        image: imageOf(images.page),
    },
    compact: {
        url: "https://github.com/slopus/happy",
        kind: "page",
        siteName: "GitHub",
        title: "slopus/happy: the desktop work and coding app",
        description: "Happy is a desktop work and coding app that evolves by adopting itself.",
        image: imageOf(images.square),
    },
    text: {
        url: "https://en.wikipedia.org/wiki/Link_preview",
        kind: "page",
        title: "Link preview",
        description:
            "A link preview is a summary of a linked page shown beside the link: its title, a short description and often a picture.",
    },
    image: {
        url: "https://images.example.com/photos/coast-at-dusk.jpg",
        kind: "image",
        image: imageOf(images.photo),
    },
    video: {
        url: "https://www.youtube.com/watch?v=happy-release",
        kind: "video",
        siteName: "YouTube",
        title: "Happy release walkthrough: December",
        description: "Ten minutes through everything new in the desktop app this month.",
        image: imageOf(images.video),
    },
} as const satisfies Record<string, LinkPreview>;
const linkPreviews: LinkPreviewsSnapshot = new Map(
    Object.values(previews).map((preview) => [preview.url, { status: "ready", preview }]),
);

function cardPreview(preview: LinkPreview, loaded = true): LinkPreviewCardPreview {
    return {
        ...preview,
        image: preview.image && {
            width: preview.image.width,
            height: preview.image.height,
            thumbhash: preview.image.thumbhash,
            url: loaded ? imageSource(preview.image.digest) : undefined,
        },
    };
}

/** One card on its own, its content `measure` wide, on an incoming bubble's fill. */
function Card(props: { preview: LinkPreview; measure: number; loaded?: boolean }) {
    // The card's lines are laid out in the bundled fonts, which arrive after the first frame.
    const fonts = useSyncExternalStore(
        messageTextLayoutFontGenerationSubscribe,
        messageTextLayoutFontGenerationGet,
        messageTextLayoutFontGenerationGet,
    );
    return (
        <div
            style={{
                display: "flex",
                padding: "12px",
                borderRadius: "16px",
                background: "var(--surface-pressed)",
            }}
        >
            <LinkPreviewCard
                layout={linkPreviewCardLayout(props.preview, props.measure, undefined, fonts)}
                preview={cardPreview(props.preview, props.loaded)}
            />
        </div>
    );
}

/* Artifacts a message can link to, as the feed shows them: with a cover, and
   without one, wearing their type's glyph. */
const artifacts: Record<string, MessageArtifactPreview> = {
    q3: {
        title: "Q3 revenue report",
        artifactType: "html",
        summary:
            "Revenue grew 18% quarter on quarter, led by the team plan. Churn held at 2.1%, and the new onboarding cut time to first agent by half.",
        cover: { url: artwork(1280, 720, "#0f5a46", "#1e2864", "#f5d26e"), aspect: "wide" },
        background: "#0f5a46",
    },
    notes: {
        title: "Release notes for the December preview",
        artifactType: "markdown",
        summary: "What changed, what moved, and what to try first.",
    },
};
const artifactReferences: MessageReferences = {
    view: (reference) =>
        reference.kind === "artifact" && artifacts[reference.id]
            ? { type: "link", label: artifacts[reference.id]!.title, busy: false }
            : { type: "text", label: "" },
    open: noop,
    artifactPreview: (reference) =>
        reference.kind === "artifact" ? artifacts[reference.id] : undefined,
};

/** One artifact's card on its own, its content `measure` wide, on an incoming bubble's fill. */
function ArtifactCard(props: { id: string; measure: number }) {
    const fonts = useSyncExternalStore(
        messageTextLayoutFontGenerationSubscribe,
        messageTextLayoutFontGenerationGet,
        messageTextLayoutFontGenerationGet,
    );
    const card = messageArtifactLinkPreview(
        `[](happy://artifacts/${props.id})`,
        artifactReferences,
    );
    if (card === undefined) return null;
    return (
        <div
            style={{
                display: "flex",
                padding: "12px",
                borderRadius: "16px",
                background: "var(--surface-pressed)",
            }}
        >
            <LinkPreviewCard
                layout={linkPreviewCardLayout(card.preview, props.measure, undefined, fonts)}
                onOpen={noop}
                preview={card.preview}
            />
        </div>
    );
}

const people: readonly HappyMessagingPerson[] = [
    { id: "u-ada", name: "Ada Park" },
    { id: "u-jamie", name: "Jamie Flores" },
    { id: "u-remy", name: "Remy Chen" },
];
const time = Date.UTC(2026, 11, 7, 18);
const channel = {
    id: "humans" as HappyMessagingChannelId,
    kind: "channel",
    name: "humans",
    topic: "",
    visibility: "public",
    dmUserIds: null,
    createdBy: "u-ada",
    createdAt: time,
    updatedAt: time,
    archivedAt: null,
    lastSeq: 6,
    lastMessageAt: time,
    memberCount: 3,
    isDefault: false,
    agentsWorking: [],
    avatar: null,
    version: "1",
} satisfies HappyMessagingChannel;
const texts: readonly (readonly [string, string])[] = [
    ["u-jamie", `${previews.page.url}\n\nnice one`],
    ["u-ada", `Look at this one too ${previews.compact.url}`],
    ["u-remy", `${previews.video.url}`],
    ["u-ada", `${previews.image.url}`],
    ["u-jamie", `What is this called, anyway? ${previews.text.url}`],
    ["u-remy", "And `https://example.com/in-code` stays a plain mention, with no card."],
    ["u-jamie", "The numbers are in [](happy://artifacts/q3)"],
    ["u-ada", "Notes for the preview: [](happy://artifacts/notes)"],
];
function channelSnapshotOf(list: readonly (readonly [string, string])[]) {
    return {
        channelId: channel.id,
        status: "ready",
        channel,
        membership: { role: "admin", joinedAt: time, notify: "all", hidden: false },
        read: {
            readSeq: 6,
            lastSeq: 6,
            unread: 0,
            mentions: 0,
            markedUnread: false,
            updatedAt: time,
        },
        members: people.map(({ id }) => ({ userId: id, joinedAt: time, role: "member" })),
        people: new Map(people.map((person) => [person.id, person])),
        viewerId: "u-ada",
        messages: list.map(
            ([authorUserId, text], index): HappyMessagingMessage => ({
                id: `humans-${String(index)}` as HappyMessagingMessageId,
                channelId: channel.id,
                seq: index + 1,
                authorUserId,
                service: null,
                call: null,
                agent: null,
                replyToId: null,
                forwardedFrom: null,
                embeds: [],
                summonsHappy: false,
                text,
                mentions: [],
                mentionsChannel: false,
                status: "active",
                createdAt: time + index * 60_000,
                editedAt: null,
                deletedAt: null,
                attachments: [],
                version: "1",
            }),
        ),
        sending: [],
        arrivals: new Map(),
        older: "none",
        draft: "",
        draftAttachments: [],
        mentionCandidates: [],
    } satisfies HappyMessagingChannelSnapshot;
}
const channels = [
    channelSnapshotOf(texts.slice(0, 3)),
    channelSnapshotOf(texts.slice(3, 6)),
    channelSnapshotOf(texts.slice(6)),
] as const;

const reader = {
    id: "u-ada",
    userId: "u-ada",
    username: "ada",
    kind: "human",
    displayName: "Ada Park",
} as const;
const agent = {
    id: "agent-happy",
    username: "happy",
    kind: "agent",
    displayName: "Happy",
    agentRole: "default",
} as const;
const agentEntries: readonly ConversationEntry[] = [
    {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: "agent-1",
            chatId: "chat",
            sequence: "1",
            changePts: "1",
            createdAt: new Date(time).toISOString(),
            sender: reader,
            text: `Can you summarise this for the team? ${previews.page.url}`,
            mentionUserIds: [],
            reactions: [],
            attachments: [],
        },
    },
    {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: "agent-2",
            chatId: "chat",
            sequence: "2",
            changePts: "2",
            createdAt: new Date(time + 60_000).toISOString(),
            sender: agent,
            text: `Sure. The post explains how the release train runs on agents end to end. The agent's own links, like ${previews.compact.url}, stay links.`,
            bodyFormat: "markdown",
            mentionUserIds: [],
            reactions: [],
            attachments: [],
        },
    },
    {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: "agent-3",
            chatId: "chat",
            sequence: "3",
            changePts: "3",
            createdAt: new Date(time + 120_000).toISOString(),
            sender: reader,
            text: `And this one ${previews.video.url}`,
            mentionUserIds: [],
            reactions: [],
            attachments: [],
        },
    },
];

function Themed(props: { mode: "light" | "dark"; children: ReactNode }) {
    return (
        <ThemeScope mode={props.mode}>
            <div style={{ display: "flex", width: "100%", height: "100%" }}>{props.children}</div>
        </ThemeScope>
    );
}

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

/* References before the artifacts have been read: links name them, no card yet. */
const artifactReferencesUnread: MessageReferences = {
    ...artifactReferences,
    artifactPreview: () => undefined,
};

function Channel(props: {
    channel: HappyMessagingChannelSnapshot;
    references?: MessageReferences;
}) {
    return (
        <div style={{ display: "flex", flex: 1, minWidth: 0, minHeight: 0 }}>
            <HappyMessagingChannelPage
                {...handlers}
                channel={props.channel}
                references={props.references ?? artifactReferences}
                linkPreviewImageSource={imageSource}
                linkPreviews={linkPreviews}
                onLinkPreviewRequest={noop}
            />
        </div>
    );
}

/** A channel whose artifacts are read on a click, so their cards arrive in bubbles already shown. */
function ArrivingChannel() {
    const [read, setRead] = useState(false);
    return (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <button
                data-testid="artifact-read"
                onClick={() => setRead(!read)}
                style={{ alignSelf: "flex-start", margin: "8px" }}
                type="button"
            >
                {read ? "Forget the artifacts" : "Read the artifacts"}
            </button>
            <Channel
                channel={channels[2]}
                references={read ? artifactReferences : artifactReferencesUnread}
            />
        </div>
    );
}

function AgentChat() {
    return (
        <div style={{ display: "flex", flex: 1, minWidth: 0, minHeight: 0 }}>
            <ConversationView
                agentAuthor={agent}
                dock={
                    <ConversationDock
                        composer={{
                            agentUserIds: [],
                            attachments: [],
                            capabilities: { commands: [], mentions: false, shellMode: false },
                            focused: false,
                            mentionCandidates: [],
                            revision: 0,
                            scopeId: "chat",
                            submission: { status: "idle" },
                            text: "",
                        }}
                        composerPlaceholder="Message Happy"
                        onComposerSend={noop}
                        onComposerValueChange={noop}
                    />
                }
                entries={agentEntries}
                linkPreviewImageSource={imageSource}
                linkPreviews={linkPreviews}
                onLinkPreviewRequest={noop}
                viewerId="u-ada"
            />
        </div>
    );
}

const column = { display: "flex", flexDirection: "column", gap: "16px" } as const;

export function LinkPreviewCardPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The preview of a link a person sends, under their words inside the bubble: a page's site, title, description and picture, a picture link as the picture, a recording as its poster with a play badge."
            title="LinkPreviewCard"
            width={1368}
        >
            <Specimen
                detail="picture ≥ 400px wide and ≥ 1.2:1 spans the card, ≤ 320px tall · title 14/20 600 × 2 · description 13/18 × 3 · site 12/16 500"
                label="Page, large picture"
                number="01"
                stage="app"
            >
                <div style={column}>
                    <Card measure={400} preview={previews.page} />
                    <Card loaded={false} measure={400} preview={previews.page} />
                    <DimensionRule label="frame = column + 2 × 8px padding · the ThumbHash fills the picture's box until it lands" />
                </div>
            </Specimen>
            <Specimen
                detail="a small or near-square picture is a 64px square beside the words, 12px from them"
                label="Page, small picture"
                number="02"
                stage="app"
            >
                <div style={column}>
                    <Card measure={400} preview={previews.compact} />
                    <Card measure={400} preview={previews.text} />
                </div>
            </Specimen>
            <Specimen
                detail="a picture link is the picture: no padding, at most the frame wide and 320px tall · a recording is its poster with a 44px play badge"
                label="Picture and recording"
                number="03"
                stage="app"
            >
                <div style={column}>
                    <Card measure={400} preview={previews.image} />
                    <Card measure={400} preview={previews.video} />
                </div>
            </Specimen>
            <Specimen
                detail="an artifact on this server: much smaller than a page's card, at most 340px wide · its cover, or its type's glyph, in a 40px square 10px from the words · title 13/18 600 × 1 · summary 12/16 × 2 · opens the artifact in the app"
                label="Artifact"
                number="12"
                stage="app"
            >
                <div style={column}>
                    <ArtifactCard id="q3" measure={400} />
                    <ArtifactCard id="notes" measure={400} />
                    <ArtifactCard id="q3" measure={220} />
                </div>
            </Specimen>
            <FullScreenSpecimen
                detail="Cards that arrive in bubbles already on screen: each bubble grows down into the room its row already holds, and the card fades in, in 260ms. A card drawn with its bubble never moves."
                label="Arriving"
                number="15"
                screen="arriving"
                window={{ width: 900, height: 760 }}
            >
                <Themed mode="dark">
                    <ArrivingChannel />
                </Themed>
            </FullScreenSpecimen>
            {(["light", "dark"] as const).map((mode) => (
                <FullScreenSpecimen
                    detail="Every layout on its own, the second page card before its picture lands."
                    key={`cards-${mode}`}
                    label={`Cards, ${mode}`}
                    number={mode === "light" ? "10" : "11"}
                    screen={`cards-${mode}`}
                    window={{ width: 1000, height: 1060 }}
                >
                    <Themed mode={mode}>
                        <div
                            style={{
                                display: "flex",
                                flexWrap: "wrap",
                                alignContent: "flex-start",
                                gap: "16px",
                                padding: "16px",
                                width: "100%",
                                background: "var(--surface)",
                                color: "var(--text)",
                            }}
                        >
                            <Card measure={420} preview={previews.page} />
                            <Card loaded={false} measure={420} preview={previews.page} />
                            <Card measure={420} preview={previews.compact} />
                            <Card measure={420} preview={previews.text} />
                            <Card measure={420} preview={previews.image} />
                            <Card measure={420} preview={previews.video} />
                        </div>
                    </Themed>
                </FullScreenSpecimen>
            ))}
            {(["light", "dark"] as const).flatMap((mode, themeIndex) =>
                channels.map((snapshot, index) => (
                    <FullScreenSpecimen
                        detail="A channel: someone else's grey bubbles and the reader's own blue ones. The card's words keep the bubble's text edge and its frame stands out by its padding; the bubble's time stays after the last word."
                        key={`channel-${mode}-${String(index)}`}
                        label={`Channel ${String(index + 1)}, ${mode}`}
                        number={
                            index < 2
                                ? `0${String(4 + themeIndex * 2 + index)}`
                                : String(13 + themeIndex)
                        }
                        screen={`channel-${String(index + 1)}-${mode}`}
                        window={{ width: 900, height: 980 }}
                    >
                        <Themed mode={mode}>
                            <Channel channel={snapshot} />
                        </Themed>
                    </FullScreenSpecimen>
                )),
            )}
            {(["light", "dark"] as const).map((mode) => (
                <FullScreenSpecimen
                    detail="An agent's conversation: the reader's messages carry their link's card; the agent's links stay links."
                    key={`agent-${mode}`}
                    label={`Agent chat, ${mode}`}
                    number={mode === "light" ? "08" : "09"}
                    screen={`agent-${mode}`}
                    window={{ width: 900, height: 760 }}
                >
                    <Themed mode={mode}>
                        <AgentChat />
                    </Themed>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
