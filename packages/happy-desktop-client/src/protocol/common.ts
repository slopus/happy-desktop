/**
 * The small values every chapter of the API shares.
 *
 * Shared wire values are declared as TypeBox schemas with their TypeScript
 * types derived through `Static`, so one declaration serves as the compile-time
 * contract and as the schema a consumer that wants runtime validation checks
 * against. The client itself does not validate responses; see
 * `HappyAgentClient`.
 *
 * Objects are deliberately not `additionalProperties: false`: the
 * specification says its shapes grow, and a client must keep working when a
 * newer daemon adds a field it has never heard of.
 */

import { type Static, type TSchema, Type } from "@sinclair/typebox";

/** A value that may be absent by being explicitly `null`. */
export function Nullable<T extends TSchema>(schema: T) {
    return Type.Union([schema, Type.Null()]);
}

/**
 * A picture a person or agent put on a task, a Happy Space, or a channel, uploaded or built in. Its bytes are served by
 * the entity's own `/avatar` route; the ThumbHash stands in until they arrive.
 */
export const entityAvatarSchema = Type.Union([
    Type.Object({
        kind: Type.Literal("image"),
        source: Type.Union([Type.Literal("user"), Type.Literal("generated")]),
        thumbhash: Type.String(),
    }),
    /**
     * One of the server's built-in icons (`GET /v0/entity-icons`) in one colour, on a server that
     * says `capabilities.entityIcons`. The server renders it and serves its square PNG from the
     * same `/avatar` route (`?size=N`, `&theme=dark` for `darkColor`); the name and colour say
     * what the picker had chosen.
     */
    Type.Object({
        kind: Type.Literal("icon"),
        source: Type.Literal("catalog"),
        name: Type.String(),
        /** Lower-case `#rrggbb`. */
        color: Type.String(),
        /** The colour's tone for a dark theme; absent from older servers. */
        darkColor: Type.Optional(Type.String()),
        thumbhash: Type.String(),
    }),
    /** An icon of its own artwork, which an agent drew, in one colour; it has no catalog name. */
    Type.Object({
        kind: Type.Literal("icon"),
        source: Type.Literal("custom"),
        /** Lower-case `#rrggbb`. */
        color: Type.String(),
        darkColor: Type.Optional(Type.String()),
        thumbhash: Type.String(),
    }),
    /** A full-colour built-in icon (`capabilities.entityArt`). */
    Type.Object({ kind: Type.Literal("art"), name: Type.String(), thumbhash: Type.String() }),
    /** One emoji, which the app draws as text; it has no picture (`capabilities.entityEmoji`). */
    Type.Object({ kind: Type.Literal("emoji"), emoji: Type.String() }),
]);
export type EntityAvatar = Static<typeof entityAvatarSchema>;

/**
 * A `PUT …/avatar` JSON body: a built-in tinted icon in a colour, a colour that re-tints the
 * custom icon worn, a full-colour icon (`capabilities.entityArt`), or an emoji
 * (`capabilities.entityEmoji`).
 */
export type EntityIconSet =
    | { readonly kind: "icon"; readonly name: string; readonly color: string }
    | { readonly kind: "icon"; readonly color: string }
    | { readonly kind: "art"; readonly name: string }
    | { readonly kind: "emoji"; readonly emoji: string };

/** A CUID2 identifier: opaque, URL-safe, and never ordered by the client. */
export const cuid2Schema = Type.String();
export type Cuid2 = Static<typeof cuid2Schema>;

/** An installation's identity from health, used by instance links: a 24-character CUID2. */
export const instanceIdSchema = Type.String({ pattern: "^[a-z][a-z0-9]{23}$" });
export type InstanceId = Static<typeof instanceIdSchema>;

/** A UUIDv7 position in the event journal; greater means newer. */
export const eventCursorSchema = Type.String();
export type EventCursor = Static<typeof eventCursorSchema>;

/** A UUIDv7 resource version, minted at the moment the resource changed. */
export const resourceVersionSchema = Type.String();
export type ResourceVersion = Static<typeof resourceVersionSchema>;

/** Unix epoch milliseconds. */
export const timestampSchema = Type.Integer();
export type Timestamp = Static<typeof timestampSchema>;

/** A derived unread count; the daemon stops counting at 100, which clients show as "99+". */
export const unreadCountSchema = Type.Integer({ minimum: 0, maximum: 100 });
export type UnreadCount = Static<typeof unreadCountSchema>;

/** The opaque echo a client attaches to a mutation to recognize its own change. */
export const mutationIdSchema = Type.String();
export type MutationId = Static<typeof mutationIdSchema>;

/**
 * An effort level, named by the config catalog (`"medium"`, `"xhigh"`, …).
 *
 * The catalog is data the daemon serves rather than a fixed set, so the values
 * a model allows are read from its definition in `GET /v0/config`.
 */
export const effortSchema = Type.String();
export type Effort = Static<typeof effortSchema>;

/** A service tier, named by the config catalog. */
export const serviceTierSchema = Type.String();
export type ServiceTier = Static<typeof serviceTierSchema>;

