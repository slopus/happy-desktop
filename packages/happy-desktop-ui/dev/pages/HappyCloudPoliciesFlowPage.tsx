import type { ReactNode } from "react";
import {
    agentAuthor as botAuthor,
    HAPPY_AGENT_BOT_DISABLED_REFUSAL,
    happyAgentOwnerAuthor,
    type ComposerSnapshot,
    type ConversationAuthor,
    type ConversationEntry,
    type HappyAgentPolicy,
    type HappyAgentPolicyKind,
    type HappyAgentPolicyKindInfo,
    type HappyAgentPolicyMemoryNames,
    type HappyAgentPolicyObject,
    type HappyAgentPolicySchema,
} from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import {
    happyAgentPolicyDraftCreate,
    happyAgentPolicyDraftOf,
    HappyAgentPoliciesSettings,
    HappyAgentPolicyBadge,
    HappyAgentPolicySection,
    HappyAgentSettingsShell,
    type HappyAgentPolicyDialog,
    type HappyAgentPolicyRow,
} from "../../src";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-066";

const categories = HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES;
const noop = () => undefined;
const resolved = () => Promise.resolve();

const author = { userId: "u_ann", agentId: null };
const agentAuthor = { userId: "u_ann", agentId: "a_pwmhrzt7kyqrqfbx" };
const WRITTEN = Date.UTC(2026, 11, 1, 9, 30);
const CHANGED = Date.UTC(2026, 11, 4, 16, 12);

const secretsPolicy: HappyAgentPolicy = {
    id: "p_secrets_live",
    description: "Only Infra may use the live Stripe key, and nobody else sees it.",
    mode: "allow",
    targets: { kind: "secret", ids: ["q2k7v0x3m9bfr1tz8c4hw6na"] },
    body: {
        format: "rules",
        rules: [
            {
                teams: ["infra"],
                users: [],
                actors: "any",
                actions: ["view", "use"],
                conditions: new Map(),
                not: [],
                message: null,
            },
        ],
    },
    enabled: true,
    version: "3",
    scope: "access",
    createdBy: author,
    updatedBy: author,
    createdAt: WRITTEN,
    updatedAt: CHANGED,
};

const repositoryPolicy: HappyAgentPolicy = {
    id: "p_repos_release",
    description: "Agents never force-push or delete a ref on a release branch, except Infra's.",
    mode: "deny",
    targets: { kind: "repository", all: true },
    body: {
        format: "rules",
        rules: [
            {
                teams: [],
                users: [],
                actors: "agents",
                actions: ["force_push", "delete_ref"],
                conditions: new Map([
                    ["branches", ["release/*", "main"]],
                    ["repos", ["acme/*"]],
                ]),
                not: [
                    {
                        teams: ["infra"],
                        users: [],
                        actors: "any",
                        conditions: new Map(),
                    },
                ],
                message: "Release branches are protected. Ask a person to push it.",
            },
        ],
    },
    enabled: true,
    version: "1",
    scope: "access",
    createdBy: author,
    updatedBy: agentAuthor,
    createdAt: WRITTEN,
    updatedAt: CHANGED,
};

const computePolicy: HappyAgentPolicy = {
    id: "p_compute_hours",
    description: "The build machines take agents only during working hours.",
    mode: "allow",
    targets: { kind: "compute", ids: ["c_build01", "c_build02"] },
    body: {
        format: "code",
        code: `def allow(request):
    """Build machines take agents between 08:00 and 20:00 UTC."""
    hour = request.now.hour
    if 8 <= hour < 20:
        return True
    return Denied("The build machines are closed until 08:00 UTC.")
`,
    },
    enabled: false,
    version: "7",
    scope: "access",
    createdBy: author,
    updatedBy: author,
    createdAt: WRITTEN,
    updatedAt: CHANGED,
};

/** A rule or exception naming no people and no conditions, filled in by what each one names. */
const NO_CONDITIONS = {
    users: [],
    conditions: new Map<string, readonly string[]>(),
} as const;

