/**
 * What the Happy Agent's search finds, as closed product variants. The
 * wire results are projected here at the state boundary; each keeps its
 * search key, `<type>:<id>`, which is how it is fused with what this
 * window found on its own.
 */

import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type {
    HappyAgentEntityIcon,
    HappyAgentGroupId,
    HappyAgentProjectId,
    HappyAgentSessionId,
    HappyAgentWorktreeId,
} from "../happyAgent/happyAgentTypes.js";
import type {
    HappyAgentCalendarEventId,
    HappyAgentSurfaceTodoId,
} from "../artifacts/artifactContentTypes.js";
import type { HappyAgentSurfaceId } from "../surfaces/surfaceTypes.js";
import type {
    HappyMessagingChannelId,
    HappyMessagingMessageId,
} from "../messaging/messagingTypes.js";
import type { HappyAgentVaultItemId } from "../vaults/vaultTypes.js";
import type { CommandPaletteScope } from "./commandPaletteStore.js";

interface HappyAgentSearchHitFields {
    /** `<type>:<id>`, the same key a local row for the same thing carries. */
    readonly key: string;
    /** 1-based position in the Happy Agent's own fused list. */
    readonly rank: number;
}

/** The app's own pages a search can find: the places a New Tab's Go to offers. */
export type HappyAgentSearchPageId =
    | "spaces"
    | "plugins"
    | "automations"
    | "widgets"
    | "artifacts"
    | "activity"
    | "handbook"
    | "memory"
    | "files"
    | "quests";

export const HAPPY_AGENT_SEARCH_PAGE_IDS: ReadonlySet<string> = new Set<HappyAgentSearchPageId>([
    "spaces",
    "plugins",
    "automations",
    "widgets",
    "artifacts",
    "activity",
    "handbook",
    "memory",
    "files",
    "quests",
]);

