import { t } from "happy-desktop-i18n";
import {
    HAPPY_AGENT_SIDEBAR_LIMITS,
    happyAgentSidebarItemsPlaced,
    happyAgentSidebarSplitIdOf,
    happyAgentSidebarSplitKey,
    happyAgentSidebarSplitOf,
    happyAgentSidebarWidgetAccepts,
    happyAgentSidebarWidgetOf,
    type HappyAgentSidebarItemKey,
    type HappyAgentSidebarShared,
    type HappyAgentSidebarLayoutSnapshot,
} from "happy-desktop-state";
import {
    shareMenuItem,
    type MenuItem,
    type SidebarItem,
    type SidebarSection,
} from "happy-desktop-ui";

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
     * Those of `listed` the reader did not make themselves. The server puts
     * them under the unbroken run of channels and direct messages the recents
     * begin with, so one it has not placed yet is drawn there.
     */
    readonly automatic?: ReadonlySet<HappyAgentSidebarItemKey>;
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
     * For an entry in a split, the split's row, whose half stands for it.
     */
    readonly tileOfRow: ReadonlyMap<string, string>;
}

/** The row the sidebar marks open: a tile for a row only its icon draws, a split's for one of its halves. */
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
 * The row two entries joined side by side are drawn as. It is named by the two
 * it joins, whichever comes first, so swapping them, or the server naming a
 * split made here, is the same row.
 */
function splitRow(keys: readonly HappyAgentSidebarItemKey[], rows: readonly SidebarItem[]) {
    const [leading, trailing] = rows;
    return {
        id: `split:${[...keys].sort().join("+")}`,
        kind: "split" as const,
        label: `${leading!.label}, ${trailing!.label}`,
        halves: [rowArranged(leading!), rowArranged(trailing!)] as const,
    };
}

/** The sidebar's rows with `change` made to each one that stands for an entry, a split's halves included. */
export function sidebarRowsMap(
    items: readonly SidebarItem[],
    change: (item: SidebarItem) => SidebarItem,
): SidebarItem[] {
    return items.map((item) => {
        if (!item.halves) return change(item);
        const halves = [change(item.halves[0]), change(item.halves[1])] as const;
        return halves[0] === item.halves[0] && halves[1] === item.halves[1]
            ? item
            : { ...item, halves };
    });
}

