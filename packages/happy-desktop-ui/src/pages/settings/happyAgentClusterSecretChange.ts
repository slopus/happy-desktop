import { t } from "happy-desktop-i18n";
import type { GenUiClusterSecretPrefill } from "../../genUi/genUiRender";
import {
    endpointHeaders,
    happyAgentClusterOidcPublicFrom,
    gitValueDraft,
    HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT,
    happyAgentClusterTotpIsLink,
    type HappyAgentClusterGitPublicChange,
    type HappyAgentClusterOidcPublic,
    type HappyAgentClusterTotpPublic,
    type HappyAgentClusterSecretDetails,
    type HappyAgentClusterSecretShapeDraft,
    type HappyAgentClusterSecretTargetDraft,
    type HappyAgentClusterSecretUse,
    type HappyAgentClusterSecretValueDraft,
} from "./happyAgentClusterSecretDraft";

/*
 * Changing a stored secret's metadata: what an agent proposes, what the edit
 * form changes on top of it, and what saving would change, field by field.
 *
 * The cluster keeps a secret's value when a change touches only metadata, and
 * refuses one that would send the value somewhere new without it being typed
 * again (happy-cluster docs/secrets.md, "Metadata edits"). `needsValue` mirrors
 * that rule so the form can ask for the value first; the cluster decides.
 */

type EndpointPublic = Extract<HappyAgentClusterSecretDetails, { type: "endpoint" }>["public"];
type SshPublic = {
    readonly hosts: readonly string[];
    readonly ports?: readonly number[];
    readonly knownHosts?: readonly string[];
};

/** A secret's public metadata by type, as stored or as a change would leave it. */
export type HappyAgentClusterSecretPublicDraft =
    | { readonly type: "endpoint"; readonly public: EndpointPublic }
    | { readonly type: "ssh_key"; readonly public: SshPublic }
    | { readonly type: "git_credential"; readonly public: HappyAgentClusterGitPublicChange }
    | { readonly type: "environment"; readonly public: { readonly variables: readonly string[] } }
    | { readonly type: "totp"; readonly public: HappyAgentClusterTotpPublic }
    | { readonly type: "oidc"; readonly public: HappyAgentClusterOidcPublic };

/** What an agent proposed to change on a stored secret, merged over what is stored. */
export interface HappyAgentClusterSecretProposal {
    readonly name?: string;
    readonly description?: string;
    readonly public: HappyAgentClusterSecretPublicDraft;
    readonly uses: readonly HappyAgentClusterSecretUse[];
}

/** The stored public metadata of `secret`, as a draft. */
export function happyAgentClusterSecretPublicOf(
    secret: HappyAgentClusterSecretDetails,
): HappyAgentClusterSecretPublicDraft {
    if (secret.type !== "git_credential") return secret;
    const method = secret.public.method;
    return {
        type: "git_credential",
        public: {
            ...secret.public,
            method:
                method.kind === "ssh_key"
                    ? { kind: "ssh_key", ...knownHostsField(method.knownHosts) }
                    : method,
        },
    };
}

/**
 * The stored secret with what a `cluster_secret` action proposes laid over it:
 * each field the agent names replaces the stored one, the rest stay.
 */
