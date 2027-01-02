import { t } from "happy-desktop-i18n";
import type { GenUiClusterSecretPrefill } from "../../genUi/genUiRender";
import {
    HAPPY_AGENT_CLUSTER_SECRET_LIFETIMES,
    type HappyAgentClusterSecretLifetime,
} from "./happyAgentClusterSecretExpiry";

export type HappyAgentClusterSecretType =
    | "endpoint"
    | "ssh_key"
    | "git_credential"
    | "environment"
    | "totp"
    | "oidc";
/** Who a person may create a secret for: the team, or only themselves. */
export type HappyAgentClusterSecretOwner = "me" | "team";
/**
 * Who may see a secret: `global` is the cluster's catalog, the team's and each
 * member's own, and `agent` is one agent's. Either reaches an agent only
 * through a grant or a share.
 */
export type HappyAgentClusterSecretScope = "global" | "agent";
export type HappyAgentClusterSecretUse =
    | "egress"
    | "inference"
    | "git"
    | "ssh"
    | "mcp"
    | "environment"
    | "otp"
    | "oidc";
export type HappyAgentClusterGitOperation = "read" | "write";
export type HappyAgentClusterGitMethod = "ssh_key" | "password" | "token";
/** How a 2FA secret's codes are made. */
export type HappyAgentClusterTotpAlgorithm = "SHA1" | "SHA256" | "SHA512";
/** How many digits a 2FA code has. */
export type HappyAgentClusterTotpDigits = 6 | 7 | 8;

/** A 2FA secret's public settings: the site and account, and how its codes are made. */
export interface HappyAgentClusterTotpPublic {
    readonly issuer?: string;
    readonly account?: string;
    readonly algorithm: HappyAgentClusterTotpAlgorithm;
    readonly digits: HappyAgentClusterTotpDigits;
    /** Seconds each code lasts. */
    readonly period: number;
}

/** The only audiences an OIDC identity's tokens are made for; none listed allows any. */
export interface HappyAgentClusterOidcPublic {
    readonly audiences: string[];
}

/** What an outside service is told to trust to accept an identity's tokens. */
export interface HappyAgentClusterOidcTrust {
    /** `null` while the server can issue no tokens. */
    readonly issuer: string | null;
    readonly subject: string;
    /** Empty for any audience. */
    readonly audiences: readonly string[];
}

/** A secret's metadata by type, as the cluster publishes it. */
export type HappyAgentClusterSecretDetails =
    | {
          readonly type: "endpoint";
          readonly public: {
              readonly targets: readonly {
                  readonly host: string;
                  readonly ports?: readonly number[];
                  readonly pathPrefixes?: readonly string[];
                  readonly methods?: readonly string[];
              }[];
              /** `none` sends requests as they are, as a tunnel route without a credential does. */
              readonly algorithm:
                  | {
                        readonly kind: "headers";
                        readonly headers: readonly {
                            readonly name: string;
                            readonly prefix?: string;
                        }[];
                    }
                  | { readonly kind: "none" };
              /** The tunnel that carries its requests, and where the tunnel sends them. */
              readonly via?: {
                  readonly tunnel: {
                      readonly tunnelId: string;
                      readonly upstream: {
                          readonly scheme: "http" | "https";
                          readonly host: string;
                          readonly port: number;
                      };
                  };
              };
          };
      }
    | {
          readonly type: "ssh_key";
          readonly public: {
              readonly hosts: readonly string[];
              readonly ports?: readonly number[];
              readonly fingerprint: string;
              readonly knownHosts?: readonly string[];
          };
      }
    | {
          readonly type: "git_credential";
          readonly public: {
              readonly server: string;
              readonly port?: number;
              readonly method:
                  | {
                        readonly kind: "ssh_key";
                        readonly fingerprint: string;
                        readonly knownHosts?: readonly string[];
                    }
                  | { readonly kind: "password"; readonly username: string }
                  | { readonly kind: "token"; readonly username?: string };
              readonly repos?: readonly string[];
              readonly operations: readonly HappyAgentClusterGitOperation[];
              readonly expiresAt?: number;
          };
      }
    | { readonly type: "environment"; readonly public: { readonly variables: readonly string[] } }
    | { readonly type: "totp"; readonly public: HappyAgentClusterTotpPublic }
    | {
          readonly type: "oidc";
          readonly public: HappyAgentClusterOidcPublic;
          readonly oidc: HappyAgentClusterOidcTrust;
      };

/**
 * A new secret with its write-only value, shaped as the cluster's create
 * request; it is always global. `expiresIn`, in seconds, is sent only for one
 * that expires.
 */
