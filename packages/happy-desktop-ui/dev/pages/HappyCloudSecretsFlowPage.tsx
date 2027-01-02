import type { ReactNode } from "react";
import {
    HappyAgentClusterSecretCreateDialog,
    HappyAgentClusterSecretEditDialog,
    happyAgentClusterSecretClockAt,
    HappyAgentClusterSecretSettings,
    happyAgentClusterSecretDraftCreate,
    HappyAgentSecretSettings,
    HappyAgentSettingsShell,
    type HappyAgentClusterSecretCreateDraft,
    type HappyAgentClusterSecretDialog,
    type HappyAgentClusterSecretOwner,
    type HappyAgentClusterSecretRow,
    type HappyAgentSecretRow,
} from "../../src";
import { happyAgentClusterSecretProposalOf } from "../../src/pages/settings/happyAgentClusterSecretChange";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

/** The component plan this page documents. */
export const componentNumber = "P-044";

const categories = HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES;

const resolved = () => Promise.resolve();
const noop = () => undefined;
const MANAGE = { use: true, manage: true, attach: true, delete: true } as const;
/** What a person may do with an agent's own secret they created: delete it. */
const AGENT_OWNED = { use: false, manage: false, attach: false, delete: true } as const;

/** The blueprint's frozen now: countdowns are drawn as they read at this instant. */
const NOW = Date.UTC(2026, 10, 24, 18, 0, 0);
const MINUTE = 60_000;
const clock = happyAgentClusterSecretClockAt(NOW);

/** A member's own 2FA key for a site. */
const githubTotp: HappyAgentClusterSecretRow = {
    id: "t1o2t3p4g5i6t7h8u9b0a1b2",
    type: "totp",
    name: "GitHub",
    description: "Work account",
    public: {
        issuer: "GitHub",
        account: "steve@acme.dev",
        algorithm: "SHA1",
        digits: 6,
        period: 30,
    },
    uses: ["otp"],
    scope: "global",
    reach: { agents: [], hidden: 0 },
    owner: "me",
    access: MANAGE,
    version: "v9",
    updatedAt: "Nov 20, 2026",
};

/** A team identity a cloud trusts, given to two agents. */
const awsIdentity: Extract<HappyAgentClusterSecretRow, { type: "oidc" }> = {
    id: "w7x2k9q4m1r8t5y3u6i0o2pa",
    type: "oidc",
    name: "AWS deploy",
    description: "Deploys to the production account",
    public: { audiences: [] },
    oidc: {
        issuer: "https://acme.happy-clusters.com/oidc/3f9ac1d27be84056a1f2c3d4e5f607e1",
        subject: "secret:w7x2k9q4m1r8t5y3u6i0o2pa",
        audiences: [],
    },
    uses: ["environment"],
    scope: "global",
    reach: {
        agents: [
            { id: "d1e2p3l4o5y6b7o8t9a0g1e2", name: "Deploy bot", via: "grant" },
            { id: "m1i2g3r4a5t6i7o8n9a0g1e2", name: "Billing migration", via: "grant" },
        ],
        hidden: 0,
    },
    owner: "team",
    access: MANAGE,
    version: "v2",
    updatedAt: "Dec 31, 2026",
};
const agentChoices = [
    { agentId: "d1e2p3l4o5y6b7o8t9a0g1e2", name: "Deploy bot", kind: "bot" },
    { agentId: "r1e2l3e4a5s6e7b8o9t0a1g2", name: "Release bot", kind: "bot" },
    { agentId: "s1h2i3p4b5i6l7l8i9n0g1a2", name: "Ship the billing page", kind: "task" },
    { agentId: "r1o2t3a4t5e6k7e8y9s0a1g2", name: "Rotate the staging keys", kind: "task" },
] as const;

/** A code 18 seconds from its end at the blueprint's now; it is read only when asked again. */
const totpCode = { code: "492039", startedAt: NOW - 12_000, expiresAt: NOW + 18_000 };
const totpSource = {
    clock,
    initial: totpCode,
    read: () => Promise.resolve(totpCode),
};
const totpHiddenSource = { clock, read: () => Promise.resolve(totpCode) };

