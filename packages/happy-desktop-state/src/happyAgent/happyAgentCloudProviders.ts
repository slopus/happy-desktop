import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { UserError } from "../types.js";
import { happyAgentServiceTierChoices } from "./happyAgentProject.js";
import type {
    HappyAgentModel,
    HappyAgentModelCatalog,
    HappyAgentModelProvider,
    HappyAgentServiceTier,
} from "./happyAgentTypes.js";
import type { HappyAgentPluginImage } from "./happyAgentPluginsStore.js";
import {
    happyAgentPluginImageRead,
    happyAgentProviderGroupRead,
    type HappyAgentProviderGroup,
} from "./happyAgentProviderGroup.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { t } from "happy-desktop-i18n";

/** Whose a Happy Cloud connection is: the whole team's, or the reader's own. */
export type HappyAgentCloudScope = "team" | "private";

/** Where one credential stands, as Happy Cloud reports it. */
export type HappyAgentCloudCredentialState = "ready" | "cooling" | "invalid" | "disabled";

/** What a credential is: a key, AWS keys, a refreshable sign-in, or a Claude setup token. */
export type HappyAgentCloudCredentialKind = "api_key" | "aws_keys" | "oauth" | "oauth_token";

/** One credential behind a connection. Never the secret itself. */
export interface HappyAgentCloudCredential {
    readonly id: string;
    /** The credential vendor, such as `openai`, `anthropic`, `codex` or `claude-code`. */
    readonly vendor: string;
    readonly kind: HappyAgentCloudCredentialKind;
    readonly label: string;
    readonly enabled: boolean;
    readonly state: HappyAgentCloudCredentialState;
    /** Why it is cooling or invalid: `signin_missing`, `usage_limit` or `rate_limited`. */
    readonly reason: string | null;
    /** Epoch milliseconds until which a cooling credential is set aside. */
    readonly coolingUntil: number | null;
    /** The server reports a recent error only by time and a safe category. */
    readonly lastErrorAt?: number | null;
    readonly lastErrorKind?: "network" | "transient" | "invalid_response" | null;
    /** When the server may use it, as the server stores it; carried over unread when it is rekeyed. */
    readonly usage?: unknown;
    /** The endpoint it sends requests to, such as a proxy; the vendor's own API when absent. */
    readonly baseUrl?: string;
    /** How it signs its requests to `baseUrl`; the vendor's own way when absent. */
    readonly auth?: HappyAgentCloudCredentialAuth;
    /** The headers it adds to every request to `baseUrl`, by name only: their values never come back. */
    readonly headerNames?: readonly string[];
    /** Whether GPT image requests may go to `baseUrl`; an OpenAI key's alone. */
    readonly supportsImages?: boolean;
    /**
     * A subscription's sign-in copied from one of the reader's computers
     * (`type: imported_oauth`) rather than signed in here: it may stop
     * working, and signing in directly is better.
     */
    readonly imported?: HappyAgentCloudImported;
    /**
     * Where the server says this credential was imported from, whatever its
     * kind: the computer, what kept it there (`codex`, `shell_env`, …) and the
     * place. Absent for one added by hand or signed in here.
     */
    readonly importedFrom?: HappyAgentCloudImportedFrom;
}

/** The computer and place a credential was imported from, as the server recorded it. */
export interface HappyAgentCloudImportedFrom {
    readonly computerId: string;
    readonly sourceKind: string;
    readonly sourceDetail: string;
}

/** Where an imported sign-in came from, and what the server says about it. */
export interface HappyAgentCloudImported {
    /** The computer it was copied from, by name. */
    readonly computerName: string | null;
    /** The raw place it was copied from, for a tooltip only; null for one an app imported. */
    readonly sourceDetail: string | null;
    /** The server's warning, such as that it may stop working. */
    readonly warning: string | null;
}

/**
 * How an API key signs requests to an endpoint of its own: as its vendor
 * does (`default`), as `Authorization: Bearer`, as `x-api-key`, or not at
 * all, for a proxy that takes no key.
 */
export type HappyAgentCloudCredentialAuth = "default" | "bearer" | "x-api-key" | "none";

/** One header an API key adds to every request to its endpoint. The value is a secret. */
export interface HappyAgentCloudHeader {
    readonly name: string;
    readonly value: string;
}

/** A header while it is typed; `id` keeps its row in place as rows come and go. */
export interface HappyAgentCloudHeaderRow extends HappyAgentCloudHeader {
    readonly id: number;
}

/**
 * A change to where and how an API key connects. `baseUrl: null` sends it
 * to the vendor's own API again; `headers` replaces the whole set, and the
 * stored ones are kept when it is absent; `secret` replaces the key in place.
 * `supportsImages` alone is stored without checking the key again.
 */
export interface HappyAgentCloudConnectionChange {
    readonly baseUrl?: string | null;
    readonly auth?: HappyAgentCloudCredentialAuth;
    readonly headers?: readonly HappyAgentCloudHeader[];
    readonly secret?: string;
    readonly supportsImages?: boolean;
}

