/** The profile: one installation is one person, and this is what they said about themselves. */

import { type Static, Type } from "@sinclair/typebox";

import { mutationIdSchema, Nullable, resourceVersionSchema, timestampSchema } from "./common.js";
import { userIdSchema } from "./userId.js";

/** The photo's ThumbHash placeholder; the bytes come from `GET /v0/profile/photo`. */
export const profilePhotoSchema = Type.Object({ thumbhash: Type.String() });
export type ProfilePhoto = Static<typeof profilePhotoSchema>;

/** What a member says they are up to: at least one of an emoji and a line of text. */
export const userStatusSchema = Type.Object({
    /** Exactly one emoji. */
    emoji: Nullable(Type.String({ minLength: 1 })),
    /** One line, trimmed; empty when the emoji says it alone. */
    text: Type.String({ maxLength: 100 }),
    updatedAt: timestampSchema,
});
export type UserStatus = Static<typeof userStatusSchema>;

/** `PUT /v0/profile/status`; `DELETE` on the same path clears it. */
export const userStatusUpdateRequestSchema = Type.Object({
    emoji: Nullable(Type.String({ minLength: 1 })),
    text: Type.String({ maxLength: 100 }),
    /** Echoed verbatim in the events this mutation produces. */
    mutationId: Type.Optional(mutationIdSchema),
});
export type UserStatusUpdateRequest = Static<typeof userStatusUpdateRequestSchema>;

/** The answer to `PUT /v0/profile/status`. */
export const userStatusResponseSchema = Type.Object({ status: Nullable(userStatusSchema) });
export type UserStatusResponse = Static<typeof userStatusResponseSchema>;

/** The current person's profile; display fields start out `null`. */
export const profileSchema = Type.Object({
    email: Nullable(Type.String()),
    name: Nullable(Type.String()),
    photo: Nullable(profilePhotoSchema),
    /** Team mode: what the member does. Standalone and older daemons omit it. */
    role: Type.Optional(Nullable(Type.String())),
    /** Team mode: what the member follows. Standalone and older daemons omit it. */
    follows: Type.Optional(Nullable(Type.String())),
    /** What the member says they are up to, under `capabilities.userStatus`. */
    status: Type.Optional(Nullable(userStatusSchema)),
    /** Local authenticated team user ID, or null outside onboarded team mode. Absent on older daemons. */
    userId: Type.Optional(Nullable(userIdSchema)),
    updatedAt: timestampSchema,
    version: resourceVersionSchema,
});
export type Profile = Static<typeof profileSchema>;

/** `GET`, `PATCH /v0/profile`, and the photo routes all answer with this. */
export const profileResponseSchema = Type.Object({ profile: profileSchema });
export type ProfileResponse = Static<typeof profileResponseSchema>;

/** `PATCH /v0/profile` — any subset; a field set to `null` is cleared. */
export const profileUpdateRequestSchema = Type.Object({
    email: Type.Optional(Nullable(Type.String())),
    /** Echoed verbatim in the events this mutation produces. */
    mutationId: Type.Optional(mutationIdSchema),
    name: Type.Optional(Nullable(Type.String())),
    /** Team mode only; a standalone daemon refuses it. */
    role: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 64 }))),
    /** Team mode only; a standalone daemon refuses it. */
    follows: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 500 }))),
});
export type ProfileUpdateRequest = Static<typeof profileUpdateRequestSchema>;
