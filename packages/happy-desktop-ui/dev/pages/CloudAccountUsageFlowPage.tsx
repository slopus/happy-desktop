import { useState, type ReactNode } from "react";
import type {
    HappyAgentCloudChatAccount,
    HappyAgentCloudConnection,
    HappyAgentCloudCredential,
    HappyAgentCloudProvidersSnapshot,
    HappyAgentCloudUsage,
    HappyAgentCloudUsageAccount,
} from "happy-desktop-state";
import {
    ComposerModelControl,
    HappyAgentAiProviders,
    HappyAgentSettingsShell,
    happyAgentCloudColumns,
    Message,
    SystemNotice,
    happyAgentCloudPoolDetail,
    happyAgentComposerModelCloudProject,
    happyAgentCloudAccountNoticeText,
    type ComposerModelUsage,
    type ComposerModelUsageWatch,
    type ComposerModelSelection,
    type ComposerModelService,
    type HappyAgentAiProviderGroup,
    type HappyAgentCloudResetDialogProps,
    type HappyAgentCloudSection,
    type HappyAgentCloudWindowId,
    type CloudOnboardingProviderDialogProps,
    type CloudOnboardingProviderRow,
    type HappyAgentSettingsCategory,
    type IconTileProps,
    type MenuItem,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    claudeTokensScenario,
    claudeTokensUnreadScenario,
    CLAUDE,
    codexResetsScenario,
    codexResetUsedScenario,
    codexScenario,
    CODEX,
    scenarioOf,
    ZONE,
    type Scenario,
} from "./cloudAccountUsageFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-064";

/** The window Happy opens at, and its smallest. */
const WINDOWS = [
    { width: 1280, height: 792 },
    { width: 760, height: 670 },
] as const;

const noop = () => undefined;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { icon: "pulse", id: "usage", label: "Usage", tone: "orange" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
];

const codex = scenarioOf(codexScenario);
const claudeTokens = scenarioOf(claudeTokensScenario);
const claudeTokensUnread = scenarioOf(claudeTokensUnreadScenario);
const TEAM_TILE: IconTileProps = { ionicon: "layers-outline", tone: "indigo" };
const PERSONAL_TILE: IconTileProps = { ionicon: "person-outline", tone: "blue" };

const CLAUDE_WINDOWS = happyAgentCloudColumns(["weekly", "fableWeekly", "fiveHour"]);
const CODEX_WINDOWS = happyAgentCloudColumns(["weekly", "fiveHour"]);

const MEMBER_TILE: IconTileProps = { ionicon: "person-outline", tone: "gray" };

const ACCOUNT_MENU: readonly MenuItem[] = [
    { kind: "item", id: "rename", label: "Rename", icon: "edit" },
    { kind: "item", id: "reauth", label: "Sign in again", icon: "repeat" },
    { kind: "separator" },
    { kind: "item", id: "remove", label: "Remove", icon: "trash", danger: true },
];

/** One vendor's table in a group, its accounts movable to the other group. */
function sectionOf(
    id: string,
    name: string,
    tile: IconTileProps,
    scenario: Scenario,
    columns: readonly HappyAgentCloudWindowId[],
    moveTo: "team" | "private",
): HappyAgentCloudSection {
    return {
        id,
        name,
        tile,
        pool: scenario.pool,
        columns,
        accounts: scenario.accounts,
        accountMenu: () => ACCOUNT_MENU,
        onAccountMenuSelect: noop,
        onAccountEnabledChange: noop,
        onAccountReset: noop,
        // Inference keeps a dragged order and each move of its own; see `Inference`.
        onAccountsOrder: noop,
        moveTo,
        onAccountMove: noop,
    };
}

/** Whose a group is, how many accounts, and any signed out or paused. */
function metaOf(whose: string, sections: readonly HappyAgentCloudSection[]): string {
    const accounts = sections.flatMap((section) => section.accounts);
    const signedOut = accounts.filter((account) => account.state === "invalid").length;
    const paused = accounts.filter(
        (account) => account.state !== "invalid" && !account.enabled,
    ).length;
    return [
        whose,
        ...(accounts.length === 0
            ? []
            : [`${String(accounts.length)} ${accounts.length === 1 ? "account" : "accounts"}`]),
        ...(signedOut > 0 ? [`${String(signedOut)} signed out`] : []),
        ...(paused > 0 ? [`${String(paused)} paused`] : []),
    ].join(" · ");
}

function groupOf(
    id: string,
    name: string,
    tile: IconTileProps,
    whose: string,
    sections: readonly HappyAgentCloudSection[],
    extra: Partial<HappyAgentAiProviderGroup> = {},
): HappyAgentAiProviderGroup {
    return {
        id,
        name,
        tile,
        meta: metaOf(whose, sections),
        now: claudeTokens.now,
        zone: ZONE,
        sections,
        ...extra,
    };
}

