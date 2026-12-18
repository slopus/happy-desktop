import {
    happyAgentSidebarWidgetOf,
    type HappyAgentSidebarItemKey,
    type HappyAgentSidebarLayoutSnapshot,
} from "happy-desktop-state";
import type { MenuItem, SidebarItem, SidebarSection } from "happy-desktop-ui";

/**
 * Every entry the new sidebar can draw, by its layout key: the entry's row and
 * the rows nested under it, which travel with it.
 */
export interface SidebarLayoutEntries {
    readonly blocks: ReadonlyMap<HappyAgentSidebarItemKey, readonly SidebarItem[]>;
    /**
     * The entries the server keeps in recents on its own: bots, tasks,
     * channels and direct messages, in that order. One the server has not
     * placed yet, such as a bot made a moment ago, is drawn at the bottom of
     * the recents until it has.
     */
    readonly listed: readonly HappyAgentSidebarItemKey[];
}

/** The sidebar as one space draws it, and how its rows are told back apart. */
export interface SidebarLayoutView {
    readonly sections: readonly SidebarSection[];
    /** The recents as drawn, which a move among them is made against. */
    readonly recentsShown: readonly HappyAgentSidebarItemKey[];
    /** The entry a row belongs to: its own, or the one it is nested under. */
    readonly keyOfRow: ReadonlyMap<string, HappyAgentSidebarItemKey>;
}

const SECTION_PREFIX = "layout:";
export const SIDEBAR_LAYOUT_RECENTS_SECTION = `${SECTION_PREFIX}recents`;
const WIDGET_SECTION_PREFIX = `${SECTION_PREFIX}widget:`;

export function sidebarLayoutSectionIs(sectionId: string): boolean {
    return sectionId.startsWith(SECTION_PREFIX);
}

/** The widget a section draws, or undefined for recents and every other section. */
export function sidebarLayoutWidgetOfSection(sectionId: string): string | undefined {
    return sectionId.startsWith(WIDGET_SECTION_PREFIX)
        ? sectionId.slice(WIDGET_SECTION_PREFIX.length)
        : undefined;
}

/** The widget a row dropped into a section lands in: `null` for the recents, undefined for no layout section. */
export function sidebarLayoutPlaceOf(sectionId: string): string | null | undefined {
    if (sectionId === SIDEBAR_LAYOUT_RECENTS_SECTION) return null;
    return sidebarLayoutWidgetOfSection(sectionId);
}

/** A flat list of rows cut into blocks: each top-level row with the rows nested under it. */
export function sidebarLayoutBlocksOf(items: readonly SidebarItem[]): SidebarItem[][] {
    const blocks: SidebarItem[][] = [];
    for (const item of items) {
        if ((item.depth ?? 0) > 0 && blocks.length > 0) blocks.at(-1)!.push(item);
        else blocks.push([item]);
    }
    return blocks;
}

/** A row as it stands in the layout: draggable everywhere, its own action kept. */
function rowArranged(item: SidebarItem): SidebarItem {
    if ((item.depth ?? 0) > 0) return item;
    const { reorderable: _fixed, ...rest } = item;
    return rest;
}

/**
 * The sections one space draws: a section per widget, in order, then the
 * recents. None has a heading: pins and recents are told apart by where they
 * stand.
 */
