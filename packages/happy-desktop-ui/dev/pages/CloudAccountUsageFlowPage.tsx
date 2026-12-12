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
    type HappyAgentAiProviderGroup,
    type HappyAgentAiProviderPool,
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
    codexScenario,
    CODEX,
    scenarioOf,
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
    const lefts = sections.flatMap((section) =>
        section.pool ? [happyAgentCloudPoolSummary(section.pool).left] : [],
    );
    return {
        id,
        name,
        tile,
        meta: metaOf(whose, sections),
        now: claudeTokens.now,
        zone: ZONE,
        ...(lefts.length > 0 ? { left: Math.min(...lefts) } : {}),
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
const codexOnlyTeam = (): HappyAgentAiProviderGroup =>
    groupOf(
        "team",
        "Team",
        TEAM_TILE,
        TEAM_WHOSE,
        [sectionOf("codex", "Codex", CODEX, codex, CODEX_WINDOWS, "private")],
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
        .map((spec) => ({ ...spec, id: "maya-own" })),
);
/** Another member's own, as a manager reads them: no menu, no handle, nothing to move. */
const mayaGroup = (): HappyAgentAiProviderGroup => {
    const {
        moveTo: _moveTo,
        onAccountMove: _move,
        accountMenu: _menu,
        onAccountMenuSelect: _select,
        onAccountEnabledChange: _pause,
        onAccountsOrder: _order,
        ...section
    } = sectionOf("private:maya:codex", "Codex", CODEX, mayaCodex, CODEX_WINDOWS, "team");
    return groupOf("private:maya", "Maya", MEMBER_TILE, "Only Maya's agents use these", [section], {
        empty: "Maya has no accounts here yet",
        persistent: true,
    });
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
    readonly groups: readonly HappyAgentAiProviderGroup[];
    /** Every pool at the page's head; left out where a screen is about the groups alone. */
    readonly pools?: readonly HappyAgentAiProviderPool[];
    /** "Add account" shown open: on its provider list, or on one provider's form. */
    readonly connect?: "rows" | CloudOnboardingProviderDialogProps;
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
                defaultConnectOpen={props.connect !== undefined}
                groups={groups}
                pools={props.pools ?? []}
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
    poolRow("claude", "Claude Code", CLAUDE, teamClaude),
    poolRow("personal", "Personal", PERSONAL_TILE, steve),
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
 * Happy Cloud's accounts in Settings › Inference: what each pool has left at
 * the head, then the two groups — the team's and the reader's own — each with
 * a dial for its tightest window and a table per vendor, rows dragged into an
 * order and moved to the other group from their right-click menu; a manager's
 * view of a member's own; the empty states; then the same dial in the model
 * picker, and Add account as onboarding connects AI.
 */
export function CloudAccountUsageFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud accounts in two groups, the team's and the reader's own, each with a dial for what its tightest window has left and a table per vendor. Every account is listed with what each quota window has left and when it resets; a hovered row shows its edit button and a drag handle, rows are dragged into an order the server keeps, and a right-click moves one to the other group."
            title="Cloud account usage"
            width={WINDOWS[0].width + 96}
        >
            <Screens
                detail="Each pool at the head by what its tightest window has left; then the team's group with Claude Code and Codex, and the reader's own, each with its dial between its mark and its name"
                label="Groups"
                step="01-groups"
                windows={[
                    { width: 1280, height: 1900 },
                    { width: 760, height: 2100 },
                ]}
            >
                {() => <Inference groups={[teamGroup(), personalGroup()]} pools={HEAD_POOLS} />}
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
                detail="Add account opens onboarding's own provider rows in one card"
                label="Add account"
                step="08-add-account"
            >
                {() => <Inference connect="rows" groups={[teamGroup()]} />}
            </Screens>
            <Screens
                detail="Before the cluster reads any Claude token: Usage still lists Claude Code, with no usage yet; no average, every row says it has no usage yet"
                label="No readings"
                step="12-no-readings"
                windows={[
                    { width: 1280, height: 1500 },
                    { width: 760, height: 1700 },
                ]}
            >
                {() => (
                    <Inference
                        groups={[teamGroup(claudeTokensUnread)]}
                        pools={[
                            HEAD_POOLS.find((pool) => pool.id === "codex")!,
                            {
                                id: "claude",
                                name: "Claude Code",
                                tile: CLAUDE,
                                detail: "7 accounts",
                            },
                        ]}
                    />
                )}
            </Screens>
            <Screens
                detail="Add account, on Claude's setup token: the same card as the provider list, its title where it was; back returns to the list"
                label="Add account: a provider"
                step="13-add-account-claude"
            >
                {() => <Inference connect={CLAUDE_TOKEN_FORM} groups={[teamGroup()]} />}
            </Screens>
        </ComponentPage>
    );
}