const steve = scenarioOf([
    claudeTokensScenario.find((spec) => spec.id === "steve")!,
    { ...claudeTokensScenario[0]!, id: "steve-work", label: "Claude Code Steve (work)" },
]);
const teamClaude = scenarioOf(claudeTokensScenario.filter((spec) => spec.id !== "steve"));

const TEAM_WHOSE = "Every agent on the team uses these";

const teamGroup = (claude: Scenario = teamClaude): HappyAgentAiProviderGroup =>
    groupOf(
        "team",
        "Team",
        TEAM_TILE,
        TEAM_WHOSE,
        [
            sectionOf("claude-code", "Claude Code", CLAUDE, claude, CLAUDE_WINDOWS, "private"),
            sectionOf("codex", "Codex", CODEX, codex, CODEX_WINDOWS, "private"),
        ],
        { empty: "No team accounts yet", addTo: "team" },
    );
const codexOnlyTeam = (scenario: Scenario = codex): HappyAgentAiProviderGroup =>
    groupOf(
        "team",
        "Team",
        TEAM_TILE,
        TEAM_WHOSE,
        [sectionOf("codex", "Codex", CODEX, scenario, CODEX_WINDOWS, "private")],
        { empty: "No team accounts yet", addTo: "team" },
    );
const personalGroup = (empty = false): HappyAgentAiProviderGroup =>
    groupOf(
        "private",
        "Personal",
        PERSONAL_TILE,
        "Only your agents use these",
        empty
            ? []
            : [
                  sectionOf(
                      "private:claude-code",
                      "Claude Code",
                      CLAUDE,
                      steve,
                      CLAUDE_WINDOWS,
                      "team",
                  ),
              ],
        { empty: "You don't have any personal-only accounts set up", addTo: "private" },
    );

const mayaCodex = scenarioOf(
    codexScenario
        .filter((spec) => spec.id === "codex-maya")
        .map(({ windows: _windows, plan: _plan, ...spec }) => ({ ...spec, id: "maya-own" })),
);
/** Another member's own, as a manager reads them: no usage, no menu, no handle, nothing to move. */
const mayaGroup = (): HappyAgentAiProviderGroup => {
    const {
        moveTo: _moveTo,
        onAccountMove: _move,
        accountMenu: _menu,
        onAccountMenuSelect: _select,
        onAccountEnabledChange: _pause,
        onAccountsOrder: _order,
        onAccountReset: _reset,
        ...section
    } = sectionOf("private:maya:codex", "Codex", CODEX, mayaCodex, CODEX_WINDOWS, "team");
    return groupOf(
        "private:maya",
        "Maya",
        MEMBER_TILE,
        "Only Maya's agents use these",
        [{ ...section, usagePrivate: true }],
        {
            empty: "Maya has no accounts here yet",
            persistent: true,
        },
    );
};

/** Claude's form in "Add account", on a setup token, nothing typed yet. */
const CLAUDE_TOKEN_FORM: CloudOnboardingProviderDialogProps = {
    provider: "claude",
    ways: ["plan", "token", "key"],
    way: "token",
    team: "Acme",
    saveTo: "team",
    saveToSwitchable: true,
    phase: "idle",
    regionEditable: true,
    onWaySelect: noop,
    onSaveToChange: noop,
    onClose: noop,
    onAddAnother: noop,
    onSignInStart: noop,
    onSignInCodeSubmit: noop,
    onSetupTokenSubmit: noop,
    onApiKeySubmit: noop,
    onAwsKeysSubmit: noop,
};

/** The onboarding AI step's rows, as "Add account" lists them. */
const CONNECT: readonly CloudOnboardingProviderRow[] = [
    {
        id: "chatgpt",
        accounts: Array.from({ length: 9 }, (_, i) => ({
            id: String(i),
            label: `maya${String(i + 1)}@example.com`,
        })),
        onOpen: noop,
    },
    {
        id: "claude",
        accounts: Array.from({ length: 7 }, (_, i) => ({
            id: String(i),
            label: `maya${String(i + 1)}@example.com`,
        })),
        onOpen: noop,
    },
    {
        id: "xai",
        accounts: Array.from({ length: 1 }, (_, i) => ({
            id: String(i),
            label: `maya${String(i + 1)}@example.com`,
        })),
        onOpen: noop,
    },
    {
        id: "plugin",
        providerId: "happy-inference",
        name: "Happy Inference",
        offer: "Team models · Server credits",
        accounts: [],
        onOpen: noop,
    },
    { id: "bedrock", accounts: [], onOpen: noop },
    { id: "custom", accounts: [], onOpen: noop },
];

