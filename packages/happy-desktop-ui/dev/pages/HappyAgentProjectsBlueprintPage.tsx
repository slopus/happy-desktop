import type { ConversationEntry } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Button } from "../../src/Button";
import { ComposerModelControl } from "../../src/ComposerModelControl";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { FileBrowser } from "../../src/FileBrowser";
import type { FileTreeNode } from "../../src/FileTree";
import { HappyAgentActivitySections } from "../../src/HappyAgentActivitySections";
import { HappyAgentPerpetualBar } from "../../src/HappyAgentPerpetualBar";
import { HappyAgentThreadsPanel } from "../../src/HappyAgentThreadsPanel";
import { HeaderPill } from "../../src/HeaderPill";
import { happyAgentComposerModelControlProps } from "../../src/happyAgentComposerModelControl";
import type { SidebarItem, SidebarSection } from "../../src/Sidebar";
import { HappyAgentTaskContentChatEmpty } from "../../src/pages/taskContent/HappyAgentTaskContentChatEmpty";
import { PrivateToggle } from "../../src/PrivateToggle";
import { TabbedPane } from "../../src/TabbedPane";
import { TabStripHeading } from "../../src/TabStripHeading";
import type { TabItem } from "../../src/Tabs";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { PERPETUAL_NOW, perpetualFixture, perpetualRow } from "./perpetualFixtures";
import { happyAgentMenus, message } from "./happyAgentChatFixtures";
import { newTabWithProjectScreen } from "./NewTabPickerPage";
import { TaskWindow } from "./taskWindowFixture";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-078";

const noop = () => undefined;
const WIDE = { width: 1280, height: 792 } as const;

const PEOPLE = {
    maya: { name: "Maya Okafor", initials: "MO", seed: "maya" },
    jonas: { name: "Jonas Lind", initials: "JL", seed: "jonas" },
    priya: { name: "Priya Raman", initials: "PR", seed: "priya" },
} as const;

const PROJECT_FACE = { icon: "project", tint: "indigo" } as const;

/** The project as one row: its own icon and name, and how it stands inside. */
const sidebar = (row: Partial<SidebarItem> = {}): SidebarSection[] => [
    {
        id: "top",
        items: [
            { icon: "feed", tint: "red", id: "activity", kind: "project", label: "Activity" },
            { icon: "doc", tint: "purple", id: "artifacts", kind: "project", label: "Artifacts" },
        ],
    },
    {
        id: "tasks",
        label: "Recent",
        items: [
            {
                id: "checkout",
                kind: "project",
                label: "Checkout redesign",
                initials: "",
                ...PROJECT_FACE,
                status: "working",
                ...row,
            },
            {
                id: "pricing",
                kind: "project",
                label: "Pricing research",
                initials: "",
                ...PROJECT_FACE,
                unread: true,
            },
            {
                id: "hiring",
                kind: "project",
                label: "Hiring loop",
                initials: "",
                ...PROJECT_FACE,
                mark: { icon: "lock", label: "Private", detail: words().onlyInvited },
                status: "awaitingInput",
            },
            { id: "task-docs", initials: "OG", kind: "project", label: "Rewrite onboarding" },
            { id: "task-docs-1", kind: "workspace", depth: 1, label: "Screenshots" },
            { id: "task-bug", initials: "FL", kind: "project", label: "Fix the login redirect" },
        ],
    },
];

const threads: readonly SidebarItem[] = [
    {
        id: "address",
        label: "Address form with autocomplete",
        report: {
            status: "Working",
            text: "Running the form tests",
            time: "now",
            actor: PEOPLE.maya,
        },
        status: "working" as const,
        changeStats: { added: 214, deleted: 36 },
    },
    {
        id: "wallets",
        label: "Apple Pay and Google Pay",
        report: {
            status: "Needs your answer",
            time: "4m",
            actor: PEOPLE.jonas,
        },
        status: "awaitingInput" as const,
    },
    {
        id: "funnel",
        label: "Where people drop out today",
        report: {
            status: "Idle",
            text: "38% leave at the address step",
            time: "1h",
            actor: PEOPLE.priya,
        },
    },
    {
        id: "copy",
        label: "Error messages, one tone",
        report: {
            status: "Idle",
            text: "Draft is in /context/copy",
            time: "2h",
            actor: PEOPLE.maya,
        },
    },
].map((row) => ({ kind: "workspace" as const, labelShimmer: false, depth: 0, ...row }));

