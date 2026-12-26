/**
 * The vault catalog of a Happy Cloud server, `/v0/vaults`: every vault the caller may read. Being
 * in a sidebar is the sidebar layout's, so a vault has no join or leave. A Happy Agent has no such
 * routes; it serves its vaults as Surfaces.
 */
import { type Static, Type } from "@sinclair/typebox";

import { eventCursorSchema, mutationIdSchema, resourceVersionSchema } from "./common.js";
import { surfaceSchema, updateSurfaceRequestSchema } from "./surfaces.js";

/** The old Surface record of type vault, without its type, its chat, and what only others have. */
export const vaultSchema = Type.Composite([
    Type.Omit(surfaceSchema, ["type", "chatAgentId", "target", "promptDocument"]),
    Type.Object({
        /** The vault's name in paths, `/vault/<slug>`. */
        slug: Type.Optional(Type.String({ minLength: 1 })),
        /** The organization's default vault. */
        defaultVault: Type.Optional(Type.Boolean()),
    }),
]);
export type Vault = Static<typeof vaultSchema>;

export const vaultListResponseSchema = Type.Object({
    cursor: eventCursorSchema,
    vaults: Type.Array(vaultSchema),
});
export type VaultListResponse = Static<typeof vaultListResponseSchema>;

export const vaultResponseSchema = Type.Object({ vault: vaultSchema });
export type VaultResponse = Static<typeof vaultResponseSchema>;

export const updateVaultRequestSchema = updateSurfaceRequestSchema;
export type UpdateVaultRequest = Static<typeof updateVaultRequestSchema>;

/** `vault.created`: the whole vault, without what is resolved for each reader. */
export const vaultCreatedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    vault: Type.Omit(vaultSchema, ["access", "policyVault"]),
});
export type VaultCreatedPayload = Static<typeof vaultCreatedPayloadSchema>;

/** `vault.updated`: only the changed fields, always with `updatedAt`. */
export const vaultUpdatedPayloadSchema = Type.Object({
    changes: Type.Object({
        image: Type.Optional(vaultSchema.properties.image),
        members: Type.Optional(vaultSchema.properties.members),
        name: Type.Optional(vaultSchema.properties.name),
        updatedAt: vaultSchema.properties.updatedAt,
    }),
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    vaultId: vaultSchema.properties.id,
    version: resourceVersionSchema,
});
export type VaultUpdatedPayload = Static<typeof vaultUpdatedPayloadSchema>;

/** `vault.removed`: the caller lost sight of the vault. */
export const vaultRemovedPayloadSchema = Type.Object({ vaultId: vaultSchema.properties.id });
export type VaultRemovedPayload = Static<typeof vaultRemovedPayloadSchema>;
