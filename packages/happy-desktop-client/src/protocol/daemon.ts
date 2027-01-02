/** The daemon itself: its greeting, health, configuration, and debug surface. */

import { type Static, Type } from "@sinclair/typebox";

import {
    effortSchema,
    entityAvatarSchema,
    instanceIdSchema,
    Nullable,
    permissionModeSchema,
    serviceTierSchema,
    timestampSchema,
} from "./common.js";
import { providerCredentialSchema } from "./providerSignIn.js";

/**
 * The newest wire protocol this client was built for.
 *
 * Versions from 22 onward are additive. Existing capabilities remain compatible
 * across that range; unnamed bot creation requires protocol 24 or newer, and
 * client-chosen bot workspace and agent identities require protocol 25 or newer, and
 * runners require protocol 26 or newer, and the mobile connector requires protocol 27
 * or newer, and agent networks require protocol 28 or newer, and pushed provider-account
 * usage requires protocol 29 or newer, and typed failures with their retry and switch actions
 * require protocol 30 or newer. Protocol 35 also covers passive historical message payloads.
 * A forced usage refresh with typed skip reasons requires protocol 36 or newer.
 * Global skill management is additive and detected through its catalog endpoint.
 */
export const HAPPY_AGENT_PROTOCOL_VERSION = 36;

/** The oldest additive protocol supported for existing capabilities. */
export const HAPPY_AGENT_MIN_PROTOCOL_VERSION = 22;

/** `GET /` — a greeting confirming the caller reached a Happy agent. */
export const greetingResponseSchema = Type.Object({ text: Type.String() });
export type GreetingResponse = Static<typeof greetingResponseSchema>;

/** What a daemon says about itself. */
export const daemonVersionSchema = Type.Object({
    /** The product version string, for display and diagnostics. */
    daemon: Type.String(),
    /** The wire protocol number; the client's compatibility check. */
    protocol: Type.Integer(),
});
export type DaemonVersion = Static<typeof daemonVersionSchema>;

/** A live agent still moving toward its draining edge. */
export const drainWaitingAgentSchema = Type.Object({
    /** Stable agent identity. */
    id: Type.String(),
    /** The durable Agent Base stage the agent is currently finishing. */
    stage: Type.Union([
        Type.Literal("inference"),
        Type.Literal("tools"),
        Type.Literal("compaction"),
        Type.Literal("settlement"),
    ]),
});
export type DrainWaitingAgent = Static<typeof drainWaitingAgentSchema>;

/** One runtime component whose admitted work has not finished draining. */
export const drainWaitingForSchema = Type.Object({
    /** Stable, extensible component name. */
    name: Type.String(),
    /** Exact number of operations still holding this component open. */
    count: Type.Integer({ minimum: 1 }),
    /** Bounded, ID-sorted details for an agent-system component. */
    agents: Type.Optional(Type.Array(drainWaitingAgentSchema, { maxItems: 100 })),
    /** Present only when more agents are waiting than fit in `agents`. */
    truncated: Type.Optional(Type.Literal(true)),
});
export type DrainWaitingFor = Static<typeof drainWaitingForSchema>;

/** Whether a draining daemon will be replaced or stay stopped. */
export const daemonDrainIntentSchema = Type.Union([
    Type.Literal("restart"),
    Type.Literal("shutdown"),
]);
export type DaemonDrainIntent = Static<typeof daemonDrainIntentSchema>;

/** What brought a drain about. Clients decide what to show from the intent. */
export const daemonDrainCauseSchema = Type.Union([
    Type.Literal("reload"),
    Type.Literal("update"),
    Type.Literal("stop"),
    Type.Literal("signal"),
    Type.Literal("api"),
]);
export type DaemonDrainCause = Static<typeof daemonDrainCauseSchema>;

const daemonDrainVersionSchema = Type.String({ minLength: 1, maxLength: 128 });

/**
 * Why this daemon process is going away, recorded once before it stops admitting work and
 * reported until it exits. A shutdown never names a target version.
 */
export const daemonDrainSchema = Type.Union([
    Type.Object({
        intent: Type.Literal("restart"),
        cause: daemonDrainCauseSchema,
        /** This daemon's own product version. */
        currentVersion: Type.String(),
        /** The product version the replacement will run, when the restarter knows it. */
        targetVersion: Nullable(daemonDrainVersionSchema),
        /** When draining, or graceful shutdown without a drain, began. */
        startedAt: timestampSchema,
    }),
    Type.Object({
        intent: Type.Literal("shutdown"),
        cause: daemonDrainCauseSchema,
        currentVersion: Type.String(),
        targetVersion: Type.Null(),
        startedAt: timestampSchema,
    }),
]);
export type DaemonDrain = Static<typeof daemonDrainSchema>;

