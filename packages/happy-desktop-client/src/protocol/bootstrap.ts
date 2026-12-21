/** Bootstrap: one request that gets a desktop client on screen instantly. */

import { type Static, Type } from "@sinclair/typebox";

import {
    type Agent,
    type AgentDraftResponse,
    type AgentModeResponse,
    type AgentResponse,
    agentSchema,
} from "./agents.js";
import { botNameSchema, botSchema } from "./bots.js";
import { cloudSchema } from "./cloud.js";
import { cuid2Schema, type EventCursor, eventCursorSchema, Nullable } from "./common.js";
import { daemonConfigSchema, healthResponseSchema, onboardingStateSchema } from "./daemon.js";
import { happyIntegrationSchema } from "./integrations.js";
import type { UserMessage } from "./messages.js";
import type { BackgroundProcess } from "./processes.js";
import { profileSchema } from "./profile.js";
import { projectSchema } from "./projects.js";
import { taskMembershipSchema, taskSchema } from "./tasks.js";
import { surfaceSchema } from "./surfaces.js";
import type { AgentUsageResponse } from "./usage.js";
import { storedUserSettingSchema } from "./userSettings.js";
import { userSchema } from "./users.js";
import { workspaceSchema } from "./workspaces.js";

/**
 * `GET /v0/agents/:agentId/bootstrap`
 *
 * The small, current agent facts a conversation client needs before following events. Usage and
 * mode keep their own focused endpoints; this composes those exact response fields with the
 * durable pending composer queue and the cursor that closes the snapshot window.
 */
export interface AgentBootstrapResponse
    extends AgentDraftResponse, AgentModeResponse, AgentResponse, AgentUsageResponse {
    /** Queued and steering messages not yet accepted by inference, oldest first. */
    pending: UserMessage[];
    /** Full background-process activity, newest first. Absent on older compatible daemons. */
    processes?: BackgroundProcess[];
    /** Full child-agent activity, newest first. Absent on older compatible daemons. */
    subagents?: Agent[];
    cursor: EventCursor;
}

/**
 * `GET /v0/bootstrap/desktop`
 *
 * A composition of other endpoints' objects; nothing here has a shape of its
 * own. There is no separate list of active agents: each included project and
 * workspace carries its own ordered active top-level agents, and the archived agents of those
 * owners arrive together in `archivedAgents`. Every full agent may embed its recursive
 * active subtask tree, including each bot's agent and shared-filesystem subtasks.
 */
export const desktopBootstrapResponseSchema = Type.Object({
    /**
     * The archived agents of the included projects and workspaces, newest `archivedAt` first
     * with the agent ID as the tie-breaker, bounded to the most recently archived ones. Absent
     * on older compatible daemons, which carry no archived agents in bootstrap.
     */
    archivedAgents: Type.Optional(Type.Array(agentSchema)),
    /** Every bot, archived ones included. Absent on older compatible daemons. */
    bots: Type.Optional(Type.Array(botSchema)),
    /**
     * The server's Chief of Staff and the name it goes by there, chosen in onboarding and
     * renamed in Settings; null while the server has none. A rename arrives as `bot.updated`
     * for `botId` with `changes.name`. Absent on older compatible daemons.
     */
    chiefOfStaff: Type.Optional(Nullable(Type.Object({ botId: cuid2Schema, name: botNameSchema }))),
    config: daemonConfigSchema,
    /** Exactly `GET /v0/health`. Absent on older compatible daemons and some servers. */
    health: Type.Optional(healthResponseSchema),
    /**
     * The newest event cursor as of this snapshot. Opening the event stream
     * from here leaves no window for a change to fall between the two.
     */
    cursor: eventCursorSchema,
    /** Current Happy Cloud authentication state. Absent on older compatible daemons. */
    cloud: Type.Optional(cloudSchema),
    /** Current Happy mobile connection state. Absent on older compatible daemons. */
    happyIntegration: Type.Optional(happyIntegrationSchema),
    onboarding: onboardingStateSchema,
    profile: profileSchema,
    /** Every active project, in catalog order. */
    projects: Type.Array(projectSchema),
    /**
     * The caller's task memberships, in the caller's own order. Absent together with `tasks` on
     * older compatible daemons.
     */
    taskMemberships: Type.Optional(Type.Array(taskMembershipSchema)),
    /** Every task, archived ones included, oldest first. Absent on older compatible daemons. */
    tasks: Type.Optional(Type.Array(taskSchema)),
    /** The predefined catalog. Absent on older daemons without Surfaces. */
    surfaces: Type.Optional(Type.Array(surfaceSchema)),
    /**
     * The caller's count of open Feed entries; follow `feed.unread.updated` from `cursor`. Absent
     * on daemons without the Feed and for guests.
     */
    feedUnread: Type.Optional(Type.Integer({ minimum: 0 })),
    /**
     * Every team member who signs in, the caller included, in name order: whom `@` can mention.
     * Absent in standalone mode and on older daemons.
     */
    teammates: Type.Optional(Type.Array(userSchema)),
    /**
     * The caller's own user settings, exactly as `GET /v0/user-settings` lists them. Absent on
     * daemons without user settings; keep those preferences on the device there.
     */
    userSettings: Type.Optional(Type.Array(storedUserSettingSchema)),
    /** Each project's root workspace and the workspaces directly under it. */
    workspaces: Type.Array(workspaceSchema),
});
export type DesktopBootstrapResponse = Static<typeof desktopBootstrapResponseSchema>;
