/**
 * The GPT-Live request and resource shapes the host checks before it forwards
 * a window's call to Happy Agent, as the daemon's protocol defines them.
 * Provider credentials and wire events stay on the daemon.
 */
import { type Static, type TSchema, Type } from "@sinclair/typebox";

function Nullable<T extends TSchema>(schema: T) {
    return Type.Union([schema, Type.Null()]);
}
const mutationIdSchema = Type.String();
const resourceVersionSchema = Type.String();
/** Unix epoch milliseconds. */
const timestampSchema = Type.Integer();

const closed = { additionalProperties: false } as const;
const liveResourceIdSchema = Type.String({
    minLength: 2,
    maxLength: 32,
    pattern: "^[a-z][a-z0-9]*$",
});
const liveDesktopIdSchema = Type.String({
    minLength: 1,
    maxLength: 128,
    pattern: "^(?=.*\\S)[^\\u0000-\\u001f\\u007f-\\u009f]+$",
});
const liveContextRevisionSchema = Type.Integer({
    minimum: 1,
    maximum: Number.MAX_SAFE_INTEGER,
});
const name = Type.String({ maxLength: 256 });
const text = Type.String({ maxLength: 16_384 });
const connectionId = liveDesktopIdSchema;
const groupId = liveDesktopIdSchema;
const projectId = liveDesktopIdSchema;
const sessionId = liveDesktopIdSchema;

const liveSessionRefSchema = Type.Object({ connectionId, groupId, sessionId }, closed);

const liveProjectTargetSchema = Type.Object(
    { kind: Type.Literal("project"), connectionId, projectId, groupId },
    closed,
);
const liveWorkspaceTargetSchema = Type.Object(
    {
        kind: Type.Literal("workspace"),
        connectionId,
        projectId,
        groupId,
        workspaceId: liveDesktopIdSchema,
    },
    closed,
);
const liveSessionTargetSchema = Type.Object(
    { kind: Type.Literal("session"), connectionId, groupId, sessionId },
    closed,
);
const liveBotTargetSchema = Type.Object(
    { kind: Type.Literal("bot"), connectionId, groupId, sessionId, botId: liveDesktopIdSchema },
    closed,
);
/** A task's workspace is its group and its one agent is its session. Requires `appState`. */
const liveTaskTargetSchema = Type.Object(
    { kind: Type.Literal("task"), connectionId, groupId, sessionId, taskId: liveDesktopIdSchema },
    closed,
);
const liveDesktopTargetSchema = Type.Union([
    liveProjectTargetSchema,
    liveWorkspaceTargetSchema,
    liveSessionTargetSchema,
    liveBotTargetSchema,
    liveTaskTargetSchema,
]);

const liveFailureReasonSchema = Type.Union([
    Type.Literal("signIn"),
    Type.Literal("apiKey"),
    Type.Literal("forbidden"),
    Type.Literal("unsupported"),
    Type.Literal("usageExhausted"),
    Type.Literal("setupTimeout"),
    Type.Literal("readinessTimeout"),
    Type.Literal("connectionLost"),
    Type.Literal("controlLost"),
    Type.Literal("restart"),
]);

const liveDesktopCapabilitiesSchema = Type.Array(Type.String({ minLength: 1, maxLength: 64 }), {
    maxItems: 16,
    uniqueItems: true,
});

const liveDesktopSessionStatusSchema = Type.Union([
    Type.Literal("idle"),
    Type.Literal("running"),
    Type.Literal("awaitingInput"),
    Type.Literal("waiting"),
    Type.Literal("error"),
    Type.Literal("unknown"),
]);
const liveWorkspaceStatusSchema = Type.Union([
    Type.Literal("ready"),
    Type.Literal("preparing"),
    Type.Literal("error"),
    Type.Literal("unknown"),
]);
const livePublicTextSchema = Type.Object(
    {
        id: liveDesktopIdSchema,
        role: Type.Union([Type.Literal("user"), Type.Literal("assistant")]),
        text,
    },
    closed,
);
const publicMessages = Type.Array(livePublicTextSchema, { maxItems: 50 });

