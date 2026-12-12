import type { GenUiClusterSecretPrefill } from "../../genUi/genUiRender";
import {
    endpointHeaders,
    gitValueDraft,
    HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT,
    type HappyAgentClusterGitOperation,
    type HappyAgentClusterGitPublicChange,
    type HappyAgentClusterSecretDetails,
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
    | { readonly type: "environment"; readonly public: { readonly variables: readonly string[] } };

/** What an agent proposed to change on a stored secret, merged over what is stored. */
export interface HappyAgentClusterSecretProposal {
    readonly name?: string;
    readonly description?: string;
    readonly public: HappyAgentClusterSecretPublicDraft;
    readonly uses: readonly HappyAgentClusterSecretUse[];
}

/** The fields the edit form lets a person change while the value stays, as typed. */
export type HappyAgentClusterSecretMetadataDraft =
    | { readonly type: "endpoint"; readonly mcp: boolean }
    | { readonly type: "ssh_key"; readonly knownHosts: string }
    | {
          readonly type: "git_credential";
          readonly repos: string;
          readonly operations: readonly HappyAgentClusterGitOperation[];
          /** Only for an SSH key: pinned host keys, one `known_hosts` line each. */
          readonly knownHosts: string;
      }
    | { readonly type: "environment"; readonly mcp: boolean };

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
    }
    return { ...common, public: stored };
}

/** The form's editable fields, opened on `current`. */
export function happyAgentClusterSecretMetadataDraftOf(
    current: HappyAgentClusterSecretPublicDraft,
    uses: readonly HappyAgentClusterSecretUse[],
): HappyAgentClusterSecretMetadataDraft {
    switch (current.type) {
        case "endpoint":
        case "environment":
            return { type: current.type, mcp: uses.includes("mcp") };
        case "ssh_key":
            return { type: "ssh_key", knownHosts: (current.public.knownHosts ?? []).join("\n") };
        case "git_credential": {
            const method = current.public.method;
            return {
                type: "git_credential",
                repos: (current.public.repos ?? []).join(", "),
                operations: current.public.operations,
                knownHosts: method.kind === "ssh_key" ? (method.knownHosts ?? []).join("\n") : "",
            };
        }
    }
}

/** `base` with the form's fields laid over it. */
export function happyAgentClusterSecretPublicWith(
    base: HappyAgentClusterSecretPublicDraft,
    draft: HappyAgentClusterSecretMetadataDraft,
): HappyAgentClusterSecretPublicDraft {
    if (base.type === "ssh_key" && draft.type === "ssh_key")
        return {
            type: "ssh_key",
            public: { ...base.public, ...knownHostsField(linesOf(draft.knownHosts)) },
        };
    if (base.type === "git_credential" && draft.type === "git_credential") {
        const { repos: _repos, ...rest } = base.public;
        const repos = listOf(draft.repos);
        const method = base.public.method;
        return {
            type: "git_credential",
            public: {
                ...rest,
                ...(repos.length === 0 ? {} : { repos }),
                operations: draft.operations,
                method:
                    method.kind === "ssh_key"
                        ? { kind: "ssh_key", ...knownHostsField(linesOf(draft.knownHosts)) }
                        : method,
            },
        };
    }
    return base;
}

/** The uses `base` takes with the form's MCP choice. */
export function happyAgentClusterSecretUsesWith(
    base: readonly HappyAgentClusterSecretUse[],
    draft: HappyAgentClusterSecretMetadataDraft,
): readonly HappyAgentClusterSecretUse[] {
    if (draft.type !== "endpoint" && draft.type !== "environment") return base;
    const without = base.filter((use) => use !== "mcp");
    return draft.mcp ? [...without, "mcp"] : without;
}

