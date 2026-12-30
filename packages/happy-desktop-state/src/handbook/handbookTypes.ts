import type * as Y from "yjs";
import type { Loadable } from "../conversation/loadable.js";
import type {
    CollaborativeDocumentPresence,
    CollaborativeDocumentPresencePayload,
    CollaborativeDocumentSyncState,
} from "../documents/collaborativeDocumentSync.js";
import type { UserError } from "../types.js";

declare const happyAgentHandbookItemIdBrand: unique symbol;

/** One handbook item, as the server names it. */
export type HappyAgentHandbookItemId = string & { readonly [happyAgentHandbookItemIdBrand]: true };

declare const happyAgentHandbookFolderIdBrand: unique symbol;

/** One handbook folder, as the server names it. */
export type HappyAgentHandbookFolderId = string & {
    readonly [happyAgentHandbookFolderIdBrand]: true;
};

/** Folders nest at most this deep; a top-level folder is level 1. */
export const HAPPY_AGENT_HANDBOOK_FOLDER_DEPTH_MAX = 4;

/**
 * One folder of the handbook. Top-level folders are its categories. Folders
 * are organization, not content: agents are never told when one is made,
 * renamed or moved.
 */
export interface HappyAgentHandbookFolder {
    readonly id: HappyAgentHandbookFolderId;
    /** `null` for a top-level folder. */
    readonly parentId: HappyAgentHandbookFolderId | null;
    readonly name: string;
    /** The icon a top-level folder shows, from desktop's own set; opaque to the server. */
    readonly icon: string | null;
    /** Where it sorts among its siblings; presentation only. */
    readonly order: string;
    /** The person who made it, or whom the agent that made it works for; `null` for an agent working for nobody. */
    readonly createdBy: string | null;
    /** The agent that made it for `createdBy`; `null` when a person did, or on an older server. */
    readonly createdByAgentId: string | null;
    /** It is in the reader's private tree, which only they and their agents see. */
    readonly private: boolean;
    /** Whose private tree it is in; `null` in the team's. */
    readonly ownerUserId: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
}

/** The revision agents follow now, and the change it was published with. */
export interface HappyAgentHandbookApplied {
    readonly revision: number;
    readonly seq: number;
    readonly appliedBy: string;
    readonly appliedAt: number;
    /** The Auto reviewer follows this revision now; false on an older server. */
    readonly security: boolean;
}

/** The ceiling on the applied text of every security page together, the old security policy's. */
export const HAPPY_AGENT_HANDBOOK_SECURITY_BYTES_MAX = 32_768;

/**
 * Why the server could not publish the latest text, which it keeps: every
 * always-in-context item together (`handbook_budget`), or every security page
 * together (`security_budget`), would pass their limit.
 */
export interface HappyAgentHandbookPublishError {
    readonly code: string;
    readonly bytes: number | null;
    readonly limit: number | null;
}

/**
 * One document of the team's handbook. What is written in it, its title,
 * description, whether it is always in context and whether it is a security
 * page reach agents, and the Auto reviewer, on their own.
 */
export interface HappyAgentHandbookItem {
    readonly id: HappyAgentHandbookItemId;
    readonly title: string;
    readonly description: string;
    readonly alwaysInContext: boolean;
    /** The Auto reviewer follows it. Never on a private item; false on an older server. */
    readonly security: boolean;
    /** Where it sorts in the list; presentation only. */
    readonly order: string;
    /** The folder it lives in; `null` for the root. Moving it takes effect at once. */
    readonly folderId: HappyAgentHandbookFolderId | null;
    /** The person who made it, or whom the agent that made it works for; `null` for an agent working for nobody. */
    readonly createdBy: string | null;
    /** The agent that made it; `null` when a person did, or on an older server. */
    readonly createdByAgentId: string | null;
    /** It is in the reader's private tree, which only they and their agents see. */
    readonly private: boolean;
    /** Whose private tree it is in; `null` in the team's. */
    readonly ownerUserId: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
    readonly lastEditorUserId: string | null;
    /** The latest change to its text. */
    readonly draftSeq: number;
    /**
     * Agents do not follow the latest text yet: publishing it failed, as
     * `publishError` says, or it waits for its next edit. False in the moment
     * between typing and its publishing.
     */
    readonly pending: boolean;
    /** Why the latest text could not be published; `null` when nothing stopped it. */
    readonly publishError: HappyAgentHandbookPublishError | null;
    /** What agents follow now; `null` for an item never published. */
    readonly applied: HappyAgentHandbookApplied | null;
}