/**
 * A team or personal connection a Happy Cloud conversation can run on.
 * Its `id` is sent as the conversation's provider exactly as listed.
 */
export interface HappyAgentCloudConnection {
    /** A team vendor ID, `private`, or a named `p…` container. */
    readonly id: string;
    /** The server's name for it; see `happyAgentCloudConnectionName` for what to show. */
    readonly name: string;
    /** The picker section the server puts it in; absent from a server that does not say. */
    readonly group?: HappyAgentProviderGroup;
    readonly scope: HappyAgentCloudScope;
    /** The credential vendors that can serve right now. */
    readonly vendors: readonly string[];
    /** The model IDs to offer with it. */
    readonly models: readonly string[];
    /**
     * The speeds beyond the default its credentials serve each model at now,
     * by model ID; a model missing here runs at the default only. Absent from
     * a server before the field, where the model's own menu stands.
     */
    readonly serviceTiers?: Readonly<Record<string, readonly HappyAgentServiceTier[]>>;
    /** Whether it can serve at least one model for the reader now. */
    readonly enabled: boolean;
    /** How many credentials it holds, including where the reader may not see them. */
    readonly credentialCount: number;
    /** Present for the reader's own, and for the team's when the reader manages them. */
    readonly credentials?: readonly HappyAgentCloudCredential[];
}

/** The vendors a person adds an API key for by hand; Bedrock also takes AWS access keys. */
/** What the server can add, from `GET /v0/cloud/providers`, on servers that say. */
export interface HappyAgentCloudCapabilities {
    /** Whether a Claude setup token (`oauth_token`) is accepted. */
    readonly claudeSetupToken: boolean;
    readonly claudeSignIn: boolean;
    /** Whether an API key may name its own endpoint, and may then have no key at all. */
    readonly credentialEndpoints: boolean;
    /** Whether an endpoint of the team's own may be said to make images (`supportsImages`). */
    readonly endpointImages: boolean;
    /**
     * Whether each connection keeps its credentials in an order people set,
     * listing them in it. The order is the list's alone: routing ignores it.
     */
    readonly credentialOrder: boolean;
    /**
     * Whether a credential may be moved between the team's and the reader's
     * own, and a manager may read members' own connections.
     */
    readonly credentialMove: boolean;
    /**
     * Whether Google Gemini API keys are taken and used now. The operator
     * turns it on and off while the server runs; servers that don't say, don't.
     */
    readonly geminiApiKey: boolean;
    /**
     * Whether members sign in with their own Grok subscription now. The
     * operator turns it on and off while the server runs; servers that don't
     * say, don't.
     */
    readonly grokSignIn: boolean;
}

/** One member's own connections, as a manager reads them: their default set and named groups. */
export interface HappyAgentCloudMember {
    readonly userId: string;
    /** `private:<userId>` for their default set, then their named `p…` groups. */
    readonly connections: readonly HappyAgentCloudConnection[];
}

export type HappyAgentCloudKeyVendor = "openai" | "anthropic" | "grok" | "gemini" | "bedrock";

/** Where a credential added by hand or a sign-in is kept. */
export type HappyAgentCloudTarget = { readonly scope: "private" } | { readonly providerId: string };

/** A credential added by hand. The secret goes to the server and nowhere else. */
export interface HappyAgentCloudCredentialInput {
    readonly vendor: string;
    readonly kind: "api_key" | "aws_keys" | "oauth_token";
    /**
     * AWS keys travel as the JSON text of `{ accessKeyId, secretAccessKey, region? }`.
     * Empty only for an API key whose `auth` is `none`.
     */
    readonly secret: string;
    /** An API key's own endpoint; the vendor's own API when absent. */
    readonly baseUrl?: string;
    /** How it signs requests to `baseUrl`; only with one. `none` sends an empty `secret`. */
    readonly auth?: HappyAgentCloudCredentialAuth;
    /** Headers added to every request to `baseUrl`; only with one. */
    readonly headers?: readonly HappyAgentCloudHeader[];
    /** Whether GPT image requests may go to `baseUrl`; only for an OpenAI key with one. */
    readonly supportsImages?: boolean;
    readonly label: string;
    /** Settings to start with, as when a key is replaced; the server's defaults when absent. */
    readonly enabled?: boolean;
    readonly usage?: unknown;
}

/** The subscriptions Happy Cloud signs in to itself. */
export type HappyAgentCloudSignInCli = "codex" | "claude" | "grok";

/**
 * Where a sign-in's vendor redirects the browser back to on this computer,
 * as the server says: an app that can listen there signs in through the
 * browser instead of a device code.
 */
export interface HappyAgentCloudSignInLoopback {
    readonly host: string;
    /** Tried in this order; the first free one is the one signed in with. */
    readonly ports: readonly number[];
    readonly path: string;
}

/**
 * This computer's end of a browser sign-in whose vendor redirects back to
 * it: a loopback listener the app opens before the sign-in starts. Absent
 * where the app cannot listen, which then signs in by device code.
 */
