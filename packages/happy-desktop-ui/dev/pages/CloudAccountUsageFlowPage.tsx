import { useState, type ReactNode } from "react";
import {
    ComposerModelControl,
    HappyAgentAiProviders,
    HappyAgentSettingsShell,
    happyAgentCloudColumns,
    happyAgentCloudPoolDetail,
    happyAgentCloudPoolSummary,
    type ComposerModelSelection,
    type ComposerModelService,
    type HappyAgentAiProviderBlock,
    type HappyAgentAiProviderPool,
    type HappyAgentCloudAccountsProps,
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
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
];

const codex = scenarioOf(codexScenario);
const research = scenarioOf(researchScenario);
const evals = scenarioOf(evalsScenario);
const openai = scenarioOf(openaiScenario);
const claudeTokens = scenarioOf(claudeTokensScenario);
const claudeTokensUnread = scenarioOf(claudeTokensUnreadScenario);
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

type Pinned = Pick<HappyAgentCloudAccountsProps, "defaultExpanded">;

/** Whose it is, how many accounts, and any that are signed out or paused. */
function metaOf(scenario: Scenario): string {
    const count = scenario.accounts.length;
    const signedOut = scenario.accounts.filter((account) => account.state === "invalid").length;
    const paused = scenario.accounts.filter(
        (account) =>
            account.state !== "invalid" && (!account.enabled || account.state === "disabled"),
    ).length;
    return [
        "Team",
        `${String(count)} ${count === 1 ? "account" : "accounts"}`,
        ...(signedOut > 0 ? [`${String(signedOut)} signed out`] : []),
        ...(paused > 0 ? [`${String(paused)} paused`] : []),
    ].join(" · ");
}

function blockOf(
    id: string,
    name: string,
    tile: IconTileProps,
    scenario: Scenario,
    pinned: Pinned = {},
    named = false,
    /** The vendor's windows, where none is read yet; what the accounts report otherwise. */
    columns: readonly HappyAgentCloudWindowId[] = happyAgentCloudColumns(
        scenario.accounts.flatMap((account) => account.windows.map((window) => window.id)),
    ),
): HappyAgentAiProviderBlock {
    return {
        id,
        name,
        tile,
        meta: metaOf(scenario),
        now: scenario.now,
        zone: ZONE,
        pool: scenario.pool,
        columns,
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
/** Claude Code, the same seven setup tokens on every screen. */
const claudeBlock = (pinned?: Pinned) =>
    blockOf("claude", "Claude Code", CLAUDE, claudeTokens, pinned);
const researchBlock = (pinned?: Pinned) =>
    blockOf("research", "Research", RESEARCH_TILE, research, pinned, true);
const evalsBlock = () => blockOf("evals", "Evals", EVALS_TILE, evals, {}, true);
const openaiBlock = () => blockOf("openai", "OpenAI", CODEX, openai);
const claudeTokensUnreadBlock = () =>
    blockOf(
        "claude",
        "Claude Code",
        CLAUDE,
        claudeTokensUnread,
        {},
        false,
        happyAgentCloudColumns(["weekly", "fableWeekly", "fiveHour"]),
    );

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
    { id: "chatgpt", accounts: 9, onOpen: noop },
    { id: "claude", accounts: 7, onOpen: noop },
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
    /** "Add account" shown open: on its provider list, or on one provider's form. */
    readonly connect?: "rows" | CloudOnboardingProviderDialogProps;
}) {
    return (
        <Shell
            category="providers"
            description="The models agents run on, and the accounts behind them"
            title="Inference"
        >
            <HappyAgentAiProviders
                connect={{ rows: CONNECT }}
                defaultConnectOpen={props.connect !== undefined}
                pools={props.pools ?? []}
                providers={props.providers}
                {...(props.connect !== undefined && props.connect !== "rows"
                    ? { provider: props.connect }
                    : {})}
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
    poolRow("claude", "Claude Code", CLAUDE, claudeTokens),
    poolRow("research", "Research", RESEARCH_TILE, research),
];

const HEAD_POOLS: readonly HappyAgentAiProviderPool[] = POOLS.map((row) => ({
    id: row.id,
    name: row.name,
    tile: row.tile,
    ...happyAgentCloudPoolSummary(row.pool),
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
 * then the same dial in the model picker and on Usage, and Add account as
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
                detail="Each pool at the head by what its tightest window has left, the same numbers as its table's Average row"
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
                detail="Inference leads with every pool, two to a line: its dial, what it has used, and each window; then each provider's block"
                label="Pools at the head"
                step="07-pools-head"
            >
                {() => <Inference pools={HEAD_POOLS} providers={[researchBlock()]} />}
            </Screens>
            <Screens
                detail="Add account opens onboarding's own provider rows in one card, kept for the team unless the save line says otherwise"
                label="Add account"
                step="08-add-account"
            >
                {() => <Inference connect="rows" providers={[codexBlock(), claudeBlock()]} />}
            </Screens>
            <Screens
                detail="Claude Code's seven setup tokens as a table: what each has left of its week, its Fable week and its session, and when each starts over; one not read yet, one signed out, one paused. Codex under it has only its own windows, the week and the session"
                label="Accounts table"
                step="10-table"
                windows={[
                    { width: 1280, height: 1360 },
                    { width: 760, height: 1500 },
                ]}
            >
                {() => (
                    <Inference
                        pools={HEAD_POOLS.filter((pool) => pool.id !== "research")}
                        providers={[claudeBlock({ defaultExpanded: true }), codexBlock()]}
                    />
                )}
            </Screens>
            <Screens
                detail="All seven shown: each row ends in its edit button"
                label="Accounts table, all rows"
                step="11-table-open"
                windows={[
                    { width: 1280, height: 792 },
                    { width: 760, height: 792 },
                ]}
            >
                {() => (
                    <Inference
                        providers={[
                            claudeBlock({
                                defaultExpanded: true,
                            }),
                        ]}
                    />
                )}
            </Screens>
            <Screens
                detail="Before the cluster reads any Claude token: Usage still lists Claude Code, with no usage yet; no average, every row says it has no usage yet"
                label="No readings"
                step="12-no-readings"
                windows={[
                    { width: 1280, height: 1100 },
                    { width: 760, height: 1200 },
                ]}
            >
                {() => (
                    <Inference
                        pools={[
                            HEAD_POOLS.find((pool) => pool.id === "codex")!,
                            {
                                id: "claude",
                                name: "Claude Code",
                                tile: CLAUDE,
                                detail: "7 accounts",
                            },
                        ]}
                        providers={[claudeTokensUnreadBlock(), codexBlock()]}
                    />
                )}
            </Screens>
            <Screens
                detail="Add account, on Claude's setup token: the same card as the provider list, its title and save line where they were; back returns to the list"
                label="Add account: a provider"
                step="13-add-account-claude"
            >
                {() => (
                    <Inference
                        connect={CLAUDE_TOKEN_FORM}
                        providers={[claudeBlock(), codexBlock()]}
                    />
                )}
            </Screens>
        </ComponentPage>
    );
}
