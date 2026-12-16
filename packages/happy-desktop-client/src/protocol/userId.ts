import { Type } from "@sinclair/typebox";

/** An installation-local Happy user identity, never a WorkOS identity. */
export const userIdSchema = Type.String({
    minLength: 2,
    maxLength: 32,
    pattern: "^[a-z][a-z0-9]*$",
});

/**
 * A Happy Cloud external user: a person of another system, such as Telegram, that a plugin mirrors
 * as a user of their own. Never a team member.
 */
export const externalUserIdSchema = Type.String({
    minLength: 5,
    maxLength: 68,
    pattern: "^ext_[a-z0-9]{1,64}$",
});
