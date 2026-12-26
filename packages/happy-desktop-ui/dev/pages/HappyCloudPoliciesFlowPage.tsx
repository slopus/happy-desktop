import { useState, type ReactNode } from "react";
import {
    agentAuthor as botAuthor,
    HAPPY_AGENT_BOT_DISABLED_REFUSAL,
    happyAgentOwnerAuthor,
    type ComposerSnapshot,
    type ConversationAuthor,
    type ConversationEntry,
    type HappyAgentPolicy,
    type HappyAgentPolicyApplicable,
    type HappyAgentPolicyCategoryInfo,
    type HappyAgentPolicyCheck,
} from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import {
    happyAgentPolicyDraftCreate,
    happyAgentPolicyDraftOf,
    HappyAgentPoliciesSettings,
    HappyAgentPolicyBadge,
    HappyAgentPolicyCheckDialog,
    HappyAgentPolicySection,
    HappyAgentSettingsShell,
    type HappyAgentPolicyDialog,
    type HappyAgentPolicyRow,
} from "../../src";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-066";

const settingsCategories = HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES;
const noop = () => undefined;
const resolved = () => Promise.resolve();

const author = { userId: "u_ann", agentId: null };
const CHANGED = Date.UTC(2026, 11, 4, 16, 12);

function document(value: Readonly<Record<string, unknown>>): string {
    return JSON.stringify(value, null, 2);
}

function policy(
    id: string,
    category: string,
    description: string,
    value: Readonly<Record<string, unknown>> & { readonly mode: "allow" | "deny" },
    more: Partial<HappyAgentPolicy> = {},
): HappyAgentPolicy {
    return {
        id,
        category,
        description,
        mode: value.mode,
        document: document(value),
        enabled: true,
        ignoredReason: null,
        version: "1",
        createdBy: author,
        updatedBy: author,
        createdAt: CHANGED,
        updatedAt: CHANGED,
        ...more,
    };
}

const everyComputer = policy(
    "default-compute",
    "compute",
    "Default: everyone sees and uses every computer.",
    { mode: "allow", targets: { all: true }, rules: [{ teams: ["members"], actions: ["*"] }] },
    { createdBy: null, updatedBy: null, updatedAt: 0 },
);

/** Says things only the server reads: `personal`, and rules nested past anything shown here. */
const personalMacs = policy(
    "p_personal",
    "compute",
    "Agents stay off personal Macs.",
    {
        mode: "deny",
        targets: { all: true },
        rules: [
            {
                actors: "automata",
                actions: ["join"],
                personal: true,
                not: [{ teams: ["infra"], schedule: { zone: "UTC", hours: [22, 6] } }],
                message: "Use a team computer.",
            },
        ],
    },
    { version: "3" },
);

const nightly = policy(
    "p_nightly",
    "compute",
    "Build machines close overnight, so nobody's long job is still holding one when the maintenance window opens. Ask Infra to keep one open for a release, and say which machine and until when.",
    {
        mode: "allow",
        targets: { ids: ["c_build01", "c_build02"] },
        code: "def allow(request):\n    return 6 <= request.now.hour < 22\n",
    },
    { enabled: false },
);

const pushes = policy("p_pushes", "repository", "Nobody force-pushes the release branches.", {
    mode: "deny",
    targets: { ids: ["r_web"] },
    rules: [
        {
            actions: ["force_push", "delete_ref"],
            branches: ["main", "release/*"],
            message: "Release branches are protected.",
        },
    ],
});

const pluginDefault = policy(
    "default-plugin",
    "plugin",
    "Default: everyone sees plugins and calls their read, safe and paid tools.",
    {
        mode: "allow",
        targets: { all: true },
        rules: [{ teams: ["members"], actions: ["*"], toolClasses: ["read", "safe", "paid"] }],
    },
    { createdBy: null, updatedBy: null, updatedAt: 0 },
);

const pluginDestructive = policy(
    "default-plugin-destructive",
    "plugin",
    "Default: everyone calls plugins' destructive tools.",
    {
        mode: "allow",
        targets: { all: true },
        rules: [{ teams: ["members"], actions: ["call"], toolClasses: ["destructive"] }],
    },
    { createdBy: null, updatedBy: null, updatedAt: 0 },
);

