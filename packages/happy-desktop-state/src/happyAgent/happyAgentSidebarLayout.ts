/**
 * The new sidebar's layout as the server keeps it (happy-cluster
 * `docs/sidebar-layout.md`): each member's spaces, their widgets of pinned
 * items, and their recents, every order the server's. The client never makes
 * an order key: it says where something goes, first or after another one, and
 * draws the server's answer. Until the answer comes, `happyAgentSidebarOpApply`
 * lays the change over what the server last said, so it shows at once.
 *
 * It is independent of the old sidebar's own order.
 */

/** The app's own pages, which every new space starts with pinned. */
export type HappyAgentSidebarNavItem =
    | "activity"
    | "artifacts"
    | "automations"
    | "files"
    | "handbook"
    | "inbox"
    | "memory"
    | "pipelines"
    | "plugins"
    | "projects"
    | "spaces"
    | "widgets";

/**
 * What one sidebar entry stands for, by the server's own ID for it: a bot, a
 * task, a channel or direct message, an automaton, a Happy Space, a widget
 * (drawn as its live card), a project, an artifact, a Surface, a subtask's
 * conversation, one of the app's own pages, or a split of two of them.
 */
export type HappyAgentSidebarItemKey =
    | `nav:${HappyAgentSidebarNavItem}`
    | `bot:${string}`
    | `task:${string}`
    | `channel:${string}`
    | `automaton:${string}`
    | `space:${string}`
    | `widget:${string}`
    /** A Happy Cloud server's project (`features.projects`), not a Happy Agent's own. */
    | `project:${string}`
    /** An artifact: a document, todo list, calendar, page, image, … */
    | `artifact:${string}`
    /** A Surface: a vault, a chat, … */
    | `surface:${string}`
    /** A conversation that is no bot's, task's or other entry's own: a subtask's or a helper's. */
    | `agent:${string}`
    | HappyAgentSidebarSplitKey;

/**
 * What the person opened, as a visit names it (`POST /v0/sidebar/entries/open`
 * without a space): any item an entry can stand for but a split. The server
 * makes an `agent:` of a root conversation its own entry's.
 */
export type HappyAgentSidebarVisitKey = Exclude<
    HappyAgentSidebarItemKey,
    HappyAgentSidebarSplitKey
>;

/** The entry two items joined side by side stand as, by the split's ID. */
export type HappyAgentSidebarSplitKey = `split:${string}`;

const ITEM_KEY_KINDS = [
    "nav",
    "bot",
    "task",
    "channel",
    "automaton",
    "space",
    "widget",
    "project",
    "artifact",
    "surface",
    "agent",
    "split",
] as const;
const NAV_ITEMS: readonly HappyAgentSidebarNavItem[] = [
    "activity",
    "artifacts",
    "automations",
    "files",
    "handbook",
    "inbox",
    "memory",
    "pipelines",
    "plugins",
    "projects",
    "spaces",
    "widgets",
];

/** Reads an item key the server sent, refusing one this app cannot name. */
export function happyAgentSidebarItemKeyRead(value: unknown): HappyAgentSidebarItemKey | undefined {
    if (typeof value !== "string") return undefined;
    const at = value.indexOf(":");
    if (at <= 0 || at === value.length - 1) return undefined;
    const kind = value.slice(0, at);
    if (!(ITEM_KEY_KINDS as readonly string[]).includes(kind)) return undefined;
    if (kind === "nav" && !(NAV_ITEMS as readonly string[]).includes(value.slice(at + 1)))
        return undefined;
    return value as HappyAgentSidebarItemKey;
}

/**
 * A widget is one block of pinned items: `list` draws them as rows, `icons`
 * as a grid of tiles, the way Arc pins its favourites, and `avatars` as up to
 * three large faces, each with its name under it.
 */
export type HappyAgentSidebarWidgetKind = "list" | "icons" | "avatars";

const WIDGET_KINDS: readonly HappyAgentSidebarWidgetKind[] = ["list", "icons", "avatars"];

export interface HappyAgentSidebarWidget {
    readonly id: string;
    readonly kind: HappyAgentSidebarWidgetKind;
    readonly items: readonly HappyAgentSidebarItemKey[];
}

/** Which side of a split an item stands on. */
export type HappyAgentSidebarSplitSide = "leading" | "trailing";

/**
 * Two items of one space joined into one entry, `split:<id>`, and shown side
 * by side. While they are in it neither has an entry of its own in that space.
 * Neither is a split itself, and an item is in at most one split of a space.
 */