const stop = (row: SidebarItem): SidebarItem =>
    row.status === undefined
        ? row
        : { ...row, action: { icon: "stop", label: words().stop({ name: row.label }) } };

const coordinatorRow = (): SidebarItem => ({
    id: "coordinator",
    kind: "workspace",
    label: words().coordinator,
    labelShimmer: false,
    report: { status: "Idle", text: "Maya and Jonas agreed on the step order", time: "20m" },
});

const words = () => t().shell.teamProject;

const tabs = (): TabItem[] => [
    {
        id: "me",
        label: words().tabYou({ name: PEOPLE.maya.name }),
        person: PEOPLE.maya,
        closable: false,
        pinned: true,
    },
    {
        id: "jonas",
        label: PEOPLE.jonas.name,
        person: PEOPLE.jonas,
        busy: true,
        closable: false,
        pinned: true,
    },
    {
        id: "priya",
        label: PEOPLE.priya.name,
        person: PEOPLE.priya,
        closable: false,
        pinned: true,
    },
];

const said = (id: string, name: string, text: string): ConversationEntry => {
    const entry = message(id, "you", text);
    return {
        ...entry,
        message: {
            ...entry.message,
            sender: { id, displayName: name, username: id, kind: "human" },
        },
    } as ConversationEntry;
};

const mine: readonly ConversationEntry[] = [
    message("m1", "you", "Which address fields does checkout ask for today?"),
    message(
        "m2",
        "agent",
        "Nine: name, company, two address lines, city, state, postal code, country and phone. Company and the second line are optional, and only 4% of orders fill them in.",
    ),
    message("m3", "you", "Let’s cut it to one search field, with the rest filled in from it."),
    message(
        "m4",
        "agent",
        "That is real work, so I started a thread for it: **Address form with autocomplete**. I told the coordinator, because Jonas is changing the payment step that follows it.",
    ),
];

const jonas: readonly ConversationEntry[] = [
    said("j1", "Jonas Lind", "Can we show Apple Pay above the card form?"),
    message(
        "j2",
        "agent",
        "Yes, where the browser supports it. I started a thread, **Apple Pay and Google Pay**. It needs to know which countries to turn on first.",
    ),
    message("j3", "you", "Keep the address step in mind: I’m replacing it this week."),
    message(
        "j4",
        "agent",
        "Noted, and I told the thread. Apple Pay returns the address itself, so it will fill in your new field.",
    ),
];

const coordinator: readonly ConversationEntry[] = [
    said("c1", "Priya Raman", "What should we look at first?"),
    message(
        "c2",
        "agent",
        "The address step: Priya’s thread found that 38% leave there. Maya’s thread is already replacing it. Jonas’s wallets would skip it altogether, so the two of you should agree on the order of the steps.",
    ),
];

const dock = (placeholder: string) => (
    <ConversationDock
        composer={{
            agentUserIds: [],
            attachments: [],
            capabilities: { commands: [], mentions: false, shellMode: false },
            focused: false,
            mentionCandidates: [],
            revision: 0,
            scopeId: placeholder,
            submission: { status: "idle" },
            text: "",
        }}
        composerControls={
            <ComposerModelControl
                {...happyAgentComposerModelControlProps(happyAgentMenus, {
                    onEffortChange: noop,
                    onModelChange: noop,
                })}
            />
        }
        composerPlaceholder={placeholder}
        onComposerAttachmentRemove={noop}
        onComposerAttachmentsSelect={noop}
        onComposerSend={noop}
        onComposerValueChange={noop}
    />
);

const file = (folder: string, name: string): FileTreeNode => ({
    id: `/context/${folder}/${name}`,
    name,
    kind: "file",
});

const folder = (name: string, files: readonly string[] = []): FileTreeNode => ({
    id: `/context/${name}`,
    name,
    kind: "directory",
    expanded: files.length > 0,
    children: files.map((entry) => file(name, entry)),
});