export function happyAgentClusterSecretProposalOf(
    secret: HappyAgentClusterSecretDetails & {
        readonly name: string;
        readonly description: string;
        readonly uses: readonly HappyAgentClusterSecretUse[];
    },
    prefill: GenUiClusterSecretPrefill,
): HappyAgentClusterSecretProposal {
    const stored = happyAgentClusterSecretPublicOf(secret);
    const common = {
        ...(prefill.name === secret.name ? {} : { name: prefill.name }),
        ...(prefill.description === undefined || prefill.description === secret.description
            ? {}
            : { description: prefill.description }),
        uses: prefill.uses ?? secret.uses,
    };
    if (prefill.type !== stored.type) return { ...common, uses: secret.uses, public: stored };
    switch (prefill.type) {
        case "endpoint": {
            if (stored.type !== "endpoint") break;
            const proposed = prefill.public;
            return {
                ...common,
                public: {
                    type: "endpoint",
                    public: {
                        ...stored.public,
                        ...(proposed?.targets ? { targets: proposed.targets } : {}),
                        ...(proposed?.headers
                            ? { algorithm: { kind: "headers", headers: proposed.headers } }
                            : {}),
                    },
                },
            };
        }
        case "ssh_key": {
            if (stored.type !== "ssh_key") break;
            return {
                ...common,
                public: { type: "ssh_key", public: { ...stored.public, ...prefill.public } },
            };
        }
        case "git_credential": {
            if (stored.type !== "git_credential") break;
            const proposed = prefill.public;
            const method = proposed?.method;
            return {
                ...common,
                public: {
                    type: "git_credential",
                    public: {
                        ...stored.public,
                        ...(proposed?.server === undefined ? {} : { server: proposed.server }),
                        ...(proposed?.port === undefined ? {} : { port: proposed.port }),
                        ...(proposed?.repos === undefined ? {} : { repos: proposed.repos }),
                        ...(proposed?.operations === undefined
                            ? {}
                            : { operations: proposed.operations }),
                        ...(method === undefined
                            ? {}
                            : {
                                  method:
                                      method.kind === "password"
                                          ? { kind: "password", username: method.username ?? "" }
                                          : method,
                              }),
                    },
                },
            };
        }
        case "environment": {
            if (stored.type !== "environment") break;
            const variables = prefill.public?.variables;
            return {
                ...common,
                public: variables ? { type: "environment", public: { variables } } : stored,
            };
        }
        case "totp": {
            if (stored.type !== "totp") break;
            return {
                ...common,
                public: { type: "totp", public: { ...stored.public, ...prefill.public } },
            };
        }
    }
    return { ...common, public: stored };
}

/**
 * The fields of the add form, opened on a stored secret's metadata, so a
 * secret is changed in the same form it was added in. Target rows start at
 * `firstId`.
 */
export function happyAgentClusterSecretShapeDraftOf(
    current: HappyAgentClusterSecretPublicDraft,
    uses: readonly HappyAgentClusterSecretUse[],
    firstId: number,
): HappyAgentClusterSecretShapeDraft {
    switch (current.type) {
        case "endpoint":
            return {
                type: "endpoint",
                targets: current.public.targets.map((target, index) => ({
                    id: firstId + index,
                    host: target.host,
                    path: target.pathPrefixes?.[0] ?? "",
                    kept: target,
                })),
                mcp: uses.includes("mcp"),
            };
        case "ssh_key":
            return {
                type: "ssh_key",
                hosts: current.public.hosts.join(", "),
                knownHosts: (current.public.knownHosts ?? []).join("\n"),
                ...(current.public.ports ? { ports: current.public.ports } : {}),
            };
        case "git_credential": {
            const { method, port, expiresAt } = current.public;
            return {
                type: "git_credential",
                server: current.public.server,
                ...(port === undefined ? {} : { port }),
                ...(expiresAt === undefined ? {} : { expiresAt }),
                method: method.kind,
                username: method.kind === "ssh_key" ? "" : (method.username ?? ""),
                repos: (current.public.repos ?? []).join(", "),
                operations: current.public.operations,
                knownHosts: method.kind === "ssh_key" ? (method.knownHosts ?? []).join("\n") : "",
            };
        }
        case "environment":
            return { type: "environment", mcp: uses.includes("mcp") };
        case "totp":
            return {
                type: "totp",
                algorithm: current.public.algorithm,
                digits: current.public.digits,
                period: String(current.public.period),
            };
        case "oidc":
            return {
                type: "oidc",
                audience: current.public.audience,
                variable: current.public.variable,
                algorithm: current.public.algorithm ?? "",
            };
    }
}

