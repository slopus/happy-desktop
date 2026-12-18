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
    people,
    query: "",
    selected: ["u-jamie", "u-noor"],
    message: "",
    full: false,
    phase: "editing",
    sharedWith: [],
    granted: false,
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
            summary="Shares a Happy Space or an automaton with people on the server: it shows in their sidebar, marked new."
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
                        sharedWith={["Jamie Flores", "Noor Haddad"]}
                        granted
                    />
                </DialogWindow>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