/** `POST /v0/drain` body. No body is the same as `{ intent: "shutdown", cause: "api" }`. */
export const drainRequestSchema = Type.Union([
    Type.Object(
        {
            intent: Type.Literal("restart"),
            cause: Type.Optional(daemonDrainCauseSchema),
            targetVersion: Type.Optional(daemonDrainVersionSchema),
        },
        { additionalProperties: false },
    ),
    Type.Object(
        {
            intent: Type.Optional(Type.Literal("shutdown")),
            cause: Type.Optional(daemonDrainCauseSchema),
        },
        { additionalProperties: false },
    ),
]);
export type DrainRequest = Static<typeof drainRequestSchema>;

/** `GET /v0/health` */
export const healthResponseSchema = Type.Object({
    capabilities: Type.Optional(
        Type.Object({
            /** True only for the authenticated, window-scoped GPT-Live desktop control contract. */
            desktopLiveControl: Type.Optional(Type.Boolean()),
            /** True when the daemon serves local workspace bridges. */
            workspaceBridges: Type.Optional(Type.Boolean()),
            /** Additive voice desktop capability names accepted in `desktopCapabilities`. */
            desktopLiveCapabilities: Type.Optional(Type.Array(Type.String())),
            /** True when document Surfaces are collaborative Yjs documents. */
            collaborativeDocuments: Type.Optional(Type.Boolean()),
            /** True when the daemon serves calendar Surfaces. */
            calendarSurfaces: Type.Optional(Type.Boolean()),
            /** True when the daemon serves System Monitor Surfaces. */
            systemMonitorSurfaces: Type.Optional(Type.Boolean()),
            /** True when the daemon serves `GET /v0/system-monitor`, read without a Surface. */
            hostSystemMonitor: Type.Optional(Type.Boolean()),
            /** True when the daemon serves chat Surfaces and their people's messages. */
            chatSurfaces: Type.Optional(Type.Boolean()),
            /** True when the daemon serves vault Surfaces and `/v0/vault-uploads`. */
            vaults: Type.Optional(Type.Boolean()),
            /**
             * True on a Happy Cloud server that serves `/v0/vaults`, the `vault.*` catalog events,
             * `vault:` sidebar items, and `happy://vaults/` links.
             */
            vaultsApi: Type.Optional(Type.Boolean()),
            /**
             * True once every current app opens `happy://vaults/<id>`, so links other people read
             * are written that way; until then they are written `happy://surfaces/<id>`.
             */
            vaultLinks: Type.Optional(Type.Boolean()),
            /**
             * True when the daemon serves `/v0/agents/:agentId/attachments` and accepts `file`
             * blocks in `send`, under Attachments.
             */
            attachments: Type.Optional(Type.Boolean()),
            /** True when global `/v0/media` routes and IDs on tool-call media are available. */
            media: Type.Optional(Type.Boolean()),
            /** True when the daemon can rename Surfaces and change their images. */
            surfaceEditing: Type.Optional(Type.Boolean()),
            /**
             * True when the daemon serves `/v0/provider-clis` and the `provider_cli.updated`
             * event, described under Provider CLIs.
             */
            providerClis: Type.Optional(Type.Boolean()),
            /** True when the daemon serves `/v0/provider-routes`, described under Provider routes. */
            providerRoutes: Type.Optional(Type.Boolean()),
            /**
             * True when the daemon serves `/v0/providers/:providerId/sign-in`, the token route,
             * `provider_sign_in.updated`, and provider `credential`, under Provider sign-in.
             * Reported in team mode too.
             */
            providerSignIn: Type.Optional(Type.Boolean()),
            /**
             * True when the daemon serves `POST /v0/providers` and
             * `DELETE /v0/providers/:providerId`, and reports provider `origin`, under Provider
             * accounts. Reported in team mode too.
             */
            providerAccounts: Type.Optional(Type.Boolean()),
            /**
             * True when every proxy tunnel has a WebSocket twin and the daemon pings its
             * WebSockets, described under WebSocket tunnels and Keepalive.
             */
            webSocketTunnels: Type.Optional(Type.Boolean()),
            /** True when the daemon serves `/v0/feed` and the `feed.*` events, under Feed. */
            feed: Type.Optional(Type.Boolean()),
            /** True when `GET /v0/feed` and `POST /v0/feed/read-all` take `subjects`, under Feed. */
            feedSubjectFilter: Type.Optional(Type.Boolean()),
            /**
             * True when the Feed has Main and Team views: `view` on `GET /v0/feed` and read-all,
             * `view` on items, and `unreadByView`, under Feed.
             */
            feedViews: Type.Optional(Type.Boolean()),
            /**
             * True when the Feed has highlights: `highlights` on `GET /v0/feed`, `preview` and
             * `highlight` on items, `highlightsUnread`, and `feed.highlights.updated`, under Feed.
             */
            feedHighlights: Type.Optional(Type.Boolean()),
            /**
             * True when todo lists, rich documents, and calendars are `todo`, `rich_document`,
             * and `calendar` artifacts, under Collaborative artifacts.
             */
            collaborativeArtifacts: Type.Optional(Type.Boolean()),
            /**
             * True when artifacts carry `image` and the daemon serves
             * `/v0/artifacts/:artifactId/image`, under Artifacts.
             */
            artifactImages: Type.Optional(Type.Boolean()),
            /** True when artifacts and their versions carry `cover` and `summary`, under Artifacts. */
            artifactCovers: Type.Optional(Type.Boolean()),
            /** True when the daemon serves `POST /v0/search`, under Search. */
            search: Type.Optional(Type.Boolean()),
            /** Passive legacy capability from older daemons; current daemons omit it. */
            chatUi: Type.Optional(Type.Unknown()),
            /**
             * True when the daemon sends `message.partial` while text streams; a client then
             * waits for one to mend a missed delta instead of reading history at once.
             */
            messagePartials: Type.Optional(Type.Boolean()),
            /** True when the daemon serves `GET /v0/usage/daily`, under Usage. */
            dailyUsage: Type.Optional(Type.Boolean()),
            /**
             * True when the daemon serves `PUT /v0/environment`, accepts `deviceId` on sends, and
             * emits `user_environment.updated`, under User environment.
             */
            userEnvironment: Type.Optional(Type.Boolean()),
            /**
             * True when the server keeps the person's last active device and location: it serves
             * `GET /v0/environment`, its `/location` and `/sharing`, takes `deviceId` on viewers,
             * and profiles carry `environment`. Happy Agent does not report it.
             */
            userLocation: Type.Optional(Type.Boolean()),
            /**
             * True when the daemon serves `PUT /v0/viewers/streams/:streamId` and emits
             * `viewers.updated`, under Viewers; reported only in team mode.
             */
            viewers: Type.Optional(Type.Boolean()),
            /**
             * True when `PUT /v0/viewers/streams/:streamId` also accepts `active` and `deviceKind`,
             * under Viewers; send them only then. Happy Agent does not report it.
             */
            viewersPresence: Type.Optional(Type.Boolean()),
            /**
             * True when users carry `presence` and `presence.updated` says who came online or went
             * offline, under Users. Happy Agent does not report it.
             */
            presence: Type.Optional(Type.Boolean()),
            /**
             * True when users carry `status` and `/v0/profile/status` sets the caller's own, under
             * Profile. Happy Agent does not report it.
             */
            userStatus: Type.Optional(Type.Boolean()),
            /**
             * True when the server takes the tools an app offers to agents and routes their calls to
             * it, under Client tools. Happy Agent does not report it.
             */
            clientTools: Type.Optional(Type.Boolean()),
            /**
             * True when the daemon serves `POST /v0/artifacts/:artifactId/versions/:number/actions`
             * for `secret` actions and offers `request_secret`; enable `secret` actions only then.
             */
            artifactSecretActions: Type.Optional(Type.Boolean()),
            /**
             * True when the daemon serves `/v0/plugins` and `plugins.updated`, under Plugins; show
             * plugins and enable Gen UI `plugin` actions only then.
             */
            plugins: Type.Optional(Type.Boolean()),
            /**
             * True when the server takes payments, such as Happy Cloud's credit top-ups through
             * Stripe Checkout; offer payments only then. Happy Agent never reports it.
             */
            payments: Type.Optional(Type.Boolean()),
            /**
             * True when tasks may be private: `private` and `selfDestructAt` on tasks, the
             * privacy fields of `POST` and `PATCH /v0/tasks`, `DELETE /v0/tasks/:taskId`, and
             * `task.deleted`; offer private tasks only then.
             */
            privateTasks: Type.Optional(Type.Boolean()),
            /**
             * True when the server serves `/v0/stickers` and takes `sticker` blocks in `send`;
             * offer stickers only then. Happy Agent does not report it.
             */
            stickers: Type.Optional(Type.Boolean()),
            /**
             * True when the server can issue OIDC tokens and keeps `oidc` cluster secrets; offer
             * the type, and list with `include: "oidc"`, only then. Happy Agent does not report it.
             */
            oidcSecrets: Type.Optional(Type.Boolean()),
        }),
    ),
    /** Always `true`; a daemon that cannot answer does not answer. */
    healthy: Type.Boolean(),
    /** This installation's persisted identity for instance links; absent on older daemons. */
    instanceId: Type.Optional(instanceIdSchema),
    /** `false` while the agent system is still loading. */
    ready: Type.Boolean(),
    /** `true` after this daemon process has entered its sticky draining mode. */
    draining: Type.Optional(Type.Boolean()),
    /** Structured progress for components that have not reached a safe draining edge. */
    drainWaitingFor: Type.Optional(Type.Array(drainWaitingForSchema)),
    /**
     * Why this process is going away: `null` until draining or graceful shutdown begins. Absent
     * on older compatible daemons.
     */
    drain: Type.Optional(Nullable(daemonDrainSchema)),
    /** `true` while the daemon is completing its graceful-shutdown handlers. */
    shuttingDown: Type.Optional(Type.Boolean()),
    status: Type.Union([Type.Literal("starting"), Type.Literal("ready")]),
    version: daemonVersionSchema,
    /** Stable names of graceful-shutdown handlers that have not finished yet. */
    waitingFor: Type.Optional(Type.Array(Type.String())),
});
export type HealthResponse = Static<typeof healthResponseSchema>;

