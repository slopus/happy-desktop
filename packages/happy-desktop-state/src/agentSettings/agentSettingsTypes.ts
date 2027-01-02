import type { HappyAgentAutomatonId } from "../automata/automatonTypes.js";
import type { HappyAgentProviderTokenCounts } from "../happyAgent/happyAgentProviderUsageStore.js";
import type { HappyAgentBotId, HappyAgentTaskId } from "../happyAgent/happyAgentTypes.js";
import type { UserError } from "../types.js";

/** Whose settings: a task, a bot, or an automaton, each with one root agent of its own. */
export type HappyAgentAgentSettingsTarget =
    | { readonly kind: "task"; readonly taskId: HappyAgentTaskId }
    | { readonly kind: "bot"; readonly botId: HappyAgentBotId }
    | { readonly kind: "automaton"; readonly automatonId: HappyAgentAutomatonId };

/** The sections of the dialog that hold something to save. */
export type HappyAgentAgentSettingsFormSection = "general" | "security" | "network";

/** Every section the dialog may show; which ones it does depends on the server and the target. */
export type HappyAgentAgentSettingsSection =
    | HappyAgentAgentSettingsFormSection
    | "notifications"
    | "usage";

/** What an agent's sandboxed commands may reach on the internet. */
export type HappyAgentAgentNetworkMode = "default" | "none" | "limited" | "full";

export const HAPPY_AGENT_AGENT_NETWORK_MODES: readonly HappyAgentAgentNetworkMode[] = [
    "default",
    "none",
    "limited",
    "full",
];

export interface HappyAgentAgentNetwork {
    readonly mode: HappyAgentAgentNetworkMode;
    /** Host names, `*.example.com` covering subdomains; they count in `limited` alone. */
    readonly allowedHosts: readonly string[];
    /** Opens the server's list of package registries in `limited`. */
    readonly packageManagers: boolean;
}

/**
 * A root agent's settings as the server keeps them (`capabilities.agentSettings`);
 * everything under that agent inherits them.
 */
export interface HappyAgentAgentSettings {
    readonly agentId: string;
    /** New on every write; compared for equality only and sent back as `If-Match`. */
    readonly version: string;
    /** A task's own; `null` for a bot or an automaton, which keep theirs themselves. */
    readonly instructions: string | null;
    readonly reviewGuidance: string;
    readonly network: HappyAgentAgentNetwork;
    /** The hosts `network.packageManagers` opens. */
    readonly packageManagerHosts: readonly string[];
    readonly limits: {
        readonly instructionsBytes: number;
        readonly reviewGuidanceBytes: number;
        readonly allowedHosts: number;
    };
    /** What the reader may change. */
    readonly can: {
        readonly instructions: boolean;
        readonly security: boolean;
        readonly network: boolean;
    };
}

/** What one change sets; a field left out stays as it is. */
export interface HappyAgentAgentSettingsChanges {
    readonly instructions?: string;
    readonly reviewGuidance?: string;
    readonly network?: HappyAgentAgentNetwork;
}

/** The task, bot or automaton itself, as its own list holds it. */
export interface HappyAgentAgentSettingsSubject {
    /** Its root agent, whose settings and usage these are. */
    readonly agentId: string;
    readonly name: string;
    readonly nameEditable: boolean;
    /** A bot's or an automaton's own; absent for a task, and where the reader is not shown them. */
    readonly instructions?: string;
    readonly instructionsEditable: boolean;
}

/** What is saved on the task, bot or automaton itself. */
export interface HappyAgentAgentSettingsSubjectChanges {
    readonly name?: string;
    readonly instructions?: string;
}

/** A text shown for editing: what is typed, or the server's while nothing is. */
export interface HappyAgentAgentSettingsText {
    readonly value: string;
    /** UTF-8 bytes it takes, and the most the server keeps. */
    readonly bytes: number;
    readonly maximumBytes: number;
    readonly editable: boolean;
}

/** The network settings shown for editing, the hosts as typed, one on a line. */
export interface HappyAgentAgentSettingsNetworkView {
    readonly mode: HappyAgentAgentNetworkMode;
    readonly hostsText: string;
    readonly packageManagers: boolean;
    readonly packageManagerHosts: readonly string[];
    readonly editable: boolean;
    /** Why the hosts typed cannot be saved; absent until a save was tried. */
    readonly hostsError?: string;
}