/**
 * The metadata the form's fields and value leave, over `base`, the metadata
 * the form opened on: what the form has no field for stays as `base` has it.
 * An environment's variable names are in its value while one is typed.
 */
export function happyAgentClusterSecretPublicFrom(
    shape: HappyAgentClusterSecretShapeDraft,
    value: HappyAgentClusterSecretValueDraft | undefined,
    base: HappyAgentClusterSecretPublicDraft,
): HappyAgentClusterSecretPublicDraft {
    switch (shape.type) {
        case "endpoint":
            return base.type === "endpoint"
                ? {
                      type: "endpoint",
                      public: {
                          ...base.public,
                          targets: shape.targets.map(endpointTargetOf),
                          /* Headers are typed with the value, so a typed value names them. */
                          ...(value?.kind === "headers" && base.public.algorithm.kind === "headers"
                              ? {
                                    algorithm: {
                                        kind: "headers",
                                        headers: value.headers.map((header) => ({
                                            name: header.name.trim(),
                                            ...(header.prefix === ""
                                                ? {}
                                                : { prefix: header.prefix }),
                                        })),
                                    },
                                }
                              : {}),
                      },
                  }
                : base;
        case "ssh_key": {
            if (base.type !== "ssh_key") return base;
            const { knownHosts: _knownHosts, ports: _ports, ...rest } = base.public;
            return {
                type: "ssh_key",
                public: {
                    ...rest,
                    hosts: listOf(shape.hosts),
                    ...(shape.ports?.length ? { ports: shape.ports } : {}),
                    ...knownHostsField(linesOf(shape.knownHosts)),
                },
            };
        }
        case "git_credential": {
            const repos = listOf(shape.repos);
            const username = shape.username.trim();
            return {
                type: "git_credential",
                public: {
                    server: shape.server.trim(),
                    ...(shape.port === undefined ? {} : { port: shape.port }),
                    method:
                        shape.method === "ssh_key"
                            ? { kind: "ssh_key", ...knownHostsField(linesOf(shape.knownHosts)) }
                            : shape.method === "password"
                              ? { kind: "password", username }
                              : username === ""
                                ? { kind: "token" }
                                : { kind: "token", username },
                    ...(repos.length === 0 ? {} : { repos }),
                    operations: shape.operations,
                    ...(shape.expiresAt === undefined ? {} : { expiresAt: shape.expiresAt }),
                },
            };
        }
        case "environment":
            return {
                type: "environment",
                public: {
                    variables:
                        value?.kind === "variables"
                            ? value.variables.map((variable) => variable.name.trim())
                            : base.type === "environment"
                              ? base.public.variables
                              : [],
                },
            };
        case "totp": {
            if (base.type !== "totp") return base;
            /* A link brings its own settings, which the cluster reads from it. */
            if (value?.kind === "otp" && happyAgentClusterTotpIsLink(value.key)) return base;
            const period = Number(shape.period.trim());
            return {
                type: "totp",
                public: {
                    ...base.public,
                    algorithm: shape.algorithm,
                    digits: shape.digits,
                    period: Number.isInteger(period) && period > 0 ? period : base.public.period,
                },
            };
        }
        case "oidc":
            return { type: "oidc", public: happyAgentClusterOidcPublicFrom(shape) };
    }
}

/** A target row as the cluster stores it: as it opened when its host and path are unchanged. */
function endpointTargetOf(
    row: HappyAgentClusterSecretTargetDraft,
): EndpointPublic["targets"][number] {
    const host = row.host.trim();
    const path = row.path.trim();
    const kept = row.kept;
    if (kept && kept.host === host && (kept.pathPrefixes?.[0] ?? "") === path) return kept;
    /* The row edits the first path; the others it has no field for stay. */
    const prefixes = [...(path === "" ? [] : [path]), ...(kept?.pathPrefixes?.slice(1) ?? [])];
    return {
        host,
        ...(kept?.ports ? { ports: kept.ports } : {}),
        ...(kept?.methods ? { methods: kept.methods } : {}),
        ...(prefixes.length === 0 ? {} : { pathPrefixes: prefixes }),
    };
}

