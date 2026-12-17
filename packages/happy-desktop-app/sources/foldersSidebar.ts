import type {
    HappyAgentFolder,
    HappyAgentFolderId,
    HappyAgentFolderItemRef,
} from "happy-desktop-state";
import {
    vectorGlyphOf,
    type MenuItem,
    type SidebarItem,
    type SidebarSection,
    type VectorGlyph,
} from "happy-desktop-ui";

/*
 * The reader's folders as the sidebar draws them (docs/sidebar-folders-
 * mentions-presence.md, 1): one list in which each folder is a heading row
 * carrying its items. An item's row is the very row its default section
 * draws, lifted out of that section, so selecting, opening and its menu work
 * as they do there, and a row carried into a folder keeps its identity.
 *
 * An item may be in several folders. Its first appearance keeps its own row
 * id; each later one is marked with the folder it stands in, and every
 * handler reads the row id through `folderOccurrenceBase` first.
 */

/** The folder list's section id. */
export const FOLDERS_SECTION_ID = "folders";

/** A folder heading's row id; a colon cannot appear in a server ID. */
const FOLDER_ROW_PREFIX = "folder:";
/** Marks an item's later appearance with its folder; no row id holds a `|`. */
const OCCURRENCE_SEPARATOR = "|in:";

export function folderRowId(folderId: HappyAgentFolderId): string {
    return `${FOLDER_ROW_PREFIX}${folderId}`;
}

/** The folder a row id names, when it is a folder heading's. */
export function folderRowParse(rowId: string): HappyAgentFolderId | undefined {
    return rowId.startsWith(FOLDER_ROW_PREFIX)
        ? (rowId.slice(FOLDER_ROW_PREFIX.length) as HappyAgentFolderId)
        : undefined;
}

/** The row id an item's appearance stands for, whichever folder it is in. */
export function folderOccurrenceBase(rowId: string): string {
    const at = rowId.indexOf(OCCURRENCE_SEPARATOR);
    return at < 0 ? rowId : rowId.slice(0, at);
}

/** Every glyph another client wrote that this one cannot draw stands as a folder. */
const GLYPH_FALLBACK: VectorGlyph = { set: "ionicons", name: "folder-outline" };

/** Where every row the folders show came from: its folder and the item it is. */
export interface FoldersLayout {
    readonly section: SidebarSection;
    /** Each item row's folder and item, by the row id it is drawn under. */
    readonly rows: ReadonlyMap<
        string,
        { readonly folderId: HappyAgentFolderId; readonly item: HappyAgentFolderItemRef }
    >;
    /** The row id each item is drawn under in each folder. */
    readonly rowOf: (folderId: HappyAgentFolderId, item: HappyAgentFolderItemRef) => string;
}

/** What a folder's collapsed heading counts: unread items, and mentions among them. */
export interface FolderAttention {
    readonly unread: number;
    readonly mentions: number;
}

/**
 * Lays the folders over the sidebar: each item's rows are taken out of the
 * section that would draw them and drawn under its folder's heading, and the
 * folder list stands after the section `afterSectionId`. An item no section
 * draws is drawn from `rowsMissing`, or left out while nothing can draw it.
 */
