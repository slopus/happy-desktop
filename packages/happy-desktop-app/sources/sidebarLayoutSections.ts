import { t } from "happy-desktop-i18n";
import {
    HAPPY_AGENT_SIDEBAR_LIMITS,
    happyAgentSidebarWidgetAccepts,
    happyAgentSidebarWidgetOf,
    type HappyAgentSidebarItemKey,
    type HappyAgentSidebarShared,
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
     * placed yet, such as a thread or draft made a moment ago, is drawn at the
     * top of the recents until it has, where the server will put it.
     */
    readonly listed: readonly HappyAgentSidebarItemKey[];
    /**
     * The app's own pages no space starts with pinned, such as Widgets: each
     * is drawn after the first pinned list's rows until the space places it
     * somewhere or takes it out.
     */
    readonly navShown?: readonly HappyAgentSidebarItemKey[];
}

/** The sidebar as one space draws it, and how its rows are told back apart. */
export interface SidebarLayoutView {
    readonly sections: readonly SidebarSection[];
    /** The recents as drawn, which a move among them is made against. */
    readonly recentsShown: readonly HappyAgentSidebarItemKey[];
    /** The entry a row belongs to: its own, or the one it is nested under. */
    readonly keyOfRow: ReadonlyMap<string, HappyAgentSidebarItemKey>;
    /**
     * The tile or face that stands for each row of an entry pinned as an icon
     * or avatar: its own, or the one it is nested under, which it alone draws.
     */
    readonly tileOfRow: ReadonlyMap<string, string>;
}

/** The row the sidebar marks open: a tile for a row only its icon draws. */
export function sidebarLayoutActiveOf(view: SidebarLayoutView | undefined, rowId: string): string {
    return view?.tileOfRow.get(rowId) ?? rowId;
}

/**
 * The entries with what people shared with the reader marked on their rows:
 * one not opened since wears the unread dot and a "New" pill, and each says who shared it, with
 * their note, in its mark. A row's own mark, such as an automaton's lock,
 * stands once the share has been seen.
 */
