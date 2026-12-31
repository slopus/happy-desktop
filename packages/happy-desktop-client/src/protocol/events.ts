/**
 * Events: everything that changes on the daemon, announced on one journal.
 *
 * A client opens with REST snapshots and follows events to stay current. The
 * journal is a bounded window: a cursor that fell out of it cannot be replayed,
 * and the daemon says so rather than silently skipping what was lost.
 */

import { type Static, Type } from "@sinclair/typebox";

import {
    cuid2Schema,
    entityAvatarSchema,
    type Cuid2,
    type EventCursor,
    type ResourceVersion,
    type Timestamp,
    mutationIdSchema,
    resourceVersionSchema,
    timestampSchema,
} from "./common.js";
import type { Agent, AgentDraftSnapshot, AgentProfile } from "./agents.js";
import { clusterSecretGrantTargetSchema } from "./clusterSecrets.js";
import type { DaemonDrain } from "./daemon.js";
import {
    artifactAuthorSchema,
    artifactBackgroundSchema,
    artifactImageSchema,
    artifactCoverSchema,
    artifactDisplaySchema,
    artifactFileSchema,
    artifactLiveSchema,
    artifactSha256Schema,
    artifactSchema,
    artifactSourceSchema,
    artifactSummarySchema,
    artifactTitleSchema,
} from "./artifacts.js";
import { botSchema } from "./bots.js";
import type { Cloud } from "./cloud.js";
import type { GitState } from "./git.js";
import type { HappyIntegration } from "./integrations.js";
import type { Message, Run } from "./messages.js";
import type { ProviderCliUpdatedPayload } from "./providerClis.js";
import type { ProviderSignInUpdatedPayload } from "./providerSignIn.js";
import type {
    FeedHighlightsUpdatedPayload,
    FeedItemCreatedPayload,
    FeedItemRemovedPayload,
    FeedItemUpdatedPayload,
    FeedUnreadUpdatedPayload,
} from "./feed.js";
import type { BackgroundProcess } from "./processes.js";
import type { Profile } from "./profile.js";
import type { Project } from "./projects.js";
import type { Question } from "./questions.js";
import {
    secretAttachmentSchema,
    secretDescriptionSchema,
    secretEnvironmentVariableNameSchema,
    secretSchema,
} from "./secrets.js";
import { taskMembershipSchema, taskSchema } from "./tasks.js";
import type { ClientToolFrame } from "./clientTools.js";
import type { ViewersUpdatedFrame } from "./viewers.js";
import {
    surfaceIdSchema,
    surfaceOrderKeySchema,
    surfaceSchema,
    surfaceDocumentSchema,
    calendarEventSchema,
    calendarEventLocationSchema,
    calendarEventNotesSchema,
    calendarEventStatusSchema,
    calendarEventTitleSchema,
    calendarRecurrenceSchema,
    calendarTimingSchema,
    surfaceMessageSchema,
    surfaceMessageStatusSchema,
    surfaceMessageTextSchema,
    todoSchema,
    todoTextSchema,
    type SurfaceDocumentLiveFrame,
} from "./surfaces.js";
import type {
    VaultCreatedPayload,
    VaultRemovedPayload,
    VaultUpdatedPayload,
} from "./vaultCatalog.js";
import { Nullable } from "./common.js";
import {
    vaultArtifactSummarySchema,
    vaultActorSchema,
    vaultFolderRoleSchema,
    vaultFileSchema,
    vaultFolderSchema,
    vaultNameSchema,
    vaultReferenceFields,
} from "./vaults.js";
import { vaultRetentionSchema } from "./vaultRetention.js";
import type { Terminal } from "./terminals.js";
import { providerAccountUsageSnapshotSchema, type AgentContextUsage } from "./usage.js";
import type { Workspace } from "./workspaces.js";
import { userDeviceEnvironmentSchema } from "./userEnvironment.js";
import { storedUserSettingSchema } from "./userSettings.js";
import { mobileConnectorSchema } from "./mobileConnector.js";
import type { SlashCommand } from "./slashCommands.js";
import { connectionListResponseSchema } from "./connections.js";
import { runnerListResponseSchema } from "./runners.js";
import type { SkillsUpdatedPayload } from "./skills.js";
import type { PluginsUpdatedPayload } from "./plugins.js";
import type { WorkspaceServiceCreatedPayload, WorkspaceServiceUpdatedPayload } from "./services.js";
import type { LiveSessionCreatedPayload, LiveSessionUpdatedPayload } from "./live.js";
import type {
    WorkspaceBridgeCapabilitiesUpdatedPayload,
    WorkspaceBridgeCreatedPayload,
    WorkspaceBridgeUpdatedPayload,
} from "./bridges.js";

/**
 * What every `*.updated` payload carries beside the resource's own ID.
 *
 * A client whose cached `version` equals `previousVersion` merges `changes` and
 * adopts the new version; when they differ its copy is dirty and it refetches
 * that one resource.
 */
export interface ResourceUpdate<TResource> {
    /** The resource's version before this change. */
    previousVersion: ResourceVersion;
    /** Its version after. */
    version: ResourceVersion;
    /** Only the fields that changed; `updatedAt` is always among them. */
    changes: Partial<TResource>;
    /** Echoed when the mutation behind this change supplied one. */
    mutationId?: string;
}

/** What every mutation-caused payload may carry. */
export interface MutationEcho {
    mutationId?: string;
}

/** This daemon process entered its sticky read-only drain phase. */
export interface DaemonDrainingPayload {
    daemonId: Cuid2;
    draining: true;
    /** Whether the process will be restarted or stay stopped. Absent on older daemons. */
    drain?: DaemonDrain;
}

export type ProjectCreatedPayload = MutationEcho & { project: Project };
export type ProjectUpdatedPayload = ResourceUpdate<Project> & { projectId: Cuid2 };