/** The sections with the split holding `rowId`, if one does, saying that half is the one the keyboard is in. */
export function sidebarLayoutHalfFocused(
    sections: readonly SidebarSection[],
    rowId: string | undefined,
): SidebarSection[] {
    if (rowId === undefined) return [...sections];
    return sections.map((section) =>
        section.items.some((item) => item.halves?.some((half) => half.id === rowId))
            ? {
                  ...section,
                  items: section.items.map((item) =>
                      item.halves?.some((half) => half.id === rowId)
                          ? { ...item, focusedHalfId: rowId }
                          : item,
                  ),
              }
            : section,
    );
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
        ...happyAgentSidebarItemsPlaced(layout.space),
        ...layout.space.hidden,
    ]);
    const navUnplaced = (entries.navShown ?? []).filter((key) => !placedAnywhere.has(key));
    const firstList = layout.space.widgets.find((widget) => widget.kind === "list");
    const tileOfRow = new Map<string, string>();
    /**
     * An entry's rows. A split is one row for the two entries it joins, or the
     * one of them this window holds, standing in the split's place.
     */
    const blockOf = (key: HappyAgentSidebarItemKey): readonly SidebarItem[] | undefined => {
        const splitId = happyAgentSidebarSplitIdOf(key);
        if (splitId === undefined) return entries.blocks.get(key)?.map(rowArranged);
        const split = layout.space.splits.find((entry) => entry.id === splitId);
        const held = (split?.items ?? []).flatMap((item) => {
            const block = entries.blocks.get(item);
            return block?.[0] ? [{ item, block }] : [];
        });
        if (held.length < 2) return held[0]?.block.map(rowArranged);
        const row = splitRow(
            held.map(({ item }) => item),
            held.map(({ block }) => block[0]!),
        );
        keyOfRow.set(row.id, key);
        for (const { block } of held) for (const { id } of block) tileOfRow.set(id, row.id);
        return [row];
    };
    const sections: SidebarSection[] = layout.space.widgets.map((widget): SidebarSection => {
        const keys = widget === firstList ? [...widget.items, ...navUnplaced] : widget.items;
        const blocks = keys.flatMap((key) => {
            const block = blockOf(key);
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
                items: blocks.map((block) => block[0]!),
            };
        if (widget.kind === "icons")
            return {
                id,
                layout: "icons",
                acceptsDrops: true,
                items: blocks.map((block) => block[0]!),
            };
        // An empty widget draws nothing: no placeholder, no gap. It is still a
        // place a carried row can land while a drag is on.
        return {
            id,
            acceptsDrops: true,
            items: blocks.flat(),
        };
    });
    const recents = layout.space.recents.flatMap((key) => {
        const block = blockOf(key);
        return block ? [{ key, block }] : [];
    });
    // What the server has not placed yet is new: it goes on top, or under the
    // channels that are first when the reader did not make it, as the server
    // will put it once it answers.
    const unplaced = entries.listed.flatMap((key) => {
        const block = placedAnywhere.has(key) ? undefined : blockOf(key);
        return block ? [{ key, block }] : [];
    });
    const channelHolds = (key: HappyAgentSidebarItemKey): boolean => {
        const splitId = happyAgentSidebarSplitIdOf(key);
        if (splitId === undefined) return key.startsWith("channel:");
        const split = layout.space.splits.find((entry) => entry.id === splitId);
        return split?.items.some((item) => item.startsWith("channel:")) ?? false;
    };
    const own = unplaced.filter(({ key }) => !entries.automatic?.has(key));
    const runEnd = recents.findIndex(({ key }) => !channelHolds(key));
    // One of the reader's own on top leaves no channel first.
    const underChannels = own.length > 0 ? 0 : runEnd < 0 ? recents.length : runEnd;
    const recentsShown = [
        ...own,
        ...recents.slice(0, underChannels),
        ...unplaced.filter(({ key }) => entries.automatic?.has(key)),
        ...recents.slice(underChannels),
    ];
    sections.push({
        id: SIDEBAR_LAYOUT_RECENTS_SECTION,
        acceptsDrops: true,
        items: recentsShown.flatMap(({ block }) => block),
    });
    return {
        sections,
        recentsShown: recentsShown.map(({ key }) => key),
        keyOfRow,
        tileOfRow,
    };
}

const MENU_PIN = "layout:pin";
const MENU_PIN_ICON = "layout:pin-icon";
const MENU_PIN_AVATAR = "layout:pin-avatar";
const MENU_UNPIN = "layout:unpin";
const MENU_SEPARATE = "layout:separate";
const MENU_SWAP = "layout:swap";
/** Takes one half of a split out of the sidebar, leaving the other alone. */
export const SIDEBAR_LAYOUT_MENU_CLOSE_SIDE = "layout:close-side";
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
    // One entry of a split standing alone, for the other is not in this window,
    // stands in the split's place.
    const placeOf = (rowId: string): HappyAgentSidebarItemKey | undefined => {
        const key = view.keyOfRow.get(rowId);
        const split = key && happyAgentSidebarSplitOf(layout.space, key);
        return split ? happyAgentSidebarSplitKey(split.id) : key;
    };
    for (const item of section.items) {
        const key = placeOf(item.id);
        if (key && keys.at(-1) !== key) keys.push(key);
    }
    const afterKey = placeOf(afterId);
    for (let at = afterKey === undefined ? -1 : keys.indexOf(afterKey); at >= 0; at -= 1) {
        const key = keys[at]!;
        if (key !== movedKey && held.includes(key)) return key;
    }
    return null;
}

/** The split a row stands for, as its divider's menu asks, or is half of. */
function splitOfKey(layout: HappyAgentSidebarLayoutSnapshot, key: HappyAgentSidebarItemKey) {
    const splitId = happyAgentSidebarSplitIdOf(key);
    return splitId === undefined
        ? happyAgentSidebarSplitOf(layout.space, key)
        : layout.space.splits.find((split) => split.id === splitId);
}

