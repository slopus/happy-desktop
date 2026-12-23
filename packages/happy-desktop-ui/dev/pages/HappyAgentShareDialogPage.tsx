import type { ReactNode } from "react";
import type { CommandPaletteResultsSection } from "../../src/CommandPaletteResults";
import {
    HappyAgentShareDialog,
    type HappyAgentShareDialogProps,
} from "../../src/pages/shares/HappyAgentShareDialog";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "P-070";

const noop = () => undefined;
const windowSize = { width: 1080, height: 700 };

const recent: CommandPaletteResultsSection[] = [
    {
        id: "pinned",
        caption: "Pinned",
        rows: [
            {
                kind: "command",
                id: "c-launch",
                title: "# launch",
                avatar: { initials: "#", type: "agent", icon: "hash" },
                preview: "Ada: Ship notes are in the doc",
                time: "9:41 AM",
            },
        ],
    },
    {
        id: "recent",
        caption: "Recent",
        rows: [
            {
                kind: "command",
                id: "a-release",
                title: "Release checklist",
                avatar: { initials: "R", type: "agent" },
                preview: null,
                time: "Yesterday",
            },
            {
                kind: "command",
                id: "d-jamie",
                title: "Jamie Flores",
                avatar: { initials: "J", type: "agent" },
                preview: "You: See you then",
                time: "Mon",
            },
            {
                kind: "command",
                id: "a-happy",
                title: "Happy",
                avatar: { initials: "H", type: "agent" },
                preview: null,
            },
        ],
    },
];

const found: CommandPaletteResultsSection[] = [
    {
        id: "chats",
        rows: [
            {
                kind: "command",
                id: "d-noor",
                title: "Noor Haddad",
                avatar: { initials: "N", type: "agent" },
                preview: "Noor: Thanks!",
            },
        ],
    },
    {
        id: "people",
        caption: "People",
        rows: [
            {
                kind: "command",
                id: "person:u-nina",
                title: "Nina Ortiz",
                avatar: { initials: "N", type: "agent" },
                preview: "Direct message",
            },
        ],
    },
];

const base: HappyAgentShareDialogProps = {
    title: "Launch tracker",
    query: "",
    sections: recent,
    activeIndex: 0,
    copied: false,
    onCopy: noop,
    onQueryChange: noop,
    onSelectionMove: noop,
    onActiveIndexChange: noop,
    onChoose: noop,
    onClose: noop,
};

const { onCopy: _copy, ...withoutLink } = base;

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
            summary="The one Share dialog: Copy link, then one chat to send it to. The chat opens with the link at the end of its draft, for the reader to send. Forward opens the same dialog; the chat then holds the message itself."
        >
            <FullScreenSpecimen
                detail="Pinned and recent chats: channels, people, tasks and bots."
                label="Send to"
                number="01"
                screen="share-recent"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog {...base} />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Chats found by name, then people with no direct message yet."
                label="Search"
                number="02"
                screen="share-search"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog
                        {...base}
                        activeIndex={1}
                        query="n"
                        sections={found}
                        title="Ship notes are in the doc"
                    />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The chosen chat opens with the message attached over its composer."
                label="Forward message"
                number="03"
                screen="share-forward"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog {...base} forward />
                </DialogWindow>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A message whose chat has no message links offers no Copy link."
                label="Forward message, without a link"
                number="04"
                screen="share-forward-no-link"
                window={windowSize}
            >
                <DialogWindow>
                    <HappyAgentShareDialog {...withoutLink} forward />
                </DialogWindow>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