export type WorkspaceCreatedPayload = MutationEcho & { workspace: Workspace };
export type WorkspaceUpdatedPayload = ResourceUpdate<Workspace> & { workspaceId: Cuid2 };

/**
 * An admin bot deleted a project for good, protocol 33 or newer. Clients drop it, and every
 * workspace and agent it names arrives with its own removal.
 */
export const projectRemovedPayloadSchema = Type.Object({
    previousVersion: resourceVersionSchema,
    projectId: cuid2Schema,
});
export type ProjectRemovedPayload = Static<typeof projectRemovedPayloadSchema>;

/** An admin bot deleted a workspace for good, protocol 33 or newer. */
export const workspaceRemovedPayloadSchema = Type.Object({
    previousVersion: resourceVersionSchema,
    workspaceId: cuid2Schema,
});
export type WorkspaceRemovedPayload = Static<typeof workspaceRemovedPayloadSchema>;

/** A global secret entered the catalog; values are absent by construction. */
export const secretCreatedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    secret: secretSchema,
});
export type SecretCreatedPayload = Static<typeof secretCreatedPayloadSchema>;

/** The safe fields that may appear in a version-chained secret update. */
export const secretUpdatedChangesSchema = Type.Object({
    availableToAgents: Type.Optional(Type.Boolean()),
    description: Type.Optional(secretDescriptionSchema),
    environment: Type.Optional(Type.Never()),
    environmentVariables: Type.Optional(
        Type.Array(secretEnvironmentVariableNameSchema, { maxItems: 256, uniqueItems: true }),
    ),
    updatedAt: timestampSchema,
    values: Type.Optional(Type.Never()),
});
export type SecretUpdatedChanges = Static<typeof secretUpdatedChangesSchema>;

/** A version-chained metadata change or value-only rotation. */
export const secretUpdatedPayloadSchema = Type.Object({
    changes: secretUpdatedChangesSchema,
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    secretId: cuid2Schema,
    version: resourceVersionSchema,
});
export type SecretUpdatedPayload = Static<typeof secretUpdatedPayloadSchema>;

/** One direct project, workspace, or agent grant was created. */
export const secretAttachedPayloadSchema = Type.Object({
    attachment: secretAttachmentSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type SecretAttachedPayload = Static<typeof secretAttachedPayloadSchema>;

/** One direct grant was removed. */
export const secretDetachedPayloadSchema = secretAttachedPayloadSchema;
export type SecretDetachedPayload = Static<typeof secretDetachedPayloadSchema>;

/** A user deleted one secret, or its owning feature retired it, together with all its grants. */
export const secretRemovedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    secretId: cuid2Schema,
});
export type SecretRemovedPayload = Static<typeof secretRemovedPayloadSchema>;

/** A member created their own cluster secret; only that member receives it. */
export const clusterSecretCreatedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    secretId: cuid2Schema,
    version: resourceVersionSchema,
});
export type ClusterSecretCreatedPayload = Static<typeof clusterSecretCreatedPayloadSchema>;

/** A member's own cluster secret changed; read it again for the new metadata. */
export const clusterSecretUpdatedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    secretId: cuid2Schema,
    version: resourceVersionSchema,
});
export type ClusterSecretUpdatedPayload = Static<typeof clusterSecretUpdatedPayloadSchema>;

/** A member's own cluster secret was granted to one agent or workspace. */
export const clusterSecretAttachedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    secretId: cuid2Schema,
    target: clusterSecretGrantTargetSchema,
    version: resourceVersionSchema,
});
export type ClusterSecretAttachedPayload = Static<typeof clusterSecretAttachedPayloadSchema>;

/** A member's own cluster secret's grant was revoked. */
export const clusterSecretDetachedPayloadSchema = clusterSecretAttachedPayloadSchema;
export type ClusterSecretDetachedPayload = Static<typeof clusterSecretDetachedPayloadSchema>;

/** A member's own cluster secret was deleted, by them or by a manager. */
export const clusterSecretRemovedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    /** `expired` when the cluster removed an expired secret; clusters from before expiry omit it. */
    reason: Type.Optional(Type.Literal("expired")),
    secretId: cuid2Schema,
});
export type ClusterSecretRemovedPayload = Static<typeof clusterSecretRemovedPayloadSchema>;

/** A team or agent secret changed. It names no secret, so a hidden one never leaks; read again. */
export const clusterSecretsChangedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
});
export type ClusterSecretsChangedPayload = Static<typeof clusterSecretsChangedPayloadSchema>;

/** A bot was created together with its dedicated workspace and one agent. */
export const botCreatedPayloadSchema = Type.Object({
    bot: botSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type BotCreatedPayload = Static<typeof botCreatedPayloadSchema>;

/** A version-chained change to a bot's own fields. */
export const botUpdatedPayloadSchema = Type.Object({
    botId: cuid2Schema,
    changes: Type.Partial(botSchema),
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    version: resourceVersionSchema,
});
export type BotUpdatedPayload = Static<typeof botUpdatedPayloadSchema>;

/** An admin bot deleted a bot for good, protocol 33 or newer. */
export const botRemovedPayloadSchema = Type.Object({
    botId: cuid2Schema,
    previousVersion: resourceVersionSchema,
});
export type BotRemovedPayload = Static<typeof botRemovedPayloadSchema>;

/** A task was created together with its dedicated workspace and one agent. */
export const taskCreatedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    task: taskSchema,
});
export type TaskCreatedPayload = Static<typeof taskCreatedPayloadSchema>;

/** A version-chained change to a task's own fields. */
export const taskUpdatedPayloadSchema = Type.Object({
    changes: Type.Partial(taskSchema),
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    taskId: cuid2Schema,
    version: resourceVersionSchema,
});
export type TaskUpdatedPayload = Static<typeof taskUpdatedPayloadSchema>;