/** The field of `next` that would send the stored value somewhere new; none for metadata alone. */
export function happyAgentClusterSecretNeedsValue(
    stored: HappyAgentClusterSecretPublicDraft,
    next: HappyAgentClusterSecretPublicDraft,
): string | undefined {
    if (stored.type === "endpoint" && next.type === "endpoint") {
        const ports = (target: { readonly ports?: readonly number[] }) =>
            target.ports?.length ? target.ports : [443];
        const names = (p: EndpointPublic) =>
            endpointHeaders(p.algorithm)
                .map((header) => header.name)
                .sort()
                .join("\n");
        if (JSON.stringify(stored.public.via) !== JSON.stringify(next.public.via)) return "Tunnel";
        if (names(stored.public) !== names(next.public)) return "Headers";
        const within = next.public.targets.every((target) =>
            stored.public.targets.some(
                (old) =>
                    old.host === target.host &&
                    ports(target).every((port) => ports(old).includes(port)),
            ),
        );
        return within ? undefined : "Targets";
    }
    if (stored.type === "ssh_key" && next.type === "ssh_key") {
        if (!next.public.hosts.every((host) => stored.public.hosts.includes(host))) return "Hosts";
        if (!(next.public.ports ?? []).every((port) => (stored.public.ports ?? []).includes(port)))
            return "Ports";
        return undefined;
    }
    if (stored.type === "git_credential" && next.type === "git_credential") {
        const a = stored.public;
        const b = next.public;
        if (a.server !== b.server) return "Server";
        if (a.port !== b.port) return "Port";
        if (a.method.kind !== b.method.kind) return "Method";
        const username = (m: HappyAgentClusterGitPublicChange["method"]) =>
            m.kind === "ssh_key" ? undefined : m.username;
        return username(a.method) === username(b.method) ? undefined : "Username";
    }
    if (stored.type === "environment" && next.type === "environment")
        return [...stored.public.variables].sort().join("\n") ===
            [...next.public.variables].sort().join("\n")
            ? undefined
            : "Variables";
    return "Type";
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
    const rows: [string, string, string][] = [
        ["Name", prose(stored.name), prose(next.name)],
        ["Description", prose(stored.description), prose(next.description)],
        ...publicRows(stored.public, next.public),
        [
            "Used by",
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
            ["Targets", targets(a.public), targets(b.public)],
            ["Headers", headers(a.public), headers(b.public)],
        ];
    }
    if (a.type === "ssh_key" && b.type === "ssh_key")
        return [
            ["Hosts", list(a.public.hosts), list(b.public.hosts)],
            [
                "Ports",
                list((a.public.ports ?? []).map(String)),
                list((b.public.ports ?? []).map(String)),
            ],
            ["Known hosts", list(a.public.knownHosts ?? []), list(b.public.knownHosts ?? [])],
        ];
    if (a.type === "git_credential" && b.type === "git_credential") {
        const known = (p: HappyAgentClusterGitPublicChange) =>
            list(p.method.kind === "ssh_key" ? (p.method.knownHosts ?? []) : []);
        const username = (p: HappyAgentClusterGitPublicChange) =>
            text(p.method.kind === "ssh_key" ? "" : (p.method.username ?? ""));
        return [
            ["Server", text(a.public.server), text(b.public.server)],
            ["Port", text(String(a.public.port ?? "")), text(String(b.public.port ?? ""))],
            ["Method", text(a.public.method.kind), text(b.public.method.kind)],
            ["Username", username(a.public), username(b.public)],
            [
                "Repositories",
                list(a.public.repos ?? [], "Every repository"),
                list(b.public.repos ?? [], "Every repository"),
            ],
            ["Operations", list(a.public.operations), list(b.public.operations)],
            ["Known hosts", known(a.public), known(b.public)],
        ];
    }
    if (a.type === "environment" && b.type === "environment")
        return [["Variables", list(a.public.variables), list(b.public.variables)]];
    return [];
}

/** One value as Markdown: inline code, or a note when empty. */
function text(value: string): string {
    const trimmed = value.trim();
    return trimmed === "" ? "_None_" : code(trimmed);
}

/** Words a person wrote, as plain text in Markdown, or a note when empty. */
function prose(value: string): string {
    const trimmed = value.trim();
    return trimmed === "" ? "_None_" : trimmed.replace(/[\\`*_[\]<>#|~!+\-.()]/gu, "\\$&");
}

/** A list as Markdown, one item a line, so the diff marks each item. */
function list(items: readonly string[], empty = "None"): string {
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
