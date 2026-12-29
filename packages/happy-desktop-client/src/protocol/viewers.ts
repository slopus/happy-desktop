/**
 * Viewers: who is looking at an agent session, a Surface, or an artifact right now, and when each other person
 * was last there. Team mode only; standalone and older daemons answer `404`.
 */

import { type Static, Type } from "@sinclair/typebox";

import { timestampSchema } from "./common.js";
import { surfaceIdSchema } from "./surfaces.js";
import { userDeviceIdSchema, userDeviceKindSchema } from "./userEnvironment.js";
import { userIdSchema } from "./userId.js";

/**
 * An agent session by its agent ID, a Surface of any type by its Surface ID, or an artifact of any
 * type by its artifact ID; older daemons answer `artifact` like an unknown type. Agent IDs have
 * Agent Base's bounds: 2 to 32 lowercase letters and digits, opening with a letter. Other fields a
 * newer client sends are ignored.
 */
export const viewerTargetSchema = Type.Union([
    Type.Object({
        type: Type.Literal("agent"),
        id: Type.String({ minLength: 2, maxLength: 32, pattern: "^[a-z][a-z0-9]*$" }),
    }),
    Type.Object({
        type: Type.Literal("surface"),
        id: surfaceIdSchema,
        /** On Happy Cloud, in what the server says, when the target is a vault. */
        vaultId: Type.Optional(Type.String()),
    }),
    /** A vault, as a Happy Cloud server with `capabilities.vaultsApi` takes one. */
    Type.Object({ type: Type.Literal("vault"), id: surfaceIdSchema }),
    Type.Object({
        type: Type.Literal("artifact"),
        id: Type.String({ minLength: 2, maxLength: 96, pattern: "^[a-z][a-z0-9]+$" }),
    }),
]);
export type ViewerTarget = Static<typeof viewerTargetSchema>;

/**
 * A target of a type this daemon may not know, such as one a newer client views. Any object with a
 * string `type` other than the known ones and a string `id`; other fields are ignored.
 */
export const otherViewerTargetSchema = Type.Object({
    type: Type.Intersect([
        Type.String(),
        Type.Not(
            Type.Union([
                Type.Literal("agent"),
                Type.Literal("surface"),
                Type.Literal("vault"),
                Type.Literal("artifact"),
            ]),
        ),
    ]),
    id: Type.String(),
});
export type OtherViewerTarget = Static<typeof otherViewerTargetSchema>;

/** What a request may name: a known target, or another that is answered with no viewers. */
export const viewerRequestTargetSchema = Type.Union([viewerTargetSchema, otherViewerTargetSchema]);
export type ViewerRequestTarget = Static<typeof viewerRequestTargetSchema>;

/**
 * One other person and a target. `here` while any of their event streams views it; `lastSeenAt` is
 * the last moment they were here, the daemon's current time while they are.
 */
export const viewerSchema = Type.Object({
    userId: userIdSchema,
    here: Type.Boolean(),
    lastSeenAt: timestampSchema,
});
export type Viewer = Static<typeof viewerSchema>;

/**
 * Replaces everything one event stream views. `[]` means hidden, unfocused, idle, or closed. The
 * daemon also refuses two targets of any type with the same type and ID that differ only in ignored
 * fields, which `uniqueItems` cannot express.
 */
const putViewersTargetsSchema = Type.Array(viewerRequestTargetSchema, {
    maxItems: 8,
    uniqueItems: true,
});

/**
 * What one event stream views now, and optionally whether the person is at its device (`active`,
 * absent leaves it unchanged) and what kind of device it is. Send `active` and `deviceKind` only
 * when health reports `capabilities.viewersPresence`; other servers refuse them. `active: true`
 * needs `deviceKind`. `deviceId`, the ID `PUT /v0/environment` reports, makes that device the
 * person's last active one; send it only when health reports `capabilities.userLocation`.
 */
export const putViewersRequestSchema = Type.Union([
    Type.Object(
        {
            targets: putViewersTargetsSchema,
            active: Type.Optional(Type.Literal(false)),
            deviceKind: Type.Optional(userDeviceKindSchema),
        },
        { additionalProperties: false },
    ),
    Type.Object(
        {
            targets: putViewersTargetsSchema,
            active: Type.Literal(true),
            deviceKind: userDeviceKindSchema,
            deviceId: Type.Optional(userDeviceIdSchema),
        },
        { additionalProperties: false },
    ),
]);
export type PutViewersRequest = Static<typeof putViewersRequestSchema>;

/**
 * One requested target as it was sent, with here first, then newest `lastSeenAt`; the caller left
 * out; at most 50 people. A target of another type always has none.
 */
export const targetViewersSchema = Type.Object({
    target: viewerRequestTargetSchema,
    viewers: Type.Array(viewerSchema, { maxItems: 50 }),
});
export type TargetViewers = Static<typeof targetViewersSchema>;

/** One entry per requested target, in request order; an unreadable target has no viewers. */
export const putViewersResponseSchema = Type.Object({
    targets: Type.Array(targetViewersSchema, { maxItems: 8 }),
});
export type PutViewersResponse = Static<typeof putViewersResponseSchema>;

/** The data of a live `viewers.updated` frame: one person started or stopped being here. */
export const viewersUpdatedFrameSchema = Type.Object({
    target: viewerTargetSchema,
    viewer: viewerSchema,
});
export type ViewersUpdatedFrame = Static<typeof viewersUpdatedFrameSchema>;
