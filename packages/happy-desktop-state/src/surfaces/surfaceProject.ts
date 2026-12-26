import type {
    CalendarEvent,
    CalendarOccurrence,
    CalendarRecurrence,
    CalendarRecurrenceInput,
    CalendarTiming,
    CalendarTimingInput,
    HappyAgentEvent,
    Surface,
    SurfaceDocument,
    SurfaceMember,
    SurfaceTarget,
    Todo,
} from "happy-desktop-client";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type {
    HappyAgentBotId,
    HappyAgentSessionId,
    HappyAgentTaskId,
} from "../happyAgent/happyAgentTypes.js";
import { stringCompare } from "../utils/orderKeyDecimal.js";
import type {
    HappyAgentCalendarEvent,
    HappyAgentCalendarEventId,
    HappyAgentCalendarOccurrence,
    HappyAgentCalendarRecurrence,
    HappyAgentCalendarTiming,
    HappyAgentSurfaceDocument,
    HappyAgentSurfaceTodo,
    HappyAgentSurfaceTodoId,
} from "../artifacts/artifactContentTypes.js";
import type {
    HappyAgentSurface,
    HappyAgentSurfaceId,
    HappyAgentSurfaceMember,
    HappyAgentSurfaceTarget,
    HappyAgentSurfaceType,
} from "./surfaceTypes.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";

/** The `surface.*` events a catalog follows. */
export const HAPPY_AGENT_SURFACE_EVENT_TYPES = [
    "surface.created",
    "surface.updated",
] as const satisfies readonly HappyAgentEvent["type"][];

/** The daemon's type name, as the kind this build shows, or as unsupported. */
export function happyAgentSurfaceTypeProject(type: string): HappyAgentSurfaceType {
    switch (type) {
        case "system_monitor":
        case "chat":
        case "vault":
        case "artifact":
        case "bot":
        case "task":
            return { kind: type };
        default:
            return { kind: "unsupported", type };
    }
}

function targetProject(target: SurfaceTarget): HappyAgentSurfaceTarget {
    if (target.state === "unavailable") return { state: "unavailable", kind: target.type };
    switch (target.type) {
        case "artifact":
            return {
                state: "available",
                kind: "artifact",
                id: target.artifactId as HappyAgentArtifactId,
                name: target.name,
                hasImage: target.hasImage,
                version: target.version,
            };
        case "bot":
            return {
                state: "available",
                kind: "bot",
                id: target.botId as HappyAgentBotId,
                name: target.name,
                hasImage: target.hasImage,
                version: target.version,
            };
        case "task":
            return {
                state: "available",
                kind: "task",
                id: target.taskId as HappyAgentTaskId,
                name: target.name,
                version: target.version,
            };
    }
}

function memberProject(member: SurfaceMember): HappyAgentSurfaceMember {
    return { userId: member.userId, orderKey: member.orderKey, joinedAt: member.joinedAt };
}

export function happyAgentSurfaceProject(endpoint: string, surface: Surface): HappyAgentSurface {
    const base = endpoint.replace(/\/$/u, "");
    return {
        id: surface.id as HappyAgentSurfaceId,
        type: happyAgentSurfaceTypeProject(surface.type),
        name: surface.name,
        image:
            surface.image === null
                ? null
                : {
                      url: happyAgentImageUrl(
                          base,
                          `/v0/surfaces/${encodeURIComponent(surface.id)}/image`,
                          surface.image.thumbhash,
                      ),
                      thumbhash: surface.image.thumbhash,
                  },
        members: surface.members.map(memberProject),
        // A daemon from before creators leaves the field out; that credits nobody.
        creatorUserId: surface.creatorUserId ?? null,
        ...(surface.target === undefined ? {} : { target: targetProject(surface.target) }),
        ...(surface.access === undefined ? {} : { access: surface.access }),
        ...(surface.policyVault === true ? { policyVault: true as const } : {}),
        // A daemon from before Surface chats leaves the field out; that is no chat.
        chatAgentId: (surface.chatAgentId ?? null) as HappyAgentSessionId | null,
        version: surface.version,
        updatedAt: surface.updatedAt,
    };
}

/** One Surface change from the event stream, projected out of its wire envelope. */
export type HappyAgentSurfaceEvent =
    | { readonly type: "created"; readonly surface: HappyAgentSurface }
    | {
          readonly type: "updated";
          readonly surfaceId: HappyAgentSurfaceId;
          readonly previousVersion: string;
          readonly version: string;
          readonly members: readonly HappyAgentSurfaceMember[];
          /** The chat's agent, when this change is the chat being made. */
          readonly chatAgentId?: HappyAgentSessionId | null;
          /** The new name, when this change renamed it. */
          readonly name?: string;
          /** The new picture, or `null` once removed, when this change replaced it. */
          readonly image?: HappyAgentSurface["image"];
          readonly updatedAt: number;
      };

export function happyAgentSurfaceEventProject(
    endpoint: string,
    event: HappyAgentEvent,
): HappyAgentSurfaceEvent | undefined {
    switch (event.type) {
        case "surface.created":
            return {
                type: "created",
                surface: happyAgentSurfaceProject(endpoint, event.payload.surface),
            };
        case "surface.updated":
            return {
                type: "updated",
                surfaceId: event.payload.surfaceId as HappyAgentSurfaceId,
                previousVersion: event.payload.previousVersion,
                version: event.payload.version,
                members: event.payload.changes.members.map(memberProject),
                // Absent when the change is not the chat being made.
                ...(event.payload.changes.chatAgentId === undefined
                    ? {}
                    : {
                          chatAgentId: event.payload.changes
                              .chatAgentId as HappyAgentSessionId | null,
                      }),
                ...(event.payload.changes.name === undefined
                    ? {}
                    : { name: event.payload.changes.name }),
                ...(event.payload.changes.image === undefined
                    ? {}
                    : {
                          image:
                              event.payload.changes.image === null
                                  ? null
                                  : {
                                        url: happyAgentImageUrl(
                                            endpoint,
                                            `/v0/surfaces/${encodeURIComponent(event.payload.surfaceId)}/image`,
                                            event.payload.changes.image.thumbhash,
                                        ),
                                        thumbhash: event.payload.changes.image.thumbhash,
                                    },
                      }),
                updatedAt: event.payload.changes.updatedAt,
            };
        default:
            return undefined;
    }
}
