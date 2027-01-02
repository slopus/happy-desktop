import type { HappyAgentCloudScope } from "./happyAgentCloudProviders.js";
import type { DaemonConfig } from "happy-desktop-client";
import { UserError } from "../types.js";
import { happyAgentNetworkFailed, HAPPY_AGENT_NETWORK_FAILURE_CODES } from "./happyAgentSupport.js";
import {
    happyAgentTunnelUpstreamRead,
    type HappyAgentTunnelStatus,
    type HappyAgentTunnelUpstream,
} from "./happyAgentTunnelAddress.js";
import { t } from "happy-desktop-i18n";

/**
 * Where one team credential stands, as Happy Cloud reports it. `cooling` is set
 * aside until `coolingUntil` after a usage or rate limit; `invalid` was
 * rejected by the vendor and needs a new key.
 */
export type HappyAgentProviderCredentialState = "ready" | "cooling" | "invalid" | "disabled";

/** One of the keys a Happy Cloud team keeps for a provider. Never the key itself. */
export interface HappyAgentProviderCredential {
    readonly id: string;
    readonly label: string;
    readonly enabled: boolean;
    readonly state: HappyAgentProviderCredentialState;
    /** Why it is cooling or invalid, in the server's failure vocabulary. */
    readonly reason: string | null;
    /** Epoch milliseconds until which a cooling credential is set aside. */
    readonly coolingUntil: number | null;
}

/**
 * The team keys of one Happy Cloud provider. Present only on a server that
 * keeps them; a Happy Agent signs its providers in on its own machine.
 */
export interface HappyAgentProviderCredentials {
    /** Whose key answers now: the team's, Happy Cloud's own, or nobody's. */
    readonly source: "tenant" | "operator" | null;
    readonly list: readonly HappyAgentProviderCredential[];
    /** Whether this provider takes a team API key at all. */
    readonly keyed: boolean;
}

/** What adding a key to one of the team's own providers sends. */
export interface HappyAgentProviderCredentialInput {
    readonly label: string;
    readonly apiKey: string;
}

/**
 * The wire protocol a custom provider speaks. Only `openai_responses` is
 * served today; a provider stored with another is listed but offers nothing.
 */
export type HappyAgentCustomProviderProtocol =
    | "openai_responses"
    | "openai_chat"
    | "anthropic_messages";

/** What a model reads besides text. Every model reads text. */
export type HappyAgentModelInputType = "text" | "image";

/** The reasoning efforts a model of a custom provider may take, lowest first. */
export const HAPPY_AGENT_CUSTOM_PROVIDER_EFFORTS = [
    "off",
    "minimal",
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
] as const;
export type HappyAgentCustomProviderEffort = (typeof HAPPY_AGENT_CUSTOM_PROVIDER_EFFORTS)[number];

/** One model of a custom provider, as stored. */
export interface HappyAgentCustomProviderModel {
    /** The provider's own model ID, without the provider prefix. */
    readonly id: string;
    readonly name: string;
    /** The context window in tokens; the server chooses one when absent. */
    readonly contextWindow: number | null;
    readonly inputTypes: readonly HappyAgentModelInputType[];
    /** What it can be asked for besides Auto, which leaves the effort to the endpoint. */
    readonly efforts: readonly HappyAgentCustomProviderEffort[];
}

/** The tunnel endpoint a custom provider goes through, as a save names it. */
export interface HappyAgentCustomProviderTunnelRouteInput {
    /** The endpoint secret, as `GET /v0/tunnels` lists it. */
    readonly secretId: string;
    /** The API's base path on the model server, such as `/v1`, or empty. */
    readonly path: string;
}

/**
 * The tunnel endpoint a custom provider goes through, as stored. `models_off`
 * is an endpoint that doesn't allow models; `unavailable` one that was
 * removed, or that the reader may not see. Being offline is the tunnel's state.
 */