function Shell(props: {
    readonly category: string;
    readonly title: string;
    readonly description: string;
    readonly children: ReactNode;
}) {
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                height: "100%",
                transform: "translateZ(0)",
            }}
        >
            <HappyAgentSettingsShell
                activeCategoryId={props.category}
                categories={categories}
                description={props.description}
                onCategorySelect={noop}
                onClose={noop}
                title={props.title}
            >
                {props.children}
            </HappyAgentSettingsShell>
        </div>
    );
}

function Inference(props: {
    readonly groups: readonly HappyAgentAiProviderGroup[];
    /** "Add account" shown open: on its provider list, or on one provider's form. */
    readonly plugin?: "new" | "manage";
    readonly connect?: "rows" | CloudOnboardingProviderDialogProps;
    readonly reset?: HappyAgentCloudResetDialogProps;
}) {
    // A dragged order and each account moved to the other group, kept for
    // the page's life as the server would keep them.
    const [orders, ordersSet] = useState<Readonly<Record<string, readonly string[]>>>({});
    const [moved, movedSet] = useState<ReadonlySet<string>>(new Set());
    const groups = props.groups.map((group) => {
        // An account moved here from the other group joins its vendor's table, at its end.
        const arrivals = props.groups
            .filter((other) => other.id !== group.id)
            .flatMap((other) => other.sections)
            .flatMap((section) =>
                section.accounts
                    .filter((account) => moved.has(account.id))
                    .map((account) => ({ section, account })),
            );
        const sections = group.sections.map((section) => {
            const order = orders[section.id];
            const kept = section.accounts.filter((account) => !moved.has(account.id));
            const joined = [
                ...kept,
                ...arrivals
                    .filter((arrival) => arrival.section.name === section.name)
                    .map((arrival) => arrival.account),
            ];
            return {
                ...section,
                accounts: order
                    ? [
                          ...order.flatMap((id) => joined.filter((account) => account.id === id)),
                          ...joined.filter((account) => !order.includes(account.id)),
                      ]
                    : joined,
                ...(section.onAccountsOrder
                    ? {
                          onAccountsOrder: (ids: readonly string[]) =>
                              ordersSet((current) => ({ ...current, [section.id]: ids })),
                      }
                    : {}),
                ...(section.onAccountMove
                    ? {
                          onAccountMove: (id: string) =>
                              movedSet((current) => new Set(current).add(id)),
                      }
                    : {}),
            };
        });
        return { ...group, sections: sections.filter((section) => section.accounts.length > 0) };
    });
    return (
        <Shell
            category="providers"
            description="The models agents run on, and the accounts behind them"
            title="Inference"
        >
            <HappyAgentAiProviders
                connect={{ rows: () => CONNECT }}
                plugin={
                    props.plugin
                        ? {
                              name: "Happy Inference",
                              pluginName: "Happy Inference",
                              saving: false,
                              models: [
                                  { id: "deepseek", name: "DeepSeek V4.1 Flash 1214" },
                                  { id: "kimi", name: "Kimi K3.1 Pro" },
                              ],
                              modelIds: props.plugin === "manage" ? ["deepseek"] : [],
                              onClose: noop,
                              onSave: noop,
                              onModelChange: noop,
                              ...(props.plugin === "manage" ? { onRemove: noop } : {}),
                          }
                        : undefined
                }
                defaultConnectOpen={props.connect !== undefined}
                {...(props.reset ? { reset: props.reset } : {})}
                groups={groups}
                {...(props.connect !== undefined && props.connect !== "rows"
                    ? { provider: props.connect }
                    : {})}
            />
        </Shell>
    );
}

const codexResets = scenarioOf(codexResetsScenario);
const codexResetUsed = scenarioOf(codexResetUsedScenario);

/** Maya's reset in its dialog, at one moment of being used. */
function mayaReset(
    phase: HappyAgentCloudResetDialogProps["phase"],
    extra: Partial<HappyAgentCloudResetDialogProps> = {},
    scenario: Scenario = codexResets,
): HappyAgentCloudResetDialogProps {
    return {
        account: scenario.accounts.find((account) => account.id === "codex-maya")!,
        provider: "Codex",
        phase,
        now: scenario.now,
        zone: ZONE,
        onConfirm: noop,
        onClose: noop,
        ...extra,
    };
}

/** What came of each use, and the rows behind it: only a used reset changes them. */
const RESET_ANSWERS = [
    { step: "17-reset-done", outcome: "reset", label: "Reset used", scenario: codexResetUsed },
    {
        step: "18-reset-nothing",
        outcome: "nothing_to_reset",
        label: "Nothing to reset",
        scenario: codexResets,
    },
    {
        step: "19-reset-no-credit",
        outcome: "no_credit",
        label: "No reset left",
        scenario: codexResetUsed,
    },
    {
        step: "20-reset-already",
        outcome: "already_redeemed",
        label: "Reset already used",
        scenario: codexResetUsed,
    },
] as const;

