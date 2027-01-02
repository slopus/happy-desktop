import type { HappyAgentEntityIcon } from "../happyAgent/happyAgentTypes.js";

/*
 * What a quest holds on a server that says `capabilities.questMissions`: one
 * tree of quests, missions and mission tasks, each a *node*. How a node reads
 * (its fields, their order, its statuses and their words) is the server's to
 * say, in its resolved view; nothing here knows a priority or a status by name.
 * A mission's task is a todo of the mission, never an agent's task.
 */

export type QuestNodeKind = "quest" | "mission" | "task";
export type QuestStatusCategory = "todo" | "active" | "blocked" | "done" | "canceled";
export type QuestTone = "neutral" | "info" | "success" | "warning" | "danger";

/** One status a kind of node may have, as its view defines it. */
export interface QuestStatusView {
    readonly id: string;
    readonly label: string;
    readonly category: QuestStatusCategory;
    readonly order: number;
    readonly tone: QuestTone;
    /** One turned off is shown in view settings alone. */
    readonly enabled: boolean;
}

/** What draws a field's value: memory's own components, and people. */
export type QuestFieldComponent =
    | "text"
    | "badge"
    | "link"
    | "date"
    | "number"
    | "progress"
    | "markdown"
    | "entity"
    | "people";

export type QuestFieldPlace = "row" | "detail";

export type QuestFieldValueType = "text" | "number" | "boolean" | "timestamp" | "json" | "entity";

export interface QuestFieldOption {
    readonly value: string;
    readonly label: string;
    readonly tone: QuestTone;
}

/** One field of a kind of node: which memory predicate it is, and how it is shown. */
export interface QuestFieldView {
    readonly predicate: string;
    readonly label: string;
    readonly enabled: boolean;
    readonly order: number;
    readonly places: readonly QuestFieldPlace[];
    readonly component: QuestFieldComponent;
    /** The values offered for it; absent for one written freely. */
    readonly options?: readonly QuestFieldOption[];
    readonly valueType: QuestFieldValueType;
    /** Whether it holds several values. */
    readonly many: boolean;
}

/** How one kind of node is shown: its fields and its statuses, each in order. */
export interface QuestKindView {
    readonly fields: readonly QuestFieldView[];
    readonly statuses: readonly QuestStatusView[];
}

export interface QuestView {
    readonly quest: QuestKindView;
    readonly mission: QuestKindView;
    readonly task: QuestKindView;
}

/** A field that names another record of the team's memory. */
export interface QuestFieldLink {
    readonly id: string;
    readonly name: string | null;
    readonly baseType: string | null;
    readonly baseId: string | null;
}

/** Structured data, as its JSON text. It is read, never edited here. */
export interface QuestFieldJson {
    readonly json: string;
}

export type QuestFieldScalar = string | number | boolean | QuestFieldLink | QuestFieldJson;
/** A field's value; several of them where the field holds many. */
export type QuestFieldValue = QuestFieldScalar | readonly QuestFieldScalar[];

/** Who works on a node or may: a person, or an agent. */
export interface QuestActorRef {
    readonly kind: "user" | "agent";
    readonly id: string;
}

/** Who did something in a quest. An agent carries the name its conversation had. */
export interface QuestAuthor extends QuestActorRef {
    /** An agent the reader may not see: it has no ID or name here. */
    readonly hidden: boolean;
    /** The person an agent acted for. */
    readonly userId: string | null;
    readonly title: string | null;
}

/** An agent at work on a node, or how many the reader may not see are. */
export type QuestWorker =
    | {
          readonly kind: "agent";
          readonly agentId: string;
          readonly taskId: string | null;
          readonly title: string;
          /** Its conversation runs right now. */
          readonly running: boolean;
          readonly note: string | null;
          readonly since: number | null;
      }
    | { readonly kind: "hidden"; readonly count: number };

export interface QuestProgressCounts {
    /** Every one but the canceled. */
    readonly total: number;
    readonly todo: number;
    readonly active: number;
    readonly blocked: number;
    readonly done: number;
    readonly canceled: number;
}

/** How far a quest's or a mission's tasks are. */
export interface QuestProgress extends QuestProgressCounts {
    /** Those of `blocked` that wait on somebody. */
    readonly blockedOnPeople: number;
    readonly blockedOn: readonly { readonly userId: string; readonly count: number }[];
    /** A quest's missions, by their own statuses. */
    readonly missions?: QuestProgressCounts;
}

/** Questions not answered yet in a node and below it. */
export interface QuestOpenNeeds {
    readonly me: number;
    readonly people: number;
    readonly human: number;
}

