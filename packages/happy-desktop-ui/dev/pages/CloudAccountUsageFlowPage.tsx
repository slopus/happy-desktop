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
    type HappyAgentAiProviderDialogsProps,
    type HappyAgentAiProviderGroup,
    type HappyAgentAiProviderPool,
    type HappyAgentCloudDrop,
    type HappyAgentCloudGroupCreateDialogProps,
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
    evalsScenario,
    researchScenario,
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
const research = scenarioOf(researchScenario);
const claudeTokens = scenarioOf(claudeTokensScenario);
const claudeTokensUnread = scenarioOf(claudeTokensUnreadScenario);
const RESEARCH_TILE: IconTileProps = { icon: "spark", tone: "purple" };
const EVALS_TILE: IconTileProps = { ionicon: "layers-outline", tone: "indigo" };
const DEFAULT_TILE: IconTileProps = { ionicon: "layers-outline", tone: "indigo" };
const PERSONAL_TILE: IconTileProps = { ionicon: "person-outline", tone: "blue" };
const GROK: IconTileProps = { mark: "grok", tone: "gray" };

const CLAUDE_WINDOWS = happyAgentCloudColumns(["weekly", "fableWeekly", "fiveHour"]);
const CODEX_WINDOWS = happyAgentCloudColumns(["weekly", "fiveHour"]);

/** A spec without its own mark: in a vendor's table every account is that vendor's. */
const plain = ({ tile: _tile, ...spec }: AccountSpec): AccountSpec => spec;

const RENAME_MENU: readonly MenuItem[] = [
    { kind: "item", id: "rename", label: "Rename group", icon: "edit" },
    { kind: "separator" },
    { kind: "item", id: "delete", label: "Delete group", icon: "trash", danger: true },
];

const MEMBER_TILE: IconTileProps = { ionicon: "person-outline", tone: "gray" };

/** Every team and own group takes a carried account; the team's go anywhere. */
const ALLOWED = (): HappyAgentCloudDrop => ({ allowed: true });
/** Another member's own takes no account of the reader's. */
const MEMBER_DROP = (accountId: string): HappyAgentCloudDrop =>
    accountId.startsWith("steve")
        ? { allowed: false, reason: "Your accounts can't be moved into Maya's" }
        : { allowed: true };

const ACCOUNT_MENU: readonly MenuItem[] = [
    { kind: "item", id: "rename", label: "Rename", icon: "edit" },
    { kind: "item", id: "reauth", label: "Sign in again", icon: "repeat" },
    { kind: "separator" },
    { kind: "item", id: "remove", label: "Remove", icon: "trash", danger: true },
];

/** One vendor's table in a group. */
function sectionOf(
    id: string,
    vendor: string,
    name: string,
    tile: IconTileProps,
    scenario: Scenario,
    columns: readonly HappyAgentCloudWindowId[],
): HappyAgentCloudSection {
    return {
        id,
        vendor,
        movable: true,
        name,
        tile,
        pool: scenario.pool,
        columns,
        accounts: scenario.accounts,
        accountMenu: () => ACCOUNT_MENU,
        onAccountMenuSelect: noop,
        onAccountEnabledChange: noop,
        // Inference keeps a dragged order of its own; see `Inference`.
        onAccountsOrder: noop,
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
const evalsClaude = scenarioOf(
    evalsScenario.filter((spec) => spec.id === "evals-claude").map(plain),
);
const evalsGrok = scenarioOf(evalsScenario.filter((spec) => spec.id === "evals-grok").map(plain));

const defaultGroup = (claude: Scenario = teamClaude): HappyAgentAiProviderGroup =>
    groupOf(
        "team",
        "Default",
        DEFAULT_TILE,
        "Team pool",
        [
            sectionOf("claude-code", "claude-code", "Claude Code", CLAUDE, claude, CLAUDE_WINDOWS),
            sectionOf("codex", "codex", "Codex", CODEX, codex, CODEX_WINDOWS),
        ],
        { empty: "No team accounts yet", addTo: "team", drop: ALLOWED },
    );
const codexOnlyDefault = (): HappyAgentAiProviderGroup =>
    groupOf(
        "team",
        "Default",
        DEFAULT_TILE,
        "Team pool",
        [sectionOf("codex", "codex", "Codex", CODEX, codex, CODEX_WINDOWS)],
        { empty: "No team accounts yet", addTo: "team" },
    );
const researchGroup = (empty = false): HappyAgentAiProviderGroup =>
    groupOf(
        "research",
        "Research",
        RESEARCH_TILE,
        "Team group",
        empty
            ? []
            : [sectionOf("research:codex", "codex", "Codex", CODEX, research, CODEX_WINDOWS)],
        {
            empty: "No accounts in this group yet",
            menu: RENAME_MENU,
            onMenuSelect: noop,
            onAccountAdd: noop,
            persistent: true,
            drop: ALLOWED,
        },
    );
const evalsGroup = (): HappyAgentAiProviderGroup =>
    groupOf(
        "evals",
        "Evals",
        EVALS_TILE,
        "Team group",
        [
            sectionOf(
                "evals:claude-code",
                "claude-code",
                "Claude Code",
                CLAUDE,
                evalsClaude,
                CLAUDE_WINDOWS,
            ),
            sectionOf("evals:grok", "grok", "xAI", GROK, evalsGrok, []),
        ],
        {
            empty: "No accounts in this group yet",
            menu: RENAME_MENU,
            onMenuSelect: noop,
            onAccountAdd: noop,
            persistent: true,
            drop: ALLOWED,
        },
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
                      "claude-code",
                      "Claude Code",
                      CLAUDE,
                      steve,
                      CLAUDE_WINDOWS,
                  ),
              ],
        {
            empty: "You don't have any personal-only accounts set up",
            addTo: "private",
            drop: ALLOWED,
        },
    );