/** A pool as the picker's header reads it. */
function poolRow(id: string, name: string, tile: IconTileProps, scenario: Scenario) {
    return { id, name, tile, pool: scenario.pool! };
}

const POOLS = [
    poolRow("codex", "Codex", CODEX, codex),
    poolRow("claude", "Claude Code", CLAUDE, teamClaude),
    poolRow("personal", "Personal", PERSONAL_TILE, steve),
];

const MODELS = {
    codex: [
        { id: "gpt-6-astra", label: "GPT-6 Astra", efforts: [] },
        { id: "gpt-6-sol", label: "GPT-6 Sol", efforts: [] },
    ],
    claude: [
        { id: "opus-5-5", label: "Opus 5.5", efforts: [] },
        { id: "fable-5-1", label: "Fable 5.1", efforts: [] },
    ],
    personal: [{ id: "opus-5-5", label: "Opus 5.5", efforts: [] }],
} as const;

/** The picker's catalog on Happy Cloud: each provider's header carries its pool's dial. */
const PICKER_SERVICES: readonly ComposerModelService[] = POOLS.map((row) => ({
    id: row.id,
    label: row.name,
    account: row.id,
    accounts: [
        { id: row.id, label: "Pool", default: true, models: MODELS[row.id as keyof typeof MODELS] },
    ],
    pool: {
        value: row.pool.utilization,
        detail: `Pool: ${String(Math.round(row.pool.utilization))}% used · ${happyAgentCloudPoolDetail(row.pool)}`,
    },
}));

function Picker() {
    const [selection, selectionSet] = useState<ComposerModelSelection>({
        service: "claude",
        account: "claude",
        model: "opus-5-5",
    });
    return (
        <div
            style={{
                display: "flex",
                width: "100%",
                height: "100%",
                alignItems: "flex-end",
                justifyContent: "flex-end",
                padding: "24px",
                boxSizing: "border-box",
                background: "var(--app)",
            }}
        >
            <ComposerModelControl
                onSelect={selectionSet}
                preview={{ panel: "model" }}
                selection={selection}
                services={PICKER_SERVICES}
            />
        </div>
    );
}

/** One account of a cloud provider as the fixture reads it: its credential, and its reading. */
interface CloudPickerAccount {
    readonly id: string;
    readonly label: string;
    readonly state?: HappyAgentCloudCredential["state"];
    readonly enabled?: boolean;
    /** Week and five hours used, and hours until each starts over; absent for an API key. */
    readonly read?: {
        readonly week: number;
        readonly weekIn: number;
        readonly session: number;
        readonly sessionIn: number;
    };
}

const PICKER_NOW = Date.UTC(2026, 10, 25, 22, 40);
const PICKER_HOUR = 3_600_000;

/** A provider's credentials and its usage reading, the pool as the plain mean of the counted ones. */
function cloudPickerProvider(
    id: string,
    name: string,
    vendor: string,
    accounts: readonly CloudPickerAccount[],
): { readonly connection: HappyAgentCloudConnection; readonly usage: HappyAgentCloudUsage } {
    const credentials = accounts.map(
        (account): HappyAgentCloudCredential => ({
            id: account.id,
            vendor,
            kind: account.read ? "oauth" : "api_key",
            label: account.label,
            enabled: account.enabled ?? true,
            state: account.state ?? (account.enabled === false ? "disabled" : "ready"),
            reason: null,
            coolingUntil: null,
        }),
    );
    const reads = accounts.map((account): HappyAgentCloudUsageAccount => {
        const active = (account.enabled ?? true) && account.state !== "invalid";
        return {
            id: account.id,
            label: account.label,
            email: null,
            vendor,
            plan: account.read ? "max" : null,
            active,
            metered: account.read !== undefined,
            utilization: account.read ? Math.max(account.read.week, account.read.session) : null,
            windows: account.read
                ? [
                      {
                          id: "fiveHour",
                          durationMs: 5 * PICKER_HOUR,
                          utilization: account.read.session,
                          resetsAt: PICKER_NOW + account.read.sessionIn * PICKER_HOUR,
                      },
                      {
                          id: "weekly",
                          durationMs: 168 * PICKER_HOUR,
                          utilization: account.read.week,
                          resetsAt: PICKER_NOW + account.read.weekIn * PICKER_HOUR,
                      },
                  ]
                : [],
            sampledAt: account.read ? PICKER_NOW - 4 * 60_000 : null,
            resets: null,
            canReset: false,
        };
    });
    const counted = reads.filter((read) => read.active && read.metered);
    const mean = (values: readonly number[]) =>
        Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
    const windowMean = (windowId: "fiveHour" | "weekly") =>
        mean(
            counted.map(
                (read) => read.windows.find((window) => window.id === windowId)!.utilization,
            ),
        );
    return {
        connection: {
            id,
            name,
            scope: "team",
            vendors: [vendor],
            models: [],
            enabled: true,
            credentialCount: credentials.length,
            credentials,
        },
        usage: {
            providerId: id,
            sampledAt: PICKER_NOW - 4 * 60_000,
            pool:
                counted.length === 0
                    ? null
                    : {
                          accounts: counted.length,
                          utilization: mean(counted.map((read) => read.utilization ?? 0)),
                          windows: [
                              {
                                  id: "fiveHour",
                                  durationMs: 5 * PICKER_HOUR,
                                  utilization: windowMean("fiveHour"),
                              },
                              {
                                  id: "weekly",
                                  durationMs: 168 * PICKER_HOUR,
                                  utilization: windowMean("weekly"),
                              },
                          ],
                      },
            accounts: reads,
        },
    };
}

