import { type ReactNode, useState } from "react";
import type { HappyAgentTeamProjectInstructionsOpen, UserError } from "happy-desktop-state";
import { HappyAgentProjectInstructionsDialog } from "../../src/HappyAgentProjectInstructionsDialog";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-430";

const WINDOW = { width: 960, height: 800 } as const;
const noop = () => undefined;
const PEOPLE: Readonly<Record<string, string>> = { ann: "Ann Lee", bob: "Bob Stone" };

const FIRST = `Write in English.

Ask before a release.`;
const SECOND = `# How we work

- Write in English, and keep it short.
- **Ask before a release.** Anything that reaches users needs a yes from one of us.

## Alerts

- Report an alert here first, then open a thread for it.
- Production logs are read through the monitoring tools, never by signing in to a machine.`;

/** The dialog is fixed to the window it is in, so a specimen gives it one. */
function DialogWindow(props: { readonly children: ReactNode }) {
    return (
        <div
            style={{
                background: "var(--groupped-background)",
                height: "100%",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            {props.children}
        </div>
    );
}

const at = (day: number, hour: number): number => Date.UTC(2027, 0, day, hour, 20);
const revisions = [
    {
        revision: 3,
        changedAt: at(2, 16),
        changedBy: { userId: "ann", agentId: "agent-ann" },
        restoredRevision: null,
    },
    {
        revision: 2,
        changedAt: at(2, 9),
        changedBy: { userId: "bob", agentId: null },
        restoredRevision: 1,
    },
    {
        revision: 1,
        changedAt: at(1, 18),
        changedBy: { userId: "ann", agentId: null },
        restoredRevision: null,
    },
] as const;

const bytes = (text: string): number => new TextEncoder().encode(text).byteLength;
const typed = (text: string) => ({ text, bytes: bytes(text), changed: true });
const filled: HappyAgentTeamProjectInstructionsOpen = {
    projectId: "launch",
    current: { ...revisions[0], text: SECOND, maxBytes: 16 * 1024, canWrite: true },
    text: SECOND,
    bytes: bytes(SECOND),
    changed: false,
    overtaken: false,
    page: { kind: "text" },
    more: false,
    saving: false,
};
const none: HappyAgentTeamProjectInstructionsOpen = {
    ...filled,
    current: {
        revision: 0,
        changedAt: null,
        changedBy: null,
        restoredRevision: null,
        text: "",
        maxBytes: 16 * 1024,
        canWrite: true,
    },
    text: "",
    bytes: 0,
};
const { current: _current, ...unread } = none;

/** The dialog over a specimen's own copy, so its field can be tried here. */
function Dialog(props: { readonly open: HappyAgentTeamProjectInstructionsOpen }) {
    const [open, setOpen] = useState(props.open);
    return (
        <HappyAgentProjectInstructionsDialog
            instructions={open}
            onBack={noop}
            onClose={noop}
            onDiscard={() => setOpen(props.open)}
            onHistoryMore={noop}
            onHistoryOpen={noop}
            onRestore={noop}
            onRevisionOpen={noop}
            onSubmit={noop}
            onTextChange={(text) => setOpen((current) => ({ ...current, ...typed(text) }))}
            personName={(userId) => PEOPLE[userId] ?? userId}
            timeZone="UTC"
        />
    );
}

const SCREENS: readonly {
    readonly screen: string;
    readonly label: string;
    readonly detail: string;
    readonly open: HappyAgentTeamProjectInstructionsOpen;
}[] = [
    {
        screen: "01-filled",
        label: "Instructions",
        detail: "the text with its room, History, and a Save that waits for a change",
        open: filled,
    },
    {
        screen: "02-none",
        label: "None yet",
        detail: "an example in the field, and no History before there is one",
        open: none,
    },
    {
        screen: "03-overtaken",
        label: "Changed meanwhile",
        detail: "what was typed stays; saving again is the reader's choice",
        open: { ...filled, ...typed(`${SECOND}\n- Keep a list of open alerts.`), overtaken: true },
    },
    {
        screen: "04-too-long",
        label: "Too long",
        detail: "said at the field, and not saved",
        open: { ...filled, ...typed("Keep it short. ".repeat(1200)) },
    },
    {
        screen: "05-read-only",
        label: "Read only",
        detail: "for who may not write, and in an archived project: no Save, but the history",
        open: { ...filled, current: { ...filled.current!, canWrite: false } },
    },
    {
        screen: "06-history",
        label: "History",
        detail: "who changed them, or for whom an agent did, and when",
        open: { ...filled, page: { kind: "history" }, revisions },
    },
    {
        screen: "07-revision",
        label: "One revision",
        detail: "what it changed, and the way back to it",
        open: {
            ...filled,
            page: {
                kind: "revision",
                revision: revisions[1],
                texts: { before: SECOND, after: FIRST },
            },
            revisions,
        },
    },
    {
        screen: "08-not-read",
        label: "Not read",
        detail: "read again on its own",
        open: { ...unread, failure: { message: "The server could not be reached." } as UserError },
    },
];

export function HappyAgentProjectInstructionsPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="How work is done in a project, which all its agents follow: one text with its room, and its history with the way back. An item of the project's … menu opens it."
            title="HappyAgentProjectInstructionsDialog"
        >
            {SCREENS.map((entry, index) => (
                <FullScreenSpecimen
                    detail={entry.detail}
                    key={entry.screen}
                    label={entry.label}
                    number={String(index + 1).padStart(2, "0")}
                    screen={entry.screen}
                    window={WINDOW}
                >
                    <DialogWindow>
                        <Dialog open={entry.open} />
                    </DialogWindow>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
