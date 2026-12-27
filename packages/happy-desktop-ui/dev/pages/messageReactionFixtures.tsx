import { useState } from "react";
import type {
    AgentTurnTraceSummary,
    ConversationAttachment,
    ConversationAuthor,
    ConversationEntry,
    ConversationReaction,
    LinkPreview,
} from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import type { MessageArtifactPreview, MessageReferences } from "../../src/messageReferences";
import { ThemeScope } from "../../src/ThemeScope";
import { WindowOverlayHostContext } from "../../src/WindowOverlay";
import photoUrl from "../assets/crop-landscape.webp";

/* Reactions on every kind of message a transcript draws them on: inside the
   bubble where the message has one, under it where it has none. */

const noop = () => undefined;
const time = Date.UTC(2026, 11, 7, 18);
const person = (userId: string, displayName: string): ConversationAuthor => ({
    id: userId,
    userId,
    username: userId,
    kind: "human",
    displayName,
});
const ada = person("u-ada", "Ada Park");
const jamie = person("u-jamie", "Jamie Flores");
const remy = person("u-remy", "Remy Chen");
const happy: ConversationAuthor = {
    id: "agent-happy",
    username: "happy",
    kind: "agent",
    displayName: "Happy",
    agentRole: "default",
};

/** `"👍 2"` is two others' reaction, `"👍 2 me"` one the reader is part of. */
function reactionsOf(list: readonly string[]): readonly ConversationReaction[] {
    return list.map((item) => {
        const [emoji = "", count = "1", me] = item.split(" ");
        return {
            key: emoji,
            emoji,
            count: Number(count),
            reacted: me !== undefined,
            reactorNames: me === undefined ? ["Remy Chen"] : ["You", "Remy Chen"],
        };
    });
}

type Fixture = {
    readonly sender: ConversationAuthor;
    readonly text?: string;
    readonly markdown?: true;
    readonly reactions?: readonly string[];
    readonly attachments?: readonly ConversationAttachment[];
    readonly trace?: true;
};

const trace: AgentTurnTraceSummary = {
    turnId: "turn",
    agentUserId: happy.id,
    status: "complete",
    entryCount: 4,
    toolCallCount: 3,
    totalTokens: 12_400,
    subagents: [],
    backgroundTerminals: [],
};

function entriesOf(scene: string, list: readonly Fixture[]): readonly ConversationEntry[] {
    return list.map((message, index) => ({
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: `${scene}-${String(index)}`,
            chatId: scene,
            sequence: String(index + 1),
            changePts: String(index + 1),
            createdAt: new Date(time + index * 60_000).toISOString(),
            sender: message.sender,
            text: message.text ?? "",
            ...(message.markdown ? { bodyFormat: "markdown" as const } : {}),
            mentionUserIds: [],
            reactions: reactionsOf(message.reactions ?? []),
            attachments: message.attachments ?? [],
            ...(message.trace ? { agentTrace: trace } : {}),
        },
    }));
}

const MANY = [
    "👍 4 me",
    "🎉 12",
    "🚀 2",
    "❤️ 128",
    "👀 1",
    "🔥 3 me",
    "👏 1",
    "🙏 6",
    "😂 24",
    "✅ 1",
    "💯 2",
    "🤔 1",
];
const LONG =
    "Here is the plan for Friday. We ship the phone sign in first, then the code, and the desktop follows the same flow a week later. I have left notes on every screen that changes.";
const PAGE_URL = "https://example.com/release-train";
const FOLDED = Array.from(
    { length: 14 },
    (_, index) => `${String(index + 1)}. Check the build`,
).join("\n");

const photo: ConversationAttachment = {
    kind: "linked",
    id: "photo",
    attachmentKind: "image",
    name: "North shore.webp",
    source: "fixture",
    width: 480,
    height: 270,
    openUrl: photoUrl,
};
const file: ConversationAttachment = {
    kind: "linked",
    id: "file",
    attachmentKind: "file",
    name: "Release notes.pdf",
    source: "fixture",
    bytes: 184_000,
};

const shortMessages: readonly Fixture[] = [
    { sender: jamie, text: "Ok", reactions: ["👍 1"] },
    { sender: jamie, text: "Ok", reactions: ["👍 2 me"] },
    { sender: jamie, text: "Nothing on this one." },
    { sender: ada, text: "Ok", reactions: ["👍 1"] },
    { sender: ada, text: "Ok", reactions: ["👍 2 me"] },
    { sender: ada, text: "Nothing on this one." },
    { sender: remy, text: LONG, reactions: ["🎉 3", "👀 1 me"] },
    { sender: ada, text: LONG, reactions: ["🎉 3", "👀 1 me"] },
    { sender: jamie, text: "Shipped!", reactions: MANY },
    { sender: ada, text: "Shipped!", reactions: MANY },
];