const memoryPolicy: HappyAgentPolicy = {
    id: "p_memory_salaries",
    description: "Only Infra sees salaries, and agents keep away from Secret records.",
    mode: "deny",
    targets: { kind: "memory", all: true },
    body: {
        format: "rules",
        rules: [
            {
                ...NO_CONDITIONS,
                teams: ["everyone"],
                actors: "any",
                actions: ["view"],
                conditions: new Map([["predicates", ["crm/salary"]]]),
                not: [{ ...NO_CONDITIONS, teams: ["infra"], actors: "any" }],
                message: null,
            },
            {
                ...NO_CONDITIONS,
                teams: ["everyone"],
                actors: "agents",
                actions: ["*"],
                conditions: new Map([["classes", ["Secret"]]]),
                not: [],
                message: "Secret records are for people. Ask one.",
            },
        ],
    },
    enabled: true,
    version: "2",
    scope: "access",
    createdBy: author,
    updatedBy: author,
    createdAt: WRITTEN,
    updatedAt: CHANGED,
};

const defaultMemoryPolicy: HappyAgentPolicy = {
    id: "default-memory",
    description: "Everyone on the team reads and changes memory.",
    mode: "allow",
    targets: { kind: "memory", all: true },
    body: {
        format: "rules",
        rules: [
            {
                ...NO_CONDITIONS,
                teams: ["everyone"],
                actors: "any",
                actions: ["*"],
                not: [],
                message: null,
            },
        ],
    },
    enabled: true,
    version: "1",
    scope: "access",
    createdBy: null,
    updatedBy: null,
    createdAt: WRITTEN,
    updatedAt: WRITTEN,
};

const agentPolicy: HappyAgentPolicy = {
    id: "p_agents_contractors",
    description: "Contractors see their own tasks only, and no bot.",
    mode: "deny",
    targets: { kind: "agent", all: true },
    body: {
        format: "rules",
        rules: [
            {
                ...NO_CONDITIONS,
                teams: ["contractors"],
                actors: "any",
                actions: ["read"],
                conditions: new Map([
                    ["types", ["task"]],
                    ["owner", ["others", "none"]],
                ]),
                not: [],
                message: "Ask the task's owner to add you.",
            },
            {
                ...NO_CONDITIONS,
                teams: ["contractors"],
                actors: "any",
                actions: ["*"],
                conditions: new Map([["types", ["bot"]]]),
                not: [],
                message: null,
            },
        ],
    },
    enabled: true,
    version: "1",
    scope: "access",
    createdBy: author,
    updatedBy: author,
    createdAt: WRITTEN,
    updatedAt: CHANGED,
};

const policyPeoplePolicy: HappyAgentPolicy = {
    id: "default-policy-people",
    description: "Owners change every policy themselves; Infra changes task and bot policies.",
    mode: "allow",
    targets: { kind: "policy", all: true },
    body: {
        format: "rules",
        rules: [
            {
                ...NO_CONDITIONS,
                teams: ["owners"],
                actors: "people",
                actions: ["*"],
                not: [],
                message: null,
            },
            {
                ...NO_CONDITIONS,
                teams: ["infra"],
                actors: "people",
                actions: ["*"],
                conditions: new Map([["kinds", ["agent"]]]),
                not: [],
                message: null,
            },
        ],
    },
    enabled: true,
    version: "2",
    scope: "access",
    createdBy: null,
    updatedBy: author,
    createdAt: WRITTEN,
    updatedAt: CHANGED,
};

const policyAgentsPolicy: HappyAgentPolicy = {
    id: "default-policy-agents",
    description: "An owner's Chief of Staff changes every policy but who changes policies.",
    mode: "allow",
    targets: { kind: "policy", all: true },
    body: {
        format: "rules",
        rules: [
            {
                ...NO_CONDITIONS,
                teams: ["owners"],
                actors: "chief_of_staff",
                actions: ["*"],
                not: [
                    {
                        ...NO_CONDITIONS,
                        teams: [],
                        actors: "any",
                        conditions: new Map([["kinds", ["policy"]]]),
                    },
                ],
                message: null,
            },
        ],
    },
    enabled: true,
    version: "1",
    scope: "access",
    createdBy: null,
    updatedBy: null,
    createdAt: WRITTEN,
    updatedAt: WRITTEN,
};

const memoryNames = {
    phase: "ready",
    classes: ["Account", "Deal", "Person", "Secret"],
    predicates: ["core/name", "core/role", "crm/email", "crm/salary", "org/works_at"],
} as const;