/** An admin's view: team secrets of every type, one the role only uses, and their own. */
const secrets: readonly HappyAgentClusterSecretRow[] = [
    {
        id: "q2k7v0x3m9bfr1tz8c4hw6na",
        type: "endpoint",
        name: "Stripe API",
        description: "Live key for billing agents",
        public: {
            targets: [
                { host: "api.stripe.com", pathPrefixes: ["/v1"], methods: ["GET", "POST"] },
                { host: "files.stripe.com" },
            ],
            algorithm: { kind: "headers", headers: [{ name: "Authorization", prefix: "Bearer " }] },
        },
        uses: ["egress"],
        scope: "global",
        reach: {
            agents: [
                { id: "b1i2l3l4i5n6g7a8g9e0n1t2", name: "Billing agent", via: "grant" },
                { id: "i1n2v3o4i5c6e7b8o9t0a1b2", name: "Invoice bot", via: "grant" },
                { id: "s1u2p3p4o5r6t7t8r9i0a1g2", name: "Support triage", via: "grant" },
                { id: "f7k3x9q2m4w8r1t5c6h0v2nb", via: "grant" },
            ],
            hidden: 1,
        },
        owner: "team",
        access: MANAGE,
        version: "v1",
        updatedAt: "Nov 9, 2026",
    },
    {
        id: "m4tq8c2wz0h7k1xv9r3bnj5e",
        type: "git_credential",
        name: "GitLab infra (read)",
        description: "Read access to infrastructure repositories",
        public: {
            server: "gitlab.com",
            method: { kind: "token", username: "oauth2" },
            repos: ["acme/infra/*"],
            operations: ["read"],
        },
        uses: ["git"],
        scope: "global",
        reach: {
            agents: [{ id: "i1n2f3r4a5o6n7c8a9l0l1a2", name: "Infra on-call", via: "grant" }],
            hidden: 0,
        },
        owner: "team",
        access: { use: true, manage: false, attach: true, delete: false },
        version: "v2",
        updatedAt: "Nov 10, 2026",
    },
    {
        id: "b4s7t1o0n2k3e4y5s6s7h8a9",
        type: "ssh_key",
        name: "Bastion",
        description: "",
        public: {
            hosts: ["bastion.acme.dev", "*.prod.acme.dev"],
            fingerprint: "SHA256:3qJ8m0Q1tX6b2Yv9nWc4LdZf7Rk5Hs1Pg8Ta0Ue2Vo4",
        },
        uses: ["ssh"],
        scope: "global",
        reach: { agents: [], hidden: 0 },
        owner: "team",
        access: MANAGE,
        version: "v3",
        updatedAt: "Oct 28, 2026",
    },
    {
        id: "e5n7v1r0n2m3e4n5t6s7e8n9",
        type: "environment",
        name: "Sentry",
        description: "",
        public: { variables: ["SENTRY_AUTH_TOKEN", "SENTRY_DSN"] },
        uses: ["environment", "mcp"],
        scope: "global",
        reach: {
            agents: [
                { id: "k3v9qz0m2wq8rj5t7c1hx4na", name: "Ship the billing page", via: "grant" },
            ],
            hidden: 0,
        },
        owner: "me",
        access: MANAGE,
        version: "v4",
        updatedAt: "Nov 11, 2026",
    },
    {
        id: "g9h8i7t6h5u4b3d2e1p0l9o8",
        type: "git_credential",
        name: "acme.dev deploy key",
        description: "",
        public: {
            server: "git.acme.dev",
            port: 2222,
            method: { kind: "ssh_key", fingerprint: "SHA256:Yk2v…Qp8" },
            operations: ["read", "write"],
        },
        uses: ["git"],
        scope: "global",
        reach: {
            agents: [],
            hidden: 0,
        },
        owner: "me",
        access: MANAGE,
        version: "v5",
        updatedAt: "Nov 2, 2026",
    },
    githubTotp,
];

/**
 * The same admin once agents keep secrets: a key everyone sees, a team key
 * that expires tonight, and agents' own temporary secrets, one shared with
 * subagents, one minutes from deletion and one just expired.
 */
