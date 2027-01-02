import { type ReactNode, useState } from "react";
import type {
    HappyAgentAgentSettingsFormSection,
    HappyAgentAgentSettingsOpen,
    HappyAgentAgentSettingsText,
    HappyAgentAgentUsageNode,
    HappyAgentAgentUsageSnapshot,
    HappyAgentAutomatonId,
    HappyAgentBotId,
    HappyAgentTaskId,
    UserError,
} from "happy-desktop-state";
import { HappyAgentAgentUsage } from "../../src/HappyAgentAgentUsage";
import {
    HappyAgentAgentSettingsButton,
    HappyAgentAgentSettingsDialog,
    type HappyAgentAgentSettingsDialogProps,
} from "../../src/HappyAgentAgentSettingsDialog";
import { ShareButton } from "../../src/shareMenu";
import { ViewerStack } from "../../src/ViewerStack";
import { FeedbackFixture } from "../feedbackFixtures";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { TASK_WINDOW, taskTabs, TaskWindow } from "./taskWindowFixture";
import { GRACE, KIRILL, VIEWERS_NOW, VIEWERS_ZONE } from "./viewerStackFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-355";

const WINDOW = { width: 960, height: 680 } as const;
const noop = () => undefined;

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

function text(value: string, maximumBytes: number, editable = true): HappyAgentAgentSettingsText {
    return {
        value,
        bytes: new TextEncoder().encode(value).byteLength,
        maximumBytes,
        editable,
    };
}

const PACKAGE_HOSTS = [
    "crates.io",
    "files.pythonhosted.org",
    "index.crates.io",
    "proxy.golang.org",
    "pypi.org",
    "registry.npmjs.org",
    "registry.yarnpkg.com",
    "static.crates.io",
];

const task: HappyAgentAgentSettingsOpen = {
    target: { kind: "task", taskId: "task-billing" as HappyAgentTaskId },
    agentId: "agent-billing",
    section: "general",
    currentName: "Move billing to the new plan",
    name: "Move billing to the new plan",
    nameEditable: true,
    instructions: text(
        "Work in small commits, one customer group at a time.\n\nNever touch a customer whose renewal is within seven days. When a migration fails, leave the customer on the old plan and write down why.",
        32 * 1024,
    ),
    settings: "ready",
    reviewGuidance: text(
        "Never send email to customers.\n\nReading from the staging database is approved. Anything against production needs me.",
        8 * 1024,
    ),
    network: {
        mode: "default",
        hostsText: "",
        packageManagers: false,
        packageManagerHosts: PACKAGE_HOSTS,
        editable: true,
    },
    changed: new Set(),
    errors: new Map(),
    editable: true,
    saving: false,
};

const limited: HappyAgentAgentSettingsOpen = {
    ...task,
    section: "network",
    network: {
        mode: "limited",
        hostsText: "api.stripe.com\n*.acme.dev",
        packageManagers: true,
        packageManagerHosts: PACKAGE_HOSTS,
        editable: true,
    },
};

const bot: HappyAgentAgentSettingsOpen = {
    ...task,
    target: { kind: "bot", botId: "bot-reviewer" as HappyAgentBotId },
    agentId: "agent-reviewer",
    currentName: "Design reviewer",
    name: "Design reviewer",
    instructions: text(
        "You help the design team keep its review queue moving.\n\n- Each morning, list the reviews waiting on someone and who they wait on.\n- Draft short, kind nudges; never send one without asking.\n- Link every item to its Figma file or pull request.",
        32 * 1024,
    ),
};

/** Before the server's settings are read, or where it keeps none. */
const {
    instructions: _instructions,
    reviewGuidance: _reviewGuidance,
    network: _network,
    ...taskUnread
} = task;
const { reviewGuidance: _botGuidance, network: _botNetwork, ...botUnread } = bot;

const readOnly = (
    section: HappyAgentAgentSettingsOpen["section"],
): HappyAgentAgentSettingsOpen => ({
    ...limited,
    section,
    nameEditable: false,
    instructions: task.instructions && { ...task.instructions, editable: false },
    reviewGuidance: task.reviewGuidance && { ...task.reviewGuidance, editable: false },
    network: limited.network && { ...limited.network, editable: false },
    editable: false,
});

