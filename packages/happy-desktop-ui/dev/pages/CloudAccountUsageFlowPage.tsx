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
    Message,
    SystemNotice,
    happyAgentCloudPoolDetail,
    happyAgentComposerModelCloudProject,
    happyAgentCloudAccountNoticeText,
    type ComposerModelUsage,
    type ComposerModelUsageWatch,
    type ComposerModelSelection,
    type ComposerModelService,
    type HappyAgentAiProviderBlock,
    type HappyAgentAiProviderPool,
    type HappyAgentCloudAccountsProps,
    type CloudOnboardingProviderRow,
    type HappyAgentSettingsCategory,
    type IconTileProps,
    type MenuItem,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    claudeScenario,
    CLAUDE,
    codexScenario,
    CODEX,
    evalsScenario,
    openaiScenario,
    researchScenario,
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
    { group: "Agents", icon: "doc", id: "instructions", label: "Instructions", tone: "purple" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
];

const codex = scenarioOf(codexScenario);
const claude = scenarioOf(claudeScenario);
const research = scenarioOf(researchScenario);
const evals = scenarioOf(evalsScenario);
const openai = scenarioOf(openaiScenario);
const RESEARCH_TILE: IconTileProps = { icon: "spark", tone: "purple" };
const EVALS_TILE: IconTileProps = { ionicon: "layers-outline", tone: "indigo" };

const RENAME_MENU: readonly MenuItem[] = [
    { kind: "item", id: "rename", label: "Rename provider", icon: "edit" },
];

const ACCOUNT_MENU: readonly MenuItem[] = [
    { kind: "item", id: "rename", label: "Rename", icon: "edit" },
    { kind: "item", id: "reauth", label: "Sign in again", icon: "repeat" },
    { kind: "separator" },
    { kind: "item", id: "remove", label: "Remove", icon: "trash", danger: true },
];

type Pinned = Pick<HappyAgentCloudAccountsProps, "defaultExpanded" | "defaultOpenAccountId">;

function blockOf(
    id: string,
    name: string,
    tile: IconTileProps,
    scenario: Scenario,
    pinned: Pinned = {},
    named = false,
): HappyAgentAiProviderBlock {
    const count = scenario.accounts.length;
    const pooled = scenario.pool?.accounts ?? 0;
    return {
        id,
        name,
        tile,
        meta: `Team · ${String(count)} ${count === 1 ? "account" : "accounts"}${pooled >= 2 ? (pooled === count ? ", all pooled" : `, ${String(pooled)} pooled`) : ""}`,
        now: scenario.now,
        zone: ZONE,
        pool: scenario.pool,
        accounts: scenario.accounts,
        ...(named ? { menu: RENAME_MENU, onMenuSelect: noop } : {}),
        accountMenu: () => ACCOUNT_MENU,
        onAccountMenuSelect: noop,
        onAccountEnabledChange: noop,
        onAccountAdd: noop,
        ...pinned,
    };
}

const codexBlock = (pinned?: Pinned) => blockOf("codex", "Codex", CODEX, codex, pinned);
const claudeBlock = (pinned?: Pinned) => blockOf("claude", "Claude Code", CLAUDE, claude, pinned);
const researchBlock = (pinned?: Pinned) =>
    blockOf("research", "Research", RESEARCH_TILE, research, pinned, true);
const evalsBlock = () => blockOf("evals", "Evals", EVALS_TILE, evals, {}, true);
const openaiBlock = () => blockOf("openai", "OpenAI", CODEX, openai);

/** The onboarding AI step's rows, as "Add provider" lists them. */
const CONNECT: readonly CloudOnboardingProviderRow[] = [
    { id: "chatgpt", accounts: 9, onOpen: noop },
    { id: "claude", accounts: 6, onOpen: noop },
    { id: "xai", accounts: 1, onOpen: noop },
    { id: "bedrock", accounts: 0, onOpen: noop },
    { id: "custom", accounts: 0, onOpen: noop },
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
    readonly providers: readonly HappyAgentAiProviderBlock[];
    /** Every pool at the page's head; left out where a screen is about one block. */
    readonly pools?: readonly HappyAgentAiProviderPool[];
    /** The rows "Add provider" lists, shown open. */
    readonly connect?: readonly CloudOnboardingProviderRow[];
}) {
    return (
        <Shell
            category="providers"
            description="The models agents run on, and the accounts behind them"
            title="Inference"
        >
            <HappyAgentAiProviders
                connectRows={props.connect ?? CONNECT}
                defaultConnectOpen={props.connect !== undefined}
                onScopeChange={noop}
                pools={props.pools ?? []}
                providers={props.providers}
                scope="team"
            />
        </Shell>
    );
}