export type HappyAgentCustomProviderTunnelRoute = HappyAgentCustomProviderTunnelRouteInput &
    (
        | {
              readonly status: "ready" | "models_off";
              readonly name: string;
              readonly upstream: HappyAgentTunnelUpstream;
              readonly tunnel: {
                  readonly id: string;
                  readonly name: string;
                  readonly status: HappyAgentTunnelStatus;
              };
          }
        | { readonly status: "unavailable" }
    );

/** A custom provider as the server stores it, which an edit sends back whole. */
export interface HappyAgentCustomProviderDefinition {
    readonly providerId: string;
    readonly name: string;
    /** Null for a provider that goes through a tunnel. */
    readonly baseUrl: string | null;
    /** Null for a provider at a public address. */
    readonly tunnelRoute: HappyAgentCustomProviderTunnelRoute | null;
    /** Whether the server holds a key of its own for it; never through a tunnel. Never the key itself. */
    readonly keySaved: boolean;
    readonly protocol: HappyAgentCustomProviderProtocol;
    /** Sends a stable prompt cache key, for endpoints that route cache hits by it. */
    readonly promptCacheKey: boolean;
    /** Whether GPT image requests may go to the endpoint; never for Anthropic Messages. */
    readonly supportsImages: boolean;
    readonly models: readonly HappyAgentCustomProviderModel[];
    /** It has headers, a session header or replayed reasoning, none of which a save here sends. */
    readonly setUpElsewhere?: true;
    /** What a save sends back as `If-Match`; absent where the server doesn't say. */
    readonly version?: string;
}

/**
 * What saving a custom provider sends: the public address it is at, or the
 * tunnel endpoint it goes through, whose key is the endpoint's own. `apiKey`
 * replaces its key; left out, the key it has stays. A key is never read back.
 * `supportsImages` left out stays too, as a server before it refuses the field.
 */
export type HappyAgentCustomProviderInput = Omit<
    HappyAgentCustomProviderDefinition,
    | "providerId"
    | "supportsImages"
    | "baseUrl"
    | "tunnelRoute"
    | "keySaved"
    | "setUpElsewhere"
    | "version"
> &
    (
        | {
              readonly baseUrl: string;
              /** Null moves a provider that went through a tunnel to `baseUrl`. */
              readonly tunnelRoute?: null;
              readonly supportsImages?: boolean;
              readonly apiKey?: string;
          }
        | { readonly tunnelRoute: HappyAgentCustomProviderTunnelRouteInput }
    );

/** A key saved for a custom provider at a public address. Never the key itself. */
export interface HappyAgentCustomProviderKey {
    readonly id: string;
    readonly label: string;
    /** Changes whenever the key's value is saved, and only then. */
    readonly secretVersion: string;
}

/**
 * What a save knows of what is stored under its ID: nothing yet, or the version
 * it was read at. A team's provider moving to a tunnel loses its saved keys, so
 * `removes` names those the person was shown.
 */
export type HappyAgentCustomProviderKnown =
    | "new"
    | {
          readonly version: string | undefined;
          readonly removes?: readonly HappyAgentCustomProviderKey[];
      };

/** One model an endpoint lists at `GET /models`, as Happy Cloud reports it. */
export interface HappyAgentCustomProviderListedModel {
    /** The exact name the endpoint knows it by, which is what Happy sends. */
    readonly id: string;
    /** Tokens, when the endpoint says. */
    readonly contextWindow?: number;
}

/** Why an endpoint's model list could not be read. */
export type HappyAgentCustomProviderModelsFailureKind =
    | "unauthorized"
    | "not_found"
    | "unreachable"
    | "invalid"
    | HappyAgentCustomProviderTunnelFailureKind;

/** Why a request through a tunnel failed, besides what any endpoint may answer. */
export type HappyAgentCustomProviderTunnelFailureKind =
    | "tunnel_offline"
    | "tunnel_not_allowed"
    | "tunnel_upstream_unreachable"
    | "tunnel_upstream_tls"
    | "tunnel_unavailable"
    | "tunnel_route_unavailable"
    | "tunnel_route_refused"
    | "tunnel_redirect"
    | "tunnel_interrupted"
    | "model_not_found"
    | "timeout"
    | "failed";