/** What was spent; `costComplete` false means part of it was never reported as money. */
export interface QuestAmounts {
    readonly costUsd: number;
    readonly costComplete: boolean;
    readonly creditsUsd: number;
}

export interface QuestNodeAvatar {
    readonly url: string;
    readonly thumbhash: string;
    readonly icon?: HappyAgentEntityIcon;
}

/** One quest, mission or mission task. */
export interface QuestNode {
    readonly id: string;
    readonly kind: QuestNodeKind;
    readonly questId: string;
    /** The mission a task belongs to; null for a quest and a mission. */
    readonly missionId: string | null;
    readonly title: string;
    /** The ID of one of its view's statuses. */
    readonly status: string;
    readonly category: QuestStatusCategory;
    /** By predicate name, the fields without a property of their own here. */
    readonly fields: Readonly<Record<string, QuestFieldValue>>;
    readonly blockedOn: readonly string[];
    readonly blockedReason: string | null;
    readonly assignees: readonly QuestActorRef[];
    readonly ownerUserId: string | null;
    readonly rank: string;
    readonly archived: boolean;
    readonly progress?: QuestProgress;
    readonly workers: readonly QuestWorker[];
    readonly openNeeds: QuestOpenNeeds;
    readonly createdAt: number;
    readonly updatedAt: number;
    /** Grows with every change to this node's own values, never with computed ones. */
    readonly version: number;
    /** A quest's own; absent on a mission and a task. */
    readonly quest?: QuestNodeQuest;
}

/** What only a quest has: the task it is, its picture, and its spending. */
export interface QuestNodeQuest {
    readonly taskId: string | null;
    readonly agentId: string;
    readonly avatar: QuestNodeAvatar | null;
    readonly private: boolean;
    readonly spend: QuestAmounts;
}

/** A node named by something else: a feed item, a post, a path. */
export interface QuestNodeName {
    readonly id: string;
    readonly kind: QuestNodeKind;
    readonly title: string;
}

/** An agent that can be named: neither hidden nor a count of those that are. */
export type QuestAgent = Extract<QuestWorker, { readonly kind: "agent" }>;

/**
 * Lets an agent, and everything below it, prove to outside services that it
 * works for one node: its tokens may name that node and what is above it. Only
 * the quest's owner and the quest's own agent give one. It is no assignment,
 * and neither joining a quest nor working on something gives one.
 */
export interface QuestGrant {
    readonly agent: QuestAgent;
    readonly node: QuestNodeName;
    readonly by: QuestAuthor;
    readonly at: number;
    readonly reason: string | null;
}

/** Those the reader may see, the oldest first, and how many are of agents they may not. */
export interface QuestGrants {
    readonly given: readonly QuestGrant[];
    readonly hidden: number;
}

/** The longest reason a grant takes. */
export const QUEST_GRANT_REASON_MOST = 500;

/** A node's own page. */
export interface QuestNodeDetail {
    readonly node: QuestNode;
    /** Of exactly this node, not of what is below it; null where the server has no grants. */
    readonly grants: QuestGrants | null;
    /** Whether the reader may give and take back grants here, as the quest's owner. */
    readonly canGrant: boolean;
    /** Its parents, the quest first; empty for a quest. */
    readonly path: readonly QuestNodeName[];
    readonly documentId: string | null;
    readonly workflowDocumentId: string | null;
    readonly view: QuestView;
    /** What `PATCH …/view` checks: it grows with the node's own view alone. */
    readonly viewVersion: number;
    readonly counts: { readonly feed: number; readonly artifacts: number; readonly posts: number };
}

/** A picture, video or file attached to an update, a post or a comment. */
export interface QuestAttachment {
    readonly id: string;
    readonly name: string;
    readonly mimeType: string;
    readonly size: number;
    readonly kind: "image" | "video" | "file";
    readonly width?: number;
    readonly height?: number;
    readonly thumbhash?: string;
}

/**
 * An artifact as a quest names it: one of the team's catalog, or a task that
 * is an artifact, whose ID is its agent's. One may have the other's ID, so
 * both together tell it apart.
 */
export interface QuestArtifactName {
    readonly kind: "catalog" | "task";
    readonly artifactId: string;
}

export const questArtifactKey = (artifact: QuestArtifactName): string =>
    `${artifact.kind}:${artifact.artifactId}`;

/** An artifact linked to a node. */
export interface QuestArtifact extends QuestArtifactName {
    readonly title: string;
    readonly type: string | null;
    readonly by: QuestAuthor | null;
    readonly at: number;
    /** The node it is linked to, which may be below the one asked about. */
    readonly node: QuestNodeName;
}

