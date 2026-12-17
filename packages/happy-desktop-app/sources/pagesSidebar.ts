import {
    happyPagesDepthAllows,
    type HappyAgentArtifactId,
    type HappyAgentArtifactTitlesSnapshot,
    type HappyPageNode,
} from "happy-desktop-state";
import type { MenuItem, SidebarItem, SidebarReorder, SidebarSection } from "happy-desktop-ui";
import { artifactGlyph } from "./commandPaletteResults";

/*
 * The server's pages as the sidebar draws them (docs/sidebar-folders-mentions-
 * presence.md, 2): one tree of artifacts at the top, each page a row nested
 * under the page it sits in, named by its artifact's live title.
 */

/** The pages' section id. */
export const PAGES_SECTION_ID = "pages";

/** A page's row id; a colon cannot appear in a server ID. */
const PAGE_ROW_PREFIX = "page:";

export const PAGE_MENU_ADD_INSIDE = "page-add-inside";
export const PAGE_MENU_INDENT = "page-indent";
export const PAGE_MENU_OUTDENT = "page-outdent";
export const PAGE_MENU_REMOVE = "page-remove";

export function pageRowId(artifactId: string): string {
    return `${PAGE_ROW_PREFIX}${artifactId}`;
}

/** The artifact a row id names, when it is a page's row. */
export function pageRowParse(rowId: string): string | undefined {
    return rowId.startsWith(PAGE_ROW_PREFIX) ? rowId.slice(PAGE_ROW_PREFIX.length) : undefined;
}

/** The pages a reader sees: every one but those inside a page folded shut. */
export function pagesVisible(
    nodes: readonly HappyPageNode[],
    collapsed: ReadonlySet<string>,
): readonly HappyPageNode[] {
    const hidden = new Set<string>();
    return nodes.filter((node) => {
        if (node.parentId !== null && hidden.has(node.parentId)) {
            hidden.add(node.artifactId);
            return false;
        }
        if (collapsed.has(pageRowId(node.artifactId))) hidden.add(node.artifactId);
        return true;
    });
}

/**
 * The pages' section: every page under the one it sits in, a page with pages
 * of its own folding by this window's record, `collapsed`. A reader who may
 * not arrange them (`editable` false) reads and folds them only.
 */
export function pagesSection(
    nodes: readonly HappyPageNode[],
    titles: HappyAgentArtifactTitlesSnapshot,
    collapsed: ReadonlySet<string>,
    editable: boolean,
): SidebarSection {
    const depth = new Map<string, number>();
    const parents = new Set<string>();
    for (const node of nodes) if (node.parentId !== null) parents.add(node.parentId);
    const items = nodes.map((node): SidebarItem => {
        const level = node.parentId === null ? 0 : (depth.get(node.parentId) ?? -1) + 1;
        depth.set(node.artifactId, level);
        const id = pageRowId(node.artifactId);
        const title = titles.get(node.artifactId as HappyAgentArtifactId);
        return {
            id,
            kind: "view",
            label: (title?.type === "ready" ? title.title : "") || "Untitled",
            icon: title?.type === "ready" ? artifactGlyph(title.artifactType) : "doc",
            depth: level,
            reorderable: editable,
            ...(parents.has(node.artifactId) ? { collapsed: collapsed.has(id) } : {}),
            ...(title?.type === "missing"
                ? { lifecycle: "unavailable" as const, lifecycleLabel: "Missing" }
                : {}),
            ...(editable && happyPagesDepthAllows(nodes, null, node.artifactId)
                ? {
                      action: {
                          icon: "plus" as const,
                          label: "Add a page inside",
                          reveal: "hover" as const,
                      },
                  }
                : {}),
        };
    });
    return {
        id: PAGES_SECTION_ID,
        label: "Pages",
        acceptsDrops: false,
        items,
        ...(editable
            ? {
                  action: { icon: "plus" as const, label: "New page" },
                  emptyAction: { label: "New page" },
              }
            : {}),
    };
}

/** Where a page goes: under `parentId`, right after `afterId`, or first for `null`. */
export interface PagePlace {
    readonly parentId: string | null;
    readonly afterId: string | null;
}

/** The last page directly under `parentId`, after which a new one goes. */
export function pageLastChild(
    nodes: readonly HappyPageNode[],
    parentId: string | null,
): string | null {
    let last: string | null = null;
    for (const node of nodes) if (node.parentId === parentId) last = node.artifactId;
    return last;
}

/** The page just before this one among its siblings, which it may be nested in. */
function pagePreviousSibling(nodes: readonly HappyPageNode[], node: HappyPageNode): string | null {
    let previous: string | null = null;
    for (const entry of nodes) {
        if (entry.artifactId === node.artifactId) return previous;
        if (entry.parentId === node.parentId) previous = entry.artifactId;
    }
    return null;
}

/** Into the page above it, last among that page's pages. */
export function pageIndentPlace(
    nodes: readonly HappyPageNode[],
    artifactId: string,
): PagePlace | undefined {
    const node = nodes.find((entry) => entry.artifactId === artifactId);
    if (node === undefined) return undefined;
    const parentId = pagePreviousSibling(nodes, node);
    return parentId === null || !happyPagesDepthAllows(nodes, artifactId, parentId)
        ? undefined
        : { parentId, afterId: pageLastChild(nodes, parentId) };
}

/** Out of the page it is in, right after it. */
export function pageOutdentPlace(
    nodes: readonly HappyPageNode[],
    artifactId: string,
): PagePlace | undefined {
    const node = nodes.find((entry) => entry.artifactId === artifactId);
    const parent = nodes.find((entry) => entry.artifactId === node?.parentId);
    return parent === undefined
        ? undefined
        : { parentId: parent.parentId, afterId: parent.artifactId };
}

/** A drag among a page's siblings, as the place it names. */
export function pageMoveResolve(move: SidebarReorder): PagePlace | undefined {
    const parentId = move.parentId === undefined ? null : pageRowParse(move.parentId);
    const afterId = move.afterId === null ? null : pageRowParse(move.afterId);
    if (parentId === undefined || afterId === undefined) return undefined;
    return { parentId, afterId };
}

/** What a page's row offers a reader who may arrange the pages. */
export function pageMenuItems(nodes: readonly HappyPageNode[], artifactId: string): MenuItem[] {
    const indent = pageIndentPlace(nodes, artifactId);
    const outdent = pageOutdentPlace(nodes, artifactId);
    return [
        ...(happyPagesDepthAllows(nodes, null, artifactId)
            ? ([
                  {
                      kind: "item",
                      id: PAGE_MENU_ADD_INSIDE,
                      label: "Add a page inside",
                      icon: "plus",
                  },
              ] as const)
            : []),
        ...(indent
            ? ([
                  {
                      kind: "item",
                      id: PAGE_MENU_INDENT,
                      label: "Move into the page above",
                      icon: "arrow-right",
                  },
              ] as const)
            : []),
        ...(outdent
            ? ([
                  {
                      kind: "item",
                      id: PAGE_MENU_OUTDENT,
                      label: "Move out a level",
                      icon: "arrow-left",
                  },
              ] as const)
            : []),
        { kind: "separator" },
        { kind: "item", id: PAGE_MENU_REMOVE, label: "Remove from pages", icon: "close" },
    ];
}