const policies: readonly HappyAgentPolicyRow[] = [
    { policy: secretsPolicy, changed: "Changed by Ann · 4 Dec" },
    { policy: repositoryPolicy, changed: "Changed by Ann’s agent · 4 Dec" },
    { policy: computePolicy, changed: "Changed by Ann · 4 Dec" },
    { policy: memoryPolicy, changed: "Changed by Ann · 4 Dec" },
    { policy: defaultMemoryPolicy, changed: "1 Dec" },
    { policy: agentPolicy, changed: "Changed by Ann · 4 Dec" },
    { policy: policyPeoplePolicy, changed: "Changed by Ann · 4 Dec" },
    { policy: policyAgentsPolicy, changed: "1 Dec" },
];

const names = new Map<string, string>([
    ["q2k7v0x3m9bfr1tz8c4hw6na", "Stripe API"],
    ["c_build01", "build-01"],
    ["c_build02", "build-02"],
]);

const objects = new Map<HappyAgentPolicyKind, readonly HappyAgentPolicyObject[]>([
    [
        "agent",
        [
            { id: "t_q3launch", name: "Q3 launch checklist" },
            { id: "b_support", name: "Support" },
            { id: "b_chief", name: "Chief of Staff" },
        ],
    ],
    [
        "compute",
        [
            { id: "c_build01", name: "build-01" },
            { id: "c_build02", name: "build-02" },
            { id: "c_joy", name: "joy" },
        ],
    ],
    [
        "secret",
        [
            { id: "q2k7v0x3m9bfr1tz8c4hw6na", name: "Stripe API" },
            { id: "m4tq8c2wz0h7k1xv9r3bnj5e", name: "GitLab infra (read)" },
        ],
    ],
]);

/** Every kind the server lists, in its order, as `GET /v0/policies/schema` answers. */
const kinds: readonly HappyAgentPolicyKindInfo[] = (
    [
        ["compute", "Computers", "Who may see and use the team's computers.", null],
        [
            "repository",
            "Repositories",
            "Who may see, use and push to the team's repositories.",
            null,
        ],
        ["vault", "Vaults", "Who may read and change the team's vaults.", null],
        [
            "plugin",
            "Plugin installations",
            "Who may use each plugin installation and its tools.",
            null,
        ],
        ["secret", "Secrets", "Who may see, use and attach the team's secrets.", null],
        ["memory", "Memory", "Who may read and change what memory holds.", "memory"],
        ["tunnel", "Tunnels", "Who may see, change and use the team's tunnels.", null],
        ["agent", "Tasks and bots", "Who may read and write tasks and bots.", null],
        ["space", "Spaces", "Who may open, change and publish Spaces.", null],
        ["oidc", "OIDC tokens", "Who may get OIDC tokens for outside services.", "oidc"],
        ["notification", "Notifications", "Who may send notifications to people.", "notification"],
        ["handbook", "Handbook", "Who may read, propose and apply handbook pages.", "handbook"],
        ["channel", "Channels", "Who may read, post in and manage channels.", null],
        ["policy", "Policies", "Who may change the policies themselves.", "policies"],
    ] as const
).map(([kind, label, description, onlyId]) => ({
    kind,
    label,
    description,
    actions: [],
    conditions: [],
    onlyId,
}));

/** What the kinds list says of one kind, for its schema below. */
function kindFixture(kind: HappyAgentPolicyKind): HappyAgentPolicyKindInfo {
    const info = kinds.find((candidate) => candidate.kind === kind);
    if (info === undefined) throw new Error(`No kind ${kind}`);
    return info;
}

