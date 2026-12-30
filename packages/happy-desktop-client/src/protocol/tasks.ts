/** Tasks: bot-like conversations for one piece of work, with an owner and per-person lists. */

import { type Static, Type } from "@sinclair/typebox";

import { agentSchema, taskAboutSchema } from "./agents.js";
import {
    computeSchema,
    cuid2Schema,
    entityAvatarSchema,
    mutationIdSchema,
    Nullable,
    resourceVersionSchema,
    timestampSchema,
    unreadCountSchema,
} from "./common.js";
import { userIdSchema } from "./userId.js";

/** A human display name: nonblank, bounded, and free of ASCII control characters. */
export const taskNameSchema = Type.String({
    maxLength: 256,
    minLength: 1,
    pattern: "^(?=.*\\S)[^\\x00-\\x1f\\x7f]+$",
});
export type TaskName = Static<typeof taskNameSchema>;

/** The immutable local folder name chosen when a task is created. */
export const taskFolderNameSchema = Type.String({
    maxLength: 64,
    minLength: 1,
    pattern: "^[a-z][a-z0-9_]{0,63}$",
});
export type TaskFolderName = Static<typeof taskFolderNameSchema>;

/** A task and its one independently versioned agent. Tasks have no order. */
export const taskSchema = Type.Object({
    /** What the task holds besides its conversation, once and for good. Happy Cloud only. */
    about: Type.Optional(Nullable(taskAboutSchema)),
    /** The task's one agent, embedded in full for list rendering. */
    agent: agentSchema,
    /**
     * The task's own picture, `null` for none; absent from servers without
     * `capabilities.entityAvatars`. Its bytes are served by `GET /v0/tasks/:taskId/avatar`.
     */
    avatar: Type.Optional(Nullable(entityAvatarSchema)),
    archivedAt: Nullable(timestampSchema),
    /**
     * When the archive began while the task's agent cleans up after itself, with `status`
     * `"archiving"`; `null` otherwise. Sent only by Happy Cloud.
     */
    archivingAt: Type.Optional(Nullable(timestampSchema)),
    /**
     * Whether the caller may archive and unarchive the task. Caller-relative: absent from
     * `task.created` events and from daemons older than task archival routes.
     */
    canArchive: Type.Optional(Type.Boolean()),
    /** Whether the caller may change its name and icon (`capabilities.entityCanEdit`). */
    canEdit: Type.Optional(Type.Boolean()),
    /** Mirrors the dedicated workspace's compute. */
    compute: computeSchema,
    createdAt: timestampSchema,
    /** The agent whose `create_task` call created the task. */
    creatorAgentId: Nullable(cuid2Schema),
    /**
     * A draft: made by its owner and not started. Only its owner sees it, and the first message
     * the owner sends publishes it. Absent from daemons without drafts.
     */
    draft: Type.Optional(Type.Boolean()),
    /** Immutable local snake_case folder name. */
    folderName: taskFolderNameSchema,
    id: cuid2Schema,
    name: taskNameSchema,
    /**
     * Only its owner can ever read it, for good once published. Its agents keep it out of shared
     * memory. Absent from servers without `capabilities.privateTasks`.
     */
    private: Type.Optional(Type.Boolean()),
    /**
     * The people a private document is shared with, by user ID, its owner not among them. They
     * read and write it as its owner does. Absent from servers without
     * `capabilities.privateDocumentShares`.
     */
    sharedWith: Type.Optional(Type.Array(userIdSchema)),
    /**
     * When a private task is deleted for good, in ms since the epoch; `null` without a timer.
     * Absent from servers without `capabilities.privateTasks`.
     */
    selfDestructAt: Type.Optional(Nullable(timestampSchema)),
    /**
     * A generated label of at most 10 UTF-16 code units, absent until generated, after a rename,
     * and on older compatible daemons. Clients fall back to `name`.
     */
    shortName: Type.Optional(taskNameSchema),
    /** The person the task belongs to; `null` in standalone mode or when nobody was identified. */
    ownerUserId: Nullable(userIdSchema),
    /**
     * When the owner left the task, taking it out of their own list; `null` while the owner is a
     * member. Absent from older daemons and daemons that do not track it.
     */
    ownerLeftAt: Type.Optional(Nullable(timestampSchema)),
    /**
     * `"archiving"`, sent only by Happy Cloud, is the window where the archive is decided and the
     * task's agent cleans up after itself; clients treat it as archived.
     */
    status: Type.Union([
        Type.Literal("active"),
        Type.Literal("archiving"),
        Type.Literal("archived"),
    ]),
    updatedAt: timestampSchema,
    version: resourceVersionSchema,
    /** The task's dedicated workspace, distinct from the task and agent IDs. */
    workspaceId: cuid2Schema,
});
export type Task = Static<typeof taskSchema>;

/**
 * What the member has not looked at in a task: `looped_in` by an agent, `mentioned` by a
 * teammate's message, or `new_messages`. The reason set may grow; clients treat an unknown reason
 * as plain unread.
 */
export const taskMembershipUnreadSchema = Type.Object({
    reason: Type.String({ minLength: 1, maxLength: 64 }),
    /** When it was first marked; later activity keeps it. */
    since: timestampSchema,
    /** The agent that looped the member in. */
    agentId: Type.Optional(cuid2Schema),
    /** The agent's one-sentence reason, shown to the member. */
    note: Type.Optional(Type.String({ minLength: 1, maxLength: 500 })),
    /** The teammate whose message mentioned the member. */
    userId: Type.Optional(userIdSchema),
    /**
     * Finished runs and other people's messages at or after `since`, derived and capped at 100.
     * Older daemons omit it.
     */
    count: Type.Optional(unreadCountSchema),
});
export type TaskMembershipUnread = Static<typeof taskMembershipUnreadSchema>;

