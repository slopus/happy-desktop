import type {
    HappyAgentAutomatonChatSnapshot,
    HappyAgentAutomatonId,
    HappyAgentAutomatonMessage,
    HappyAgentAutomatonMessageId,
    HappyAgentAutomatonStatus,
} from "happy-desktop-state";
import { UserError } from "happy-desktop-state";
import type { ReactNode } from "react";
import type { HappyAgentAutomatonPerson } from "../../src/pages/automata/automatonConversation";
import { HappyAgentAutomatonChatPanel } from "../../src/pages/automata/HappyAgentAutomatonChatPanel";
import { HappyAgentAutomatonCreateDialog } from "../../src/pages/automata/HappyAgentAutomatonCreateDialog";
import {
    HappyAgentAutomatonPage,
    type HappyAgentAutomatonView,
} from "../../src/pages/automata/HappyAgentAutomatonPage";
import { HappyAgentAutomatonStatusCard } from "../../src/pages/automata/HappyAgentAutomatonStatusCard";
import { Sidebar, type SidebarSection } from "../../src/Sidebar";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-069";

const WINDOW = { width: 1100, height: 720 } as const;
const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 16, 18, 0);
const noop = () => undefined;

const AUTOMATON_ID = "a1automatonreleasewatch1" as HappyAgentAutomatonId;
const VIEWER = "u1steve";

const people: ReadonlyMap<string, HappyAgentAutomatonPerson> = new Map([
    [VIEWER, { name: "Steve" }],
    ["u2ada", { name: "Ada Park" }],
]);

const status = (
    state: HappyAgentAutomatonStatus["state"],
    rest: Partial<HappyAgentAutomatonStatus> = {},
): HappyAgentAutomatonStatus => ({
    state,
    outcome: null,
    title: "Watching the desktop preview",
    summary: "Build 2026.12.4-preview.2 is notarizing; I'll post when it reaches the update feed.",
    status: null,
    updatedAt: NOW - 2 * MINUTE,
    agentId: "a1rootagent0000000000001",
    ...rest,
});

const STATUSES: readonly { readonly label: string; readonly status: HappyAgentAutomatonStatus }[] =
    [
        {
            label: "Paused · as created",
            status: status("paused", {
                title: "Starting",
                summary: "Waiting for its first goal.",
                agentId: null,
                updatedAt: NOW - 20_000,
            }),
        },
        { label: "Ongoing", status: status("ongoing") },
        {
            label: "Ongoing · agent's label and icon",
            status: status("ongoing", { status: { label: "Notarizing", icon: "bolt" } }),
        },
        {
            label: "Blocked · agent's label",
            status: status("blocked", {
                title: "Waiting for release approval",
                summary: "The preview is built and signed. It needs Steve to approve publishing.",
                status: { label: "Needs Steve" },
                updatedAt: NOW - 14 * MINUTE,
            }),
        },
        {
            label: "Paused",
            status: status("paused", {
                title: "Waiting for the nightly build",
                summary: "Nothing to do until tonight's build lands around 02:00.",
                updatedAt: NOW - 3 * 60 * MINUTE,
            }),
        },
        {
            label: "Completed · success",
            status: status("completed", {
                outcome: "success",
                title: "Preview published",
                summary: "2026.12.4-preview.2 is live on the update feed and verified on macOS.",
                updatedAt: NOW - 26 * 60 * MINUTE,
            }),
        },
        {
            label: "Completed · failure",
            status: status("completed", {
                outcome: "failure",
                title: "Notarization failed",
                summary:
                    "Apple rejected the bundle: the helper is not signed with the hardened runtime.",
            }),
        },
        {
            label: "Completed · canceled",
            status: status("completed", {
                outcome: "canceled",
                title: "Release called off",
                summary: "Steve asked to skip this preview.",
            }),
        },
    ];

const automaton = (
    state: HappyAgentAutomatonStatus,
    rest: Partial<HappyAgentAutomatonView> = {},
): HappyAgentAutomatonView => ({
    name: "Release watcher",
    face: { placeholderSeed: AUTOMATON_ID },
    status: state,
    subtasks: 2,
    archived: false,
    ...rest,
});

const message = (
    id: string,
    author: HappyAgentAutomatonMessage["author"],
    text: string,
    minutesAgo: number,
): HappyAgentAutomatonMessage => ({
    id: id as HappyAgentAutomatonMessageId,
    automatonId: AUTOMATON_ID,
    author,
    text,
    createdAt: NOW - minutesAgo * MINUTE,
});