const scopedSecrets: readonly HappyAgentClusterSecretRow[] = [
    {
        id: "o1p2e3n4a5i6g7l8o9b0a1l2",
        type: "endpoint",
        name: "OpenAI",
        description: "Shared inference key",
        public: {
            targets: [{ host: "api.openai.com", pathPrefixes: ["/v1"] }],
            algorithm: { kind: "headers", headers: [{ name: "Authorization", prefix: "Bearer " }] },
        },
        uses: ["egress"],
        scope: "global",
        reach: {
            agents: [
                { id: "c1h2i3e4f5o6f7s8t9a0f1f2", name: "Chief of Staff", via: "grant" },
                { id: "h3l4p5e6r7a8g9e0n1t2a3b4", name: "Helper", via: "grant" },
            ],
            hidden: 0,
        },
        owner: "team",
        access: MANAGE,
        version: "v6",
        updatedAt: "Nov 20, 2026",
    },
    ...secrets.slice(0, 2),
    {
        id: "t1e2m3p4s5t6r7i8p9e0k1e2",
        type: "endpoint",
        name: "Stripe test mode",
        description: "For tonight's billing migration",
        public: {
            targets: [{ host: "api.stripe.com", pathPrefixes: ["/v1"] }],
            algorithm: { kind: "headers", headers: [{ name: "Authorization", prefix: "Bearer " }] },
        },
        uses: ["egress"],
        scope: "global",
        reach: {
            agents: [{ id: "m1i2g3r4a5t6i7o8n9a0g1e2", name: "Billing migration", via: "grant" }],
            hidden: 0,
        },
        owner: "team",
        expiresAt: NOW + 5 * 60 * MINUTE + 12 * MINUTE,
        access: MANAGE,
        version: "v7",
        updatedAt: "Nov 24, 2026",
    },
    {
        id: "a1g2e3n4t5v6e7r8c9e0l1t2",
        type: "environment",
        name: "Vercel deploy token",
        description: "",
        public: { variables: ["VERCEL_TOKEN"] },
        uses: ["environment"],
        scope: "agent",
        reach: {
            agents: [
                { id: "k3v9qz0m2wq8rj5t7c1hx4na", name: "Ship the billing page", via: "owner" },
                { id: "s1u2b3a4g5e6n7t8o9n0e1a2", via: "share" },
                { id: "s2u3b4a5g6e7n8t9t0w1o2b3", via: "share" },
            ],
            hidden: 0,
        },
        owner: "agent",
        expiresAt: NOW + 2 * 24 * 60 * MINUTE + 4 * 60 * MINUTE,
        access: AGENT_OWNED,
        version: "v8",
        updatedAt: "Nov 22, 2026",
    },
    {
        id: "g1i2t3h4u5b6p7a8t9s0h1o2",
        type: "git_credential",
        name: "GitHub PAT for the release",
        description: "",
        public: {
            server: "github.com",
            method: { kind: "token", username: "x-access-token" },
            repos: ["slopus/happy-desktop"],
            operations: ["read", "write"],
        },
        uses: ["git"],
        scope: "agent",
        reach: {
            agents: [{ id: "r7e1l2e3a4s5e6b7o8t9a0b1", via: "owner" }],
            hidden: 0,
        },
        owner: "agent",
        expiresAt: NOW + 4 * MINUTE + 9_000,
        access: AGENT_OWNED,
        version: "v9",
        updatedAt: "Nov 24, 2026",
    },
    {
        id: "e1x2p3i4r5e6d7s8e9c0r1e2",
        type: "environment",
        name: "Sandbox login",
        description: "",
        public: { variables: ["SANDBOX_PASSWORD"] },
        uses: ["environment"],
        scope: "agent",
        reach: {
            agents: [{ id: "q4w5e6r7t8y9u0i1o2p3a4s5", name: "QA the sign-up flow", via: "owner" }],
            hidden: 0,
        },
        owner: "agent",
        expiresAt: NOW - 400,
        access: AGENT_OWNED,
        version: "v10",
        updatedAt: "Nov 24, 2026",
    },
];

const BOTH: readonly HappyAgentClusterSecretOwner[] = ["team", "me"];

function filled(
    draft: HappyAgentClusterSecretCreateDraft,
    change: Partial<HappyAgentClusterSecretCreateDraft>,
): HappyAgentClusterSecretCreateDraft {
    return { ...draft, ...change };
}

