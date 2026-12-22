import type { ReactNode } from "react";
import type { HappyMessagingPerson } from "happy-desktop-state";
import {
    HappyAgentShareDialog,
    type HappyAgentShareDialogProps,
} from "../../src/pages/shares/HappyAgentShareDialog";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "P-070";

const noop = () => undefined;
const windowSize = { width: 1080, height: 700 };
const people: readonly HappyMessagingPerson[] = [
    { id: "u-ada", name: "Ada Park" },
    { id: "u-jamie", name: "Jamie Flores" },
    { id: "u-remy", name: "Remy Chen" },
    { id: "u-noor", name: "Noor Haddad" },
    { id: "u-sam", name: "Sam Okafor" },
    { id: "u-omar", name: "Omar Reyes" },
];

const base: HappyAgentShareDialogProps = {
    title: "Launch tracker",
    kind: "space",
    link: "https://link.happy.page/#1/k3x9q2m7p0a4b8c1d5e6f7g2/spaces/t7bgxjt05aexj73frl6ul37e",
    sendable: true,
    item: true,
    people,
    query: "",
    selected: ["u-jamie", "u-noor"],
    message: "",
    full: false,
    phase: "editing",
    sentTo: [],
    failed: [],
    granted: false,
    onCopy: noop,
    onQueryChange: noop,
    onToggle: noop,
    onMessageChange: noop,
    onSubmit: noop,
    onErrorDismiss: noop,
    onClose: noop,
};

function DialogWindow(props: { children: ReactNode }) {
    // Fixed overlays belong to this specimen's window, not the workbench.
    return (
        <div style={{ display: "flex", flex: 1, transform: "translateZ(0)" }}>{props.children}</div>
    );
}

export function HappyAgentShareDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            title="Share dialog"
            width={1368}
            summary="The one Share sheet: copy the link to anything, or send it to people on the server in direct messages. A Space or an automaton also shows in their sidebar, marked new."
        >
            <FullScreenSpecimen
                detail="People picked, with a note. Share sends it to each of them."
                label="Pick people"
                number="01"
                screen="share-pick"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog
                        {...base}
                        message="Have a look before Friday's review."
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The button shows the work; close and the picker wait for the answer."
                label="Sending"
                number="02"
                screen="share-sending"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog {...base} phase="sending" />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The server refused: the reason above the picker, which keeps the pick."
                label="Refused"
                number="03"
                screen="share-refused"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog
                        {...base}
                        kind="automaton"
                        title="Inbox triage"
                        error="You can't share this."
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same card says who it went to."
                label="Shared"
                number="04"
                screen="share-sent"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog
                        {...base}
                        phase="sent"
                        sentTo={["Jamie Flores", "Noor Haddad"]}
                        granted
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A message, sent to people as its link: one reached, one could not be."
                label="Message, partly sent"
                number="05"
                screen="share-message-partial"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog
                        {...base}
                        failed={["Remy Chen"]}
                        item={false}
                        kind="message"
                        link="https://link.happy.page/#1/k3x9q2m7p0a4b8c1d5e6f7g2/channels/c8xk2m9q0wd4e7f1a3b5c6d2/messages/m4kq8z2x0b7c1d9e5f3a6g2h"
                        phase="sent"
                        sentTo={["Ada Park"]}
                        title="Release notes draft"
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A server with nobody to send to: the link to copy, and why."
                label="Copy only"
                number="06"
                screen="share-copy-only"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog
                        {...base}
                        item={false}
                        kind="settings"
                        link="happy://settings/providers"
                        sendable={false}
                        title="Providers"
                    />
                </DialogWindow>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