export type HappyAgentClusterSecretCreateInput = {
    readonly name: string;
    readonly description: string;
    readonly owner: HappyAgentClusterSecretOwner;
    readonly expiresIn?: number;
} & (
    | {
          readonly type: "endpoint";
          readonly public: {
              targets: { host: string; pathPrefixes?: string[] }[];
              algorithm: { kind: "headers"; headers: { name: string; prefix?: string }[] };
          };
          readonly uses: ("egress" | "inference" | "mcp")[];
          readonly material: Record<string, string>;
      }
    | {
          readonly type: "ssh_key";
          readonly public: { hosts: string[]; knownHosts?: string[] };
          readonly uses: "ssh"[];
          readonly material: { privateKey: string; passphrase?: string };
      }
    | {
          readonly type: "git_credential";
          readonly public: GitPublicInput & { method: { kind: "ssh_key"; knownHosts?: string[] } };
          readonly uses: "git"[];
          readonly material: { privateKey: string; passphrase?: string };
      }
    | {
          readonly type: "git_credential";
          readonly public: GitPublicInput & { method: { kind: "password"; username: string } };
          readonly uses: "git"[];
          readonly material: { password: string };
      }
    | {
          readonly type: "git_credential";
          readonly public: GitPublicInput & { method: { kind: "token"; username?: string } };
          readonly uses: "git"[];
          readonly material: { token: string };
      }
    | {
          readonly type: "environment";
          readonly uses: ("environment" | "mcp")[];
          readonly material: Record<string, string>;
      }
    | {
          readonly type: "totp";
          /** With a link, what this leaves out the cluster reads from the link. */
          readonly public: Partial<HappyAgentClusterTotpPublic>;
          readonly uses: "otp"[];
          readonly material: HappyAgentClusterTotpSeed;
      }
    /** An identity has no value: the cluster signs a token each time an agent asks for one. */
    | {
          readonly type: "oidc";
          readonly public: HappyAgentClusterOidcPublic;
          readonly uses: "oidc"[];
      }
);

/** A 2FA seed as typed: a site's setup key, or the `otpauth://` link in its QR code. */
export type HappyAgentClusterTotpSeed = { readonly seed: string } | { readonly uri: string };

interface GitPublicInput {
    server: string;
    repos?: string[];
    operations: HappyAgentClusterGitOperation[];
}

/** A replacement value. It replaces the whole value and keeps the metadata. */
export type HappyAgentClusterSecretMaterial =
    | Record<string, string>
    | { privateKey: string; passphrase?: string }
    | { password: string }
    | { token: string }
    | HappyAgentClusterTotpSeed
    /** Keeps a 2FA secret's stored seed while its settings change. */
    | { readonly seed: null };

/**
 * A secret's new public metadata, of its own type. What the cluster derives
 * from the value (an SSH key's public key and fingerprint) may be left out or
 * sent as stored; it is kept either way.
 */
export type HappyAgentClusterSecretPublicChange =
    | Extract<HappyAgentClusterSecretDetails, { type: "endpoint" }>["public"]
    | {
          readonly hosts: readonly string[];
          readonly ports?: readonly number[];
          readonly knownHosts?: readonly string[];
      }
    | HappyAgentClusterGitPublicChange
    | { readonly variables: readonly string[] }
    | Partial<HappyAgentClusterTotpPublic>
    | HappyAgentClusterOidcPublic;

export interface HappyAgentClusterGitPublicChange {
    readonly server: string;
    readonly port?: number;
    readonly method:
        | { readonly kind: "ssh_key"; readonly knownHosts?: readonly string[] }
        | { readonly kind: "password"; readonly username: string }
        | { readonly kind: "token"; readonly username?: string };
    readonly repos?: readonly string[];
    readonly operations: readonly HappyAgentClusterGitOperation[];
    readonly expiresAt?: number;
}

/**
 * What an edit changes; an absent field stays as it is. A new `public`
 * without `material` keeps the stored value: the cluster takes it only while
 * it changes metadata, never where the value goes.
 */
export interface HappyAgentClusterSecretUpdateInput {
    readonly name?: string;
    readonly description?: string;
    readonly public?: HappyAgentClusterSecretPublicChange;
    readonly uses?: readonly HappyAgentClusterSecretUse[];
    readonly material?: HappyAgentClusterSecretMaterial;
}

/** One host an endpoint sends its headers to, as stored. */
export type HappyAgentClusterSecretEndpointTarget = Extract<
    HappyAgentClusterSecretDetails,
    { type: "endpoint" }
>["public"]["targets"][number];

export interface HappyAgentClusterSecretTargetDraft {
    readonly id: number;
    readonly host: string;
    readonly path: string;
    /** The stored target this row opened on, whose ports and methods it keeps. */
    readonly kept?: HappyAgentClusterSecretEndpointTarget;
}

export interface HappyAgentClusterSecretHeaderDraft {
    readonly id: number;
    readonly name: string;
    readonly prefix: string;
    readonly value: string;
}

export interface HappyAgentClusterSecretVariableDraft {
    readonly id: number;
    readonly name: string;
    readonly value: string;
    /** The agent asking for it said the value is a file's contents. */
    readonly file?: boolean;
}