/** What one real request through a saved custom provider came back with. */
export type HappyAgentCustomProviderVerification =
    | { readonly passed: true; /** The model that answered. */ readonly modelId: string | null }
    /** `message` is the server's own sentence, where it has one. */
    | { readonly passed: false; readonly message: string | null };

/**
 * What an endpoint answered when asked for its models: the list, sorted, or
 * why not, with the server's own fixed sentence to show.
 */
export type HappyAgentCustomProviderModelsAnswer =
    | { readonly ok: true; readonly models: readonly HappyAgentCustomProviderListedModel[] }
    | {
          readonly ok: false;
          readonly kind: HappyAgentCustomProviderModelsFailureKind;
          readonly message: string;
      };

/**
 * Where to ask for a model list: a form not saved yet names the base URL and
 * key, while a saved provider fills in what is left out from what it stores.
 */
export type HappyAgentCustomProviderModelsQuery =
    | { readonly baseUrl: string; readonly apiKey?: string }
    | { readonly providerId: string; readonly baseUrl?: string; readonly apiKey?: string }
    | { readonly tunnelRoute: HappyAgentCustomProviderTunnelRouteInput };

/**
 * The Happy Cloud routes for a provider's team keys. The transport is the
 * connection's own, already authenticated; nothing here holds a token.
 */
export interface HappyAgentProviderCredentialsApi {
    credentialAdd(providerId: string, input: HappyAgentProviderCredentialInput): Promise<void>;
    credentialEnabledUpdate(
        providerId: string,
        credentialId: string,
        enabled: boolean,
    ): Promise<void>;
    credentialRemove(providerId: string, credentialId: string): Promise<void>;
    /** What the signed-in member may do on this server, such as `providers.manage`. */
    permissionsRead(): Promise<ReadonlySet<string>>;
    /** A custom provider as stored. */
    customProviderRead(
        scope: HappyAgentCloudScope,
        providerId: string,
    ): Promise<HappyAgentCustomProviderDefinition>;
    /**
     * Creates or replaces a custom provider. Known to be `"new"`, the server
     * refuses with `provider_exists` where its ID is taken; with the `version`
     * it was read at, with `conflict` once it has changed since, and with
     * `credentials_changed` unless its keys are exactly those in `removes`.
     */
    customProviderSave(
        scope: HappyAgentCloudScope,
        providerId: string,
        input: HappyAgentCustomProviderInput,
        known: HappyAgentCustomProviderKnown,
    ): Promise<HappyAgentCustomProviderDefinition>;
    /** The keys saved for one of the team's custom providers. */
    customProviderKeysRead(providerId: string): Promise<readonly HappyAgentCustomProviderKey[]>;
    customProviderRemove(scope: HappyAgentCloudScope, providerId: string): Promise<void>;
    /**
     * Runs one real request through a custom provider with its key. Only
     * one that passes counts as connected. Through a tunnel it may take 90
     * seconds, while the server loads the model.
     */
    customProviderVerify(
        scope: HappyAgentCloudScope,
        providerId: string,
    ): Promise<HappyAgentCustomProviderVerification>;
    /** Asks an endpoint for the models it serves, through Happy Cloud. */
    customProviderModelsRead(
        scope: HappyAgentCloudScope,
        query: HappyAgentCustomProviderModelsQuery,
    ): Promise<HappyAgentCustomProviderModelsAnswer>;
}

/**
 * The provider types Happy Cloud keeps a team API key for. ChatGPT and Claude
 * subscriptions sign in instead and are never offered a key.
 */
const KEYED_TYPES: ReadonlySet<string> = new Set([
    "openai",
    "anthropic",
    "grok",
    "bedrock",
    "openai_compatible",
]);

const STATES: ReadonlySet<string> = new Set(["ready", "cooling", "invalid", "disabled"]);