const merges = policy("p_merges", "plugin", "Only an owner's own assistant merges.", {
    mode: "deny",
    targets: { all: true },
    rules: [
        {
            teams: ["members"],
            actions: ["call"],
            tools: ["merge*"],
            not: [{ teams: ["owners"], actors: "chief_of_staff" }],
            message: "Ask an owner to merge this.",
        },
    ],
});

const eachCall = policy("p_calls", "plugin", "Looks at each call.", {
    mode: "deny",
    targets: { all: true },
    code: "def deny(request):\n    return request.now.weekday() > 4\n",
});

/** Of a category the server does not list here, as a newer server's may be. */
const weather = policy("p_weather", "weather_station", "Only Facilities resets the roof sensors.", {
    mode: "deny",
    targets: { all: true },
    rules: [{ sensors: { roof: true }, actions: ["reset"] }],
});

/** What an older or newer server left behind: the server cannot read it, and says why. */
const ignored = policy(
    "p_gpus",
    "compute",
    "Only A100 machines.",
    { mode: "deny", targets: { all: true }, rules: [{ gpus: ["a100"], actions: ["join"] }] },
    {
        ignoredReason:
            "The rules are not valid at `rules[0].gpus`: unknown field `gpus`, expected one of `teams`, `users`, `not`, `actors`, `actions`, `os`, `arch`, `modes`, `personal`, `computers`, `repos`, `branches`, `plugins`, `tools`, `toolClasses`, `paths`, `classes`, `entities`, `predicates`, `types`, `owner`, `relations`, `roles`, `vendors`, `connections`, `models`, `folders`, `pages`, `kinds`, `subjects`, `readPaths`, `writePaths`, `hosts`, `services`, `message`",
    },
);

function row(value: HappyAgentPolicy): HappyAgentPolicyRow {
    return { policy: value, changed: value.updatedAt === 0 ? "" : "Changed by Ann · Dec 4" };
}

const policies = [
    pushes,
    weather,
    everyComputer,
    personalMacs,
    nightly,
    pluginDefault,
    pluginDestructive,
    merges,
    eachCall,
    ignored,
].map(row);

/** Every category the server lists, in its order, as `GET /v0/policies/schema` answers. */
const categories: readonly HappyAgentPolicyCategoryInfo[] = (
    [
        ["compute", "Computers", "Who may see and use the team's computers.", ["use"]],
        [
            "repository",
            "Repositories",
            "Who may see, use and push to the team's repositories.",
            ["use"],
        ],
        ["vault", "Vaults", "Who may read and change the team's vaults.", ["read"]],
        ["plugin", "Plugins", "Who may use each plugin installation and its tools.", ["call"]],
        ["secret", "Secrets", "Who may see, use and attach the team's secrets.", ["use"]],
        ["memory", "Memory", "Who may read and change what memory holds.", ["read"]],
        ["policy", "Policies", "Who may change the policies themselves.", ["*"]],
    ] as const
).map(([category, label, description, actions]) => ({
    category,
    label,
    description,
    example: document({
        mode: "allow",
        targets: { all: true },
        rules: [{ teams: ["members"], actions }],
    }),
}));

/** What the same page has on a server that sends no documents and lists no categories. */
const olderCategories: readonly HappyAgentPolicyCategoryInfo[] = [
    ...new Set(policies.map((entry) => entry.policy.category)),
].map((category) => ({ category, label: category, description: "", example: null }));
const olderPolicies = policies
    .filter((entry) => entry.policy.ignoredReason === null)
    .map((entry) => ({ ...entry, policy: { ...entry.policy, document: null } }));

const repositoryExample = categories.find((info) => info.category === "repository")!;

/** One message of the conversation with a bot the policies took from the reader. */
function botMessage(id: string, sender: ConversationAuthor, text: string): ConversationEntry {
    return {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id,
            chatId: "bot-disabled",
            sequence: id,
            changePts: id,
            sender,
            text,
            ...(sender.kind === "agent" ? { generationStatus: "complete" as const } : {}),
            attachments: [],
            reactions: [],
            createdAt: "2026-12-04T16:12:00.000Z",
        },
    };
}