/** The uses `base` takes with the form's MCP choice. */
export function happyAgentClusterSecretUsesFrom(
    base: readonly HappyAgentClusterSecretUse[],
    shape: HappyAgentClusterSecretShapeDraft,
): readonly HappyAgentClusterSecretUse[] {
    if (shape.type !== "endpoint" && shape.type !== "environment") return base;
    const without = base.filter((use) => use !== "mcp");
    return shape.mcp ? [...without, "mcp"] : without;
}

/** The field of `next` that would send the stored value somewhere new; none for metadata alone. */
export function happyAgentClusterSecretNeedsValue(
    stored: HappyAgentClusterSecretPublicDraft,
    next: HappyAgentClusterSecretPublicDraft,
): string | undefined {
    const field = t().settingsAccess.secretField;
    if (stored.type === "endpoint" && next.type === "endpoint") {
        const ports = (target: { readonly ports?: readonly number[] }) =>
            target.ports?.length ? target.ports : [443];
        const names = (p: EndpointPublic) =>
            endpointHeaders(p.algorithm)
                .map((header) => header.name)
                .sort()
                .join("\n");
        if (JSON.stringify(stored.public.via) !== JSON.stringify(next.public.via))
            return field.tunnel;
        if (names(stored.public) !== names(next.public)) return field.headers;
        const within = next.public.targets.every((target) =>
            stored.public.targets.some(
                (old) =>
                    old.host === target.host &&
                    ports(target).every((port) => ports(old).includes(port)),
            ),
        );
        return within ? undefined : field.targets;
    }
    if (stored.type === "ssh_key" && next.type === "ssh_key") {
        if (!next.public.hosts.every((host) => stored.public.hosts.includes(host)))
            return field.hosts;
        if (!(next.public.ports ?? []).every((port) => (stored.public.ports ?? []).includes(port)))
            return field.ports;
        return undefined;
    }
    if (stored.type === "git_credential" && next.type === "git_credential") {
        const a = stored.public;
        const b = next.public;
        if (a.server !== b.server) return field.server;
        if (a.port !== b.port) return field.port;
        if (a.method.kind !== b.method.kind) return field.method;
        const username = (m: HappyAgentClusterGitPublicChange["method"]) =>
            m.kind === "ssh_key" ? undefined : m.username;
        return username(a.method) === username(b.method) ? undefined : field.username;
    }
    if (stored.type === "environment" && next.type === "environment")
        return [...stored.public.variables].sort().join("\n") ===
            [...next.public.variables].sort().join("\n")
            ? undefined
            : field.variables;
    if (stored.type === "totp" && next.type === "totp") {
        /* The issuer and account only name it; the seed makes codes by these. */
        if (stored.public.algorithm !== next.public.algorithm) return field.algorithm;
        if (stored.public.digits !== next.public.digits) return field.digits;
        if (stored.public.period !== next.public.period) return field.period;
        return undefined;
    }
    /* An identity has no value, so nothing it changes needs one. */
    if (stored.type === "oidc" && next.type === "oidc") return undefined;
    return field.type;
}

/** An empty value of the shape `next` takes, for typing it again. */
export function happyAgentClusterSecretValueDraftFor(
    next: HappyAgentClusterSecretPublicDraft,
): HappyAgentClusterSecretValueDraft {
    switch (next.type) {
        case "endpoint":
            return {
                kind: "headers",
                headers: endpointHeaders(next.public.algorithm).map((header, index) => ({
                    id: index + 1,
                    name: header.name,
                    prefix: header.prefix ?? "",
                    value: "",
                })),
            };
        case "ssh_key":
            return { kind: "key", privateKey: "", passphrase: "" };
        case "git_credential":
            return gitValueDraft(next.public.method.kind);
        case "environment":
            return {
                kind: "variables",
                variables: next.public.variables.map((name, index) => ({
                    id: index + 1,
                    name,
                    value: "",
                })),
            };
        case "totp":
            return { kind: "otp", key: "" };
        case "oidc":
            return { kind: "none" };
    }
}