/** A write-only value being typed, by the shape the secret's type takes. */
export type HappyAgentClusterSecretValueDraft =
    | { readonly kind: "headers"; readonly headers: readonly HappyAgentClusterSecretHeaderDraft[] }
    | { readonly kind: "key"; readonly privateKey: string; readonly passphrase: string }
    | { readonly kind: "password"; readonly password: string }
    | { readonly kind: "token"; readonly token: string }
    | {
          readonly kind: "variables";
          readonly variables: readonly HappyAgentClusterSecretVariableDraft[];
      }
    /** A 2FA setup key or `otpauth://` link, told apart by the link's prefix. */
    | { readonly kind: "otp"; readonly key: string }
    /** An OIDC identity, which has no value to type. */
    | { readonly kind: "none" };

/** The metadata a new secret is created with, by type. */
export type HappyAgentClusterSecretShapeDraft =
    | {
          readonly type: "endpoint";
          readonly targets: readonly HappyAgentClusterSecretTargetDraft[];
          readonly mcp: boolean;
      }
    | {
          readonly type: "ssh_key";
          readonly hosts: string;
          /** Pinned host keys, one `known_hosts` line each. */
          readonly knownHosts: string;
          /** Kept as stored; the form has no field for them. */
          readonly ports?: readonly number[];
      }
    | {
          readonly type: "git_credential";
          readonly server: string;
          /** Kept as stored; the form has no field for it. */
          readonly port?: number;
          readonly expiresAt?: number;
          readonly method: HappyAgentClusterGitMethod;
          readonly username: string;
          readonly repos: string;
          readonly operations: readonly HappyAgentClusterGitOperation[];
          /** Pinned host keys for an SSH key, one `known_hosts` line each. */
          readonly knownHosts: string;
      }
    | { readonly type: "environment"; readonly mcp: boolean }
    | {
          readonly type: "totp";
          readonly algorithm: HappyAgentClusterTotpAlgorithm;
          readonly digits: HappyAgentClusterTotpDigits;
          /** Seconds each code lasts, as typed. */
          readonly period: string;
      }
    | {
          readonly type: "oidc";
          /** Off allows any audience, whatever is typed below it. */
          readonly limited: boolean;
          /** One audience per line. */
          readonly audiences: string;
      };

/** A new secret while its form is open. Its value stays in this draft and nowhere else. */
export interface HappyAgentClusterSecretCreateDraft {
    readonly owner: HappyAgentClusterSecretOwner;
    readonly lifetime: HappyAgentClusterSecretLifetime;
    readonly name: string;
    readonly description: string;
    readonly shape: HappyAgentClusterSecretShapeDraft;
    readonly value: HappyAgentClusterSecretValueDraft;
    readonly nextId: number;
}

export const HAPPY_AGENT_CLUSTER_SECRET_TYPES: readonly HappyAgentClusterSecretType[] = [
    "endpoint",
    "git_credential",
    "ssh_key",
    "environment",
    "oidc",
    "totp",
];

/** Each type's name, one-line description and icon; the words are read in the window's language. */
export const HAPPY_AGENT_CLUSTER_SECRET_TYPE_TEXT: Record<
    HappyAgentClusterSecretType,
    {
        readonly label: string;
        readonly description: string;
        readonly icon: "globe" | "branch" | "terminal" | "braces" | "shield" | "identity";
    }
> = {
    endpoint: {
        get label() {
            return t().settingsAccess.secretType.endpoint;
        },
        get description() {
            return t().settingsAccess.secretType.endpointDescription;
        },
        icon: "globe",
    },
    git_credential: {
        get label() {
            return t().settingsAccess.secretType.gitCredential;
        },
        get description() {
            return t().settingsAccess.secretType.gitCredentialDescription;
        },
        icon: "branch",
    },
    ssh_key: {
        get label() {
            return t().settingsAccess.secretType.sshKey;
        },
        get description() {
            return t().settingsAccess.secretType.sshKeyDescription;
        },
        icon: "terminal",
    },
    environment: {
        get label() {
            return t().settingsAccess.secretType.environment;
        },
        get description() {
            return t().settingsAccess.secretType.environmentDescription;
        },
        icon: "braces",
    },
    totp: {
        get label() {
            return t().settingsAccess.secretType.totp;
        },
        get description() {
            return t().settingsAccess.secretType.totpDescription;
        },
        icon: "shield",
    },
    oidc: {
        get label() {
            return t().settingsAccess.secretType.oidc;
        },
        get description() {
            return t().settingsAccess.secretType.oidcDescription;
        },
        icon: "identity",
    },
};

/** What each use is called, read in the window's language. */
export const HAPPY_AGENT_CLUSTER_SECRET_USE_TEXT: Record<HappyAgentClusterSecretUse, string> = {
    get egress() {
        return t().settingsAccess.secretUse.egress;
    },
    get inference() {
        return t().settingsAccess.secretUse.inference;
    },
    git: "Git",
    ssh: "SSH",
    oidc: "OIDC",
    get mcp() {
        return t().settingsAccess.secretUse.mcp;
    },
    get environment() {
        return t().settingsAccess.secretUse.environment;
    },
    get otp() {
        return t().settingsAccess.secretUse.otp;
    },
};

