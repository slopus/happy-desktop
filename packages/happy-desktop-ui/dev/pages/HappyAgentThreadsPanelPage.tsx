import { useState, type ReactNode } from "react";
import { HappyAgentActivityGroups } from "../../src/HappyAgentActivityGroups";
import { HappyAgentThreadsPanel } from "../../src/HappyAgentThreadsPanel";
import type { SidebarItem, SidebarReorder } from "../../src/Sidebar";
import { releaseDocument } from "../activityFixtures";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-429";

/** Every time is told against this moment, so each capture is the same. */
const NOW = 1_760_100_000_000;

/** A task's tree without the task: its own subtasks, one with a subtask of its own. */
export const threadRows: readonly SidebarItem[] = [
    {
        id: "server",
        kind: "workspace",
        label: "Server: stream activity sections",
        labelShimmer: false,
        report: {
            status: "Working",
            text: "Streaming sections; the last two tests are running",
            time: "now",
        },
        depth: 0,
        status: "working",
        changeStats: { added: 57, deleted: 7 },
    },
    {
        id: "migration",
        kind: "workspace",
        label: "Write the migration",
        labelShimmer: false,
        report: {
            status: "Waiting",
            text: "Waiting for the staging backup to finish",
            time: "12m",
        },
        depth: 1,
        status: "waiting",
    },
    {
        id: "desktop",
        kind: "workspace",
        label: "Desktop: second level of tabs",
        labelShimmer: false,
        report: { status: "Needs your answer", time: "3h" },
        depth: 0,
        status: "awaitingInput",
    },
    {
        id: "review",
        kind: "workspace",
        label: "Review",
        labelShimmer: false,
        report: { status: "Idle", time: "Thu" },
        depth: 0,
    },
];

/** Puts one thread, with what is under it, after a sibling or first among them. */
function threadMove(rows: readonly SidebarItem[], move: SidebarReorder): readonly SidebarItem[] {
    const endOf = (index: number) => {
        let end = index + 1;
        while (end < rows.length && (rows[end]!.depth ?? 0) > (rows[index]!.depth ?? 0)) end += 1;
        return end;
    };
    const from = rows.findIndex((row) => row.id === move.id);
    const moved = rows.slice(from, endOf(from));
    const at =
        move.afterId === null
            ? rows.findIndex((row) => row.id === move.parentId) + 1
            : endOf(rows.findIndex((row) => row.id === move.afterId));
    const kept = (part: readonly SidebarItem[]) => part.filter((row) => !moved.includes(row));
    return [...kept(rows.slice(0, at)), ...moved, ...kept(rows.slice(at))];
}

/** The threads with their order held, so a drop stays where it is let go. */
export function ThreadsFixture(props: { activity?: ReactNode }) {
    const [rows, setRows] = useState(threadRows);
    return (
        <HappyAgentThreadsPanel
            {...(props.activity ? { activity: props.activity } : {})}
            onThreadReorder={(move) => setRows((current) => threadMove(current, move))}
            onThreadSelect={() => undefined}
            threads={rows}
        />
    );
}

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
            summary="Activity's Threads section for a task: its own live activity when it has one, then its task tree without the task itself, in the sidebar's own rows: each led by its status, over the line its agent last wrote about it, and dragged into order as they are there."
            title="HappyAgentThreadsPanel"
        >
            <Specimen detail="380 px pane" label="Threads" number="00" stage="surface">
                <div style={{ display: "flex", height: 260, width: 380 }}>
                    <ThreadsFixture />
                </div>
            </Specimen>
            <Specimen
                detail="the task's own open activity stands above its threads"
                label="With an activity"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", height: 560, width: 380 }}>
                    <ThreadsFixture activity={activity} />
                </div>
            </Specimen>
            <Specimen detail="250 px pane" label="Narrow" number="02" stage="surface">
                <div style={{ display: "flex", height: 260, width: 250 }}>
                    <ThreadsFixture />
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