export function sidebarLayoutEntriesShared(
    entries: SidebarLayoutEntries,
    shared: ReadonlyMap<HappyAgentSidebarItemKey, HappyAgentSidebarShared>,
    nameOf: (userId: string) => string,
): SidebarLayoutEntries {
    if (shared.size === 0) return entries;
    const blocks = new Map(entries.blocks);
    for (const [key, share] of shared) {
        const block = blocks.get(key);
        const row = block?.[0];
        if (!block || !row) continue;
        const mark = {
            icon: "users" as const,
            label: t().app.sidebar.sharedBy({ name: nameOf(share.byUserId) }),
            ...(share.message ? { detail: share.message } : {}),
        };
        blocks.set(key, [
            {
                ...row,
                ...(share.new
                    ? { unread: true, tag: t().app.sidebar.new, mark }
                    : { mark: row.mark ?? mark }),
            },
            ...block.slice(1),
        ]);
    }
    return { ...entries, blocks };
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

/**
 * A row as it stands in the layout: draggable everywhere, and its control the
 * one that takes it out of the sidebar. Leaving a thread, discarding a draft
 * or hiding a channel stay in the row's menu; the ✕ only hides the entry here.
 */
function rowArranged(item: SidebarItem): SidebarItem {
    if ((item.depth ?? 0) > 0) return item;
    const { reorderable: _fixed, ...rest } = item;
    return {
        ...rest,
        action: { icon: "close", label: t().app.sidebar.remove, reveal: "hover" },
    };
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
    const placedAnywhere = new Set([
        ...layout.space.widgets.flatMap((widget) => widget.items),
        ...layout.space.recents,
        ...layout.space.hidden,
    ]);
    const navUnplaced = (entries.navShown ?? []).filter((key) => !placedAnywhere.has(key));
    const firstList = layout.space.widgets.find((widget) => widget.kind === "list");
    const tileOfRow = new Map<string, string>();
    const sections: SidebarSection[] = layout.space.widgets.map((widget): SidebarSection => {
        const keys = widget === firstList ? [...widget.items, ...navUnplaced] : widget.items;
        const blocks = keys.flatMap((key) => {
            const block = entries.blocks.get(key);
            return block ? [block] : [];
        });
        const id = `${WIDGET_SECTION_PREFIX}${widget.id}`;
        if (widget.kind !== "list")
            for (const block of blocks)
                for (const row of block) tileOfRow.set(row.id, block[0]!.id);
        // Large faces, three at most: a full one takes no more.
        if (widget.kind === "avatars")
            return {
                id,
                layout: "avatars",
                acceptsDrops: widget.items.length < HAPPY_AGENT_SIDEBAR_LIMITS.avatars,
                items: blocks.map((block) => rowArranged(block[0]!)),
            };
        if (widget.kind === "icons")
            return {
                id,
                layout: "icons",
                acceptsDrops: true,
                items: blocks.map((block) => rowArranged(block[0]!)),
            };
        // An empty widget draws nothing: no placeholder, no gap. It is still a
        // place a carried row can land while a drag is on.
        return {
            id,
            acceptsDrops: true,
            items: blocks.flatMap((block) => block.map(rowArranged)),
        };
    });
    const pinned = new Set(layout.space.widgets.flatMap((widget) => widget.items));
    const hidden = new Set(layout.space.hidden);
    const placed = layout.space.recents.filter((key) => entries.blocks.has(key));
    const known = new Set(placed);
    // What the server has not placed yet is new: it goes on top, as the
    // server will put it once it answers.
    const recentsShown = [
        ...entries.listed.filter((key) => !pinned.has(key) && !known.has(key) && !hidden.has(key)),
        ...placed,
    ];
    sections.push({
        id: SIDEBAR_LAYOUT_RECENTS_SECTION,
        acceptsDrops: true,
        items: recentsShown.flatMap((key) => (entries.blocks.get(key) ?? []).map(rowArranged)),
    });
    return { sections, recentsShown, keyOfRow, tileOfRow };
}

const MENU_PIN = "layout:pin";
const MENU_PIN_ICON = "layout:pin-icon";
const MENU_PIN_AVATAR = "layout:pin-avatar";
const MENU_UNPIN = "layout:unpin";
/** Takes the row out of the sidebar; the app also closes it if it is on screen. */
export const SIDEBAR_LAYOUT_MENU_REMOVE = "layout:remove";
/** Opens the Share dialog for the row's Happy Space or automaton. */
export const SIDEBAR_LAYOUT_MENU_SHARE = "layout:share";

/**
 * Where a row dropped after `afterId` in a section lands, said against what the
 * layout holds there: the nearest row above it the layout has placed, skipping
 * the moved one and any the server has not placed yet, or first for `null`.
 * Naming an unplaced row would be refused by the server.
 */
export function sidebarLayoutAfterOf(
    layout: HappyAgentSidebarLayoutSnapshot,
    view: SidebarLayoutView,
    sectionId: string,
    movedKey: HappyAgentSidebarItemKey,
    afterId: string | null,
): HappyAgentSidebarItemKey | null {
    if (afterId === null) return null;
    const widgetId = sidebarLayoutWidgetOfSection(sectionId);
    const held =
        sectionId === SIDEBAR_LAYOUT_RECENTS_SECTION
            ? layout.space.recents
            : (layout.space.widgets.find((widget) => widget.id === widgetId)?.items ?? []);
    const section = view.sections.find((entry) => entry.id === sectionId);
    if (!section) return null;
    const keys: HappyAgentSidebarItemKey[] = [];
    for (const item of section.items) {
        const key = view.keyOfRow.get(item.id);
        if (key && keys.at(-1) !== key) keys.push(key);
    }
    const afterKey = view.keyOfRow.get(afterId);
    for (let at = afterKey === undefined ? -1 : keys.indexOf(afterKey); at >= 0; at -= 1) {
        const key = keys[at]!;
        if (key !== movedKey && held.includes(key)) return key;
    }
    return null;
}

/** What a row's menu offers about where it stands: pinning, unpinning, removing. */
export function sidebarLayoutMenuItems(
    layout: HappyAgentSidebarLayoutSnapshot,
    entries: SidebarLayoutEntries,
    key: HappyAgentSidebarItemKey,
    /** Whether the reader may share what the row stands for, which offers Share… first. */
    shareable = false,
): MenuItem[] {
    const widget = happyAgentSidebarWidgetOf(layout.space, key);
    const listed = entries.listed.includes(key) || (entries.navShown ?? []).includes(key);
    // Anything can be pinned large while the space's avatars have room, or it has none yet.
    const avatars = layout.space.widgets.find((entry) => entry.kind === "avatars");
    const avatarPinnable = !avatars || happyAgentSidebarWidgetAccepts(avatars, key);
    return [
        ...(shareable
            ? ([
                  {
                      kind: "item",
                      id: SIDEBAR_LAYOUT_MENU_SHARE,
                      label: t().app.sidebar.share,
                      icon: "users",
                  },
                  { kind: "separator" },
              ] as const)
            : []),
        ...(widget
            ? ([
                  { kind: "item", id: MENU_UNPIN, label: t().app.sidebar.unpin, icon: "pin" },
              ] as const)
            : ([
                  { kind: "item", id: MENU_PIN, label: t().app.sidebar.pin, icon: "pin" },
                  { kind: "item", id: MENU_PIN_ICON, label: t().app.sidebar.pinIcon, icon: "pin" },
                  ...(avatarPinnable
                      ? ([
                            {
                                kind: "item",
                                id: MENU_PIN_AVATAR,
                                label: t().app.sidebar.pinAvatar,
                                icon: "pin",
                            },
                        ] as const)
                      : []),
              ] as const)),
        // Every entry can leave the sidebar; one the server lists on its own
        // stays out until it is opened or something new happens in it.
        ...(listed || widget || layout.space.recents.includes(key)
            ? ([
                  {
                      kind: "item",
                      id: SIDEBAR_LAYOUT_MENU_REMOVE,
                      label: t().app.sidebar.remove,
                      icon: "close",
                  },
              ] as const)
            : []),
    ];
}

/** Runs a layout menu entry; false when the entry was not one of the layout's. */
export function sidebarLayoutMenuSelect(
    store: {
        itemPin(key: HappyAgentSidebarItemKey, kind: "list" | "icons" | "avatars"): void;
        itemUnpin(key: HappyAgentSidebarItemKey): void;
        itemRemove(key: HappyAgentSidebarItemKey): void;
    },
    key: HappyAgentSidebarItemKey,
    actionId: string,
): boolean {
    if (actionId === MENU_PIN) store.itemPin(key, "list");
    else if (actionId === MENU_PIN_ICON) store.itemPin(key, "icons");
    else if (actionId === MENU_PIN_AVATAR) store.itemPin(key, "avatars");
    else if (actionId === MENU_UNPIN) store.itemUnpin(key);
    else if (actionId === SIDEBAR_LAYOUT_MENU_REMOVE) store.itemRemove(key);
    else return false;
    return true;
}

export const SPACE_MENU_LIST_ADD = "space:widget-list";
export const SPACE_MENU_ICONS_ADD = "space:widget-icons";
export const SPACE_MENU_AVATARS_ADD = "space:widget-avatars";
export const SPACE_MENU_REMOVE = "space:remove";

/** The shown space's own menu: the widgets it can add, and removing it. */
export function sidebarLayoutSpaceMenuItems(layout: HappyAgentSidebarLayoutSnapshot): MenuItem[] {
    return [
        { kind: "item", id: SPACE_MENU_LIST_ADD, label: t().app.sidebar.addList, icon: "list" },
        { kind: "item", id: SPACE_MENU_ICONS_ADD, label: t().app.sidebar.addIcons, icon: "pin" },
        {
            kind: "item",
            id: SPACE_MENU_AVATARS_ADD,
            label: t().app.sidebar.addAvatars,
            icon: "pin",
        },
        { kind: "separator" },
        {
            kind: "item",
            id: SPACE_MENU_REMOVE,
            label: t().app.sidebar.deleteSpace,
            danger: true,
            disabled: layout.spaces.length <= 1,
        },
    ];
}