const BOT_HISTORY: readonly ConversationEntry[] = [
    botMessage(
        "m1",
        happyAgentOwnerAuthor,
        "Which customers wrote in about the export bug this week?",
    ),
    botMessage(
        "m2",
        botAuthor,
        "Three did: Northwind, Acme and Globex. Northwind's export fails on files over 2 GB; the other two hit the same timeout. I've drafted a reply for each.",
    ),
];

const LOCKED_COMPOSER: ComposerSnapshot = {
    scopeId: "bot-disabled",
    text: "",
    attachments: [],
    revision: 0,
    submission: { status: "idle" },
    focused: false,
    capabilities: { shellMode: false, commands: [], mentions: true },
    mentionCandidates: [],
    agentUserIds: [],
};

const CHANGE_REFUSAL =
    "The server's policies do not let you change the policies of computers. An owner can allow it in Settings › Policies.";

const REFUSAL =
    'The rules are not valid at `rules[0].teams`: invalid type: string "members", expected a list';

/** The whole page, as the settings window shows it. */
function Page(props: {
    readonly canChange?: boolean;
    readonly categories?: readonly HappyAgentPolicyCategoryInfo[];
    readonly dialog?: HappyAgentPolicyDialog;
    readonly refusal?: { readonly policyId?: string; readonly message: string };
    readonly rows?: readonly HappyAgentPolicyRow[];
}) {
    return (
        <HappyAgentPoliciesSettings
            canChange={props.canChange ?? true}
            categories={props.categories ?? categories}
            {...(props.dialog ? { initialDialog: props.dialog } : {})}
            {...(props.refusal ? { initialRefusal: props.refusal } : {})}
            onPolicyCreate={resolved}
            onPolicyDelete={resolved}
            onPolicyEnabledChange={resolved}
            onPolicyUpdate={resolved}
            policies={props.rows ?? policies}
        />
    );
}

const TOOLS: HappyAgentPolicyCheck["tools"] = [
    { name: "list_issues", toolClass: "read" },
    { name: "get_pull_request", toolClass: "read" },
    { name: "create_comment", toolClass: "safe" },
    { name: "merge_pull_request", toolClass: "destructive" },
    { name: "delete_repository", toolClass: "destructive" },
];

function applicable(
    value: HappyAgentPolicy,
    effect: HappyAgentPolicyApplicable["effect"],
    appliesToYou = true,
): HappyAgentPolicyApplicable {
    return { policy: value, effect, appliesToYou };
}

const INSTALLATION_POLICIES = [
    applicable(pluginDefault, "allow"),
    applicable(pluginDestructive, "allow"),
    applicable(merges, "deny"),
    applicable(eachCall, "on_use"),
];

/** The server's answers about one installation, by the tool asked about. */
function answerFixture(tool: string | null): HappyAgentPolicyCheck["answer"] {
    const outcomes = (
        decided: (
            id: string,
        ) => Extract<
            HappyAgentPolicyCheck["answer"],
            { phase: "ready" }
        >["outcomes"][number]["decided"],
    ) =>
        [
            { id: "chief_of_staff", label: "Happy, in your own conversation" },
            { id: "agents", label: "Your other agents" },
        ].map((outcome) => ({ ...outcome, decided: decided(outcome.id) }));
    switch (tool) {
        case null:
            return {
                phase: "ready",
                policies: INSTALLATION_POLICIES,
                outcomes: [],
            };
        case "merge_pull_request":
            return {
                phase: "ready",
                policies: [applicable(pluginDestructive, "allow"), applicable(merges, "deny")],
                outcomes: outcomes((id) =>
                    id === "agents"
                        ? { status: "denied", message: "Ask an owner to merge this." }
                        : { status: "allowed" },
                ),
            };
        case "delete_repository":
            // Refused by no policy of its own, so only the server's message says why.
            return {
                phase: "ready",
                policies: [],
                outcomes: outcomes(() => ({
                    status: "denied",
                    message: "No policy allows calling this tool.",
                })),
            };
        case "create_comment":
            return {
                phase: "ready",
                policies: [
                    applicable(pluginDefault, "allow"),
                    applicable(eachCall, "on_use", false),
                ],
                outcomes: outcomes(() => ({ status: "on_use" })),
            };
        default:
            return {
                phase: "ready",
                policies: [applicable(pluginDefault, "allow")],
                outcomes: outcomes(() => ({ status: "allowed" })),
            };
    }
}