const schemas = new Map<HappyAgentPolicyKind, HappyAgentPolicySchema>([
    [
        "agent",
        {
            ...kindFixture("agent"),
            actions: ["*", "read", "write"],
            conditions: ["types", "owner"],
            teams: ["owners", "members", "infra", "contractors"],
            stub: "",
        },
    ],
    [
        "policy",
        {
            ...kindFixture("policy"),
            actions: ["*", "create", "update", "enable", "disable", "delete"],
            conditions: ["kinds"],
            teams: ["owners", "members", "infra", "contractors"],
            stub: "",
        },
    ],
    [
        "tunnel",
        {
            ...kindFixture("tunnel"),
            actions: ["*", "view", "manage", "create", "rename", "remove", "route", "use"],
            conditions: [],
            teams: ["infra", "support", "everyone"],
            stub: "",
        },
    ],
    [
        "secret",
        {
            ...kindFixture("secret"),
            actions: ["*", "view", "use", "attach"],
            conditions: [],
            teams: ["infra", "support", "everyone"],
            stub: "",
        },
    ],
    [
        "compute",
        {
            ...kindFixture("compute"),
            actions: ["*", "view", "use"],
            conditions: [],
            teams: ["infra", "support", "everyone"],
            stub: `def allow(request) -> bool | Denied:
    """Called for each operation on a computer this policy covers."""
    request.actor      # the person or agent asking
    request.object     # the computer
    request.action     # "view" or "use"
    request.now        # the server's clock, in UTC
    return True
`,
        },
    ],
    [
        "memory",
        {
            ...kindFixture("memory"),
            actions: [
                "*",
                "view",
                "read",
                "create",
                "assert",
                "link",
                "unlink",
                "retract",
                "disable",
                "define_class",
                "update_class",
                "disable_class",
                "define_predicate",
                "update_predicate",
            ],
            conditions: ["classes", "entities", "predicates"],
            teams: ["infra", "support", "everyone"],
            stub: "",
        },
    ],
    [
        "repository",
        {
            ...kindFixture("repository"),
            actions: ["*", "view", "use", "force_push", "delete_ref"],
            conditions: ["repos", "branches"],
            teams: ["infra", "support", "everyone"],
            stub: "",
        },
    ],
]);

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

const REFUSAL = `The rules were refused:
  rules[0].actions: "merge" is not an action of a repository policy
  rules[0].branches: a pattern may not be empty`;