export interface HappyAgentCloudSignInListener {
    /** Listens on the first free one of `ports`, serving only `path`; `null` when none is free. */
    open(
        ports: readonly number[],
        path: string,
    ): Promise<{ readonly id: string; readonly port: number } | null>;
    /**
     * Waits for the vendor's redirect carrying `state`, which the listener
     * answers and then closes: the whole address it reached, once, or `null`
     * once it closed without one. The address is a secret, only forwarded.
     */
    callback(id: string, state: string): Promise<string | null>;
    close(id: string): void;
}

/**
 * The subscriptions the server can sign in to now, and for each one whose
 * vendor redirects back to this computer, where.
 */
export interface HappyAgentCloudSignIns {
    readonly clis: ReadonlySet<HappyAgentCloudSignInCli>;
    readonly loopbacks: ReadonlyMap<HappyAgentCloudSignInCli, HappyAgentCloudSignInLoopback>;
}

/** A sign-in's current or most recent attempt, as the server reports it. */
export interface HappyAgentCloudSignIn {
    readonly id: string;
    readonly status: "running" | "waiting" | "succeeded" | "failed" | "cancelled";
    readonly authorization: {
        /**
         * `browser` when the vendor's page signs in in the browser, `device`
         * when it takes the code `userCode`.
         */
        readonly method: "browser" | "device";
        readonly url: string;
        /**
         * Where the vendor redirects to on this computer, as
         * `http://127.0.0.1:<port>/auth/callback`; null unless the sign-in
         * started with a loopback port.
         */
        readonly callbackUrl: string | null;
        /** The code to enter on the vendor's device page. */
        readonly userCode: string | null;
        /** Whether the vendor's page shows a code to paste back. */
        readonly acceptsCode: boolean;
        readonly expiresAt: number;
    } | null;
    /**
     * The server shows its code only to the session that began it, and this
     * read was not that session's: `authorization` is null although it waits.
     */
    readonly codeHidden?: true;
    readonly error: { readonly code: string; readonly message: string } | null;
    /** The credential a succeeded sign-in stored. */
    readonly credentialId: string | null;
}

/** A team provider whose plugin handles access. Only its model selection is editable. */
const pluginProviderSchema = Type.Object({
    id: Type.String(),
    name: Type.String(),
    pluginId: Type.String(),
    pluginName: Type.String(),
    models: Type.Array(
        Type.Object({
            id: Type.String(),
            name: Type.String(),
            contextWindow: Type.Integer({ minimum: 1 }),
            /** On trial: only the server's first payment makes it available. */
            locked: Type.Optional(Type.Boolean()),
        }),
    ),
    modelIds: Type.Array(Type.String()),
    canManage: Type.Boolean(),
});
export type HappyAgentCloudPluginProvider = Readonly<Static<typeof pluginProviderSchema>> & {
    /** The plugin's picture; null where the server sends none. */
    readonly image: HappyAgentPluginImage | null;
    /** The picker section the server puts it in; absent from a server that does not say. */
    readonly group?: HappyAgentProviderGroup;
};

function pluginProviderRead(
    value: unknown,
    endpoint: string | undefined,
): HappyAgentCloudPluginProvider | undefined {
    if (!Value.Check(pluginProviderSchema, value)) return undefined;
    const raw = value as typeof value & { readonly image?: unknown; readonly group?: unknown };
    const group = happyAgentProviderGroupRead(raw.group);
    return {
        id: value.id,
        name: value.name,
        pluginId: value.pluginId,
        pluginName: value.pluginName,
        models: value.models,
        modelIds: value.modelIds,
        canManage: value.canManage,
        image: endpoint === undefined ? null : happyAgentPluginImageRead(endpoint, raw.image),
        ...(group ? { group } : {}),
    };
}

