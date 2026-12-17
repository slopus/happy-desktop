import type {
    HappyAgentFolder,
    HappyAgentFolderId,
    HappyAgentFolderItemRef,
} from "happy-desktop-state";
import {
    vectorGlyphOf,
    type MenuItem,
    type SidebarItem,
    type SidebarReorder,
    type SidebarSection,
    type VectorGlyph,
} from "happy-desktop-ui";

/*
 * The reader's folders as the sidebar draws them (docs/sidebar-folders-
 * mentions-presence.md, 1 and 1.11): one tree at the top of the sidebar in
 * which each folder is a row holding its subfolders and then its items. An
 * item's row is the very row its default section draws, lifted out of that
 * section, so selecting, opening and its menu work as they do there, and a
 * row carried into a folder keeps its identity.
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

/** How deep each folder stands: 0 at the top level, one more in each folder. */
function folderDepths(folders: readonly HappyAgentFolder[]): ReadonlyMap<string, number> {
    const depths = new Map<string, number>();
    // Tree order puts every parent before its subfolders.
    for (const folder of folders)
        depths.set(
            folder.id,
            folder.parentId === null ? 0 : (depths.get(folder.parentId) ?? -1) + 1,
        );
    return depths;
}

/**
 * Lays the folders over the sidebar as one tree at its top (docs/sidebar-
 * folders-mentions-presence.md, 1.11): each folder a row with its fold,
 * holding its subfolders first and then its items, each a level deeper. An
 * item's rows are taken out of the section that would draw them. An item no
 * section draws is drawn from `rowsMissing`, or left out while nothing can
 * draw it. A folded folder counts what waits anywhere under it, each item
 * once however many of its folders hold it.
 */
export function foldersArrange(
    sections: readonly SidebarSection[],
    folders: readonly HappyAgentFolder[],
    options: {
        /** The section the folders stand after; null: before every section. */
        readonly afterSectionId: string | null;
        /** Whether folders nest here, so a folder can be carried into another. */
        readonly nesting: boolean;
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
    const depths = folderDepths(folders);
    const children = new Map<string | null, HappyAgentFolder[]>();
    for (const folder of folders) {
        const parent =
            folder.parentId !== null && depths.has(folder.parentId) ? folder.parentId : null;
        const siblings = children.get(parent);
        if (siblings) siblings.push(folder);
        else children.set(parent, [folder]);
    }
    const items: SidebarItem[] = [];
    /** What waits under one folder, by item, so each counts once. */
    type Waiting = Map<string, { readonly unread: boolean; readonly mentions: number }>;
    const lay = (folder: HappyAgentFolder, depth: number): Waiting => {
        const heading = items.length;
        items.push(folderRow(folder, depth, options.nesting, { unread: 0, mentions: 0 }));
        const waiting: Waiting = new Map();
        for (const child of children.get(folder.id) ?? [])
            for (const [key, value] of lay(child, depth + 1)) waiting.set(key, value);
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
            waiting.set(`${ref.kind}\u0000${ref.id}`, {
                unread: row!.unread === true,
                mentions: options.mentionsOf(ref),
            });
            const base0 = row!.depth ?? 0;
            items.push(
                { ...row!, id, depth: depth + 1, reorderable: folder.canEdit },
                ...nested.map((child) => ({
                    ...child,
                    id: first ? child.id : `${child.id}${OCCURRENCE_SEPARATOR}${folder.id}`,
                    depth: (child.depth ?? 0) - base0 + depth + 1,
                })),
            );
        }
        let unread = 0;
        let mentions = 0;
        for (const entry of waiting.values()) {
            if (entry.unread) unread += 1;
            mentions += entry.mentions;
        }
        if (unread > 0 || mentions > 0)
            items[heading] = folderRow(folder, depth, options.nesting, { unread, mentions });
        return waiting;
    };
    for (const root of children.get(null) ?? []) lay(root, 0);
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
        treeDrops: true,
        items,
        action: { icon: "plus", label: "New folder" },
        // Empty, the list still says what it is for, above the rows after it.
        emptyAction: { label: "New folder" },
    };
    const at =
        options.afterSectionId === null
            ? 0
            : lifted.findIndex((entry) => entry.id === options.afterSectionId) + 1;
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
 * A folder's row: its emoji, glyph or picture (a folder when it has none),
 * its fold, and, folded shut, what is waiting anywhere under it: the
 * mentions when there are any, else how many items are unread.
 */