const MESSAGES: readonly HappyAgentAutomatonMessage[] = [
    message(
        "m1",
        { kind: "person", userId: VIEWER },
        "Watch the desktop preview release and tell me when it's live.",
        42,
    ),
    message(
        "m2",
        { kind: "automaton", agentId: "a1rootagent0000000000001" },
        "On it. The build started a few minutes ago; I'll follow it through notarization and the update feed.",
        41,
    ),
    message(
        "m3",
        { kind: "person", userId: "u2ada" },
        "Can you also check the Windows installer?",
        20,
    ),
    message(
        "m4",
        { kind: "automaton", agentId: "a1rootagent0000000000001" },
        "Yes. Windows is built and signed; macOS is **notarizing** now.",
        19,
    ),
];

const chat = (
    rest: Partial<HappyAgentAutomatonChatSnapshot> = {},
): HappyAgentAutomatonChatSnapshot => ({
    automatonId: AUTOMATON_ID,
    messages: MESSAGES,
    sending: [],
    older: "none",
    loading: false,
    draft: "",
    panelOpen: true,
    failure: null,
    ...rest,
});

const FACE = { id: AUTOMATON_ID, name: "Release watcher" };

function chatPanel(snapshot: HappyAgentAutomatonChatSnapshot): ReactNode {
    return (
        <HappyAgentAutomatonChatPanel
            automaton={FACE}
            chat={snapshot}
            onDraftChange={noop}
            onDraftSubmit={noop}
            onFailureDismiss={noop}
            onMessageRetry={noop}
            onOlderLoad={noop}
            people={people}
            viewerId={VIEWER}
        />
    );
}

function page(
    view: HappyAgentAutomatonView,
    snapshot: HappyAgentAutomatonChatSnapshot,
    open: boolean,
): ReactNode {
    return (
        <HappyAgentAutomatonPage
            automaton={view}
            chat={chatPanel(snapshot)}
            chatOpen={open}
            now={NOW}
            onChatOpenChange={noop}
        />
    );
}

/**
 * The sidebar as the app lists a Cloud server's automata: their own heading
 * under the bots, with its + always showing, each row wearing its face and,
 * in its activity lane, a spinner while ongoing and the question mark while
 * blocked on a person.
 */
const SIDEBAR: readonly SidebarSection[] = [
    {
        id: "bots",
        label: "Bots",
        items: [
            { id: "chief", kind: "project", label: "Chief of Staff", placeholderSeed: "chief" },
            { id: "notes", kind: "project", label: "Release notes", placeholderSeed: "notes" },
        ],
    },
    {
        id: "automata",
        label: "Automata",
        acceptsDrops: false,
        action: { icon: "plus", label: "New automaton", reveal: "always" },
        items: [
            {
                id: "automaton:watch",
                kind: "project",
                label: "Release watcher",
                placeholderSeed: AUTOMATON_ID,
                reorderable: false,
                status: "working",
            },
            {
                id: "automaton:triage",
                kind: "project",
                label: "Inbox triage",
                placeholderSeed: "a1automatoninboxtriage01",
                reorderable: false,
                status: "awaitingInput",
            },
            {
                id: "automaton:digest",
                kind: "project",
                label: "Weekly digest",
                placeholderSeed: "a1automatonweeklydigest1",
                reorderable: false,
            },
        ],
    },
    {
        id: "tasks",
        label: "Recent",
        items: [
            {
                id: "task-docs",
                kind: "project",
                label: "Rewrite onboarding guide",
                placeholderSeed: "task-docs",
            },
        ],
    },
];

/** Gives a fixed overlay a desktop-sized, clipping-safe specimen window. */
function frame(children: ReactNode) {
    return (
        <div
            style={{
                background: "var(--groupped-background)",
                height: "420px",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "760px",
            }}
        >
            {children}
        </div>
    );
}