/** Happy Cloud's provider routes, over the connection's own transport. */
export interface HappyAgentCloudProvidersApi {
    pluginProviderSave(
        id: string,
        modelIds: readonly string[],
    ): Promise<HappyAgentCloudPluginProvider>;
    /**
     * The connections, and what the server can add to them where it says;
     * with `members`, a manager also reads every other member's own.
     */
    providersRead(options?: { readonly members?: boolean }): Promise<{
        readonly connections: readonly HappyAgentCloudConnection[];
        readonly pluginProviders?: readonly HappyAgentCloudPluginProvider[];
        readonly capabilities?: HappyAgentCloudCapabilities;
        /** Present only where `members` was asked for and the server answered it. */
        readonly members?: readonly HappyAgentCloudMember[];
    }>;
    /**
     * Checks and stores a credential; `duplicate` when it was already there,
     * and `credentialId` names the one stored, where the server says.
     */
    credentialAdd(
        connectionId: string,
        input: HappyAgentCloudCredentialInput,
    ): Promise<{ readonly duplicate: boolean; readonly credentialId?: string }>;
    credentialEnabledUpdate(
        connectionId: string,
        credentialId: string,
        enabled: boolean,
    ): Promise<void>;
    credentialRemove(connectionId: string, credentialId: string): Promise<void>;
    /**
     * Keeps a connection's credentials in this order, where the server says
     * `credentialOrder`. Idempotent; IDs left out keep their places after these.
     */
    credentialOrderSave(connectionId: string, credentialIds: readonly string[]): Promise<void>;
    /**
     * Moves a credential to the end of another connection, where the server
     * says `credentialMove`. `toConnectionId` is a vendor's own team
     * connection or `private`.
     */
    credentialMove(
        connectionId: string,
        credentialId: string,
        toConnectionId: string,
    ): Promise<void>;
    /** Renames one of the team's connections; needs `providers.manage`. */
    connectionRename(connectionId: string, name: string): Promise<void>;
    /** Creates a named connection for the team or the reader; answers its ID. */
    connectionCreate(name: string, scope: HappyAgentCloudScope): Promise<{ readonly id: string }>;
    /** Removes a named provider; the server keeps any credential it held. */
    connectionRemove(connectionId: string): Promise<void>;
    credentialLabelUpdate(connectionId: string, credentialId: string, label: string): Promise<void>;
    /** Changes where and how an API key connects, or replaces its key in place. */
    credentialConnectionUpdate(
        connectionId: string,
        credentialId: string,
        change: HappyAgentCloudConnectionChange,
    ): Promise<void>;
    /**
     * Sets the region the team's Bedrock keys route to. It is team
     * configuration, not part of a key, and needs `providers.manage`.
     */
    bedrockRegionSave(region: string): Promise<void>;
    /** What the reader may do on this server, such as `providers.own` and `providers.manage`. */
    permissionsRead(): Promise<ReadonlySet<string>>;
    /** The subscriptions the server can sign in to now; empty where it signs in to none. */
    signInsRead(): Promise<HappyAgentCloudSignIns>;
    /** The sign-in's latest attempt, or `null` before any. */
    signInRead(cli: HappyAgentCloudSignInCli): Promise<HappyAgentCloudSignIn | null>;
    /**
     * Starts a sign-in. Grok's is by device code alone. ChatGPT's goes through the browser back to
     * `loopbackPort` on this computer, already listened on, when one is
     * given, and by device code otherwise.
     */
    signInStart(
        cli: HappyAgentCloudSignInCli,
        target: HappyAgentCloudTarget,
        mutationId: string,
        loopbackPort?: number,
    ): Promise<HappyAgentCloudSignIn | null>;
    signInCodeSubmit(
        cli: HappyAgentCloudSignInCli,
        code: string,
        mutationId: string,
    ): Promise<HappyAgentCloudSignIn | null>;
    /**
     * Hands the server the address the vendor redirected the browser to,
     * whole: caught by the loopback listener or pasted by the person. A
     * secret, sent nowhere else. Refused with `invalid_request` when it is
     * not this sign-in's, which still waits, and `conflict` when none does.
     */
    signInCallbackSubmit(
        cli: HappyAgentCloudSignInCli,
        url: string,
        mutationId: string,
    ): Promise<HappyAgentCloudSignIn | null>;
    signInCancel(cli: HappyAgentCloudSignInCli, mutationId: string): Promise<void>;
}

const STATES: ReadonlySet<string> = new Set(["ready", "cooling", "invalid", "disabled"]);
const KINDS: ReadonlySet<string> = new Set(["api_key", "aws_keys", "oauth", "oauth_token"]);
const SIGN_IN_STATUSES: ReadonlySet<string> = new Set([
    "running",
    "waiting",
    "succeeded",
    "failed",
    "cancelled",
]);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function stringsOf(value: unknown): readonly string[] {
    return Array.isArray(value)
        ? value.filter((entry): entry is string => typeof entry === "string")
        : [];
}

function importedRead(entry: Record<string, unknown>): HappyAgentCloudImported {
    const imported = recordOf(entry.imported);
    const warning = recordOf(entry.warning);
    return {
        computerName:
            typeof imported?.computerName === "string" && imported.computerName !== ""
                ? imported.computerName
                : null,
        sourceDetail: ((detail) => (typeof detail === "string" && detail !== "" ? detail : null))(
            recordOf(imported?.source)?.detail,
        ),
        warning:
            typeof warning?.message === "string" && warning.message !== "" ? warning.message : null,
    };
}

function importedFromRead(entry: Record<string, unknown>): HappyAgentCloudImportedFrom | undefined {
    const imported = recordOf(entry.imported);
    const source = recordOf(imported?.source);
    return typeof imported?.computerId === "string" &&
        typeof source?.kind === "string" &&
        typeof source.detail === "string"
        ? {
              computerId: imported.computerId,
              sourceKind: source.kind,
              sourceDetail: source.detail,
          }
        : undefined;
}

function timestamp(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(new Date(value).getTime()) ? value : null;
}