/** One field an update changed, in the words the view had then. */
export interface QuestChange {
    readonly predicate: string;
    readonly label: string;
    readonly from: QuestFieldValue | null;
    readonly to: QuestFieldValue | null;
    readonly fromLabel?: string;
    readonly toLabel?: string;
}

export type QuestFeedKind =
    | "update"
    | "artifact"
    | "post"
    | "work"
    | "member"
    | "created"
    | "grant";

/** What ended a grant that nobody took back. */
export type QuestGrantCause = "left" | "archived" | "moved" | "owner_changed";

export interface QuestFeedItem {
    readonly id: string;
    readonly node: QuestNodeName;
    readonly at: number;
    readonly by: QuestAuthor;
    readonly kind: QuestFeedKind;
    readonly text: string;
    readonly changes: readonly QuestChange[];
    readonly artifacts: readonly QuestArtifact[];
    readonly attachments: readonly QuestAttachment[];
    readonly postId: string | null;
    readonly work: {
        readonly agent: QuestWorker;
        readonly action: "started" | "stopped";
        readonly nodes: readonly QuestNodeName[];
        readonly note: string | null;
    } | null;
    readonly member: {
        readonly agent: QuestWorker;
        readonly action: "joined" | "left";
    } | null;
    readonly grant: {
        readonly agent: QuestWorker;
        readonly action: "given" | "taken_back" | "ended";
        /** Null unless it ended, and for a cause this build does not know. */
        readonly cause: QuestGrantCause | null;
        /** Why it was given. */
        readonly reason: string | null;
    } | null;
}

/** Who a post or a comment asks for an answer; nobody when absent. */
export type QuestNeeds =
    | { readonly kind: "user"; readonly userIds: readonly string[] }
    | { readonly kind: "human" };

export interface QuestPost {
    readonly id: string;
    readonly node: QuestNodeName;
    readonly title: string;
    readonly text: string;
    readonly attachments: readonly QuestAttachment[];
    readonly by: QuestAuthor;
    readonly needs: QuestNeeds | null;
    readonly resolvedAt: number | null;
    readonly resolvedBy: QuestAuthor | null;
    readonly commentCount: number;
    readonly lastActivityAt: number;
    readonly createdAt: number;
    readonly editedAt: number | null;
    /** What is left of a deleted one that has replies. */
    readonly deleted: boolean;
}

export interface QuestComment {
    readonly id: string;
    readonly postId: string;
    readonly parentId: string | null;
    readonly text: string;
    readonly attachments: readonly QuestAttachment[];
    readonly by: QuestAuthor;
    readonly needs: QuestNeeds | null;
    readonly resolvedAt: number | null;
    readonly resolvedBy: QuestAuthor | null;
    readonly createdAt: number;
    readonly editedAt: number | null;
    readonly deleted: boolean;
}

export type QuestPostsFilter = "all" | "needs_me" | "needs_human" | "unanswered";

/** Amounts with the tokens behind them, for one row of a breakdown. */
export interface QuestSpendAmounts extends QuestAmounts {
    readonly tokens: number;
}

export interface QuestSpend extends QuestSpendAmounts {
    readonly byModel: readonly {
        readonly provider: string;
        readonly model: string;
        readonly tokens: number;
    }[];
    /** `nodeId` null is what was spent on no mission. */
    readonly byMission: readonly (QuestSpendAmounts & {
        readonly nodeId: string | null;
        readonly title: string | null;
    })[];
    /** Agent tasks; those the reader may not see are one row with `hidden` of them. */
    readonly byTask: readonly (QuestSpendAmounts & {
        readonly taskId: string | null;
        readonly agentId: string | null;
        readonly title: string | null;
        readonly hidden: number;
    })[];
    readonly byDay: readonly (QuestSpendAmounts & { readonly day: string })[];
    /** When counting began, where earlier spending could not be told exactly. */
    readonly since: number | null;
}

/** Someone a quest names, with the photo the server keeps of them. */
export interface QuestPerson {
    readonly id: string;
    readonly name: string | null;
    readonly imageUrl?: string;
}

/** The predicates that are properties of a node rather than entries of its `fields`. */
export const QUEST_PREDICATE_STATUS = "quest/status";
export const QUEST_PREDICATE_BLOCKED_ON = "quest/blocked_on";
export const QUEST_PREDICATE_BLOCKED_REASON = "quest/blocked_reason";
export const QUEST_PREDICATE_ASSIGNEE = "quest/assignee";
export const QUEST_PREDICATE_OWNER = "core/owner";
/** An ordinary field, named here only to say when one still to be done is late. */
export const QUEST_PREDICATE_DUE = "quest/due";
