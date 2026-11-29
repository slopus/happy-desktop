import type { ReactNode } from "react";
import {
    HappyAgentAiProviders,
    HappyAgentSettingsShell,
    type HappyAgentAiProviderBlock,
    type HappyAgentCloudAccountsProps,
    type HappyAgentSettingsCategory,
    type IconTileProps,
    type MenuItem,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    claudeAccounts,
    CLAUDE,
    codexAccounts,
    CODEX,
    HORIZON_MS,
    NOW,
    scenarioSimulate,
    ZONE,
    type AccountSpec,
    type Scenario,
} from "./cloudAccountUsageFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-064";

/** The window Happy opens at, and its smallest. */
const WINDOWS = [
    { width: 1280, height: 792 },
    { width: 760, height: 670 },
] as const;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const noop = () => undefined;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { group: "Agents", icon: "doc", id: "instructions", label: "Instructions", tone: "purple" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
];

/** A provider someone named, holding a Claude subscription and a Grok key. */
const evalsAccounts: readonly AccountSpec[] = [
    {
        id: "evals-claude",
        label: "evals@northwind.dev",
        tile: CLAUDE,
        plan: "Max",
        windows: [
            {
                id: "fiveHour",
                durationMs: 5 * HOUR,
                start: 100,
                resetAt: NOW - DAY - 1 * HOUR,
                rate: 8,
            },
            { id: "weekly", durationMs: 7 * DAY, start: 70, resetAt: NOW + 3 * DAY, rate: 1 },
        ],
    },
    {
        id: "evals-grok",
        label: "Grok API key",
        tile: { mark: "grok", tone: "gray" },
        plan: "API key",
    },
];

/** One OpenAI key the reader keeps for the team: nothing to pool, so no dial. */
const openaiAccounts: readonly AccountSpec[] = [
    { id: "openai-key", label: "OpenAI API key", plan: "API key" },
];

const codex = scenarioSimulate(codexAccounts);
const claude = scenarioSimulate(claudeAccounts);
const evals = scenarioSimulate(evalsAccounts);
const openai = scenarioSimulate(openaiAccounts);

const RENAME_MENU: readonly MenuItem[] = [
    { kind: "item", id: "rename", label: "Rename provider", icon: "edit" },
];

const ACCOUNT_MENU: readonly MenuItem[] = [
    { kind: "item", id: "rename", label: "Rename", icon: "edit" },
    { kind: "item", id: "reauth", label: "Sign in again", icon: "repeat" },
    { kind: "separator" },
    { kind: "item", id: "remove", label: "Remove", icon: "trash", danger: true },
];

type Pinned = Pick<
    HappyAgentCloudAccountsProps,
    "defaultExpanded" | "defaultOpenAccountId" | "defaultHistoryOpen"
>;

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
        now: NOW,
        horizonMs: HORIZON_MS,
        zone: ZONE,
        pool: scenario.pool,
        accounts: scenario.accounts,
        history: scenario.history,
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
const evalsBlock = () =>
    blockOf("evals", "Evals", { icon: "spark", tone: "purple" }, evals, {}, true);
const openaiBlock = () => blockOf("openai", "OpenAI", CODEX, openai);

function Inference(props: { readonly providers: readonly HappyAgentAiProviderBlock[] }) {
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
                activeCategoryId="providers"
                categories={categories}
                description="The models agents run on, and the accounts behind them"
                onCategorySelect={noop}
                onClose={noop}
                title="Inference"
            >
                <HappyAgentAiProviders
                    onAdd={noop}
                    onScopeChange={noop}
                    providers={props.providers}
                    scope="team"
                />
            </HappyAgentSettingsShell>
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
 * Settings › Inference on Happy Cloud with each provider's pooled accounts
 * read inline: the pool dial, five accounts and "Show all", one account
 * opened just after its week started over, one nearly out, and the pool's
 * day with its burn — for a pool spent hard but holding, and one that runs
 * dry before a reset refills it.
 */
export function CloudAccountUsageFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud providers and the accounts they pool, inline in Settings: a dial whose fill is what the pool could spend now and whose line is where the burn takes it in five hours; accounts in place, five until Show all; an account's detail and the pool's history open where they are."
            title="Cloud account usage"
            width={WINDOWS[0].width + 96}
        >
            <Screens
                detail="Both pools as the page reads them: Codex spent hard but holding (black line), Claude running dry before its resets (red line)"
                label="Providers"
                step="01-providers"
            >
                {() => <Inference providers={[codexBlock(), claudeBlock()]} />}
            </Screens>
            <Screens
                detail="Show all opens the other four in place; Show fewer folds them back"
                label="All accounts"
                step="02-all-accounts"
            >
                {() => <Inference providers={[codexBlock({ defaultExpanded: true })]} />}
            </Screens>
            <Screens
                detail="An account whose week started over 40 minutes ago: the step back up, then its five hours draining"
                label="Just reset"
                step="03-account-reset"
            >
                {() => (
                    <Inference providers={[codexBlock({ defaultOpenAccountId: "codex-maya" })]} />
                )}
            </Screens>
            <Screens
                detail="An account that spends its five hours flat out: several resets in a day, a gap where nothing read it, and its next reset ahead"
                label="Five-hour resets"
                step="04-account-ci"
            >
                {() => <Inference providers={[codexBlock({ defaultOpenAccountId: "codex-ci" })]} />}
            </Screens>
            <Screens
                detail="An account nearly out with three days of its week to go"
                label="Nearly empty"
                step="05-account-empty"
            >
                {() => (
                    <Inference
                        providers={[
                            codexBlock({
                                defaultExpanded: true,
                                defaultOpenAccountId: "codex-sam",
                            }),
                        ]}
                    />
                )}
            </Screens>
            <Screens
                detail="The pool's day and the five hours ahead: what was left, each forecast at the moment it was for, the burn, and resets as ticks"
                label="Pool history, holding"
                step="06-pool-history"
            >
                {() => <Inference providers={[codexBlock({ defaultHistoryOpen: true })]} />}
            </Screens>
            <Screens
                detail="A modest burn on a nearly empty pool whose first reset is two days out: the forecast goes amber, then red"
                label="Pool history, running dry"
                step="07-pool-history-bad"
            >
                {() => <Inference providers={[claudeBlock({ defaultHistoryOpen: true })]} />}
            </Screens>
            <Screens
                detail="Four providers: two pools, a named provider whose accounts are of other vendors, and a single key with nothing to pool — rows only, no dial"
                label="Four providers"
                step="08-four-providers"
                windows={[
                    { width: 1280, height: 1960 },
                    { width: 760, height: 2080 },
                ]}
            >
                {() => (
                    <Inference
                        providers={[codexBlock(), claudeBlock(), evalsBlock(), openaiBlock()]}
                    />
                )}
            </Screens>
        </ComponentPage>
    );
}