/** What a new agent gets when it names nothing. */
export const configDefaultsSchema = Type.Object({
    effort: effortSchema,
    modelId: Type.String(),
    permissionMode: permissionModeSchema,
    providerId: Type.String(),
});
export type ConfigDefaults = Static<typeof configDefaultsSchema>;

/** Which optional product areas are switched on. */
export const configFeaturesSchema = Type.Object({
    crossWorkspace: Type.Boolean(),
    workflows: Type.Boolean(),
    workspaces: Type.Boolean(),
});
export type ConfigFeatures = Static<typeof configFeaturesSchema>;

/** A configured MCP server, stripped of everything private. */
export const mcpServerConfigSchema = Type.Object({
    enabled: Type.Boolean(),
    transport: Type.Union([Type.Literal("stdio"), Type.Literal("http")]),
});
export type McpServerConfig = Static<typeof mcpServerConfigSchema>;

/** The sandbox network policy. */
export const networkConfigSchema = Type.Object({
    allowedDomains: Type.Array(Type.String()),
    allowedLoopbackPorts: Type.Array(Type.Integer()),
    allowedPorts: Type.Array(Type.Integer()),
    allowLocalBinding: Type.Boolean(),
    deniedDomains: Type.Array(Type.String()),
});
export type NetworkConfig = Static<typeof networkConfigSchema>;

