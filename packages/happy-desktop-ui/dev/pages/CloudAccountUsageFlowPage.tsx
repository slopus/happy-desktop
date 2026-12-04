import { useState, type ReactNode } from "react";
import {
    ComposerModelControl,
    HappyAgentAiProviders,
    HappyAgentSettingsShell,
    happyAgentCloudPoolDetail,
    type ComposerModelSelection,
    type ComposerModelService,
    type HappyAgentAiProviderCredentialRow,
    type HappyAgentAiProviderPool,
    type HappyAgentAiProviderRow,
    type HappyAgentAiProviderSheetProps,
    type HappyAgentCloudAccount,
    type HappyAgentSettingsCategory,
    type IconTileProps,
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

/** A provider of the page: its name and mark, the vendor its tokens name, and its accounts as read. */
interface Provider {
    readonly id: string;
    readonly name: string;
    readonly tile: IconTileProps;
    readonly vendor: string;
    readonly scenario: Scenario;
    readonly named?: boolean;
}

const CODEX_PROVIDER: Provider = {
    id: "codex",
    name: "Codex",
    tile: CODEX,
    vendor: "ChatGPT",
    scenario: codex,
};
const CLAUDE_PROVIDER: Provider = {
    id: "claude",
    name: "Claude Code",
    tile: CLAUDE,
    vendor: "Claude",
    scenario: claude,
};
const RESEARCH_PROVIDER: Provider = {
    id: "research",
    name: "Research",
    tile: RESEARCH_TILE,
    vendor: "ChatGPT",
    scenario: research,
    named: true,
};
const EVALS_PROVIDER: Provider = {
    id: "evals",
    name: "Evals",
    tile: EVALS_TILE,
    vendor: "ChatGPT",
    scenario: evals,
    named: true,
};
const OPENAI_PROVIDER: Provider = {
    id: "openai",
    name: "OpenAI",
    tile: CODEX,
    vendor: "OpenAI",
    scenario: openai,
};

function tokensText(count: number): string {
    return count === 1 ? "1 token" : `${String(count)} tokens`;
}

/** A provider's row in the list: its tokens and how much of its pool is used. */
function rowOf(provider: Provider): HappyAgentAiProviderRow {
    const { accounts, pool } = provider.scenario;
    const invalid = accounts.some((account) => account.state === "invalid");
    const tokens = pool
        ? `${tokensText(accounts.length)} · ${String(Math.round(pool.utilization))}% used`
        : tokensText(accounts.length);
    return {
        id: provider.id,
        name: provider.name,
        tile: provider.tile,
        meta: invalid ? `${tokens} · Needs attention` : tokens,
        tone: invalid ? "danger" : "ok",
    };
}

/** An account as its token reads in the sheet: what it is, how it stands, and its windows. */
function credentialOf(
    provider: Provider,
    account: HappyAgentCloudAccount,
): HappyAgentAiProviderCredentialRow {
    const vendor = account.tile?.mark === "grok" ? "Grok" : provider.vendor;
    const kind =
        account.plan === "API key" || account.plan === "Setup token"
            ? account.plan
            : `Subscription${account.plan ? ` · ${account.plan}` : ""}`;
    return {
        id: account.id,
        label: account.label,
        meta: `${vendor} · ${kind}`,
        enabled: account.enabled,
        state: account.state,
        ...(account.coolingUntil === undefined
            ? {}
            : {
                  coolingUntil: new Date(account.coolingUntil).toLocaleTimeString(ZONE.locale, {
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: ZONE.timeZone,
                  }),
              }),
        ...(account.plan === "API key"
            ? { replaceWith: "key" as const }
            : account.plan === "Setup token"
              ? { replaceWith: "token" as const }
              : { reauth: true }),
        ...(account.windows.length > 0 ? { windows: account.windows } : {}),
    };
}

/** One provider's sheet: its pool's total and its tokens, each with its windows. */
function sheetOf(provider: Provider): HappyAgentAiProviderSheetProps {
    const { accounts, pool, now } = provider.scenario;
    return {
        name: provider.name,
        tile: provider.tile,
        meta: `Team · ${tokensText(accounts.length)}`,
        ...(pool && pool.accounts >= 2 ? { pool } : {}),
        now,
        zone: ZONE,
        credentials: accounts.map((account) => credentialOf(provider, account)),
        editable: true,
        onClose: noop,
        onCredentialEnabledChange: noop,
        onCredentialRenameOpen: noop,
        onCredentialReplaceOpen: noop,
        onCredentialRemoveOpen: noop,
        onCredentialReauth: noop,
        onActionCancel: noop,
        onCredentialLabelSave: noop,
        onCredentialSecretSave: noop,
        onCredentialConnectionOpen: noop,
        onCredentialConnectionSave: noop,
        onCredentialRemove: noop,
        onAdd: noop,
        ...(provider.named ? { onRename: noop } : {}),
        onNameSave: noop,
    };
}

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
    readonly providers: readonly Provider[];
    /** Every pool at the page's head; left out where a screen is about one provider. */
    readonly pools?: readonly HappyAgentAiProviderPool[];
    /** The provider whose sheet is open. */
    readonly open?: Provider;
}) {
    return (
        <Shell
            category="providers"
            description="The models agents run on, and the accounts behind them"
            title="Inference"
        >
            <HappyAgentAiProviders
                {...(props.open ? { detail: sheetOf(props.open) } : {})}
                onAdd={noop}
                onProviderOpen={noop}
                onScopeChange={noop}
                pools={props.pools ?? []}
                providers={props.providers.map(rowOf)}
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
 * Happy Cloud's pools of accounts: in Settings › Inference, every pool at the
 * head and each provider's row with what it has used; a provider's sheet
 * with its total and its windows, and each token's own windows with when
 * they reset — low, high and spent; then the same dial in the model picker.
 */
export function CloudAccountUsageFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud providers and the accounts they pool, every account counted the same. The dial is the pool's total: the plain mean of its active, metered accounts' used shares, amber from 75%, red from 90%. Beside it each window's mean share on a bar. A provider's sheet lists its tokens, each with its own windows and when they reset."
            title="Cloud account usage"
            width={WINDOWS[0].width + 96}
        >
            <Screens
                detail="Every pool at the head, then each provider's row with what its pool has used. Claude Code: most accounts past three quarters of their week, so its total is amber"
                label="Providers"
                step="01-providers"
            >
                {() => (
                    <Inference
                        pools={HEAD_POOLS}
                        providers={[CODEX_PROVIDER, CLAUDE_PROVIDER, RESEARCH_PROVIDER]}
                    />
                )}
            </Screens>
            <Screens
                detail="Codex opened: its total and windows, then each token with its own windows and when they reset; API keys have none"
                label="A provider opened"
                step="02-provider"
            >
                {() => <Inference open={CODEX_PROVIDER} providers={[CODEX_PROVIDER]} />}
            </Screens>
            <Screens
                detail="Research: every account spent or nearly so, one resting until its week starts over. Total past 90%: red"
                label="Running out"
                step="03-running-out"
            >
                {() => <Inference open={RESEARCH_PROVIDER} providers={[RESEARCH_PROVIDER]} />}
            </Screens>
            <Screens
                detail="Claude Code opened: five hours, week and Fable week for each account"
                label="Three windows"
                step="04-account-windows"
            >
                {() => <Inference open={CLAUDE_PROVIDER} providers={[CLAUDE_PROVIDER]} />}
            </Screens>
            <Screens
                detail="Five providers: three pools, a named provider with one metered account and a key of another vendor, and a lone key"
                label="Five providers"
                step="05-five-providers"
            >
                {() => (
                    <Inference
                        pools={HEAD_POOLS}
                        providers={[
                            CODEX_PROVIDER,
                            CLAUDE_PROVIDER,
                            RESEARCH_PROVIDER,
                            EVALS_PROVIDER,
                            OPENAI_PROVIDER,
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
        </ComponentPage>
    );
}