function credentialRead(value: unknown): HappyAgentProviderCredential | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const entry = value as Record<string, unknown>;
    if (
        typeof entry.id !== "string" ||
        typeof entry.label !== "string" ||
        typeof entry.enabled !== "boolean" ||
        typeof entry.state !== "string" ||
        !STATES.has(entry.state)
    )
        return undefined;
    return {
        id: entry.id,
        label: entry.label,
        enabled: entry.enabled,
        state: entry.state as HappyAgentProviderCredentialState,
        reason: typeof entry.reason === "string" ? entry.reason : null,
        coolingUntil:
            typeof entry.coolingUntil === "number" && Number.isFinite(entry.coolingUntil)
                ? entry.coolingUntil
                : null,
    };
}

/**
 * Reads the team keys Happy Cloud adds to each provider in `/v0/config`, by
 * provider. A provider without `credentialList` belongs to a Happy Agent and
 * has none; neither does one that goes through a tunnel.
 */
export function happyAgentProviderCredentialsProject(
    config: DaemonConfig,
): ReadonlyMap<string, HappyAgentProviderCredentials> {
    const projected = new Map<string, HappyAgentProviderCredentials>();
    for (const [providerId, provider] of Object.entries(config.providers)) {
        const extra = provider as {
            readonly credentialList?: unknown;
            readonly source?: unknown;
        };
        if (provider.scope === "private" || !Array.isArray(extra.credentialList)) continue;
        // One through a tunnel uses the key of its endpoint, and takes none here.
        if (provider.tunnelRoute) continue;
        const source =
            extra.source === "tenant" || extra.source === "operator" ? extra.source : null;
        projected.set(providerId, {
            source,
            keyed:
                KEYED_TYPES.has(provider.type) &&
                // An operator's own endpoint is the operator's to key.
                !(provider.type === "openai_compatible" && source === "operator"),
            list: extra.credentialList.flatMap((value: unknown) => {
                const credential = credentialRead(value);
                return credential === undefined ? [] : [credential];
            }),
        });
    }
    return projected;
}

const PROTOCOLS: ReadonlySet<string> = new Set([
    "openai_responses",
    "openai_chat",
    "anthropic_messages",
]);

function protocolOf(value: unknown): HappyAgentCustomProviderProtocol | undefined {
    return typeof value === "string" && PROTOCOLS.has(value)
        ? (value as HappyAgentCustomProviderProtocol)
        : undefined;
}

export interface HappyAgentCustomProvider {
    readonly scope: HappyAgentCloudScope;
    readonly protocol: HappyAgentCustomProviderProtocol;
    /** It goes through a Happy tunnel. */
    readonly tunnelled?: true;
}

/** Before the private endpoint API, every custom provider belonged to the team. */
export function happyAgentCustomProvidersProject(
    config: DaemonConfig,
): ReadonlyMap<string, HappyAgentCustomProvider> {
    const projected = new Map<string, HappyAgentCustomProvider>();
    for (const [providerId, provider] of Object.entries(config.providers)) {
        const protocol = protocolOf(provider.protocol);
        const scope =
            config.privateCustomProviders === undefined && provider.scope === undefined
                ? "team"
                : provider.scope;
        if (protocol && (scope === "team" || scope === "private"))
            projected.set(providerId, {
                protocol,
                scope,
                ...(provider.tunnelRoute ? { tunnelled: true } : {}),
            });
    }
    return projected;
}

/** Null for a provider at a public address, undefined for a route that can't be read. */
function tunnelRouteRead(value: unknown): HappyAgentCustomProviderTunnelRoute | null | undefined {
    if (value === undefined || value === null) return null;
    if (typeof value !== "object") return undefined;
    const route = value as Record<string, unknown>;
    if (typeof route.secretId !== "string" || typeof route.path !== "string") return undefined;
    const named = { secretId: route.secretId, path: route.path };
    if (route.status === "unavailable") return { ...named, status: "unavailable" };
    const upstream = happyAgentTunnelUpstreamRead(route.upstream);
    const tunnel = (route.tunnel ?? {}) as Record<string, unknown>;
    if (
        (route.status !== "ready" && route.status !== "models_off") ||
        typeof route.name !== "string" ||
        !upstream ||
        typeof tunnel.id !== "string" ||
        typeof tunnel.name !== "string" ||
        (tunnel.status !== "online" && tunnel.status !== "offline")
    )
        return undefined;
    return {
        ...named,
        status: route.status,
        name: route.name,
        upstream,
        tunnel: { id: tunnel.id, name: tunnel.name, status: tunnel.status },
    };
}