/** The check of one installation, answering each tool pressed as the server would. */
function Check(props: {
    readonly tool?: string;
    readonly answer?: HappyAgentPolicyCheck["answer"];
}) {
    const [tool, setTool] = useState<string | null>(props.tool ?? null);
    return (
        <HappyAgentPolicyCheckDialog
            check={{
                installationId: "i_github",
                name: "GitHub · Acme",
                tools: TOOLS,
                tool,
                answer: props.answer ?? answerFixture(tool),
            }}
            onClose={noop}
            onToolSelect={setTool}
        />
    );
}

const WINDOWS = [
    { width: 1100, height: 760 },
    { width: 720, height: 640 },
] as const;

/** One screen of the settings window on Policies, at both review window sizes. */
function Screen(props: { number: string; screen: string; detail: string; children: ReactNode }) {
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — Policies, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            {/* The overlay is fixed; the transform keeps a dialog inside its screen. */}
            <div style={{ display: "flex", transform: "translateZ(0)" }}>
                <HappyAgentSettingsShell
                    activeCategoryId="policies"
                    categories={settingsCategories}
                    description="Who may do what with this server's computers, repositories, vaults, plugins, secrets, memory, tasks and bots"
                    onCategorySelect={noop}
                    onClose={noop}
                    title="Policies"
                >
                    {props.children}
                </HappyAgentSettingsShell>
            </div>
        </FullScreenSpecimen>
    ));
}

/** A policy's dialog on its form, as Edit opens it. */
function editing(value: HappyAgentPolicy, text?: string): HappyAgentPolicyDialog {
    const draft = happyAgentPolicyDraftOf(value);
    return {
        kind: "edit",
        policyId: value.id,
        version: value.version,
        draft: text === undefined ? draft : { ...draft, document: text },
    };
}