/**
 * How much a run is allowed to do without asking, as the wire carries it.
 *
 * The modes are `"auto"` and `"full_access"`. Read only and Workspace write were removed: a daemon
 * never returns them and runs them as Auto when an older client sends them. Stored messages,
 * drafts, and older daemons may still name them, so this schema keeps reading them; pass a value
 * through {@link normalizePermissionMode} before showing or sending it.
 */
export const permissionModeSchema = Type.Union([
    Type.Literal("read_only"),
    Type.Literal("workspace_write"),
    Type.Literal("auto"),
    Type.Literal("full_access"),
]);
export type PermissionMode = Static<typeof permissionModeSchema>;

/** The permission modes a client offers and sends. */
export const permissionModeChoiceSchema = Type.Union([
    Type.Literal("auto"),
    Type.Literal("full_access"),
]);
export type PermissionModeChoice = Static<typeof permissionModeChoiceSchema>;

/**
 * The mode a value read from the wire or from storage runs as: Full access stays Full access, and
 * the removed `"read_only"` and `"workspace_write"`, like anything else, run as Auto.
 */
export function normalizePermissionMode(value: unknown): PermissionModeChoice {
    return value === "full_access" ? "full_access" : "auto";
}

/** Installation-local identity observed from the credential actually used, never a token. */
export const messageAccountSchema = Type.Object({
    id: Type.String({ minLength: 1, maxLength: 256 }),
    label: Type.Optional(Type.String({ minLength: 1, maxLength: 256 })),
});
export type MessageAccount = Static<typeof messageAccountSchema>;

/** The model selection and permission mode a message runs with. */
export const messageModeSchema = Type.Object({
    /** Requested route in composer/user modes; actual concrete route in execution snapshots. */
    providerId: Type.String(),
    /** Output-only canonical family captured at execution, not today's provider catalog. */
    providerType: Type.Optional(Type.String({ minLength: 1, maxLength: 128 })),
    /** Only in configuration/error execution snapshots; absent from requested/user modes. */
    account: Type.Optional(Nullable(messageAccountSchema)),
    modelId: Type.String(),
    effort: effortSchema,
    /** `null` means the provider's default tier. */
    serviceTier: Nullable(serviceTierSchema),
    permissionMode: permissionModeSchema,
});
export type MessageMode = Static<typeof messageModeSchema>;

/** A folder on this machine. */
export const hostComputeSchema = Type.Object({
    path: Type.String(),
    type: Type.Literal("host"),
});
export type HostCompute = Static<typeof hostComputeSchema>;

/** A configured runner's ID; the same rule as remote connection IDs. */
export const runnerIdSchema = Type.String({
    pattern: "^[a-z][a-z0-9_-]{0,63}$",
});
export type RunnerId = Static<typeof runnerIdSchema>;

/** A container the daemon runs work in. */
export const dockerComputeSchema = Type.Object({
    image: Type.String(),
    /** The workspace folder, mounted at the same place in the container. Absent on older daemons. */
    path: Type.Optional(Type.String()),
    /** The runner holding the folder; absent when it is on the daemon's machine. */
    runnerId: Type.Optional(runnerIdSchema),
    type: Type.Literal("docker"),
});
export type DockerCompute = Static<typeof dockerComputeSchema>;

/** A folder on a runner, with `path` in the runner's own filesystem. */
export const runnerComputeSchema = Type.Object({
    /** `null` for the home project until its runner has first connected. */
    path: Nullable(Type.String()),
    runnerId: runnerIdSchema,
    type: Type.Literal("runner"),
});
export type RunnerCompute = Static<typeof runnerComputeSchema>;

/** Where files live and where work on them executes. */
export const computeSchema = Type.Union([
    hostComputeSchema,
    dockerComputeSchema,
    runnerComputeSchema,
]);
export type Compute = Static<typeof computeSchema>;

/** A compute chosen before anything runs, so it carries no addressing yet. */
export const computeSelectionSchema = Type.Union([
    Type.Object({ type: Type.Literal("host") }),
    Type.Object({
        image: Type.String(),
        /** Equal to the project's runner when present. */
        runnerId: Type.Optional(runnerIdSchema),
        type: Type.Literal("docker"),
    }),
    Type.Object({ runnerId: runnerIdSchema, type: Type.Literal("runner") }),
]);
export type ComputeSelection = Static<typeof computeSelectionSchema>;

/** How far a project or workspace got through its setup. */
export const initializationStateSchema = Type.Object({
    /** How many setup runs have been attempted. */
    attempt: Type.Integer(),
    /** A human-readable message when setup failed. */
    error: Nullable(Type.String()),
    status: Type.Union([
        Type.Literal("initializing"),
        Type.Literal("ready"),
        Type.Literal("failed"),
    ]),
});
export type InitializationState = Static<typeof initializationStateSchema>;

/** Where a repository stands, as reported on projects, workspaces, and git state. */
export const gitSummarySchema = Type.Object({
    ahead: Type.Integer(),
    behind: Type.Integer(),
    /** The current branch; absent or `null` on a detached HEAD. */
    branch: Type.Optional(Nullable(Type.String())),
    detached: Type.Boolean(),
    head: Type.String(),
    upstream: Nullable(Type.String()),
});
export type GitSummary = Static<typeof gitSummarySchema>;