const endpointDraft = filled(happyAgentClusterSecretDraftCreate("endpoint", "team"), {
    name: "Stripe API",
    description: "Live key for billing agents",
    shape: {
        type: "endpoint",
        targets: [{ id: 1, host: "api.stripe.com", path: "/v1" }],
        mcp: false,
    },
    value: {
        kind: "headers",
        headers: [
            { id: 1, name: "Authorization", prefix: "Bearer ", value: "sk_live_0123456789abcdef" },
        ],
    },
});

const expiringDraft = filled(endpointDraft, {
    name: "OpenAI",
    description: "Shared inference key",
    lifetime: "7d",
    shape: {
        type: "endpoint",
        targets: [{ id: 1, host: "api.openai.com", path: "/v1" }],
        mcp: false,
    },
});

const totpDraft = filled(happyAgentClusterSecretDraftCreate("totp", "me"), {
    name: "GitHub",
    description: "Work account",
    value: { kind: "otp", key: "JBSW Y3DP EHPK 3PXP" },
});

const totpLinkDraft = filled(happyAgentClusterSecretDraftCreate("totp", "me"), {
    name: "GitHub",
    description: "steve@acme.dev",
    value: {
        kind: "otp",
        key: "otpauth://totp/GitHub:steve%40acme.dev?secret=JBSWY3DPEHPK3PXP&issuer=GitHub",
    },
});

const oidcDraft = filled(happyAgentClusterSecretDraftCreate("oidc", "team"), {
    name: "AWS deploy",
    description: "Deploys to the production account",
    shape: {
        type: "oidc",
        limited: false,
        audiences: "",
    },
});

const oidcLimitedDraft = filled(oidcDraft, {
    shape: { type: "oidc", limited: true, audiences: "sts.amazonaws.com" },
});

const gitDraft = filled(happyAgentClusterSecretDraftCreate("git_credential", "team"), {
    name: "GitLab deploy token",
    shape: {
        type: "git_credential",
        server: "gitlab.com",
        method: "token",
        username: "oauth2",
        repos: "acme/infra/*",
        operations: ["read"],
        knownHosts: "",
    },
    value: { kind: "token", token: "glpat-abcdefghijklmnop" },
});

const sshDraft = filled(happyAgentClusterSecretDraftCreate("ssh_key", "me"), {
    name: "Bastion",
    shape: { type: "ssh_key", hosts: "bastion.acme.dev, *.prod.acme.dev", knownHosts: "" },
    value: {
        kind: "key",
        privateKey:
            "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\nQyNTUxOQAAACD3y1r…\n-----END OPENSSH PRIVATE KEY-----",
        passphrase: "",
    },
});

const environmentDraft = filled(happyAgentClusterSecretDraftCreate("environment", "me"), {
    name: "Sentry",
    shape: { type: "environment", mcp: true },
    value: {
        kind: "variables",
        variables: [
            { id: 1, name: "SENTRY_DSN", value: "https://key@o1.ingest.sentry.io/1" },
            { id: 2, name: "SENTRY_AUTH_TOKEN", value: "sntrys_0123456789" },
            { id: 3, name: "GOOGLE_APPLICATION_CREDENTIALS", value: "", file: true },
        ],
    },
    nextId: 4,
});

const localSecrets: readonly HappyAgentSecretRow[] = [
    {
        availableToAgents: true,
        description: "Production deploy credentials",
        environmentVariables: ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION"],
        id: "secret-production",
        managed: false,
        updatedAt: "29 Aug 2026, 01:42",
    },
    {
        availableToAgents: false,
        description: "Linear integration",
        environmentVariables: ["LINEAR_API_KEY"],
        id: "secret-linear",
        managed: true,
        updatedAt: "27 Aug 2026, 18:10",
    },
];

/** A team deploy key whose repositories name the wrong project, as a customer had it. */
const deployKey: HappyAgentClusterSecretRow = {
    id: "k7m2p9q4w8e1r6t3y5u0i2oa",
    type: "git_credential",
    name: "GitLab deploy key",
    description: "Deploy key for CI clones",
    public: {
        server: "gitlab.com",
        method: {
            kind: "ssh_key",
            fingerprint: "SHA256:3f0vQm9bX2cK8yLr1nP4tZ6uW7aE5sD0hJ9gF2kL1mQ",
        },
        repos: ["gosolo/app"],
        operations: ["read"],
    },
    uses: ["git"],
    scope: "global",
    reach: { agents: [], hidden: 0 },
    owner: "team",
    access: MANAGE,
    version: "v3",
    updatedAt: "Oct 2, 2026",
};

