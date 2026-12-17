import type {
    HappyAgentTaskPinGlyph,
    HappyAgentTaskPinIcon,
} from "../happyAgent/happyAgentTaskPins.js";
import type { UserError } from "../types.js";

declare const happyAgentFolderIdBrand: unique symbol;

/**
 * Branded identifier of a sidebar folder (docs/sidebar-folders-mentions-presence.md, 1).
 * A folder made here is named here, so a retried creation finds its first attempt's folder.
 */
export type HappyAgentFolderId = string & { readonly [happyAgentFolderIdBrand]: true };

/** The longest folder name the server takes, after trimming. */
export const HAPPY_AGENT_FOLDER_NAME_MAX = 64;

/** What a folder can hold. */
export type HappyAgentFolderItemKind = "task" | "bot" | "automaton" | "channel" | "space";

/**
 * One thing a folder holds, always typed: a task, a bot (each reader opens
 * their own conversation with it), an automaton, a channel or DM, or a Space,
 * by its own ID.
 */
export interface HappyAgentFolderItemRef {
    readonly kind: HappyAgentFolderItemKind;
    readonly id: string;
}

/** Who sees a folder: its owner alone, every member, or the members named (owner included). */
export type HappyAgentFolderAudience =
    | { readonly kind: "private" }
    | { readonly kind: "everyone" }
    | { readonly kind: "users"; readonly userIds: readonly string[] };

/**
 * A folder's mark: the same glyph or uploaded picture a pin group wore, or
 * one emoji (1.11), kept as the server took it.
 */
export type HappyAgentFolderIcon =
    | HappyAgentTaskPinIcon
    | { readonly kind: "emoji"; readonly value: string };
export type HappyAgentFolderGlyph = HappyAgentTaskPinGlyph;

/** One folder as the reader sees it, its items in the folder's shared order. */
export interface HappyAgentFolder {
    readonly id: HappyAgentFolderId;
    readonly name: string;
    readonly icon: HappyAgentFolderIcon | null;
    /**
     * The folder it is in, or null at the top level (1.11). A top-level folder
     * and everything under it form one tree, whose audience and owner are the
     * top-level folder's.
     */
    readonly parentId: HappyAgentFolderId | null;
    /** Who made it; null once they left the server. */
    readonly ownerUserId: string | null;
    readonly audience: HappyAgentFolderAudience;
    /** The reader's own fold, which follows them to every device. */
    readonly collapsed: boolean;
    /**
     * Whether the reader may rename it, change its mark or audience, and delete
     * it; for a subfolder, whether they manage its tree (1.11).
     */
    readonly canManage: boolean;
    /**
     * Whether the reader may change its items and subfolders: make, rename,
     * re-mark and arrange them, and delete an empty one (1.11).
     */
    readonly canEdit: boolean;
    /** Whether the reader made it (`ownerUserId` is theirs). */
    readonly ownedByReader: boolean;
    /** Only the items the reader sees; hidden ones keep their place on the server. */
    readonly items: readonly HappyAgentFolderItemRef[];
}

/** The folder dialog's mark: none, a glyph, or a picture (a new one carries its file). */
export type HappyAgentFolderEditorMark =
    | { readonly kind: "none" }
    | { readonly kind: "glyph"; readonly glyph: HappyAgentFolderGlyph }
    | { readonly kind: "emoji"; readonly value: string }
    | { readonly kind: "image"; readonly url: string; readonly blob?: Blob };

/**
 * The folder dialog: a new folder, holding `item` when it is made for one,
 * or one the reader manages being changed.
 */
export interface HappyAgentFolderEditor {
    readonly target:
        | {
              readonly kind: "create";
              readonly item?: HappyAgentFolderItemRef;
              /** The folder the item is moved out of, when the new one is a move. */
              readonly fromFolderId?: HappyAgentFolderId;
              /** The folder it is made in, last among its subfolders; absent at the top level. */
              readonly parentId?: HappyAgentFolderId;
          }
        | { readonly kind: "edit"; readonly folderId: HappyAgentFolderId };
    readonly name: string;
    readonly mark: HappyAgentFolderEditorMark;
    readonly audience: HappyAgentFolderAudience;
    readonly imageError?: string;
}

/**
 * The reader's folders on one server, in their own sidebar order, with every
 * change this window asked for laid over what the server last said.
 */
