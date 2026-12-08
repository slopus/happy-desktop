import { useState } from "react";
import type {
    HappyAgentBackgroundProcess,
    HappyAgentGoal,
    SubagentSummary,
    HappyAgentTodo,
} from "happy-desktop-state";
import { Button } from "../../src/Button";
import { BrowserStart } from "../../src/BrowserPanel";
import {
    HappyAgentActivityPanel,
    type HappyAgentActivityCompute,
    type HappyAgentActivityRepository,
} from "../../src/HappyAgentActivityPanel";
import { TabbedPane } from "../../src/TabbedPane";
import { WorkFloaty } from "../../src/WorkFloaty";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-157";

// Fixed "now" keeps subagent elapsed timing deterministic for screenshots.
const NOW = Date.UTC(2026, 6, 25, 17, 0, 0);

const repositories: readonly HappyAgentActivityRepository[] = [
    {
        id: "happy-cluster",
        name: "happy-cluster",
        branch: "happy/ymwlmtmr",
        checkout: "ready",
        changes: { files: 4, added: 128, deleted: 37 },
    },
    {
        id: "design-system",
        name: "design-system",
        branch: "main",
        checkout: "ready",
        readOnly: true,
    },
    { id: "happy", name: "happy", branch: "happy/ymwlmtmr", checkout: "pending" },
];

const computes: readonly { label: string; compute: HappyAgentActivityCompute }[] = [
    { label: "no computer yet", compute: { kind: "none" } },
    { label: "online", compute: { kind: "computer", label: "build-01", online: true } },
    { label: "offline", compute: { kind: "computer", label: "a100-box", online: false } },
    {
        label: "a long name, status not yet known",
        compute: { kind: "computer", label: "steve-macbook-pro-with-the-ios-simulators" },
    },
];

const goal: HappyAgentGoal = {
    objective:
        "Build a fully featured Happy Agent client UI that matches the TUI feature-for-feature.",
    status: "active",
    createdAt: NOW - 3_600_000,
    updatedAt: NOW - 60_000,
};

const tasks: readonly HappyAgentTodo[] = [
    {
        id: "t1",
        subject: "Design the usage API",
        description: "",
        status: "completed",
        blockedBy: [],
        blocks: [],
    },
    {
        id: "t2",
        subject: "Wire the activity panel",
        description: "",
        status: "in_progress",
        activeForm: "Wiring the activity panel through the store",
        blockedBy: [],
        blocks: [],
    },
    {
        id: "t3",
        subject: "Cross-browser tests",
        description: "",
        status: "pending",
        blockedBy: ["t2"],
        blocks: [],
    },
];

const subagents: readonly SubagentSummary[] = [
    {
        id: "sub-1" as SubagentSummary["id"],
        parentSessionId: "s1" as SubagentSummary["parentSessionId"],
        description: "Research the protocol surface",
        taskName: "protocol-research",
        modelId: "gpt-5.6-sol",
        status: "running",
        depth: 1,
        createdAt: NOW - 120_000,
        updatedAt: NOW - 5_000,
        activeSince: NOW - 90_000,
        totalTokens: 12_500,
        latestText: "Reading the transport module to map the usage endpoint.",
    },
    {
        id: "sub-2" as SubagentSummary["id"],
        parentSessionId: "s1" as SubagentSummary["parentSessionId"],
        description: "Draft the migration",
        modelId: "sonnet-5",
        status: "completed",
        depth: 1,
        createdAt: NOW - 300_000,
        updatedAt: NOW - 200_000,
        elapsedMs: 95_000,
        totalTokens: 48_200,
    },
];

const backgroundProcesses: readonly HappyAgentBackgroundProcess[] = [
    {
        id: 1,
        command: "pnpm --dir packages/happy-desktop-electron dev",
        cwd: "/repo",
        status: "running",
    },
    { id: 2, command: "vite --host", cwd: "/repo", status: "running" },
];

const exitedProcesses: readonly HappyAgentBackgroundProcess[] = [
    {
        id: 3,
        command: "pnpm typecheck",
        cwd: "/repo",
        status: "exited",
        exitCode: 0,
        startedAt: NOW - 240_000,
        endedAt: NOW - 180_000,
    },
    {
        id: 4,
        command: "pnpm --filter happy-desktop-ui test",
        cwd: "/repo",
        status: "exited",
        exitCode: 1,
        startedAt: NOW - 200_000,
        endedAt: NOW - 60_000,
    },
    {
        id: 5,
        command: "tail -f server.log",
        cwd: "/repo",
        status: "exited",
        startedAt: NOW - 400_000,
        endedAt: NOW - 300_000,
    },
];

