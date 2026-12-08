import type { ReactNode } from "react";
import type {
    HappyAgentPolicy,
    HappyAgentPolicyKind,
    HappyAgentPolicyMemoryNames,
    HappyAgentPolicyObject,
    HappyAgentPolicySchema,
} from "happy-desktop-state";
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
                branches: [],
                repos: [],
                plugins: [],
                tools: [],
                toolClasses: [],
                paths: [],
                classes: [],
                entities: [],
                predicates: [],
                not: [],
                message: null,
            },
        ],
    },
    enabled: true,
    version: 3,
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
                branches: ["release/*", "main"],
                repos: ["acme/*"],
                plugins: [],
                tools: [],
                toolClasses: [],
                paths: [],
                classes: [],
                entities: [],
                predicates: [],
                not: [
                    {
                        teams: ["infra"],
                        users: [],
                        actors: "any",
                        branches: [],
                        repos: [],
                        plugins: [],
                        tools: [],
                        toolClasses: [],
                        paths: [],
                        classes: [],
                        entities: [],
                        predicates: [],
                    },
                ],
                message: "Release branches are protected. Ask a person to push it.",
            },
        ],
    },
    enabled: true,
    version: 1,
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
    version: 7,
    scope: "access",
    createdBy: author,
    updatedBy: author,
    createdAt: WRITTEN,
    updatedAt: CHANGED,
};

/** A memory rule or exception's empty lists, filled in by what each one names. */
const NO_CONDITIONS = {
    users: [],
    branches: [],
    repos: [],
    plugins: [],
    tools: [],
    toolClasses: [],
    paths: [],
    classes: [],
    entities: [],
    predicates: [],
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
                predicates: ["crm/salary"],
                not: [{ ...NO_CONDITIONS, teams: ["infra"], actors: "any" }],
                message: null,
            },
            {
                ...NO_CONDITIONS,
                teams: ["everyone"],
                actors: "agents",
                actions: ["*"],
                classes: ["Secret"],
                not: [],
                message: "Secret records are for people. Ask one.",
            },
        ],
    },
    enabled: true,
    version: 2,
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
    version: 1,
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
];

const names = new Map<string, string>([
    ["q2k7v0x3m9bfr1tz8c4hw6na", "Stripe API"],
    ["c_build01", "build-01"],
    ["c_build02", "build-02"],
]);

const objects = new Map<HappyAgentPolicyKind, readonly HappyAgentPolicyObject[]>([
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

const schemas = new Map<HappyAgentPolicyKind, HappyAgentPolicySchema>([
    [
        "tunnel",
        {
            kind: "tunnel",
            actions: ["*", "view", "manage", "create", "rename", "remove", "route", "use"],
            conditions: [],
            teams: ["infra", "support", "everyone"],
            stub: "",
        },
    ],
    [
        "secret",
        {
            kind: "secret",
            actions: ["*", "view", "use", "attach"],
            conditions: [],
            teams: ["infra", "support", "everyone"],
            stub: "",
        },
    ],
    [
        "compute",
        {
            kind: "compute",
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
            kind: "memory",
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
            kind: "repository",
            actions: ["*", "view", "use", "force_push", "delete_ref"],
            conditions: ["repos", "branches"],
            teams: ["infra", "support", "everyone"],
            stub: "",
        },
    ],
]);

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
                    description="Who may do what with this server's computers, repositories, vaults, plugins, secrets and memory"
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
        </ComponentPage>
    );
}