function customProviderRead(value: unknown): HappyAgentCustomProviderDefinition {
    const provider = (value ?? {}) as Record<string, unknown>;
    const protocol = protocolOf(provider.protocol);
    const tunnelRoute = tunnelRouteRead(provider.tunnelRoute);
    const baseUrl = typeof provider.baseUrl === "string" ? provider.baseUrl : null;
    if (
        typeof provider.providerId !== "string" ||
        typeof provider.name !== "string" ||
        tunnelRoute === undefined ||
        (tunnelRoute === null && baseUrl === null) ||
        !protocol ||
        !Array.isArray(provider.models)
    )
        throw new UserError(t().desktop.providerCredentials.noProvider);
    return {
        providerId: provider.providerId,
        name: provider.name,
        // Whatever a provider through a tunnel says, it has no address of its own to show.
        baseUrl: tunnelRoute === null ? baseUrl : null,
        tunnelRoute,
        keySaved: tunnelRoute === null && provider.credentials === "available",
        protocol,
        promptCacheKey: provider.promptCacheKey === true,
        supportsImages: provider.supportsImages === true,
        models: provider.models.flatMap((entry: unknown) => {
            const model = (entry ?? {}) as Record<string, unknown>;
            if (typeof model.id !== "string") return [];
            const inputTypes = Array.isArray(model.inputTypes) ? model.inputTypes : [];
            const efforts: readonly unknown[] = Array.isArray(model.efforts) ? model.efforts : [];
            return [
                {
                    id: model.id,
                    name: typeof model.name === "string" ? model.name : model.id,
                    contextWindow:
                        typeof model.contextWindow === "number" ? model.contextWindow : null,
                    inputTypes: inputTypes.includes("image") ? ["text", "image"] : ["text"],
                    efforts: HAPPY_AGENT_CUSTOM_PROVIDER_EFFORTS.filter((effort) =>
                        efforts.includes(effort),
                    ),
                },
            ];
        }),
        ...(typeof provider.sessionHeader === "string" ||
        typeof provider.reasoningReplay === "string" ||
        (Array.isArray(provider.headerNames) && provider.headerNames.length > 0)
            ? { setUpElsewhere: true }
            : {}),
        ...(typeof provider.version === "string" ? { version: provider.version } : {}),
    };
}

function customProviderKeysRead(value: unknown): readonly HappyAgentCustomProviderKey[] {
    const list = ((value ?? {}) as Record<string, unknown>).credentials;
    // One that can't be read can't be named as going, so none of them is.
    if (!Array.isArray(list)) throw new UserError(t().desktop.providerCredentials.noProvider);
    return list.map((entry: unknown) => {
        const key = (entry ?? {}) as Record<string, unknown>;
        if (
            typeof key.id !== "string" ||
            typeof key.label !== "string" ||
            typeof key.secretVersion !== "string"
        )
            throw new UserError(t().desktop.providerCredentials.noProvider);
        return { id: key.id, label: key.label, secretVersion: key.secretVersion };
    });
}

const MODELS_FAILURE_KINDS: ReadonlySet<string> =
    new Set<HappyAgentCustomProviderModelsFailureKind>([
        "unauthorized",
        "not_found",
        "unreachable",
        "invalid",
        "tunnel_offline",
        "tunnel_not_allowed",
        "tunnel_upstream_unreachable",
        "tunnel_upstream_tls",
        "tunnel_unavailable",
        "tunnel_route_unavailable",
        "tunnel_route_refused",
        "tunnel_redirect",
        "tunnel_interrupted",
        "model_not_found",
        "timeout",
        "failed",
    ]);