function credentialRead(value: unknown): HappyAgentCloudCredential | undefined {
    const entry = recordOf(value);
    // An imported sign-in is a sign-in, whatever older fields say.
    const kind =
        entry?.type === "imported_oauth"
            ? "oauth"
            : typeof entry?.kind === "string" && KINDS.has(entry.kind)
              ? entry.kind
              : undefined;
    if (
        !entry ||
        typeof entry.id !== "string" ||
        typeof entry.vendor !== "string" ||
        kind === undefined ||
        typeof entry.state !== "string" ||
        !STATES.has(entry.state)
    )
        return undefined;
    const errorKind = entry.lastErrorKind;
    return {
        id: entry.id,
        vendor: entry.vendor,
        kind: kind as HappyAgentCloudCredentialKind,
        label: typeof entry.label === "string" ? entry.label : entry.vendor,
        enabled: entry.enabled !== false,
        state: entry.state as HappyAgentCloudCredentialState,
        reason: typeof entry.reason === "string" ? entry.reason : null,
        coolingUntil: timestamp(entry.coolingUntil),
        lastErrorAt: timestamp(entry.lastErrorAt),
        lastErrorKind:
            errorKind === "network" || errorKind === "transient" || errorKind === "invalid_response"
                ? errorKind
                : null,
        ...(entry.usage === undefined ? {} : { usage: entry.usage }),
        ...(entry.type === "imported_oauth" ? { imported: importedRead(entry) } : {}),
        ...((from) => (from ? { importedFrom: from } : {}))(importedFromRead(entry)),
        ...(typeof entry.baseUrl === "string" && entry.baseUrl !== ""
            ? { baseUrl: entry.baseUrl }
            : {}),
        ...(typeof entry.auth === "string" && AUTHS.has(entry.auth)
            ? { auth: entry.auth as HappyAgentCloudCredentialAuth }
            : {}),
        ...(Array.isArray(entry.headerNames) && entry.headerNames.length > 0
            ? { headerNames: stringsOf(entry.headerNames) }
            : {}),
        ...(entry.supportsImages === true ? { supportsImages: true } : {}),
    };
}

const AUTHS: ReadonlySet<string> = new Set(["default", "bearer", "x-api-key", "none"]);

/** Headers as the server takes them: one value per name. */
function headersOf(headers: readonly HappyAgentCloudHeader[]): Record<string, string> {
    return Object.fromEntries(headers.map((header) => [header.name, header.value]));
}

/** The retired operator IDs are still recorded in existing conversations. */
export function happyAgentCloudOperatorProvider(providerId: string): boolean {
    return providerId.startsWith("operator:");
}

function connectionRead(value: unknown): HappyAgentCloudConnection | undefined {
    const entry = recordOf(value);
    if (
        !entry ||
        typeof entry.id !== "string" ||
        (entry.scope !== "team" && entry.scope !== "private") ||
        entry.source === "operator" ||
        happyAgentCloudOperatorProvider(entry.id)
    )
        return undefined;
    const vendors = stringsOf(entry.vendors);
    const credentials = Array.isArray(entry.credentials)
        ? entry.credentials.flatMap((credential: unknown) => {
              const read = credentialRead(credential);
              return read ? [read] : [];
          })
        : undefined;
    const group = happyAgentProviderGroupRead(entry.group);
    return {
        id: entry.id,
        name: typeof entry.name === "string" ? entry.name : entry.id,
        ...(group ? { group } : {}),
        scope: entry.scope,
        vendors,
        models: stringsOf(entry.models),
        ...((tiers) =>
            tiers === undefined
                ? {}
                : {
                      serviceTiers: Object.fromEntries(
                          Object.entries(tiers).map(([modelId, ids]) => [modelId, stringsOf(ids)]),
                      ),
                  })(recordOf(entry.serviceTiers)),
        // A server before the explicit field lists only the vendors that can serve.
        enabled: typeof entry.enabled === "boolean" ? entry.enabled : vendors.length > 0,
        credentialCount:
            typeof entry.credentialCount === "number" && Number.isFinite(entry.credentialCount)
                ? entry.credentialCount
                : (credentials?.length ?? 0),
        ...(credentials ? { credentials } : {}),
    };
}

function connectionsRead(value: unknown): readonly HappyAgentCloudConnection[] {
    return Array.isArray(value)
        ? value.flatMap((entry: unknown) => {
              const read = connectionRead(entry);
              return read ? [read] : [];
          })
        : [];
}

