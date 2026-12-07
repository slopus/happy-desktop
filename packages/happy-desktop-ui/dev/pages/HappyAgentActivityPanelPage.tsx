import { useState, type ReactNode } from "react";
import type {
    HappyAgentBackgroundProcess,
    HappyAgentGoal,
    SubagentSummary,
    HappyAgentTodo,
} from "happy-desktop-state";
import { Button } from "../../src/Button";
import {
    HappyAgentActivityPanel,
    type HappyAgentActivityCompute,
    type HappyAgentActivityItem,
    type HappyAgentActivityRepository,
} from "../../src/HappyAgentActivityPanel";
import type { PaneHeaderChrome } from "../../src/PaneControls";
import { TabbedPane } from "../../src/TabbedPane";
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

const artifacts: readonly HappyAgentActivityItem[] = [
    { id: "usage", label: "Usage API sketch", detail: "Document" },
    { id: "launch", label: "Launch checklist", detail: "Todo list" },
];

/** A second agent at work beside the first, as a busy chat has. */
const runningAgents: readonly SubagentSummary[] = [
    subagents[0]!,
    {
        ...subagents[0]!,
        id: "sub-3" as SubagentSummary["id"],
        description: "Review the side pane wiring",
        taskName: "pane-review",
        modelId: "opus-5.5",
        activeSince: NOW - 40_000,
        totalTokens: 6_100,
    },
    subagents[1]!,
];

/** The side pane as a cloud task draws it, Activity alone or beside Files. */
function SidePane(props: { files: boolean; children: (pane: PaneHeaderChrome) => ReactNode }) {
    return (
        // The pane takes its box from its parent, as the side does in the app.
        <div style={{ display: "flex", height: "640px", width: "360px" }}>
            <TabbedPane
                activeId="activity"
                barHeld
                barHidden={!props.files}
                barOverlay
                closePresentation="overlay"
                onClose={() => undefined}
                onSelect={() => undefined}
                overflowFade
                size="medium"
                tabSizing="content"
                tabs={[
                    { closable: false, id: "activity", label: "Activity" },
                    ...(props.files ? [{ closable: true, id: "files", label: "Files" }] : []),
                ]}
            >
                {props.children({ layout: props.files ? "strip" : "lone" })}
            </TabbedPane>
        </div>
    );
}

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
            summary="Happy Agent session activity and the side pane's empty state: artifacts, then compute with its Files and lines changed, then running agents and terminals; finished ones fold behind one band with their count. SSE-reactive."
            title="HappyAgentActivityPanel"
        >
            <Specimen
                detail="a live fixture: complete and resume its active subagent to inspect stable alignment across reactive updates"
                label="Dynamic populated"
                number="01"
                stage="surface"
            >
                <DynamicActivityPanelFixture />
            </Specimen>

            <Specimen
                detail="finished agents and exited terminals behind the folded Finished band; opened, they list newest first with each terminal's outcome"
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
                detail="the side pane's empty state in a cloud task: Activity alone is one row with no strip. Artifacts, then the computer with its Files and the lines changed, then what runs; Finished is one folded band with its count"
                label="Side pane, Activity alone"
                number="07"
                stage="surface"
            >
                <SidePane files={false}>
                    {(pane) => (
                        <HappyAgentActivityPanel
                            artifacts={artifacts}
                            backgroundProcesses={[backgroundProcesses[0]!, ...exitedProcesses]}
                            compute={{ kind: "computer", label: "build-01", online: true }}
                            files={{ label: "happy-cluster", changed: 6, added: 128, deleted: 41 }}
                            now={NOW}
                            onArtifactOpen={() => undefined}
                            onBackgroundProcessStop={() => undefined}
                            onFilesOpen={() => undefined}
                            onSubagentSelect={() => undefined}
                            pane={pane}
                            placement="panel"
                            repositories={repositories.slice(0, 1)}
                            subagents={runningAgents}
                            tasks={[]}
                        />
                    )}
                </SidePane>
            </Specimen>

            <Specimen
                detail="Files opened from Activity: the strip arrives in the band the pane already held, so Activity under it does not move"
                label="Side pane, Activity beside Files"
                number="08"
                stage="surface"
            >
                <SidePane files>
                    {(pane) => (
                        <HappyAgentActivityPanel
                            artifacts={artifacts}
                            backgroundProcesses={[backgroundProcesses[0]!, ...exitedProcesses]}
                            compute={{ kind: "computer", label: "build-01", online: true }}
                            files={{ label: "happy-cluster", changed: 6, added: 128, deleted: 41 }}
                            now={NOW}
                            onArtifactOpen={() => undefined}
                            onBackgroundProcessStop={() => undefined}
                            onFilesOpen={() => undefined}
                            pane={pane}
                            placement="panel"
                            repositories={repositories.slice(0, 1)}
                            subagents={runningAgents}
                            tasks={[]}
                        />
                    )}
                </SidePane>
            </Specimen>

            <Specimen
                detail="a Happy Agent project: no computer record and no artifacts, so Compute is its Files and the workspaces the chat made"
                label="Side pane, Happy Agent project"
                number="09"
                stage="surface"
            >
                <SidePane files={false}>
                    {(pane) => (
                        <HappyAgentActivityPanel
                            backgroundProcesses={backgroundProcesses.slice(1)}
                            files={{ label: "happy-desktop", changed: 3, added: 52, deleted: 9 }}
                            now={NOW}
                            onFilesOpen={() => undefined}
                            onWorkspaceOpen={() => undefined}
                            pane={pane}
                            placement="panel"
                            subagents={subagents.slice(0, 1)}
                            tasks={[]}
                            workspaces={[
                                {
                                    id: "fix-login",
                                    label: "fix-login",
                                    detail: "made by this chat",
                                    changes: { added: 14, deleted: 3 },
                                },
                            ]}
                        />
                    )}
                </SidePane>
            </Specimen>

            <Specimen
                detail="nothing to show yet: one quiet line"
                label="Side pane, empty"
                number="09b"
                stage="surface"
            >
                <SidePane files={false}>
                    {(pane) => (
                        <HappyAgentActivityPanel
                            backgroundProcesses={[]}
                            now={NOW}
                            pane={pane}
                            placement="panel"
                            subagents={[]}
                            tasks={[]}
                        />
                    )}
                </SidePane>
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