function customProviderVerificationRead(value: unknown): HappyAgentCustomProviderVerification {
    const answer = (value ?? {}) as Record<string, unknown>;
    if (answer.status === "passed")
        return {
            passed: true,
            modelId: typeof answer.modelId === "string" ? answer.modelId : null,
        };
    const failure = (answer.failure ?? {}) as Record<string, unknown>;
    return { passed: false, message: typeof failure.message === "string" ? failure.message : null };
}

function customProviderModelsAnswerRead(value: unknown): HappyAgentCustomProviderModelsAnswer {
    const answer = (value ?? {}) as Record<string, unknown>;
    if (answer.ok === true && Array.isArray(answer.models))
        return {
            ok: true,
            models: answer.models.flatMap((entry: unknown) => {
                const model = (entry ?? {}) as Record<string, unknown>;
                if (typeof model.id !== "string" || model.id === "") return [];
                return [
                    {
                        id: model.id,
                        ...(typeof model.contextWindow === "number" &&
                        Number.isInteger(model.contextWindow) &&
                        model.contextWindow > 0
                            ? { contextWindow: model.contextWindow }
                            : {}),
                    },
                ];
            }),
        };
    const error = (answer.error ?? {}) as Record<string, unknown>;
    if (
        answer.ok === false &&
        typeof error.kind === "string" &&
        MODELS_FAILURE_KINDS.has(error.kind) &&
        typeof error.message === "string"
    )
        return {
            ok: false,
            kind: error.kind as HappyAgentCustomProviderModelsFailureKind,
            message: error.message,
        };
    throw new UserError(t().desktop.providerCredentials.noModelList);
}

/**
 * One request to a Happy Cloud route over a connection's own HTTP transport:
 * the endpoint its client uses, with the same bearer. Answers the parsed body,
 * or rejects with a `UserError` carrying the server's own words and `code`.
 */
export type HappyCloudRequest = (
    method: string,
    path: string,
    body?: unknown,
    headers?: Readonly<Record<string, string>>,
    signal?: AbortSignal,
    /** Told when the answer begins, and with every part of it that arrives. */
    progress?: () => void,
) => Promise<unknown>;

/** The answer, telling of every part of its body as it is read. */
function responseWatched(response: Response, progress: () => void): Response {
    progress();
    if (response.body === null) return response;
    const body = response.body.pipeThrough(
        new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
            transform(part, controller) {
                progress();
                controller.enqueue(part);
            },
        }),
    );
    const { headers, status, statusText } = response;
    return new Response(body, { headers, status, statusText });
}

/** A Happy Cloud route that answered and refused, with its status and parsed body. */
export class HappyCloudRequestRefusal extends UserError {
    constructor(
        message: string,
        code: string | undefined,
        readonly status: number,
        readonly body: unknown,
    ) {
        super(message, code);
        this.name = "HappyCloudRequestRefusal";
    }
}

/**
 * Whether a write may have gone through all the same: nothing readable came
 * back, or a server or gateway on the way failed. A refusal stored nothing.
 */
export function happyCloudAnswerLost(error: unknown): boolean {
    return (
        !(error instanceof HappyCloudRequestRefusal) ||
        error.status >= 500 ||
        (error.code !== undefined && HAPPY_AGENT_NETWORK_FAILURE_CODES.has(error.code))
    );
}

/** What a credential's check found when Happy Cloud refused to store it. */
export type HappyCloudCredentialCheck =
    | "unauthorized"
    | "forbidden"
    | "endpoint_models"
    | "rate_limited"
    | "unreachable"
    | "unsupported"
    | "invalid";

const CREDENTIAL_CHECKS: ReadonlySet<string> = new Set([
    "unauthorized",
    "forbidden",
    "endpoint_models",
    "rate_limited",
    "unreachable",
    "unsupported",
    "invalid",
]);

/**
 * Why Happy Cloud refused a credential after checking it, from the typed
 * `check` of a `422 credential_check_failed`; absent for any other refusal.
 */