const sentry = secrets.find((secret) => secret.name === "Sentry") ?? deployKey;

const DEPLOY_KEY_STEPS = `The saved key stays; nothing to paste.

1. In GitLab open **gosolo2/backend › Settings › Repository › Deploy keys** ([docs](https://docs.gitlab.com/user/project/deploy_keys/)).
2. Under **Privately accessible deploy keys**, find \`deploy@gosolo\` and click **Enable**.
3. Do the same in **gosolo2/infra**.
4. Check the repositories below and click **Save**.`;

const TOKEN_STEPS = `1. In GitLab open **gosolo2/infra › Settings › Repository › Deploy tokens** ([docs](https://docs.gitlab.com/user/project/deploy_tokens/)).
2. Name it \`happy-ci\`, leave the expiry empty, and tick only **read_repository**.
3. Paste the **username** below as Username and the **token** as Token. GitLab shows the token once.`;

const tokenDraft = filled(happyAgentClusterSecretDraftCreate("git_credential", "team"), {
    name: "GitLab gosolo2/infra (read)",
    description: "Read-only HTTPS clones of gosolo2/infra",
    shape: {
        type: "git_credential",
        server: "gitlab.com",
        method: "token",
        username: "",
        repos: "gosolo2/infra",
        operations: ["read"],
        knownHosts: "",
    },
    value: { kind: "token", token: "" },
});

/** An agent's proposal opened on a stored secret, as a `request_secret` card opens it. */
/** A 2FA secret opened from the list, its code hidden or shown. */
function TotpDetail(props: { readonly shown: boolean }) {
    return (
        <HappyAgentClusterSecretEditDialog
            code={props.shown ? totpSource : totpHiddenSource}
            onClose={noop}
            onSave={resolved}
            secret={githubTotp}
        />
    );
}

function Proposal(props: {
    readonly secret: HappyAgentClusterSecretRow;
    readonly prefill: Parameters<typeof happyAgentClusterSecretProposalOf>[1];
    readonly instructions?: string;
}) {
    return (
        <HappyAgentClusterSecretEditDialog
            {...(props.instructions === undefined ? {} : { instructions: props.instructions })}
            onClose={noop}
            onSave={resolved}
            proposal={happyAgentClusterSecretProposalOf(props.secret, props.prefill)}
            secret={props.secret}
        />
    );
}