/** The installation's own display name, independent of its P2P name. */
export const nodeNameSchema = Type.String({
    minLength: 1,
    maxLength: 128,
    pattern: "^[^\\u0000-\\u001f\\u007f-\\u009f]+$",
});
export type NodeName = Static<typeof nodeNameSchema>;

/** Base64 ThumbHash placeholder; image bytes are fetched separately. */
/**
 * The server's picture: a picture's ThumbHash, or, under
 * `capabilities.entityAvatarsEverywhere`, any kind an entity wears, an emoji included.
 */
export const nodeAvatarSchema = Type.Union([
    entityAvatarSchema,
    Type.Object({ thumbhash: Type.String({ minLength: 1 }) }),
]);
export type NodeAvatar = Static<typeof nodeAvatarSchema>;

/** Installation display information belongs to config, not a separate resource. */
export const nodeConfigSchema = Type.Object({
    name: nodeNameSchema,
    /** Null when no image is set. */
    avatar: Nullable(nodeAvatarSchema),
});
export type NodeConfig = Static<typeof nodeConfigSchema>;

/** Only the name is HTTP-mutable; avatar mutations belong to admin-bot tools. */
export const nodeConfigPatchSchema = Type.Object(
    { name: Type.Optional(nodeNameSchema) },
    { additionalProperties: false },
);
export type NodeConfigPatch = Static<typeof nodeConfigPatchSchema>;

/** Daemon-owned public reachability, independent of mobile pairing. Older daemons omit it. */
export const apiConfigSchema = Type.Object({
    /** Missing means no advertisement; null explicitly removes the public endpoint. */
    publicUrl: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 2048 }))),
    /** Read-only loopback port for the shared HTTP listener behind the operator's TLS proxy. */
    localPort: Type.Optional(Type.Integer({ minimum: 1, maximum: 65535 })),
});
export type ApiConfig = Static<typeof apiConfigSchema>;

/** Omission preserves the endpoint; null removes it even over a machine-file URL. */
export const apiConfigPatchSchema = Type.Object(
    { publicUrl: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 2048 }))) },
    { additionalProperties: false },
);
export type ApiConfigPatch = Static<typeof apiConfigPatchSchema>;

/** Existing connectivity projection; newer daemons expose the same endpoint under `api`. */
export const mobileConnectorConfigSchema = Type.Object({
    /** Canonical HTTPS origin, or null to use Tailcat. */
    publicUrl: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 2048 }))),
    /** Read-only loopback HTTP port behind an operator-managed TLS proxy. */
    localPort: Type.Optional(Type.Integer({ minimum: 1, maximum: 65535 })),
});
export type MobileConnectorConfig = Static<typeof mobileConnectorConfigSchema>;

/** Omission preserves the endpoint; null explicitly selects Tailcat. */
export const mobileConnectorConfigPatchSchema = Type.Object(
    { publicUrl: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 2048 }))) },
    { additionalProperties: false },
);
export type MobileConnectorConfigPatch = Static<typeof mobileConnectorConfigPatchSchema>;

/** The voice controller's speed, named as the model picker names it. */
export const voiceSpeedSchema = Type.Union([
    Type.Literal("regular"),
    Type.Literal("fast"),
    Type.Literal("ultrafast"),
]);
export type VoiceSpeed = Static<typeof voiceSpeedSchema>;