const richMessages: readonly Fixture[] = [
    { sender: jamie, text: "The numbers are in [](happy://artifacts/q3)", reactions: ["👍 1"] },
    { sender: ada, text: "Notes: [](happy://artifacts/notes)", reactions: MANY.slice(0, 6) },
    { sender: remy, text: `Worth a read ${PAGE_URL}`, reactions: ["👀 2"] },
    {
        sender: jamie,
        text: "- phone first\n- then desktop",
        markdown: true,
        reactions: ["✅ 2 me"],
    },
    { sender: ada, text: FOLDED, reactions: ["💯 1", "🙏 2 me"] },
    { sender: jamie, text: "From this morning", attachments: [photo], reactions: ["❤️ 2 me"] },
    { sender: jamie, attachments: [photo], reactions: ["❤️ 2 me", "🔥 1"] },
    { sender: ada, attachments: [file], reactions: ["👍 1", "🙏 1 me"] },
];

const agentMessages: readonly Fixture[] = [
    { sender: ada, text: "Is the build up?", reactions: ["👀 1"] },
    { sender: happy, text: "It is, on the preview channel.", reactions: ["👍 1", "🎉 2 me"] },
    { sender: happy, text: "Ok", reactions: ["👍 1"], trace: true },
    { sender: happy, text: LONG, reactions: MANY },
    { sender: jamie, text: "Thanks!", reactions: ["❤️ 1 me"] },
    { sender: ada, text: "Ship it", reactions: ["🚀 3 me"] },
];

const SCENES = {
    short: shortMessages,
    rich: richMessages,
    agent: agentMessages,
} as const;

const artifacts: Record<string, MessageArtifactPreview> = {
    q3: {
        title: "Q3 revenue report",
        artifactType: "html",
        summary: "Revenue grew 18% quarter on quarter, led by the team plan. Churn held at 2.1%.",
    },
    notes: {
        title: "Release notes for the December preview",
        artifactType: "markdown",
        summary: "What changed, what moved, and what to try first.",
    },
};
const references: MessageReferences = {
    view: (reference) =>
        reference.kind === "artifact" && artifacts[reference.id]
            ? { type: "link", label: artifacts[reference.id]!.title, busy: false }
            : { type: "text", label: "" },
    open: noop,
    artifactPreview: (reference) =>
        reference.kind === "artifact" ? artifacts[reference.id] : undefined,
};
const page: LinkPreview = {
    url: PAGE_URL,
    kind: "page",
    siteName: "Example",
    title: "How the release train runs",
    description: "Every desktop release goes out through one pipeline, end to end.",
};
const linkPreviews = new Map([[PAGE_URL, { status: "ready", preview: page } as const]]);

/** A transcript whose reactions answer a click as the server would. */
export function ReactionsTranscript(props: {
    readonly scene: keyof typeof SCENES;
    readonly mode: "light" | "dark";
    /** Whose conversation it is, and whether the agent answers in bubbles. */
    readonly people?: "group" | "direct";
    readonly agentBubbles?: boolean;
}) {
    const [entries, setEntries] = useState(() => entriesOf(props.scene, SCENES[props.scene]));
    /* The lane the app's window gives its menus and pickers, over every row. */
    const [overlays, setOverlays] = useState<HTMLElement | null>(null);
    const reactionSet = (messageId: string, emoji: string, on: boolean) =>
        setEntries((held) =>
            held.map((entry) => {
                if (entry.kind !== "message" || entry.message.id !== messageId) return entry;
                const before = entry.message.reactions;
                const reactions = before.some((reaction) => reaction.emoji === emoji)
                    ? before
                          .map((reaction) =>
                              reaction.emoji === emoji && reaction.reacted !== on
                                  ? {
                                        ...reaction,
                                        reacted: on,
                                        count: reaction.count + (on ? 1 : -1),
                                    }
                                  : reaction,
                          )
                          .filter((reaction) => reaction.count > 0)
                    : [...before, { key: emoji, emoji, count: 1, reacted: true }];
                return { ...entry, message: { ...entry.message, reactions } };
            }),
        );
    return (
        <ThemeScope mode={props.mode}>
            <WindowOverlayHostContext value={overlays}>
                <div
                    className={
                        props.people ? "happy-messaging-channel happy-chat-wallpaper" : undefined
                    }
                    style={{ display: "flex", flex: 1, width: "100%", height: "100%", minWidth: 0 }}
                >
                    <ConversationView
                        agentAuthor={happy}
                        {...(props.agentBubbles ? { agentMessages: "bubbles" } : {})}
                        dock={
                            <ConversationDock
                                composer={{
                                    agentUserIds: [],
                                    attachments: [],
                                    capabilities: {
                                        commands: [],
                                        mentions: false,
                                        shellMode: false,
                                    },
                                    focused: false,
                                    mentionCandidates: [],
                                    revision: 0,
                                    scopeId: props.scene,
                                    submission: { status: "idle" },
                                    text: "",
                                }}
                                onComposerSend={noop}
                                onComposerValueChange={noop}
                            />
                        }
                        entries={entries}
                        linkPreviews={linkPreviews}
                        onLinkPreviewRequest={noop}
                        onReactionSet={(entry, emoji, on) =>
                            reactionSet(entry.message.id, emoji, on)
                        }
                        {...(props.people ? { people: props.people } : {})}
                        references={references}
                        viewerId={ada.id}
                    />
                </div>
                <div ref={setOverlays} />
            </WindowOverlayHostContext>
        </ThemeScope>
    );
}