export function foldersArrange(
    sections: readonly SidebarSection[],
    folders: readonly HappyAgentFolder[],
    options: {
        readonly afterSectionId: string;
        /** The row id the item's own section draws it under. */
        readonly rowIdOf: (item: HappyAgentFolderItemRef) => string | undefined;
        readonly rowsMissing: (item: HappyAgentFolderItemRef) => readonly SidebarItem[] | undefined;
        /** How many of an item's unread mentions there are, where the server says. */
        readonly mentionsOf: (item: HappyAgentFolderItemRef) => number;
    },
): { readonly sections: SidebarSection[]; readonly layout: FoldersLayout } {
    // Every row with the rows nested under it, by id, and which rows go.
    const blocks = new Map<string, SidebarItem[]>();
    for (const section of sections) {
        let current: SidebarItem[] | undefined;
        for (const item of section.items) {
            if ((item.depth ?? 0) > 0) {
                current?.push(item);
                continue;
            }
            current = [item];
            blocks.set(item.id, current);
        }
    }
    const taken = new Set<string>();
    const rows = new Map<
        string,
        { readonly folderId: HappyAgentFolderId; readonly item: HappyAgentFolderItemRef }
    >();
    const placed = new Map<string, string>();
    const occurrenceKey = (folderId: HappyAgentFolderId, item: HappyAgentFolderItemRef) =>
        `${folderId}\u0000${item.kind}\u0000${item.id}`;
    const items: SidebarItem[] = [];
    for (const folder of folders) {
        const heading = items.length;
        items.push(folderHeading(folder, { unread: 0, mentions: 0 }));
        let unread = 0;
        let mentions = 0;
        for (const ref of folder.items) {
            const base = options.rowIdOf(ref);
            const block =
                (base === undefined ? undefined : blocks.get(base)) ?? options.rowsMissing(ref);
            if (block === undefined || block.length === 0) continue;
            const ownId = base ?? block[0]!.id;
            // The first appearance keeps the row's id, so a row carried in
            // from its section is the same row; a later one is marked.
            const first = !taken.has(ownId);
            taken.add(ownId);
            const id = first ? ownId : `${ownId}${OCCURRENCE_SEPARATOR}${folder.id}`;
            rows.set(id, { folderId: folder.id, item: ref });
            placed.set(occurrenceKey(folder.id, ref), id);
            const [row, ...nested] = block;
            if (row!.unread === true) unread += 1;
            mentions += options.mentionsOf(ref);
            items.push(
                { ...row!, id, reorderable: true },
                ...nested.map((child) =>
                    first
                        ? child
                        : { ...child, id: `${child.id}${OCCURRENCE_SEPARATOR}${folder.id}` },
                ),
            );
        }
        if (unread > 0 || mentions > 0)
            items[heading] = folderHeading(folder, { unread, mentions });
    }
    const lifted = sections.map((section) => {
        let changed = false;
        const kept: SidebarItem[] = [];
        let dropping = false;
        for (const item of section.items) {
            if ((item.depth ?? 0) === 0) dropping = taken.has(item.id);
            if (dropping) changed = true;
            else kept.push(item);
        }
        return changed ? { ...section, items: kept } : section;
    });
    const section: SidebarSection = {
        id: FOLDERS_SECTION_ID,
        label: "Folders",
        itemsRequireHeading: true,
        items,
        action: { icon: "plus", label: "New folder" },
    };
    const at = lifted.findIndex((entry) => entry.id === options.afterSectionId) + 1;
    return {
        sections: [...lifted.slice(0, at), section, ...lifted.slice(at)],
        layout: {
            section,
            rows,
            rowOf: (folderId, item) =>
                placed.get(occurrenceKey(folderId, item)) ?? options.rowIdOf(item) ?? "",
        },
    };
}

/**
 * A folder's heading: its picture or glyph, a folder when it has neither,
 * its fold, and, folded shut, what is waiting inside it: the mentions when
 * there are any, else how many items are unread.
 */
function folderHeading(folder: HappyAgentFolder, attention: FolderAttention): SidebarItem {
    const waiting = folder.collapsed ? attention : { unread: 0, mentions: 0 };
    return {
        collapsed: folder.collapsed,
        id: folderRowId(folder.id),
        kind: "section",
        label: folder.name,
        ...(folder.icon?.kind === "image"
            ? { imageUrl: folder.icon.url }
            : {
                  glyph:
                      folder.icon === null
                          ? GLYPH_FALLBACK
                          : (vectorGlyphOf(folder.icon.glyph.family, folder.icon.glyph.name) ??
                            GLYPH_FALLBACK),
              }),
        ...(waiting.mentions > 0
            ? {
                  badge: waiting.mentions,
                  badgeTone: "accent",
                  badgeMention: true,
                  unreadMentioned: true,
              }
            : waiting.unread > 0
              ? { badge: waiting.unread, badgeTone: "unread" }
              : {}),
        ...(folder.audience.kind === "private"
            ? {}
            : {
                  mark: {
                      icon: "users",
                      label:
                          folder.audience.kind === "everyone"
                              ? "Shared with everyone"
                              : "Shared with some people",
                  },
              }),
    };
}

