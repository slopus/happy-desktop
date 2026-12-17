import { PinnedMessages, type PinnedMessage } from "../../src/PinnedMessages";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-407";

const pins: readonly PinnedMessage[] = [
    {
        messageId: "m1",
        authorName: "Mia",
        text: "Venue is booked for Thursday; the caterer confirms tomorrow.",
        time: "Dec 17, 9:41 AM",
    },
    {
        messageId: "m2",
        authorName: "Happy",
        text: "Launch checklist: staging green, docs merged, release notes drafted, the on-call rota set for the week and the rollback plan written down where everyone can find it.",
        time: "Dec 16, 4:02 PM",
    },
    { messageId: "m3", authorName: "Alex", text: "", time: "Dec 12, 11:15 AM" },
];

export function PinnedMessagesPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A conversation's pinned messages: a header button with their count that lists them on the high surface. Click it to open the list."
            title="Pinned messages"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="28px button · mono 11/700 count · the list opens 6px under it, 340px wide, two lines a preview, move and unpin on each"
                    label="Editable"
                    number="PM-01"
                    stage="app"
                >
                    <PinnedMessages
                        onMove={() => {}}
                        onOpen={() => {}}
                        onUnpin={() => {}}
                        pins={pins}
                    />
                </Specimen>
                <Specimen
                    detail="the reader may not change the pins: previews only"
                    label="Read-only"
                    number="PM-02"
                    stage="app"
                >
                    <PinnedMessages onOpen={() => {}} pins={pins.slice(0, 1)} />
                </Specimen>
            </div>
        </ComponentPage>
    );
}