function gitMethodText(method: HappyAgentClusterGitMethod): string {
    const words = t().settingsAccess.secretSummary;
    switch (method) {
        case "ssh_key":
            return words.methodSshKey;
        case "password":
            return words.methodPassword;
        case "token":
            return words.methodToken;
    }
}

/** A fresh form for a new secret of one type. */
export function happyAgentClusterSecretDraftCreate(
    type: HappyAgentClusterSecretType,
    owner: HappyAgentClusterSecretOwner,
): HappyAgentClusterSecretCreateDraft {
    const common = {
        owner,
        lifetime: "never" as const,
        name: "",
        description: "",
        nextId: 2,
    };
    switch (type) {
        case "endpoint":
            return {
                ...common,
                shape: { type, targets: [{ id: 1, host: "", path: "" }], mcp: false },
                value: {
                    kind: "headers",
                    headers: [{ id: 1, name: "Authorization", prefix: "Bearer ", value: "" }],
                },
            };
        case "ssh_key":
            return {
                ...common,
                shape: { type, hosts: "", knownHosts: "" },
                value: { kind: "key", privateKey: "", passphrase: "" },
            };
        case "git_credential":
            return {
                ...common,
                shape: {
                    type,
                    server: "",
                    method: "token",
                    username: "",
                    repos: "",
                    operations: ["read"],
                    knownHosts: "",
                },
                value: { kind: "token", token: "" },
            };
        case "environment":
            return {
                ...common,
                shape: { type, mcp: false },
                value: { kind: "variables", variables: [{ id: 1, name: "", value: "" }] },
            };
        case "totp":
            return {
                ...common,
                shape: { type, ...TOTP_DEFAULTS, period: String(TOTP_DEFAULTS.period) },
                value: { kind: "otp", key: "" },
            };
        case "oidc":
            return {
                ...common,
                shape: { type, limited: false, audiences: "" },
                value: { kind: "none" },
            };
    }
}

/** The audiences clouds fix for everyone; the others' name the account they belong to. */
export const HAPPY_AGENT_CLUSTER_OIDC_AUDIENCES: readonly {
    readonly name: string;
    readonly audience: string;
}[] = [
    { name: "AWS", audience: "sts.amazonaws.com" },
    { name: "Azure", audience: "api://AzureADTokenExchange" },
];

/** The audiences typed, one per line; no audience holds a space, so any space parts them too. */
export function happyAgentClusterOidcAudiencesFrom(typed: string): string[] {
    return [...new Set(typed.split(/\s+/u).filter((audience) => audience !== ""))];
}

/** An identity's settings as its form has them. */
export function happyAgentClusterOidcPublicFrom(
    shape: Extract<HappyAgentClusterSecretShapeDraft, { type: "oidc" }>,
): HappyAgentClusterOidcPublic {
    return {
        audiences: shape.limited ? happyAgentClusterOidcAudiencesFrom(shape.audiences) : [],
    };
}

/** The audiences an identity allows, in words. */
export function happyAgentClusterOidcAudiencesText(audiences: readonly string[]): string {
    return audiences.length === 0
        ? t().settingsAccess.secretOidc.anyAudience
        : audiences.join(t().settingsAccess.list.separator);
}

/** The code settings nearly every site uses, and the cluster's defaults. */
export const TOTP_DEFAULTS = { algorithm: "SHA1", digits: 6, period: 30 } as const;

const OTPAUTH = /^otpauth:\/\//iu;

/** Whether a typed 2FA key is an `otpauth://` link rather than a setup key. */
export function happyAgentClusterTotpIsLink(key: string): boolean {
    return OTPAUTH.test(key.trim());
}

/** A typed 2FA key as the cluster takes it: a link as `uri`, a setup key as `seed`. */
export function happyAgentClusterTotpSeed(key: string): HappyAgentClusterTotpSeed {
    const trimmed = key.trim();
    return happyAgentClusterTotpIsLink(trimmed) ? { uri: trimmed } : { seed: trimmed };
}

/**
 * The site and account an `otpauth://` link names, from its `issuer`
 * parameter and its `Issuer:account` label, to suggest a name and
 * description. The link is the site's, so this reads it as best it can.
 */
export function happyAgentClusterTotpLinkLabel(key: string): {
    readonly issuer?: string;
    readonly account?: string;
} {
    if (!happyAgentClusterTotpIsLink(key)) return {};
    let url: URL;
    try {
        url = new URL(key.trim());
    } catch {
        return {};
    }
    let label: string;
    try {
        label = decodeURIComponent(url.pathname.replace(/^\/+/u, ""));
    } catch {
        label = "";
    }
    const colon = label.indexOf(":");
    const issuer =
        url.searchParams.get("issuer")?.trim() || label.slice(0, Math.max(colon, 0)).trim();
    const account = (colon >= 0 ? label.slice(colon + 1) : label).trim();
    return { ...(issuer ? { issuer } : {}), ...(account ? { account } : {}) };
}