/** The dialog while it is open on one target. */
export interface HappyAgentAgentSettingsOpen {
    readonly target: HappyAgentAgentSettingsTarget;
    readonly agentId: string;
    readonly section: HappyAgentAgentSettingsSection;
    /** The name as the server has it, which titles the dialog. */
    readonly currentName: string;
    /** The name as typed. */
    readonly name: string;
    readonly nameEditable: boolean;
    /** Absent where the reader is not shown any. */
    readonly instructions?: HappyAgentAgentSettingsText;
    /** `unsupported` on a server without agent settings: only the name and instructions are kept. */
    readonly settings: "unsupported" | "loading" | "ready" | "failed";
    /** Why the settings could not be read, while `failed`; they are read again on their own. */
    readonly settingsError?: UserError;
    /** Present once read. */
    readonly reviewGuidance?: HappyAgentAgentSettingsText;
    /** Present once read. */
    readonly network?: HappyAgentAgentSettingsNetworkView;
    /** The sections that hold something not saved yet. */
    readonly changed: ReadonlySet<HappyAgentAgentSettingsFormSection>;
    /** Why a section's last save did not go through, in the reader's words. */
    readonly errors: ReadonlyMap<HappyAgentAgentSettingsFormSection, string>;
    /** Whether the reader may change anything at all. */
    readonly editable: boolean;
    readonly saving: boolean;
}

export interface HappyAgentAgentSettingsSnapshot {
    readonly open: HappyAgentAgentSettingsOpen | null;
}

/**
 * The one dialog that edits a task, a bot or an automaton. What is typed is
 * held apart from what the server has: a live update changes only what was
 * left alone, and a refused save keeps every word.
 */
export interface HappyAgentAgentSettingsStore {
    get(): HappyAgentAgentSettingsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Whether the server keeps agent settings (`capabilities.agentSettings`). */
    offered(): boolean;
    settingsOpen(
        target: HappyAgentAgentSettingsTarget,
        section?: HappyAgentAgentSettingsSection,
    ): void;
    sectionSelect(section: HappyAgentAgentSettingsSection): void;
    nameUpdate(value: string): void;
    instructionsUpdate(value: string): void;
    reviewGuidanceUpdate(value: string): void;
    networkModeUpdate(mode: HappyAgentAgentNetworkMode): void;
    networkHostsUpdate(text: string): void;
    networkPackageManagersUpdate(allowed: boolean): void;
    /** Saves every section's changes and closes; what is refused stays open with the reason. */
    settingsSubmit(): void;
    /** Closes and lets go of what was typed. */
    settingsClose(): void;
    /** Closes to go somewhere the dialog links to; what was typed is there when it opens again. */
    settingsLeave(): void;
    /** What an agent and everything under it spent, read every few seconds while subscribed. */
    usage(agentId: string): HappyAgentAgentUsageStore;
    [Symbol.dispose](): void;
}

/** One agent of a tree with what it alone spent. */
export interface HappyAgentAgentUsageNode {
    readonly agentId: string;
    readonly parentAgentId: string | null;
    readonly title: string | null;
    readonly kind: "root" | "subtask" | "subagent";
    readonly running: boolean;
    readonly archived: boolean;
    /** How far under the root it is; the root is 0. */
    readonly depth: number;
    readonly totalTokens: number;
}

/** What an agent's whole tree spent. */
export interface HappyAgentAgentUsageTree {
    /** The root first, then each agent under the one that made it, oldest first. */
    readonly agents: readonly HappyAgentAgentUsageNode[];
    /** The tree has more agents than the server lists. */
    readonly truncated: boolean;
    /** How many artifacts the tree made; `null` where the server does not count them. */
    readonly artifacts: number | null;
    /** Every listed agent's tokens together, by kind. */
    readonly counts: HappyAgentProviderTokenCounts;
    readonly totalTokens: number;
}

export interface HappyAgentAgentUsageSnapshot {
    /** `null` until first read. */
    readonly tree: HappyAgentAgentUsageTree | null;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
}

/** There is no realtime usage event, so it is polled while subscribed and the window is visible. */
export interface HappyAgentAgentUsageStore {
    get(): HappyAgentAgentUsageSnapshot;
    subscribe(listener: () => void): () => void;
}