/** An admin bot deleted a task for good, protocol 33 or newer. Its memberships go with it. */
export const taskRemovedPayloadSchema = Type.Object({
    previousVersion: resourceVersionSchema,
    taskId: cuid2Schema,
});
export type TaskRemovedPayload = Static<typeof taskRemovedPayloadSchema>;

/**
 * The owner deleted their private task for good, or its self-destruct timer ran out. Sent to the
 * owner alone, on servers with `capabilities.privateTasks`; clients drop the task and close it.
 */
export const taskDeletedPayloadSchema = Type.Object({
    taskId: cuid2Schema,
});
export type TaskDeletedPayload = Static<typeof taskDeletedPayloadSchema>;

/**
 * The caller joined, moved, or left a task in their own list, or a membership changed in place,
 * such as being marked read. In team mode these reach only that member's connections.
 * `task.left` carries the removed membership.
 */
export const taskMembershipPayloadSchema = Type.Object({
    membership: taskMembershipSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type TaskMembershipPayload = Static<typeof taskMembershipPayloadSchema>;

/**
 * Members stay present on chat-only and edit-only changes. Chat association, `name`, and `image`
 * are additive and present only when they changed; `image: null` means the picture was removed.
 */
export const surfaceUpdatedPayloadSchema = Type.Object({
    changes: Type.Object({
        chatAgentId: surfaceSchema.properties.chatAgentId,
        image: Type.Optional(surfaceSchema.properties.image),
        members: surfaceSchema.properties.members,
        name: Type.Optional(surfaceSchema.properties.name),
        updatedAt: surfaceSchema.properties.updatedAt,
    }),
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    surfaceId: surfaceIdSchema,
    version: resourceVersionSchema,
});
export type SurfaceUpdatedPayload = Static<typeof surfaceUpdatedPayloadSchema>;
export const surfaceCreatedPayloadSchema = Type.Object({
    surface: Type.Object({
        ...surfaceSchema.properties,
        promptDocument: Type.Optional(Type.Never()),
        target: Type.Optional(Type.Never()),
    }),
    mutationId: Type.Optional(mutationIdSchema),
});
export type SurfaceCreatedPayload = Static<typeof surfaceCreatedPayloadSchema>;

export const todoCreatedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    todo: todoSchema,
});
export type TodoCreatedPayload = Static<typeof todoCreatedPayloadSchema>;

/** Mutable fields only; every revision updates its timestamp. */
export const todoUpdatedPayloadSchema = Type.Object({
    /** The collaborative artifact holding it, equal to `surfaceId`; older daemons omit it. */
    artifactId: Type.Optional(cuid2Schema),
    surfaceId: surfaceIdSchema,
    changes: Type.Object({
        completedAt: Type.Optional(Nullable(timestampSchema)),
        deletedAt: Type.Optional(Nullable(timestampSchema)),
        orderKey: Type.Optional(Nullable(surfaceOrderKeySchema)),
        status: Type.Optional(
            Type.Union([
                Type.Literal("active"),
                Type.Literal("completed"),
                Type.Literal("deleted"),
            ]),
        ),
        text: Type.Optional(todoTextSchema),
        updatedAt: timestampSchema,
    }),
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    todoId: cuid2Schema,
    version: resourceVersionSchema,
});
export type TodoUpdatedPayload = Static<typeof todoUpdatedPayloadSchema>;