/** An automaton to someone who sees it without owning it: they may edit what it is told, and nothing that guards it. */
const automatonSeen = (
    section: HappyAgentAgentSettingsOpen["section"],
): HappyAgentAgentSettingsOpen => ({
    ...readOnly(section),
    target: { kind: "automaton", automatonId: "automaton-digest" as HappyAgentAutomatonId },
    agentId: "agent-digest",
    currentName: "Morning digest",
    name: "Morning digest",
    nameEditable: true,
    instructions: text(
        "Every weekday at 9, sum up what was merged yesterday and what still waits for a review.",
        32 * 1024,
    ),
    editable: true,
});

const face = { placeholderSeed: "task-billing" } as const;

function node(
    agentId: string,
    parentAgentId: string | null,
    kind: HappyAgentAgentUsageNode["kind"],
    title: string | null,
    depth: number,
    totalTokens: number,
    state: Partial<Pick<HappyAgentAgentUsageNode, "running" | "archived">> = {},
): HappyAgentAgentUsageNode {
    return {
        agentId,
        parentAgentId,
        kind,
        title,
        depth,
        totalTokens,
        running: false,
        archived: false,
        ...state,
    };
}

const AGENTS: readonly HappyAgentAgentUsageNode[] = [
    node("root", null, "root", null, 0, 1_204_500, { running: true }),
    node("s1", "root", "subtask", "Migrate the annual customers", 1, 2_310_000, { running: true }),
    node("a1", "s1", "subagent", "Check the renewal dates", 2, 184_200),
    node("a2", "s1", "subagent", "Write the migration script", 2, 420_900, { running: true }),
    node(
        "s2",
        "root",
        "subtask",
        "Update the invoices and every template they are made from",
        1,
        861_000,
    ),
    node("a3", "s2", "subagent", null, 2, 22_100),
    node("s3", "root", "subtask", "Old export tool", 1, 9_800, { archived: true }),
];
const usageSnapshot: HappyAgentAgentUsageSnapshot = {
    tree: {
        agents: AGENTS,
        truncated: false,
        artifacts: 4,
        counts: {
            inputTokens: 412_000,
            outputTokens: 196_500,
            cacheReadTokens: 4_020_000,
            cacheWriteTokens: 384_000,
        },
        totalTokens: AGENTS.reduce((sum, agent) => sum + agent.totalTokens, 0),
    },
    error: null,
};

const SECTION_FIELDS: Record<
    "name" | "instructions" | "guidance" | "network",
    HappyAgentAgentSettingsFormSection
> = {
    name: "general",
    instructions: "general",
    guidance: "security",
    network: "network",
};

/** The dialog over a specimen's own copy of its settings, so it can be tried here. */
function Dialog(
    props: {
        readonly settings: HappyAgentAgentSettingsOpen;
        readonly usage?: HappyAgentAgentUsageSnapshot | null;
    } & Partial<
        Pick<
            HappyAgentAgentSettingsDialogProps,
            "icon" | "mute" | "onArchive" | "onLeave" | "submitDisabledReason"
        >
    >,
) {
    const [open, setOpen] = useState(props.settings);
    const [muted, setMuted] = useState(props.mute?.muted === true);
    const type = (
        field: keyof typeof SECTION_FIELDS,
        change: (current: HappyAgentAgentSettingsOpen) => Partial<HappyAgentAgentSettingsOpen>,
    ) =>
        setOpen((current) => ({
            ...current,
            ...change(current),
            changed: new Set([...current.changed, SECTION_FIELDS[field]]),
        }));
    const usage = props.usage === undefined ? usageSnapshot : props.usage;
    return (
        <HappyAgentAgentSettingsDialog
            icon={props.icon ?? { face, edit: { disabled: false, onOpen: noop } }}
            onClose={noop}
            onHandbookOpen={noop}
            onInstructionsChange={(value) =>
                type("instructions", (current) => ({
                    instructions: text(value, current.instructions?.maximumBytes ?? 0),
                }))
            }
            onNameChange={(name) => type("name", () => ({ name }))}
            onNetworkHostsChange={(hostsText) =>
                type("network", ({ network }) =>
                    network ? { network: { ...network, hostsText } } : {},
                )
            }
            onNetworkModeChange={(mode) =>
                type("network", ({ network }) => (network ? { network: { ...network, mode } } : {}))
            }
            onNetworkPackageManagersChange={(packageManagers) =>
                type("network", ({ network }) =>
                    network ? { network: { ...network, packageManagers } } : {},
                )
            }
            onReviewGuidanceChange={(value) =>
                type("guidance", () => ({ reviewGuidance: text(value, 8 * 1024) }))
            }
            onSectionSelect={(section) => setOpen((current) => ({ ...current, section }))}
            onSubmit={noop}
            settings={open}
            {...(props.onLeave ? { onLeave: props.onLeave } : {})}
            {...(props.onArchive ? { onArchive: props.onArchive } : {})}
            {...(props.mute ? { mute: { muted, onChange: setMuted } } : {})}
            {...(props.submitDisabledReason
                ? { submitDisabledReason: props.submitDisabledReason }
                : {})}
            {...(usage
                ? {
                      usage: (
                          <HappyAgentAgentUsage
                              agentOpen={(agent) => (agent.kind === "root" ? undefined : noop)}
                              rootName={open.currentName}
                              usage={usage}
                          />
                      ),
                  }
                : {})}
        />
    );
}