/**
 * Two versions of an item's text, as Markdown, for the reader to compare. The
 * server serves versions, not diffs; the comparison is drawn where it is shown.
 */
export interface HappyAgentHandbookComparison {
    readonly before: string;
    readonly after: string;
}

/** One published version of an item: what agents were given, by whom, and why. */
export interface HappyAgentHandbookRevision {
    readonly revision: number;
    /** The change it was published with. */
    readonly seq: number;
    readonly title: string;
    readonly description: string;
    readonly alwaysInContext: boolean;
    /** The Auto reviewer followed it while it was current; false on an older server. */
    readonly security: boolean;
    readonly appliedBy: string;
    readonly appliedAt: number;
    /** Whose edits it published, the people agents wrote for included. */
    readonly contributors: readonly string[];
    /** The agents whose edits it published; empty on an older server. */
    readonly contributorAgentIds: readonly string[];
    readonly changesetId: string;
    readonly note: string | null;
}

/**
 * A run of changes by one author with no pause over five minutes, as the
 * server grouped them. It never spans a revision.
 */
export interface HappyAgentHandbookSession {
    readonly fromSeq: number;
    readonly toSeq: number;
    readonly actor: { readonly userId: string | null; readonly agentId: string | null };
    readonly startedAt: number;
    readonly endedAt: number;
    readonly changes: number;
    /** The revision published exactly at its end, when one was. */
    readonly appliedRevision: number | null;
}

/**
 * What the reader may do with the team's handbook; everyone may read it. In
 * their own private tree they may do everything, whatever their role.
 */
export interface HappyAgentHandbookAccess {
    /** Create items and edit their text and metadata, which publishes them. */
    readonly edit: boolean;
    /** Make, rename, move and delete folders, and move items between them. */
    readonly organize: boolean;
    /** Remove items. */
    readonly apply: boolean;
    /** Change or remove a security page, and make an item one or not, on top of `edit` or `apply`. */
    readonly security: boolean;
}

/**
 * What the reader may do with one folder or item, or in the root (`null`):
 * everything in their private tree, which is the only private tree they are
 * shown, and what `access` grants in the team's.
 */
export function happyAgentHandbookAccessOf(
    access: HappyAgentHandbookAccess,
    entry: { readonly private: boolean } | null | undefined,
): HappyAgentHandbookAccess {
    return entry?.private === true ? HANDBOOK_ACCESS_ALL : access;
}

// A private item is never a security page, so nothing in the private tree needs `security`.
const HANDBOOK_ACCESS_ALL: HappyAgentHandbookAccess = {
    edit: true,
    organize: true,
    apply: true,
    security: false,
};

/**
 * Whether changing or removing the item needs `security` too: it is a
 * security page, or the revision agents follow is one.
 */
export function happyAgentHandbookSecurityHeld(item: HappyAgentHandbookItem): boolean {
    return item.security || item.applied?.security === true;
}

/** Whether the reader may write in the item: `edit`, and `security` for a security page. */
export function happyAgentHandbookEditable(
    access: HappyAgentHandbookAccess,
    item: HappyAgentHandbookItem,
): boolean {
    const granted = happyAgentHandbookAccessOf(access, item);
    return granted.edit && (granted.security || !happyAgentHandbookSecurityHeld(item));
}

/** Whether the reader may remove the item: `apply`, and `security` for a security page. */
export function happyAgentHandbookRemovable(
    access: HappyAgentHandbookAccess,
    item: HappyAgentHandbookItem,
): boolean {
    const granted = happyAgentHandbookAccessOf(access, item);
    return granted.apply && (granted.security || !happyAgentHandbookSecurityHeld(item));
}

/**
 * Why the reader can't make the item a security page or stop it being one;
 * undefined when they can. A private item never is one, and only an owner
 * changes it.
 */
export function happyAgentHandbookSecurityLocked(
    access: HappyAgentHandbookAccess,
    item: HappyAgentHandbookItem,
): "private" | "owner" | undefined {
    if (item.private) return "private";
    return access.edit && access.security ? undefined : "owner";
}

/** The reader's private root: it can't be renamed, moved, deleted or given another icon. */
export function happyAgentHandbookPrivateRoot(folder: HappyAgentHandbookFolder): boolean {
    return folder.private && folder.parentId === null;
}