/** Claude Code's six accounts: one nearly spent, one signed out, one paused, one API key with no reading. */
const PICKER_CLAUDE = cloudPickerProvider("claude", "Claude Code", "claude-code", [
    {
        id: "claude-kirill",
        label: "Kirill Primary",
        read: { week: 93, weekIn: 26, session: 64, sessionIn: 1.2 },
    },
    {
        id: "claude-steve",
        label: "Steve",
        read: { week: 31, weekIn: 70, session: 12, sessionIn: 3.1 },
    },
    {
        id: "claude-research",
        label: "Research",
        read: { week: 48, weekIn: 98, session: 20, sessionIn: 4.4 },
    },
    {
        id: "claude-ops",
        label: "Ops setup token",
        state: "invalid",
        read: { week: 55, weekIn: 40, session: 0, sessionIn: 2 },
    },
    {
        id: "claude-anna",
        label: "Anna",
        enabled: false,
        read: { week: 12, weekIn: 140, session: 0, sessionIn: 5 },
    },
    { id: "claude-key", label: "Anthropic API key" },
]);

const PICKER_CODEX = cloudPickerProvider("codex", "Codex", "codex", [
    {
        id: "codex-kirill",
        label: "Kirill Primary",
        read: { week: 84, weekIn: 30, session: 40, sessionIn: 2 },
    },
    {
        id: "codex-ci",
        label: "CI",
        read: { week: 90, weekIn: 120, session: 35, sessionIn: 0.6 },
    },
]);

const PICKER_PROVIDERS = [PICKER_CLAUDE, PICKER_CODEX];

const PICKER_CLOUD = happyAgentComposerModelCloudProject(
    {
        readings: new Map(
            PICKER_PROVIDERS.map((provider) => [
                provider.usage.providerId,
                { usage: provider.usage },
            ]),
        ),
        refreshing: false,
    },
    {
        connections: PICKER_PROVIDERS.map((provider) => provider.connection),
    } as unknown as HappyAgentCloudProvidersSnapshot,
    PICKER_NOW,
);

/** What the picker gets on Happy Cloud now: every account, and each pool's average. */
const PICKER_USAGE_AFTER: ComposerModelUsage = { ...PICKER_CLOUD, now: PICKER_NOW };

function usageWatchOf(usage: ComposerModelUsage): ComposerModelUsageWatch {
    return { get: () => usage, subscribe: () => () => undefined, refresh: noop };
}

/** The cloud picker's services: each provider a service of one account, the pool. */
const CLOUD_PICKER_SERVICES: readonly ComposerModelService[] = [
    {
        id: "claude",
        label: "Claude Code",
        account: "claude",
        accounts: [{ id: "claude", label: "Claude Code", models: MODELS.claude }],
    },
    {
        id: "codex",
        label: "Codex",
        account: "codex",
        accounts: [{ id: "codex", label: "Codex", models: MODELS.codex }],
    },
];

/** `selection` on `member`, or on any account. */
function memberSelect(
    selection: ComposerModelSelection,
    member: string | undefined,
): ComposerModelSelection {
    const { member: _previous, ...rest } = selection;
    return member === undefined ? rest : { ...rest, member };
}

/** Claude Code's Opus 5.5, on any account or pinned to `pinned`. */
function cloudSelectionOf(pinned?: string): ComposerModelSelection {
    return {
        service: "claude",
        account: "claude",
        model: "opus-5-5",
        ...(pinned === undefined ? {} : { member: pinned }),
    };
}