/** One field a save would change, each side as Markdown for the diff. */
export interface HappyAgentClusterSecretFieldChange {
    readonly label: string;
    readonly before: string;
    readonly after: string;
}

/**
 * Every field the stored secret and what saving would leave are compared on,
 * changed or not, in form order.
 */
export function happyAgentClusterSecretFields(
    stored: {
        readonly name: string;
        readonly description: string;
        readonly public: HappyAgentClusterSecretPublicDraft;
        readonly uses: readonly HappyAgentClusterSecretUse[];
    },
    next: {
        readonly name: string;
        readonly description: string;
        readonly public: HappyAgentClusterSecretPublicDraft;
        readonly uses: readonly HappyAgentClusterSecretUse[];
    },
): HappyAgentClusterSecretFieldChange[] {
    const field = t().settingsAccess.secretField;
    const rows: [string, string, string][] = [
        [field.name, prose(stored.name), prose(next.name)],
        [field.description, prose(stored.description), prose(next.description)],
        ...publicRows(stored.public, next.public),
        [
            field.usedBy,
            list(stored.uses.map((use) => HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT[use])),
            list(next.uses.map((use) => HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT[use])),
        ],
    ];
    return rows.map(([label, before, after]) => ({ label, before, after }));
}

/** The fields that differ between the stored secret and what saving would leave, in form order. */
export function happyAgentClusterSecretChanges(
    ...sides: Parameters<typeof happyAgentClusterSecretFields>
): HappyAgentClusterSecretFieldChange[] {
    return happyAgentClusterSecretFields(...sides).filter((field) => field.before !== field.after);
}

function publicRows(
    a: HappyAgentClusterSecretPublicDraft,
    b: HappyAgentClusterSecretPublicDraft,
): [string, string, string][] {
    const field = t().settingsAccess.secretField;
    if (a.type === "endpoint" && b.type === "endpoint") {
        const targets = (p: EndpointPublic) =>
            list(
                p.targets.map((target) =>
                    [
                        target.host,
                        target.ports?.length ? `:${target.ports.join(",")}` : "",
                        target.pathPrefixes?.length ? ` ${target.pathPrefixes.join(" ")}` : "",
                        target.methods?.length ? ` (${target.methods.join(", ")})` : "",
                    ].join(""),
                ),
            );
        const headers = (p: EndpointPublic) =>
            list(endpointHeaders(p.algorithm).map((h) => `${h.name}: ${h.prefix ?? ""}…`));
        return [
            [field.targets, targets(a.public), targets(b.public)],
            [field.headers, headers(a.public), headers(b.public)],
        ];
    }
    if (a.type === "ssh_key" && b.type === "ssh_key")
        return [
            [field.hosts, hosts(a.public), hosts(b.public)],
            [field.knownHosts, list(a.public.knownHosts ?? []), list(b.public.knownHosts ?? [])],
        ];
    if (a.type === "git_credential" && b.type === "git_credential") {
        const words = t().settingsAccess.secretChange;
        const known = (p: HappyAgentClusterGitPublicChange) =>
            list(p.method.kind === "ssh_key" ? (p.method.knownHosts ?? []) : []);
        const username = (p: HappyAgentClusterGitPublicChange) =>
            text(p.method.kind === "ssh_key" ? "" : (p.method.username ?? ""));
        return [
            [field.server, server(a.public), server(b.public)],
            [field.method, text(a.public.method.kind), text(b.public.method.kind)],
            [field.username, username(a.public), username(b.public)],
            [
                field.repositories,
                list(a.public.repos ?? [], words.everyRepository),
                list(b.public.repos ?? [], words.everyRepository),
            ],
            [field.operations, list(a.public.operations), list(b.public.operations)],
            [field.knownHosts, known(a.public), known(b.public)],
        ];
    }
    if (a.type === "environment" && b.type === "environment")
        return [[field.variables, list(a.public.variables), list(b.public.variables)]];
    if (a.type === "totp" && b.type === "totp") {
        const words = t().settingsAccess.secretChange;
        return [
            [field.issuer, text(a.public.issuer ?? ""), text(b.public.issuer ?? "")],
            [field.account, text(a.public.account ?? ""), text(b.public.account ?? "")],
            [field.algorithm, text(a.public.algorithm), text(b.public.algorithm)],
            [field.digits, text(String(a.public.digits)), text(String(b.public.digits))],
            [
                field.period,
                text(words.seconds({ seconds: String(a.public.period) })),
                text(words.seconds({ seconds: String(b.public.period) })),
            ],
        ];
    }
    if (a.type === "oidc" && b.type === "oidc") {
        const algorithm = (p: HappyAgentClusterOidcPublic) =>
            text(p.algorithm ?? t().settingsAccess.secretForm.algorithmAutomatic);
        return [
            [field.audience, text(a.public.audience), text(b.public.audience)],
            [field.variable, text(a.public.variable), text(b.public.variable)],
            [field.algorithm, algorithm(a.public), algorithm(b.public)],
        ];
    }
    return [];
}

