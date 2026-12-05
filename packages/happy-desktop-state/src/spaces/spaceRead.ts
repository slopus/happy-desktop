import type { ConversationGenUiDocument } from "../conversation/conversationEntry.js";
import type { HappyAgentSessionId } from "../happyAgent/happyAgentTypes.js";
import { listOf, recordOf } from "../handbook/handbookRead.js";
import {
    HAPPY_AGENT_SPACE_ROLES,
    type HappyAgentSpace,
    type HappyAgentSpaceActor,
    type HappyAgentSpaceAgent,
    type HappyAgentSpaceAgentStatus,
    type HappyAgentSpaceChange,
    type HappyAgentSpaceGenUi,
    type HappyAgentSpaceId,
    type HappyAgentSpaceMember,
    type HappyAgentSpaceNode,
    type HappyAgentSpaceNodeId,
    type HappyAgentSpaceNodeLayout,
    type HappyAgentSpaceRole,
} from "./spaceTypes.js";

/*
 * The cluster's Spaces wire, read into the closed product types. The published
 * client does not name these routes, so their answers arrive untyped and are
 * read here, once; nothing past this file sees a wire shape.
 */

const numberOf = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isFinite(value) ? value : undefined;
const stringOf = (value: unknown): string | undefined =>
    typeof value === "string" ? value : undefined;

const AGENT_STATUSES: readonly HappyAgentSpaceAgentStatus[] = [
    "idle",
    "thinking",
    "working",
    "generating_tools",
    "running_tools",
];

export function spaceRoleRead(value: unknown): HappyAgentSpaceRole | undefined {
    return HAPPY_AGENT_SPACE_ROLES.find((role) => role === value);
}

export function spaceAgentStatusRead(value: unknown): HappyAgentSpaceAgentStatus | undefined {
    return AGENT_STATUSES.find((status) => status === value);
}

function memberRead(value: unknown): HappyAgentSpaceMember | undefined {
    const entry = recordOf(value);
    const role = spaceRoleRead(entry?.role);
    if (!entry || typeof entry.id !== "string" || !role) return undefined;
    if (entry.kind !== "user" && entry.kind !== "team") return undefined;
    return { kind: entry.kind, id: entry.id, role };
}

export function spaceMembersRead(value: unknown): readonly HappyAgentSpaceMember[] {
    return listOf(value).flatMap((entry) => memberRead(entry) ?? []);
}

/**
 * A Space as the cluster sends it. `role` is the reader's own, which events
 * leave out; a Space read from an event keeps the role already held.
 */
export function spaceRead(
    value: unknown,
    roleHeld?: HappyAgentSpaceRole,
): HappyAgentSpace | undefined {
    const entry = recordOf(value);
    if (!entry || typeof entry.id !== "string") return undefined;
    const role = spaceRoleRead(entry.role) ?? roleHeld;
    if (!role) return undefined;
    return {
        id: entry.id as HappyAgentSpaceId,
        name: stringOf(entry.name) ?? entry.id,
        description: stringOf(entry.description) ?? "",
        role,
        members: spaceMembersRead(entry.members),
        nodeCount: numberOf(entry.nodeCount) ?? 0,
        agentCount: numberOf(entry.agentCount) ?? 0,
        version: stringOf(entry.version) ?? "",
        createdAt: numberOf(entry.createdAt) ?? 0,
        updatedAt: numberOf(entry.updatedAt) ?? 0,
    };
}

export function spaceActorRead(value: unknown): HappyAgentSpaceActor {
    const entry = recordOf(value);
    return {
        userId: stringOf(entry?.userId) ?? null,
        agentId: (stringOf(entry?.agentId) ?? null) as HappyAgentSessionId | null,
    };
}

export function spaceChangeRead(value: unknown): HappyAgentSpaceChange | undefined {
    const entry = recordOf(value);
    const version = numberOf(entry?.version);
    const op = entry?.op;
    if (!entry || version === undefined) return undefined;
    if (op !== "create" && op !== "update" && op !== "layout" && op !== "delete") return undefined;
    return {
        version,
        op,
        fields: listOf(entry.fields).filter((field): field is string => typeof field === "string"),
        description: stringOf(entry.description) ?? null,
        reason: stringOf(entry.reason) ?? null,
        actor: spaceActorRead(entry.actor),
        at: numberOf(entry.at) ?? 0,
    };
}

function genUiRead(value: unknown): HappyAgentSpaceGenUi | null {
    const entry = recordOf(value);
    const document = recordOf(entry?.document);
    if (!entry || (entry.mode !== "safe" && entry.mode !== "raw")) return null;
    // The renderer reads the document whole and draws its fallback for anything it cannot.
    if (!document || document.genuiRender !== 1) return null;
    return { mode: entry.mode, document: document as unknown as ConversationGenUiDocument };
}

export function spaceAgentRead(value: unknown): HappyAgentSpaceAgent | null {
    const entry = recordOf(value);
    if (!entry || typeof entry.id !== "string") return null;
    return {
        id: entry.id as HappyAgentSessionId,
        title: stringOf(entry.title) ?? null,
        status: spaceAgentStatusRead(entry.status) ?? "idle",
        archived: entry.archived === true,
    };
}

function layoutRead(entry: Readonly<Record<string, unknown>>): HappyAgentSpaceNodeLayout {
    return {
        x: numberOf(entry.x) ?? 0,
        y: numberOf(entry.y) ?? 0,
        width: Math.max(1, numberOf(entry.width) ?? 320),
        height: Math.max(1, numberOf(entry.height) ?? 240),
        z: numberOf(entry.z) ?? 0,
    };
}

/**
 * A node as the cluster sends it. Events leave out an agent node's `agent`;
 * the one already held is kept, else it stays unread.
 */
export function spaceNodeRead(
    value: unknown,
    agentHeld?: HappyAgentSpaceAgent | null,
): HappyAgentSpaceNode | undefined {
    const entry = recordOf(value);
    const version = numberOf(entry?.version);
    if (!entry || typeof entry.id !== "string" || typeof entry.spaceId !== "string") return;
    if (version === undefined || typeof entry.kind !== "string") return undefined;
    const base = {
        id: entry.id as HappyAgentSpaceNodeId,
        spaceId: entry.spaceId as HappyAgentSpaceId,
        title: stringOf(entry.title) ?? null,
        layout: layoutRead(entry),
        version,
        createdAt: numberOf(entry.createdAt) ?? 0,
        updatedAt: numberOf(entry.updatedAt) ?? 0,
        createdBy: spaceActorRead(entry.createdBy),
        updatedBy: spaceActorRead(entry.updatedBy),
        lastChange: spaceChangeRead(entry.lastChange) ?? null,
    };
    switch (entry.kind) {
        case "genui":
            return { ...base, kind: "genui", genUi: genUiRead(entry.genUi) };
        case "agent": {
            if (typeof entry.agentId !== "string") return undefined;
            const agent = "agent" in entry ? spaceAgentRead(entry.agent) : (agentHeld ?? null);
            return {
                ...base,
                kind: "agent",
                genUi: genUiRead(entry.genUi),
                agentId: entry.agentId as HappyAgentSessionId,
                agent,
            };
        }
        default:
            return { ...base, kind: "unsupported", type: entry.kind };
    }
}

export function spaceLayoutRead(value: unknown): HappyAgentSpaceNodeLayout | undefined {
    const entry = recordOf(value);
    if (!entry || numberOf(entry.x) === undefined || numberOf(entry.y) === undefined) return;
    return layoutRead(entry);
}
