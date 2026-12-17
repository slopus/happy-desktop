import type { ReactNode } from "react";
import {
    HappyAgentComputeSandboxStopDialog,
    HappyAgentComputeSettings,
    HappyAgentSettingsShell,
    type HappyAgentComputeMachineRow,
    type HappyAgentComputeSandboxesProps,
    type HappyAgentComputeSandboxRow,
    type HappyAgentComputeSandboxTierRow,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-066";

const noop = () => undefined;

/**
 * A build box running for a release, an ephemeral scratch machine starting,
 * a machine suspended at its maximum run, and one stopped after it was idle.
 */
const sandboxes: readonly HappyAgentComputeSandboxRow[] = [
    {
        id: "s1",
        name: "release-builder",
        tier: "Linux M",
        detail: "Running for 12 min · 34 min running, 2 h suspended · $0.41",
        state: "running",
        idle: "Suspends in 48 min if idle",
        runEnds: "Run ends in 23 h 48 min",
        agent: { id: "a1", title: "Release Desktop 2026.12.4", openable: true },
        suspend: true,
        resume: false,
        stop: true,
    },
    {
        id: "s2",
        name: "flaky-test-bisect",
        tier: "Linux S ephemeral",
        detail: "Starting for less than a minute · 1 min running · $0.005",
        state: "provisioning",
        runEnds: "Run ends in 59 min",
        agent: { id: "a2", title: "an agent you can't open", openable: false },

        suspend: false,
        resume: false,
        stop: true,
    },
    {
        id: "s3",
        name: "ios-simulator",
        tier: "Linux L",
        detail: "Suspended for 9 h 20 min when it reached its maximum run time · 1 day running, 9 h 20 min suspended · $3.75",
        state: "suspended",
        agent: { id: "a3", title: "Fix the share sheet on iOS", openable: true },
        suspend: false,
        resume: true,
        stop: true,
    },
    {
        id: "s4",
        name: "docs-preview",
        tier: "Linux S",
        detail: "Stopped 2 days ago after it was idle · 1 h 10 min running · $0.34",
        state: "stopped",
        agent: { id: "a4", title: "Preview the new handbook pages", openable: true },
        suspend: false,
        resume: false,
        stop: false,
    },
];

/** Two installed computers above the sandboxes. */
const machines: readonly HappyAgentComputeMachineRow[] = [
    {
        id: "m1",
        name: "build-01",
        status: "online",
        os: "linux",
        access: "shared",
        detail: "build-01.acme.internal · Linux x86_64",
        agentCount: 3,
        concurrency: 0,
        manageable: true,
    },
    {
        id: "m2",
        name: "mac-mini-1",
        status: "online",
        os: "macos",
        access: "shared",
        detail: "macOS arm64",
        agentCount: 1,
        concurrency: 2,
        manageable: true,
    },
];

/** The same sandboxes for a member who may only watch them. */
const watched: readonly HappyAgentComputeSandboxRow[] = sandboxes.map((sandbox) => ({
    ...sandbox,
    suspend: false,
    resume: false,
    stop: false,
}));

const tiers: readonly HappyAgentComputeSandboxTierRow[] = [
    {
        id: "linux-s",
        name: "Linux S",
        machine: "Linux x86_64 · 4 vCPU · 8 GB memory · 64 GB disk",
        idle: "Suspends when idle, disk only",
        maxRun: "Maximum run 1 day",
        perMinute: "$0.0048 a minute",
        perHour: "$0.288 an hour",
        os: "linux",
    },
    {
        id: "linux-m",
        name: "Linux M",
        machine: "Linux x86_64 · 8 vCPU · 16 GB memory · 64 GB disk",
        idle: "Suspends when idle, disk only",
        maxRun: "Maximum run 1 day",
        perMinute: "$0.0096 a minute",
        perHour: "$0.576 an hour",
        suspended: "$0.0001 a minute while suspended",
        os: "linux",
    },
    {
        id: "linux-s-ephemeral",
        name: "Linux S ephemeral",
        machine: "Linux x86_64 · 4 vCPU · 8 GB memory · 64 GB disk",
        idle: "Shuts down when idle and deletes its disk",
        maxRun: "Maximum run 1 h",
        perMinute: "$0.0048 a minute",
        perHour: "$0.288 an hour",
        os: "linux",
    },
    {
        id: "linux-l-paused",
        name: "Linux L",
        machine: "Linux x86_64 · 16 vCPU · 32 GB memory · 128 GB disk",
        idle: "Suspends when idle; processes keep running after resume",
        maxRun: "Maximum run 1 day",
        perMinute: "$0.0192 a minute",
        perHour: "$1.152 an hour",
        suspended: "$0.0004 a minute while suspended",
        os: "linux",
    },
];

/** The window Happy opens at, and its minimum. */
const WINDOWS = [
    { width: 1100, height: 760 },
    { width: 720, height: 640 },
] as const;

/** One screen of the settings window on Compute, at both review window sizes. */
function Screen(props: { number: string; screen: string; detail: string; children: ReactNode }) {
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — Compute, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            {/* The overlay is fixed; the transform keeps a dialog inside its screen. */}
            <div style={{ display: "flex", transform: "translateZ(0)" }}>
                <HappyAgentSettingsShell
                    activeCategoryId="compute"
                    categories={HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES}
                    description="The computers agents run on"
                    onCategorySelect={noop}
                    onClose={noop}
                    title="Compute"
                >
                    {props.children}
                </HappyAgentSettingsShell>
            </div>
        </FullScreenSpecimen>
    ));
}