/** The model picker with Claude Code's accounts open, fed `usage`; `hover` points at one. */
function CloudPicker(props: {
    readonly usage: ComposerModelUsage;
    readonly hover?: string;
    readonly pinned?: string;
}) {
    const [selection, selectionSet] = useState(() => cloudSelectionOf(props.pinned));
    return (
        <div
            style={{
                display: "flex",
                width: "100%",
                height: "100%",
                alignItems: "flex-end",
                justifyContent: "flex-end",
                padding: "24px",
                boxSizing: "border-box",
                background: "var(--app)",
            }}
        >
            <ComposerModelControl
                onMemberSelect={(_pool, member) =>
                    selectionSet((current) => memberSelect(current, member))
                }
                onSelect={selectionSet}
                preview={{
                    panel: "model",
                    accounts: "claude",
                    ...(props.hover
                        ? { poolMemberHover: { pool: "claude", member: props.hover } }
                        : {}),
                }}
                selection={selection}
                onAccountsManage={async () => undefined}
                services={CLOUD_PICKER_SERVICES}
                usageWatch={usageWatchOf(props.usage)}
            />
        </div>
    );
}

/** Kirill Primary's week, spent: the cloud has moved the chat off it. */
const PICKER_USAGE_SPENT: ComposerModelUsage = {
    ...PICKER_USAGE_AFTER,
    accounts: new Map(
        Array.from(PICKER_USAGE_AFTER.accounts, ([id, usage]) => [
            id,
            id === "claude-kirill" && usage.week
                ? {
                      ...usage,
                      week: { ...usage.week, usedPercent: 100, blocking: true },
                      limit: { state: "blocked" as const, resets: usage.week.resets?.slice(7) },
                  }
                : usage,
        ]),
    ),
};

/** A Claude Code account as a chat names it; a private one's label never reaches the chat. */
function chatAccount(credentialId: string, label: string | null): HappyAgentCloudChatAccount {
    return {
        vendor: "claude-code",
        credentialId,
        label,
        private: label === null,
        ownerUserId: label === null ? "user-anna" : null,
    };
}

/**
 * The switch-overs the transcript shows: to a team account, to another
 * member's private one, and a requested account that could not serve.
 */
const SWITCH_TO_TEAM = happyAgentCloudAccountNoticeText({
    kind: "account_switched",
    from: chatAccount("claude-kirill", "Kirill Primary"),
    to: chatAccount("claude-steve", "Steve"),
    reason: "usage_limit",
    window: "weekly",
    until: PICKER_NOW + 26 * PICKER_HOUR,
    at: PICKER_NOW,
});
const SWITCH_TO_PRIVATE = happyAgentCloudAccountNoticeText({
    kind: "account_switched",
    from: chatAccount("claude-steve", "Steve"),
    to: chatAccount("claude-anna-private", null),
    reason: "rate_limited",
    window: null,
    until: PICKER_NOW + PICKER_HOUR / 4,
    at: PICKER_NOW,
});
const SWITCH_REFUSED = happyAgentCloudAccountNoticeText({
    kind: "account_unavailable",
    account: chatAccount("claude-ops", "Ops setup token"),
    current: chatAccount("claude-steve", "Steve"),
    reason: "signed_out",
    window: null,
    until: null,
    at: PICKER_NOW,
});

/**
 * A chat pinned to Kirill Primary, moved by the cloud when its week ran out:
 * the transcript says so in one muted line, and the pill follows to Steve.
 * Below, the lines when the account taken is another member's private one,
 * and when an account asked for cannot serve.
 */
function CloudSwitchOver() {
    const [selection, selectionSet] = useState(() => cloudSelectionOf("claude-steve"));
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                height: "100%",
                gap: "12px",
                padding: "32px",
                boxSizing: "border-box",
                background: "var(--app)",
            }}
        >
            <Message author="You" body="Rename the sync worker's queue to inbox." own time="3:12" />
            <Message
                agent
                author="Happy"
                body="Renaming it across the worker and its tests."
                brandAvatar
                time="3:12"
            />
            <SystemNotice align="start" icon="repeat" text={SWITCH_TO_TEAM} />
            <Message
                agent
                author="Happy"
                body="Done: the queue is inbox everywhere, and the tests pass."
                brandAvatar
                time="3:14"
            />
            <SystemNotice align="start" icon="repeat" text={SWITCH_TO_PRIVATE} />
            <SystemNotice align="start" icon="repeat" text={SWITCH_REFUSED} />
            <div
                style={{
                    display: "flex",
                    flex: "1 1 auto",
                    alignItems: "flex-end",
                    justifyContent: "flex-end",
                }}
            >
                <ComposerModelControl
                    onSelect={selectionSet}
                    selection={selection}
                    services={CLOUD_PICKER_SERVICES}
                    usageWatch={usageWatchOf(PICKER_USAGE_SPENT)}
                />
            </div>
        </div>
    );
}

