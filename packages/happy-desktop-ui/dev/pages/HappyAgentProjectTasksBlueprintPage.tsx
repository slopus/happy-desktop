import type {
    HappyAgentProjectTask,
    HappyAgentProjectTasksSnapshot,
    HappyAgentProjectTasksStore,
} from "happy-desktop-state";
import type { ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import { Button } from "../../src/Button";
import { HappyAgentActivitySections } from "../../src/HappyAgentActivitySections";
import { HappyAgentThreadsPanel } from "../../src/HappyAgentThreadsPanel";
import { HeaderPill } from "../../src/HeaderPill";
import { HappyAgentProjectTasksPage } from "../../src/pages/projectTasks/HappyAgentProjectTasksPage";
import type { ProjectTaskHost } from "../../src/pages/projectTasks/projectTaskPresentation";
import { TabbedPane } from "../../src/TabbedPane";
import type { TabItem } from "../../src/Tabs";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { TaskWindow } from "./taskWindowFixture";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-079";

const noop = () => undefined;
const WIDE = { width: 1280, height: 860 } as const;
const NARROW = { width: 1100, height: 720 } as const;
const AT = Date.UTC(2026, 11, 28, 17);

const PEOPLE = [
    { userId: "maya", name: "Maya Okafor", initials: "MO", seed: "maya" },
    { userId: "jonas", name: "Jonas Lind", initials: "JL", seed: "jonas" },
    { userId: "priya", name: "Priya Raman", initials: "PR", seed: "priya" },
] as const;

const THREADS = [
    { agentId: "address", title: "Address form with autocomplete", running: true },
    { agentId: "wallets", title: "Apple Pay and Google Pay", running: true },
    { agentId: "funnel", title: "Where people drop out today", running: false },
    { agentId: "copy", title: "Error messages, one tone", running: false },
] as const;

const host: ProjectTaskHost = {
    viewerId: "maya",
    members: PEOPLE,
    person: (userId) => PEOPLE.find((person) => person.userId === userId),
    threads: THREADS,
    onThreadOpen: noop,
};

const actions: HappyAgentProjectTasksStore = {
    get: () => EMPTY,
    subscribe: () => noop,
    draftUpdate: noop,
    draftSubmit: noop,
    taskOpen: noop,
    taskClose: noop,
    statusUpdate: noop,
    priorityUpdate: noop,
    autonomyUpdate: noop,
    forUserUpdate: noop,
    threadUpdate: noop,
    waitingOnUpdate: noop,
    waitingForUpdate: noop,
    titleUpdate: noop,
    detailsUpdate: noop,
    textCommit: noop,
    conflictMineKeep: noop,
    conflictTheirsTake: noop,
    taskMove: noop,
    taskMoveEnd: noop,
    deletionOpen: noop,
    deletionCancel: noop,
    deletionConfirm: noop,
    doneShownUpdate: noop,
    doneMoreRead: noop,
    failureDismiss: noop,
};

const EMPTY: HappyAgentProjectTasksSnapshot = {
    status: "ready",
    inProgress: [],
    waiting: [],
    todo: [],
    done: [],
    doneShown: false,
    doneMore: false,
    doneReading: false,
    draft: "",
};

const task = (
    id: string,
    title: string,
    more: Partial<HappyAgentProjectTask> = {},
): HappyAgentProjectTask => ({
    id,
    projectId: "checkout",
    title,
    details: "",
    status: "todo",
    waitingOnUserId: null,
    waitingFor: null,
    priority: "medium",
    autonomy: "review",
    forUserId: "maya",
    threadAgentId: null,
    orderKey: id,
    createdAt: AT,
    createdBy: { userId: "maya", agentId: null },
    updatedAt: AT,
    updatedBy: { userId: "maya", agentId: null },
    doneAt: null,
    version: 1,
    ...more,
});

const ADDRESS = task("a", "Replace the address form with one search field", {
    status: "in_progress",
    priority: "urgent",
    threadAgentId: "address",
    details:
        "38% of people leave checkout at the address step.\n\n- One search field, the rest filled in from it\n- Company and the second line behind “Add more”\n- Keep typing it by hand possible\n\nDone when the drop-off at this step is measured again after a week.",
});
const WALLETS = task("b", "Show Apple Pay and Google Pay above the card form", {
    status: "waiting",
    priority: "high",
    forUserId: "jonas",
    threadAgentId: "wallets",
    waitingOnUserId: "maya",
    waitingFor: "Which countries to turn on first",
    createdBy: { userId: "jonas", agentId: "jonas-main" },
});

const LIST: HappyAgentProjectTasksSnapshot = {
    ...EMPTY,
    inProgress: [
        ADDRESS,
        task("c", "Write every error message in one tone", {
            status: "in_progress",
            autonomy: "full",
            threadAgentId: "copy",
        }),
        task("c2", "Talk to five people who left at the last step", {
            status: "in_progress",
            autonomy: "ask_first",
            forUserId: "priya",
        }),
    ],
    waiting: [
        WALLETS,
        task("d", "Move tax calculation to the new provider", {
            status: "waiting",
            autonomy: "ask_first",
            forUserId: "jonas",
            waitingOnUserId: "priya",
            waitingFor: "The signed contract",
        }),
        task("e", "Turn on address search in Japan", {
            status: "waiting",
            priority: "low",
            forUserId: "priya",
            waitingFor: "The postal data, expected on Thursday",
        }),
    ],
    todo: [
        task("f", "Let people pay without an account", {
            priority: "high",
            autonomy: "ask_first",
        }),
        task("g", "Keep the cart when someone signs in halfway", { forUserId: "jonas" }),
        task("h", "Measure each step’s drop-off every day", {
            autonomy: "full",
            forUserId: "priya",
        }),
        task("i", "Remove the old one-page checkout", {
            priority: "low",
            autonomy: "ask_first",
            forUserId: null,
        }),
        task("j", "Show delivery dates before the payment step", { forUserId: "jonas" }),
    ],
    done: [
        task("k", "Find where people drop out today", { status: "done", doneAt: AT }),
        task("l", "List what checkout asks for", { status: "done", doneAt: AT - 1 }),
    ],
};

/** The project in its window, the reader's own agent first, then its tasks, then the others. */
function project(list: HappyAgentProjectTasksSnapshot, readOnly = false): ReactNode {
    const person = (index: number, label: string): TabItem => ({
        id: PEOPLE[index]!.userId,
        label,
        person: PEOPLE[index]!,
        closable: false,
        pinned: true,
    });
    return (
        // A dialog is fixed to the window it opens in, which here is the specimen.
        <div style={{ display: "flex", width: "100%", height: "100%", contain: "paint" }}>
            <TaskWindow
                front="activity"
                main={
                    <TabbedPane
                        activeId="tasks"
                        barHeld
                        barOverlay
                        onSelect={noop}
                        overflowFade
                        size="medium"
                        tabSizing="content"
                        tabs={[
                            {
                                id: "tasks",
                                label: t().projectTasks.tab,
                                icon: "tasks",
                                closable: false,
                                pinned: true,
                            },
                            person(0, t().shell.teamProject.tabYou({ name: PEOPLE[0].name })),
                            person(1, PEOPLE[1].name),
                            person(2, PEOPLE[2].name),
                        ]}
                        trailing={
                            <HeaderPill
                                appearance="capsule"
                                label="People and sharing"
                                motionScope="project"
                            >
                                <Button
                                    aria-label="More"
                                    icon="more"
                                    iconOnly
                                    onClick={noop}
                                    size="small"
                                    variant="ghost"
                                />
                            </HeaderPill>
                        }
                    >
                        <HappyAgentProjectTasksPage
                            actions={actions}
                            host={host}
                            list={list}
                            readOnly={readOnly}
                        />
                    </TabbedPane>
                }
                mainControls={null}
                side={320}
                sidebar={{
                    sections: [
                        {
                            id: "tasks",
                            label: "Recent",
                            items: [
                                {
                                    id: "checkout",
                                    kind: "project",
                                    label: "Checkout redesign",
                                    initials: "",
                                    icon: "project",
                                    tint: "indigo",
                                    status: "working",
                                },
                                {
                                    id: "hiring",
                                    kind: "project",
                                    label: "Hiring loop",
                                    initials: "",
                                    icon: "project",
                                    tint: "indigo",
                                },
                            ],
                        },
                    ],
                    activeId: "checkout",
                }}
                tabs={[{ id: "activity", label: "Activity", closable: false, pinned: true }]}
            >
                <HappyAgentActivitySections
                    computeShown={false}
                    contextShown
                    filesShown={false}
                    onSectionSelect={noop}
                    section="threads"
                >
                    <HappyAgentThreadsPanel
                        onThreadSelect={noop}
                        onThreadStop={noop}
                        threads={THREADS.map((thread) => ({
                            id: thread.agentId,
                            kind: "workspace",
                            depth: 0,
                            label: thread.title,
                            labelShimmer: false,
                            report: { status: thread.running ? "Working" : "Idle", time: "4m" },
                        }))}
                    />
                </HappyAgentActivitySections>
            </TaskWindow>
        </div>
    );
}

const opened = (
    held: HappyAgentProjectTask,
    more: Partial<NonNullable<HappyAgentProjectTasksSnapshot["opened"]>> = {},
): HappyAgentProjectTasksSnapshot => ({
    ...LIST,
    opened: {
        task: held,
        title: held.title,
        details: held.details,
        waitingFor: held.waitingFor ?? "",
        waitingUnsaid: false,
        ...more,
    },
});

export function HappyAgentProjectTasksBlueprintPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The task list everyone in a project shares, people and agents alike: what is being worked on, what waits and on whom, what is to build and what is done, each with its priority, how far agents go without a person, and whom it is for."
            title="Project tasks"
        >
            <FullScreenSpecimen
                detail="Tasks is everyone's, so it stands before the reader's own agent. What waits for the reader stands out."
                label="The list"
                number="01"
                screen="01-list"
                window={WIDE}
            >
                {project(LIST)}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="One task being worked on, over the list."
                label="One task"
                number="02"
                screen="02-task"
                window={WIDE}
            >
                {project(opened(ADDRESS))}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="On whom it waits, and for what."
                label="A waiting task"
                number="03"
                screen="03-waiting"
                window={WIDE}
            >
                {project(opened(WALLETS))}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Nothing on it yet."
                label="Empty"
                number="04"
                screen="04-empty"
                window={WIDE}
            >
                {project(EMPTY)}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Somebody else wrote the same title first. Neither text is lost."
                label="Two writers"
                number="05"
                screen="05-conflict"
                window={WIDE}
            >
                {project(
                    opened(ADDRESS, {
                        title: "Replace the address form with a search",
                        conflict: { field: "title", theirs: ADDRESS.title, byUserId: "jonas" },
                    }),
                )}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="In a narrow window the marks keep their shape and give up their words. The done ones are open."
                label="Narrow"
                number="06"
                screen="06-narrow"
                window={NARROW}
            >
                {project({ ...LIST, doneShown: true, todo: LIST.todo.slice(0, 2) })}
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Someone who may only read the project, and a change that was refused."
                label="Read only"
                number="07"
                screen="07-read-only"
                window={WIDE}
            >
                {project(LIST, true)}
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