export function happyCloudCredentialCheckOf(error: unknown): HappyCloudCredentialCheck | undefined {
    if (
        !(error instanceof HappyCloudRequestRefusal) ||
        error.status !== 422 ||
        error.code !== "credential_check_failed"
    )
        return undefined;
    const check = (error.body as { readonly check?: unknown } | undefined)?.check;
    return typeof check === "string" && CREDENTIAL_CHECKS.has(check)
        ? (check as HappyCloudCredentialCheck)
        : undefined;
}

export function happyCloudRequestCreate(options: {
    readonly endpoint: string;
    readonly token: string;
    readonly fetch?: typeof fetch;
}): HappyCloudRequest {
    const base = options.endpoint.replace(/\/$/u, "");
    return async (
        method: string,
        path: string,
        body?: unknown,
        headers?: Readonly<Record<string, string>>,
        signal?: AbortSignal,
        progress?: () => void,
    ): Promise<unknown> => {
        const request = options.fetch ?? fetch;
        let response: Response;
        try {
            response = await request(`${base}/${path}`, {
                method,
                ...(signal === undefined ? {} : { signal }),
                headers: {
                    accept: "application/json",
                    authorization: `Bearer ${options.token}`,
                    ...(body === undefined || body instanceof Blob
                        ? {}
                        : { "content-type": "application/json" }),
                    ...headers,
                },
                // A file goes as its own bytes; anything else is a JSON body.
                ...(body === undefined
                    ? {}
                    : { body: body instanceof Blob ? body : JSON.stringify(body) }),
            });
        } catch (error) {
            signal?.throwIfAborted();
            throw new UserError(happyAgentNetworkFailed(), "offline", error);
        }
        if (progress) response = responseWatched(response, progress);
        // A caller asking for anything but JSON is fetching a file's bytes.
        if (response.ok && headers?.accept !== undefined && headers.accept !== "application/json")
            return await response.blob();
        if (response.ok) return await response.json().catch(() => undefined);
        const answer = (await response.json().catch(() => undefined)) as
            | { readonly error?: unknown; readonly code?: unknown }
            | undefined;
        // Happy Cloud answers `{ error: { code, message } }`; older routes
        // answer `{ error: message, code }`.
        const envelope =
            typeof answer?.error === "object" && answer.error !== null
                ? (answer.error as { readonly code?: unknown; readonly message?: unknown })
                : undefined;
        const message = envelope ? envelope.message : answer?.error;
        const code = envelope ? envelope.code : answer?.code;
        // A request the shell or a gateway could not get through is the
        // connection's failure, whatever words came back with it.
        const undelivered =
            typeof code === "string"
                ? HAPPY_AGENT_NETWORK_FAILURE_CODES.has(code)
                : response.status === 502 || response.status === 503 || response.status === 504;
        throw new HappyCloudRequestRefusal(
            undelivered
                ? happyAgentNetworkFailed()
                : typeof message === "string" && message.length > 0
                  ? message
                  : t().desktop.providerCredentials.serverAnswered({
                        status: String(response.status),
                    }),
            response.status === 404 ? "not_found" : typeof code === "string" ? code : undefined,
            response.status,
            answer,
        );
    };
}

/**
 * The provider key routes over a connection's own HTTP transport: the
 * endpoint its client uses, with the same bearer. A refusal becomes a
 * `UserError` carrying the server's own words.
 */