const liveDesktopContextSchema = Type.Object(
    {
        windowId: liveDesktopIdSchema,
        connections: Type.Array(
            Type.Object({ connectionId, name, online: Type.Boolean() }, closed),
            { maxItems: 100 },
        ),
        activeConnectionId: Type.Union([connectionId, Type.Null()]),
        activeTarget: Type.Union([liveDesktopTargetSchema, Type.Null()]),
        projects: Type.Array(Type.Object({ target: liveProjectTargetSchema, name }, closed), {
            maxItems: 100,
        }),
        workspaces: Type.Array(
            Type.Object(
                { target: liveWorkspaceTargetSchema, name, status: liveWorkspaceStatusSchema },
                closed,
            ),
            { maxItems: 100 },
        ),
        sessions: Type.Array(
            Type.Object(
                {
                    target: liveSessionRefSchema,
                    title: Type.Union([name, Type.Null()]),
                    status: liveDesktopSessionStatusSchema,
                },
                closed,
            ),
            { maxItems: 100 },
        ),
        bots: Type.Array(
            Type.Object(
                { target: liveBotTargetSchema, name, status: liveDesktopSessionStatusSchema },
                closed,
            ),
            { maxItems: 100 },
        ),
        activeSession: Type.Union([
            Type.Object(
                {
                    target: liveSessionRefSchema,
                    status: liveDesktopSessionStatusSchema,
                    messages: publicMessages,
                    composerHasDraft: Type.Boolean(),
                    writeRefusal: Type.Union([Type.String({ maxLength: 1024 }), Type.Null()]),
                },
                closed,
            ),
            Type.Null(),
        ]),
        truncated: Type.Boolean(),
    },
    closed,
);

/** Epoch milliseconds floored to the minute; the daemon formats it in the AppState time zone. */
const lastActivityAt = Type.Union([
    Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
    Type.Null(),
]);
const providerId = Type.String({ minLength: 1, maxLength: 128, pattern: "\\S" });
const modelId = Type.String({ minLength: 1, maxLength: 256, pattern: "\\S" });
const effort = Type.String({ minLength: 1, maxLength: 128 });
const liveAppStateSessionSchema = Type.Object(
    {
        target: liveSessionRefSchema,
        title: Type.Union([name, Type.Null()]),
        status: liveDesktopSessionStatusSchema,
        lastActivityAt,
    },
    closed,
);
const appStateSessions = Type.Array(liveAppStateSessionSchema, { maxItems: 100 });
const liveAppStateModelSchema = Type.Object(
    {
        providerId,
        providerName: name,
        modelId,
        name,
        efforts: Type.Array(effort, { maxItems: 16 }),
        defaultEffort: Type.Union([effort, Type.Null()]),
    },
    closed,
);
const liveAppStateServerSchema = Type.Object(
    {
        connectionId,
        name,
        kind: Type.Union([Type.Literal("local"), Type.Literal("remote")]),
        online: Type.Boolean(),
        catalog: Type.Union([
            Type.Literal("ready"),
            Type.Literal("loading"),
            Type.Literal("error"),
        ]),
        bots: Type.Array(
            Type.Object(
                {
                    target: liveBotTargetSchema,
                    name,
                    status: liveDesktopSessionStatusSchema,
                    lastActivityAt,
                },
                closed,
            ),
            { maxItems: 100 },
        ),
        tasks: Type.Array(
            Type.Object(
                {
                    target: liveTaskTargetSchema,
                    name,
                    status: liveDesktopSessionStatusSchema,
                    lastActivityAt,
                },
                closed,
            ),
            { maxItems: 100 },
        ),
        projects: Type.Array(
            Type.Object(
                {
                    target: liveProjectTargetSchema,
                    name,
                    sessions: appStateSessions,
                    workspaces: Type.Array(
                        Type.Object(
                            {
                                target: liveWorkspaceTargetSchema,
                                name,
                                status: liveWorkspaceStatusSchema,
                                sessions: appStateSessions,
                            },
                            closed,
                        ),
                        { maxItems: 100 },
                    ),
                },
                closed,
            ),
            { maxItems: 100 },
        ),
        models: Type.Array(liveAppStateModelSchema, { maxItems: 200 }),
    },
    closed,
);