/** What the project's agents share, a folder for each piece of work. */
const context: FileTreeNode[] = [
    folder("address-form", ["design.md", "field-mapping.csv", "prototype.png"]),
    folder("copy", ["error-messages.md"]),
    folder("funnel", ["drop-off-by-step.csv", "findings.md"]),
    folder("wallets"),
    { id: "/context/brief.md", name: "brief.md", kind: "file" },
];

const PROJECT = "Checkout redesign";

const heading = (name = PROJECT, placeholder = false) => (
    <TabStripHeading
        face={{ initials: "", ...PROJECT_FACE }}
        name={name}
        placeholder={placeholder}
        scope={name}
    />
);

/** A project in the window: its people's tabs over main, its threads beside. */
function project(
    active: string,
    main: ReactNode,
    options: {
        readonly tabs?: TabItem[];
        readonly heading?: ReactNode;
        readonly threads?: readonly SidebarItem[];
        readonly controls?: ReactNode;
        readonly row?: Partial<SidebarItem>;
        readonly coordinator?: SidebarItem;
        /** The activity tab in front; the others stand beside it. */
        readonly section?: "threads" | "context";
        /** An agent with no computer has neither Compute nor Files. */
        readonly computer?: boolean;
        readonly openThreadId?: string;
    } = {},
) {
    return (
        <TaskWindow
            front="activity"
            main={
                <TabbedPane
                    activeId={active}
                    barFloat
                    barOverlay
                    heading={options.heading ?? heading()}
                    onSelect={noop}
                    overflowFade
                    size="medium"
                    tabSizing="content"
                    tabs={options.tabs ?? tabs()}
                    trailing={
                        <HeaderPill
                            appearance="capsule"
                            label="People and sharing"
                            motionScope="project"
                        >
                            {options.controls ?? (
                                <Button
                                    aria-label="More"
                                    icon="more"
                                    iconOnly
                                    onClick={noop}
                                    size="small"
                                    variant="ghost"
                                />
                            )}
                        </HeaderPill>
                    }
                >
                    {main}
                </TabbedPane>
            }
            mainControls={null}
            side={340}
            sidebar={{ sections: sidebar(options.row), activeId: "checkout" }}
            tabs={[{ id: "activity", label: "Activity", closable: false, pinned: true }]}
        >
            <HappyAgentActivitySections
                computeShown={options.computer === true}
                contextShown
                filesShown={options.computer === true}
                onSectionSelect={noop}
                section={options.section ?? "threads"}
            >
                {options.section === "context" ? (
                    <FileBrowser
                        count={undefined}
                        emptyLabel={t().conversation.activityPanel.contextEmpty}
                        label={t().conversation.activityPanel.context}
                        layout="tree"
                        nodes={context}
                        onDownload={noop}
                        onSelect={noop}
                        onToggle={noop}
                        scope="all"
                    />
                ) : (
                    <HappyAgentThreadsPanel
                        coordinator={options.coordinator ?? coordinatorRow()}
                        onThreadSelect={noop}
                        onThreadStop={noop}
                        {...(options.openThreadId === undefined
                            ? {}
                            : { openThreadId: options.openThreadId })}
                        threads={(options.threads ?? threads).map(stop)}
                    />
                )}
            </HappyAgentActivitySections>
        </TaskWindow>
    );
}

const person = (name: string, tab: Partial<TabItem> = {}): TabItem => ({
    id: name,
    label: name,
    labelTooltip: true,
    person: { initials: name.slice(0, 1), seed: name },
    busy: false,
    closable: false,
    pinned: true,
    ...tab,
});

/** One strip at a width of its own, its first tab in front. */
function strip(title: string, width: number, name: string, items: TabItem[]) {
    return (
        <div key={title} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ color: "var(--text-secondary)", font: "12px var(--happy-font-ui)" }}>
                {title}
            </span>
            <div style={{ display: "flex", height: 40, width }}>
                <TabbedPane
                    activeId={items[0]!.id}
                    heading={heading(name)}
                    onSelect={noop}
                    overflowFade
                    size="medium"
                    tabSizing="content"
                    tabs={items}
                >
                    {null}
                </TabbedPane>
            </div>
        </div>
    );
}