const mayaCodex = scenarioOf(
    codexScenario
        .filter((spec) => spec.id === "codex-maya")
        .map((spec) => ({ ...spec, id: "maya-own" })),
);
/** Another member's own, as a manager reads them: no menu, no handle, taking only the team's. */
const mayaGroup = (): HappyAgentAiProviderGroup => {
    const {
        movable: _movable,
        accountMenu: _menu,
        onAccountMenuSelect: _select,
        onAccountEnabledChange: _pause,
        onAccountsOrder: _order,
        ...section
    } = sectionOf("private:maya:codex", "codex", "Codex", CODEX, mayaCodex, CODEX_WINDOWS);
    return groupOf("private:maya", "Maya", MEMBER_TILE, "Only Maya's agents use these", [section], {
        empty: "Maya has no accounts here yet",
        persistent: true,
        drop: MEMBER_DROP,
    });
};

/** Naming a new group, for a reader who may make one for the team or for themselves. */
const GROUP_CREATE: HappyAgentCloudGroupCreateDialogProps = {
    to: "team",
    scopeChoice: true,
    onScopeChange: noop,
    onCreate: noop,
    onClose: noop,
};

/** Deleting Research: its three accounts go back to the team's pool. */
const GROUP_DELETE: HappyAgentAiProviderDialogsProps = {
    name: "Research",
    deleteMovesTo: "Default",
    credentials: research.accounts.map((account) => ({
        id: account.id,
        label: account.label,
        meta: "ChatGPT · Subscription",
    })),
    action: { kind: "delete" },
    onActionCancel: noop,
    onCredentialLabelSave: noop,
    onCredentialSecretSave: noop,
    onCredentialConnectionSave: noop,
    onCredentialRemove: noop,
    onNameSave: noop,
    onDelete: noop,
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
    readonly groupCreate?: HappyAgentCloudGroupCreateDialogProps;
    readonly dialogs?: HappyAgentAiProviderDialogsProps;
}) {
    // A dragged order and each account moved between groups, kept for the
    // page's life as the server would keep them.
    const [orders, ordersSet] = useState<Readonly<Record<string, readonly string[]>>>({});
    const [moves, movesSet] = useState<
        readonly {
            readonly accountId: string;
            readonly toGroupId: string;
            readonly beforeId: string | null;
        }[]
    >([]);
    const moved = moves.reduce((groups, move) => {
        const from = groups
            .flatMap((group) => group.sections)
            .find((section) => section.accounts.some((account) => account.id === move.accountId));
        const account = from?.accounts.find((entry) => entry.id === move.accountId);
        if (!from || !account) return groups;
        const lifted = groups.map((group) => ({
            ...group,
            sections: group.sections
                .map((section) =>
                    section === from
                        ? {
                              ...section,
                              accounts: section.accounts.filter((entry) => entry !== account),
                          }
                        : section,
                )
                .filter((section) => section.accounts.length > 0),
        }));
        return lifted.map((group) => {
            if (group.id !== move.toGroupId) return group;
            const into = group.sections.find((section) => section.vendor === from.vendor);
            if (!into)
                return {
                    ...group,
                    sections: [
                        ...group.sections,
                        {
                            ...from,
                            id: `${group.id}:${from.vendor}`,
                            pool: null,
                            accounts: [account],
                        },
                    ],
                };
            const accounts = [...into.accounts];
            const at = accounts.findIndex((entry) => entry.id === move.beforeId);
            accounts.splice(at < 0 ? accounts.length : at, 0, account);
            return {
                ...group,
                sections: group.sections.map((section) =>
                    section === into ? { ...section, accounts } : section,
                ),
            };
        });
    }, props.groups);
    const groups = moved.map((group) => ({
        ...group,
        sections: group.sections.map((section) => {
            const order = orders[section.id];
            return {
                ...section,
                accounts: order
                    ? [
                          ...order.flatMap((id) =>
                              section.accounts.filter((account) => account.id === id),
                          ),
                          ...section.accounts.filter((account) => !order.includes(account.id)),
                      ]
                    : section.accounts,
                ...(section.onAccountsOrder
                    ? {
                          onAccountsOrder: (ids: readonly string[]) =>
                              ordersSet((current) => ({ ...current, [section.id]: ids })),
                      }
                    : {}),
            };
        }),
    }));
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
                onAccountMove={(accountId, _from, toGroupId, beforeId) =>
                    movesSet((current) => [...current, { accountId, toGroupId, beforeId }])
                }
                onGroupCreate={noop}
                pools={props.pools ?? []}
                {...(props.groupCreate ? { groupCreate: props.groupCreate } : {})}
                {...(props.dialogs ? { dialogs: props.dialogs } : {})}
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
 * Happy Cloud's accounts in Settings › Inference: what each pool has left at
 * the head, then each group — the team's pool, named groups, the reader's
 * own — with a dial for its tightest window and a table per vendor, rows
 * dragged into an order; the empty groups; then the same dial in the model
 * picker, and Add account as onboarding connects AI.
 */
export function CloudAccountUsageFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Happy Cloud accounts by group: the team's pool, named groups and the reader's own, each with a dial for what its tightest window has left and a table per vendor. Every account is listed with what each quota window has left and when it resets; a hovered row shows its edit button and a drag handle, and rows are dragged into an order the server keeps."
            title="Cloud account usage"
            width={WINDOWS[0].width + 96}
        >
            <Screens
                detail="Each pool at the head by what its tightest window has left; then each group with its own dial: the team's pool with Claude Code and Codex, a named group, a mixed one with an API key, and the reader's own"
                label="Groups"
                step="01-groups"
                windows={[
                    { width: 1280, height: 2400 },
                    { width: 760, height: 2600 },
                ]}
            >
                {() => (
                    <Inference
                        groups={[defaultGroup(), researchGroup(), evalsGroup(), personalGroup()]}
                        pools={HEAD_POOLS}
                    />
                )}
            </Screens>
            <Screens
                detail="A row hovered, or dragged: its edit button and drag handle over its right edge, fading what they cover"
                label="Hover and drag"
                step="02-rows"
                windows={[
                    { width: 1280, height: 792 },
                    { width: 760, height: 792 },
                ]}
            >
                {() => <Inference groups={[defaultGroup(), personalGroup()]} />}
            </Screens>
            <Screens
                detail="An account carried from one group into another: it follows the hand, the line says where it lands, and the group it is over is outlined; nothing else moves until the drop. A manager also reads each member's own group"
                label="Between groups"
                step="03-between-groups"
                windows={[
                    { width: 1280, height: 1600 },
                    { width: 760, height: 1700 },
                ]}
            >
                {() => (
                    <Inference
                        groups={[codexOnlyDefault(), researchGroup(), personalGroup(), mayaGroup()]}
                    />
                )}
            </Screens>
            <Screens
                detail="New group: its name, and for a reader who may, whether it is the team's or their own"
                label="New group"
                step="14-new-group"
            >
                {() => <Inference groupCreate={GROUP_CREATE} groups={[codexOnlyDefault()]} />}
            </Screens>
            <Screens
                detail="Deleting a group asks first, and says its accounts move to Default"
                label="Delete group"
                step="15-delete-group"
            >
                {() => (
                    <Inference
                        dialogs={GROUP_DELETE}
                        groups={[codexOnlyDefault(), researchGroup()]}
                    />
                )}
            </Screens>
            <Screens
                detail="A named group and the reader's own with no account yet, each with the button that adds one there"
                label="Empty groups"
                step="04-empty-groups"
                windows={[
                    { width: 1280, height: 1100 },
                    { width: 760, height: 1200 },
                ]}
            >
                {() => (
                    <Inference
                        groups={[codexOnlyDefault(), researchGroup(true), personalGroup(true)]}
                    />
                )}
            </Screens>
            <Screens detail="No account anywhere yet" label="No accounts" step="05-no-accounts">
                {() => (
                    <Inference
                        groups={[codexOnlyDefault(), personalGroup(true)].map((group) => ({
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
                {() => <Inference connect="rows" groups={[defaultGroup()]} />}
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
                        groups={[defaultGroup(claudeTokensUnread)]}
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
                {() => <Inference connect={CLAUDE_TOKEN_FORM} groups={[defaultGroup()]} />}
            </Screens>
        </ComponentPage>
    );
}