export function HappyCloudSecretsFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Secrets on a Happy Cloud server: the typed catalog of endpoints, git credentials, SSH keys, environment bundles and 2FA keys with their live codes, grouped by who may see them (everyone, or one agent's own), each with the agents it is given to and a countdown when it expires, creating each type with an owner and lifetime, editing one with a replacement value, and deleting it. An agent's temporary request says how long it is kept. A local Happy Agent keeps its environment-bundle page."
            title="Happy Cloud secrets flow"
            width={WINDOWS[0].width + 96}
        >
            <Screen detail="no secrets yet" number="01" screen="01-empty">
                <Catalog secrets={[]} />
            </Screen>
            <Screen detail="team and personal secrets of every type" number="02" screen="02-list">
                <Catalog />
            </Screen>
            <Screen
                detail="everyone's and agents' own secrets, who has each, and countdowns"
                number="02b"
                screen="02b-scopes"
            >
                <Catalog secrets={scopedSecrets} />
            </Screen>
            <Screen detail="choosing the type of a new secret" number="03" screen="03-type-picker">
                <Catalog dialog={{ kind: "create" }} />
            </Screen>
            <Screen detail="a new endpoint" number="04" screen="04-create-endpoint">
                <Catalog dialog={{ kind: "create", draft: endpointDraft }} />
            </Screen>
            <Screen
                detail="a new endpoint kept for 7 days"
                number="04b"
                screen="04b-create-expiring"
            >
                <Catalog
                    dialog={{ kind: "create", draft: expiringDraft }}
                    secrets={scopedSecrets}
                />
            </Screen>
            <Screen detail="a new git credential with a token" number="05" screen="05-create-git">
                <Catalog dialog={{ kind: "create", draft: gitDraft }} />
            </Screen>
            <Screen detail="a new SSH key of your own, hidden" number="06" screen="06-create-ssh">
                <Catalog dialog={{ kind: "create", draft: sshDraft }} />
            </Screen>
            <Screen detail="a new SSH key, shown" number="06b" screen="06b-create-ssh-shown">
                <Catalog dialog={{ kind: "create", draft: sshDraft, valuesShown: true }} />
            </Screen>
            <Screen detail="a new 2FA code from a setup key" number="06c" screen="06c-create-totp">
                <Catalog dialog={{ kind: "create", draft: totpDraft, valuesShown: true }} />
            </Screen>
            <Screen
                detail="a new 2FA code from a setup link, which carries its settings"
                number="06d"
                screen="06d-create-totp-link"
            >
                <Catalog dialog={{ kind: "create", draft: totpLinkDraft }} />
            </Screen>
            <Screen detail="a 2FA secret, its code hidden" number="10c" screen="10c-totp-hidden">
                <Catalog />
                <TotpDetail shown={false} />
            </Screen>
            <Screen detail="a 2FA secret's code, counting down" number="10d" screen="10d-totp-code">
                <Catalog />
                <TotpDetail shown />
            </Screen>
            <Screen detail="a new OIDC identity" number="06e" screen="06e-create-oidc">
                <Catalog dialog={{ kind: "create", draft: oidcDraft }} />
            </Screen>
            <Screen
                detail="a new OIDC identity for only some audiences"
                number="06f"
                screen="06f-create-oidc-limited"
            >
                <Catalog dialog={{ kind: "create", draft: oidcLimitedDraft }} />
            </Screen>
            <Screen
                detail="an OIDC identity: what a cloud trusts, and its agents"
                number="10e"
                screen="10e-oidc"
            >
                <Catalog
                    dialog={{ kind: "edit", secretId: awsIdentity.id }}
                    secrets={[awsIdentity, ...secrets]}
                />
            </Screen>
            <Screen
                detail="an OIDC identity while the server can issue no tokens"
                number="10f"
                screen="10f-oidc-no-issuer"
            >
                <Catalog
                    dialog={{ kind: "edit", secretId: awsIdentity.id }}
                    secrets={[{ ...awsIdentity, oidc: { ...awsIdentity.oidc, issuer: null } }]}
                />
            </Screen>
            <Screen
                detail="the agents an identity is attached to, and attaching another"
                number="10g"
                screen="10g-oidc-agents"
            >
                <Catalog
                    dialog={{ kind: "edit", secretId: awsIdentity.id, section: "access" }}
                    secrets={[awsIdentity]}
                />
            </Screen>
            <Screen detail="moving an identity to Personal" number="11f" screen="11f-oidc-move">
                <Catalog
                    dialog={{ kind: "move", secretId: awsIdentity.id, version: "v2" }}
                    secrets={[awsIdentity]}
                />
            </Screen>
            <Screen
                detail="a new environment bundle, hidden"
                number="07"
                screen="07-create-environment"
            >
                <Catalog dialog={{ kind: "create", draft: environmentDraft }} />
            </Screen>
            <Screen
                detail="a new environment bundle, shown"
                number="07b"
                screen="07b-create-environment-shown"
            >
                <Catalog dialog={{ kind: "create", draft: environmentDraft, valuesShown: true }} />
            </Screen>
            <Screen detail="a form with problems" number="08" screen="08-create-invalid">
                <Catalog
                    dialog={{
                        kind: "create",
                        draft: happyAgentClusterSecretDraftCreate("git_credential", "team"),
                        attempted: true,
                    }}
                />
            </Screen>
            <Screen
                detail="editing an endpoint and replacing its value"
                number="09"
                screen="09-edit"
            >
                <Catalog
                    dialog={{
                        kind: "edit",
                        secretId: "q2k7v0x3m9bfr1tz8c4hw6na",
                        replacing: true,
                        section: "configuration",
                    }}
                />
            </Screen>
            <Screen detail="a secret the reader can only use" number="10" screen="10-view-only">
                <Catalog dialog={{ kind: "edit", secretId: "m4tq8c2wz0h7k1xv9r3bnj5e" }} />
            </Screen>
            <Screen detail="every agent a secret is given to" number="10a" screen="10a-access">
                <Catalog
                    dialog={{
                        kind: "edit",
                        secretId: "q2k7v0x3m9bfr1tz8c4hw6na",
                        section: "access",
                    }}
                    secrets={scopedSecrets}
                />
            </Screen>
            <Screen
                detail="an agent's own secret, shared with subagents"
                number="10b"
                screen="10b-agent-secret"
            >
                <Catalog
                    dialog={{
                        kind: "edit",
                        secretId: "a1g2e3n4t5v6e7r8c9e0l1t2",
                        section: "access",
                    }}
                    secrets={scopedSecrets}
                />
            </Screen>
            <Screen detail="deleting a secret" number="11" screen="11-delete">
                <Catalog
                    dialog={{ kind: "delete", secretId: "q2k7v0x3m9bfr1tz8c4hw6na", version: "v1" }}
                />
            </Screen>
            <Screen detail="deleting an agent's own secret" number="11b" screen="11b-delete-agent">
                <Catalog
                    dialog={{ kind: "delete", secretId: "a1g2e3n4t5v6e7r8c9e0l1t2", version: "v8" }}
                    secrets={scopedSecrets}
                />
            </Screen>
            <Screen
                detail="a new secret when the role can't add team secrets"
                number="08b"
                screen="08b-create-personal-only"
            >
                <Catalog
                    dialog={{
                        kind: "create",
                        draft: happyAgentClusterSecretDraftCreate("environment", "me"),
                    }}
                    owners={["me"]}
                />
            </Screen>
            <Screen
                detail="a personal secret, with Move to Team"
                number="11c"
                screen="11c-move-offer"
            >
                <Catalog
                    dialog={{
                        kind: "edit",
                        secretId: "e5n7v1r0n2m3e4n5t6s7e8n9",
                        section: "access",
                    }}
                />
            </Screen>
            <Screen
                detail="moving a personal secret to the team"
                number="11d"
                screen="11d-move-confirm"
            >
                <Catalog
                    dialog={{ kind: "move", secretId: "e5n7v1r0n2m3e4n5t6s7e8n9", version: "v4" }}
                />
            </Screen>
            <Screen
                detail="a team secret, with Move to Personal"
                number="11e"
                screen="11e-move-personal"
            >
                <Catalog
                    dialog={{
                        kind: "edit",
                        secretId: "q2k7v0x3m9bfr1tz8c4hw6na",
                        section: "access",
                    }}
                />
            </Screen>
            <Screen detail="the catalog could not be read" number="12" screen="12-error">
                <Catalog error="Happy Cloud did not answer. Check your connection." secrets={[]} />
            </Screen>
            <Screen
                detail="an agent asks for a temporary secret of its own"
                number="12b"
                screen="12b-temporary-request"
            >
                <Catalog secrets={scopedSecrets} />
                <HappyAgentClusterSecretCreateDialog
                    initialDraft={filled(happyAgentClusterSecretDraftCreate("environment", "me"), {
                        name: "Vercel deploy token",
                        description: "To deploy the billing page preview",
                        value: {
                            kind: "variables",
                            variables: [{ id: 1, name: "VERCEL_TOKEN", value: "" }],
                        },
                    })}
                    onClose={noop}
                    onSubmit={resolved}
                    owners={BOTH}
                    temporary={{ expiresIn: 7_200 }}
                />
            </Screen>
            <Screen
                detail="an agent proposes new repositories for a deploy key; the key is kept"
                number="14"
                screen="14-propose-repos"
            >
                <Catalog secrets={[deployKey, ...secrets]} />
                <Proposal
                    instructions={DEPLOY_KEY_STEPS}
                    prefill={{
                        type: "git_credential",
                        id: deployKey.id,
                        name: deployKey.name,
                        public: { repos: ["gosolo2/backend", "gosolo2/infra"] },
                    }}
                    secret={deployKey}
                />
            </Screen>
            <Screen
                detail="an agent proposes several changes at once; the key is kept"
                number="14b"
                screen="14b-propose-several"
            >
                <Catalog secrets={[deployKey, ...secrets]} />
                <Proposal
                    instructions={DEPLOY_KEY_STEPS}
                    prefill={{
                        type: "git_credential",
                        id: deployKey.id,
                        name: deployKey.name,
                        description: "Clones and pushes for gosolo2 backend and infra",
                        public: {
                            repos: ["gosolo2/backend", "gosolo2/infra"],
                            operations: ["read", "write"],
                        },
                    }}
                    secret={deployKey}
                />
            </Screen>
            <Screen
                detail="an agent proposes a new server and repositories; the key must be entered again"
                number="15b"
                screen="15b-propose-server-and-repos"
            >
                <Catalog secrets={[deployKey, ...secrets]} />
                <Proposal
                    prefill={{
                        type: "git_credential",
                        id: deployKey.id,
                        name: deployKey.name,
                        public: { server: "git.gosolo.dev", repos: ["gosolo2/*"] },
                    }}
                    secret={deployKey}
                />
            </Screen>
            <Screen
                detail="an agent proposes another server; the key must be entered again"
                number="15"
                screen="15-propose-server"
            >
                <Catalog secrets={[deployKey, ...secrets]} />
                <Proposal
                    prefill={{
                        type: "git_credential",
                        id: deployKey.id,
                        name: deployKey.name,
                        public: { server: "git.gosolo.dev" },
                    }}
                    secret={deployKey}
                />
            </Screen>
            <Screen
                detail="an agent proposes renaming a variable; values must be entered again"
                number="16"
                screen="16-propose-variables"
            >
                <Catalog />
                <Proposal
                    prefill={{
                        type: "environment",
                        id: sentry.id,
                        name: sentry.name,
                        public: { variables: ["SENTRY_DSN", "SENTRY_TOKEN"] },
                    }}
                    secret={sentry}
                />
            </Screen>
            <Screen
                detail="an agent asks for a new token, with steps to get it"
                number="17"
                screen="17-request-with-instructions"
            >
                <Catalog />
                <HappyAgentClusterSecretCreateDialog
                    initialDraft={tokenDraft}
                    instructions={TOKEN_STEPS}
                    onClose={noop}
                    onSubmit={resolved}
                    owners={BOTH}
                />
            </Screen>
            <Screen
                detail="editing a deploy key in Settings: repositories and known hosts, no key"
                number="18"
                screen="18-settings-edit-metadata"
            >
                <Catalog
                    dialog={{ kind: "edit", secretId: deployKey.id, section: "configuration" }}
                    secrets={[deployKey, ...secrets]}
                />
            </Screen>
            <Screen
                description="Environment variables for agents"
                detail="a local Happy Agent keeps its environment bundles"
                number="13"
                screen="13-local-daemon"
            >
                <HappyAgentSecretSettings onSecretCreate={resolved} secrets={localSecrets} />
            </Screen>
        </ComponentPage>
    );
}