export function happyAgentProviderCredentialsApiCreate(options: {
    readonly endpoint: string;
    readonly token: string;
    readonly fetch?: typeof fetch;
}): HappyAgentProviderCredentialsApi {
    const send = happyCloudRequestCreate(options);
    const routes: Record<HappyAgentCloudScope, string> = {
        team: "v0/providers",
        private: "v0/private/providers",
    };
    const provider = (scope: HappyAgentCloudScope, providerId: string): string =>
        `${routes[scope]}/${encodeURIComponent(providerId)}`;
    const credentials = (providerId: string): string =>
        `${provider("team", providerId)}/credentials`;
    const unit = async (pending: Promise<unknown>): Promise<void> => {
        await pending;
    };
    /** Stores only over what the save knows of, where the server says a version. */
    const put = (
        path: string,
        known: HappyAgentCustomProviderKnown,
        body: unknown,
    ): Promise<unknown> =>
        send(
            "PUT",
            path,
            body,
            known === "new"
                ? { "if-none-match": "*" }
                : known.version === undefined
                  ? undefined
                  : { "if-match": `"${known.version}"` },
        );
    return {
        credentialAdd: (providerId, input) =>
            unit(
                send("POST", credentials(providerId), {
                    label: input.label,
                    apiKey: input.apiKey,
                }),
            ),
        credentialEnabledUpdate: (providerId, credentialId, enabled) =>
            unit(
                send("PATCH", `${credentials(providerId)}/${encodeURIComponent(credentialId)}`, {
                    enabled,
                }),
            ),
        credentialRemove: (providerId, credentialId) =>
            unit(send("DELETE", `${credentials(providerId)}/${encodeURIComponent(credentialId)}`)),
        customProviderRead: async (scope, providerId) =>
            customProviderRead(await send("GET", provider(scope, providerId))),
        customProviderSave: async (scope, providerId, input, known) =>
            customProviderRead(
                await put(provider(scope, providerId), known, {
                    name: input.name,
                    // A provider through a tunnel has no address and no key of its own.
                    ...("baseUrl" in input
                        ? {
                              baseUrl: input.baseUrl,
                              ...(input.tunnelRoute === null ? { tunnelRoute: null } : {}),
                              ...(input.supportsImages === undefined
                                  ? {}
                                  : { supportsImages: input.supportsImages }),
                              ...(input.apiKey ? { apiKey: input.apiKey } : {}),
                          }
                        : {
                              tunnelRoute: {
                                  secretId: input.tunnelRoute.secretId,
                                  path: input.tunnelRoute.path,
                              },
                              ...(known !== "new" && known.removes?.length
                                  ? {
                                        removesCredentials: known.removes.map(
                                            ({ id, secretVersion }) => ({ id, secretVersion }),
                                        ),
                                    }
                                  : {}),
                          }),
                    protocol: input.protocol,
                    promptCacheKey: input.promptCacheKey,
                    models: input.models.map((model) => ({
                        id: model.id,
                        name: model.name,
                        ...(model.contextWindow === null
                            ? {}
                            : { contextWindow: model.contextWindow }),
                        inputTypes: model.inputTypes,
                        efforts: model.efforts,
                    })),
                }),
            ),
        customProviderKeysRead: async (providerId) =>
            customProviderKeysRead(await send("GET", credentials(providerId))),
        customProviderRemove: (scope, providerId) =>
            unit(send("DELETE", provider(scope, providerId))),
        customProviderVerify: async (scope, providerId) =>
            customProviderVerificationRead(
                await send("POST", `${provider(scope, providerId)}/verify`, { level: "inference" }),
            ),
        customProviderModelsRead: async (scope, query) =>
            customProviderModelsAnswerRead(
                await send(
                    "POST",
                    `${routes[scope]}/models`,
                    "tunnelRoute" in query
                        ? {
                              tunnelRoute: {
                                  secretId: query.tunnelRoute.secretId,
                                  path: query.tunnelRoute.path,
                              },
                          }
                        : {
                              ...("providerId" in query ? { providerId: query.providerId } : {}),
                              ...(query.baseUrl === undefined ? {} : { baseUrl: query.baseUrl }),
                              ...(query.apiKey === undefined ? {} : { apiKey: query.apiKey }),
                          },
                ),
            ),
        permissionsRead: async () => {
            const answer = (await send("GET", "v0/permissions")) as
                | { readonly granted?: unknown }
                | undefined;
            return new Set(
                Array.isArray(answer?.granted)
                    ? answer.granted.filter((value): value is string => typeof value === "string")
                    : [],
            );
        },
    };
}
