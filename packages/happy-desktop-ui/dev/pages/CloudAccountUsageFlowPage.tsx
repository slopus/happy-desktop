import { useState, type ReactNode } from "react";
import {
    ComposerModelControl,
    HappyAgentAiProviders,
    HappyAgentSettingsShell,
    happyAgentCloudPoolDetail,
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