/** What a move in the folder list asks for, in the folders' own terms. */
export type FolderMove =
    | {
          readonly kind: "folder";
          readonly folderId: HappyAgentFolderId;
          readonly afterFolderId: HappyAgentFolderId | null;
      }
    | {
          readonly kind: "item";
          readonly item: HappyAgentFolderItemRef;
          readonly folderId: HappyAgentFolderId;
          readonly afterItem: HappyAgentFolderItemRef | null;
          /** The folder it left, when it came from another one. */
          readonly fromFolderId?: HappyAgentFolderId;
      };

/**
 * The move the sidebar reported in the folder list, against the layout it was
 * drawn from. A folder lands after the folder whose heading or item it
 * follows; an item lands first in the folder whose heading it follows, or
 * after the item it follows, in that item's folder. `refOf` names the item a
 * row carried in from another section is.
 */
export function folderMoveResolve(
    layout: FoldersLayout,
    move: { readonly id: string; readonly afterId: string | null },
    refOf: (rowId: string) => HappyAgentFolderItemRef | undefined,
): FolderMove | undefined {
    const folderOfRow = (rowId: string): HappyAgentFolderId | undefined =>
        folderRowParse(rowId) ?? layout.rows.get(rowId)?.folderId;
    const movedFolder = folderRowParse(move.id);
    if (movedFolder !== undefined) {
        if (move.afterId === null)
            return { kind: "folder", folderId: movedFolder, afterFolderId: null };
        const after = folderOfRow(move.afterId);
        if (after === undefined) return undefined;
        // A folder carried with its items lands after the folder it now follows.
        return after === movedFolder
            ? undefined
            : { kind: "folder", folderId: movedFolder, afterFolderId: after };
    }
    if (move.afterId === null) return undefined;
    const from = layout.rows.get(move.id);
    const item = from?.item ?? refOf(folderOccurrenceBase(move.id));
    if (item === undefined) return undefined;
    const afterFolder = folderRowParse(move.afterId);
    const afterRow = layout.rows.get(move.afterId);
    const folderId = afterFolder ?? afterRow?.folderId;
    if (folderId === undefined) return undefined;
    return {
        kind: "item",
        item,
        folderId,
        afterItem: afterFolder !== undefined ? null : (afterRow?.item ?? null),
        ...(from !== undefined && from.folderId !== folderId
            ? { fromFolderId: from.folderId }
            : {}),
    };
}

/** Menu row ids an item's and a folder's menus dispatch. */
const MENU_ADD_PREFIX = "folder-add:";
const MENU_MOVE_PREFIX = "folder-move:";
export const FOLDER_MENU_NEW = "folder-new";
export const FOLDER_MENU_MOVE_NEW = "folder-move-new";
export const FOLDER_MENU_REMOVE = "folder-remove";
export const FOLDER_MENU_REMOVE_ALL = "folder-remove-all";
export const FOLDER_MENU_EDIT = "folder-edit";
export const FOLDER_MENU_ICON_REMOVE = "folder-icon-remove";
export const FOLDER_MENU_SHARE_EVERYONE = "folder-share-everyone";
export const FOLDER_MENU_SHARE_PRIVATE = "folder-share-private";
export const FOLDER_MENU_DELETE = "folder-delete";

/**
 * What an item's menu offers about folders. In a folder: move it to another,
 * take it out of this one (or, in several, out of all). Anywhere: add it to a
 * folder it is not in yet, or to a new one.
 */
