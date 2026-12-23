/**
 * Client tools: things an agent does in one of the person's own apps, such as opening a
 * conversation or starting a draft. The client declares its tools and runs them; the server lists
 * them to the model and routes each call to the one client it names. Only servers whose health says
 * `capabilities.clientTools` have them.
 */

import { type Static, Type } from "@sinclair/typebox";

import { cuid2Schema, timestampSchema } from "./common.js";
import { userDeviceIdSchema, userDeviceKindSchema } from "./userEnvironment.js";

/**
 * One running window or app process, made by the client and kept in memory for that window's life:
 * a reconnect keeps it and a reload makes another.
 */
export const clientToolClientIdSchema = Type.String({ pattern: "^[A-Za-z0-9._:-]{1,64}$" });
export type ClientToolClientId = Static<typeof clientToolClientIdSchema>;

export const clientToolPlatformSchema = Type.Union([
    Type.Literal("ios"),
    Type.Literal("android"),
    Type.Literal("macos"),
    Type.Literal("windows"),
    Type.Literal("linux"),
    Type.Literal("web"),
]);
export type ClientToolPlatform = Static<typeof clientToolPlatformSchema>;

/** `read` changes nothing, `view` only what is on screen, and `write` creates or changes something. */
export const clientToolEffectSchema = Type.Union([
    Type.Literal("read"),
    Type.Literal("view"),
    Type.Literal("write"),
]);
export type ClientToolEffect = Static<typeof clientToolEffectSchema>;

export const clientToolConfirmationSchema = Type.Union([
    Type.Literal("never"),
    Type.Literal("always"),
]);
export type ClientToolConfirmation = Static<typeof clientToolConfirmationSchema>;

export const clientToolSchema = Type.Object({
    name: Type.String({ pattern: "^[a-z][a-z0-9_]{0,63}$" }),
    /** Written for the model. */
    description: Type.String({ minLength: 1, maxLength: 1024 }),
    /**
     * A JSON Schema whose type is `object`, at most 8 KiB. Shared parts are written out in place:
     * `$ref`, look-around and back-references are refused.
     */
    inputSchema: Type.Object({ type: Type.Literal("object") }, { additionalProperties: true }),
    effect: clientToolEffectSchema,
    confirmation: clientToolConfirmationSchema,
    /** How long running it may take; 15,000 when absent. */
    timeoutMs: Type.Optional(Type.Integer({ minimum: 1_000, maximum: 120_000 })),
});
export type ClientTool = Static<typeof clientToolSchema>;

/** Replaces what one event stream registered. */
export const putClientToolsRequestSchema = Type.Object({
    clientId: clientToolClientIdSchema,
    /** The one sent to `PUT /v0/environment` and on messages. */
    deviceId: userDeviceIdSchema,
    deviceKind: userDeviceKindSchema,
    platform: clientToolPlatformSchema,
    name: Type.Optional(Type.String({ maxLength: 64 })),
    appVersion: Type.Optional(Type.String({ maxLength: 64 })),
    /** Whether the person is at this client now. */
    active: Type.Boolean(),
    /** At most 64 KiB in all. */
    tools: Type.Array(clientToolSchema, { maxItems: 64 }),
});
export type PutClientToolsRequest = Static<typeof putClientToolsRequestSchema>;

/** One call routed to this client. Limits are durations, so clocks need not agree. */
export const clientToolCallSchema = Type.Object({
    id: cuid2Schema,
    /** The conversation asking. */
    agentId: cuid2Schema,
    tool: Type.String(),
    /** Written by an agent: data, never the client's own words. */
    arguments: Type.Record(Type.String(), Type.Unknown()),
    /** The server's decision that the person is asked first. */
    confirm: Type.Boolean(),
    /** Whether the run was started by a message the person sent themselves. */
    attended: Type.Boolean(),
    confirmMs: Type.Number(),
    timeoutMs: Type.Number(),
    createdAt: timestampSchema,
});
export type ClientToolCall = Static<typeof clientToolCallSchema>;

/**
 * `calls` are this client's calls still open. Any PUT may return calls the client already has: it
 * ignores those, and sends its answer again for one it has already answered.
 */
export const putClientToolsResponseSchema = Type.Object({
    /** The short name the model uses for this client. */
    handle: Type.String(),
    calls: Type.Array(clientToolCallSchema),
});
export type PutClientToolsResponse = Static<typeof putClientToolsResponseSchema>;

export const clientToolCallStatusSchema = Type.Union([
    Type.Literal("received"),
    /** The person is being asked, or the call waits behind another prompt. */
    Type.Literal("confirming"),
    /** The licence to act, once this is answered `204`. */
    Type.Literal("running"),
]);
export type ClientToolCallStatus = Static<typeof clientToolCallStatusSchema>;

export const reportClientToolCallStatusRequestSchema = Type.Object({
    clientId: clientToolClientIdSchema,
    status: clientToolCallStatusSchema,
});
export type ReportClientToolCallStatusRequest = Static<
    typeof reportClientToolCallStatusRequestSchema
>;

/**
 * `completed` answers a running call, `denied` one that has not run, and `failed` any open call.
 * `result` is at most 64 KiB of JSON.
 */
export const answerClientToolCallRequestSchema = Type.Object({
    clientId: clientToolClientIdSchema,
    outcome: Type.Union([
        Type.Literal("completed"),
        Type.Literal("denied"),
        Type.Literal("failed"),
    ]),
    result: Type.Optional(Type.Unknown()),
    /** For the model. */
    error: Type.Optional(Type.String({ maxLength: 1024 })),
});
export type AnswerClientToolCallRequest = Static<typeof answerClientToolCallRequestSchema>;

/** The data of a live `client_tool.call` frame. */
export const clientToolCallFrameSchema = Type.Object({ call: clientToolCallSchema });
export type ClientToolCallFrame = Static<typeof clientToolCallFrameSchema>;

/** The data of a live `client_tool.cancel` frame. */
export const clientToolCancelFrameSchema = Type.Object({
    callId: cuid2Schema,
    reason: Type.Union([Type.Literal("timeout"), Type.Literal("aborted")]),
});
export type ClientToolCancelFrame = Static<typeof clientToolCancelFrameSchema>;

/** A live frame for this stream's client: no cursor, never replayed. */
export type ClientToolFrame =
    | { readonly type: "client_tool.call"; readonly data: ClientToolCallFrame }
    | { readonly type: "client_tool.cancel"; readonly data: ClientToolCancelFrame };