const owner = { onLeave: noop, onArchive: noop } as const;
const mute = { muted: false, onChange: noop } as const;

const SCREENS: readonly {
    readonly screen: string;
    readonly label: string;
    readonly detail: string;
    readonly dialog: ReactNode;
}[] = [
    {
        screen: "01-task-general",
        label: "Task, General",
        detail: "its face and name, its instructions with their room, leaving it, and archiving it last",
        dialog: <Dialog {...owner} settings={task} />,
    },
    {
        screen: "02-task-security",
        label: "Task, Security",
        detail: "what the reviewer is, what it is told here, and the pages that outrank it",
        dialog: <Dialog {...owner} settings={{ ...task, section: "security" }} />,
    },
    {
        screen: "03-task-network-default",
        label: "Task, Network",
        detail: "the mode says what it means, and the note says what it does not cover",
        dialog: <Dialog {...owner} settings={{ ...task, section: "network" }} />,
    },
    {
        screen: "04-task-network-limited",
        label: "Network, Limited",
        detail: "hosts one on a line, and package managers with the hosts they open",
        dialog: <Dialog {...owner} settings={limited} />,
    },
    {
        screen: "05-task-usage",
        label: "Task, Usage",
        detail: "agents done, artifacts, tokens by kind, and each agent set in under its own",
        dialog: <Dialog {...owner} settings={{ ...task, section: "usage" }} />,
    },
    {
        screen: "06-bot-general",
        label: "Bot, General",
        detail: "nothing to leave or archive on Happy Cloud",
        dialog: <Dialog mute={mute} settings={bot} />,
    },
    {
        screen: "07-bot-notifications",
        label: "Bot, Notifications",
        detail: "the window's own mute, which applies at once",
        dialog: <Dialog mute={mute} settings={{ ...bot, section: "notifications" }} />,
    },
    {
        screen: "08-read-only-general",
        label: "Read-only, General",
        detail: "the same fields without typing or Save; Change icon is greyed out",
        dialog: (
            <Dialog
                icon={{ face, edit: { disabled: true, onOpen: noop } }}
                onLeave={noop}
                settings={readOnly("general")}
            />
        ),
    },
    {
        screen: "09-read-only-network",
        label: "Read-only, Network",
        detail: "what is set can be read, hosts included",
        dialog: <Dialog settings={readOnly("network")} />,
    },
    {
        screen: "10-save-refused",
        label: "Save refused",
        detail: "the server refused one section: it is marked, and what was typed stays",
        dialog: (
            <Dialog
                {...owner}
                settings={{
                    ...task,
                    name: "Move billing to the 2027 plan",
                    changed: new Set(["general", "security"]),
                    errors: new Map([
                        [
                            "general",
                            "Someone else changed this while you were editing. Your text is still here; saving again replaces theirs.",
                        ],
                    ]),
                }}
            />
        ),
    },
    {
        screen: "11-host-invalid",
        label: "Host refused",
        detail: "a mistake in the hosts is said at their field",
        dialog: (
            <Dialog
                {...owner}
                settings={{
                    ...limited,
                    network: limited.network && {
                        ...limited.network,
                        hostsText: "api.stripe.com\nhttps://acme.dev/docs",
                        hostsError:
                            "“https://acme.dev/docs” is not a host name. Write it like example.com or *.example.com.",
                    },
                    changed: new Set(["network"]),
                    errors: new Map([
                        [
                            "network",
                            "“https://acme.dev/docs” is not a host name. Write it like example.com or *.example.com.",
                        ],
                    ]),
                }}
            />
        ),
    },
    {
        screen: "12-loading",
        label: "Loading",
        detail: "a task's instructions hold their place while they are read",
        dialog: <Dialog {...owner} settings={{ ...taskUnread, settings: "loading" }} />,
    },
    {
        screen: "13-failed",
        label: "Not read",
        detail: "the settings could not be read; they are tried again on their own",
        dialog: (
            <Dialog
                {...owner}
                settings={{
                    ...taskUnread,
                    section: "security",
                    settings: "failed",
                    settingsError: { message: "The server could not be reached." } as UserError,
                }}
            />
        ),
    },
    {
        screen: "14-older-server",
        label: "Older server",
        detail: "no agent settings: a bot's name, icon, instructions and mute, and nothing else",
        dialog: (
            <Dialog mute={mute} settings={{ ...botUnread, settings: "unsupported" }} usage={null} />
        ),
    },
    {
        screen: "15-usage-alone",
        label: "Usage, one agent",
        detail: "no subtasks, and artifacts the server does not count",
        dialog: (
            <Dialog
                settings={{ ...bot, section: "usage" }}
                usage={{
                    tree: {
                        agents: [node("root", null, "root", null, 0, 48_200)],
                        truncated: false,
                        artifacts: null,
                        counts: {
                            inputTokens: 9_200,
                            outputTokens: 3_000,
                            cacheReadTokens: 36_000,
                            cacheWriteTokens: 0,
                        },
                        totalTokens: 48_200,
                    },
                    error: null,
                }}
            />
        ),
    },
    {
        screen: "16-automaton-not-owned-general",
        label: "Someone else's automaton, General",
        detail: "whoever sees it may edit its instructions",
        dialog: <Dialog settings={automatonSeen("general")} />,
    },
    {
        screen: "17-automaton-not-owned-security",
        label: "Someone else's automaton, Security",
        detail: "its guidance and network are its owner's to change, and read-only here",
        dialog: <Dialog settings={automatonSeen("security")} />,
    },
    {
        screen: "18-automaton-not-owned-network",
        label: "Someone else's automaton, Network",
        detail: "the same, with Save still there for General",
        dialog: <Dialog settings={automatonSeen("network")} />,
    },
];

export function HappyAgentAgentSettingsPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Everything a person sets on a task, a bot or an automaton, in the sections of one dialog with one Save: what it is and is told, its permission reviewer, its network, its notifications and what it spent. A cog in the chat's header opens it."
            title="HappyAgentAgentSettingsDialog"
        >
            <FullScreenSpecimen
                detail="the megaphone leads; then Share, the cog, and the side pane's toggle; no Edit"
                label="In a chat's header"
                number="00"
                screen="00-chat-header"
                window={TASK_WINDOW}
            >
                <TaskWindow
                    front="activity"
                    mainControls={
                        <>
                            <FeedbackFixture align="end" />
                            <ViewerStack
                                compact
                                now={VIEWERS_NOW}
                                viewers={[KIRILL, GRACE]}
                                zone={VIEWERS_ZONE}
                            />
                            <ShareButton onClick={noop} />
                            <HappyAgentAgentSettingsButton onClick={noop} />
                        </>
                    }
                    tabs={taskTabs()}
                >
                    {null}
                </TaskWindow>
            </FullScreenSpecimen>
            {SCREENS.map((entry, index) => (
                <FullScreenSpecimen
                    detail={entry.detail}
                    key={entry.screen}
                    label={entry.label}
                    number={String(index + 1).padStart(2, "0")}
                    screen={entry.screen}
                    window={WINDOW}
                >
                    <DialogWindow>{entry.dialog}</DialogWindow>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
