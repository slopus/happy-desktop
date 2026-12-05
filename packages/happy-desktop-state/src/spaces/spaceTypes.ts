/**
 * Closed product projections of the cluster's Spaces: shared infinite canvases
 * of Gen UI nodes and agent nodes, each its own security entity with its own
 * people, teams and roles. The wire shapes are read at the state boundary in
 * `spaceRead.ts`; application code and the UI only ever see these.
 */

import type { ConversationGenUiDocument } from "../conversation/conversationEntry.js";
import type { HappyAgentSessionId } from "../happyAgent/happyAgentTypes.js";
import type { UserError } from "../types.js";

declare const happyAgentSpaceIdBrand: unique symbol;
declare const happyAgentSpaceNodeIdBrand: unique symbol;

/** Branded Space identifier. */
export type HappyAgentSpaceId = string & { readonly [happyAgentSpaceIdBrand]: true };

/** Branded identifier of one node on a Space's canvas. */
export type HappyAgentSpaceNodeId = string & { readonly [happyAgentSpaceNodeIdBrand]: true };

/**
 * What someone may do in a Space. `view` sees everything; `edit` also adds,
 * moves, resizes, edits and deletes nodes and messages the Space's agents;
 * `admin` also renames the Space and decides who is in it.
 */
export type HappyAgentSpaceRole = "view" | "edit" | "admin";

export const HAPPY_AGENT_SPACE_ROLES: readonly HappyAgentSpaceRole[] = ["view", "edit", "admin"];

/** The longest name and description the cluster takes. */
export const HAPPY_AGENT_SPACE_NAME_MAX = 64;
export const HAPPY_AGENT_SPACE_DESCRIPTION_MAX = 2000;

/** Whether a role may move, resize and change nodes. */
export function happyAgentSpaceRoleEdits(role: HappyAgentSpaceRole): boolean {
    return role === "edit" || role === "admin";
}

/** One entry of a Space's people: a person by user ID, or everyone in a team. */
export interface HappyAgentSpaceMember {
    readonly kind: "user" | "team";
    readonly id: string;
    readonly role: HappyAgentSpaceRole;
}

export interface HappyAgentSpace {
    readonly id: HappyAgentSpaceId;
    readonly name: string;
    /** `""` when the Space has none. */
    readonly description: string;
    /** The reader's own role: the highest of their entry and their teams'. */
    readonly role: HappyAgentSpaceRole;
    readonly members: readonly HappyAgentSpaceMember[];
    readonly nodeCount: number;
    readonly agentCount: number;
    /** What a change of the Space's own fields sends back as `If-Match`. */
    readonly version: string;
    readonly createdAt: number;
    readonly updatedAt: number;
}

/** Where a node sits on the canvas, in canvas units. A higher `z` is drawn on top. */
export interface HappyAgentSpaceNodeLayout {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly z: number;
}

/**
 * A node's Gen UI. `safe` is drawn under the same contract as a Gen UI card in
 * a message; `raw` lifts the card's restrictions (pictures and the wider
 * vocabulary), though tool, secret and handbook actions are still refused.
 */
export interface HappyAgentSpaceGenUi {
    readonly mode: "safe" | "raw";
    readonly document: ConversationGenUiDocument;
}

/** Who made a change: a person directly, or an agent working for one. */
export interface HappyAgentSpaceActor {
    readonly userId: string | null;
    readonly agentId: HappyAgentSessionId | null;
}

/** Where an agent on the canvas stands, as its conversation says. */
export type HappyAgentSpaceAgentStatus =
    | "idle"
    | "thinking"
    | "working"
    | "generating_tools"
    | "running_tools";

/** The agent an agent node stands for, as far as this window knows it. */
export interface HappyAgentSpaceAgent {
    readonly id: HappyAgentSessionId;
    /** `null` until the agent has a title. */
    readonly title: string | null;
    readonly status: HappyAgentSpaceAgentStatus;
    readonly archived: boolean;
}

/** One change in a node's history. */
export interface HappyAgentSpaceChange {
    /** The node's version this change made. */
    readonly version: number;
    /** `layout` is a change of position, size or stacking alone. */
    readonly op: "create" | "update" | "layout" | "delete";
    /** The fields it changed, by their wire names. */
    readonly fields: readonly string[];
    /** What changed, in the words of whoever changed it; agents always give one. */
    readonly description: string | null;
    /** Why it changed; agents always give one. */
    readonly reason: string | null;
    readonly actor: HappyAgentSpaceActor;
    readonly at: number;
}

interface HappyAgentSpaceNodeBase {
    readonly id: HappyAgentSpaceNodeId;
    readonly spaceId: HappyAgentSpaceId;
    readonly title: string | null;
    readonly layout: HappyAgentSpaceNodeLayout;
    /** Starts at 1 and grows by one on every change, layout included. */
    readonly version: number;
    readonly createdAt: number;
    readonly updatedAt: number;
    readonly createdBy: HappyAgentSpaceActor;
    readonly updatedBy: HappyAgentSpaceActor;
    readonly lastChange: HappyAgentSpaceChange | null;
}