/** Machine-level voice settings; `null` controller fields mean the default. */
export const voiceConfigSchema = Type.Object({
    controller: Type.Object({
        providerId: Nullable(Type.String()),
        modelId: Nullable(Type.String()),
        effort: Nullable(Type.String()),
        fastMode: Type.Boolean(),
        /** The stored speed; `null` takes the fastest the account's plan offers. */
        speed: Type.Optional(Nullable(voiceSpeedSchema)),
    }),
    /** What a call starting now would use. */
    effectiveController: Type.Object({
        providerId: Nullable(Type.String()),
        modelId: Type.String(),
        effort: Type.String(),
        serviceTier: Nullable(Type.String()),
        /** The speed a call starting now uses, and every speed its route offers. */
        speed: Type.Optional(voiceSpeedSchema),
        speeds: Type.Optional(Type.Array(voiceSpeedSchema, { maxItems: 3, uniqueItems: true })),
        /** Why a setting is currently ignored or unusable, in plain English. */
        notice: Nullable(Type.String()),
    }),
    /**
     * The accounts a call can use as its voice credential, each with the credential kind it
     * holds; an empty list means none is usable. Older daemons omit it.
     */
    accounts: Type.Optional(
        Type.Array(
            Type.Object({
                providerId: Type.String(),
                credential: Type.Union([
                    Type.Literal("codex_subscription"),
                    Type.Literal("openai_api_key"),
                ]),
                name: Type.Optional(Type.String()),
            }),
            { maxItems: 256 },
        ),
    ),
    /** The built-in voice model prompt; never persisted. */
    defaultSystemPrompt: Type.String(),
    systemPromptOverride: Nullable(Type.String()),
    effectiveSystemPrompt: Type.String(),
});
export type VoiceConfig = Static<typeof voiceConfigSchema>;

/** Omitted properties are unchanged; `null` removes the stored value. */
export const voiceConfigPatchSchema = Type.Object(
    {
        controller: Type.Optional(
            Type.Object(
                {
                    providerId: Type.Optional(
                        Nullable(Type.String({ minLength: 1, maxLength: 128, pattern: "\\S" })),
                    ),
                    modelId: Type.Optional(
                        Nullable(Type.String({ minLength: 1, maxLength: 256, pattern: "\\S" })),
                    ),
                    effort: Type.Optional(
                        Nullable(Type.String({ minLength: 1, maxLength: 32, pattern: "\\S" })),
                    ),
                    fastMode: Type.Optional(Nullable(Type.Boolean())),
                    speed: Type.Optional(Nullable(voiceSpeedSchema)),
                },
                { additionalProperties: false },
            ),
        ),
        systemPrompt: Type.Optional(
            Nullable(Type.String({ minLength: 1, maxLength: 32_768, pattern: "\\S" })),
        ),
    },
    { additionalProperties: false },
);
export type VoiceConfigPatch = Static<typeof voiceConfigPatchSchema>;

/** Peer-to-peer identity and transports. */
export const p2pConfigSchema = Type.Object({
    enableDirect: Type.Boolean(),
    enableIroh: Type.Boolean(),
    enableSsh: Type.Boolean(),
    exposeApi: Type.Boolean(),
    name: Type.String(),
    role: Type.String(),
});
export type P2pConfig = Static<typeof p2pConfigSchema>;

/** Permission policy that applies across every project. */
export const permissionsConfigSchema = Type.Object({
    /** Project-relative paths that mutations must not touch unattended. */
    protectedPaths: Type.Array(Type.String()),
});
export type PermissionsConfig = Static<typeof permissionsConfigSchema>;

/** One presence state the person can be in. */
export const presenceStateSchema = Type.Object({
    /** How long a question waits for an answer; `null` waits indefinitely. */
    answerWaitMs: Nullable(Type.Integer()),
    emoji: Type.String(),
    /** What the model is told about the person's availability. */
    prompt: Type.String(),
    title: Type.String(),
});
export type PresenceState = Static<typeof presenceStateSchema>;

/** The person's availability states and which one is current. */
export const presenceConfigSchema = Type.Object({
    current: Type.String(),
    fallback: Type.String(),
    states: Type.Record(Type.String(), presenceStateSchema),
});
export type PresenceConfig = Static<typeof presenceConfigSchema>;

/** One daemon-owned speed choice. A null ID clears the service tier. */
export const serviceTierOptionSchema = Type.Object({
    id: Nullable(serviceTierSchema),
    label: Type.String(),
});
export type ServiceTierOption = Static<typeof serviceTierOptionSchema>;

/** Everything a client needs to present a model, defined once. */
export const modelDefinitionSchema = Type.Object({
    /**
     * Measured conversation tokens at which the daemon compacts automatically, below
     * `contextWindow`. Absent from older daemons; `null` when the model has no curated threshold.
     * Clients showing remaining context count down to this value when present.
     */
    autoCompactWindow: Type.Optional(Nullable(Type.Integer({ minimum: 1 }))),
    /** Maximum measured conversation tokens accepted before provider inference must compact. */
    contextWindow: Nullable(Type.Integer({ minimum: 1 })),
    defaultEffort: effortSchema,
    efforts: Type.Array(effortSchema),
    name: Type.String(),
    /** Complete ordered speed menu, including the default choice; absent from older daemons. */
    serviceTierOptions: Type.Optional(Type.Array(serviceTierOptionSchema)),
    /** Empty when the model has no service tiers. */
    serviceTiers: Type.Array(serviceTierSchema),
});
export type ModelDefinition = Static<typeof modelDefinitionSchema>;