export interface HappyAgentSidebarSplit {
    readonly id: string;
    /** The leading item, then the trailing one. */
    readonly items: readonly [HappyAgentSidebarItemKey, HappyAgentSidebarItemKey];
    /** The leading pane's share of the width, within `HAPPY_AGENT_SIDEBAR_SPLIT_RATIO`. */
    readonly ratio: number;
}

/** How far a split's divider goes either way, and where a new one stands. */
export const HAPPY_AGENT_SIDEBAR_SPLIT_RATIO = {
    minimum: 0.2,
    maximum: 0.8,
    default: 0.5,
} as const;

/** The entry key a split stands under. */
export function happyAgentSidebarSplitKey(splitId: string): HappyAgentSidebarSplitKey {
    return `split:${splitId}`;
}

/** The ID of the split a key names, or undefined for any other item. */
export function happyAgentSidebarSplitIdOf(key: HappyAgentSidebarItemKey): string | undefined {
    return key.startsWith("split:") ? key.slice("split:".length) : undefined;
}

/**
 * One sidebar of several, which the person swipes between: its own widgets of
 * pinned items above its own recents. Spaces are independent.
 */
export interface HappyAgentSidebarSpace {
    readonly id: string;
    readonly name: string;
    readonly widgets: readonly HappyAgentSidebarWidget[];
    readonly recents: readonly HappyAgentSidebarItemKey[];
    /** The splits whose entries stand in the widgets and recents above. */
    readonly splits: readonly HappyAgentSidebarSplit[];
    /**
     * Items the member took out of this space. They stand nowhere in it, and
     * one the server lists on its own (a bot, task or channel) is not drawn
     * either, until it is opened, moved or raised again.
     */
    readonly hidden: readonly HappyAgentSidebarItemKey[];
}

/**
 * Someone shared an entry's item with the reader (`POST /v0/shares`), which
 * raised it in their recents: who, when, their note, and whether the reader
 * has not opened it since.
 */
export interface HappyAgentSidebarShared {
    readonly byUserId: string;
    readonly at: number;
    readonly message: string | null;
    readonly new: boolean;
    /** What the item is called, for a row this window has not loaded; `null` when the server did not say. */
    readonly title: string | null;
}

/** The member's whole layout, in the server's order, and the revision it was read at. */
export interface HappyAgentSidebarLayout {
    readonly spaces: readonly HappyAgentSidebarSpace[];
    readonly revision: number;
    /**
     * The items someone shared with the reader, wherever they stand; the
     * newest share of an item when several entries carry one.
     */
    readonly shared: ReadonlyMap<HappyAgentSidebarItemKey, HappyAgentSidebarShared>;
}

/**
 * The layout with the reader's opening of shared items laid over it: a share
 * they opened, by when it was made, is no longer new. A newer share of the
 * same item stays new.
 */
export function happyAgentSidebarSharesSeen(
    layout: HappyAgentSidebarLayout,
    seen: ReadonlyMap<HappyAgentSidebarItemKey, number>,
): HappyAgentSidebarLayout {
    let shared: Map<HappyAgentSidebarItemKey, HappyAgentSidebarShared> | undefined;
    for (const [item, at] of seen) {
        const share = layout.shared.get(item);
        if (!share?.new || share.at !== at) continue;
        shared ??= new Map(layout.shared);
        shared.set(item, { ...share, new: false });
    }
    return shared ? { ...layout, shared } : layout;
}