/** How a project's strip gives way: its name, then its picture alone, and only then the tabs scroll. */
function strips() {
    const own = (name: string) => words().tabYou({ name });
    const people = (width: number) =>
        strip(`Three people, ${String(width)} px`, width, "Projects Feature", [
            person(own("Steve"), { busy: true }),
            person("Priya Raman", { unread: true }),
            person("Jonas Lind", { awaitingInput: true }),
        ]);
    return (
        <div
            style={{
                background: "var(--surface)",
                display: "flex",
                flexDirection: "column",
                gap: 16,
                padding: 24,
            }}
        >
            {strip("Alone, at work", 900, "Projects Feature", [
                person(own("Steve"), { busy: true }),
            ])}
            {people(900)}
            {people(500)}
            {people(440)}
            {people(300)}
            {strip(
                "Long names",
                900,
                "Migrate every customer to the new billing system before the spring release",
                [
                    person("Maximiliana Konstantinopoulou-Featherstonehaugh"),
                    person(own("Wolfeschlegelsteinhausenbergerdorff the Younger"), { busy: true }),
                ],
            )}
            {strip("Right to left", 900, "עיצוב מחדש של תהליך התשלום באתר החדש שלנו", [
                person(own("נועה לוי"), { busy: true }),
                person("أحمد منصور بن عبد الرحمن الهاشمي القرشي"),
                person("Steve"),
            ])}
        </div>
    );
}

const releases: readonly ConversationEntry[] = [
    message(
        "r1",
        "agent",
        "**Stripe 2026-12 is out.** It retires the `source` field our saved-card flow still sends, from 15 March. The change is two calls in `checkout/payment.ts`. Nothing else in the notes touches us.",
    ),
    said("r2", "Maya Okafor", "Good catch. Watch Adyen’s changelog too."),
    message(
        "r3",
        "agent",
        "Added. I read both changelogs each round and write only when something touches checkout.",
    ),
];

/** The threads of a project with perpetual ones among them, each standing differently. */
const perpetualThreads = (): readonly SidebarItem[] => [
    threads[0]!,
    perpetualRow("releases", "Payment provider changelogs", "asleep", PEOPLE.maya),
    perpetualRow("prices", "Competitor shipping prices", "working", PEOPLE.jonas),
    perpetualRow("reviews", "App store reviews about checkout", "awaitingInput", PEOPLE.priya),
    perpetualRow("errors", "Checkout errors in production", "retrying", PEOPLE.maya),
    perpetualRow("carts", "Abandoned carts, every morning", "paused", PEOPLE.jonas),
    perpetualRow("status", "Status pages of our providers", "gaveUp", PEOPLE.priya),
    threads[2]!,
];

/** A New Tab in the window, on Project. */
function newTab(main: ReactNode) {
    return (
        <TaskWindow
            front="activity"
            main={main}
            side={300}
            sidebar={{ sections: sidebar({ status: "ready" }), activeId: "" }}
            tabs={[{ id: "activity", label: "Activity", closable: false, pinned: true }]}
        >
            {null}
        </TaskWindow>
    );
}

export function HappyAgentProjectsBlueprintPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A project: made blank with one press on a New Tab, one tab over the chat for each member's agent that has something in it, every thread beside them with whom it acts for and the coordinator after them, and one row in the sidebar."
            title="Projects"
            width={1380}
        >
            <FullScreenSpecimen
                detail="Project is the second card. Pressing it makes a blank one and opens it."
                label="New Tab"
                number="01"
                screen="01-new-tab"
                window={WIDE}
            >
                {newTab(newTabWithProjectScreen())}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Just opened: a draft, unnamed, on the reader's own agent. Until the first message a lock makes it private."
                label="Blank project"
                number="02"
                screen="02-blank-project"
                window={WIDE}
            >
                {project(
                    "me",
                    <ConversationView
                        dock={dock(words().messageOwn)}
                        emptyContent={
                            <HappyAgentTaskContentChatEmpty
                                onSuggestionChoose={noop}
                                suggestions={[]}
                                suggestionsLabel=""
                                text={words().ownEmpty}
                            />
                        }
                        entries={[]}
                    />,
                    {
                        tabs: tabs().slice(0, 1),
                        heading: heading(words().untitled, true),
                        threads: [],
                        controls: <PrivateToggle onChange={noop} value={false} />,
                        row: { label: words().untitled, labelPlaceholder: true, status: "ready" },
                        coordinator: {
                            ...coordinatorRow(),
                            report: { status: "Idle", time: "now" },
                        },
                    },
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The reader's own agent, first in the strip, and every thread of the project beside it."
                label="Your agent"
                number="03"
                screen="03-your-agent"
                window={WIDE}
            >
                {project(
                    "me",
                    <ConversationView
                        dock={dock(words().messageOwn)}
                        entries={mine}
                        viewerId="happy-agent:owner"
                    />,
                    { computer: true },
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Opened from the threads, as any thread is. Everyone writes to it."
                label="Coordinator"
                number="04"
                screen="04-coordinator"
                window={WIDE}
            >
                {project(
                    "coordinator",
                    <ConversationView
                        dock={dock(words().messageCoordinator)}
                        entries={coordinator}
                        viewerId="happy-agent:owner"
                    />,
                    { openThreadId: "coordinator" },
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Another member's agent: everyone writes to it, in the ordinary composer."
                label="Another person's agent"
                number="05"
                screen="05-another-persons-agent"
                window={WIDE}
            >
                {project(
                    "jonas",
                    <ConversationView
                        dock={dock(words().messageOther({ name: PEOPLE.jonas.name }))}
                        entries={jonas}
                        viewerId="happy-agent:owner"
                    />,
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The folder every agent of the project shares, the same whichever of them is open."
                label="Context"
                number="06"
                screen="06-context"
                window={WIDE}
            >
                {project(
                    "me",
                    <ConversationView
                        dock={dock(words().messageOwn)}
                        entries={mine}
                        viewerId="happy-agent:owner"
                    />,
                    { section: "context", computer: true },
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Nine people in the smallest window: the strip scrolls, the reader's own tab first."
                label="Many people, narrow"
                number="07"
                screen="07-many-narrow"
                window={{ width: 1100, height: 640 }}
            >
                {project(
                    "me",
                    <ConversationView
                        dock={dock(words().messageOwn)}
                        entries={mine}
                        viewerId="happy-agent:owner"
                    />,
                    {
                        tabs: [
                            ...tabs(),
                            ...[
                                "Sam Ortiz",
                                "Lena Fischer",
                                "Tomas Novak",
                                "Aiko Mori",
                                "Noor Aziz",
                                "Eli Brandt",
                            ].map((name) => ({
                                id: name,
                                label: name,
                                person: { name, initials: name.slice(0, 1), seed: name },
                                closable: false,
                                pinned: true,
                            })),
                        ],
                    },
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The project's name gives way first, then only its picture stays, and then the tabs scroll."
                label="How the strip gives way"
                number="08"
                screen="08-strips"
                window={{ width: 948, height: 620 }}
            >
                {strips()}
            </FullScreenSpecimen>
            {(
                [
                    ["asleep", "releases", "Asleep: a moon, and when it goes on. Nothing moves."],
                    ["working", "prices", "On a round, as any thread at work, with which one."],
                    ["awaitingInput", "reviews", "A round that asks waits, and no other comes."],
                    ["paused", "carts", "Paused by a person, until it is resumed."],
                    ["gaveUp", "status", "Paused by itself, after eight failed rounds in a row."],
                ] as const
            ).map(([state, openThreadId, detail], at) => (
                <FullScreenSpecimen
                    detail={detail}
                    key={state}
                    label={`Perpetual thread, ${state}`}
                    number={String(at + 9).padStart(2, "0")}
                    screen={`${String(at + 9).padStart(2, "0")}-perpetual-${state}`}
                    window={WIDE}
                >
                    {project(
                        openThreadId,
                        <ConversationView
                            dock={dock("Message Happy")}
                            entries={releases}
                            viewerId="happy-agent:owner"
                        />,
                        {
                            threads: perpetualThreads(),
                            openThreadId,
                            controls: (
                                <>
                                    <HappyAgentPerpetualBar
                                        {...perpetualFixture(state)}
                                        now={PERPETUAL_NOW}
                                        onChange={() => Promise.resolve(undefined)}
                                    />
                                    <Button
                                        aria-label="More"
                                        icon="more"
                                        iconOnly
                                        onClick={noop}
                                        size="small"
                                        variant="ghost"
                                    />
                                </>
                            ),
                        },
                    )}
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