export function HappyAgentAutomataBlueprintPage() {
    const ongoing = STATUSES[1]!.status;
    const blocked = STATUSES[3]!.status;
    const created = STATUSES[0]!.status;
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One automaton: a blank canvas with its face, name, and live status, and its chat (messages and replies only) in a collapsible panel beside it."
            title="Automata"
            width={WINDOW.width + 64}
        >
            <FullScreenSpecimen
                detail="Ongoing, with the chat open: the reader's own messages on the right, a teammate's on their name, the automaton's replies on its name and face. Nothing of its transcript."
                label="Ongoing, chat open"
                number="01"
                screen="01-ongoing-chat-open-1100x720"
                window={WINDOW}
            >
                {page(automaton(ongoing), chat(), true)}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same automaton with the chat folded away: the canvas takes the whole width and the split's own control at its corner opens the chat again."
                label="Ongoing, chat collapsed"
                number="02"
                screen="02-ongoing-chat-collapsed-1100x720"
                window={WINDOW}
            >
                {page(automaton(ongoing), chat({ panelOpen: false }), false)}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Blocked on a person, in the agent's own words: the amber rim and the warning pill. A message is on its way."
                label="Blocked, sending"
                number="03"
                screen="03-blocked-sending-1100x720"
                window={WINDOW}
            >
                {page(
                    automaton(blocked),
                    chat({
                        sending: [
                            {
                                id: "m5" as HappyAgentAutomatonMessageId,
                                text: "Approved, go ahead.",
                                createdAt: NOW,
                                delivery: "sending",
                            },
                        ],
                    }),
                    true,
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Just created: paused, “Starting”, waiting for its first goal, with no subtasks and an empty chat."
                label="New, empty chat"
                number="04"
                screen="04-new-empty-chat-1100x720"
                window={WINDOW}
            >
                {page(
                    automaton(created, { subtasks: 0 }),
                    chat({ messages: [], draft: "Watch the desktop preview release" }),
                    true,
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Archived: the server refused a message, which stays marked as not sent with a retry."
                label="Archived, send refused"
                number="05"
                screen="05-archived-refused-1100x720"
                window={WINDOW}
            >
                {page(
                    automaton(STATUSES[5]!.status, { archived: true }),
                    chat({
                        sending: [
                            {
                                id: "m5" as HappyAgentAutomatonMessageId,
                                text: "One more thing: post the release notes.",
                                createdAt: NOW,
                                delivery: "failed",
                            },
                        ],
                        failure: new UserError("This automaton is archived."),
                    }),
                    true,
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The Automata heading under the bots, its + naming a new one. Ongoing spins, blocked asks for the reader, anything else rests."
                label="Sidebar"
                number="00"
                screen="00-sidebar-360x420"
                window={{ width: 360, height: 420 }}
            >
                <div
                    style={{
                        background: "var(--groupped-background)",
                        display: "flex",
                        height: "100%",
                        width: "100%",
                    }}
                >
                    <Sidebar
                        activeItemId="automaton:watch"
                        onItemSelect={noop}
                        onSectionAction={noop}
                        sections={[...SIDEBAR]}
                    />
                </div>
            </FullScreenSpecimen>
            <Specimen
                detail="Every state and outcome, as activity pills draw them: the agent's words and glyph when it set them, the default words and a dot otherwise."
                label="Status card"
                number="06"
                stage="surface"
            >
                <div
                    data-screen="06-status-states"
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                        padding: "16px",
                        width: "528px",
                    }}
                >
                    {STATUSES.map((entry) => (
                        <HappyAgentAutomatonStatusCard
                            key={entry.label}
                            now={NOW}
                            status={entry.status}
                        />
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="Small modal: a name is all it takes. Busy holds the dialog still; a refusal stays under the field."
                label="Create dialog"
                number="07"
                stage="app"
            >
                <div data-screen="07-create-dialog" style={{ display: "flex", gap: "16px" }}>
                    {frame(
                        <HappyAgentAutomatonCreateDialog
                            dialog={{
                                phase: "open",
                                name: "Release watcher",
                                busy: false,
                                error: null,
                            }}
                            onClose={noop}
                            onNameChange={noop}
                            onSubmit={noop}
                        />,
                    )}
                </div>
            </Specimen>
            <Specimen
                detail="Refused by the server."
                label="Create dialog, refused"
                number="07b"
                stage="app"
            >
                <div data-screen="07b-create-dialog-refused">
                    {frame(
                        <HappyAgentAutomatonCreateDialog
                            dialog={{
                                phase: "open",
                                name: "Release watcher",
                                busy: false,
                                error: new UserError("An automaton with this name already exists."),
                            }}
                            onClose={noop}
                            onNameChange={noop}
                            onSubmit={noop}
                        />,
                    )}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