/**
 * One node on a Space's canvas. An agent node's title and Gen UI are the
 * agent's own view of itself, which it keeps current; people may only move
 * and resize it. A kind this build does not know keeps its place and is drawn
 * as a placeholder.
 */
export type HappyAgentSpaceNode =
    | (HappyAgentSpaceNodeBase & {
          readonly kind: "genui";
          readonly genUi: HappyAgentSpaceGenUi | null;
      })
    | (HappyAgentSpaceNodeBase & {
          readonly kind: "agent";
          readonly genUi: HappyAgentSpaceGenUi | null;
          readonly agentId: HappyAgentSessionId;
          /** `null` until the window has read the agent. */
          readonly agent: HappyAgentSpaceAgent | null;
      })
    | (HappyAgentSpaceNodeBase & { readonly kind: "unsupported"; readonly type: string });

/** The Spaces the reader may see, for the Spaces list. */
export interface HappyAgentSpacesSnapshot {
    /** True until the first answer, so "no Spaces" is never claimed early. */
    readonly loading: boolean;
    /** Newest first. */
    readonly spaces: readonly HappyAgentSpace[];
    /** Why the last read failed; the list shown is the last one read. */
    readonly error?: UserError;
}

/** One node's history, open beside the canvas. */
export interface HappyAgentSpaceHistory {
    readonly nodeId: HappyAgentSpaceNodeId;
    /** True until the first page answers. */
    readonly loading: boolean;
    /** Newest first. */
    readonly changes: readonly HappyAgentSpaceChange[];
    readonly error?: UserError;
}

/** A person on the server, as a Space's members are named and picked. */
export interface HappyAgentSpacePerson {
    readonly userId: string;
    /** `null` until they save a name. */
    readonly name: string | null;
    readonly photo: { readonly url: string; readonly thumbhash: string } | null;
}

/** A team on the server, as a Space may list it. */
export interface HappyAgentSpaceTeam {
    readonly id: string;
    readonly name: string;
    /** Everyone in it, through the teams inside it too. */
    readonly memberCount: number;
}

/** The members sheet: who is in the Space, and who could be added. */
export interface HappyAgentSpaceMembersSheet {
    /** True until the server's people and teams are read. */
    readonly loading: boolean;
    readonly people: ReadonlyMap<string, HappyAgentSpacePerson>;
    readonly teams: readonly HappyAgentSpaceTeam[];
    /** What the add field is narrowed to, as typed. */
    readonly query: string;
    /** The members whose change is on its way to the cluster, as `kind:id`. */
    readonly saving: ReadonlySet<string>;
    /** Why the last change did not go through. */
    readonly error?: UserError;
}

/** One Space's canvas. */
export interface HappyAgentSpaceSnapshot {
    readonly spaceId: HappyAgentSpaceId;
    /**
     * `loading` until the Space has been read once, `missing` when the cluster
     * has no such Space or the reader may not see it. A Space read before
     * stays `ready` while it is read again.
     */
    readonly status: "loading" | "ready" | "missing";
    readonly space: HappyAgentSpace | null;
    /** Every node, keyed by ID; a node keeps its object while nothing about it changes. */
    readonly nodes: ReadonlyMap<HappyAgentSpaceNodeId, HappyAgentSpaceNode>;
    /**
     * Where other people are dragging nodes right now, by node, from the
     * Space's live frames; nothing is stored. Shown over the node's own layout.
     */
    readonly moving: ReadonlyMap<HappyAgentSpaceNodeId, HappyAgentSpaceNodeLayout>;
    /** The node whose history is open beside the canvas. */
    readonly history?: HappyAgentSpaceHistory;
    /** The members sheet, while it is open. */
    readonly members?: HappyAgentSpaceMembersSheet;
    /** The last change the cluster refused, until another change is made. */
    readonly failure?: UserError;
    /** The last read failed; what was held stays visible and the read is retried. */
    readonly error?: UserError;
}

export interface HappyAgentSpacesStore {
    get(): HappyAgentSpacesSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

export interface HappyAgentSpaceStore {
    get(): HappyAgentSpaceSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Puts a node where a drag or resize let it go. The canvas shows it there
     * at once; the cluster is told once, and its answer moves nothing.
     */
    nodeLayoutUpdate(nodeId: HappyAgentSpaceNodeId, layout: HappyAgentSpaceNodeLayout): void;
    /**
     * Tells the Space's other viewers where a node is being dragged, while it
     * is; nothing is stored. Cheap to call on every pointer move.
     */
    nodeMoving(nodeId: HappyAgentSpaceNodeId, layout: HappyAgentSpaceNodeLayout): void;
    /** Deletes a Gen UI node; refused for an agent node. */
    nodeDelete(nodeId: HappyAgentSpaceNodeId): void;
    /** Opens one node's history beside the canvas, or closes it with `null`. */
    historyOpen(nodeId: HappyAgentSpaceNodeId | null): void;
    membersOpen(): void;
    membersClose(): void;
    membersQueryUpdate(query: string): void;
    /** Adds a person or team, or changes the role of one already in the Space. */
    memberRoleUpdate(kind: "user" | "team", id: string, role: HappyAgentSpaceRole): void;
    memberRemove(kind: "user" | "team", id: string): void;
    [Symbol.dispose](): void;
}