export type HappyAgentSearchHit =
    /** One of the app's own pages, which the Happy Agent finds only where the reader can open it. */
    | (HappyAgentSearchHitFields & {
          readonly type: "page";
          readonly pageId: HappyAgentSearchPageId;
          /** Its English name; the window shows its own word for it. */
          readonly name: string;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "vault_file";
          readonly surfaceId: HappyAgentSurfaceId;
          readonly fileId: HappyAgentVaultItemId;
          readonly name: string;
          /** Where it is in its vault, from the root, ending in its own name. */
          readonly path: string;
          readonly kind: "file" | "artifact";
          readonly match: "name" | "content" | "path";
          /** The file inside a vault app holding the text of a content match. */
          readonly innerPath: string | null;
          readonly line: number | null;
          readonly snippet: string | null;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "vault_folder";
          readonly surfaceId: HappyAgentSurfaceId;
          readonly folderId: HappyAgentVaultItemId;
          readonly name: string;
          readonly path: string;
          readonly match: "name" | "path";
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "document";
          /** The document artifact it was found in. */
          readonly artifactId: HappyAgentArtifactId;
          readonly name: string;
          readonly match: "name" | "content";
          readonly line: number | null;
          readonly snippet: string | null;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "message";
          /** The conversation it was written in. */
          readonly agentId: HappyAgentSessionId;
          readonly messageId: string;
          /** Who wrote it: a person, or an agent. */
          readonly role: "user" | "agent";
          /** At most 200 characters of the line where a query word first appears. */
          readonly snippet: string;
          readonly createdAt: number;
          /** Where the conversation is, as on its `agent` hit; `null` when unknown. */
          readonly workspaceId: HappyAgentGroupId | null;
          readonly projectId: HappyAgentProjectId | null;
          /**
           * The chat that started this one, for a sub-agent or subtask; absent for a
           * top-level chat, and from a Happy Agent too old to say.
           */
          readonly parentAgentId?: HappyAgentSessionId;
          /**
           * How many messages in this chat the words were found in, when the Happy
           * Agent says. A lower bound: it counts within the matches it scanned.
           */
          readonly agentMatchCount?: number;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "todo";
          /** The todo list artifact it is in. */
          readonly artifactId: HappyAgentArtifactId;
          readonly todoId: HappyAgentSurfaceTodoId;
          readonly text: string;
          readonly status: "active" | "completed";
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "calendar_event";
          /** The calendar artifact it is on. */
          readonly artifactId: HappyAgentArtifactId;
          readonly eventId: HappyAgentCalendarEventId;
          readonly title: string;
          readonly allDay: boolean;
          /** Epoch milliseconds of the next occurrence, or the last one's once the series has ended. */
          readonly start: number;
          /** `content` when the words were in its notes or location rather than its title. */
          readonly match: "name" | "content";
          readonly snippet: string | null;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "space";
          readonly spaceId: string;
          readonly title: string;
          readonly joined: boolean;
          readonly publishedVersion: number | null;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "artifact";
          readonly artifactId: HappyAgentArtifactId;
          readonly title: string;
          /** The artifact's type as the Happy Agent names it; the set grows. */
          readonly artifactType: string;
          readonly match: "name" | "content";
          readonly snippet: string | null;
      })
    /** A vault of a Happy Cloud server, which has no Surfaces; a Happy Agent's is a `surface`. */
    | (HappyAgentSearchHitFields & {
          readonly type: "vault";
          readonly surfaceId: HappyAgentSurfaceId;
          readonly name: string;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "surface";
          readonly surfaceId: HappyAgentSurfaceId;
          /** The catalog's Surface type as the Happy Agent names it; the set grows. */
          readonly surfaceType: string;
          readonly name: string;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "agent";
          readonly agentId: HappyAgentSessionId;
          readonly title: string;
          readonly kind: "chat" | "task" | "subtask" | "bot";
          readonly archived: boolean;
          /** The workspace holding the conversation, a project's own for its root; `null` when unknown. */
          readonly workspaceId: HappyAgentGroupId | null;
          /** The project owning that workspace; `null` for bots, tasks, and their subtasks. */
          readonly projectId: HappyAgentProjectId | null;
          /**
           * The chat that started this one, for a sub-agent or subtask; absent for a
           * top-level chat, and from a Happy Agent too old to say.
           */
          readonly parentAgentId?: HappyAgentSessionId;
          /**
           * How many messages in this chat the words were found in, when the Happy
           * Agent says. A lower bound: it counts within the matches it scanned.
           */
          readonly agentMatchCount?: number;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "project";
          readonly projectId: HappyAgentProjectId;
          readonly name: string;
          readonly archived: boolean;
      })
    /**
     * A quest agents made on a Happy Cloud server (`features.quests`),
     * unrelated to a Happy Agent's `project`; found only while the flag is on.
     */
    | (HappyAgentSearchHitFields & {
          readonly type: "quest";
          readonly questId: string;
          readonly name: string;
          /** Its picture's address, and which icon it is when it is one; null without one. */
          readonly avatar: {
              readonly url: string;
              readonly thumbhash: string;
              readonly icon?: HappyAgentEntityIcon;
          } | null;
          readonly ownerUserId: string;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "workspace";
          readonly workspaceId: HappyAgentWorktreeId;
          readonly projectId: HappyAgentProjectId;
          readonly name: string;
          readonly archived: boolean;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "user";
          readonly userId: string;
          readonly name: string;
          /** Their photo, from the team the connection already holds; absent without one. */
          readonly imageUrl?: string;
      })
    /** A task, joined or not, left, archived, or a draft of the reader's own (`capabilities.searchV2`). */
    | (HappyAgentSearchHitFields & {
          readonly type: "task";
          readonly taskId: string;
          /** The task's own conversation. */
          readonly agentId: HappyAgentSessionId;
          readonly title: string;
          readonly joined: boolean;
          readonly left: boolean;
          readonly archived: boolean;
          readonly draft: boolean;
          readonly inFolder: boolean;
      })
    /** A bot the reader sees, in their sidebar or not. */
    | (HappyAgentSearchHitFields & {
          readonly type: "bot";
          readonly botId: string;
          readonly name: string;
          readonly username: string;
          readonly archived: boolean;
          /** The reader's own conversation with it, or `null` while they have none. */
          readonly agentId: HappyAgentSessionId | null;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "automaton";
          readonly automatonId: string;
          readonly name: string;
          readonly username: string;
          readonly archived: boolean;
          readonly agentId: HappyAgentSessionId;
      })
    /** A public channel, or a channel or direct message the reader is in. */
    | (HappyAgentSearchHitFields & {
          readonly type: "channel";
          readonly channelId: string;
          readonly kind: "channel" | "dm";
          /** A direct message's is the other members' names. */
          readonly name: string;
          readonly joined: boolean;
          readonly archived: boolean;
      })
    | (HappyAgentSearchHitFields & {
          /** What someone said in a channel or direct message (4.2). */
          readonly type: "channel_message";
          readonly channelId: HappyMessagingChannelId;
          readonly messageId: HappyMessagingMessageId;
          /** Who said it; null once they left the server. */
          readonly authorUserId: string | null;
          readonly snippet: string;
          readonly createdAt: number;
      })
    | (HappyAgentSearchHitFields & {
          readonly type: "skill";
          readonly skillId: string;
          readonly name: string;
          readonly description: string;
      });

/** What the Happy Agent's search has answered for the palette's query. */
export type HappyAgentSearchSnapshot =
    /** Nothing asked, or a Happy Agent without search: the window's own answer stands alone. */
    | { readonly status: "off" }
    | {
          readonly status: "searching";
          readonly query: string;
          readonly scope: CommandPaletteScope;
      }
    | {
          readonly status: "ready";
          /** The trimmed query these hits answer; a palette showing another query shows none of them. */
          readonly query: string;
          /** The scope these hits answer; a narrowed one asked only for its own kinds. */
          readonly scope: CommandPaletteScope;
          readonly hits: readonly HappyAgentSearchHit[];
          /** Some of what it searches missed its time budget, so more may exist. */
          readonly partial: boolean;
          /**
           * A search of `capabilities.searchV2`, which finds only what the reader
           * may open: a conversation no list here holds is still theirs to open.
           */
          readonly openable: boolean;
      }
    /** The Happy Agent could not answer; the window's own answer stands alone. */
    | {
          readonly status: "failed";
          readonly query: string;
          readonly scope: CommandPaletteScope;
      };