export interface HappyAgentFoldersSnapshot {
    /** `unsupported` on a server without folders; `unknown` until it has said. */
    readonly availability: "unknown" | "available" | "unsupported";
    /**
     * Whether folders nest and take an emoji here (`folderTree`, 1.11). Without
     * it every folder stands at the top level and is made with a glyph or a
     * picture only.
     */
    readonly nesting: boolean;
    /** In tree order: each top-level folder in the reader's order, then its subfolders depth-first. */
    readonly folders: readonly HappyAgentFolder[];
    /** The last change the server refused, until the next change or a dismissal. */
    readonly failure: UserError | undefined;
    readonly editor: HappyAgentFolderEditor | undefined;
    /**
     * A top-level folder about to be moved into another folder, waiting for
     * the reader to agree: it gives up its own audience and its manager to
     * the tree it joins (1.11).
     */
    readonly treeMoveConfirm: HappyAgentFolderTreeMove | undefined;
}

/** A move of a folder, with everything under it, into `parentId` after `afterFolderId`. */
export interface HappyAgentFolderTreeMove {
    readonly folderId: HappyAgentFolderId;
    readonly parentId: HappyAgentFolderId | null;
    readonly afterFolderId: HappyAgentFolderId | null;
}

/**
 * A new folder: private unless an audience is given, placed after
 * `afterFolderId` (null: first), among the top-level folders or, with
 * `parentId`, among that folder's subfolders, where it takes the tree's audience.
 */
export interface HappyAgentFolderCreate {
    readonly name: string;
    readonly glyph: HappyAgentFolderGlyph | null;
    /** One emoji in place of a glyph (1.11). */
    readonly emoji?: string;
    readonly audience?: HappyAgentFolderAudience;
    readonly parentId?: HappyAgentFolderId;
    readonly afterFolderId: HappyAgentFolderId | null;
    /** What it holds from the start, in order; each is taken out of `fromFolderId` when given. */
    readonly items?: readonly HappyAgentFolderItemRef[];
    /** A picture to give it once it is made. */
    readonly image?: Blob;
}

/** The reader's folders on one server, and every change they can make to them. */
export interface HappyAgentFoldersStore {
    get(): HappyAgentFoldersSnapshot;
    subscribe(listener: () => void): () => void;
    /** Makes a folder; returns the ID it is made under, at once. */
    folderCreate(folder: HappyAgentFolderCreate): HappyAgentFolderId;
    folderRename(folderId: HappyAgentFolderId, name: string): void;
    /** A glyph, or null to clear the mark. */
    folderGlyphUpdate(folderId: HappyAgentFolderId, glyph: HappyAgentFolderGlyph | null): void;
    folderEmojiUpdate(folderId: HappyAgentFolderId, emoji: string): void;
    folderImageUpload(folderId: HappyAgentFolderId, image: Blob): void;
    folderAudienceUpdate(folderId: HappyAgentFolderId, audience: HappyAgentFolderAudience): void;
    folderDelete(folderId: HappyAgentFolderId): void;
    /** The reader's own fold. */
    folderCollapsedUpdate(folderId: HappyAgentFolderId, collapsed: boolean): void;
    /** The reader's own sidebar order: after `afterFolderId`, or first for null. */
    folderMove(folderId: HappyAgentFolderId, afterFolderId: HappyAgentFolderId | null): void;
    /**
     * Moves a folder, with everything under it, into `parentId` after its
     * subfolder `afterFolderId` (null: first), or to the top level after the
     * top-level folder `afterFolderId` for a null `parentId` (1.11). A
     * top-level folder moved into another waits in `treeMoveConfirm`.
     */
    folderTreeMove(
        folderId: HappyAgentFolderId,
        parentId: HappyAgentFolderId | null,
        afterFolderId: HappyAgentFolderId | null,
    ): void;
    /**
     * Puts an item in a folder after `afterItem` (null: first), or moves it
     * there; with `fromFolderId`, takes it out of that folder in the same change.
     */
    folderItemPut(
        folderId: HappyAgentFolderId,
        item: HappyAgentFolderItemRef,
        afterItem: HappyAgentFolderItemRef | null,
        fromFolderId?: HappyAgentFolderId,
    ): void;
    /** Makes the move waiting in `treeMoveConfirm`. */
    treeMoveConfirmAccept(): void;
    treeMoveConfirmDismiss(): void;
    folderItemRemove(folderId: HappyAgentFolderId, item: HappyAgentFolderItemRef): void;
    /** Takes an item out of every folder the reader may change, back to its default section. */
    folderItemRemoveAll(item: HappyAgentFolderItemRef): void;
    failureDismiss(): void;
    editorOpen(target: HappyAgentFolderEditor["target"]): void;
    editorNameUpdate(name: string): void;
    editorGlyphUpdate(glyph: HappyAgentFolderGlyph | null): void;
    editorEmojiUpdate(emoji: string): void;
    editorImageUpdate(image: Blob): void;
    editorAudienceUpdate(audience: HappyAgentFolderAudience): void;
    editorSave(): void;
    editorClose(): void;
}