/**
 * A provider's reference to a model in the top-level catalog.
 *
 * A provider serving a model with narrower capabilities than the shared
 * definition overrides just those fields.
 */
export const providerModelReferenceSchema = Type.Object({
    defaultEffort: Type.Optional(effortSchema),
    efforts: Type.Optional(Type.Array(effortSchema)),
    enabled: Type.Boolean(),
    /**
     * Display-only: the account still serves the model, for agents already on it, but pickers and
     * new-subagent choices leave it out. Older daemons omit it; treat a missing value as `false`.
     */
    hidden: Type.Optional(Type.Boolean()),
    id: Type.String(),
    name: Type.Optional(Type.String()),
    /** Replaces the shared speed menu with this account/model's eligible choices. */
    serviceTierOptions: Type.Optional(Type.Array(serviceTierOptionSchema)),
    serviceTiers: Type.Optional(Type.Array(serviceTierSchema)),
});
export type ProviderModelReference = Static<typeof providerModelReferenceSchema>;

/** Pool strategies with understood behavior; unknown wire values are still readable. */
export const knownProviderPoolStrategySchema = Type.Literal("round_robin");
export type KnownProviderPoolStrategy = Static<typeof knownProviderPoolStrategySchema>;

/** The accounts a smart provider routes through. */
export const providerPoolSchema = Type.Object({
    /** The configured routing strategy, such as `"round_robin"`; extensible. */
    strategy: Type.String({ minLength: 1, maxLength: 64 }),
    /**
     * Provider IDs of the accounts the pool can route to, in configured failover order, hidden and
     * disabled accounts included. Join each to its own `providers` entry.
     */
    members: Type.Array(Type.String({ minLength: 1 })),
});
export type ProviderPool = Static<typeof providerPoolSchema>;

/** One configured inference provider and the models it serves. */
export const providerConfigSchema = Type.Object({
    /** Happy Cloud custom endpoints state their ownership and wire protocol. */
    scope: Type.Optional(Type.Union([Type.Literal("private"), Type.Literal("team")])),
    protocol: Type.Optional(Type.String()),
    /**
     * The tunnel endpoint a Happy Cloud custom provider goes through: the endpoint secret, and the
     * API's base path on the model server. Null or absent for any other provider.
     */
    tunnelRoute: Type.Optional(
        Type.Union([Type.Object({ secretId: Type.String(), path: Type.String() }), Type.Null()]),
    ),
    name: Type.Optional(Type.String({ minLength: 1, maxLength: 256, pattern: "\\S" })),
    /** Whether the account is on and may be routed to. It never includes `hidden`. */
    enabled: Type.Boolean(),
    /**
     * Display-only: omit this provider and its models from model pickers. Absent means false on
     * older daemons, which report hidden providers as disabled instead.
     */
    hidden: Type.Optional(Type.Boolean()),
    models: Type.Array(providerModelReferenceSchema),
    /** Present only for a smart provider; older daemons omit it. */
    pool: Type.Optional(providerPoolSchema),
    /**
     * Where a `codex`, `claude`, `grok`, or `antigravity` account's credential comes from and how
     * it can sign in, under Provider sign-in. Other accounts and older daemons omit it.
     */
    credential: Type.Optional(providerCredentialSchema),
    /**
     * Where the account is configured, under Provider accounts: `providers_toml` (the daemon-owned
     * `providers.toml`; only these can be removed with `DELETE /v0/providers/:providerId`),
     * `built_in` (a built-in account in any file, or a `[harnesses]` agent), `happy_toml` (left in
     * `happy.toml` because it could not be moved safely), or newer; treat an unknown value as an
     * account that cannot be removed. Older daemons omit it.
     */
    origin: Type.Optional(Type.String({ minLength: 1 })),
    /** The canonical provider key: `"claude"`, `"codex"`, `"grok"`, … */
    type: Type.String(),
});
export type ProviderConfig = Static<typeof providerConfigSchema>;

/** Daemon behavior toggles and tunables. */
export const daemonSettingsSchema = Type.Object({
    compactCompletedTurns: Type.Boolean(),
    completionChime: Type.Boolean(),
    inferenceMaxRetries: Type.Integer(),
    showReasoning: Type.Boolean(),
    showUsage: Type.Boolean(),
    toolResultRetentionDays: Type.Integer(),
});
export type DaemonSettings = Static<typeof daemonSettingsSchema>;

/** Terminal color assignments. */
export const themeConfigSchema = Type.Object({
    accent: Type.String(),
    brand: Type.String(),
    error: Type.String(),
    primary: Type.String(),
    secondary: Type.String(),
    success: Type.String(),
    warning: Type.String(),
});
export type ThemeConfig = Static<typeof themeConfigSchema>;