export function HappyCloudPoliciesFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Policies on a Happy Cloud server: every policy by its description, under its category; one policy opened, with its JSON shown on demand; writing one as JSON; the server's refusals; a policy the server cannot read; a server too old to send documents; which policies apply to a plugin and each of its tools; and the marks an object wears where a policy refuses it or decides when it is used."
            title="Happy Cloud policies flow"
            width={WINDOWS[0].width + 96}
        >
            <Screen detail="no policies yet" number="01" screen="01-empty">
                <Page rows={[]} />
            </Screen>
            <Screen
                detail="the server's policies by category, in its order; one of a category it does not list, and one it cannot read"
                number="02"
                screen="02-list"
            >
                <Page />
            </Screen>
            <Screen
                detail="a member who may read them but not change them"
                number="03"
                screen="03-member"
            >
                <Page canChange={false} />
            </Screen>
            <Screen detail="one policy opened, its JSON shut" number="04" screen="04-details">
                <Page dialog={{ kind: "details", policyId: personalMacs.id }} />
            </Screen>
            <Screen
                detail="a policy the server cannot read, with its whole reason"
                number="05"
                screen="05-ignored"
            >
                <Page dialog={{ kind: "details", policyId: ignored.id }} />
            </Screen>
            <Screen
                detail="a new policy, starting from its category's example"
                number="06"
                screen="06-create"
            >
                <Page
                    dialog={{
                        kind: "create",
                        draft: happyAgentPolicyDraftCreate(repositoryExample),
                    }}
                />
            </Screen>
            <Screen
                detail="a policy edited: its category is fixed, and what this app does not know stays as written"
                number="07"
                screen="07-edit"
            >
                <Page dialog={editing(personalMacs)} />
            </Screen>
            <Screen
                detail="text that is not a JSON object cannot be saved"
                number="08"
                screen="08-not-json"
            >
                <Page dialog={editing(pushes, '{\n  "mode": "deny",\n  "rules": [\n')} />
            </Screen>
            <Screen
                detail="the server refused the policy, in its own words; what was typed stays"
                number="09"
                screen="09-refused"
            >
                <Page
                    dialog={editing(
                        pushes,
                        document({
                            mode: "deny",
                            targets: { all: true },
                            rules: [{ teams: "members", actions: ["force_push"] }],
                        }),
                    )}
                    refusal={{ message: REFUSAL }}
                />
            </Screen>
            <Screen
                detail="turning one off was refused, said on the policy itself"
                number="10"
                screen="10-change-refused"
            >
                <Page refusal={{ policyId: everyComputer.id, message: CHANGE_REFUSAL }} />
            </Screen>
            <Screen detail="deleting a policy" number="11" screen="11-delete">
                <Page dialog={{ kind: "delete", policyId: pushes.id }} />
            </Screen>
            <Screen
                detail="a server that sends no documents: descriptions and switches, nothing to write"
                number="12"
                screen="12-older-server"
            >
                <Page categories={olderCategories} rows={olderPolicies} />
            </Screen>
            <Screen
                detail="one policy on such a server: no JSON and no Edit"
                number="13"
                screen="13-older-server-details"
            >
                <Page
                    categories={olderCategories}
                    dialog={{ kind: "details", policyId: personalMacs.id }}
                    rows={olderPolicies}
                />
            </Screen>
            <Screen
                detail="a plugin's tools to look up, then the policies applying to it"
                number="14"
                screen="14-check-plugin"
            >
                <Check />
            </Screen>
            <Screen
                detail="a tool a policy refuses the reader's other agents"
                number="15"
                screen="15-check-tool-denied"
            >
                <Check tool="merge_pull_request" />
            </Screen>
            <Screen detail="a tool the policies allow" number="16" screen="16-check-tool-allowed">
                <Check tool="list_issues" />
            </Screen>
            <Screen
                detail="a tool decided when it is used, one policy being about someone else's agents"
                number="17"
                screen="17-check-tool-on-use"
            >
                <Check tool="create_comment" />
            </Screen>
            <Screen
                detail="a tool no policy allows, so the server's message says why"
                number="18"
                screen="18-check-tool-no-policy"
            >
                <Check tool="delete_repository" />
            </Screen>
            <Screen
                detail="the plugin cannot list its tools at the moment; its own policies still show"
                number="19"
                screen="19-check-unlisted"
            >
                <Check
                    answer={{ phase: "unlisted", policies: INSTALLATION_POLICIES }}
                    tool="list_issues"
                />
            </Screen>
            <Specimen
                detail="what an object wears where a policy refuses it, decides on use, or allows it"
                label="Policy marks"
                number="20"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 16 }}>
                    <HappyAgentPolicyBadge
                        actions={[
                            {
                                action: "use",
                                state: "denied",
                                message: "Release branches are protected.",
                            },
                        ]}
                    />
                    <HappyAgentPolicyBadge actions={[{ action: "use", state: "on_use" }]} />
                    <HappyAgentPolicyBadge actions={[{ action: "use", state: "allowed" }]} all />
                </div>
            </Specimen>
            <Specimen
                detail="the policies applying to one object, on that object's own page"
                label="Policies section"
                number="21"
            >
                <div style={{ display: "flex", padding: 16, width: 560 }}>
                    <HappyAgentPolicySection policies={[pushes, nightly]} />
                </div>
            </Specimen>
            <FullScreenSpecimen
                detail="a conversation with a bot the policies took from the reader: its history stays, and it takes nothing new"
                label="Bot conversation, disabled by policy"
                number="22"
                screen="22-bot-disabled"
                window={WINDOWS[0]}
            >
                <div
                    style={{
                        display: "flex",
                        flex: "1 1 auto",
                        minHeight: 0,
                        background: "var(--surface)",
                    }}
                >
                    <ConversationView
                        agentAuthor={botAuthor}
                        conversationId="bot-disabled"
                        dock={
                            <ConversationDock
                                composer={LOCKED_COMPOSER}
                                composerPlaceholder={HAPPY_AGENT_BOT_DISABLED_REFUSAL}
                                disabled
                                onComposerSend={noop}
                                onComposerValueChange={noop}
                                running={false}
                            />
                        }
                        entries={BOT_HISTORY}
                        onRequestAnswer={noop}
                        running={false}
                        style={{ flex: "1 1 auto", minWidth: 0 }}
                        viewerId={happyAgentOwnerAuthor.id}
                    />
                </div>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