function signInRead(value: unknown): HappyAgentCloudSignIn | null {
    const operation = recordOf(recordOf(recordOf(value)?.providerCli)?.operation);
    if (
        !operation ||
        operation.kind !== "sign_in" ||
        typeof operation.id !== "string" ||
        typeof operation.status !== "string" ||
        !SIGN_IN_STATUSES.has(operation.status)
    )
        return null;
    const authorization = recordOf(operation.authorization);
    const error = recordOf(operation.error);
    return {
        id: operation.id,
        status: operation.status as HappyAgentCloudSignIn["status"],
        authorization:
            authorization && typeof authorization.url === "string"
                ? {
                      method:
                          authorization.method === "browser" ||
                          (authorization.method === undefined &&
                              typeof authorization.userCode !== "string")
                              ? "browser"
                              : "device",
                      url: authorization.url,
                      callbackUrl:
                          typeof recordOf(authorization.callback)?.url === "string"
                              ? (recordOf(authorization.callback)!.url as string)
                              : null,
                      userCode:
                          typeof authorization.userCode === "string"
                              ? authorization.userCode
                              : null,
                      acceptsCode: authorization.acceptsCode === true,
                      expiresAt:
                          typeof authorization.expiresAt === "number" ? authorization.expiresAt : 0,
                  }
                : null,
        ...(authorization?.codeHidden === true ? { codeHidden: true as const } : {}),
        error: error
            ? {
                  code: typeof error.code === "string" ? error.code : "sign_in_failed",
                  message: typeof error.message === "string" ? error.message : "",
              }
            : null,
        credentialId: typeof operation.credentialId === "string" ? operation.credentialId : null,
    };
}

/**
 * Where a sign-in redirects back to this computer, when the server offers
 * that way in: `browser` among its methods, and the loopback it listens on.
 */
function signInLoopbackRead(
    signIn: Record<string, unknown> | undefined,
): HappyAgentCloudSignInLoopback | undefined {
    const loopback = recordOf(signIn?.loopback);
    const ports = Array.isArray(loopback?.ports)
        ? loopback.ports.filter(
              (port: unknown): port is number =>
                  typeof port === "number" && Number.isInteger(port) && port > 0 && port < 65536,
          )
        : [];
    if (
        !stringsOf(signIn?.methods).includes("browser") ||
        typeof loopback?.host !== "string" ||
        typeof loopback.path !== "string" ||
        ports.length === 0
    )
        return undefined;
    return { host: loopback.host, ports, path: loopback.path };
}

/** Whether a refusal means the server has no such route yet: hide what needs it. */
export function happyAgentCloudRouteMissing(error: unknown): boolean {
    return (
        error instanceof UserError &&
        (error.code === "not_found" ||
            error.code === "unsupported" ||
            error.code === "machine_local")
    );
}