function folderRow(
    folder: HappyAgentFolder,
    depth: number,
    nesting: boolean,
    attention: FolderAttention,
): SidebarItem {
    const waiting = folder.collapsed ? attention : { unread: 0, mentions: 0 };
    const icon = folder.icon;
    return {
        collapsed: folder.collapsed,
        id: folderRowId(folder.id),
        kind: "folder",
        label: folder.name,
        depth,
        nests: true,
        // A top-level folder's place is the reader's own; a subfolder's is
        // its tree's, theirs to change when they may change the tree.
        reorderable: folder.parentId === null || (nesting && folder.canEdit),
        ...(icon?.kind === "image"
            ? { imageMark: { src: icon.url } }
            : icon?.kind === "emoji"
              ? { emoji: icon.value }
              : {
                    glyph:
                        icon === null
                            ? GLYPH_FALLBACK
                            : (vectorGlyphOf(icon.glyph.family, icon.glyph.name) ?? GLYPH_FALLBACK),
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
        ...(folder.parentId !== null || folder.audience.kind === "private"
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

/** What a move in the folder tree asks for, in the folders' own terms. */
export type FolderMove =
    | {
          readonly kind: "folder";
          readonly folderId: HappyAgentFolderId;
          /** The folder it lands in; null at the top level. */
          readonly parentId: HappyAgentFolderId | null;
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
 * The move the sidebar reported in the folder tree, against the layout it
 * was drawn from: the row it lands in (`parentId`, a folder's row, or none
 * at the top level) and the sibling row it follows. A folder follows a
 * folder; an item lands first among its folder's items when it follows a
 * subfolder or nothing. `refOf` names the item a row carried in from
 * another section is.
 */
export function folderMoveResolve(
    layout: FoldersLayout,
    move: SidebarReorder,
    refOf: (rowId: string) => HappyAgentFolderItemRef | undefined,
): FolderMove | undefined {
    const parentId = move.parentId === undefined ? null : folderRowParse(move.parentId);
    if (parentId === undefined) return undefined;
    const afterFolder = move.afterId === null ? undefined : folderRowParse(move.afterId);
    const movedFolder = folderRowParse(move.id);
    if (movedFolder !== undefined) {
        if (move.afterId !== null && afterFolder === undefined) return undefined;
        return {
            kind: "folder",
            folderId: movedFolder,
            parentId,
            afterFolderId: afterFolder ?? null,
        };
    }
    // Every item stands in some folder.
    if (parentId === null) return undefined;
    const from = layout.rows.get(move.id);
    const item = from?.item ?? refOf(folderOccurrenceBase(move.id));
    if (item === undefined) return undefined;
    const afterRow = move.afterId === null ? undefined : layout.rows.get(move.afterId);
    return {
        kind: "item",
        item,
        folderId: parentId,
        afterItem: afterRow?.item ?? null,
        ...(from !== undefined && from.folderId !== parentId
            ? { fromFolderId: from.folderId }
            : {}),
    };
}

/** Menu row ids an item's and a folder's menus dispatch. */
const MENU_ADD_PREFIX = "folder-add:";
const MENU_MOVE_PREFIX = "folder-move:";
export const FOLDER_MENU_NEW = "folder-new";
export const FOLDER_MENU_NEW_SUBFOLDER = "folder-new-subfolder";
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
    // Only folders the reader may change take it, each named by its path.
    const elsewhere = folders.filter((folder) => folder.canEdit && !holds(folder));
    const byId = new Map(folders.map((folder) => [folder.id, folder]));
    const pathOf = (folder: HappyAgentFolder): string => {
        const names = [folder.name];
        for (
            let parent = folder.parentId === null ? undefined : byId.get(folder.parentId);
            parent !== undefined && names.length < 9;
            parent = parent.parentId === null ? undefined : byId.get(parent.parentId)
        )
            names.unshift(parent.name);
        return names.join(" › ");
    };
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
                          label: pathOf(folder),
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
                label: pathOf(folder),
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
 * A folder's menu. Whoever may change its tree makes subfolders in it, and
 * renames and re-marks a subfolder in place (the sidebar's own rename row,
 * `renameId`); a top-level folder's manager renames, re-marks, shares and
 * deletes it. A subfolder is deleted by its tree's manager, or by anyone who
 * may change the tree while it is empty (1.11).
 */
export function folderMenuItems(
    folder: HappyAgentFolder,
    folders: readonly HappyAgentFolder[],
    renameId: string,
    nesting: boolean,
): MenuItem[] {
    const changeable = folder.parentId === null ? folder.canManage : folder.canEdit;
    const empty =
        folder.items.length === 0 && !folders.some((entry) => entry.parentId === folder.id);
    const deletable = folder.canManage || (folder.parentId !== null && folder.canEdit && empty);
    const making: MenuItem[] =
        nesting && folder.canEdit
            ? [
                  {
                      kind: "item",
                      id: FOLDER_MENU_NEW_SUBFOLDER,
                      label: "New subfolder…",
                      icon: "plus",
                  },
              ]
            : [];
    const marking: MenuItem[] = changeable
        ? [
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
          ]
        : [];
    const sharing: MenuItem[] =
        folder.parentId === null && folder.canManage
            ? [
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
              ]
            : [];
    const deleting: MenuItem[] = deletable
        ? [
              {
                  kind: "item",
                  id: FOLDER_MENU_DELETE,
                  label: "Delete folder",
                  icon: "trash",
                  danger: true,
              },
          ]
        : [];
    const groups = [[...making, ...marking], sharing, deleting].filter((group) => group.length > 0);
    return groups.flatMap((group, index) =>
        index === 0 ? group : [{ kind: "separator" } as const, ...group],
    );
}