/** The whole visible sidebar in canonical order, plus the focused conversation. */
const liveAppStateSchema = Type.Object(
    {
        timeZone: Type.String({
            minLength: 1,
            maxLength: 64,
            pattern: "^[^\\u0000-\\u001f\\u007f-\\u009f]+$",
        }),
        servers: Type.Array(liveAppStateServerSchema, { maxItems: 32 }),
        focused: Type.Union([
            Type.Object(
                {
                    target: liveDesktopTargetSchema,
                    title: Type.Union([name, Type.Null()]),
                    latestMessage: Type.Union([
                        Type.Object(
                            {
                                state: Type.Literal("loaded"),
                                role: Type.Union([Type.Literal("user"), Type.Literal("assistant")]),
                                text,
                                truncated: Type.Boolean(),
                            },
                            closed,
                        ),
                        Type.Object({ state: Type.Literal("empty") }, closed),
                        Type.Object({ state: Type.Literal("notLoaded") }, closed),
                    ]),
                },
                closed,
            ),
            Type.Null(),
        ]),
        truncated: Type.Boolean(),
    },
    closed,
);

const liveCredentialSchema = Type.Object({
    type: Type.Union([Type.Literal("codex_subscription"), Type.Literal("openai_api_key")]),
    providerId: Type.String({ minLength: 1, maxLength: 128, pattern: "\\S" }),
});

/** Request selection is closed; resource responses remain forward-compatible. */
const liveCredentialRequestSchema = Type.Object(liveCredentialSchema.properties, {
    additionalProperties: false,
});

const liveSessionStatusSchema = Type.Union([
    Type.Literal("starting"),
    Type.Literal("active"),
    Type.Literal("closing"),
    Type.Literal("closed"),
    Type.Literal("failed"),
]);

const liveSessionUsageSchema = Type.Union([
    Type.Object({ seconds: Nullable(Type.Number({ minimum: 0 })), final: Type.Literal(false) }),
    Type.Object({ seconds: Type.Number({ minimum: 0 }), final: Type.Literal(true) }),
]);

export const liveSessionSchema = Type.Object({
    id: liveResourceIdSchema,
    windowId: liveDesktopIdSchema,
    credential: liveCredentialSchema,
    contextRevision: liveContextRevisionSchema,
    status: liveSessionStatusSchema,
    usage: liveSessionUsageSchema,
    error: Nullable(Type.String()),
    failureReason: Type.Optional(Nullable(liveFailureReasonSchema)),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
    endedAt: Nullable(timestampSchema),
    version: resourceVersionSchema,
});
export type LiveSession = Static<typeof liveSessionSchema>;

/** Creation is a single attempt; the host never retries it. */
export const createLiveSessionRequestSchema = Type.Object(
    {
        mutationId: Type.Optional(mutationIdSchema),
        id: Type.Optional(liveResourceIdSchema),
        windowId: liveDesktopIdSchema,
        sdp: Type.String({ minLength: 1, maxLength: 65_536, pattern: "\\S" }),
        credential: liveCredentialRequestSchema,
        contextRevision: liveContextRevisionSchema,
        context: liveDesktopContextSchema,
        /** Capability names the desktop implements; send only when health advertises them. */
        desktopCapabilities: Type.Optional(liveDesktopCapabilitiesSchema),
        /** The initial Desktop AppState; valid only with the `appState` capability. */
        appState: Type.Optional(liveAppStateSchema),
        /** The desktop's connection ID for this daemon; valid only with `agentTargets`. */
        localConnectionId: Type.Optional(liveDesktopIdSchema),
    },
    { additionalProperties: false },
);
export type CreateLiveSessionRequest = Static<typeof createLiveSessionRequestSchema>;

/** SDP is returned only by creation, never by status reads or journal events. */
export interface CreateLiveSessionResponse {
    readonly session: LiveSession;
    readonly transport: { readonly type: "webrtc"; readonly sdp: string };
}

export interface LiveSessionResponse {
    readonly session: LiveSession;
}

export const closeLiveSessionRequestSchema = Type.Object(
    {
        mutationId: Type.Optional(mutationIdSchema),
    },
    { additionalProperties: false },
);
export type CloseLiveSessionRequest = Static<typeof closeLiveSessionRequestSchema>;
