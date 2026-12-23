import {
    composerCapabilitiesNone,
    type ComposerSnapshot,
    type ConversationAuthor,
    type ConversationEntry,
} from "happy-desktop-state";
import { ChatPanel } from "../../src/ChatPanel";
import photoUrl from "../assets/profile-photo.webp";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-423";

const noop = () => undefined;
const draft = (text: string): ComposerSnapshot => ({
    scopeId: "blueprint",
    text,
    attachments: [],
    revision: 0,
    submission: { status: "idle" },
    focused: false,
    agentUserIds: [],
    capabilities: composerCapabilitiesNone,
    mentionCandidates: [],
});
const LONG = "A message far longer than the field, which keeps to one line and scrolls sideways";

const AT = Date.parse("2026-08-05T09:41:00Z");
const PERSON: ConversationAuthor = {
    id: "person",
    kind: "human",
    displayName: "You",
    username: "you",
};
const BOT: ConversationAuthor = {
    id: "bot",
    kind: "agent",
    displayName: "Happy",
    username: "happy",
};
const said = (sender: ConversationAuthor, text: string, index: number): ConversationEntry => ({
    kind: "message",
    source: "server",
    delivery: "sent",
    message: {
        id: `message-${String(index)}`,
        chatId: "blueprint",
        sequence: String(index),
        changePts: String(index),
        sender,
        text,
        reactions: [],
        attachments: [],
        createdAt: new Date(AT + index * 1000).toISOString(),
    },
});
const exchange = (entries: readonly ConversationEntry[], running = false) => ({
    activityTreatment: "focused" as const,
    conversationId: "blueprint",
    entries,
    now: AT + 5000,
    running,
    viewerId: PERSON.id,
});
const ASKED = said(PERSON, "Plan my day", 1);

const STATES = [
    { label: "Rest", number: "S-01", height: 136, props: { composer: draft("") } },
    { label: "Long draft", number: "S-02", height: 136, props: { composer: draft(LONG) } },
    {
        label: "Its own picture",
        number: "S-05",
        height: 136,
        props: { composer: draft(""), avatar: { initials: "", imageUrl: photoUrl } },
    },
    {
        label: "Reply running",
        number: "S-03",
        height: 136,
        props: { composer: draft(""), running: true, onStop: noop },
    },
    {
        label: "Waiting for the reply, three dots",
        number: "S-06",
        height: 246,
        props: {
            composer: draft(""),
            running: true,
            onStop: noop,
            exchange: exchange([ASKED], true),
        },
    },
    {
        label: "Exchange over the input",
        number: "S-07",
        height: 313,
        props: {
            composer: draft(""),
            exchange: exchange([
                ASKED,
                said(BOT, "Two reviews, then lunch. **Which one first?**", 2),
                said(PERSON, "The release notes", 3),
            ]),
        },
    },
    {
        label: "Preview of an unread message",
        number: "S-08",
        height: 59,
        props: { composer: draft(""), preview: { text: "Your report is ready.", onOpen: noop } },
    },
    {
        label: "Preview of a long one, cut at three lines",
        number: "S-09",
        height: 107,
        props: {
            composer: draft(""),
            preview: {
                text: "The release notes are done and wait for your review. Two items need a decision: the new pricing page, and whether the old import stays for another month.",
                onOpen: noop,
            },
        },
    },
    {
        label: "Held, with work in the full chat",
        number: "S-04",
        height: 200,
        props: {
            composer: draft("Kept while it waits"),
            submitDisabled: true,
            notice: ["Agent is restarting. You can keep editing your draft."],
            elsewhere: { label: "Happy is waiting for your answer", action: "Open in Happy" },
        },
    },
] as const;

export function ChatPanelPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="One bot's chat as a small card that floats over other apps: its face and name on top, a one-line input at the bottom. 360 wide; sending opens the exchange between them, and the input goes down with the lower edge. Three dots (TypingBubble) stand in for a reply until its words come. It lays a tint over its window's own material."
            title="Chat panel"
        >
            <div className="specimen-grid">
                {STATES.map((state) => (
                    <Specimen
                        detail={`360×${String(state.height)}`}
                        key={state.number}
                        label={state.label}
                        number={state.number}
                        stage="surface"
                    >
                        <div style={{ display: "flex", width: "360px", height: state.height }}>
                            <ChatPanel
                                avatar={{ initials: "H", imageTheme: "brand" }}
                                {...state.props}
                                name="Happy"
                                onAttachmentRemove={noop}
                                onAttachmentsSelect={noop}
                                onOpen={noop}
                                onSend={noop}
                                onValueChange={noop}
                                placeholder="Send a message"
                            />
                        </div>
                    </Specimen>
                ))}
            </div>
        </ComponentPage>
    );
}