/** One screen of the flow, at each window size. */
function Screens(props: {
    readonly step: string;
    readonly label: string;
    readonly detail: string;
    /** Windows tall enough to show the whole page, where its length is the point. */
    readonly windows?: readonly { readonly width: number; readonly height: number }[];
    readonly children: () => ReactNode;
}) {
    return (
        <>
            {(props.windows ?? WINDOWS).map((window) => (
                <FullScreenSpecimen
                    detail={props.detail}
                    key={window.width}
                    label={props.label}
                    number={`${props.step.slice(0, 2)}·${String(window.width)}`}
                    screen={`${props.step}-${String(window.width)}x${String(window.height)}`}
                    window={window}
                >
                    {props.children()}
                </FullScreenSpecimen>
            ))}
        </>
    );
}

/**
 * Happy Cloud's accounts in Settings › Inference: the two groups — the
 * team's and the reader's own — each with a dial per vendor for its tightest
 * window and a table per vendor, rows dragged into an
 * order and moved to the other group from their right-click menu; a manager's
 * view of a member's own; the empty states; then the same dial in the model
 * picker, and Add account as onboarding connects AI.
 */
export function CloudAccountUsageFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud accounts in two groups, the team's and the reader's own, each with a dial per vendor, marked with its logo, for what that vendor's tightest window has left, and a table per vendor. Every account is listed with what each quota window has left and when it resets; a hovered row shows its edit button and a drag handle, rows are dragged into an order the server keeps, and a right-click moves one to the other group."
            title="Cloud account usage"
            width={WINDOWS[0].width + 96}
        >
            <Screens
                detail="The team's group with Claude Code and Codex, and the reader's own, each with a dial per vendor between its mark and its name"
                label="Groups"
                step="01-groups"
                windows={[
                    { width: 1280, height: 1900 },
                    { width: 760, height: 2100 },
                ]}
            >
                {() => <Inference groups={[teamGroup(), personalGroup()]} />}
            </Screens>
            <Screens
                detail="A row hovered, dragged within its table, or right-clicked: its edit button and drag handle over its right edge, and Move to Personal"
                label="Hover, drag and move"
                step="02-rows"
                windows={[
                    { width: 1280, height: 792 },
                    { width: 760, height: 792 },
                ]}
            >
                {() => <Inference groups={[teamGroup(), personalGroup()]} />}
            </Screens>
            <Screens
                detail="A manager also reads each member's own accounts, which only their owner changes"
                label="Members"
                step="03-members"
                windows={[
                    { width: 1280, height: 1500 },
                    { width: 760, height: 1700 },
                ]}
            >
                {() => <Inference groups={[codexOnlyTeam(), personalGroup(), mayaGroup()]} />}
            </Screens>
            <Screens
                detail="The reader's own with no account yet, with the button that adds one there"
                label="Empty Personal"
                step="04-empty-personal"
                windows={[
                    { width: 1280, height: 1000 },
                    { width: 760, height: 1100 },
                ]}
            >
                {() => <Inference groups={[codexOnlyTeam(), personalGroup(true)]} />}
            </Screens>
            <Screens detail="No account anywhere yet" label="No accounts" step="05-no-accounts">
                {() => (
                    <Inference
                        groups={[codexOnlyTeam(), personalGroup(true)].map((group) => ({
                            ...group,
                            sections: [],
                        }))}
                    />
                )}
            </Screens>
            <Screens
                detail="The model picker's provider headers each carry their pool's dial; the number shows once it is past 75%. The tooltip says the total and each window"
                label="Model picker"
                step="06-picker"
            >
                {() => <Picker />}
            </Screens>
            <Screens
                detail="Every account the provider routes through is listed under it with what its week has left, or Signed out in red, or Paused; an API key has no reading. The provider's own row and the footer show the pool: the plain mean of the counted accounts' weeks and sessions, when the next of them starts over, and when it was read. Manage accounts, in the list's footer, opens Settings › Inference. Codex's pool is running low, so its header warns with its ring"
                label="Cloud picker accounts"
                step="11-picker-accounts"
            >
                {() => <CloudPicker usage={PICKER_USAGE_AFTER} />}
            </Screens>
            <Screens
                detail="Pointing at an account shows its own week and session below the list, as a local account's does"
                label="Cloud picker, one account"
                step="12-picker-account"
            >
                {() => <CloudPicker hover="claude-kirill" usage={PICKER_USAGE_AFTER} />}
            </Screens>
            <Screens
                detail="The pool's own row is Any account, the default: the chat starts on whichever account the cloud picks. Each account under it is a choice too, with its gauge; one signed out or paused cannot be picked. The footer shows the pool's average"
                label="Cloud picker, any account"
                step="r3-1-any-account"
            >
                {() => <CloudPicker usage={PICKER_USAGE_AFTER} />}
            </Screens>
            <Screens
                detail="Pinned to Kirill Primary: the check moves to it, the model list's header names it, and the footer shows its own week and session"
                label="Cloud picker, pinned"
                step="r3-2-pinned"
            >
                {() => <CloudPicker pinned="claude-kirill" usage={PICKER_USAGE_AFTER} />}
            </Screens>
            <Screens
                detail="Kirill Primary's week ran out, so the cloud moved the chat to Steve: the transcript says so in one muted line, and the pill follows. Another member's private account is never named"
                label="Switch-over"
                step="r3-3-switch"
            >
                {() => <CloudSwitchOver />}
            </Screens>
            <Screens
                detail="After the switch-over the picker follows too: the check is on Steve, and Kirill Primary is spent until its week starts over"
                label="Cloud picker, after a switch-over"
                step="r3-4-after-switch"
            >
                {() => <CloudPicker pinned="claude-steve" usage={PICKER_USAGE_SPENT} />}
            </Screens>
            <Screens
                detail="Add account opens onboarding's own provider rows in one card"
                label="Add account"
                step="08-add-account"
            >
                {() => <Inference connect="rows" groups={[teamGroup()]} />}
            </Screens>
            <Screens
                detail="A plugin grants access to team models and uses server credits"
                label="Add Happy Inference"
                step="09-add-plugin-provider"
            >
                {() => <Inference plugin="new" groups={[teamGroup()]} />}
            </Screens>
            <Screens
                detail="Change which models the team can use or remove the provider"
                label="Manage Happy Inference"
                step="10-manage-plugin-provider"
            >
                {() => <Inference plugin="manage" groups={[teamGroup()]} />}
            </Screens>
            <Screens
                detail="Before the cluster reads any Claude token: Claude Code has no dial and no average, and every row says it has no usage yet"
                label="No readings"
                step="12-no-readings"
                windows={[
                    { width: 1280, height: 1500 },
                    { width: 760, height: 1700 },
                ]}
            >
                {() => <Inference groups={[teamGroup(claudeTokensUnread)]} />}
            </Screens>
            <Screens
                detail="Add account, on Claude's setup token: the same card as the provider list, its title where it was; back returns to the list"
                label="Add account: a provider"
                step="13-add-account-claude"
            >
                {() => <Inference connect={CLAUDE_TOKEN_FORM} groups={[teamGroup()]} />}
            </Screens>
            <Screens
                detail="Accounts with resets banked at the vendor say how many and when the first expires, in a column after their windows; a hovered row offers Use reset. An account named for something else says its address. On a server that sends no resets the column is absent, as in Groups"
                label="Banked resets"
                step="14-resets"
                windows={[
                    { width: 1280, height: 792 },
                    { width: 760, height: 792 },
                ]}
            >
                {() => <Inference groups={[codexOnlyTeam(codexResets)]} />}
            </Screens>
            <Screens
                detail="Using a reset cannot be undone, so it asks first: the account, and what is used now"
                label="Use a reset"
                step="15-reset-confirm"
            >
                {() => (
                    <Inference groups={[codexOnlyTeam(codexResets)]} reset={mayaReset("confirm")} />
                )}
            </Screens>
            <Screens
                detail="While it is sent nothing in the dialog can be pressed"
                label="Using the reset"
                step="16-reset-sending"
            >
                {() => (
                    <Inference groups={[codexOnlyTeam(codexResets)]} reset={mayaReset("sending")} />
                )}
            </Screens>
            {RESET_ANSWERS.map((answer) => (
                <Screens
                    detail="The answer takes the question's place, beside the account's figures after it"
                    key={answer.step}
                    label={answer.label}
                    step={answer.step}
                >
                    {() => (
                        <Inference
                            groups={[codexOnlyTeam(answer.scenario)]}
                            reset={mayaReset("done", { outcome: answer.outcome }, answer.scenario)}
                        />
                    )}
                </Screens>
            ))}
            <Screens
                detail="A failure leaves the row as it was, says why, and can be tried again as the same request"
                label="Reset failed"
                step="21-reset-failed"
            >
                {() => (
                    <Inference
                        groups={[codexOnlyTeam(codexResets)]}
                        reset={mayaReset("failed", {
                            error: "Codex did not answer. Try again in a moment.",
                        })}
                    />
                )}
            </Screens>
        </ComponentPage>
    );
}