/** A pool as the picker's header and Inference's head read it. */
function poolRow(id: string, name: string, tile: IconTileProps, scenario: Scenario) {
    return { id, name, tile, pool: scenario.pool! };
}

const POOLS = [
    poolRow("codex", "Codex", CODEX, codex),
    poolRow("claude", "Claude Code", CLAUDE, claude),
    poolRow("research", "Research", RESEARCH_TILE, research),
];

const HEAD_POOLS: readonly HappyAgentAiProviderPool[] = POOLS.map((row) => ({
    id: row.id,
    name: row.name,
    tile: row.tile,
    utilization: row.pool.utilization,
    detail: happyAgentCloudPoolDetail(row.pool),
}));

const MODELS = {
    codex: [
        { id: "gpt-6-astra", label: "GPT-6 Astra", efforts: [] },
        { id: "gpt-6-sol", label: "GPT-6 Sol", efforts: [] },
    ],
    claude: [
        { id: "opus-5-5", label: "Opus 5.5", efforts: [] },
        { id: "fable-5-1", label: "Fable 5.1", efforts: [] },
    ],
    research: [{ id: "gpt-6-astra", label: "GPT-6 Astra", efforts: [] }],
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
 * Happy Cloud's pools of accounts: in Settings › Inference, each provider's
 * total and its windows, and a row per account with what it has used — low,
 * high and spent — an account's own windows opened, many providers at once;
 * then the same dial in the model picker and on Usage, and Add provider as
 * onboarding connects AI.
 */
export function CloudAccountUsageFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud providers and the accounts they pool, every account counted the same. The dial is the pool's total: the plain mean of its active, metered accounts' used shares, amber from 75%, red from 90%. Beside it each window's mean share on a bar. Each account's row says what it has used on a bar and in numbers; it opens the account's own windows, each with when it resets."
            title="Cloud account usage"
            width={WINDOWS[0].width + 96}
        >
            <Screens
                detail="Codex: comfortably used. Claude Code: most accounts past three quarters of their week, so its total is amber"
                label="Providers"
                step="01-providers"
            >
                {() => <Inference pools={HEAD_POOLS} providers={[codexBlock(), claudeBlock()]} />}
            </Screens>
            <Screens
                detail="Research: every account spent or nearly so, one resting until its week starts over. Total past 90%: red"
                label="Running out"
                step="02-running-out"
            >
                {() => <Inference providers={[researchBlock()]} />}
            </Screens>
            <Screens
                detail="Show all opens the other four rows in place"
                label="All accounts"
                step="03-all-accounts"
            >
                {() => <Inference providers={[codexBlock({ defaultExpanded: true })]} />}
            </Screens>
            <Screens
                detail="ci@, opened: its plan, and each window's bar with when it resets; its five hours are spent"
                label="An account opened"
                step="04-account-ci"
            >
                {() => <Inference providers={[codexBlock({ defaultOpenAccountId: "codex-ci" })]} />}
            </Screens>
            <Screens
                detail="Five providers: three pools, a named provider with one metered account and a key of another vendor, and a lone key — rows only, no total"
                label="Five providers"
                step="05-five-providers"
                windows={[
                    { width: 1280, height: 1600 },
                    { width: 760, height: 1640 },
                ]}
            >
                {() => (
                    <Inference
                        pools={HEAD_POOLS}
                        providers={[
                            codexBlock(),
                            claudeBlock(),
                            researchBlock(),
                            evalsBlock(),
                            openaiBlock(),
                        ]}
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
                detail="Inference leads with every pool, two to a line: its dial, what it has used, and each window; then each provider's block"
                label="Pools at the head"
                step="07-pools-head"
            >
                {() => <Inference pools={HEAD_POOLS} providers={[researchBlock()]} />}
            </Screens>
            <Screens
                detail="Add provider opens onboarding's own AI step in a dialog: the same rows, and each provider's own dialog from them"
                label="Add provider"
                step="08-add-provider"
            >
                {() => <Inference connect={CONNECT} providers={[codexBlock(), claudeBlock()]} />}
            </Screens>
            <Screens
                detail="A Claude account, opened: its five hours, its week and its Fable week, each with when it resets"
                label="Three windows"
                step="09-account-windows"
            >
                {() => (
                    <Inference providers={[claudeBlock({ defaultOpenAccountId: "claude-maya" })]} />
                )}
            </Screens>
        </ComponentPage>
    );
}