/** One person's place in one task: joining puts the task in their own ordered list. */
export const taskMembershipSchema = Type.Object({
    joinedAt: timestampSchema,
    /** Set until the member reads the task; `null` when nothing is unread. Older daemons omit it. */
    unread: Type.Optional(Nullable(taskMembershipUnreadSchema)),
    /** An opaque sort key within this member's own list. */
    orderKey: Type.String(),
    taskId: cuid2Schema,
    /** The member, or `null` for the one person of a standalone installation. */
    userId: Nullable(userIdSchema),
});
export type TaskMembership = Static<typeof taskMembershipSchema>;

/** `GET /v0/tasks` query: every task, or only the caller's joined tasks in the caller's order. */
export const taskListScopeSchema = Type.Union([Type.Literal("all"), Type.Literal("joined")]);
export type TaskListScope = Static<typeof taskListScopeSchema>;

/** `GET /v0/tasks` — `memberships` is always every membership of the caller, in their order. */
export const taskListResponseSchema = Type.Object({
    memberships: Type.Array(taskMembershipSchema),
    tasks: Type.Array(taskSchema),
});
export type TaskListResponse = Static<typeof taskListResponseSchema>;

/** Every single-task route answers with the task and the caller's membership in it. */
export const taskResponseSchema = Type.Object({
    membership: Nullable(taskMembershipSchema),
    task: taskSchema,
});
export type TaskResponse = Static<typeof taskResponseSchema>;

/** `POST /v0/tasks` — a person creates a task, which they own and join. */
export const createTaskRequestSchema = Type.Object({
    /** Makes it with empty content of this kind. Happy Cloud only, of the kinds its config offers. */
    about: Type.Optional(Type.Object({ kind: Type.String({ minLength: 1 }) })),
    /** The workspace and agent IDs name the new task's own, not existing entities. */
    agentId: Type.Optional(cuid2Schema),
    /**
     * Makes a private, unstarted draft. A caller that already has an empty draft is answered
     * with that one instead.
     */
    draft: Type.Optional(Type.Boolean()),
    /** Omitted, the daemon derives a unique folder name from `name`, or from `task` without one. */
    folderName: Type.Optional(taskFolderNameSchema),
    /** The retry key: repeating it returns the existing task unchanged. */
    id: Type.Optional(cuid2Schema),
    mutationId: Type.Optional(mutationIdSchema),
    /** Omitted, the task is `New Task` until it names itself from its first message. */
    name: Type.Optional(taskNameSchema),
    /** Makes it private from the start. Servers with `capabilities.privateTasks`. */
    private: Type.Optional(Type.Boolean()),
    /** Deletes a private task this long after it is made. Servers with `capabilities.privateTasks`. */
    selfDestructAfterMs: Type.Optional(Type.Integer({ minimum: 1 })),
    workspaceId: Type.Optional(cuid2Schema),
});
export type CreateTaskRequest = Static<typeof createTaskRequestSchema>;

/** `PATCH /v0/tasks/:taskId` — requires `If-Match`; the folder name never changes. */
export const renameTaskRequestSchema = Type.Object({
    /** Explicitly forbidden even though request objects tolerate future additive fields. */
    folderName: Type.Optional(Type.Never()),
    mutationId: Type.Optional(mutationIdSchema),
    name: taskNameSchema,
});
export type RenameTaskRequest = Static<typeof renameTaskRequestSchema>;

/**
 * `PATCH /v0/tasks/:taskId` — the owner's privacy of a task, on servers with
 * `capabilities.privateTasks`. `private: true` is final once the task is published; `false` is
 * taken only while it is still an unpublished draft, and is otherwise refused `409
 * private_is_final`. `selfDestructAfterMs` sets a private task's timer from now, or clears it with
 * `null`.
 */
export const updateTaskPrivacyRequestSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    private: Type.Optional(Type.Boolean()),
    selfDestructAfterMs: Type.Optional(Nullable(Type.Integer({ minimum: 1 }))),
});
export type UpdateTaskPrivacyRequest = Static<typeof updateTaskPrivacyRequestSchema>;

/** `POST /v0/tasks/:taskId/join` */
export const joinTaskRequestSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
});
export type JoinTaskRequest = Static<typeof joinTaskRequestSchema>;

/** `POST /v0/tasks/:taskId/leave` */
export const leaveTaskRequestSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
});
export type LeaveTaskRequest = Static<typeof leaveTaskRequestSchema>;

/** `POST /v0/tasks/:taskId/reorder` — moves the task within the caller's own list only. */
export const reorderTaskRequestSchema = Type.Object({
    /** The joined task to place this one after, or `null` to move it first. */
    afterId: Nullable(cuid2Schema),
    mutationId: Type.Optional(mutationIdSchema),
});
export type ReorderTaskRequest = Static<typeof reorderTaskRequestSchema>;

/** `POST /v0/tasks/:taskId/archive` — requires `If-Match`; the owner or team owner only. */
export const archiveTaskRequestSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
});
export type ArchiveTaskRequest = Static<typeof archiveTaskRequestSchema>;

/** `POST /v0/tasks/:taskId/unarchive` — requires `If-Match`; the owner or team owner only. */
export const unarchiveTaskRequestSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
});
export type UnarchiveTaskRequest = Static<typeof unarchiveTaskRequestSchema>;