/** The `shared` an entry carries, as far as it can be read. */
function sharedRead(value: unknown): HappyAgentSidebarShared | undefined {
    const shared = recordOf(value);
    if (
        typeof shared?.byUserId !== "string" ||
        typeof shared.at !== "number" ||
        typeof shared.new !== "boolean" ||
        (shared.message !== null && typeof shared.message !== "string")
    )
        return undefined;
    return {
        byUserId: shared.byUserId,
        at: shared.at,
        message: shared.message,
        new: shared.new,
        title: typeof shared.title === "string" && shared.title !== "" ? shared.title : null,
    };
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** A split as the server lists it, refusing one that does not join two different plain items. */
function splitRead(
    value: unknown,
): { readonly spaceId: string; readonly split: HappyAgentSidebarSplit } | undefined {
    const split = recordOf(value);
    if (
        typeof split?.id !== "string" ||
        split.id === "" ||
        typeof split.spaceId !== "string" ||
        typeof split.ratio !== "number" ||
        !Array.isArray(split.items) ||
        split.items.length !== 2
    )
        return undefined;
    const leading = happyAgentSidebarItemKeyRead(split.items[0]);
    const trailing = happyAgentSidebarItemKeyRead(split.items[1]);
    if (
        leading === undefined ||
        trailing === undefined ||
        leading === trailing ||
        happyAgentSidebarSplitIdOf(leading) !== undefined ||
        happyAgentSidebarSplitIdOf(trailing) !== undefined
    )
        return undefined;
    return {
        spaceId: split.spaceId,
        split: { id: split.id, items: [leading, trailing], ratio: split.ratio },
    };
}

const byKey = <T extends { readonly orderKey: string }>(a: T, b: T): number =>
    a.orderKey < b.orderKey ? -1 : a.orderKey > b.orderKey ? 1 : 0;

/** The `Sidebar` a read or an answer carries, as far as it can be read. */
export function happyAgentSidebarLayoutRead(value: unknown): HappyAgentSidebarLayout | undefined {
    const record = recordOf(value);
    if (!Array.isArray(record?.spaces) || !Array.isArray(record.entries)) return undefined;
    if (typeof record.revision !== "number") return undefined;
    const spaces: {
        id: string;
        name: string;
        orderKey: string;
        widgets: (HappyAgentSidebarWidget & { orderKey: string })[];
    }[] = [];
    const widgetSpaces = new Map<string, string>();
    for (const entry of record.spaces) {
        const space = recordOf(entry);
        if (
            typeof space?.id !== "string" ||
            typeof space.name !== "string" ||
            typeof space.orderKey !== "string"
        )
            continue;
        const widgets: (HappyAgentSidebarWidget & { orderKey: string })[] = [];
        for (const candidate of Array.isArray(space.widgets) ? space.widgets : []) {
            const widget = recordOf(candidate);
            if (
                typeof widget?.id !== "string" ||
                !(WIDGET_KINDS as readonly unknown[]).includes(widget.kind) ||
                typeof widget.orderKey !== "string"
            )
                continue;
            widgets.push({
                id: widget.id,
                kind: widget.kind as HappyAgentSidebarWidgetKind,
                items: [],
                orderKey: widget.orderKey,
            });
            widgetSpaces.set(widget.id, space.id);
        }
        spaces.push({
            id: space.id,
            name: space.name,
            orderKey: space.orderKey,
            widgets: widgets.sort(byKey),
        });
    }
    spaces.sort(byKey);
    // A server without splits lists none.
    const splits = new Map<string, HappyAgentSidebarSplit[]>();
    for (const candidate of Array.isArray(record.splits) ? record.splits : []) {
        const read = splitRead(candidate);
        if (read) splits.set(read.spaceId, [...(splits.get(read.spaceId) ?? []), read.split]);
    }
    const placed = new Map<string, { item: HappyAgentSidebarItemKey; orderKey: string }[]>();
    const shared = new Map<HappyAgentSidebarItemKey, HappyAgentSidebarShared>();
    for (const candidate of record.entries) {
        const entry = recordOf(candidate);
        const item = happyAgentSidebarItemKeyRead(entry?.item);
        const share = item === undefined ? undefined : sharedRead(entry?.shared);
        if (item !== undefined && share !== undefined && (shared.get(item)?.at ?? -1) < share.at)
            shared.set(item, share);
        if (
            !entry ||
            item === undefined ||
            typeof entry.spaceId !== "string" ||
            typeof entry.orderKey !== "string" ||
            (entry.widgetId !== null && typeof entry.widgetId !== "string")
        )
            continue;
        // An entry of a split this read does not describe names nothing to draw.
        const splitId = happyAgentSidebarSplitIdOf(item);
        if (
            splitId !== undefined &&
            !splits.get(entry.spaceId)?.some((split) => split.id === splitId)
        )
            continue;
        // An entry of a widget this read does not hold has nowhere to stand.
        if (entry.widgetId !== null && widgetSpaces.get(entry.widgetId) !== entry.spaceId) continue;
        const place = `${entry.spaceId}\u0000${entry.widgetId ?? ""}`;
        const list = placed.get(place) ?? [];
        list.push({ item, orderKey: entry.orderKey });
        placed.set(place, list);
    }
    const hidden = new Map<string, HappyAgentSidebarItemKey[]>();
    for (const candidate of Array.isArray(record.hidden) ? record.hidden : []) {
        const entry = recordOf(candidate);
        const item = happyAgentSidebarItemKeyRead(entry?.item);
        if (!entry || item === undefined || typeof entry.spaceId !== "string") continue;
        hidden.set(entry.spaceId, [...(hidden.get(entry.spaceId) ?? []), item]);
    }
    const itemsOf = (spaceId: string, widgetId: string | null) =>
        (placed.get(`${spaceId}\u0000${widgetId ?? ""}`) ?? []).sort(byKey).map((e) => e.item);
    return {
        revision: record.revision,
        shared,
        spaces: spaces.map((space) => ({
            id: space.id,
            name: space.name,
            widgets: space.widgets.map((widget) => ({
                id: widget.id,
                kind: widget.kind,
                items: itemsOf(space.id, widget.id),
            })),
            recents: itemsOf(space.id, null),
            splits: splits.get(space.id) ?? [],
            hidden: hidden.get(space.id) ?? [],
        })),
    };
}

/** The widget of a space that pins an item, if one does. */
export function happyAgentSidebarWidgetOf(
    space: HappyAgentSidebarSpace,
    key: HappyAgentSidebarItemKey,
): HappyAgentSidebarWidget | undefined {
    return space.widgets.find((widget) => widget.items.includes(key));
}

/** The split of a space an item is inside of, if one is. */
export function happyAgentSidebarSplitOf(
    space: HappyAgentSidebarSpace,
    key: HappyAgentSidebarItemKey,
): HappyAgentSidebarSplit | undefined {
    return space.splits.find((split) => split.items.includes(key));
}

/** The items that have a place in a space: every entry's, a split's two for the split itself. */
export function happyAgentSidebarItemsPlaced(
    space: HappyAgentSidebarSpace,
): readonly HappyAgentSidebarItemKey[] {
    return [...space.widgets.flatMap((widget) => widget.items), ...space.recents].flatMap((key) => {
        const splitId = happyAgentSidebarSplitIdOf(key);
        if (splitId === undefined) return [key];
        return space.splits.find((split) => split.id === splitId)?.items ?? [];
    });
}

/**
 * One change the reader asked for, as it is sent: where things go is always
 * first (`null`), after another one, or (`undefined`) the server's default place.
 */
export type HappyAgentSidebarOp =
    | {
          readonly kind: "spaceCreate";
          /** The ID the new space is shown under until the server names it. */
          readonly spaceId: string;
          readonly name: string;
      }
    | { readonly kind: "spaceRename"; readonly spaceId: string; readonly name: string }
    | { readonly kind: "spaceMove"; readonly spaceId: string; readonly afterSpaceId: string | null }
    | { readonly kind: "spaceRemove"; readonly spaceId: string }
    | {
          readonly kind: "widgetCreate";
          readonly spaceId: string;
          /** The ID the new widget is shown under until the server names it. */
          readonly widgetId: string;
          readonly widgetKind: HappyAgentSidebarWidgetKind;
      }
    | {
          readonly kind: "widgetMove";
          readonly spaceId: string;
          readonly widgetId: string;
          readonly afterWidgetId: string | null;
      }
    | { readonly kind: "widgetRemove"; readonly spaceId: string; readonly widgetId: string }
    | {
          readonly kind: "itemMove";
          readonly spaceId: string;
          readonly item: HappyAgentSidebarItemKey;
          /** `null` is the recents. */
          readonly widgetId: string | null;
          /** `undefined` leaves it where it stands there, or puts it in the default place. */
          readonly afterItem?: HappyAgentSidebarItemKey | null;
      }
    | {
          readonly kind: "itemRemove";
          readonly spaceId: string;
          readonly item: HappyAgentSidebarItemKey;
      }
    | {
          readonly kind: "itemOpen";
          readonly spaceId: string;
          readonly item: HappyAgentSidebarItemKey;
      }
    | {
          /** Opened from anywhere: in every space it joins the top of the recents unless it stands there. */
          readonly kind: "itemVisit";
          readonly item: HappyAgentSidebarVisitKey;
      }
    | {
          /** `item` dropped onto `onto`: a split of the two stands where `onto` stood. */
          readonly kind: "splitCreate";
          readonly spaceId: string;
          /** The ID the new split is shown under until the server names it. */
          readonly splitId: string;
          readonly item: HappyAgentSidebarItemKey;
          readonly onto: HappyAgentSidebarItemKey;
          /** The side `item` takes. */
          readonly side: HappyAgentSidebarSplitSide;
      }
    | {
          readonly kind: "splitResize";
          readonly spaceId: string;
          readonly splitId: string;
          readonly ratio: number;
      }
    | {
          /** The same two items, the other way round. */
          readonly kind: "splitArrange";
          readonly spaceId: string;
          readonly splitId: string;
          readonly items: readonly [HappyAgentSidebarItemKey, HappyAgentSidebarItemKey];
          /** The new leading item's share of the width. */
          readonly ratio: number;
      }
    /** Separates a split: its leading item takes its place, the trailing one right after it. */
    | { readonly kind: "splitRemove"; readonly spaceId: string; readonly splitId: string };

/** How many spaces, widgets and pins the server allows; the client refuses past them at once. */
export const HAPPY_AGENT_SIDEBAR_LIMITS = {
    spaces: 24,
    widgets: 16,
    pinned: 96,
    avatars: 3,
} as const;

/**
 * Whether a widget can take one more item it does not hold yet, as the server
 * decides: an `avatars` widget holds three at most, and a split stands only in
 * a `list`, where it counts as the two items it joins.
 */
export function happyAgentSidebarWidgetAccepts(
    widget: HappyAgentSidebarWidget,
    item: HappyAgentSidebarItemKey,
): boolean {
    if (widget.items.includes(item)) return true;
    if (happyAgentSidebarSplitIdOf(item) !== undefined && widget.kind !== "list") return false;
    if (widget.kind === "avatars") return widget.items.length < HAPPY_AGENT_SIDEBAR_LIMITS.avatars;
    return widgetSize(widget) + sizeOf(item) <= HAPPY_AGENT_SIDEBAR_LIMITS.pinned;
}

const sizeOf = (item: HappyAgentSidebarItemKey): number =>
    happyAgentSidebarSplitIdOf(item) === undefined ? 1 : 2;

const widgetSize = (widget: HappyAgentSidebarWidget): number =>
    widget.items.reduce((size, item) => size + sizeOf(item), 0);

function placeAfter<T>(
    list: readonly T[],
    value: T,
    after: T | null,
    same: (a: T, b: T) => boolean,
): T[] | undefined {
    const rest = list.filter((entry) => !same(entry, value));
    if (after === null) return [value, ...rest];
    const at = rest.findIndex((entry) => same(entry, after));
    return at === -1 ? undefined : [...rest.slice(0, at + 1), value, ...rest.slice(at + 1)];
}

const sameId = (a: { readonly id: string }, b: { readonly id: string }) => a.id === b.id;
const sameKey = (a: string, b: string) => a === b;

function spaceOut(
    space: HappyAgentSidebarSpace,
    item: HappyAgentSidebarItemKey,
): HappyAgentSidebarSpace {
    return {
        ...space,
        widgets: space.widgets.map((widget) =>
            widget.items.includes(item)
                ? { ...widget, items: widget.items.filter((entry) => entry !== item) }
                : widget,
        ),
        recents: space.recents.filter((entry) => entry !== item),
    };
}

/** The space with `items` standing where the entry `key` stood. */
function spaceReplaced(
    space: HappyAgentSidebarSpace,
    key: HappyAgentSidebarItemKey,
    items: readonly HappyAgentSidebarItemKey[],
): HappyAgentSidebarSpace {
    const replaced = (list: readonly HappyAgentSidebarItemKey[]) =>
        list.includes(key) ? list.flatMap((entry) => (entry === key ? items : [entry])) : list;
    return {
        ...space,
        widgets: space.widgets.map((widget) => {
            const next = replaced(widget.items);
            return next === widget.items ? widget : { ...widget, items: next };
        }),
        recents: replaced(space.recents),
    };
}

/** The entry an item stands under: the split it is in, or its own. */
function entryKeyOf(
    space: HappyAgentSidebarSpace,
    key: HappyAgentSidebarItemKey,
): HappyAgentSidebarItemKey {
    const split = happyAgentSidebarSplitOf(space, key);
    return split ? happyAgentSidebarSplitKey(split.id) : key;
}

/** The space with a split gone and `items`, of the two it held, standing in its place. */
function splitDissolved(
    space: HappyAgentSidebarSpace,
    split: HappyAgentSidebarSplit,
    items: readonly HappyAgentSidebarItemKey[],
): HappyAgentSidebarSpace {
    return {
        ...spaceReplaced(space, happyAgentSidebarSplitKey(split.id), items),
        splits: space.splits.filter((entry) => entry !== split),
    };
}

/** The space with an item taken out of the split it is in: the split's other item takes its place. */
function spaceUnsplit(
    space: HappyAgentSidebarSpace,
    item: HappyAgentSidebarItemKey,
): HappyAgentSidebarSpace {
    const split = happyAgentSidebarSplitOf(space, item);
    return split
        ? splitDissolved(
              space,
              split,
              split.items.filter((entry) => entry !== item),
          )
        : space;
}

/** The space with an item it had hidden shown again; the same space when it was not hidden. */
function spaceUnhidden(
    space: HappyAgentSidebarSpace,
    item: HappyAgentSidebarItemKey,
): HappyAgentSidebarSpace {
    return space.hidden.includes(item)
        ? { ...space, hidden: space.hidden.filter((entry) => entry !== item) }
        : space;
}

/** The space with an opened item on top of its recents, or undefined when it already stands there. */
function spaceOpened(
    space: HappyAgentSidebarSpace,
    item: HappyAgentSidebarItemKey,
): HappyAgentSidebarSpace | undefined {
    return space.recents.includes(item) ||
        happyAgentSidebarWidgetOf(space, item) ||
        happyAgentSidebarSplitOf(space, item)
        ? undefined
        : { ...spaceUnhidden(space, item), recents: [item, ...space.recents] };
}

/**
 * The layout with one change laid over it, as the server will make it. A
 * change that could not be made there leaves the layout as it was.
 */
export function happyAgentSidebarOpApply(
    layout: HappyAgentSidebarLayout,
    op: HappyAgentSidebarOp,
): HappyAgentSidebarLayout {
    const spaces = layout.spaces;
    const spaceChange = (
        spaceId: string,
        change: (space: HappyAgentSidebarSpace) => HappyAgentSidebarSpace | undefined,
    ): HappyAgentSidebarLayout => {
        const space = spaces.find((entry) => entry.id === spaceId);
        const next = space && change(space);
        if (!space || !next || next === space) return layout;
        return { ...layout, spaces: spaces.map((entry) => (entry === space ? next : entry)) };
    };
    switch (op.kind) {
        case "spaceCreate": {
            if (spaces.length >= HAPPY_AGENT_SIDEBAR_LIMITS.spaces) return layout;
            const space: HappyAgentSidebarSpace = {
                id: op.spaceId,
                name: op.name,
                widgets: [
                    {
                        id: `${op.spaceId}:pinned`,
                        kind: "list",
                        items: ["nav:activity", "nav:artifacts", "nav:automations"],
                    },
                ],
                // Its implicit items arrive with the server's answer.
                recents: [],
                splits: [],
                hidden: [],
            };
            return { ...layout, spaces: [...spaces, space] };
        }
        case "spaceRename":
            return spaceChange(op.spaceId, (space) =>
                space.name === op.name ? undefined : { ...space, name: op.name },
            );
        case "spaceMove": {
            const space = spaces.find((entry) => entry.id === op.spaceId);
            const after =
                op.afterSpaceId === null
                    ? null
                    : spaces.find((entry) => entry.id === op.afterSpaceId);
            if (!space || after === undefined) return layout;
            const moved = placeAfter(spaces, space, after, sameId);
            return moved ? { ...layout, spaces: moved } : layout;
        }
        case "spaceRemove":
            if (spaces.length <= 1) return layout;
            return { ...layout, spaces: spaces.filter((space) => space.id !== op.spaceId) };
        case "widgetCreate":
            return spaceChange(op.spaceId, (space) =>
                space.widgets.length >= HAPPY_AGENT_SIDEBAR_LIMITS.widgets
                    ? undefined
                    : {
                          ...space,
                          // A new widget goes on top, where it is asked for.
                          widgets: [
                              { id: op.widgetId, kind: op.widgetKind, items: [] },
                              ...space.widgets,
                          ],
                      },
            );
        case "widgetMove":
            return spaceChange(op.spaceId, (space) => {
                const widget = space.widgets.find((entry) => entry.id === op.widgetId);
                const after =
                    op.afterWidgetId === null
                        ? null
                        : space.widgets.find((entry) => entry.id === op.afterWidgetId);
                if (!widget || after === undefined) return undefined;
                const widgets = placeAfter(space.widgets, widget, after, sameId);
                return widgets ? { ...space, widgets } : undefined;
            });
        case "widgetRemove":
            return spaceChange(op.spaceId, (space) => {
                const widget = space.widgets.find((entry) => entry.id === op.widgetId);
                if (!widget) return undefined;
                return {
                    ...space,
                    widgets: space.widgets.filter((entry) => entry !== widget),
                    recents: [
                        ...widget.items,
                        ...space.recents.filter((item) => !widget.items.includes(item)),
                    ],
                };
            });
        case "itemMove":
            return spaceChange(op.spaceId, (held) => {
                // Moving an item out of a split separates the split first.
                const space = spaceUnsplit(held, op.item);
                const target =
                    op.widgetId === null
                        ? undefined
                        : space.widgets.find((entry) => entry.id === op.widgetId);
                if (op.widgetId !== null && !target) return undefined;
                const list = target ? target.items : space.recents;
                const there = list.includes(op.item);
                if (op.afterItem === undefined && there && !space.hidden.includes(op.item))
                    return undefined;
                if (target && !happyAgentSidebarWidgetAccepts(target, op.item)) return undefined;
                const placed =
                    op.afterItem === undefined
                        ? target
                            ? [...list, op.item]
                            : [op.item, ...list]
                        : placeAfter(
                              list,
                              op.item,
                              op.afterItem && entryKeyOf(space, op.afterItem),
                              sameKey,
                          );
                if (!placed) return undefined;
                const out = spaceUnhidden(spaceOut(space, op.item), op.item);
                return target
                    ? {
                          ...out,
                          widgets: out.widgets.map((widget) =>
                              widget.id === target.id ? { ...widget, items: placed } : widget,
                          ),
                      }
                    : { ...out, recents: placed };
            });
        case "itemRemove":
            // Taken out and kept out: an item the server lists on its own would
            // otherwise be drawn again at once.
            return spaceChange(op.spaceId, (space) => {
                // A split taken out hides both its items; one of them leaves the other in its place.
                const splitId = happyAgentSidebarSplitIdOf(op.item);
                if (splitId !== undefined) {
                    const split = space.splits.find((entry) => entry.id === splitId);
                    if (!split) return undefined;
                    return {
                        ...splitDissolved(space, split, []),
                        hidden: [
                            ...space.hidden,
                            ...split.items.filter((item) => !space.hidden.includes(item)),
                        ],
                    };
                }
                if (space.hidden.includes(op.item)) return undefined;
                return {
                    ...spaceOut(spaceUnsplit(space, op.item), op.item),
                    hidden: [...space.hidden, op.item],
                };
            });
        case "itemOpen":
            return spaceChange(op.spaceId, (space) => spaceOpened(space, op.item));
        case "itemVisit": {
            // What is no sidebar item, the server ignores.
            const item = happyAgentSidebarItemKeyRead(op.item);
            if (item === undefined || happyAgentSidebarSplitIdOf(item) !== undefined) return layout;
            const next = spaces.map((space) => spaceOpened(space, item) ?? space);
            return next.every((space, index) => space === spaces[index])
                ? layout
                : { ...layout, spaces: next };
        }
        case "splitCreate":
            return spaceChange(op.spaceId, (held) => {
                if (
                    op.item === op.onto ||
                    happyAgentSidebarSplitIdOf(op.item) !== undefined ||
                    happyAgentSidebarSplitIdOf(op.onto) !== undefined ||
                    happyAgentSidebarSplitOf(held, op.onto) !== undefined
                )
                    return undefined;
                const widget = happyAgentSidebarWidgetOf(held, op.onto);
                // A split is a whole row, which a grid of icons or avatars has none of.
                if (widget && widget.kind !== "list") return undefined;
                // The split takes the place of `onto`, which has to have one.
                if (!widget && !held.recents.includes(op.onto)) return undefined;
                if (
                    widget &&
                    !widget.items.includes(op.item) &&
                    widgetSize(widget) >= HAPPY_AGENT_SIDEBAR_LIMITS.pinned
                )
                    return undefined;
                const space = spaceUnhidden(
                    spaceOut(spaceUnsplit(held, op.item), op.item),
                    op.item,
                );
                return {
                    ...spaceReplaced(space, op.onto, [happyAgentSidebarSplitKey(op.splitId)]),
                    splits: [
                        ...space.splits,
                        {
                            id: op.splitId,
                            items: op.side === "leading" ? [op.item, op.onto] : [op.onto, op.item],
                            ratio: HAPPY_AGENT_SIDEBAR_SPLIT_RATIO.default,
                        },
                    ],
                };
            });
        case "splitResize":
            return spaceChange(op.spaceId, (space) =>
                space.splits.some((split) => split.id === op.splitId && split.ratio !== op.ratio)
                    ? {
                          ...space,
                          splits: space.splits.map((split) =>
                              split.id === op.splitId ? { ...split, ratio: op.ratio } : split,
                          ),
                      }
                    : undefined,
            );
        case "splitArrange":
            return spaceChange(op.spaceId, (space) => {
                const split = space.splits.find((entry) => entry.id === op.splitId);
                if (
                    !split ||
                    split.items[0] === op.items[0] ||
                    !op.items.every((item) => split.items.includes(item))
                )
                    return undefined;
                return {
                    ...space,
                    splits: space.splits.map((entry) =>
                        entry === split ? { ...split, items: op.items, ratio: op.ratio } : entry,
                    ),
                };
            });
        case "splitRemove":
            return spaceChange(op.spaceId, (space) => {
                const split = space.splits.find((entry) => entry.id === op.splitId);
                return split && splitDissolved(space, split, split.items);
            });
    }
}

/**
 * An item key with the ID of a split made here read through `idOf`, so an op
 * names the split by what the server called it.
 */
export function happyAgentSidebarItemRenamed(
    key: HappyAgentSidebarItemKey,
    idOf: (id: string) => string,
): HappyAgentSidebarItemKey {
    const splitId = happyAgentSidebarSplitIdOf(key);
    return splitId === undefined ? key : happyAgentSidebarSplitKey(idOf(splitId));
}

/** The request one change is sent as. IDs a change made locally are named through `idOf`. */
export function happyAgentSidebarOpRequest(
    op: HappyAgentSidebarOp,
    mutationId: string,
    idOf: (id: string) => string,
): { readonly method: string; readonly path: string; readonly body: Record<string, unknown> } {
    const space = (id: string) => `v0/sidebar/spaces/${encodeURIComponent(idOf(id))}`;
    const widget = (id: string) => `v0/sidebar/widgets/${encodeURIComponent(idOf(id))}`;
    const split = (id: string) => `v0/sidebar/splits/${encodeURIComponent(idOf(id))}`;
    const itemKey = (key: HappyAgentSidebarItemKey) => happyAgentSidebarItemRenamed(key, idOf);
    switch (op.kind) {
        case "spaceCreate":
            return {
                method: "POST",
                path: "v0/sidebar/spaces",
                body: { name: op.name, mutationId },
            };
        case "spaceRename":
            return {
                method: "PATCH",
                path: space(op.spaceId),
                body: { name: op.name, mutationId },
            };
        case "spaceMove":
            return {
                method: "PATCH",
                path: space(op.spaceId),
                body: {
                    afterSpaceId: op.afterSpaceId === null ? null : idOf(op.afterSpaceId),
                    mutationId,
                },
            };
        case "spaceRemove":
            return { method: "DELETE", path: space(op.spaceId), body: { mutationId } };
        case "widgetCreate":
            return {
                method: "POST",
                path: `${space(op.spaceId)}/widgets`,
                body: { kind: op.widgetKind, afterWidgetId: null, mutationId },
            };
        case "widgetMove":
            return {
                method: "PATCH",
                path: widget(op.widgetId),
                body: {
                    afterWidgetId: op.afterWidgetId === null ? null : idOf(op.afterWidgetId),
                    mutationId,
                },
            };
        case "widgetRemove":
            return { method: "DELETE", path: widget(op.widgetId), body: { mutationId } };
        case "itemMove":
            return {
                method: "POST",
                path: "v0/sidebar/entries/move",
                body: {
                    spaceId: idOf(op.spaceId),
                    item: itemKey(op.item),
                    widgetId: op.widgetId === null ? null : idOf(op.widgetId),
                    ...(op.afterItem === undefined
                        ? {}
                        : { afterItem: op.afterItem === null ? null : itemKey(op.afterItem) }),
                    mutationId,
                },
            };
        case "itemRemove":
        case "itemOpen":
            return {
                method: "POST",
                path: `v0/sidebar/entries/${op.kind === "itemRemove" ? "remove" : "open"}`,
                body: { spaceId: idOf(op.spaceId), item: itemKey(op.item), mutationId },
            };
        case "itemVisit":
            return {
                method: "POST",
                path: "v0/sidebar/entries/open",
                body: { item: op.item, mutationId },
            };
        case "splitCreate":
            return {
                method: "POST",
                path: "v0/sidebar/splits",
                body: {
                    spaceId: idOf(op.spaceId),
                    item: op.item,
                    onto: op.onto,
                    side: op.side,
                    mutationId,
                },
            };
        case "splitResize":
            return {
                method: "PATCH",
                path: split(op.splitId),
                body: { ratio: op.ratio, mutationId },
            };
        case "splitArrange":
            return {
                method: "PATCH",
                path: split(op.splitId),
                body: { items: op.items, ratio: op.ratio, mutationId },
            };
        case "splitRemove":
            return { method: "DELETE", path: split(op.splitId), body: { mutationId } };
    }
}