export function happyAgentCloudProvidersApiCreate(
    request: HappyCloudRequest,
    /** The server's address, where plugin pictures are served; without it none are shown. */
    endpoint?: string,
): HappyAgentCloudProvidersApi {
    const credentials = (connectionId: string): string =>
        `v0/cloud/providers/${encodeURIComponent(connectionId)}/credentials`;
    const cli = (id: HappyAgentCloudSignInCli): string => `v0/provider-clis/${id}`;
    return {
        pluginProviderSave: async (id, modelIds) => {
            const provider = pluginProviderRead(
                recordOf(
                    await request("PUT", `v0/cloud/providers/plugins/${encodeURIComponent(id)}`, {
                        modelIds,
                    }),
                )?.provider,
                endpoint,
            );
            if (provider?.id !== id)
                throw new UserError(t().desktop.cloudProviders.modelsUnconfirmed);
            return provider;
        },
        providersRead: async (options) => {
            const answer = recordOf(
                await request(
                    "GET",
                    options?.members ? "v0/cloud/providers?members=1" : "v0/cloud/providers",
                ),
            );
            const connections = connectionsRead(answer?.providers);
            const capabilities = recordOf(answer?.capabilities);
            const members =
                options?.members && Array.isArray(answer?.members)
                    ? answer.members.flatMap((value: unknown) => {
                          const member = recordOf(value);
                          return member && typeof member.userId === "string"
                              ? [
                                    {
                                        userId: member.userId,
                                        connections: connectionsRead(member.providers),
                                    },
                                ]
                              : [];
                      })
                    : undefined;
            return {
                connections,
                ...(Array.isArray(answer?.pluginProviders)
                    ? {
                          pluginProviders: answer.pluginProviders.flatMap((entry: unknown) => {
                              const read = pluginProviderRead(entry, endpoint);
                              return read ? [read] : [];
                          }),
                      }
                    : {}),
                ...(capabilities
                    ? {
                          capabilities: {
                              claudeSetupToken: capabilities.claudeSetupToken === true,
                              claudeSignIn: capabilities.claudeSignIn === true,
                              credentialEndpoints: capabilities.credentialEndpoints === true,
                              endpointImages: capabilities.endpointImages === true,
                              credentialOrder: capabilities.credentialOrder === true,
                              credentialMove: capabilities.credentialMove === true,
                              geminiApiKey: capabilities.geminiApiKey === true,
                              grokSignIn: capabilities.grokSignIn === true,
                          },
                      }
                    : {}),
                ...(members ? { members } : {}),
            };
        },
        credentialAdd: async (connectionId, input) => {
            const answer = recordOf(
                await request("POST", credentials(connectionId), {
                    vendor: input.vendor,
                    kind: input.kind,
                    secret: input.secret,
                    ...(input.baseUrl === undefined ? {} : { baseUrl: input.baseUrl }),
                    ...(input.auth === undefined ? {} : { auth: input.auth }),
                    ...(input.headers === undefined ? {} : { headers: headersOf(input.headers) }),
                    ...(input.supportsImages === undefined
                        ? {}
                        : { supportsImages: input.supportsImages }),
                    label: input.label,
                    ...(input.enabled === undefined ? {} : { enabled: input.enabled }),
                    ...(input.usage === undefined ? {} : { usage: input.usage }),
                }),
            );
            const credentialId = answer?.credentialId ?? recordOf(answer?.credential)?.id;
            return {
                duplicate: answer?.duplicate === true,
                ...(typeof credentialId === "string" ? { credentialId } : {}),
            };
        },
        credentialEnabledUpdate: async (connectionId, credentialId, enabled) => {
            await request(
                "PATCH",
                `${credentials(connectionId)}/${encodeURIComponent(credentialId)}`,
                { enabled },
            );
        },
        credentialRemove: async (connectionId, credentialId) => {
            await request(
                "DELETE",
                `${credentials(connectionId)}/${encodeURIComponent(credentialId)}`,
            );
        },
        credentialOrderSave: async (connectionId, credentialIds) => {
            await request("PUT", `${credentials(connectionId)}/order`, {
                credentialIds: [...credentialIds],
            });
        },
        credentialMove: async (connectionId, credentialId, toConnectionId) => {
            await request(
                "POST",
                `${credentials(connectionId)}/${encodeURIComponent(credentialId)}/move`,
                { toProviderId: toConnectionId },
            );
        },
        connectionRename: async (connectionId, name) => {
            await request("PATCH", `v0/cloud/providers/${encodeURIComponent(connectionId)}`, {
                name,
            });
        },
        connectionRemove: async (connectionId) => {
            await request("DELETE", `v0/cloud/providers/${encodeURIComponent(connectionId)}`);
        },
        connectionCreate: async (name, scope) => {
            const id = recordOf(
                recordOf(await request("POST", "v0/cloud/providers", { name, scope }))?.provider,
            )?.id;
            if (typeof id !== "string")
                throw new UserError(t().desktop.cloudProviders.createdUnnamed);
            return { id };
        },
        credentialLabelUpdate: async (connectionId, credentialId, label) => {
            await request(
                "PATCH",
                `${credentials(connectionId)}/${encodeURIComponent(credentialId)}`,
                { label },
            );
        },
        credentialConnectionUpdate: async (connectionId, credentialId, change) => {
            await request(
                "PATCH",
                `${credentials(connectionId)}/${encodeURIComponent(credentialId)}`,
                {
                    ...(change.baseUrl === undefined ? {} : { baseUrl: change.baseUrl }),
                    ...(change.auth === undefined ? {} : { auth: change.auth }),
                    ...(change.headers === undefined ? {} : { headers: headersOf(change.headers) }),
                    ...(change.secret === undefined ? {} : { secret: change.secret }),
                    ...(change.supportsImages === undefined
                        ? {}
                        : { supportsImages: change.supportsImages }),
                },
            );
        },
        bedrockRegionSave: async (region) => {
            await request("PATCH", "v0/config", { providers: { bedrock: { region } } });
        },
        permissionsRead: async () =>
            new Set(stringsOf(recordOf(await request("GET", "v0/permissions"))?.granted)),
        signInsRead: async () => {
            try {
                const answer = recordOf(await request("GET", "v0/provider-clis"));
                const clis = new Set<HappyAgentCloudSignInCli>();
                const loopbacks = new Map<
                    HappyAgentCloudSignInCli,
                    HappyAgentCloudSignInLoopback
                >();
                for (const value of Array.isArray(answer?.providerClis)
                    ? answer.providerClis
                    : []) {
                    const entry = recordOf(value);
                    const id = entry?.id;
                    if (id !== "codex" && id !== "claude" && id !== "grok") continue;
                    clis.add(id);
                    const loopback = signInLoopbackRead(recordOf(entry?.signIn));
                    if (loopback) loopbacks.set(id, loopback);
                }
                return { clis, loopbacks };
            } catch (error) {
                if (happyAgentCloudRouteMissing(error))
                    return { clis: new Set(), loopbacks: new Map() };
                throw error;
            }
        },
        signInRead: async (id) => signInRead(await request("GET", cli(id))),
        signInStart: async (id, target, mutationId, loopbackPort) =>
            signInRead(
                await request("POST", `${cli(id)}/sign-in`, {
                    method:
                        id === "grok" || (id === "codex" && loopbackPort === undefined)
                            ? "device"
                            : "browser",
                    ...(loopbackPort === undefined ? {} : { loopbackPort }),
                    target,
                    mutationId,
                }),
            ),
        signInCodeSubmit: async (id, code, mutationId) =>
            signInRead(await request("POST", `${cli(id)}/sign-in/code`, { code, mutationId })),
        signInCallbackSubmit: async (id, url, mutationId) =>
            signInRead(await request("POST", `${cli(id)}/sign-in/callback`, { url, mutationId })),
        signInCancel: async (id, mutationId) => {
            await request("POST", `${cli(id)}/cancel`, { mutationId });
        },
    };
}