export const calendarEventCreatedPayloadSchema = Type.Object({
    event: calendarEventSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type CalendarEventCreatedPayload = Static<typeof calendarEventCreatedPayloadSchema>;

/**
 * Only the fields that changed, always with `updatedAt`; timing and recurrence appear whole.
 * Payloads describe the series record, never occurrences: reread the visible range instead.
 */
export const calendarEventUpdatedPayloadSchema = Type.Object({
    /** The collaborative artifact holding it, equal to `surfaceId`; older daemons omit it. */
    artifactId: Type.Optional(cuid2Schema),
    changes: Type.Object({
        deletedAt: Type.Optional(Nullable(timestampSchema)),
        location: Type.Optional(Nullable(calendarEventLocationSchema)),
        notes: Type.Optional(Nullable(calendarEventNotesSchema)),
        recurrence: Type.Optional(Nullable(calendarRecurrenceSchema)),
        status: Type.Optional(calendarEventStatusSchema),
        timing: Type.Optional(calendarTimingSchema),
        title: Type.Optional(calendarEventTitleSchema),
        updatedAt: timestampSchema,
    }),
    eventId: cuid2Schema,
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    surfaceId: surfaceIdSchema,
    version: resourceVersionSchema,
});
export type CalendarEventUpdatedPayload = Static<typeof calendarEventUpdatedPayloadSchema>;

/** A person posted to a chat Surface; the full message carries its `seq` for gap detection. */
export const surfaceMessageCreatedPayloadSchema = Type.Object({
    message: surfaceMessageSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type SurfaceMessageCreatedPayload = Static<typeof surfaceMessageCreatedPayloadSchema>;

/** Only the fields that changed, always with `updatedAt`; `seq` and author never change. */
export const surfaceMessageUpdatedPayloadSchema = Type.Object({
    changes: Type.Object({
        deletedAt: Type.Optional(Nullable(timestampSchema)),
        editedAt: Type.Optional(Nullable(timestampSchema)),
        status: Type.Optional(surfaceMessageStatusSchema),
        text: Type.Optional(surfaceMessageTextSchema),
        updatedAt: timestampSchema,
    }),
    messageId: cuid2Schema,
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    surfaceId: surfaceIdSchema,
    version: resourceVersionSchema,
});
export type SurfaceMessageUpdatedPayload = Static<typeof surfaceMessageUpdatedPayloadSchema>;

/** A vault folder was created, empty. */
export const vaultFolderCreatedPayloadSchema = Type.Object({
    folder: vaultFolderSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type VaultFolderCreatedPayload = Static<typeof vaultFolderCreatedPayloadSchema>;

/**
 * Rename, move, role change, Trash, or restore of a folder; only the changed fields, always with `updatedAt`
 * and `updatedBy`. Deleting or restoring a folder announces the folder alone.
 */
export const vaultFolderUpdatedPayloadSchema = Type.Object({
    changes: Type.Object({
        deletedAt: Type.Optional(Nullable(timestampSchema)),
        name: Type.Optional(vaultNameSchema),
        parentId: Type.Optional(Nullable(cuid2Schema)),
        role: Type.Optional(vaultFolderRoleSchema),
        updatedAt: timestampSchema,
        updatedBy: vaultActorSchema,
    }),
    folderId: cuid2Schema,
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    ...vaultReferenceFields,
    version: resourceVersionSchema,
});
export type VaultFolderUpdatedPayload = Static<typeof vaultFolderUpdatedPayloadSchema>;

/** A folder in the Trash was removed for good, with everything inside it; drop all of it. */
export const vaultFolderRemovedPayloadSchema = Type.Object({
    folderId: cuid2Schema,
    ...vaultReferenceFields,
});
export type VaultFolderRemovedPayload = Static<typeof vaultFolderRemovedPayloadSchema>;

/** A vault file was created: a plain file or an artifact, with its version 1. */
export const vaultFileCreatedPayloadSchema = Type.Object({
    file: vaultFileSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type VaultFileCreatedPayload = Static<typeof vaultFileCreatedPayloadSchema>;

/**
 * Rename, move, new version, Trash, or restore of a file; only the changed fields, always with
 * `updatedAt` and `updatedBy`.
 */
export const vaultFileUpdatedPayloadSchema = Type.Object({
    changes: Type.Object({
        artifact: Type.Optional(Nullable(vaultArtifactSummarySchema)),
        deletedAt: Type.Optional(Nullable(timestampSchema)),
        latestVersion: Type.Optional(Type.Integer({ minimum: 1 })),
        mediaType: Type.Optional(Nullable(Type.String({ minLength: 1 }))),
        name: Type.Optional(vaultNameSchema),
        parentId: Type.Optional(Nullable(cuid2Schema)),
        sha256: Type.Optional(Nullable(artifactSha256Schema)),
        size: Type.Optional(Type.Integer({ minimum: 0 })),
        updatedAt: timestampSchema,
        updatedBy: vaultActorSchema,
    }),
    fileId: cuid2Schema,
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    ...vaultReferenceFields,
    version: resourceVersionSchema,
});
export type VaultFileUpdatedPayload = Static<typeof vaultFileUpdatedPayloadSchema>;

/** A file in the Trash was removed for good, with its versions. */
export const vaultFileRemovedPayloadSchema = Type.Object({
    fileId: cuid2Schema,
    ...vaultReferenceFields,
});
export type VaultFileRemovedPayload = Static<typeof vaultFileRemovedPayloadSchema>;

/** A version was pinned or unpinned; the vault file and its `version` are unchanged. */
export const vaultVersionUpdatedPayloadSchema = Type.Object({
    fileId: cuid2Schema,
    mutationId: Type.Optional(mutationIdSchema),
    number: Type.Integer({ minimum: 1 }),
    pinned: Type.Boolean(),
    ...vaultReferenceFields,
});
export type VaultVersionUpdatedPayload = Static<typeof vaultVersionUpdatedPayloadSchema>;

export const vaultSettingsUpdatedPayloadSchema = Type.Object({
    changes: Type.Object({ retention: vaultRetentionSchema, updatedAt: timestampSchema }),
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    ...vaultReferenceFields,
    version: resourceVersionSchema,
});
export type VaultSettingsUpdatedPayload = Static<typeof vaultSettingsUpdatedPayloadSchema>;

/**
 * Emitted only by daemons without collaborative documents; current daemons deliver document
 * changes as live frames to subscribed streams instead.
 */
export const surfaceDocumentUpdatedPayloadSchema = Type.Object({
    surfaceId: surfaceIdSchema,
    previousVersion: resourceVersionSchema,
    version: resourceVersionSchema,
    changes: Type.Pick(surfaceDocumentSchema, ["text", "lastEditorUserId", "updatedAt"]),
    mutationId: Type.Optional(mutationIdSchema),
});
export type SurfaceDocumentUpdatedPayload = Static<typeof surfaceDocumentUpdatedPayloadSchema>;

/** An artifact was created with its first version. */
export const artifactCreatedPayloadSchema = Type.Object({
    artifact: artifactSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type ArtifactCreatedPayload = Static<typeof artifactCreatedPayloadSchema>;

/** The artifact's fields mirroring its new latest version, and who made it, where, and when. */
export const artifactUpdatedChangesSchema = Type.Object({
    /** Absent on older daemons. */
    background: Type.Optional(Nullable(artifactBackgroundSchema)),
    /** Absent on older daemons. */
    cover: Type.Optional(Nullable(artifactCoverSchema)),
    /** Absent on older daemons. */
    display: Type.Optional(Nullable(artifactDisplaySchema)),
    entry: artifactFileSchema,
    fileCount: Type.Integer({ minimum: 1 }),
    /** The artifact's picture, `null` when it has none; absent on older daemons. */
    image: Type.Optional(Nullable(artifactImageSchema)),
    /** What it wears, of every kind, `null` for nothing; absent before `entityAvatarsEverywhere`. */
    avatar: Type.Optional(Nullable(entityAvatarSchema)),
    /** Absent on older daemons. */
    latestMajor: Type.Optional(Type.Integer({ minimum: 1 })),
    /** Absent on older daemons. */
    latestMinor: Type.Optional(Type.Integer({ minimum: 0 })),
    latestVersion: Type.Integer({ minimum: 1 }),
    /** The new version's live content, or `null` for files; absent on older daemons. */
    live: Type.Optional(Nullable(artifactLiveSchema)),
    size: Type.Integer({ minimum: 1 }),
    /** Absent on older daemons. */
    summary: Type.Optional(Nullable(artifactSummarySchema)),
    title: artifactTitleSchema,
    updatedAt: timestampSchema,
    updatedBy: artifactAuthorSchema,
    updatedSource: Type.Union([artifactSourceSchema, Type.Null()]),
});
export type ArtifactUpdatedChanges = Static<typeof artifactUpdatedChangesSchema>;

/** A version-chained new version of an artifact. */
export const artifactUpdatedPayloadSchema = Type.Object({
    artifactId: cuid2Schema,
    changes: artifactUpdatedChangesSchema,
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    version: resourceVersionSchema,
});
export type ArtifactUpdatedPayload = Static<typeof artifactUpdatedPayloadSchema>;

/** The fields a deletion changes; the artifact is a tombstone from here on. */
export const artifactDeletedChangesSchema = Type.Object({
    deletedAt: timestampSchema,
    deletedBy: artifactAuthorSchema,
    deletedSource: Type.Union([artifactSourceSchema, Type.Null()]),
    status: Type.Literal("deleted"),
    updatedAt: timestampSchema,
    updatedBy: artifactAuthorSchema,
    updatedSource: Type.Union([artifactSourceSchema, Type.Null()]),
});
export type ArtifactDeletedChanges = Static<typeof artifactDeletedChangesSchema>;

/** A version-chained deletion; the client drops the artifact from lists and cached files. */
export const artifactDeletedPayloadSchema = Type.Object({
    artifactId: cuid2Schema,
    changes: artifactDeletedChangesSchema,
    mutationId: Type.Optional(mutationIdSchema),
    previousVersion: resourceVersionSchema,
    version: resourceVersionSchema,
});
export type ArtifactDeletedPayload = Static<typeof artifactDeletedPayloadSchema>;

export type TerminalCreatedPayload = MutationEcho & { terminal: Terminal };
export type TerminalUpdatedPayload = ResourceUpdate<Terminal> & { terminalId: Cuid2 };

/** Git state is computed, so it has no version chain: the payload is the whole snapshot. */
export interface GitUpdatedPayload {
    workspaceId: Cuid2;
    git: GitState;
}

/** File state is computed, so clients refetch the affected visible paths. */
export interface FilesUpdatedPayload {
    /** On Happy Cloud, the task whose shared files changed. */
    workspaceId: Cuid2;
    /**
     * Relative paths, or on Happy Cloud absolute ones under `/context`. `null` when the safe
     * scope is every visible path in the workspace.
     */
    paths: string[] | null;
}

export type AgentCreatedPayload = MutationEcho & { agent: Agent };
export type AgentUpdatedPayload = ResourceUpdate<Agent> & { agentId: Cuid2 };

/**
 * An agent was deleted for good with its conversation, protocol 33 or newer. Clients drop the
 * agent, its messages, and every nested subtask entry naming it.
 */
export const agentRemovedPayloadSchema = Type.Object({
    agentId: cuid2Schema,
    previousVersion: resourceVersionSchema,
});
export type AgentRemovedPayload = Static<typeof agentRemovedPayloadSchema>;

/** Current context is computed state, so it carries a complete replacement and no version chain. */
export interface AgentContextUpdatedPayload {
    agentId: Cuid2;
    context: AgentContextUsage | null;
}

/** Draft state is a complete current-value replacement rather than part of the agent resource. */
export interface AgentDraftUpdatedPayload extends MutationEcho {
    agentId: Cuid2;
    draft: AgentDraftSnapshot;
}

/** The complete current request-profile catalog is a replacement, not a resource diff. */
export interface AgentProfilesUpdatedPayload extends MutationEcho {
    agentId: Cuid2;
    profiles: AgentProfile[];
}

/** The complete current slash-command catalog is a replacement, not a versioned resource diff. */
export interface AgentSlashCommandsUpdatedPayload extends MutationEcho {
    agentId: Cuid2;
    slashCommands: SlashCommand[];
}

export type ProcessStartedPayload = MutationEcho & { process: BackgroundProcess };
export type ProcessUpdatedPayload = ResourceUpdate<BackgroundProcess> & { processId: Cuid2 };

export type QuestionCreatedPayload = MutationEcho & { question: Question };
export type QuestionUpdatedPayload = ResourceUpdate<Question> & { questionId: Cuid2 };

/** A run began; the agent left `"idle"`. */
export interface RunStartedPayload extends MutationEcho {
    agentId: Cuid2;
    run: Run;
    /** Visible messages accepted into the run, oldest first. */
    acceptedMessageIds: Cuid2[];
}

/** Steering atomically closed one run and opened its successor. */
export interface RunBoundaryPayload extends MutationEcho {
    agentId: Cuid2;
    finishedRun: Run;
    startedRun: Run;
    /** Visible steering messages accepted into the successor, oldest first. */
    acceptedMessageIds: Cuid2[];
}

/** A run reached a terminal state; the agent is `"idle"` again. */
export interface RunFinishedPayload extends MutationEcho {
    agentId: Cuid2;
    run: Run;
}

/** A message entered history; pending user messages arrive here first. */
export interface MessageCreatedPayload extends MutationEcho {
    agentId: Cuid2;
    /** `null` for a pending user message, which belongs to no run yet. */
    runId: Cuid2 | null;
    message: Message;
}

/** The whole message as of now, not a diff. */
export interface MessageUpdatedPayload extends MutationEcho {
    agentId: Cuid2;
    runId: Cuid2;
    message: Message;
    /**
     * The `seq` of the last `message.delta` the message holds, when it has streamed. Absent on
     * older daemons and on messages that never streamed.
     */
    seq?: number;
}

/**
 * Streaming text: the one event that is not a full object.
 *
 * Its `seq` decides whether a client accepts it; `blockIndex`, `offset`, and `append` say how to
 * apply it. A client that misses deltas recovers the message from the next `message.partial` or
 * `message.updated`, and from history only when neither arrives in time.
 */
export const messageDeltaPayloadSchema = Type.Object({
    agentId: cuid2Schema,
    runId: cuid2Schema,
    messageId: cuid2Schema,
    /** Which content block grows. */
    blockIndex: Type.Integer({ minimum: 0 }),
    /** The block's prior UTF-16 code-unit length. */
    offset: Type.Integer({ minimum: 0 }),
    /** Text to concatenate onto that block. */
    append: Type.String(),
    /**
     * This delta's number within its message: 1 for the first after `message.created`, one more
     * for each after it. A delta merged from several carries the last one's. Absent on older
     * daemons.
     */
    seq: Type.Optional(Type.Integer({ minimum: 1 })),
    /** The first merged delta's `seq`; absent, it equals `seq`. */
    firstSeq: Type.Optional(Type.Integer({ minimum: 1 })),
});

/** Streaming text with an absolute prior-text offset. */
export type MessageDeltaPayload = Static<typeof messageDeltaPayloadSchema>;

/** A command's live label, addressed to the invocation currently running or polling it. */
export const commandStatusPayloadSchema = Type.Object({
    agentId: cuid2Schema,
    messageId: cuid2Schema,
    /** The tool_call block ID in that message. */
    callId: Type.String(),
    /** The command's original description, including when this invocation is a poll. */
    title: Type.Optional(Type.String()),
    /** Plain text from the process, or null to clear it immediately. */
    status: Nullable(Type.String()),
    expiresAt: timestampSchema,
});
export type CommandStatusPayload = Static<typeof commandStatusPayloadSchema>;

/**
 * The whole current copy of a message whose text is still streaming, sent at most every
 * 5 seconds and only after its text grew. It may arrive before, between, or after the deltas it
 * holds, and is never the final message. Absent on daemons without
 * `capabilities.messagePartials`.
 */
export interface MessagePartialPayload {
    agentId: Cuid2;
    runId: Cuid2;
    message: Message;
    /** The `seq` of the last `message.delta` it holds; `0` when it holds none. */
    seq: number;
}

/**
 * The message is gone from history.
 *
 * Deletion happens only when the daemon resets a block of the transcript to
 * restart inference; the replacements arrive as ordinary `message.created`.
 */
export interface MessageDeletedPayload {
    agentId: Cuid2;
    runId: Cuid2;
    messageId: Cuid2;
}

/** Deliberately empty: a nudge to refetch the config endpoints when convenient. */
export type ConfigUpdatedPayload = Record<string, never>;

/** Complete public roster replacement; keep the greater version across snapshots and events. */
export const connectionsUpdatedPayloadSchema = Type.Required(connectionListResponseSchema);
export type ConnectionsUpdatedPayload = Static<typeof connectionsUpdatedPayloadSchema>;

/** Complete runner list replacement; keep the greater version across snapshots and events. */
export const runnersUpdatedPayloadSchema = runnerListResponseSchema;
export type RunnersUpdatedPayload = Static<typeof runnersUpdatedPayloadSchema>;

/** A standalone full-profile replacement or a team-wide identity-only invalidation. */
export type ProfileUpdatedPayload = MutationEcho &
    ({ profile: Profile; userId?: never } | { profile?: never; userId: Cuid2 });

/** Cloud state is a complete replacement rather than a version-chain diff. */
export interface CloudUpdatedPayload extends MutationEcho {
    cloud: Cloud;
}

/** Happy integration state is computed, so the payload is a complete replacement. */
export interface HappyIntegrationUpdatedPayload {
    integration: HappyIntegration;
}

/**
 * One of the person's settings changed: a complete replacement of that entry, delivered only to its
 * owner in team mode. Keep the entry with the greater `version` for its key.
 */
export const userSettingsUpdatedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
    setting: storedUserSettingSchema,
});
export type UserSettingsUpdatedPayload = Static<typeof userSettingsUpdatedPayloadSchema>;

/** One of the person's devices reported; delivered only to that person in team mode. */
export const userEnvironmentUpdatedPayloadSchema = Type.Object({
    environment: userDeviceEnvironmentSchema,
    mutationId: Type.Optional(mutationIdSchema),
});
export type UserEnvironmentUpdatedPayload = Static<typeof userEnvironmentUpdatedPayloadSchema>;

/**
 * The person's active device, a location, or whether teammates see it changed; delivered only to
 * that person, without the location. Read `GET /v0/environment` again.
 */
export const userEnvironmentCurrentUpdatedPayloadSchema = Type.Object({
    mutationId: Type.Optional(mutationIdSchema),
});
export type UserEnvironmentCurrentUpdatedPayload = Static<
    typeof userEnvironmentCurrentUpdatedPayloadSchema
>;

/**
 * The caller's mobile connector changed: its socket, pairing, or paired phones. A complete
 * replacement delivered only to its owner; keep the snapshot with the greater `version`.
 */
export const mobileConnectorUpdatedPayloadSchema = Type.Object({
    mobileConnector: mobileConnectorSchema,
});
export type MobileConnectorUpdatedPayload = Static<typeof mobileConnectorUpdatedPayloadSchema>;

/**
 * One provider account's complete usage entry, protocol 29 or newer: everything `GET /v0/usage`
 * reports for it except the configuration fields. Every change emits one, in order, so the latest
 * event for a `providerId` is its current state.
 */
export const providerUsageUpdatedPayloadSchema = providerAccountUsageSnapshotSchema;
export type ProviderUsageUpdatedPayload = Static<typeof providerUsageUpdatedPayloadSchema>;

/** One event on the journal. */
export interface EventEnvelope<TType extends string, TPayload> {
    /** This event's place in the journal; never a resource identity. */
    cursor: EventCursor;
    type: TType;
    occurredAt: Timestamp;
    payload: TPayload;
}

/** Every event the specification names today. */
export type HappyAgentEvent =
    | EventEnvelope<"daemon.draining", DaemonDrainingPayload>
    | EventEnvelope<"project.created", ProjectCreatedPayload>
    | EventEnvelope<"project.updated", ProjectUpdatedPayload>
    | EventEnvelope<"project.removed", ProjectRemovedPayload>
    | EventEnvelope<"workspace.created", WorkspaceCreatedPayload>
    | EventEnvelope<"workspace.updated", WorkspaceUpdatedPayload>
    | EventEnvelope<"workspace.removed", WorkspaceRemovedPayload>
    | EventEnvelope<"secret.created", SecretCreatedPayload>
    | EventEnvelope<"secret.updated", SecretUpdatedPayload>
    | EventEnvelope<"secret.attached", SecretAttachedPayload>
    | EventEnvelope<"secret.detached", SecretDetachedPayload>
    | EventEnvelope<"secret.removed", SecretRemovedPayload>
    | EventEnvelope<"cluster_secret.created", ClusterSecretCreatedPayload>
    | EventEnvelope<"cluster_secret.updated", ClusterSecretUpdatedPayload>
    | EventEnvelope<"cluster_secret.attached", ClusterSecretAttachedPayload>
    | EventEnvelope<"cluster_secret.detached", ClusterSecretDetachedPayload>
    | EventEnvelope<"cluster_secret.removed", ClusterSecretRemovedPayload>
    | EventEnvelope<"cluster_secrets.changed", ClusterSecretsChangedPayload>
    | EventEnvelope<"bot.created", BotCreatedPayload>
    | EventEnvelope<"bot.updated", BotUpdatedPayload>
    | EventEnvelope<"bot.removed", BotRemovedPayload>
    | EventEnvelope<"task.created", TaskCreatedPayload>
    | EventEnvelope<"task.updated", TaskUpdatedPayload>
    | EventEnvelope<"task.removed", TaskRemovedPayload>
    | EventEnvelope<"task.deleted", TaskDeletedPayload>
    | EventEnvelope<"task.joined", TaskMembershipPayload>
    | EventEnvelope<"task.reordered", TaskMembershipPayload>
    | EventEnvelope<"task.left", TaskMembershipPayload>
    | EventEnvelope<"task.membership.updated", TaskMembershipPayload>
    | EventEnvelope<"surface.updated", SurfaceUpdatedPayload>
    | EventEnvelope<"surface.created", SurfaceCreatedPayload>
    | EventEnvelope<"vault.created", VaultCreatedPayload>
    | EventEnvelope<"vault.updated", VaultUpdatedPayload>
    | EventEnvelope<"vault.removed", VaultRemovedPayload>
    | EventEnvelope<"todo.created", TodoCreatedPayload>
    | EventEnvelope<"todo.updated", TodoUpdatedPayload>
    | EventEnvelope<"calendar_event.created", CalendarEventCreatedPayload>
    | EventEnvelope<"calendar_event.updated", CalendarEventUpdatedPayload>
    | EventEnvelope<"surface_message.created", SurfaceMessageCreatedPayload>
    | EventEnvelope<"surface_message.updated", SurfaceMessageUpdatedPayload>
    | EventEnvelope<"surface.document.updated", SurfaceDocumentUpdatedPayload>
    | EventEnvelope<"vault.folder.created", VaultFolderCreatedPayload>
    | EventEnvelope<"vault.folder.updated", VaultFolderUpdatedPayload>
    | EventEnvelope<"vault.folder.removed", VaultFolderRemovedPayload>
    | EventEnvelope<"vault.file.created", VaultFileCreatedPayload>
    | EventEnvelope<"vault.file.updated", VaultFileUpdatedPayload>
    | EventEnvelope<"vault.file.removed", VaultFileRemovedPayload>
    | EventEnvelope<"vault.version.updated", VaultVersionUpdatedPayload>
    | EventEnvelope<"vault.settings.updated", VaultSettingsUpdatedPayload>
    | EventEnvelope<"artifact.created", ArtifactCreatedPayload>
    | EventEnvelope<"artifact.updated", ArtifactUpdatedPayload>
    | EventEnvelope<"artifact.deleted", ArtifactDeletedPayload>
    | EventEnvelope<"terminal.created", TerminalCreatedPayload>
    | EventEnvelope<"terminal.updated", TerminalUpdatedPayload>
    | EventEnvelope<"service.created", WorkspaceServiceCreatedPayload>
    | EventEnvelope<"service.updated", WorkspaceServiceUpdatedPayload>
    | EventEnvelope<"bridge.created", WorkspaceBridgeCreatedPayload>
    | EventEnvelope<"bridge.updated", WorkspaceBridgeUpdatedPayload>
    | EventEnvelope<"bridges.capabilities.updated", WorkspaceBridgeCapabilitiesUpdatedPayload>
    | EventEnvelope<"live.session.created", LiveSessionCreatedPayload>
    | EventEnvelope<"live.session.updated", LiveSessionUpdatedPayload>
    | EventEnvelope<"git.updated", GitUpdatedPayload>
    | EventEnvelope<"files.updated", FilesUpdatedPayload>
    | EventEnvelope<"skills.updated", SkillsUpdatedPayload>
    | EventEnvelope<"plugins.updated", PluginsUpdatedPayload>
    | EventEnvelope<"agent.created", AgentCreatedPayload>
    | EventEnvelope<"agent.updated", AgentUpdatedPayload>
    | EventEnvelope<"agent.removed", AgentRemovedPayload>
    | EventEnvelope<"agent.context.updated", AgentContextUpdatedPayload>
    | EventEnvelope<"agent.draft.updated", AgentDraftUpdatedPayload>
    | EventEnvelope<"agent.profiles.updated", AgentProfilesUpdatedPayload>
    | EventEnvelope<"agent.slash_commands.updated", AgentSlashCommandsUpdatedPayload>
    | EventEnvelope<"process.started", ProcessStartedPayload>
    | EventEnvelope<"process.updated", ProcessUpdatedPayload>
    | EventEnvelope<"process.exited", ProcessUpdatedPayload>
    | EventEnvelope<"question.created", QuestionCreatedPayload>
    | EventEnvelope<"question.updated", QuestionUpdatedPayload>
    | EventEnvelope<"run.started", RunStartedPayload>
    | EventEnvelope<"run.boundary", RunBoundaryPayload>
    | EventEnvelope<"run.finished", RunFinishedPayload>
    | EventEnvelope<"message.created", MessageCreatedPayload>
    | EventEnvelope<"message.updated", MessageUpdatedPayload>
    | EventEnvelope<"message.delta", MessageDeltaPayload>
    | EventEnvelope<"command.status", CommandStatusPayload>
    | EventEnvelope<"message.partial", MessagePartialPayload>
    | EventEnvelope<"message.deleted", MessageDeletedPayload>
    | EventEnvelope<"config.updated", ConfigUpdatedPayload>
    | EventEnvelope<"connections.updated", ConnectionsUpdatedPayload>
    | EventEnvelope<"runners.updated", RunnersUpdatedPayload>
    | EventEnvelope<"provider.usage.updated", ProviderUsageUpdatedPayload>
    | EventEnvelope<"profile.updated", ProfileUpdatedPayload>
    | EventEnvelope<"cloud.updated", CloudUpdatedPayload>
    | EventEnvelope<"happy.integration.updated", HappyIntegrationUpdatedPayload>
    | EventEnvelope<"user_settings.updated", UserSettingsUpdatedPayload>
    | EventEnvelope<"user_environment.updated", UserEnvironmentUpdatedPayload>
    | EventEnvelope<"user_environment.current.updated", UserEnvironmentCurrentUpdatedPayload>
    | EventEnvelope<"mobile_connector.updated", MobileConnectorUpdatedPayload>
    | EventEnvelope<"feed.item.created", FeedItemCreatedPayload>
    | EventEnvelope<"feed.item.updated", FeedItemUpdatedPayload>
    | EventEnvelope<"feed.item.removed", FeedItemRemovedPayload>
    | EventEnvelope<"feed.unread.updated", FeedUnreadUpdatedPayload>
    | EventEnvelope<"feed.highlights.updated", FeedHighlightsUpdatedPayload>
    | EventEnvelope<"provider_cli.updated", ProviderCliUpdatedPayload>
    | EventEnvelope<"provider_sign_in.updated", ProviderSignInUpdatedPayload>;

/** The name of an event this client build knows. */
export type HappyAgentEventType = HappyAgentEvent["type"];

/** `GET /v0/events` query parameters. */
export interface EventPageQuery {
    toolData?: "summary";
    toolView?: "labels";
    /** The cursor to read from, exclusive; omitted, reading starts at the oldest. */
    after?: EventCursor;
    /** An inclusive upper bound, for pulling the changes between two cursors. */
    until?: EventCursor;
    /** Default 100. */
    limit?: number;
}

/** `GET /v0/events` */
export interface EventPageResponse {
    /** Oldest first. */
    events: HappyAgentEvent[];
    /** Where this page ended; pass it as the next `after`. */
    cursor: EventCursor;
    /** The newest event the daemon holds, so a client knows how far behind it is. */
    latestCursor: EventCursor;
}

/** The `hello` frame `GET /v0/events/stream` opens with. */
export interface EventStreamHello {
    /** The position the stream continues from. */
    cursor: EventCursor;
    /**
     * The supplied cursor was lost to the journal window. The stream is live
     * from now, but the client must resync its snapshots.
     */
    gap: boolean;
    /** The supplied cursor was honored; everything since it follows, in order. */
    resumed: boolean;
    connectedAt: Timestamp;
    /** This daemon process's identity. Absent on older compatible daemons. */
    daemonId?: Cuid2;
    /** When this daemon process started. Absent on older compatible daemons. */
    daemonStartedAt?: Timestamp;
    /** Whether this daemon process is draining. Absent on older compatible daemons. */
    draining?: boolean;
    /**
     * Why this daemon process is going away, or `null` before draining or graceful shutdown
     * begins. Absent on older compatible daemons.
     */
    drain?: DaemonDrain | null;
    /**
     * Names this one stream connection for subscribing it to collaborative documents. A
     * reconnect gets a new one. Absent on daemons without collaborative documents.
     */
    streamId?: Cuid2;
}

/** One frame read off `GET /v0/events/stream`. */
export type EventStreamFrame =
    | { kind: "hello"; hello: EventStreamHello }
    | { kind: "event"; event: HappyAgentEvent; cursor: EventCursor }
    /** A live frame for a document this stream was subscribed to: no cursor, never replayed. */
    | { kind: "document"; frame: SurfaceDocumentLiveFrame }
    /** Someone started or stopped viewing a target this stream views: no cursor, never replayed. */
    | { kind: "viewers"; frame: ViewersUpdatedFrame }
    /** A call to a tool this stream's client registered, or the end of one: never replayed. */
    | { kind: "client_tool"; frame: ClientToolFrame };

/** `GET /v0/events/stream` options. */
export interface EventStreamOptions {
    toolData?: "summary";
    toolView?: "labels";
    /** The cursor to resume from, sent as the `after` query parameter. */
    after?: EventCursor | undefined;
    /**
     * The cursor to resume from, sent as the standard `Last-Event-ID` header.
     * Equivalent to `after`; both forms exist because SSE reconnects use the
     * header and a first connection usually names the cursor in the query.
     */
    lastEventId?: EventCursor | undefined;
    /** Closes the connection and ends the iteration. */
    signal?: AbortSignal | undefined;
}