/** The whole page, as the settings window shows it. */
function Page(props: {
    readonly canChange?: boolean;
    readonly dialog?: HappyAgentPolicyDialog;
    readonly error?: string;
    readonly rows?: readonly HappyAgentPolicyRow[];
    readonly memoryNames?: HappyAgentPolicyMemoryNames;
}) {
    return (
        <HappyAgentPoliciesSettings
            canChange={props.canChange ?? true}
            kinds={kinds}
            {...(props.dialog ? { initialDialog: props.dialog } : {})}
            {...(props.error ? { initialError: props.error } : {})}
            memoryNames={props.memoryNames ?? memoryNames}
            names={names}
            objects={objects}
            onKindLoad={noop}
            onPolicyCreate={resolved}
            onPolicyDelete={resolved}
            onPolicyEnabledChange={resolved}
            onPolicyUpdate={resolved}
            policies={props.rows ?? policies}
            schemas={schemas}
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
                    categories={categories}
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

export function HappyCloudPoliciesFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Policies on a Happy Cloud server: every policy with its mode, format, targets and switch, memory's among them; one policy written as rules or as a Python program; what a member who may not change them sees; the server's own validation refusal; deleting one; and the marks an object wears where a policy refuses it or decides when it is used."
            title="Happy Cloud policies flow"
            width={WINDOWS[0].width + 96}
        >
            <Screen detail="no policies yet" number="01" screen="01-empty">
                <Page rows={[]} />
            </Screen>
            <Screen detail="the server's policies" number="02" screen="02-list">
                <Page />
            </Screen>
            <Screen
                detail="a member who may read them but not change them"
                number="03"
                screen="03-member"
            >
                <Page canChange={false} />
            </Screen>
            <Screen detail="a new rules policy" number="04" screen="04-create-rules">
                <Page
                    dialog={{
                        kind: "create",
                        draft: happyAgentPolicyDraftCreate({ kind: "repository", format: "rules" }),
                    }}
                />
            </Screen>
            <Screen
                detail="one policy's rules, with its conditions and refusal message"
                number="05"
                screen="05-edit-rules"
            >
                <Page
                    dialog={{
                        kind: "edit",
                        policyId: repositoryPolicy.id,
                        draft: happyAgentPolicyDraftOf(repositoryPolicy),
                    }}
                />
            </Screen>
            <Screen
                detail="the rules as raw JSON, beside the editor"
                number="06"
                screen="06-edit-json"
            >
                <Page
                    dialog={{
                        kind: "edit",
                        policyId: secretsPolicy.id,
                        draft: {
                            ...happyAgentPolicyDraftOf(secretsPolicy),
                            json: '{\n  "rules": [\n    { "teams": ["infra"], "actions": ["view", "use"] }\n  ]\n}\n',
                        },
                    }}
                />
            </Screen>
            <Screen
                detail="a code policy: its program, and the stub the server calls"
                number="07"
                screen="07-edit-code"
            >
                <Page
                    dialog={{
                        kind: "edit",
                        policyId: computePolicy.id,
                        draft: happyAgentPolicyDraftOf(computePolicy),
                    }}
                />
            </Screen>
            <Screen
                detail="a member reading a code policy they may not change"
                number="08"
                screen="08-code-read-only"
            >
                <Page
                    canChange={false}
                    dialog={{
                        kind: "edit",
                        policyId: computePolicy.id,
                        draft: happyAgentPolicyDraftOf(computePolicy),
                    }}
                />
            </Screen>
            <Screen detail="deleting a policy" number="09" screen="09-delete">
                <Page dialog={{ kind: "delete", policyId: repositoryPolicy.id }} />
            </Screen>
            <Specimen
                detail="what an object wears where a policy refuses it, decides on use, or allows it"
                label="Policy marks"
                number="10"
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
                number="11"
            >
                <div style={{ display: "flex", padding: 16, width: 560 }}>
                    <HappyAgentPolicySection
                        names={names}
                        onPolicyOpen={noop}
                        policies={[repositoryPolicy, computePolicy]}
                    />
                </div>
            </Specimen>
            <Screen
                detail="the server refused the rules, in its own words"
                number="12"
                screen="12-refused"
            >
                <Page
                    dialog={{
                        kind: "edit",
                        policyId: repositoryPolicy.id,
                        draft: happyAgentPolicyDraftOf(repositoryPolicy),
                    }}
                    error={REFUSAL}
                />
            </Screen>
            <Screen
                detail="a memory policy: all of memory, its rules naming predicates and classes, picked from what memory shows"
                number="13"
                screen="13-edit-memory"
            >
                <Page
                    dialog={{
                        kind: "edit",
                        policyId: memoryPolicy.id,
                        draft: happyAgentPolicyDraftOf(memoryPolicy),
                    }}
                />
            </Screen>
            <Screen
                detail="a new memory policy while a policy keeps memory from the reader"
                number="14"
                screen="14-create-memory-refused"
            >
                <Page
                    dialog={{
                        kind: "create",
                        draft: happyAgentPolicyDraftCreate({ kind: "memory", format: "rules" }),
                    }}
                    memoryNames={{
                        phase: "refused",
                        message: "Contractors do not read memory.",
                    }}
                />
            </Screen>
            <Screen
                detail="a task and bot policy: its rules name the types and whose they are"
                number="15"
                screen="15-edit-agent"
            >
                <Page
                    dialog={{
                        kind: "edit",
                        policyId: agentPolicy.id,
                        draft: happyAgentPolicyDraftOf(agentPolicy),
                    }}
                />
            </Screen>
            <Screen
                detail="who changes policies: allow rules over every policy, naming the kinds they cover"
                number="16"
                screen="16-edit-policy-changers"
            >
                <Page
                    dialog={{
                        kind: "edit",
                        policyId: policyAgentsPolicy.id,
                        draft: happyAgentPolicyDraftOf(policyAgentsPolicy),
                    }}
                />
            </Screen>
            <Screen
                detail="a new policy about who changes policies: allow and rules only"
                number="17"
                screen="17-create-policy-changers"
            >
                <Page
                    dialog={{
                        kind: "create",
                        draft: happyAgentPolicyDraftCreate({ kind: "policy", format: "rules" }),
                    }}
                />
            </Screen>
            <Screen
                detail="a member the policies let change some policies, refused one change in the server's words"
                number="18"
                screen="18-change-refused"
            >
                <Page error={CHANGE_REFUSAL} />
            </Screen>
            <FullScreenSpecimen
                detail="a conversation with a bot the policies took from the reader: its history stays, and it takes nothing new"
                label="Bot conversation, disabled by policy"
                number="19"
                screen="19-bot-disabled"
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