/** Workspace lifecycle configuration. */
export const workspaceConfigSchema = Type.Object({
    keepCopiesOnArchive: Type.Boolean(),
    keepWorktreesOnArchive: Type.Boolean(),
    protectedSync: Type.Array(Type.String()),
    setupCommands: Type.Array(Type.String()),
    /** Files copied into every new workspace. */
    sync: Type.Array(Type.String()),
});
export type WorkspaceConfig = Static<typeof workspaceConfigSchema>;

/** The daemon's effective configuration, with every secret removed. */
export const daemonConfigSchema = Type.Object({
    /** Only Happy Cloud servers with private endpoint routes advertise this. */
    privateCustomProviders: Type.Optional(Type.Boolean()),
    /** Only Happy Cloud servers whose custom providers may go through a tunnel advertise this. */
    tunnelProviders: Type.Optional(Type.Boolean()),
    /** Public endpoint shared by ordinary API and mobile clients. */
    api: Type.Optional(apiConfigSchema),
    /** Installation name and avatar. Absent on older compatible daemons. */
    node: Type.Optional(nodeConfigSchema),
    defaults: configDefaultsSchema,
    features: configFeaturesSchema,
    mcpServers: Type.Record(Type.String(), mcpServerConfigSchema),
    /** Every model the daemon knows, keyed by model ID. */
    models: Type.Record(Type.String(), modelDefinitionSchema),
    mobileConnector: Type.Optional(mobileConnectorConfigSchema),
    network: networkConfigSchema,
    p2p: p2pConfigSchema,
    permissions: permissionsConfigSchema,
    presence: presenceConfigSchema,
    providers: Type.Record(Type.String(), providerConfigSchema),
    settings: daemonSettingsSchema,
    theme: themeConfigSchema,
    /** Machine-level voice settings. Absent when the daemon does not support voice. */
    voice: Type.Optional(voiceConfigSchema),
    workspace: workspaceConfigSchema,
});
export type DaemonConfig = Static<typeof daemonConfigSchema>;

/** `GET /v0/config` */
export const configResponseSchema = Type.Object({ config: daemonConfigSchema });
export type ConfigResponse = Static<typeof configResponseSchema>;

/**
 * `PATCH /v0/config` — a runtime settings change.
 *
 * The specification validates the body against "the mutable subset" without
 * enumerating it, so the request admits a partial of any group and leaves the
 * daemon to refuse what it will not change at runtime.
 */
export const configPatchSchema = Type.Partial(
    Type.Object({
        api: apiConfigPatchSchema,
        defaults: Type.Partial(configDefaultsSchema),
        features: Type.Partial(configFeaturesSchema),
        network: Type.Partial(networkConfigSchema),
        mobileConnector: mobileConnectorConfigPatchSchema,
        node: nodeConfigPatchSchema,
        p2p: Type.Partial(p2pConfigSchema),
        permissions: Type.Partial(permissionsConfigSchema),
        providers: Type.Record(
            Type.String(),
            Type.Object({
                /** An explicit durable override which takes precedence over provider scans. */
                enabled: Type.Boolean(),
            }),
        ),
        settings: Type.Partial(daemonSettingsSchema),
        theme: Type.Partial(themeConfigSchema),
        voice: voiceConfigPatchSchema,
        workspace: Type.Partial(workspaceConfigSchema),
    }),
);
export type ConfigPatch = Static<typeof configPatchSchema>;

/** What local credential discovery found during this scan. */
export const providerCredentialStatusSchema = Type.Union([
    Type.Literal("available"),
    Type.Literal("missing"),
    Type.Literal("error"),
]);
export type ProviderCredentialStatus = Static<typeof providerCredentialStatusSchema>;

/** Why a provider has its current effective enabled state. */
export const providerEnablementSchema = Type.Union([
    Type.Literal("explicit"),
    Type.Literal("scan"),
    Type.Literal("default"),
]);
export type ProviderEnablement = Static<typeof providerEnablementSchema>;

/** One provider's result from the completed system credential scan. */
export const providerScanResultSchema = Type.Object({
    credentials: providerCredentialStatusSchema,
    enabled: Type.Boolean(),
    enablement: providerEnablementSchema,
    providerId: Type.String(),
    /** Whether this or an earlier scan found the provider configured. */
    remembered: Type.Boolean(),
});
export type ProviderScanResult = Static<typeof providerScanResultSchema>;

/** `POST /v0/providers/scan` */
export const providerScanResponseSchema = Type.Object({
    completedAt: timestampSchema,
    providers: Type.Array(providerScanResultSchema),
});
export type ProviderScanResponse = Static<typeof providerScanResponseSchema>;

/** The strength of a provider verification request. */
export const providerVerificationLevelSchema = Type.Union([
    Type.Literal("credentials"),
    Type.Literal("authentication"),
    Type.Literal("inference"),
]);
export type ProviderVerificationLevel = Static<typeof providerVerificationLevelSchema>;

/** `POST /v0/providers/:providerId/verify` */
export const providerVerificationRequestSchema = Type.Object({
    level: providerVerificationLevelSchema,
});
export type ProviderVerificationRequest = Static<typeof providerVerificationRequestSchema>;

