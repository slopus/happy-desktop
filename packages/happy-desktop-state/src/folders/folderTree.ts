import type { HappyAgentFolder, HappyAgentFolderId } from "./folderTypes.js";

/** The deepest a folder may stand: a top-level folder is at depth 1 (1.11). */
export const HAPPY_AGENT_FOLDER_DEPTH_MAX = 8;
/** The most folders one tree may hold (1.11). */
export const HAPPY_AGENT_FOLDER_TREE_MAX = 200;

/**
 * Whether the reader may move `folderId`, with everything under it, into
 * `parentId`, or to the top level for null, by the rules of 1.11: anyone who
 * may change a tree arranges folders within it; only its manager takes one
 * out to the top level, into another tree, or puts a top-level folder under
 * another; the result stays within 8 levels and 200 folders a tree. Among
 * the top-level folders, where one stands is the reader's own, and theirs to
 * change. `folders` is the listing in tree order; `nesting` is `folderTree`.
 */
export function happyAgentFolderTreeMoveAllowed(
    folders: readonly HappyAgentFolder[],
    nesting: boolean,
    folderId: HappyAgentFolderId,
    parentId: HappyAgentFolderId | null,
): boolean {
    const byId = new Map(folders.map((folder) => [folder.id, folder]));
    const folder = byId.get(folderId);
    if (folder === undefined) return false;
    if (parentId === null && folder.parentId === null) return true;
    if (!nesting || parentId === folderId) return false;
    const rootOf = (start: HappyAgentFolder): HappyAgentFolder => {
        let root = start;
        for (let step = 0; root.parentId !== null && step < folders.length; step += 1) {
            const up = byId.get(root.parentId);
            if (up === undefined) break;
            root = up;
        }
        return root;
    };
    const depthOf = (start: HappyAgentFolder): number => {
        let depth = 1;
        for (let at = start; at.parentId !== null && depth <= folders.length; depth += 1) {
            const up = byId.get(at.parentId);
            if (up === undefined) break;
            at = up;
        }
        return depth;
    };
    // The moved folder and everything under it, which follow it in tree order.
    const at = folders.indexOf(folder);
    const subtree = new Set<string>([folder.id]);
    let height = 1;
    const base = depthOf(folder);
    for (let index = at + 1; index < folders.length; index += 1) {
        const entry = folders[index]!;
        if (entry.parentId === null || !subtree.has(entry.parentId)) break;
        subtree.add(entry.id);
        height = Math.max(height, depthOf(entry) - base + 1);
    }
    const parent = parentId === null ? undefined : byId.get(parentId);
    if (parentId !== null && (parent === undefined || !parent.canEdit || subtree.has(parentId)))
        return false;
    const sourceRoot = rootOf(folder);
    const targetRoot = parent === undefined ? undefined : rootOf(parent);
    const sameTree = targetRoot !== undefined && targetRoot.id === sourceRoot.id;
    if (sameTree ? !folder.canEdit : !folder.canManage) return false;
    if ((parent === undefined ? 0 : depthOf(parent)) + height > HAPPY_AGENT_FOLDER_DEPTH_MAX)
        return false;
    if (!sameTree && targetRoot !== undefined) {
        const target = folders.filter((entry) => rootOf(entry).id === targetRoot.id).length;
        if (target + subtree.size > HAPPY_AGENT_FOLDER_TREE_MAX) return false;
    }
    return true;
}