export function folderItemMenuItems(
    folders: readonly HappyAgentFolder[],
    item: HappyAgentFolderItemRef,
    /** The folder the row the menu opened on stands in, if any. */
    inFolderId: HappyAgentFolderId | undefined,
): readonly MenuItem[] {
    const holds = (folder: HappyAgentFolder) =>
        folder.items.some((entry) => entry.kind === item.kind && entry.id === item.id);
    const elsewhere = folders.filter((folder) => !holds(folder));
    const inFolder = folders.find((folder) => folder.id === inFolderId);
    const memberships = folders.filter(holds).length;
    return [
        { kind: "separator" },
        ...(inFolder === undefined
            ? []
            : ([
                  {
                      kind: "item",
                      id: FOLDER_MENU_REMOVE,
                      label: `Remove from ${inFolder.name}`,
                      icon: "close",
                  },
                  ...(memberships > 1
                      ? ([
                            {
                                kind: "item",
                                id: FOLDER_MENU_REMOVE_ALL,
                                label: "Remove from all folders",
                                icon: "close",
                            },
                        ] as const)
                      : []),
                  { kind: "label", label: "Move to folder" },
                  ...elsewhere.map(
                      (folder): MenuItem => ({
                          kind: "item",
                          id: `${MENU_MOVE_PREFIX}${folder.id}`,
                          label: folder.name,
                          icon: "folder",
                      }),
                  ),
                  { kind: "item", id: FOLDER_MENU_MOVE_NEW, label: "New folder…", icon: "plus" },
              ] as const)),
        { kind: "label", label: "Add to folder" },
        ...elsewhere.map(
            (folder): MenuItem => ({
                kind: "item",
                id: `${MENU_ADD_PREFIX}${folder.id}`,
                label: folder.name,
                icon: "folder",
            }),
        ),
        { kind: "item", id: FOLDER_MENU_NEW, label: "New folder…", icon: "plus" },
    ];
}

/** The folder an item's menu row adds to or moves to, when it is one. */
export function folderMenuTarget(
    actionId: string,
): { readonly kind: "add" | "move"; readonly folderId: HappyAgentFolderId } | undefined {
    if (actionId.startsWith(MENU_ADD_PREFIX))
        return {
            kind: "add",
            folderId: actionId.slice(MENU_ADD_PREFIX.length) as HappyAgentFolderId,
        };
    if (actionId.startsWith(MENU_MOVE_PREFIX))
        return {
            kind: "move",
            folderId: actionId.slice(MENU_MOVE_PREFIX.length) as HappyAgentFolderId,
        };
    return undefined;
}

/**
 * A folder heading's menu. Its manager renames it in place (the sidebar's own
 * rename row, `renameId`), changes or takes away its mark, shares it, and
 * deletes it; anyone else who sees it only folds and arranges it.
 */
export function folderMenuItems(folder: HappyAgentFolder, renameId: string): MenuItem[] {
    if (!folder.canManage) return [];
    return [
        { kind: "item", id: renameId, label: "Rename folder", icon: "edit" },
        { kind: "item", id: FOLDER_MENU_EDIT, label: "Edit folder…", icon: "image" },
        ...(folder.icon === null
            ? []
            : ([
                  {
                      kind: "item",
                      id: FOLDER_MENU_ICON_REMOVE,
                      label: folder.icon.kind === "image" ? "Remove picture" : "Remove icon",
                      icon: "close",
                  },
              ] as const)),
        { kind: "separator" },
        folder.audience.kind === "private"
            ? {
                  kind: "item",
                  id: FOLDER_MENU_SHARE_EVERYONE,
                  label: "Share with everyone",
                  icon: "users",
              }
            : {
                  kind: "item",
                  id: FOLDER_MENU_SHARE_PRIVATE,
                  label: "Make private",
                  icon: "lock",
              },
        { kind: "separator" },
        {
            kind: "item",
            id: FOLDER_MENU_DELETE,
            label: "Delete folder",
            icon: "trash",
            danger: true,
        },
    ];
}
