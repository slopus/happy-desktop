import { composerCapabilitiesNone, type ComposerSnapshot } from "happy-desktop-state";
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
            summary="One bot's chat as a small card that floats over other apps: its face and name, and a one-line input. 360 wide; sending opens the exchange below the card, which never moves. It lays a tint over its window's own material."
            title="Chat panel"
        >
            <div className="specimen-grid specimen-grid--sizes">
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
                                placeholder="Message Happy…"
                            />
                        </div>
                    </Specimen>
                ))}
            </div>
        </ComponentPage>
    );
}