/** Metadata the reader typed that the server has not confirmed yet. */
export interface HappyAgentHandbookMetadataEdit {
    readonly title?: string;
    readonly description?: string;
    readonly alwaysInContext?: boolean;
    readonly security?: boolean;
    /** A change is on its way. */
    readonly saving: boolean;
    /** Why the server refused the last one; the typed value stays to be tried again. */
    readonly error?: UserError;
}

/** What a folder dialog makes or changes. */
export type HappyAgentHandbookFolderEditTarget =
    | { readonly kind: "create"; readonly parentId: HappyAgentHandbookFolderId | null }
    | { readonly kind: "edit"; readonly folderId: HappyAgentHandbookFolderId };

/** The dialog that names a new folder, or renames one, while it is open. */
export interface HappyAgentHandbookFolderEdit {
    readonly target: HappyAgentHandbookFolderEditTarget;
    readonly name: string;
    /** Shown only for a top-level folder. */
    readonly icon: string | null;
    readonly saving: boolean;
    /** Why the server refused it, such as a sibling with that name. */
    readonly error?: UserError;
}

/** What the "Move to…" picker moves. */
export type HappyAgentHandbookMoveTarget =
    | { readonly kind: "item"; readonly itemId: HappyAgentHandbookItemId }
    | { readonly kind: "folder"; readonly folderId: HappyAgentHandbookFolderId };

/** The "Move to…" picker, while it is open. */
export interface HappyAgentHandbookMove {
    readonly target: HappyAgentHandbookMoveTarget;
    /** The folder being moved into; `null` for the root. */
    readonly moving?: HappyAgentHandbookFolderId | null;
    readonly error?: UserError;
}

/** The handbook page: every folder and item in order, who may do what, and its dialogs. */
export interface HappyAgentHandbookSnapshot {
    /** `loading` until the first read lands. */
    readonly status: "loading" | "ready";
    /** Why the list could not be read; a later read clears it. */
    readonly error?: UserError;
    /** Every folder, in the server's order; siblings share a `parentId`. */
    readonly folders: readonly HappyAgentHandbookFolder[];
    /** Every item not removed, in the server's order. */
    readonly items: readonly HappyAgentHandbookItem[];
    /** What the reader typed in the home's search box; filtering it is the page's. */
    readonly search: string;
    readonly access: HappyAgentHandbookAccess;
    /**
     * The server keeps its security policy as security pages: items take
     * `security`, and the Auto reviewer follows them
     * (`capabilities.handbookSecurity`). An older server has neither.
     */
    readonly securityPages: boolean;
    /** Metadata typed here and not confirmed yet, by item. */
    readonly edits: ReadonlyMap<HappyAgentHandbookItemId, HappyAgentHandbookMetadataEdit>;
    /** The history panel is open beside the editor. */
    readonly historyOpen: boolean;
    readonly folderEdit?: HappyAgentHandbookFolderEdit;
    readonly move?: HappyAgentHandbookMove;
    /**
     * Why the last item create or remove, or folder delete, did not
     * happen. It stands until the reader dismisses it or tries another.
     */
    readonly failure?: UserError;
}

export interface HappyAgentHandbookStore {
    get(): HappyAgentHandbookSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Makes an empty item in a folder (`null` for the root) and answers its ID
     * once the server has it. A refusal rejects, and also stands in `failure`.
     */
    itemCreate(
        title: string,
        folderId: HappyAgentHandbookFolderId | null,
    ): Promise<HappyAgentHandbookItemId>;
    titleUpdate(itemId: HappyAgentHandbookItemId, value: string): void;
    descriptionUpdate(itemId: HappyAgentHandbookItemId, value: string): void;
    alwaysInContextUpdate(itemId: HappyAgentHandbookItemId, value: boolean): void;
    /**
     * Makes the item a security page, or stops it being one. It takes the
     * `security` right, and never happens to a private item.
     */
    securityUpdate(itemId: HappyAgentHandbookItemId, value: boolean): void;
    /**
     * Takes the item out of the handbook; its history stays readable. Answers
     * whether it was removed; a refusal stands in `failure`.
     */
    itemRemove(itemId: HappyAgentHandbookItemId): Promise<boolean>;
    failureDismiss(): void;
    searchUpdate(value: string): void;
    /** Opens the dialog that names a new folder in `parentId` (`null` for a category). */
    folderCreateOpen(parentId: HappyAgentHandbookFolderId | null): void;
    /** Opens the dialog that renames a folder, and picks a category's icon. */
    folderEditOpen(folderId: HappyAgentHandbookFolderId): void;
    folderNameUpdate(value: string): void;
    folderIconUpdate(value: string | null): void;
    /** Creates or renames the folder; the dialog closes once the server has it. */
    folderSubmit(): void;
    folderEditClose(): void;
    /** Deletes an empty folder; a refusal stands in `failure`. */
    folderDelete(folderId: HappyAgentHandbookFolderId): void;
    moveOpen(target: HappyAgentHandbookMoveTarget): void;
    /** Moves the picker's target into a folder (`null` for the root); it closes once moved. */
    moveSubmit(folderId: HappyAgentHandbookFolderId | null): void;
    moveClose(): void;
    historyToggle(): void;
    /** One item's live text, kept while this store lives. */
    draft(itemId: HappyAgentHandbookItemId): HappyAgentHandbookDraftStore;
    /** One item's history, kept while this store lives. */
    history(itemId: HappyAgentHandbookItemId): HappyAgentHandbookHistoryStore;
    [Symbol.dispose](): void;
}