/** Compute with its installed computers, and the sandboxes group under them. */
function List(props: Partial<HappyAgentComputeSandboxesProps> & { readonly empty?: boolean }) {
    const { empty, ...sandboxProps } = props;
    return (
        <HappyAgentComputeSettings
            add="any"
            loading={false}
            machines={empty ? [] : machines}
            onMachineAdd={noop}
            onMachineOpen={noop}
            onRequestAnswer={noop}
            requests={[]}
            sandboxes={{
                idleLimit: { minutes: 60, editable: true, saving: false },
                loading: false,
                offered: true,
                onActionFailureDismiss: noop,
                onAgentOpen: noop,
                onBillingOpen: noop,
                onIdleMinutesChange: noop,
                onResume: noop,
                onStop: noop,
                onSuspend: noop,
                sandboxes,
                tiers,
                ...sandboxProps,
            }}
        />
    );
}

export function HappyCloudComputeSandboxesFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The Sandboxes group of a Happy Cloud server's Compute settings, under its installed computers: the computers agents rent by the minute, with each one's state and time in it, the agent it was made for, what it has cost and how long until idleness suspends it; suspending, resuming and stopping one; the tiers on offer with their machines and prices; and the team's idle limit. Agents create sandboxes, so there is no Create. Where the server no longer offers sandboxes, only the ones left are listed, with a note."
            title="Happy Cloud compute sandboxes flow"
            width={WINDOWS[0].width + 96}
        >
            <Screen detail="sandboxes, tiers and the idle limit" number="01" screen="01-list">
                <List />
            </Screen>
            <Screen detail="no computers or sandboxes yet" number="02" screen="02-empty">
                <List empty sandboxes={[]} />
            </Screen>
            <Screen detail="for a member who may only watch" number="03" screen="03-viewer">
                <List
                    idleLimit={{ minutes: 90, editable: false, saving: false }}
                    onBillingOpen={undefined}
                    sandboxes={watched}
                />
            </Screen>
            <Screen detail="a suspend under way" number="04" screen="04-suspending">
                <List
                    idleLimit={{ minutes: 120, editable: true, saving: true }}
                    sandboxes={sandboxes.map((sandbox) =>
                        sandbox.id === "s1" ? { ...sandbox, pending: "suspend" } : sandbox,
                    )}
                />
            </Screen>
            <Screen detail="a resume refused" number="05" screen="05-refused">
                <List
                    actionFailure={{
                        title: "Couldn't resume ios-simulator",
                        message:
                            "This server's Happy credits have run out. Add credit, then retry.",
                    }}
                />
            </Screen>
            <Screen detail="stopping a sandbox" number="06" screen="06-stop">
                <List />
                <HappyAgentComputeSandboxStopDialog
                    name="release-builder"
                    onClose={noop}
                    onConfirm={noop}
                    stopping={false}
                />
            </Screen>
            <Screen detail="a stop that failed" number="07" screen="07-stop-failed">
                <List />
                <HappyAgentComputeSandboxStopDialog
                    error="Happy couldn't connect. Check your internet connection and try again."
                    name="release-builder"
                    onClose={noop}
                    onConfirm={noop}
                    stopping={false}
                />
            </Screen>
            <Screen detail="reading the sandboxes" number="08" screen="08-loading">
                <List loading />
            </Screen>
            <Screen detail="sandboxes unavailable" number="09" screen="09-error">
                <List error="Happy couldn't read the sandboxes." />
            </Screen>
            <Screen detail="no longer offered on this server" number="10" screen="10-withdrawn">
                <List
                    offered={false}
                    sandboxes={sandboxes.map((sandbox) => ({ ...sandbox, resume: false }))}
                    tiers={[]}
                />
            </Screen>
        </ComponentPage>
    );
}