/** Why a typed 2FA key can't be sent; `undefined` when it can. */
function totpKeyError(key: string): string | undefined {
    const words = t().settingsAccess.secretErrors;
    const trimmed = key.trim();
    if (trimmed === "") return words.totpKeyEmpty;
    if (happyAgentClusterTotpIsLink(trimmed)) {
        if (!/^otpauth:\/\/totp\//iu.test(trimmed)) return words.totpLinkKind;
        let secret: string | null = null;
        try {
            secret = new URL(trimmed).searchParams.get("secret");
        } catch {
            return words.totpLinkUnreadable;
        }
        return secret ? undefined : words.totpLinkNoKey;
    }
    const base32 = trimmed
        .replace(/[\s-]+/gu, "")
        .replace(/=+$/u, "")
        .toUpperCase();
    if (!/^[A-Z2-7]+$/u.test(base32)) return words.totpKeyAlphabet;
    if (base32.length < 16) return words.totpKeyShort;
    return undefined;
}

/** Why a typed code lifetime can't be sent; `undefined` when it can. */
function totpPeriodError(period: string): string | undefined {
    const seconds = Number(period.trim());
    return Number.isInteger(seconds) && seconds >= 10 && seconds <= 300
        ? undefined
        : t().settingsAccess.secretErrors.totpPeriod({ min: 10, max: 300 });
}

/** An empty value of the shape an existing secret takes, for replacing it. */
export function happyAgentClusterSecretValueDraftOf(
    secret: HappyAgentClusterSecretDetails,
): HappyAgentClusterSecretValueDraft {
    switch (secret.type) {
        case "endpoint":
            return {
                kind: "headers",
                headers: endpointHeaders(secret.public.algorithm).map((header, index) => ({
                    id: index + 1,
                    name: header.name,
                    prefix: header.prefix ?? "",
                    value: "",
                })),
            };
        case "ssh_key":
            return { kind: "key", privateKey: "", passphrase: "" };
        case "git_credential":
            return gitValueDraft(secret.public.method.kind);
        case "environment":
            return {
                kind: "variables",
                variables: secret.public.variables.map((name, index) => ({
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

export function gitValueDraft(
    method: HappyAgentClusterGitMethod,
): HappyAgentClusterSecretValueDraft {
    if (method === "ssh_key") return { kind: "key", privateKey: "", passphrase: "" };
    if (method === "password") return { kind: "password", password: "" };
    return { kind: "token", token: "" };
}

/** Field problems by field key, such as `name` or `header.2.value`. */
export type HappyAgentClusterSecretErrors = ReadonlyMap<string, string>;

const NAME_MAX = 100;
const DESCRIPTION_MAX = 2_000;
const ENVIRONMENT_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/u;
/** What the cluster takes as an audience: printable ASCII without spaces. */
const AUDIENCES_MAX = 32;
const AUDIENCE = /^[\x21-\x7e]{1,256}$/u;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u;
/** Endpoint headers and git passwords and tokens: printable ASCII without brackets. */
const INJECTABLE = /^[\x20-\x5a\x5c\x5e-\x7e]+$/u;

export function happyAgentClusterSecretNameError(name: string): string | undefined {
    const trimmed = name.trim();
    const words = t().settingsAccess.secretErrors;
    if (trimmed.length === 0) return words.nameEmpty;
    if (trimmed.length > NAME_MAX) return words.charactersMax({ max: NAME_MAX });
    return undefined;
}

export function happyAgentClusterSecretDescriptionError(description: string): string | undefined {
    if (description.trim().length > DESCRIPTION_MAX)
        return t().settingsAccess.secretErrors.charactersMax({ max: String(DESCRIPTION_MAX) });
    return undefined;
}

function injectableError(value: string): string | undefined {
    const words = t().settingsAccess.secretErrors;
    if (value.length === 0) return words.valueEmpty;
    if (value.length < 16 || value.length > 4_096)
        return words.charactersRange({ min: 16, max: 4_096 });
    if (!INJECTABLE.test(value)) return words.valuePrintable;
    return undefined;
}

/** Problems with a value being typed, under its own field keys. */
export function happyAgentClusterSecretValueErrors(
    value: HappyAgentClusterSecretValueDraft,
): Map<string, string> {
    const words = t().settingsAccess.secretErrors;
    const errors = new Map<string, string>();
    const add = (key: string, error: string | undefined) => {
        if (error !== undefined) errors.set(key, error);
    };
    switch (value.kind) {
        case "headers":
            for (const header of value.headers) {
                add(
                    `header.${String(header.id)}.name`,
                    header.name.length === 0
                        ? words.headerNameEmpty
                        : !HEADER_NAME.test(header.name)
                          ? words.headerNameInvalid
                          : value.headers.filter(
                                  (other) => other.name.toLowerCase() === header.name.toLowerCase(),
                              ).length > 1
                            ? words.headerNameDuplicate
                            : undefined,
                );
                add(
                    `header.${String(header.id)}.prefix`,
                    header.prefix.length > 32 ? words.charactersMax({ max: 32 }) : undefined,
                );
                add(`header.${String(header.id)}.value`, injectableError(header.value));
            }
            break;
        case "key":
            add(
                "privateKey",
                value.privateKey.trim().length === 0 ? words.privateKeyEmpty : undefined,
            );
            break;
        case "password":
            add("password", injectableError(value.password));
            break;
        case "token":
            add("token", injectableError(value.token));
            break;
        case "variables":
            if (value.variables.length === 0) errors.set("variables", words.variablesEmpty);
            for (const variable of value.variables) {
                add(
                    `variable.${String(variable.id)}.name`,
                    variable.name.length === 0
                        ? words.variableNameEmpty
                        : !ENVIRONMENT_NAME.test(variable.name)
                          ? words.variableNameInvalid
                          : value.variables.filter(
                                  (other) =>
                                      other.name.toLowerCase() === variable.name.toLowerCase(),
                              ).length > 1
                            ? words.variableNameDuplicate
                            : undefined,
                );
                add(
                    `variable.${String(variable.id)}.value`,
                    variable.value.includes("\0")
                        ? words.variableValueNull
                        : variable.value.length > 65_536
                          ? words.charactersMax({ max: 65_536 })
                          : undefined,
                );
            }
            break;
        case "otp":
            add("key", totpKeyError(value.key));
            break;
        case "none":
            break;
    }
    return errors;
}

/** Every problem with a new secret's form; empty when it can be sent. */
export function happyAgentClusterSecretCreateErrors(
    draft: HappyAgentClusterSecretCreateDraft,
): HappyAgentClusterSecretErrors {
    const words = t().settingsAccess.secretErrors;
    const errors = happyAgentClusterSecretValueErrors(draft.value);
    const add = (key: string, error: string | undefined) => {
        if (error !== undefined) errors.set(key, error);
    };
    add("name", happyAgentClusterSecretNameError(draft.name));
    add("description", happyAgentClusterSecretDescriptionError(draft.description));
    const shape = draft.shape;
    switch (shape.type) {
        case "endpoint":
            for (const target of shape.targets) {
                add(
                    `target.${String(target.id)}.host`,
                    target.host.trim().length === 0 ? words.hostEmpty : undefined,
                );
                add(
                    `target.${String(target.id)}.path`,
                    target.path.trim().length > 0 && !target.path.trim().startsWith("/")
                        ? words.pathSlash
                        : undefined,
                );
            }
            break;
        case "ssh_key":
            add("hosts", listOf(shape.hosts).length === 0 ? words.hostsEmpty : undefined);
            break;
        case "git_credential":
            add("server", shape.server.trim().length === 0 ? words.serverEmpty : undefined);
            add(
                "username",
                shape.method === "password" && shape.username.trim().length === 0
                    ? words.usernameEmpty
                    : undefined,
            );
            add("operations", shape.operations.length === 0 ? words.operationsEmpty : undefined);
            break;
        case "environment":
            break;
        case "totp":
            add("period", totpPeriodError(shape.period));
            break;
        case "oidc": {
            if (!shape.limited) break;
            /* A limit with nothing in it would allow any audience, not none. */
            const audiences = happyAgentClusterOidcAudiencesFrom(shape.audiences);
            add(
                "audiences",
                audiences.length === 0
                    ? words.audienceEmpty
                    : audiences.length > AUDIENCES_MAX
                      ? words.audiencesMax({ max: AUDIENCES_MAX })
                      : audiences.every((audience) => AUDIENCE.test(audience))
                        ? undefined
                        : words.audienceInvalid({ max: 256 }),
            );
            break;
        }
    }
    return errors;
}

/** The value as the cluster takes it. Call only for a value without errors. */
export function happyAgentClusterSecretMaterial(
    value: Exclude<HappyAgentClusterSecretValueDraft, { kind: "none" }>,
): HappyAgentClusterSecretMaterial {
    switch (value.kind) {
        case "headers":
            return Object.fromEntries(value.headers.map((header) => [header.name, header.value]));
        case "key":
            return {
                privateKey: value.privateKey,
                ...(value.passphrase === "" ? {} : { passphrase: value.passphrase }),
            };
        case "password":
            return { password: value.password };
        case "token":
            return { token: value.token };
        case "variables":
            return Object.fromEntries(
                value.variables.map((variable) => [variable.name, variable.value]),
            );
        case "otp":
            return happyAgentClusterTotpSeed(value.key);
    }
}

/** The create request a valid form sends. */
export function happyAgentClusterSecretCreateInput(
    draft: HappyAgentClusterSecretCreateDraft,
): HappyAgentClusterSecretCreateInput {
    const lifetime = HAPPY_AGENT_CLUSTER_SECRET_LIFETIMES.find(
        (candidate) => candidate.value === draft.lifetime,
    )?.milliseconds;
    const common = {
        name: draft.name.trim(),
        description: draft.description.trim(),
        owner: draft.owner,
        ...(lifetime === undefined ? {} : { expiresIn: lifetime / 1_000 }),
    };
    const shape = draft.shape;
    const value = draft.value;
    switch (shape.type) {
        case "endpoint": {
            const headers = value.kind === "headers" ? value.headers : [];
            return {
                ...common,
                type: "endpoint",
                public: {
                    targets: shape.targets.map((target) => ({
                        host: target.host.trim(),
                        ...(target.path.trim() === ""
                            ? {}
                            : { pathPrefixes: [target.path.trim()] }),
                    })),
                    algorithm: {
                        kind: "headers",
                        headers: headers.map((header) => ({
                            name: header.name,
                            ...(header.prefix === "" ? {} : { prefix: header.prefix }),
                        })),
                    },
                },
                uses: shape.mcp ? ["egress", "mcp"] : ["egress"],
                material: Object.fromEntries(headers.map((header) => [header.name, header.value])),
            };
        }
        case "ssh_key":
            return {
                ...common,
                type: "ssh_key",
                public: {
                    hosts: listOf(shape.hosts),
                    ...(linesOf(shape.knownHosts).length === 0
                        ? {}
                        : { knownHosts: linesOf(shape.knownHosts) }),
                },
                uses: ["ssh"],
                material: keyMaterial(value),
            };
        case "git_credential": {
            const repos = listOf(shape.repos);
            const git = {
                server: shape.server.trim(),
                ...(repos.length === 0 ? {} : { repos }),
                operations: [...shape.operations],
            };
            const username = shape.username.trim();
            const knownHosts = linesOf(shape.knownHosts);
            if (shape.method === "ssh_key")
                return {
                    ...common,
                    type: "git_credential",
                    public: {
                        ...git,
                        method:
                            knownHosts.length === 0
                                ? { kind: "ssh_key" }
                                : { kind: "ssh_key", knownHosts },
                    },
                    uses: ["git"],
                    material: keyMaterial(value),
                };
            if (shape.method === "password")
                return {
                    ...common,
                    type: "git_credential",
                    public: { ...git, method: { kind: "password", username } },
                    uses: ["git"],
                    material: { password: value.kind === "password" ? value.password : "" },
                };
            return {
                ...common,
                type: "git_credential",
                public: {
                    ...git,
                    method: username === "" ? { kind: "token" } : { kind: "token", username },
                },
                uses: ["git"],
                material: { token: value.kind === "token" ? value.token : "" },
            };
        }
        case "environment":
            return {
                ...common,
                type: "environment",
                uses: shape.mcp ? ["environment", "mcp"] : ["environment"],
                material:
                    value.kind === "variables"
                        ? Object.fromEntries(
                              value.variables.map((variable) => [variable.name, variable.value]),
                          )
                        : {},
            };
        case "totp": {
            const key = value.kind === "otp" ? value.key : "";
            /* A link carries its own settings; the form's would override them. */
            return {
                ...common,
                type: "totp",
                public: happyAgentClusterTotpIsLink(key)
                    ? {}
                    : {
                          algorithm: shape.algorithm,
                          digits: shape.digits,
                          period: Number(shape.period.trim()),
                      },
                uses: ["otp"],
                material: happyAgentClusterTotpSeed(key),
            };
        }
        case "oidc":
            return {
                ...common,
                type: "oidc",
                public: happyAgentClusterOidcPublicFrom(shape),
                uses: ["oidc"],
            };
    }
}

function keyMaterial(value: HappyAgentClusterSecretValueDraft): {
    privateKey: string;
    passphrase?: string;
} {
    if (value.kind !== "key") return { privateKey: "" };
    return {
        privateKey: value.privateKey,
        ...(value.passphrase === "" ? {} : { passphrase: value.passphrase }),
    };
}

/** One item per non-empty line, as `known_hosts` lines are typed. */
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

/** The headers an endpoint adds; none for one that sends requests as they are. */
export function endpointHeaders(
    algorithm: Extract<HappyAgentClusterSecretDetails, { type: "endpoint" }>["public"]["algorithm"],
): readonly { readonly name: string; readonly prefix?: string }[] {
    return algorithm.kind === "headers" ? algorithm.headers : [];
}

/** One line saying where and how a secret applies, for the list. */
export function happyAgentClusterSecretSummary(secret: HappyAgentClusterSecretDetails): string {
    const words = t().settingsAccess.secretSummary;
    switch (secret.type) {
        case "endpoint": {
            const [first, ...rest] = secret.public.targets;
            const where = first
                ? `${first.host}${first.pathPrefixes?.[0] ?? ""}${rest.length > 0 ? ` +${String(rest.length)}` : ""}`
                : "";
            const headers = endpointHeaders(secret.public.algorithm).map((header) => header.name);
            const upstream = secret.public.via?.tunnel.upstream;
            return [
                where,
                upstream
                    ? words.throughTunnel({
                          url: `${upstream.scheme}://${upstream.host}:${String(upstream.port)}`,
                      })
                    : "",
                headers.length === 0
                    ? words.noCredential
                    : words.headers({ count: headers.length, names: headers.join(", ") }),
            ]
                .filter(Boolean)
                .join(" · ");
        }
        case "ssh_key":
            return secret.public.hosts.join(", ");
        case "git_credential": {
            const server =
                secret.public.port === undefined
                    ? secret.public.server
                    : `${secret.public.server}:${String(secret.public.port)}`;
            const repos = secret.public.repos?.length
                ? secret.public.repos.join(", ")
                : words.everyRepository;
            return [
                server,
                gitMethodText(secret.public.method.kind),
                repos,
                secret.public.operations.join(", "),
            ].join(" · ");
        }
        case "environment":
            return secret.public.variables.join(", ");
        case "totp":
            return [secret.public.issuer, secret.public.account].filter(Boolean).join(" · ");
        case "oidc":
            return happyAgentClusterOidcAudiencesText(secret.public.audiences);
    }
}

/** How a 2FA secret's codes are made, in words, such as "6 digits, every 30 seconds". */
export function happyAgentClusterTotpSettingsText(totp: HappyAgentClusterTotpPublic): string {
    return [
        t().settingsAccess.secretSummary.totpSettings({
            digits: String(totp.digits),
            period: String(totp.period),
        }),
        totp.algorithm === TOTP_DEFAULTS.algorithm ? "" : totp.algorithm,
    ]
        .filter(Boolean)
        .join(", ");
}

/**
 * The form a Gen UI `cluster_secret` action opens on: everything the agent
 * suggested, every field editable, and every value empty for the person to
 * type. A suggestion this form has no field for, such as an endpoint's ports,
 * is left to the server's defaults.
 */
export function happyAgentClusterSecretDraftFromPrefill(
    prefill: GenUiClusterSecretPrefill,
): HappyAgentClusterSecretCreateDraft {
    const base = happyAgentClusterSecretDraftCreate(prefill.type, prefill.owner ?? "me");
    const common = {
        ...base,
        name: prefill.name,
        description: prefill.description ?? "",
    };
    switch (prefill.type) {
        case "endpoint": {
            const targets = prefill.public?.targets ?? [];
            const headers = prefill.public?.headers ?? [];
            return {
                ...common,
                shape: {
                    type: "endpoint",
                    targets:
                        targets.length === 0
                            ? [{ id: 1, host: "", path: "" }]
                            : targets.map((target, index) => ({
                                  id: index + 1,
                                  host: target.host,
                                  path: target.pathPrefixes?.[0] ?? "",
                              })),
                    mcp: prefill.uses?.includes("mcp") ?? false,
                },
                value:
                    headers.length === 0
                        ? base.value
                        : {
                              kind: "headers",
                              headers: headers.map((header, index) => ({
                                  id: index + 1,
                                  name: header.name,
                                  prefix: header.prefix ?? "",
                                  value: "",
                              })),
                          },
                nextId: Math.max(targets.length, headers.length, 1) + 1,
            };
        }
        case "ssh_key":
            return {
                ...common,
                shape: {
                    type: "ssh_key",
                    hosts: (prefill.public?.hosts ?? []).join(", "),
                    knownHosts: (prefill.public?.knownHosts ?? []).join("\n"),
                },
            };
        case "git_credential": {
            const method = prefill.public?.method;
            const kind = method?.kind ?? "token";
            return {
                ...common,
                shape: {
                    type: "git_credential",
                    server: prefill.public?.server ?? "",
                    method: kind,
                    username: method && method.kind !== "ssh_key" ? (method.username ?? "") : "",
                    repos: (prefill.public?.repos ?? []).join(", "),
                    operations: prefill.public?.operations ?? ["read"],
                    knownHosts:
                        method?.kind === "ssh_key" ? (method.knownHosts ?? []).join("\n") : "",
                },
                value: gitValueDraft(kind),
            };
        }
        case "environment": {
            const names = prefill.public?.variables ?? [];
            return {
                ...common,
                shape: { type: "environment", mcp: prefill.uses?.includes("mcp") ?? false },
                value:
                    names.length === 0
                        ? base.value
                        : {
                              kind: "variables",
                              variables: names.map((name, index) => ({
                                  id: index + 1,
                                  name,
                                  value: "",
                                  ...(prefill.files?.includes(name) ? { file: true } : {}),
                              })),
                          },
                nextId: names.length + 1,
            };
        }
        case "totp":
            return {
                ...common,
                // A 2FA secret is usually for one person's own account.
                owner: prefill.owner ?? "me",
                shape: {
                    type: "totp",
                    algorithm: prefill.public?.algorithm ?? TOTP_DEFAULTS.algorithm,
                    digits: prefill.public?.digits ?? TOTP_DEFAULTS.digits,
                    period: String(prefill.public?.period ?? TOTP_DEFAULTS.period),
                },
            };
    }
}