export type HappyAgentHandbookDraftSync = CollaborativeDocumentSyncState;
export type HappyAgentHandbookDraftPresence = CollaborativeDocumentPresence;
export type HappyAgentHandbookDraftPresencePayload = CollaborativeDocumentPresencePayload;

/** One item's text, written by everyone at once. */
export type HappyAgentHandbookDraftSnapshot =
    | {
          readonly itemId: HappyAgentHandbookItemId;
          /** Not read yet. A read that failed is retried, and says why meanwhile. */
          readonly status: "loading";
          readonly error?: UserError;
      }
    | { readonly itemId: HappyAgentHandbookItemId; readonly status: "missing" }
    | {
          readonly itemId: HappyAgentHandbookItemId;
          readonly status: "live";
          /** The shared document; the editor writes in it and everyone's changes merge in it. */
          readonly ydoc: Y.Doc;
          readonly sync: HappyAgentHandbookDraftSync;
          /** Everyone else with the item open, by window. */
          readonly presence: readonly HappyAgentHandbookDraftPresence[];
          /** The server refused what was written here, which stays in the document unsaved. */
          readonly failure?: UserError;
          /** The text's first level-1 heading as it stands now: the page's title. */
          readonly heading?: string;
      };

export interface HappyAgentHandbookDraftStore {
    get(): HappyAgentHandbookDraftSnapshot;
    subscribe(listener: () => void): () => void;
    presenceUpdate(payload: HappyAgentHandbookDraftPresencePayload): void;
    /** While the reader's pointer is down in the text, everyone else's changes wait. */
    pointerPressUpdate(pressed: boolean): void;
    [Symbol.dispose](): void;
}

/** One row of an item's history: a published revision, or a session of edits before one. */
export type HappyAgentHandbookHistoryEntry =
    | {
          readonly kind: "revision";
          readonly key: string;
          readonly revision: HappyAgentHandbookRevision;
          /** Whether the revision before it was a security page; `null` for the first read. */
          readonly securityBefore: boolean | null;
      }
    | {
          readonly kind: "session";
          readonly key: string;
          readonly session: HappyAgentHandbookSession;
      };

/** One item's history, newest first: what was published, and the edits between. */
export interface HappyAgentHandbookHistorySnapshot {
    readonly itemId: HappyAgentHandbookItemId;
    readonly status: "loading" | "ready";
    readonly error?: UserError;
    readonly entries: readonly HappyAgentHandbookHistoryEntry[];
    /** Older sessions remain to be read. */
    readonly more: boolean;
    readonly loadingMore: boolean;
    /** The text before and after each entry the reader opened, by entry key. */
    readonly expanded: ReadonlyMap<string, Loadable<HappyAgentHandbookComparison>>;
    /** The entry whose version is being restored. */
    readonly restoring?: string;
    readonly restoreError?: UserError;
}

export interface HappyAgentHandbookHistoryStore {
    get(): HappyAgentHandbookHistorySnapshot;
    subscribe(listener: () => void): () => void;
    sessionsMore(): void;
    /** Opens an entry to the text before and after it, or closes it. */
    entryToggle(key: string): void;
    /** Makes an entry's version the item's text again, as a new change. */
    entryRestore(key: string): void;
    [Symbol.dispose](): void;
}