function Catalog(props: {
    readonly dialog?: HappyAgentClusterSecretDialog;
    readonly error?: string;
    readonly secrets?: readonly HappyAgentClusterSecretRow[];
    readonly owners?: readonly HappyAgentClusterSecretOwner[];
}) {
    return (
        <HappyAgentClusterSecretSettings
            agents={{
                choicesRead: () => Promise.resolve(agentChoices),
                attach: resolved,
                detach: resolved,
            }}
            clock={clock}
            oidc
            {...(props.dialog ? { initialDialog: props.dialog } : {})}
            {...(props.error ? { error: props.error } : {})}
            onSecretCreate={resolved}
            onSecretDelete={resolved}
            onSecretOwnerChange={() => new Promise((resolve) => setTimeout(resolve, 600))}
            onSecretUpdate={resolved}
            owners={props.owners ?? BOTH}
            secrets={props.secrets ?? secrets}
        />
    );
}

/** The window Happy opens at, and its minimum. */
const WINDOWS = [
    { width: 1100, height: 760 },
    { width: 720, height: 640 },
] as const;

/** One screen of the settings window on Secrets, at both review window sizes. */
function Screen(props: {
    number: string;
    screen: string;
    detail: string;
    description?: string;
    children: ReactNode;
}) {
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — Secrets, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            {/* The overlay is fixed; the transform keeps a dialog inside its screen. */}
            <div style={{ display: "flex", transform: "translateZ(0)" }}>
                <HappyAgentSettingsShell
                    activeCategoryId="secrets"
                    categories={categories}
                    description={
                        props.description ?? "Keys and credentials agents use without seeing them"
                    }
                    onCategorySelect={noop}
                    onClose={noop}
                    title="Secrets"
                >
                    {props.children}
                </HappyAgentSettingsShell>
            </div>
        </FullScreenSpecimen>
    ));
}