/**
 * What a row's menu offers about where it stands: pinning, unpinning, removing.
 * A split's row, and each of its halves, offers to take the two apart and to
 * swap them, and pins the split whole, as rows only. A half offers to close its
 * side, which is what removing it from the sidebar is, so that is not said twice,
 * and one that is a chat to open in a window of its own.
 */
export function sidebarLayoutMenuItems(
    layout: HappyAgentSidebarLayoutSnapshot,
    entries: SidebarLayoutEntries,
    key: HappyAgentSidebarItemKey,
    /** Whether the reader may share what the row stands for, which offers Share first. */
    shareable = false,
    /** Opens the row's chat in a window of its own; a split's half has it among the split's items. */
    windowOpen?: MenuItem,
): MenuItem[] {
    const split = splitOfKey(layout, key);
    const place = split ? happyAgentSidebarSplitKey(split.id) : key;
    const widget = happyAgentSidebarWidgetOf(layout.space, place);
    const listed = entries.listed.includes(key) || (entries.navShown ?? []).includes(key);
    // Anything can be pinned large while the space's avatars have room, or it has none yet.
    const avatars = layout.space.widgets.find((entry) => entry.kind === "avatars");
    const avatarPinnable = !avatars || happyAgentSidebarWidgetAccepts(avatars, key);
    return [
        ...(shareable
            ? ([shareMenuItem(SIDEBAR_LAYOUT_MENU_SHARE), { kind: "separator" }] as const)
            : []),
        ...(split
            ? ([
                  {
                      kind: "item",
                      id: MENU_SEPARATE,
                      label: t().shell.splitPanes.separate,
                      icon: "unlink",
                  },
                  {
                      kind: "item",
                      id: MENU_SWAP,
                      label: t().shell.splitPanes.swapSides,
                      icon: "swap",
                  },
                  ...(windowOpen ? [windowOpen] : []),
                  // The row's divider is neither half, so it has no side to close.
                  ...(place === key
                      ? []
                      : ([
                            {
                                kind: "item",
                                id: SIDEBAR_LAYOUT_MENU_CLOSE_SIDE,
                                label: t().shell.splitPanes.close,
                                icon: "close",
                            },
                        ] as const)),
                  { kind: "separator" },
              ] as const)
            : []),
        ...(widget
            ? ([
                  { kind: "item", id: MENU_UNPIN, label: t().app.sidebar.unpin, icon: "pin" },
              ] as const)
            : ([
                  { kind: "item", id: MENU_PIN, label: t().app.sidebar.pin, icon: "pin" },
                  ...(split
                      ? []
                      : ([
                            {
                                kind: "item",
                                id: MENU_PIN_ICON,
                                label: t().app.sidebar.pinIcon,
                                icon: "pin",
                            },
                        ] as const)),
                  ...(avatarPinnable && !split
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
        ...(place === key && (listed || widget || layout.space.recents.includes(place))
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
        splitSwap(splitId: string): void;
    },
    layout: HappyAgentSidebarLayoutSnapshot,
    key: HappyAgentSidebarItemKey,
    actionId: string,
    /** Takes a split apart, minding which of its two is on screen. */
    splitSeparate: (splitId: string) => void,
): boolean {
    const split = splitOfKey(layout, key);
    const place = split ? happyAgentSidebarSplitKey(split.id) : key;
    if (actionId === MENU_SEPARATE) {
        if (split) splitSeparate(split.id);
    } else if (actionId === MENU_SWAP) {
        if (split) store.splitSwap(split.id);
    } else if (actionId === MENU_PIN) store.itemPin(place, "list");
    else if (actionId === MENU_PIN_ICON) store.itemPin(key, "icons");
    else if (actionId === MENU_PIN_AVATAR) store.itemPin(key, "avatars");
    else if (actionId === MENU_UNPIN) store.itemUnpin(place);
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