/** SSH hosts as Markdown, with the ports they are reached on. */
function hosts(p: SshPublic): string {
    const words = t().settingsAccess.secretChange;
    return list([...p.hosts, ...(p.ports ?? []).map((port) => words.port({ port: String(port) }))]);
}

/** A git server as Markdown, with its port when it has one. */
function server(p: HappyAgentClusterGitPublicChange): string {
    return text(p.port === undefined ? p.server : `${p.server}:${String(p.port)}`);
}

/** One value as Markdown: inline code, or a note when empty. */
function text(value: string): string {
    const trimmed = value.trim();
    return trimmed === "" ? `_${t().common.state.none}_` : code(trimmed);
}

/** Words a person wrote, as plain text in Markdown, or a note when empty. */
function prose(value: string): string {
    const trimmed = value.trim();
    return trimmed === ""
        ? `_${t().common.state.none}_`
        : trimmed.replace(/[\\`*_[\]<>#|~!+\-.()]/gu, "\\$&");
}

/** A list as Markdown, one item a line, so the diff marks each item. */
function list(items: readonly string[], empty = t().common.state.none): string {
    return items.length === 0 ? `_${empty}_` : items.map((item) => `- ${code(item)}`).join("\n");
}

function code(value: string): string {
    const fence = value.includes("`") ? "``" : "`";
    return `${fence}${value}${fence}`;
}

/** `knownHosts` when there are any; none leaves the field out, as the cluster stores it. */
function knownHostsField(items: readonly string[] | undefined): {
    readonly knownHosts?: readonly string[];
} {
    return items?.length ? { knownHosts: items } : {};
}

/** One item per non-empty line. */
function linesOf(text: string): string[] {
    return text
        .split(/\r?\n/u)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
}

/** Splits a typed list on commas and whitespace. */
function listOf(text: string): string[] {
    return text
        .split(/[\s,]+/u)
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
}

/** Whether two metadata drafts say the same, whatever order their fields were written in. */
export function happyAgentClusterSecretPublicSame(
    a: HappyAgentClusterSecretPublicDraft,
    b: HappyAgentClusterSecretPublicDraft,
): boolean {
    return a.type === b.type && stableJson(a.public) === stableJson(b.public);
}

function stableJson(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
    if (typeof value === "object" && value !== null)
        return `{${Object.entries(value)
            .filter(([, item]) => item !== undefined)
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
            .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`)
            .join(",")}}`;
    return JSON.stringify(value);
}
