import { HappyAgentActivityGroups } from "../../src/HappyAgentActivityGroups";
import { HappyAgentThreadsPanel } from "../../src/HappyAgentThreadsPanel";
import type { SidebarItem } from "../../src/Sidebar";
import { releaseDocument } from "../activityFixtures";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-429";

/** Every time is told against this moment, so each capture is the same. */
const NOW = 1_760_100_000_000;

const photo = (name: string) => new URL(`../assets/repo-photo-${name}.webp`, import.meta.url).href;

/** A task's tree without the task: two in a repository, and two free to work in any. */
export const threadRows: readonly SidebarItem[] = [
    {
        id: "server",
        kind: "workspace",
        label: "Server: stream activity sections",
        labelShimmer: false,
        depth: 0,
        status: "working",
        repositories: [{ id: "happy-cluster", name: "happy-cluster", imageUrl: photo("rocket") }],
        changeStats: { added: 57, deleted: 7 },
    },
    {
        id: "migration",
        kind: "project",
        label: "Write the migration",
        labelShimmer: false,
        depth: 1,
        status: "waiting",
        placeholderSeed: "migration",
    },
    {
        id: "desktop",
        kind: "workspace",
        label: "Desktop: second level of tabs",
        labelShimmer: false,
        depth: 0,
        status: "awaitingInput",
        repositories: [{ id: "happy-desktop", name: "happy-desktop", imageUrl: photo("sprout") }],
    },
    {
        id: "review",
        kind: "project",
        label: "Review",
        labelShimmer: false,
        depth: 0,
        placeholderSeed: "review",
    },
];

const activity = (
    <HappyAgentActivityGroups
        headingsHidden
        history={[]}
        own={[
            {
                id: "release",
                title: "Desktop 2026.12.3 preview",
                agent: { face: { initials: "R", type: "agent" }, name: "Releases", place: "Task" },
                author: "hidden",
                now: NOW,
                outcome: null,
                render: releaseDocument,
                state: "ongoing",
                status: { label: "Signing", icon: "lock" },
                still: true,
                updatedAt: NOW - 40_000,
            },
        ]}
        subagents={[]}
    />
);

export function HappyAgentThreadsPanelPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Activity's Threads section for a task: its own live activity when it has one, then its task tree without the task itself, in the sidebar's own rows and under no headings."
            title="HappyAgentThreadsPanel"
        >
            <Specimen detail="380 px pane" label="Threads" number="00" stage="surface">
                <div style={{ display: "flex", height: 240, width: 380 }}>
                    <HappyAgentThreadsPanel onThreadSelect={() => undefined} threads={threadRows} />
                </div>
            </Specimen>
            <Specimen
                detail="the task's own open activity stands above its threads"
                label="With an activity"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", height: 560, width: 380 }}>
                    <HappyAgentThreadsPanel
                        activity={activity}
                        onThreadSelect={() => undefined}
                        threads={threadRows}
                    />
                </div>
            </Specimen>
            <Specimen detail="250 px pane" label="Narrow" number="02" stage="surface">
                <div style={{ display: "flex", height: 240, width: 250 }}>
                    <HappyAgentThreadsPanel onThreadSelect={() => undefined} threads={threadRows} />
                </div>
            </Specimen>
            <Specimen detail="no subtask and no activity" label="Empty" number="03" stage="surface">
                <div style={{ display: "flex", height: 120, width: 380 }}>
                    <HappyAgentThreadsPanel onThreadSelect={() => undefined} threads={[]} />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