/** Why a provider verification failed. Clients treat an unrecognized kind as `"unknown"`. */
export const providerVerificationFailureKindSchema = Type.Union([
    Type.Literal("credentials_missing"),
    Type.Literal("authentication"),
    Type.Literal("network"),
    Type.Literal("tls"),
    Type.Literal("timeout"),
    Type.Literal("model_unavailable"),
    Type.Literal("quota"),
    Type.Literal("provider_error"),
    Type.Literal("no_model"),
    /** The server answers, but refuses the notices Happy adds to a conversation. */
    Type.Literal("notices_refused"),
    /** Happy Cloud, for a model behind a Happy tunnel. */
    Type.Literal("tunnel_offline"),
    Type.Literal("tunnel_not_allowed"),
    Type.Literal("tunnel_upstream_unreachable"),
    Type.Literal("tunnel_upstream_tls"),
    Type.Literal("tunnel_unavailable"),
    Type.Literal("tunnel_route_unavailable"),
    Type.Literal("tunnel_route_refused"),
    Type.Literal("tunnel_redirect"),
    Type.Literal("tunnel_interrupted"),
    Type.Literal("unknown"),
]);
export type ProviderVerificationFailureKind = Static<typeof providerVerificationFailureKindSchema>;

/** A sanitized, actionable explanation of a failed verification; never carries credentials. */
export const providerVerificationFailureSchema = Type.Object({
    kind: providerVerificationFailureKindSchema,
    message: Type.String({ maxLength: 500, minLength: 1 }),
});
export type ProviderVerificationFailure = Static<typeof providerVerificationFailureSchema>;

/** The outcome of a completed provider verification. */
export const providerVerificationResponseSchema = Type.Object({
    checkedAt: timestampSchema,
    /** Present only when `status` is `"failed"`; older daemons omit it. */
    failure: Type.Optional(providerVerificationFailureSchema),
    /** The model used for inference verification; `null` for credential and auth-only checks. */
    modelId: Nullable(Type.String()),
    /** The check that actually ran after any authentication fallback. */
    performedLevel: providerVerificationLevelSchema,
    providerId: Type.String(),
    requestedLevel: providerVerificationLevelSchema,
    status: Type.Union([Type.Literal("passed"), Type.Literal("failed")]),
});
export type ProviderVerificationResponse = Static<typeof providerVerificationResponseSchema>;

/** `GET` and `PUT /v0/config/instructions` */
export const instructionsResponseSchema = Type.Object({ instructions: Type.String() });
export type InstructionsResponse = Static<typeof instructionsResponseSchema>;

/** `GET` and `PUT /v0/config/security` */
export const securityPolicyResponseSchema = Type.Object({ policy: Type.String() });
export type SecurityPolicyResponse = Static<typeof securityPolicyResponseSchema>;

/** `POST /v0/drain` */
export const drainResponseSchema = Type.Object({
    /** Always `true` once the daemon has published its sticky draining mode. */
    draining: Type.Literal(true),
    /** The daemon's process ID, so a later stop can confirm the same process exited. */
    pid: Type.Integer(),
    /** The drain the daemon recorded; the first drain decides it. Absent on older daemons. */
    drain: Type.Optional(daemonDrainSchema),
});
export type DrainResponse = Static<typeof drainResponseSchema>;

/** `POST /v0/shutdown` */
export const shutdownResponseSchema = Type.Object({
    /** The daemon's process ID, so the caller can confirm the process exited. */
    pid: Type.Integer(),
    shuttingDown: Type.Boolean(),
});
export type ShutdownResponse = Static<typeof shutdownResponseSchema>;

/** `POST /v0/debug/inspector` */
export const inspectorStartedResponseSchema = Type.Object({
    /** The devtools websocket URL a debugger attaches to. */
    inspectorUrl: Type.String(),
});
export type InspectorStartedResponse = Static<typeof inspectorStartedResponseSchema>;

/** `DELETE /v0/debug/inspector` */
export const inspectorStoppedResponseSchema = Type.Object({
    /** `false` when no inspector was running. */
    stopped: Type.Boolean(),
});
export type InspectorStoppedResponse = Static<typeof inspectorStoppedResponseSchema>;

/** `GET /v0/onboarding` */
export const onboardingStateSchema = Type.Object({
    /** Set explicitly when the person finished or dismissed onboarding. */
    completed: Type.Boolean(),
    steps: Type.Object({
        /** The profile has a name. */
        profile: Type.Object({ done: Type.Boolean() }),
        /** At least one project exists. */
        project: Type.Object({ done: Type.Boolean() }),
        /** At least one provider has working credentials. */
        providers: Type.Object({
            done: Type.Boolean(),
            signedIn: Type.Array(Type.String()),
        }),
    }),
});
export type OnboardingState = Static<typeof onboardingStateSchema>;

/** `POST /v0/onboarding/complete` */
export const onboardingCompletedResponseSchema = Type.Object({ completed: Type.Boolean() });
export type OnboardingCompletedResponse = Static<typeof onboardingCompletedResponseSchema>;