/**
 * The IDs of the containers Happy Cloud keeps by itself: the team's one per
 * vendor, named by the vendor's ID, and each member's own `private`. Every
 * other connection the team or reader added is a named `p…` one.
 */
const DEFAULT_CONNECTION_IDS: ReadonlySet<string> = new Set([
    "openai",
    "anthropic",
    "codex",
    "grok",
    "grok-subscription",
    "gemini",
    "bedrock",
    "claude-code",
    "antigravity",
    "private",
]);

/** Whether a connection is a named one someone created, which alone may be renamed. */
export function happyAgentCloudConnectionNamed(connection: HappyAgentCloudConnection): boolean {
    return !DEFAULT_CONNECTION_IDS.has(connection.id);
}

/** Whether a credential's secret can be typed again to replace it: a key or a setup token. */
export function happyAgentCloudCredentialReplaceable(
    credential: HappyAgentCloudCredential,
): credential is HappyAgentCloudCredential & { readonly kind: "api_key" | "oauth_token" } {
    return credential.kind === "api_key" || credential.kind === "oauth_token";
}

/** The vendors whose API keys may send requests to an endpoint of their own, such as a proxy. */
export type HappyAgentCloudEndpointVendor = "openai" | "anthropic" | "grok";

/**
 * The vendor whose API an endpoint of a credential's own must speak: an
 * OpenAI, Anthropic or xAI API key's. None for sign-ins, setup tokens,
 * Gemini and Bedrock, which always run on the vendor's own.
 */
export function happyAgentCloudCredentialEndpointVendor(
    credential: Pick<HappyAgentCloudCredential, "vendor" | "kind">,
): HappyAgentCloudEndpointVendor | undefined {
    if (credential.kind !== "api_key") return undefined;
    const vendor = credential.vendor;
    return vendor === "openai" || vendor === "anthropic" || vendor === "grok" ? vendor : undefined;
}

/** What a connection is called on screen: My account or its own name. */
export function happyAgentCloudConnectionName(connection: HappyAgentCloudConnection): string {
    if (connection.id === "private") return t().desktop.cloudProviders.myAccount;
    return connection.name;
}

/**
 * The service a connection is grouped under in a model picker: its one
 * vendor, or Happy Cloud for a container that holds several or none yet.
 */
function connectionType(connection: HappyAgentCloudConnection): string {
    if (connection.vendors.length === 1) return connection.vendors[0]!;
    return "happy-cloud";
}

/** The provider types of an endpoint a team defined itself, which is not a connection. */
const ENDPOINT_TYPES: ReadonlySet<string> = new Set(["openai_compatible", "anthropic_compatible"]);

/**
 * A model as one connection serves it: its speed menu holds only the tiers
 * that connection's credentials offer, labelled as the shared definition
 * labels them. Unchanged where the server does not say.
 */
function connectionModel(
    connection: HappyAgentCloudConnection,
    model: HappyAgentModel,
): HappyAgentModel {
    if (connection.serviceTiers === undefined) return model;
    const serviceTierOptions = happyAgentServiceTierChoices(
        connection.serviceTiers[model.id] ?? [],
        model.serviceTierOptions,
    );
    return serviceTierOptions.length === 0 && model.serviceTierOptions.length === 0
        ? model
        : { ...model, serviceTierOptions };
}

/**
 * The model catalog with Happy Cloud's connections as its providers, so a
 * picker offers those connections and a conversation is sent the connection's
 * own ID. The team's own endpoints are not connections: the configuration's
 * entries for them follow, under their own IDs. The defaults remain the
 * configuration's, not the list's order.
 */
export function happyAgentCloudConnectionsCatalogProject(
    catalog: HappyAgentModelCatalog,
    connections: readonly HappyAgentCloudConnection[],
): HappyAgentModelCatalog {
    const models = new Map(catalog.models.map((model) => [model.id, model]));
    const providers = connections.map((connection): HappyAgentModelProvider => {
        const offered = connection.models.flatMap((id) => {
            const model = models.get(id);
            return model ? [connectionModel(connection, model)] : [];
        });
        return {
            id: connection.id,
            name: connection.name,
            ...(connection.group ? { group: connection.group } : {}),
            type: connectionType(connection),
            models: offered,
            hiddenModels: [],
            enabled: connection.enabled,
            hidden: false,
            ...(!connection.enabled
                ? { disabledReason: "not_authenticated" as const }
                : offered.length === 0
                  ? { disabledReason: "no_models" as const }
                  : {}),
        };
    });
    const ids = new Set(providers.map((provider) => provider.id));
    const endpoints = catalog.providers.filter(
        (provider) =>
            ENDPOINT_TYPES.has(provider.type) &&
            !ids.has(provider.id) &&
            !happyAgentCloudOperatorProvider(provider.id),
    );
    return { ...catalog, providers: [...providers, ...endpoints] };
}