export function sidebarLayoutView(
    layout: HappyAgentSidebarLayoutSnapshot,
    entries: SidebarLayoutEntries,
): SidebarLayoutView {
    const keyOfRow = new Map<string, HappyAgentSidebarItemKey>();
    for (const [key, block] of entries.blocks) for (const row of block) keyOfRow.set(row.id, key);
    const sections: SidebarSection[] = layout.space.widgets.map((widget): SidebarSection => {
        const blocks = widget.items.flatMap((key) => {
            const block = entries.blocks.get(key);
            return block ? [block] : [];
        });
        const id = `${WIDGET_SECTION_PREFIX}${widget.id}`;
        if (widget.kind === "icons")
            return {
                id,
                layout: "icons",
                acceptsDrops: false,
                items: blocks.map((block) => rowArranged(block[0]!)),
                empty: { description: "Pin entries here with Pin as icon." },
            };
        return {
            id,
            acceptsDrops: true,
            items: blocks.flatMap((block) => block.map(rowArranged)),
            empty: {
                description: "Drag entries here to pin them.",
                actionLabel: "Remove",
            },
        };
    });
    const pinned = new Set(layout.space.widgets.flatMap((widget) => widget.items));
    const placed = layout.space.recents.filter((key) => entries.blocks.has(key));
    const known = new Set(placed);
    const recentsShown = [
        ...placed,
        ...entries.listed.filter((key) => !pinned.has(key) && !known.has(key)),
    ];
    sections.push({
        id: SIDEBAR_LAYOUT_RECENTS_SECTION,
        acceptsDrops: true,
        items: recentsShown.flatMap((key) => (entries.blocks.get(key) ?? []).map(rowArranged)),
    });
    return { sections, recentsShown, keyOfRow };
}

const MENU_PIN = "layout:pin";
const MENU_PIN_ICON = "layout:pin-icon";
const MENU_UNPIN = "layout:unpin";
const MENU_REMOVE = "layout:remove";

/** What a row's menu offers about where it stands: pinning, unpinning, removing. */
export function sidebarLayoutMenuItems(
    layout: HappyAgentSidebarLayoutSnapshot,
    entries: SidebarLayoutEntries,
    key: HappyAgentSidebarItemKey,
): MenuItem[] {
    const widget = happyAgentSidebarWidgetOf(layout.space, key);
    const listed = entries.listed.includes(key);
    return [
        ...(widget
            ? ([{ kind: "item", id: MENU_UNPIN, label: "Unpin", icon: "pin" }] as const)
            : ([
                  { kind: "item", id: MENU_PIN, label: "Pin", icon: "pin" },
                  { kind: "item", id: MENU_PIN_ICON, label: "Pin as icon", icon: "pin" },
              ] as const)),
        // An entry listed on its own cannot leave recents; one that is there
        // because it was opened, or pinned, can leave the sidebar.
        ...(!listed && (widget || layout.space.recents.includes(key))
            ? ([
                  {
                      kind: "item",
                      id: MENU_REMOVE,
                      label: "Remove from sidebar",
                      icon: "close",
                  },
              ] as const)
            : []),
    ];
}

/** Runs a layout menu entry; false when the entry was not one of the layout's. */
export function sidebarLayoutMenuSelect(
    store: {
        itemPin(key: HappyAgentSidebarItemKey, kind: "list" | "icons"): void;
        itemUnpin(key: HappyAgentSidebarItemKey): void;
        itemRemove(key: HappyAgentSidebarItemKey): void;
    },
    key: HappyAgentSidebarItemKey,
    actionId: string,
): boolean {
    if (actionId === MENU_PIN) store.itemPin(key, "list");
    else if (actionId === MENU_PIN_ICON) store.itemPin(key, "icons");
    else if (actionId === MENU_UNPIN) store.itemUnpin(key);
    else if (actionId === MENU_REMOVE) store.itemRemove(key);
    else return false;
    return true;
}

export const SPACE_MENU_LIST_ADD = "space:widget-list";
export const SPACE_MENU_ICONS_ADD = "space:widget-icons";
export const SPACE_MENU_REMOVE = "space:remove";

/** The shown space's own menu: the widgets it can add, and removing it. */
export function sidebarLayoutSpaceMenuItems(layout: HappyAgentSidebarLayoutSnapshot): MenuItem[] {
    return [
        { kind: "item", id: SPACE_MENU_LIST_ADD, label: "Add pinned list", icon: "list" },
        { kind: "item", id: SPACE_MENU_ICONS_ADD, label: "Add pinned icons", icon: "pin" },
        { kind: "separator" },
        {
            kind: "item",
            id: SPACE_MENU_REMOVE,
            label: "Delete space",
            danger: true,
            disabled: layout.spaces.length <= 1,
        },
    ];
}