/** What the chat changed and published, as the side panel's Activity tab leads with it. */
const workList = (
    <WorkFloaty
        agents={[]}
        artifacts={[
            {
                id: "artifact:usage",
                label: "Usage API sketch",
                mark: { type: "icon", icon: "package" },
            },
        ]}
        changes={[
            {
                id: "folder",
                label: "happy-desktop",
                mark: { type: "folder" },
                trailing: { type: "changes", added: 128, deleted: 41 },
            },
        ]}
        history={[
            {
                id: "artifact:migration",
                label: "Migration notes",
                mark: { type: "icon", icon: "package" },
            },
        ]}
        onRowOpen={() => undefined}
        placement="panel"
    />
);

function DynamicActivityPanelFixture() {
    const [completed, setCompleted] = useState(false);
    const currentSubagents: readonly SubagentSummary[] = subagents.map((subagent, index) =>
        index !== 0
            ? subagent
            : {
                  ...subagent,
                  status: completed ? "completed" : "running",
                  ...(completed ? { elapsedMs: 90_000 } : {}),
              },
    );
    return (
        <div
            style={{
                alignItems: "flex-start",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                width: "560px",
            }}
        >
            <Button
                onClick={() => setCompleted((value) => !value)}
                size="small"
                variant="secondary"
            >
                {completed ? "Resume active subagent" : "Complete active subagent"}
            </Button>
            <HappyAgentActivityPanel
                backgroundProcesses={backgroundProcesses}
                onBackgroundProcessStop={() => undefined}
                goal={goal}
                now={NOW}
                onSubagentSelect={() => undefined}
                subagents={currentSubagents}
                tasks={tasks}
            />
        </div>
    );
}

export function HappyAgentActivityPanelPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Happy Agent session activity monitor (`/goal`, `/tasks`, `/agents`, `/ps`): a cloud chat's computer and checkouts head it, live agents and terminals lead, settled agents stay in a collapsed disclosure, and agent rows can open their session. SSE-reactive."
            title="HappyAgentActivityPanel"
        >
            <Specimen
                detail="320 px pane · the same creation choices with or without real tabs"
                label="Cloud pane home"
                number="00"
                stage="surface"
            >
                <div style={{ display: "flex", width: 320, height: 420 }}>
                    <HappyAgentActivityPanel
                        backgroundProcesses={[]}
                        now={NOW}
                        placement="panel"
                        subagents={subagents.slice(0, 1)}
                        tasks={[]}
                        leading={
                            <BrowserStart
                                onPageOpen={() => undefined}
                                recent={[]}
                                tools={[
                                    {
                                        id: "document",
                                        icon: "doc",
                                        label: "Document",
                                        onSelect: () => undefined,
                                    },
                                    {
                                        id: "files",
                                        icon: "files",
                                        label: "Files",
                                        onSelect: () => undefined,
                                    },
                                    {
                                        id: "page",
                                        icon: "globe",
                                        label: "Web page",
                                        address: true,
                                        onSelect: () => undefined,
                                    },
                                ]}
                            />
                        }
                    />
                </div>
            </Specimen>
            <Specimen
                detail="a live fixture: complete and resume its active subagent to inspect stable alignment across reactive updates"
                label="Dynamic populated"
                number="01"
                stage="surface"
            >
                <DynamicActivityPanelFixture />
            </Specimen>

            <Specimen
                detail="finished agents and exited terminals listed as records, newest first, with each terminal's outcome; nothing is folded away"
                label="Finished records"
                number="01b"
                stage="surface"
            >
                <div style={{ width: "560px" }}>
                    <HappyAgentActivityPanel
                        backgroundProcesses={exitedProcesses}
                        now={NOW}
                        onSubagentSelect={() => undefined}
                        subagents={subagents.slice(1)}
                        tasks={[]}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="tasks only, no goal or subagents"
                label="Tasks only"
                number="02"
                stage="surface"
            >
                <div style={{ width: "560px" }}>
                    <HappyAgentActivityPanel
                        backgroundProcesses={[]}
                        now={NOW}
                        subagents={[]}
                        tasks={tasks}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="nothing tracked for this session yet"
                label="Empty"
                number="03"
                stage="surface"
            >
                <div style={{ width: "560px" }}>
                    <HappyAgentActivityPanel
                        backgroundProcesses={[]}
                        now={NOW}
                        subagents={[]}
                        tasks={[]}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="360px content measure inside the 720×640 minimum desktop window; long model, activity, and terminal text must wrap without horizontal overflow"
                label="Minimum desktop measure"
                number="04"
                stage="surface"
            >
                <div style={{ width: "360px" }}>
                    <HappyAgentActivityPanel
                        backgroundProcesses={backgroundProcesses.slice(0, 1)}
                        now={NOW}
                        onBackgroundProcessStop={() => undefined}
                        onSubagentSelect={() => undefined}
                        subagents={subagents.slice(0, 1)}
                        tasks={tasks.slice(0, 2)}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="the full-height, independently scrolling treatment used by the workspace side panel"
                label="Activity tab"
                number="05"
                stage="surface"
            >
                <div style={{ display: "flex", height: "360px", width: "360px" }}>
                    <HappyAgentActivityPanel
                        backgroundProcesses={backgroundProcesses}
                        goal={goal}
                        now={NOW}
                        onBackgroundProcessStop={() => undefined}
                        onSubagentSelect={() => undefined}
                        placement="panel"
                        subagents={subagents}
                        tasks={tasks}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="the 250px minimum side-panel width; status moves above content so names and commands keep their readable measure"
                label="Narrow activity tab"
                number="06"
                stage="surface"
            >
                <div style={{ display: "flex", height: "360px", width: "250px" }}>
                    <HappyAgentActivityPanel
                        backgroundProcesses={backgroundProcesses}
                        goal={goal}
                        now={NOW}
                        onBackgroundProcessStop={() => undefined}
                        onSubagentSelect={() => undefined}
                        placement="panel"
                        subagents={subagents}
                        tasks={tasks}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="the side panel's Activity tab: what the chat changed and published leads, then its running agents and terminals, goal, tasks, and every finished agent and terminal as a record"
                label="Activity tab with work"
                number="07"
                stage="surface"
            >
                <div style={{ display: "flex", height: "560px", width: "360px" }}>
                    <HappyAgentActivityPanel
                        backgroundProcesses={[...backgroundProcesses, ...exitedProcesses]}
                        goal={goal}
                        leading={workList}
                        now={NOW}
                        onBackgroundProcessStop={() => undefined}
                        onSubagentSelect={() => undefined}
                        placement="panel"
                        subagents={subagents}
                        tasks={tasks}
                    />
                </div>
            </Specimen>

            <Specimen
                detail="the side panel as the app draws it: Activity is its first tab, always present and never closable, ahead of Files and any opened tool; a cloud chat's computer and checkouts head it"
                label="Side panel, Activity first"
                number="08"
                stage="surface"
            >
                <TabbedPane
                    activeId="activity"
                    closePresentation="overlay"
                    onClose={() => undefined}
                    onSelect={() => undefined}
                    overflowFade
                    size="medium"
                    style={{ height: "560px", width: "360px" }}
                    tabSizing="content"
                    tabs={[
                        { closable: false, icon: "agents", id: "activity", label: "Activity" },
                        { closable: true, icon: "files", id: "files", label: "Files" },
                        { closable: true, icon: "terminal", id: "terminal", label: "Terminal" },
                    ]}
                >
                    <HappyAgentActivityPanel
                        backgroundProcesses={[...backgroundProcesses, ...exitedProcesses]}
                        compute={{ kind: "computer", label: "build-01", online: true }}
                        goal={goal}
                        leading={workList}
                        now={NOW}
                        onBackgroundProcessStop={() => undefined}
                        onSubagentSelect={() => undefined}
                        placement="panel"
                        repositories={repositories}
                        subagents={subagents}
                        tasks={tasks}
                    />
                </TabbedPane>
            </Specimen>

            <Specimen
                detail="the permanent tab before the chat has done anything: one quiet line"
                label="Side panel, empty"
                number="09"
                stage="surface"
            >
                <TabbedPane
                    activeId="activity"
                    closePresentation="overlay"
                    onSelect={() => undefined}
                    size="medium"
                    style={{ height: "240px", width: "360px" }}
                    tabSizing="content"
                    tabs={[
                        { closable: false, icon: "agents", id: "activity", label: "Activity" },
                        { closable: true, icon: "files", id: "files", label: "Files" },
                    ]}
                >
                    <HappyAgentActivityPanel
                        backgroundProcesses={[]}
                        now={NOW}
                        placement="panel"
                        subagents={[]}
                        tasks={[]}
                    />
                </TabbedPane>
            </Specimen>

            <Specimen
                detail="where a cloud chat's work happens, heading the panel: the computer its tools run on (none yet · online · offline · unknown), then one row per checkout with its branch, whether it is still checking out, read-only access, and the lines changed"
                label="Compute and repositories"
                number="10"
                stage="surface"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", width: "1000px" }}>
                    {computes.map((entry, index) => (
                        <div key={entry.label} style={{ width: "320px" }}>
                            <HappyAgentActivityPanel
                                backgroundProcesses={[]}
                                compute={entry.compute}
                                now={NOW}
                                repositories={index === 0 ? [] : repositories}
                                subagents={[]}
                                tasks={[]}
                            />
                        </div>
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
