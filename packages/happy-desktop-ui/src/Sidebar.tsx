import type { EntityIconTile } from "./EntityIconImage";
import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import {
    createContext,
    memo,
    use,
    useCallback,
    useEffectEvent,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type HTMLAttributes,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
} from "react";
import { Avatar, type AvatarTint, type ToneName } from "./Avatar";
import { ChangeStats } from "./ChangeStats";
import { escapeLayerRegister } from "./escapeLayers";
import { fixedBlockMeasure } from "./fixedBlock";
import { frameMovesKeep } from "./frameMoves";
import { haptic } from "./haptics";
import { CountBadge, KeyCap, type CountBadgeProps } from "./Badge";
import { Button } from "./Button";
import { happyWordmarkLightUrl } from "./assets";
import { Icon, type IconName } from "./Icon";
import { Octicon, VectorGlyphIcon, type VectorGlyph } from "./vectorIcons/VectorIcon";
import { IconTile, type IconTileTone } from "./IconTile";
import {
    commandShortcut,
    commandShortcutMatches,
    windowShortcutBlocked,
    type CommandShortcut,
    type KeyboardShortcut,
} from "./keyboardShortcut";
import { Menu, type MenuItem } from "./Menu";
import { MenuButton } from "./MenuButton";
import { ShimmerText } from "./ShimmerText";
import { Spinner } from "./Spinner";
import { Tooltip } from "./Tooltip";
import { type ImageMark } from "./imageMark";
import { LottieScene, type LottieSceneName } from "./LottieScene";
import { RepositoryStack, type RepositoryStackEntry } from "./RepositoryStack";
import { ScrollArea } from "./Scrollbar";
import { useDevicePixelRatio } from "./devicePixelRatio";
import { SidebarSectionContext, SidebarSectionTail } from "./SidebarSectionDetails";
import { sidebarSectionsReuser } from "./sidebarSectionsReuser";
import {
    sidebarCarryObjectCreate,
    type SidebarCarryHold,
    type SidebarCarryShape,
} from "./sidebarCarryObject";
import { SidebarFade } from "./SidebarFade";
import { SidebarIconGrid } from "./SidebarIconGrid";
import {
    SidebarSearchField,
    SidebarSearchLauncher,
    sidebarSearchResults,
    type SidebarSearchFieldConfig,
} from "./SidebarSearchField";
import { WindowShortcuts } from "./WindowShortcuts";
/** One control on a row: its glyph, what it does, and when it shows. */
export type SidebarItemAction = {
    icon: IconName;
    label: string;
    /** Keeps the control visible in its lane while refusing an unavailable action. */
    disabled?: boolean;
    reveal?: "hover";
    /** Shift-Command-N discovery for the current project's new-workspace control. */
    shortcut?: KeyboardShortcut;
};
/** The tints a folder's card can wear: hues of the `--happy-tile-*` roles, laid on thinly. */
export type SidebarCardTint = Extract<
    IconTileTone,
    "blue" | "teal" | "green" | "orange" | "red" | "purple"
>;
export type SidebarItem = {
    /** False for parent-owned entries whose ordering cannot be changed locally. */
    reorderable?: boolean;
    /** False for an entry that stands in no split, though it moves and goes into folders. */
    splits?: false;
    /** Marks a row as archived; the row keeps its position but paints muted. */
    archived?: boolean;
    badge?: number;
    /**
     * How loudly `badge` counts: `accent`, the default, for what asks for the
     * reader; `neutral` for a quiet count; `unread` to match the plain unread dot.
     */
    badgeTone?: CountBadgeProps["tone"];
    /** `badge` counts mentions of the reader, and reads `@2`. */
    badgeMention?: boolean;
    /** Git line totals painted as a compact green/red diff pair. */
    changeStats?: {
        added: number;
        deleted: number;
    };
    /**
     * Whether the rows nested under this one are folded away, for a row that can
     * be folded at all. Absent means the row is not one of those: a row with no
     * children, or one whose caller keeps no record of what is folded, is stated
     * without it and offers no control.
     *
     * The rows themselves are still given in `items`; the sidebar draws only the
     * ones a fold leaves visible. A caller states the tree it has and says which
     * rows are shut, rather than working out which of its own rows to withhold.
     */
    collapsed?: boolean;
    /**
     * This row's own fold placement with trailing folds: `always` keeps the fold
     * visible as the row's last column, with what the row reports left of it,
     * whatever the sidebar's `foldControlReveal` says for other rows.
     */
    foldReveal?: "hover" | "always";
    /** Nesting level. `0`/absent is top level; each level adds `SIDEBAR_ROW_INDENT` of left inset. */
    depth?: number;
    /**
     * A single emoji in the row's leading slot instead of a house glyph, for a
     * row whose mark the reader chose themselves — a folder, say.
     *
     * It is content rather than an icon, so it is stated apart from `icon`: the
     * house vocabulary is a closed set this component resolves, and an arbitrary
     * character is not in it. A row carrying both shows the emoji, because a
     * mark the reader picked outranks the one the caller fell back to.
     */
    emoji?: string;
    /** Small owner/location avatars in the leading lane, rather than the row's own face. */
    contextAvatars?: readonly {
        id: string;
        label: string;
        imageUrl?: string;
        initials?: string;
        icon?: IconName;
        /** The ID whose live placeholder it wears without a picture or glyph (`Avatar`). */
        placeholderSeed?: string;
    }[];
    /**
     * The repositories a row works in, piled in its identity lane: behind the
     * row's own face for a `person`/`agent`/`project` row, such as a task
     * wearing its owner's, or on their own for a row with no face. The pile
     * fans out into a list of them when the pointer rests on it.
     */
    repositories?: readonly RepositoryStackEntry[];
    /**
     * Draws the row on two lines and led by what it is doing, for a list read
     * for how each thing stands: its status as a mark, one for a row at rest
     * too, its name over `text`, and when that was at the far edge. `status`
     * is the row's status in a word, told in place of a `text` it lacks.
     * The row's `action`, if any, takes the place of `time`.
     * `actor` is whom the work acts for, in a place where several people's
     * stands together: their face and name lead the second line.
     */
    report?: {
        readonly status: string;
        readonly text?: string;
        readonly time?: string;
        readonly actor?: {
            readonly name: string;
            readonly initials: string;
            readonly seed: string;
            readonly imageUrl?: string;
        };
    };
    /** The row's glyph. A `person`/`agent`/`project` row paints it inside the avatar tile. */
    icon?: IconName;
    /**
     * A `section` heading's own mark, before its title: a glyph the reader
     * picked from either family, as a pin group wears. A heading with an
     * `imageUrl` shows that picture in the same box instead.
     */
    glyph?: VectorGlyph;
    /**
     * The hue of the tile a `person`/`agent`/`project` row's glyph sits on, for
     * a row that is one kind of place, such as Artifacts or a todo list. Absent
     * keeps the neutral chip; a picture or placeholder face ignores it.
     */
    tint?: AvatarTint;
    /**
     * Paints a glyph row's `icon` white on a filled tile of this hue, as a
     * settings category's mark is drawn. Absent keeps the bare glyph.
     */
    tile?: IconTileTone;
    /**
     * Draws a `person`/`agent`/`project` row's face in black and white, as a
     * task wears its owner's once they have left it (`Avatar`).
     */
    grayscale?: boolean;
    /**
     * A top-level `folder` row nobody gave an icon: it draws no mark and keeps
     * no room for one, so its name starts where the mark would. What a fold
     * hides, and the fold itself, then follow the name.
     */
    iconless?: boolean;
    /** The tint of the card a top-level `folder` row and the rows in it stand on; absent is neutral. */
    cardTint?: SidebarCardTint;
    id: string;
    imageUrl?: string;
    /** Says `imageUrl` is an entity icon, drawn on its tinted (icon) or neutral (art, emoji) tile (`Avatar`). */
    imageTile?: EntityIconTile;
    /** Unframed entity artwork in the existing 20px leading lane. */
    imageMark?: ImageMark;
    /**
     * A shipped animation as the row's mark, in the same 20px lane, for a row
     * that is one kind of thing and has no picture of its own, such as a
     * document. It plays once as the row appears, again when a pointer enters
     * it, and otherwise holds its last frame.
     */
    scene?: LottieSceneName;
    initials?: string;
    /**
     * The ID of what a `person`/`agent`/`project` row stands for, when it has no
     * picture or glyph of its own: its face is then the live placeholder that ID
     * picks, the one the phone draws for it, instead of initials.
     */
    placeholderSeed?: string;
    /**
     * `section` is a titled heading rather than a destination. It is arranged
     * like any other row, and one that states `collapsed` folds the rows after
     * it up to the next section or separator; folded, it stands half as tall.
     * `separator` is only a hairline across the row: no title, no fold.
     * `widget` is drawn as a live card the sidebar's `itemCard` gives, as tall
     * as the card is, in place of a row; in an `icons` section it is a tile.
     * `split` is two entries joined into one row, `halves`, side by side.
     * `folder` holds the rows nested under it; one wearing `imageUrl` draws
     * that picture as its face, as a `project` row does. At the top level it
     * and its rows stand on one card, the rows level with the folder's own.
     */
    kind:
        | "view"
        | "channel"
        | "workspace"
        | "project"
        | "person"
        | "agent"
        | "folder"
        | "action"
        | "section"
        | "separator"
        | "widget"
        | "split";
    label: string;
    /**
     * The two entries a `split` row joins, the leading one first. Each is drawn
     * as half of the row with its own face and name, is selected, renamed and
     * removed by its own ID, and is carried out of the row by dragging it; the
     * divider between them carries the row whole.
     */
    halves?: readonly [SidebarItem, SidebarItem];
    /** Which half of an open `split` the keyboard is in, by its ID. */
    focusedHalfId?: string;
    /**
     * A window chord shown at the row's trailing edge at all times, for a row
     * that is itself a window command, such as Search or Create.
     */
    shortcut?: KeyboardShortcut;
    /** Whether a busy or creating row shimmers its label. Defaults to true. */
    labelShimmer?: boolean;
    /**
     * The label stands in for a name not given yet, such as a New Tab nobody
     * has written in: drawn in italic and the secondary ink, never bolder or
     * wider-spaced, so the real name arriving moves nothing.
     */
    labelPlaceholder?: boolean;
    meta?: string;
    /** Reserve one stable status lane, including metadata, before truncating the title. */
    trailingWidth?: number;
    /**
     * The circular indicator already used by compact agent activity rows, or
     * `none` for a row whose title shimmer is report enough while it works.
     */
    workingIndicator?: "circle" | "none";
    /**
     * How many open things the row holds — a todo list's unfinished todos —
     * as a quiet number at its trailing edge. Absent or zero shows nothing.
     */
    count?: number;
    /**
     * A control at the trailing edge of the row, reported through
     * `onItemAction`. `reveal: "hover"` keeps it out of the way until the row is
     * hovered or the control is focused, for something destructive; the default
     * keeps it visible, for something the row is offering.
     */
    action?: SidebarItemAction;
    /**
     * A control immediately after the row's name, reported through
     * `onItemSecondaryAction`. It is for an act about the row rather than the
     * one the row is offering — configuring a project beside starting work in
     * it — and it sits with the name so the trailing slot stays one cell and
     * a project's delta lines up with the rows under it.
     */
    secondaryAction?: SidebarItemAction;
    online?: boolean;
    /**
     * `working` spins in the leading slot; `waiting` shows a highlighted clock
     * there instead — the row's agent is inside a scheduled wait, deliberately
     * doing nothing. Waiting is the lower-priority state: a row whose sessions
     * do real work reports `working`. `awaitingInput` shows a highlighted
     * question mark: the row's agent stopped to ask the reader something, and
     * nothing moves until they answer, so it outranks both.
     */
    status?: "ready" | "working" | "waiting" | "awaitingInput";
    /** Use the shared spinner/question lane for a session or bot row. */
    activityIndicator?: "glyph";
    /**
     * Where the thing behind this row is in its own life, as distinct from what
     * is happening inside it: `creating` while it is still being made,
     * `unavailable` once what it named is no longer there, and `failed` when it
     * could not be made at all.
     *
     * A row in one of these states is not a row doing work, so the lifecycle
     * takes the leading slot and the trailing label from `status` — the reader
     * needs to know the place does not exist yet before they are told nothing is
     * running in it. The label is named in `lifecycleLabel` so the row says what
     * happened in the caller's own words.
     */
    lifecycle?: "creating" | "unavailable" | "failed";
    /** What the row's `lifecycle` reads as, e.g. "Creating…", "Missing", "Failed". */
    lifecycleLabel?: string;
    tone?: ToneName;
    unread?: boolean;
    /**
     * Someone mentioned the reader in what is unread. The row's unread dot then
     * takes the mention's own colour.
     */
    unreadMentioned?: boolean;
    /**
     * The reader silenced this row's news. An unread row keeps its heavier,
     * darker name, so it still reads as unread where it stands, but draws no
     * dot: the dot is what calls from across the window, and a muted row has
     * asked not to.
     */
    muted?: boolean;
    /**
     * The row is what a voice call is pointing at right now. It is its own
     * mark — a ring and a microphone after the name — and never borrows the
     * selected or unread treatment: the reader is told where voice is about to
     * go without the sidebar claiming they already went there.
     */
    voiceFocus?: boolean;
    /**
     * A small glyph right after the name for what kind of thing the row is,
     * where its own picture does not say so. It stands before `mark`.
     */
    kindMark?: {
        icon: IconName;
        label: string;
    };
    /**
     * A small glyph after the name for something the row's place is, such as
     * a lock on an automaton only some people see, with what it means in a
     * tooltip: `label`, and `detail` quieter under it.
     */
    mark?: {
        icon: IconName;
        label: string;
        detail?: string;
    };
    /**
     * A small pill after the name, in a word or two, for news about the row
     * itself rather than inside it, such as "New" on something just shared
     * with the reader. Absent shows nothing.
     */
    tag?: string;
    /**
     * What GenUI Forms wait in this row's chat, in quiet secondary text after
     * the name: how many, then the first one's label as the server wrote it
     * ("Security · Computer access"). The label gives way to the name before
     * the name gives way to it.
     */
    attention?: {
        label: string;
        count: number;
    };
};
/** Whether a section draws its rows as a grid of tiles rather than a tree. */
function sectionIsGrid(section: SidebarSection | undefined): boolean {
    return section?.layout === "icons" || section?.layout === "avatars";
}

/**
 * Left inset of the row content at depth 0: `--happy-sidebar-row-leading`,
 * which centres the 20px leading lane 16px from the row's edge, as far as the
 * row's top. Restated here because an indented row is positioned from script.
 */
export const SIDEBAR_ROW_PADDING_X = 6;
/** Additional left inset applied per nesting level so children sit under their parent. */
export const SIDEBAR_ROW_INDENT = 16;
/** A plain row's height, which the drag surface assumes. */
export const SIDEBAR_ROW_HEIGHT = 32;
export const SIDEBAR_ROW_GAP = 2;
/**
 * The square a row's trailing marks occupy: the activity spinner and each
 * control are the same box, so one can take the other's place without moving.
 */
export const SIDEBAR_SLOT_CELL = 18;
/** Distance between two controls queued in the same lane. */
export const SIDEBAR_CONTROL_GAP = 4;
/**
 * The gap between the marks at the row's trailing edge: between the delta and
 * the activity mark, and between two controls laid over them. It is the panel
 * inset — the distance between a row's last marks is the distance the row keeps
 * from the panel edge — which is why it is 6 rather than a step off the 4px
 * grid: 4 crowds the delta against the spinner, and 8 pushes them apart into
 * two separate things.
 *
 * Every gap in the lane is applied inline from here, including the ones CSS
 * could state itself, because the lane's resting width is a sum of this and the
 * two constants above. A second copy in the stylesheet could drift out of
 * agreement with that width, and the controls would no longer land on the cells
 * they cover.
 */
export const SIDEBAR_TRAILING_GAP = 6;
/**
 * How far a name may run under the empty side of the first hover control's
 * cell while the controls show. The glyph is narrower than its cell, so the
 * name's fade can end this much closer to the X before the two read as touching.
 */
export const SIDEBAR_CONTROL_NAME_INSET = 4;
/** The width of every menu the sidebar opens, from a row or from a heading control. */
const SIDEBAR_MENU_WIDTH = 216;
/** The one control a section heading offers, beside the section's own label. */
export type SidebarSectionAction = {
    icon: IconName;
    label: string;
    /** Keeps the heading action visible while its owning surface is unavailable. */
    disabled?: boolean;
    /**
     * True while the act it starts is still running. The control shows a spinner
     * in place of its glyph and refuses to be pressed again, so an act that takes
     * long enough to be pressed twice cannot be started twice from here.
     */
    busy?: boolean;
    /**
     * `hover` keeps the control out of the way until the heading is hovered or the
     * control is focused, for a secondary act on a list someone is reading. `always`
     * keeps it visible, for a control the section exists to offer. Hover is the
     * default because that is what a heading control has always done here.
     */
    reveal?: "hover" | "always";
    /** The window chord that does the same thing, shown under the control on hover. */
    shortcut?: KeyboardShortcut;
    /**
     * Rows the control opens as a menu under itself instead of reporting
     * `onSectionAction`, for a heading whose act is a choice among several
     * things. A chosen row is reported through `onSectionMenuSelect`.
     */
    menuItems?: MenuItem[];
};

/** The one control in the sidebar's own heading, beside the window's collapse control. */
export type SidebarHeaderAction = {
    icon: IconName;
    label: string;
    /** Keeps the control in its place while the act is unavailable. */
    disabled?: boolean;
    /**
     * Turns the control into a menu of these acts, reported through
     * `onHeaderMenuSelect` with the chosen item's ID, for a heading that offers
     * more than one thing to make.
     */
    menu?: readonly MenuItem[];
};

/**
 * Which control in a section reported an act: its heading, the heading's
 * secondary control, or its empty state.
 */
export type SidebarSectionActionSource = "heading" | "secondary" | "empty";

/** Something a carried row or tile can be dropped as, wherever it then stands. */
export type SidebarDropSegment = {
    id: string;
    /** What it would become: a row, a small tile or a large face. */
    shape: "row" | "icon" | "avatar";
    /** It starts a section of its own where the line is, rather than join one there is. */
    apart?: boolean;
};

export type SidebarSection = {
    /**
     * Lets the section be carried whole to another place among the movable
     * sections, reported to `onSectionReorder`. Its handle is hidden above it
     * and says `title` once the pointer is on it.
     */
    movable?: { readonly title: string };
    /**
     * `icons` draws the section's rows as a grid of icon-only tiles, as Arc
     * pins its favourites, reordered among themselves with `onItemReorder`.
     * With `itemDragAcrossSections`, a tile carried out lands among the rows of
     * a section that takes drops, and a row carried over the grid lands as a
     * tile when `acceptsDrops` is true.
     *
     * `avatars` is the same grid drawn large, three to a row: each tile wears
     * the row's face big, with its name under it.
     */
    layout?: "icons" | "avatars";
    /**
     * Whether a row dragged from another section may land here. Only read when
     * `itemDragAcrossSections` is set; a section that refuses keeps its rows'
     * own order arrangeable but takes none from elsewhere.
     */
    acceptsDrops?: boolean;
    /** All rows belong to heading items; do not let a row land above the first. */
    itemsRequireHeading?: boolean;
    /** Make the label and trailing chevron one disclosure button. */
    headingDisclosure?: boolean;
    /** Plain context, visible below open and folded headings. */
    context?: string;
    /** Recent focus occupies a fixed two-line slot, including while folded. */
    recentFocus?: string;
    /**
     * A controlled disclosure of a section's ordered tail. It counts top-level
     * rows: a row's nested children stay with it.
     */
    tail?: { visibleCount: number; expanded: boolean };
    /** Input needed from the reader, visible even while the section is folded. */
    attentionCount?: number;
    action?: SidebarSectionAction;
    /**
     * A second heading control, drawn just before `action` and reported as
     * `secondary`. A hover-revealed one shows while the pointer is anywhere over
     * the section rather than only its heading, and while keyboard focus is
     * inside it, so it can be found from the rows it acts on.
     */
    secondaryAction?: SidebarSectionAction;
    empty?: {
        /**
         * The one act an empty section offers, reported through
         * `onSectionAction`. Omit it when there is nothing the reader can do
         * about the state being described — a section waiting on a machine it
         * does not control states the wait and offers no button, rather than
         * one that would go nowhere.
         */
        actionLabel?: string;
        description: string;
        icon?: IconName;
        title?: string;
    };
    /**
     * The act that fills a section, as one quiet row in place of the rows it
     * has none of, reported through `onSectionAction` as `empty`. The row goes
     * once the section has rows; the heading's own control stays.
     */
    emptyAction?: {
        /** Keeps the row in its place while the act is unavailable, so nothing below it moves. */
        disabled?: boolean;
        /** Defaults to `plus`. */
        icon?: IconName;
        label: string;
    };
    id: string;
    /** Renders only the labeled action row, useful as a hierarchy heading. */
    headingOnly?: boolean;
    items: SidebarItem[];
    label?: string;
    /** A controlled fold for a whole work section. */
    collapsed?: boolean;
    /**
     * What went wrong with this section, said under its heading until it
     * clears. It is the section's, not a row's, in both directions: an add that
     * is refused has no row to fail on, and a section whose whole source is
     * unreachable has no rows at all to carry the news.
     *
     * A section that lists one machine's work uses this for that machine's
     * connection. The failure belongs here rather than in `empty`, because a
     * source that cannot be reached is not the same as a source with nothing in
     * it, and a reader shown "nothing here" would believe the wrong thing.
     */
    error?: string;
    /**
     * A voice call is pointing at a row this section is not showing — the list
     * is folded away — so the heading carries the microphone for it.
     */
    voiceFocus?: boolean;
};

/** One visible sidebar destination the caller wants Command-numbered. */
export type SidebarNumberShortcutTarget = {
    itemId: string;
    sectionId: string;
};

/**
 * The one move a reorder drag made: the row that travelled and the row it now
 * follows among the peers it was dragged between, `null` when it landed first.
 *
 * A move is reported rather than a rearranged list of ids because only the
 * sidebar knows which rows the drag was actually moving — the top-level blocks,
 * or one row's children — and a durable order is stated as one row relative to
 * one neighbour anyway. Recovering that from a restated arrangement means
 * guessing which list it belongs to, and guessing wrong silently drops the drop.
 */
export interface SidebarReorder {
    /** The row that moved, or the half of a `split` row carried out of it. */
    readonly id: string;
    readonly afterId: string | null;
    /** Set when the drag rearranged one row's children rather than the top level. */
    readonly parentId?: string;
}
/** The side of a split row an entry takes: half of the row, start or end. */
export type SidebarSplitSide = "leading" | "trailing";
/**
 * Which end of a row says that work is running in it.
 *
 * `trailing` is the product's own answer and the default: the leading lane is
 * identity, so a busy row still shows the face or glyph the reader picks it out
 * by, and a column of spinners where the avatars were is a column with nothing
 * left to aim at. `leading` puts the mark before the name instead, which reads
 * as a list of what is happening rather than a list of what exists — a
 * different thing to want, and worth being able to want.
 */
export type SidebarActivityPlacement = "leading" | "trailing";

/**
 * The rows a sidebar draws, by item ID in order, and the range of them on
 * screen; `-1` for both when none is.
 */
export interface SidebarRowsVisible {
    readonly itemIds: readonly string[];
    readonly firstVisible: number;
    readonly lastVisible: number;
}

export type SidebarProps = Omit<HTMLAttributes<HTMLElement>, "style"> & {
    /**
     * The strip of spaces at the foot of the sidebar, above `footer`, for a
     * window whose sidebar has several (`SidebarSpaceBar`).
     */
    spaceBar?: ReactNode;
    /** A sideways swipe over the sidebar: `1` towards the next space, `-1` the previous. */
    onSpaceSwipe?: (direction: 1 | -1) => void;
    /** Gesture attention ends outside this surface too, and on disposal. */
    onInteractionChange?: (interacting: boolean) => void;
    /** The pointer gesture's lifetime, independent of hover and menus. */
    onDragChange?: (dragging: boolean) => void;
    interactionEnabled?: boolean;
    /**
     * The arrows, Home and End walk the focus through every item but the
     * separators, and only one item is a Tab stop: the one last focused, or
     * the active one. Enter or Space activates what has focus — a row opens, a
     * heading folds — so renaming moves to F2.
     */
    keyboardNavigation?: boolean;
    /** Keep the identity lane intact when a row folds. Defaults to leading. */
    foldControlPlacement?: "leading" | "trailing";
    /**
     * Reveal section and row fold controls only on hover or keyboard focus. With
     * trailing folds, a revealed row fold is laid over the row's trailing marks
     * while it shows; without this, it is the row's always-visible last column.
     */
    foldControlReveal?: "hover";
    onSectionCollapseToggle?: (sectionId: string) => void;
    onSectionTailToggle?: (sectionId: string) => void;
    activeItemId: string;
    /**
     * A row somebody asked to see. Each new `serial` brings that row into view
     * the way a row made active is, even when it is the active row already.
     * Opening whatever is folded over it is the caller's part.
     */
    revealRequest?: { readonly itemId: string; readonly serial: number };
    /** Which end of a row reports work. Defaults to `trailing`. */
    activityPlacement?: SidebarActivityPlacement;
    /**
     * Pinned rows beneath the compose row, for the few acts that belong to the
     * window rather than to any one row in the list. They are reported through
     * `onItemSelect` like any other row and match `activeItemId` when they open
     * a durable destination of their own.
     */
    actions?: SidebarItem[];
    /** Join global rows at the normal 2px rhythm, then separate them from sections. */
    actionsDivider?: boolean;
    /** A folded collection that remains below the scrolling topic sections. */
    bottomSection?: {
        id: string;
        label: string;
        collapsed: boolean;
        items: SidebarItem[];
    };
    /** Agent-authored menu content between the pinned actions and project sections. */
    bodyAccessory?: ReactNode;
    /**
     * Renders the product logo instead of a custom title row.
     */
    brand?: boolean;
    /**
     * Whether the compose row is the place the window is currently showing.
     * Create is a destination rather than a card thrown over one, so the row
     * that leads there wears the same selection every other row does.
     */
    composeActive?: boolean;
    composeLabel?: string;
    /** Always-visible compose hint. Its aria value may include equivalent chords. */
    composeShortcut?: KeyboardShortcut;
    composeTooltip?: string;
    /** A row above the compose row that opens the window's search. */
    searchRow?: { label: string; shortcut?: KeyboardShortcut; onOpen: () => void };
    /**
     * Draws the compose row just above this section, under a hairline, instead
     * of at the top: the way Arc keeps its New Tab row over the tabs it makes.
     */
    composeBeforeSectionId?: string;
    /**
     * A search field at the top in place of `searchRow`: typing filters the
     * sidebar's own rows in place, the arrows walk the matches, Enter opens
     * one through `onItemSelect`, and Escape clears it.
     */
    searchField?: SidebarSearchFieldConfig;
    /**
     * `roomy` draws every row 40px tall with a soft 11px pill, as Arc's
     * sidebar does; geometry is measured, so drags follow either size.
     */
    rowSize?: "regular" | "roomy";
    /**
     * A quiet row closing the section named by `afterSectionId`, that drops a
     * menu of the other things the window can make, reported through
     * `onSelect` with the chosen item's ID.
     */
    createRow?: {
        afterSectionId: string;
        label: string;
        items: readonly MenuItem[];
        onSelect: (id: string) => void;
    };
    footer?: ReactNode;
    /** Stable product context rendered between the 56px heading and scrollport. */
    headerAccessory?: ReactNode;
    /** The scrolling list's first item, edge to edge, which scrolls away with the rows. */
    bodyLeading?: ReactNode;
    /**
     * The rows drawn, top to bottom, and which of them are on screen, after
     * a scroll, a resize, a fold or a change of rows: at most once a frame,
     * and only when something changed. A folded row is not drawn.
     */
    onRowsVisibleChange?: (rows: SidebarRowsVisible) => void;
    /** A speculative reader only needs the viewport where scrolling comes to rest. */
    rowsVisibleTiming?: "frame" | "settled";
    /** Compact context anchored at the trailing edge of the 56px top heading. */
    headerTrailing?: ReactNode;
    /**
     * A control at the very end of the heading, reported through
     * `onHeaderAction`. Hosted in a collapsible shell it sits just before the
     * shell's collapse control, as a pair of the same size.
     */
    headerAction?: SidebarHeaderAction;
    onHeaderAction?: () => void;
    onHeaderMenuSelect?: (id: string) => void;
    /**
     * Drill-down mode: replaces the brand/title heading with a back button to
     * the left of `title`, and animates the body in. Use for a pushed detail
     * level such as the administration sub-navigation.
     */
    onBack?: () => void;
    onCompose?: () => void;
    /** Returns the context-menu actions available for one row. Empty means no menu. */
    itemMenuItems?: (item: SidebarItem) => MenuItem[];
    /**
     * A row's menu action was chosen; `at` is where its menu stood, in window
     * coordinates, for a popover the action opens in its place.
     */
    onItemMenuSelect?: (
        item: SidebarItem,
        actionId: string,
        at: { readonly x: number; readonly y: number },
    ) => void;
    /** The menu action that edits the row's existing label in place. */
    itemRename?: {
        actionId: string;
        onSubmit: (item: SidebarItem, name: string) => void;
    };
    onItemSelect: (id: string) => void;
    /**
     * The card a `widget` row is drawn as, called each time the sidebar
     * draws; the card's own controls work in place, and a click anywhere
     * else on it selects the row.
     */
    itemCard?: (item: SidebarItem) => ReactNode;
    /**
     * The reader is likely to select this row next: the pointer settled on it or pressed it. Only
     * a hint, for loading what the row opens ahead of time; nothing visible should change.
     */
    onItemIntent?: (id: string) => void;
    /** Invoked when a row's trailing `action` control is used. */
    onItemAction?: (id: string) => void;
    /** Invoked when a row's name-side `secondaryAction` control is used. */
    onItemSecondaryAction?: (id: string) => void;
    /**
     * Enables arranging the pinned `actions` and reports the one move a drag or
     * a keyboard move made. Without it the pinned rows are fixed, which is what
     * a window with nowhere to remember an order should offer.
     */
    onActionReorder?: (move: SidebarReorder) => void;
    /**
     * Enables dragging rows into a different order and reports the one move a
     * drag made, on release. A top-level row carries its nested rows with it; a
     * nested row travels among its siblings inside its own parent and never
     * leaves it. Without this the rows are not draggable and nothing about them
     * changes.
     */
    onItemReorder?: (sectionId: string, move: SidebarReorder) => void;
    /**
     * Lets a top-level row be carried into another section as well as along its
     * own. The drag then leaves the other rows where they are and draws a line
     * where the row will land; the move is reported to `onItemReorder` with the
     * section it landed in. A nested row still never leaves its parent.
     */
    itemDragAcrossSections?: boolean;
    /**
     * Lets a row held over the middle of another be joined with it, reported on
     * release with the side of the row it takes. The gaps between rows still
     * take it as a move. Headings, separators, `split` rows and the tiles of a
     * grid are never joined onto. Read only with `itemDragAcrossSections`.
     */
    onItemSplit?: (id: string, ontoId: string, side: SidebarSplitSide) => void;
    /**
     * Lets a row held over the middle of a top-level `folder` row go into it,
     * reported on release with the folder's row. A folder or `split` row is
     * never carried into one. Read only with `itemDragAcrossSections`.
     */
    onItemDropInto?: (id: string, folderId: string) => void;
    /**
     * What a carried row or tile may be dropped as among the `movable`
     * sections, reported to `onItemDropSegment`. There a line says where it
     * lands and nothing moves; the tiles and faces it may be instead stand at
     * the line's right end, picked by moving right. An `apart` row may also be
     * let go between two grids, where it stands alone. Read only with
     * `itemDragAcrossSections`.
     */
    dropSegmentsOf?: (id: string) => readonly SidebarDropSegment[];
    /** `afterSectionId` is where an `apart` one starts its section, first for `null`. */
    onItemDropSegment?: (id: string, segmentId: string, afterSectionId: string | null) => void;
    /** A `movable` section carried after another, or first for `null`. */
    onSectionReorder?: (sectionId: string, afterSectionId: string | null) => void;
    /**
     * Lets a row nested one level under a top-level `folder` row be carried
     * out of it: held past the folder's own rows, it lands between rows as a
     * top-level row does, reported to `onItemReorder` without a `parentId`.
     * Read only with `itemDragAcrossSections`.
     */
    folderItemsLeave?: boolean;
    /**
     * Invoked by a foldable row's disclosure control, with the row that was
     * folded or unfolded. Whether it is now open is the caller's to record and
     * to say back through `collapsed`, so the sidebar never holds an opinion
     * about the tree that outlives one render.
     *
     * Without it no row discloses, whatever it says about being collapsed: a
     * control that folds a row a caller cannot remember folding is a control
     * that undoes itself on the next update.
     */
    onItemCollapseToggle?: (id: string) => void;
    /**
     * Whether a row other than a section heading draws a fold of its own.
     * Defaults to true. `false` leaves those rows' `collapsed` to the caller
     * alone, which opens a row's children as the row is selected; a section
     * heading still folds through `onItemCollapseToggle`.
     */
    itemFoldControls?: boolean;
    /**
     * Invoked by a section's heading control or by its empty state's button
     * or `emptyAction` row. The two are reported apart because they are different acts on the
     * same section — adding something to it, and the one act an empty section
     * offers instead — and a caller that conflated them would run the wrong one.
     */
    onSectionAction?: (sectionId: string, source: SidebarSectionActionSource) => void;
    /** A row was chosen from a heading control's `menuItems`. */
    onSectionMenuSelect?: (
        sectionId: string,
        source: SidebarSectionActionSource,
        actionId: string,
    ) => void;
    /**
     * Binds Command-1…9 to up to nine visible section destinations.
     * `numberShortcutTargets` can state their order; otherwise visible rows
     * are numbered in reading order. Pinned utilities and Compose never consume
     * destination digits.
     */
    numberShortcuts?: boolean;
    numberShortcutTargets?: readonly SidebarNumberShortcutTarget[];
    sections: SidebarSection[];
    style?: CSSProperties;
    subtitle?: string;
    title?: string;
    /** The chevron after the title, for a title that opens a menu. Defaults to true. */
    titleChevron?: boolean;
};
function leadingIcon(item: SidebarItem): IconName {
    if (item.kind === "workspace") return item.icon ?? "branch";
    if (item.kind === "channel") return item.icon ?? "hash";
    if (item.kind === "action") return item.icon ?? "plus";
    if (item.kind === "folder") return item.icon ?? "archive";
    return item.icon ?? "inbox";
}
/**
 * Nested rows are introduced by an ASCII branch instead of repeating the parent's
 * glyph, so the hash only ever marks a top-level channel and the worktree mark only a
 * top-level workspace: under a project the branch line already says the row is a
 * worktree, and a branch glyph beside a branch line says it twice. A row keeps an
 * explicitly supplied icon (a private channel's lock, say) because that carries
 * information the branch cannot — and an emoji is the strongest case of that, since
 * it is the mark the reader picked for this row and nothing else in the column
 * carries it.
 */
function showsLeadingSlot(item: SidebarItem, onCard = false): boolean {
    if (item.iconless) return false;
    if (item.report) return true;
    if (item.contextAvatars?.length || item.repositories?.length) return true;
    // On a folder's card no branch introduces the rows directly in it.
    if ((item.depth ?? 0) <= (onCard ? 1 : 0)) return true;
    if (item.kind === "person" || item.kind === "agent" || item.kind === "project") return true;
    return item.icon !== undefined || item.emoji !== undefined;
}
/** One row as it is drawn: the row itself, and whether it has a tree to fold. */
interface SidebarVisibleRow {
    readonly item: SidebarItem;
    /** True when rows are nested under this one, whether or not they show now. */
    readonly foldable: boolean;
    /**
     * How many rows this row's own fold is hiding: every row nested under it,
     * at any depth, while it is shut, and none while it is open.
     */
    readonly folded: number;
}

/**
 * The rows a section actually shows: every row, less the ones nested under a
 * row that is folded shut, each carrying whether it has anything to fold.
 *
 * Both answers come from one pass over the stated rows, because both are about
 * the same thing — what is nested under what — and a folded row's children have
 * to be counted before they are dropped. Asking the drawn list whether a row has
 * children would say no about every row that is shut, which is exactly the row
 * whose control has to be there.
 *
 * A fold takes the whole tree beneath it, not one level: a folder folded away
 * takes the folders inside it with it whatever those said about themselves, so a
 * row reopened later is found as it was left rather than having quietly unfolded
 * while nobody could see it.
 *
 * Everything downstream — the tree elbows, the drag units, the keyboard
 * moves — reads the rows this returns, so a fold is one filter at the top rather
 * than a condition each of them has to remember.
 */
function visibleRows(items: readonly SidebarItem[]): readonly SidebarVisibleRow[] {
    const rows: SidebarVisibleRow[] = [];
    // The depth a row must be shallower than to be shown again, once a folded
    // row has been passed. Nothing is hidden until one is.
    let hiddenBelow: number | undefined;
    // A folded section takes every row up to the next section or separator.
    let runHidden = false;
    for (const [index, item] of items.entries()) {
        const depth = item.depth ?? 0;
        if ((item.kind === "section" || item.kind === "separator") && depth === 0) {
            hiddenBelow = undefined;
            runHidden = item.kind === "section" && item.collapsed === true;
            rows.push({
                foldable: item.kind === "section" && item.collapsed !== undefined,
                folded: 0,
                item,
            });
            continue;
        }
        if (runHidden) continue;
        if (hiddenBelow !== undefined) {
            if (depth >= hiddenBelow) continue;
            hiddenBelow = undefined;
        }
        let folded = 0;
        if (item.collapsed === true) {
            hiddenBelow = depth + 1;
            while ((items[index + 1 + folded]?.depth ?? 0) > depth) folded += 1;
        }
        rows.push({ foldable: (items[index + 1]?.depth ?? 0) > depth, folded, item });
    }
    return rows;
}

interface SidebarShortcutRow {
    readonly item: SidebarItem;
    readonly sectionId: string;
}

const NUMBER_SHORTCUTS = Array.from({ length: 9 }, (_, index) =>
    commandShortcut(String(index + 1)),
);

function shortcutRowsOf(
    sections: readonly SidebarSection[],
    targets?: readonly SidebarNumberShortcutTarget[],
    activeItemId?: string,
): readonly SidebarShortcutRow[] {
    const rows = sections.flatMap((section) =>
        section.headingOnly || section.collapsed
            ? []
            : sectionRows(section, activeItemId).map((row) => ({
                  item: row.item,
                  sectionId: section.id,
              })),
    );
    if (targets === undefined) return rows.slice(0, 9);
    const rowsByKey = new Map(rows.map((row) => [rowKey(row.sectionId, row.item.id), row]));
    return targets
        .flatMap((target) => {
            const key = rowKey(target.sectionId, target.itemId);
            const row = rowsByKey.get(key);
            if (!row) return [];
            rowsByKey.delete(key);
            return [row];
        })
        .slice(0, 9);
}

function sectionRows(section: SidebarSection, activeItemId?: string) {
    const rows = visibleRows(section.items);
    const tail = section.tail;
    if (!tail || tail.expanded) return rows;
    let roots = 0;
    // Keep a focused destination mounted even if an updated tail boundary passes it.
    return rows.filter((row) => {
        if ((row.item.depth ?? 0) === 0) roots += 1;
        return roots <= tail.visibleCount || row.item.id === activeItemId;
    });
}

/** How many top-level rows a list holds; nested children travel with their row. */
function rootCount(rows: readonly { readonly item: SidebarItem }[]): number {
    return rows.filter((row) => (row.item.depth ?? 0) === 0).length;
}

/** Pointer travel, in px, before a press becomes a drag instead of a selection. */
const DRAG_THRESHOLD = 4;
/**
 * How long the pointer rests on a row before it counts as an intent to open it. Long enough that
 * sweeping across the list reports nothing, short against the time a reader takes to click.
 */
const ROW_INTENT_DWELL_MS = 60;

/**
 * The list the pinned `actions` are arranged in. They are not a section — they
 * carry no heading and belong to the window rather than to any list of entities
 * — but they are rearranged by exactly the same machinery, so they need a list
 * identity of their own. A symbol, so that no caller's section id can ever be
 * mistaken for it.
 */
const ACTIONS_LIST = Symbol("happy-sidebar-actions");

/** Which list a reorder is happening in: one section, or the pinned actions. */
type SidebarListId = string | typeof ACTIONS_LIST;

/**
 * One row's identity across the whole sidebar: which list it is in, and which
 * row. The list is length-prefixed so that no id, however it is written, can
 * shift the boundary between the two and answer for another list's row.
 */
function rowKey(listId: SidebarListId, itemId: string): string {
    const list = typeof listId === "string" ? listId : "";
    return `${String(list.length)}:${list}${itemId}`;
}

/**
 * Which rows the sidebar holds and in what order, folded rows included, so
 * that folding one changes nothing here and any move, arrival or removal does.
 */
function arrangementOf(
    sections: readonly SidebarSection[],
    actions: readonly SidebarItem[],
): string {
    return JSON.stringify([
        actions.map((item) => item.id),
        sections.map((section) => [section.id, section.items.map((item) => item.id)]),
    ]);
}

/** True when the reader asked for no motion, so a drop lands instead of gliding. */
function reducedMotion(): boolean {
    return (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

/**
 * How long the lift under a carried row takes to arrive and to go again. A row
 * is picked up and put down by hand, and neither is an instant: the shadow that
 * says the row has left the column comes up under it and settles back out rather
 * than being switched on and off. Stated here and in the stylesheet both — the
 * fade is the stylesheet's, and this is how long the sidebar keeps the surface
 * on screen for it to run. Only a drag moves anything in the sidebar: folding,
 * selecting, and rows the document adds or removes are all instant.
 */
const LIFT_MS = 120;

/** How long a dropped row takes to travel from where it was to where it now is. */
const SETTLE_MS = 160;
/** The gap between two sections, as the stylesheet states it. */
const SIDEBAR_SECTION_GAP = 12;
/** One of the forms offered at the right end of the landing line, and the space between two. */
const DROP_OPTION_WIDTHS = { avatar: 46, icon: 34 } as const;
const DROP_OPTION_GAP = 4;
const DROP_OPTION_HEIGHT = 40;

type SidebarDropOption = SidebarDropSegment & { readonly shape: "icon" | "avatar" };

/** How far along the options the `index`th begins, and so how wide those before it are. */
const dropOptionStart = (options: readonly SidebarDropOption[], index: number): number =>
    options
        .slice(0, index)
        .reduce((start, { shape }) => start + DROP_OPTION_WIDTHS[shape] + DROP_OPTION_GAP, 0);
/** How far outside the scrollport a stopped spinner starts turning again: about three rows. */
const SPINNER_SIGHT_MARGIN = 96;
// Keep a small final slope so WebKit does not pause before the last subpixel of a drop.
// Nearly there well before its end: a drop hands a row on from one glide to the
// next, and what a slower one had left would be seen to stop and creep.
const SETTLE_EASING = "cubic-bezier(0.22, 1, 0.36, 0.95)";
// For whole sections and rows changing sections, which go further: it sets off
// gently enough that no frame covers most of the way, which reads as a jump.
const GLIDE_EASING = "cubic-bezier(0.3, 0.5, 0.3, 0.95)";
/**
 * How long the body takes to scroll an active row into view: a quarter of a
 * millisecond for each pixel on top of `REVEAL_MIN_MS`, up to `REVEAL_MAX_MS`,
 * so a long way is not covered at a short way's speed.
 */
const REVEAL_MIN_MS = 200;
const REVEAL_MAX_MS = 400;
const REVEAL_MS_PER_PX = 0.25;
/**
 * The reveal's curve, CSS `ease`. It starts gently and lands softly. The
 * settle's own curve starts at four and a half times its average speed, which
 * suits a 34px glide but throws a long scroll a third of the way in its first
 * frame and then crawls the last pixels one at a time.
 */
const REVEAL_EASING = cubicBezier(0.25, 0.1, 0.25, 1);
/**
 * The most one frame advances the reveal's clock. A frame that runs long, as
 * the one that opens what the row addresses often does, delays the glide
 * rather than making it leap to catch up.
 */
const REVEAL_FRAME_MS = 1000 / 60;
/** How many rows of the list a revealed row keeps between itself and the edge it came in at. */
const REVEAL_MARGIN_ROWS = 5;

/** The wordmark's name: the company's own, the same in every language. */
const BRAND_NAME = "Happy Engineering";
/** The active row, the one the arrows over the body point at. */
const SIDEBAR_ACTIVE_ROW = '[data-happy-desktop-ui="sidebar-item"][data-active]';

/**
 * Which way the active row lies outside the body's scrollport, or nothing when
 * any of it is on screen, there is none, or it is folded away.
 */
function activeRowAway(viewport: HTMLElement): "up" | "down" | undefined {
    // The first one laid out: rows behind a search's results take no room.
    const box = [...viewport.querySelectorAll<HTMLElement>(SIDEBAR_ACTIVE_ROW)]
        .map((row) => row.getBoundingClientRect())
        .find((rect) => rect.height > 0);
    if (!box) return undefined;
    const view = viewport.getBoundingClientRect();
    if (box.bottom <= view.top) return "up";
    if (box.top >= view.bottom) return "down";
    return undefined;
}

/** A CSS `cubic-bezier()` timing function, as progress by elapsed fraction. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
    const at = (a: number, b: number, t: number) =>
        3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
    return (x) => {
        if (x <= 0) return 0;
        if (x >= 1) return 1;
        let low = 0;
        let high = 1;
        for (let index = 0; index < 30; index += 1) {
            const middle = (low + high) / 2;
            if (at(x1, x2, middle) < x) low = middle;
            else high = middle;
        }
        return at(y1, y2, (low + high) / 2);
    };
}

/**
 * Where the body's scroll puts a row it has to reveal, or nothing when the row
 * is already wholly on screen. The row stops `REVEAL_MARGIN_ROWS` of its own
 * pitch inside the edge it came in at — centred instead where the scrollport
 * is too short for that — and the list's own ends stop it short of either.
 */
function revealScrollTop(viewport: HTMLElement, row: DOMRect): number | undefined {
    const view = viewport.getBoundingClientRect();
    if (row.top >= view.top && row.bottom <= view.bottom) return undefined;
    const margin = REVEAL_MARGIN_ROWS * (row.height + SIDEBAR_ROW_GAP);
    const offset =
        view.height < row.height + 2 * margin
            ? row.top - view.top - (view.height - row.height) / 2
            : row.top < view.top
              ? row.top - view.top - margin
              : row.bottom - view.bottom + margin;
    const max = viewport.scrollHeight - viewport.clientHeight;
    return Math.min(max, Math.max(0, viewport.scrollTop + offset));
}

/**
 * Scrolls the body to `target` on `REVEAL_EASING`, or at once under reduced
 * motion. The clock advances with the frames the browser paints, starting a
 * frame in so the first one already moves, and never more than
 * `REVEAL_FRAME_MS` at a time. The reader's own scrolling takes over: a wheel,
 * a touch or a press on the body, or the scroll moving anywhere but where the
 * last frame put it, ends the glide where it stands. Returns what stops it
 * early.
 */
function revealScroll(viewport: HTMLElement, target: number): () => void {
    if (reducedMotion()) {
        viewport.scrollTop = target;
        return () => undefined;
    }
    const from = viewport.scrollTop;
    const duration = Math.min(
        REVEAL_MAX_MS,
        REVEAL_MIN_MS + Math.abs(target - from) * REVEAL_MS_PER_PX,
    );
    let frame = 0;
    let placed = from;
    let elapsed = 0;
    let last: number | undefined;
    const stop = () => {
        cancelAnimationFrame(frame);
        for (const type of ["wheel", "touchstart", "pointerdown"])
            viewport.removeEventListener(type, stop);
    };
    for (const type of ["wheel", "touchstart", "pointerdown"])
        viewport.addEventListener(type, stop, { passive: true });
    const step = (now: number) => {
        if (!viewport.isConnected || Math.abs(viewport.scrollTop - placed) > 1) {
            stop();
            return;
        }
        elapsed += last === undefined ? REVEAL_FRAME_MS : Math.min(now - last, REVEAL_FRAME_MS);
        last = now;
        const progress = REVEAL_EASING(elapsed / duration);
        viewport.scrollTop = from + (target - from) * progress;
        placed = viewport.scrollTop;
        if (progress < 1) frame = requestAnimationFrame(step);
        else stop();
    };
    frame = requestAnimationFrame(step);
    return stop;
}
/**
 * How long a drop holds the geometry it captured while it waits for the render
 * that rearranges the rows. Long enough for a reorder to come back through the
 * store, short enough that a move which never lands lets the row go rather than
 * leaving it lit and replaying it much later from coordinates that have expired.
 */
const SETTLE_WAIT_MS = 500;

interface SidebarDrag {
    readonly pointerId: number;
    /**
     * Where the pointer took hold, in the window, and how far the body was
     * scrolled then. Travel counts both, so a list scrolled under a still
     * pointer carries the held row along with the rows around it.
     */
    readonly startY: number;
    readonly startScrollTop: number;
    readonly deltaY: number;
    /** Index into `units`, not into `items`. */
    readonly from: number;
    readonly to: number;
    /** The rows each unit holds, so a unit that spans several rows moves as one. */
    readonly units: readonly (readonly number[])[];
    /**
     * The id of each unit, in the order they stood in when the drag began. The
     * move is read from these rather than from the rows at the drop, because a
     * live workspace keeps adding and removing rows: an arrival mid-drag shifts
     * every index the drag captured, and reading the drop through those indices
     * would report a different row, or no move at all.
     */
    readonly peers: readonly string[];
    readonly heights: readonly number[];
    /**
     * Where the held unit's rows stood when the drag began, from the list's
     * first row, so the lift fits rows that are not all one height.
     */
    readonly surface?: { readonly top: number; readonly height: number };
    /** Furthest legal visual travel, measured from the peer block boundaries. */
    readonly minimumDeltaY: number;
    readonly maximumDeltaY: number;
    /** Set when the drag rearranges one row's children rather than the top level. */
    readonly parentId?: string;
    /** Slots a drop may not land in because it would hide a row on screen. */
    readonly blocked?: (slot: number) => boolean;
    /** False until the pointer passes the threshold, so a click still selects. */
    readonly moved: boolean;
    /**
     * Set when the row may land in any section: where it may land, and where
     * the pointer has it landing now. Rows then hold still and a line marks the
     * landing instead of a gap opening.
     */
    readonly across?: {
        readonly slots: readonly SidebarDropSlot[];
        readonly target?: SidebarDropSlot;
        /** The slot the row already stands in; landing there moves nothing. */
        readonly home?: SidebarDropSlot;
        /** Where the pointer took hold, in the body content's coordinates. */
        readonly startY: number;
        /** Set when the row may be joined onto another. */
        readonly joins?: SidebarJoins;
        /** The row the held one is joined onto if it is let go now. */
        readonly split?: SidebarSplitTarget;
        /** Set among the pinned sections, where it lands as this says and nothing moves. */
        readonly pinned?: SidebarPinnedLanding;
    };
    /**
     * Set when a row nested in a folder may be carried out of it: where it
     * may land among the top-level rows, and where it lands now, once the
     * pointer has left the folder's own rows. Inside them it is ordered among
     * its siblings as any nested row is.
     */
    readonly leave?: {
        readonly slots: readonly SidebarDropSlot[];
        /** Where the pointer took hold, in the body content's coordinates. */
        readonly startY: number;
        /** The folder's rows, its own and the ones nested in it, in the body content's coordinates. */
        readonly top: number;
        readonly bottom: number;
        readonly target?: SidebarDropSlot;
    };
}

/** What a carried row can be joined onto, measured as the rows rest, in the body content's coordinates. */
interface SidebarJoins {
    readonly rows: readonly SidebarJoinRow[];
    /**
     * Where the pointer has passed each peer of the held row, by unit: below
     * `down` for one that stands after it, above `up` for one before it. Past
     * the peer's middle either way, so a row stays put while it is aimed at.
     */
    readonly passes: readonly { readonly down: number; readonly up: number }[];
}

/** One row another can be joined onto, where it rests. */
interface SidebarJoinRow {
    readonly id: string;
    readonly top: number;
    readonly bottom: number;
    /** In the window's coordinates: the list never scrolls sideways. */
    readonly left: number;
    readonly right: number;
    /** A folder's row, which a carried row goes into whole rather than half of. */
    readonly into?: boolean;
}

/** The row a carried one is joined onto when let go, and the side it takes, or `into` a folder's. */
interface SidebarSplitTarget {
    readonly id: string;
    readonly side: SidebarSplitSide | "into";
    readonly top: number;
    /** Where the row it is joined onto ends, in the body content's coordinates. */
    readonly bottom: number;
}

/**
 * How far into a row its middle begins, as a share of its height: the middle
 * 40% joins, and the 30% above and below it land before and after the row.
 */
const JOIN_EDGE = 0.3;
/** How long a carried row rests over another's middle before the two join. */
const JOIN_DWELL_MS = 160;

/** Whether a row can stand in a split: an entry of its own, and not one already. */
function itemJoins(item: SidebarItem | undefined): boolean {
    return (
        item !== undefined &&
        (item.depth ?? 0) === 0 &&
        item.reorderable !== false &&
        item.kind !== "section" &&
        item.kind !== "separator" &&
        item.kind !== "split"
    );
}

/** The row whose middle a point is over. */
function joinRowAt(
    rows: readonly SidebarJoinRow[],
    x: number,
    y: number,
): SidebarJoinRow | undefined {
    return rows.find((row) => {
        const edge = (row.bottom - row.top) * JOIN_EDGE;
        return x >= row.left && x <= row.right && y >= row.top + edge && y <= row.bottom - edge;
    });
}

/** The half of a row a point is over, which is the half a carried row takes; a folder's is taken whole. */
function joinSideAt(row: SidebarJoinRow, x: number): SidebarSplitSide | "into" {
    if (row.into) return "into";
    return x < (row.left + row.right) / 2 ? "leading" : "trailing";
}

/**
 * Where a row stands on a folder's card: its `header` draws the card, under
 * itself and every row in the folder, so the card goes wherever the header does.
 */
type SidebarCardPlace = "header" | "item";

/** Each shown row's place on a folder's card, its tint, and how many rows a header's card runs on under. */
function cardPlacesOf(items: readonly SidebarItem[]): readonly (
    | {
          readonly place: SidebarCardPlace;
          readonly rows?: number;
          readonly tint?: SidebarCardTint;
      }
    | undefined
)[] {
    let folder: SidebarItem | undefined;
    return items.map((item, index) => {
        if ((item.depth ?? 0) > 0)
            return folder ? { place: "item", tint: folder.cardTint } : undefined;
        folder = itemTakesInto(item) ? item : undefined;
        return folder
            ? {
                  place: "header",
                  rows: subtreeOf(items, index).length - 1,
                  tint: folder.cardTint,
              }
            : undefined;
    });
}

/** Whether a row is as tall as its own content, rather than one plain row. */
function rowSizesItself(item: SidebarItem): boolean {
    return item.kind === "widget" || item.report !== undefined;
}

/** Whether a row is a top-level folder another can be carried into. */
function itemTakesInto(item: SidebarItem | undefined): boolean {
    return item !== undefined && item.kind === "folder" && (item.depth ?? 0) === 0;
}

/** The landing slot among its peers of a row the pointer has carried to `y`. */
function joinPeerIndex(joins: SidebarJoins, from: number, y: number): number {
    let to = from;
    while (to < joins.passes.length - 1 && y > joins.passes[to + 1]!.down) to += 1;
    if (to > from) return to;
    while (to > 0 && y < joins.passes[to - 1]!.up) to -= 1;
    return to;
}

/** One place a carried row can land: a section, the row it follows, and the line's y. */
interface SidebarDropSlot {
    readonly sectionId: string;
    readonly afterId: string | null;
    /** In the body content's own coordinates. */
    readonly y: number;
}

/** Where a line marks a landing: between two rows, or upright between two tiles. */
interface SidebarDropLine {
    /** All in the body content's coordinates; its sides are the rows' own when left out. */
    readonly top: number;
    readonly left?: number;
    readonly right?: number;
    readonly height?: number;
    /** Over a carried section, which floats over the rows. */
    readonly section?: boolean;
}

/** Where a row or tile held among the pinned sections lands if it is let go now. */
interface SidebarPinnedLanding {
    /** Among a section's rows or tiles; with neither this nor `segment`, back where it was. */
    readonly place?: Omit<SidebarDropSlot, "y">;
    /** Dropped as something, wherever that puts it. */
    readonly segment?: string;
    /** The section one dropped apart starts its own after, first for `null`. */
    readonly afterSectionId?: string | null;
    readonly line?: SidebarDropLine;
    readonly shape: SidebarCarryShape;
    /** The other forms on offer at the line's right end, and the one the hand is on. */
    readonly options?: {
        readonly top: number;
        readonly left: number;
        readonly width: number;
        readonly segments: readonly SidebarDropOption[];
        readonly over?: number;
    };
}

interface SidebarPinnedTile {
    readonly id: string;
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
}

interface SidebarPinnedRow {
    readonly y: number;
    readonly landing: SidebarPinnedLanding;
    /** How near the hand takes it over a grid; without it a grid under the hand wins. */
    readonly reach?: number;
    /** The nearest edge of its section, where something dropped apart starts another. */
    readonly apart: { readonly afterSectionId: string | null; readonly line: SidebarDropLine };
}

/**
 * The pinned sections as they stood when the drag began, in the body content's
 * coordinates. Every aim among them is read from this and nothing moves while
 * one is taken, so where the hand is decides where it lands, and that alone.
 */
interface SidebarPinnedRest {
    readonly sectionIds: ReadonlySet<string>;
    /** Below this the hand is among the other rows. */
    readonly foot: number;
    readonly grids: readonly {
        readonly sectionId: string;
        readonly shape: SidebarCarryShape;
        readonly top: number;
        readonly bottom: number;
        readonly tiles: readonly SidebarPinnedTile[];
    }[];
    /** Between the pinned rows, or below everything when there are none. */
    readonly rows: readonly SidebarPinnedRow[];
    readonly options: readonly SidebarDropOption[];
    /** Where each option would put it; an `apart` one goes by the row it is picked at. */
    readonly optionLines: readonly SidebarDropLine[];
    readonly optionsLeft: number;
    /* What the hand is on now, which holds a little past its edges. */
    kind?: "grid" | "rows";
    over?: number;
    row?: SidebarPinnedRow;
    /** Where the hand came in, until it moves sideways from there to pick an option. */
    came?: number;
}

/** The line before the `index`th tile of a grid, or after its last. */
function tileLine(
    tiles: readonly SidebarPinnedTile[],
    index: number,
    width: number,
): SidebarDropLine | undefined {
    const before = tiles[index - 1];
    const tile = before ?? tiles[index];
    if (!tile) return undefined;
    const middle = before ? before.right + 3 : tile.left - 3;
    return {
        top: tile.top + 5,
        left: middle - 1,
        right: width - middle - 1,
        height: tile.bottom - tile.top - 8,
    };
}

/** The slot nearest the pointer, read in the body content's coordinates. */
function dropSlotNearest(
    slots: readonly SidebarDropSlot[],
    y: number,
): SidebarDropSlot | undefined {
    let best: SidebarDropSlot | undefined;
    for (const slot of slots)
        if (best === undefined || Math.abs(slot.y - y) < Math.abs(best.y - y)) best = slot;
    return best;
}

/**
 * The rows grouped into the units a drag moves: each top-level row followed by
 * the nested rows that belong to it. A project and the worktrees listed under it
 * are one thing on screen, so they travel together and a drag can never leave a
 * child stranded under a different parent.
 */
function blocksOf(items: readonly SidebarItem[]): readonly (readonly number[])[] {
    const blocks: number[][] = [];
    items.forEach((item, index) => {
        if ((item.depth ?? 0) === 0 || blocks.length === 0) blocks.push([index]);
        else blocks[blocks.length - 1]!.push(index);
    });
    return blocks;
}

/**
 * The peers a section is dragged among. A section is its heading and every row
 * after it up to the next section or separator, carried as one block; it lands
 * only between blocks, so it never splits another section's rows. A separator
 * stands alone, and the rows before the first section or after a separator are
 * one run.
 */
function sectionBlocksOf(items: readonly SidebarItem[]): readonly (readonly number[])[] {
    const blocks: number[][] = [];
    let open = false;
    items.forEach((item, index) => {
        const top = (item.depth ?? 0) === 0;
        const breaks = top && (item.kind === "section" || item.kind === "separator");
        if (breaks || !open || blocks.length === 0) blocks.push([index]);
        else blocks[blocks.length - 1]!.push(index);
        open = !(top && item.kind === "separator");
    });
    return blocks;
}

/**
 * The single move that turns `before` into `after`: the row that travelled and
 * the row it now follows (null at the front). For a control that reports a whole
 * rearranged list, such as a tab strip, where a durable order is stated as one
 * row moving relative to one neighbour — so the move is recovered by finding the
 * row whose removal makes the two orders identical. Two rows swapping places
 * yields either of them, and placing either one produces the arrangement that
 * was dragged.
 */
export function sidebarReorderMove(
    before: readonly string[],
    after: readonly string[],
): { readonly id: string; readonly afterId: string | null } | undefined {
    for (const id of after) {
        const withoutBefore = before.filter((candidate) => candidate !== id);
        const withoutAfter = after.filter((candidate) => candidate !== id);
        if (withoutBefore.every((candidate, index) => candidate === withoutAfter[index])) {
            const index = after.indexOf(id);
            return { id, afterId: index === 0 ? null : after[index - 1]! };
        }
    }
    return undefined;
}

/** The rows one row carries with it: itself, then the rows nested beneath it. */
function subtreeOf(items: readonly SidebarItem[], index: number): readonly number[] {
    const depth = items[index]?.depth ?? 0;
    const rows = [index];
    for (let row = index + 1; row < items.length && (items[row]!.depth ?? 0) > depth; row += 1)
        rows.push(row);
    return rows;
}

/**
 * What a drag starting on `index` rearranges, and among which peers. Dragging a
 * top-level row rearranges the top level, each row carrying its children;
 * dragging a nested row rearranges that row's siblings inside their own parent,
 * so a worktree can be ordered within its project but never dragged out of it.
 * The parent is the nearest row above that sits one level shallower, whatever
 * the depth: a folder tree nests as far as its owner nests it, and a folder
 * three levels down is ordered among the children of the folder holding it
 * rather than among everything under its top-level ancestor.
 */
function dragUnitsOf(
    items: readonly SidebarItem[],
    index: number,
): { units: readonly (readonly number[])[]; parentId?: string } {
    const depth = items[index]?.depth ?? 0;
    if (depth === 0) {
        // A row that cannot be moved holds its place, so it is nobody's peer
        // either: a drag arranges the unbroken run of movable rows around the
        // one it started on, and never carries a row past a fixed one or
        // pushes a fixed one aside.
        const blocks = items[index]?.kind === "section" ? sectionBlocksOf(items) : blocksOf(items);
        const movable = (block: readonly number[]): boolean =>
            items[block[0]!]?.reorderable !== false;
        const at = blocks.findIndex((block) => block.includes(index));
        let first = at;
        while (first > 0 && movable(blocks[first - 1]!)) first -= 1;
        let last = at;
        while (last < blocks.length - 1 && movable(blocks[last + 1]!)) last += 1;
        return { units: blocks.slice(first, last + 1) };
    }
    let parent = index - 1;
    while (parent >= 0 && (items[parent]!.depth ?? 0) >= depth) parent -= 1;
    const siblings: number[] = [];
    for (let row = parent + 1; row < items.length && (items[row]!.depth ?? 0) >= depth; row += 1)
        if ((items[row]!.depth ?? 0) === depth) siblings.push(row);
    return {
        units: siblings.map((row) => subtreeOf(items, row)),
        ...(items[parent] ? { parentId: items[parent]!.id } : {}),
    };
}

/**
 * Where the dragged block lands: each neighbour it has passed by half that
 * neighbour's height, in the one direction it is carried. Passing the middle
 * of a tall neighbour leaves the rest of it still ahead, which never counts as
 * coming back past the rows behind.
 */
function dragTargetIndex(drag: SidebarDrag, deltaY: number): number {
    let index = drag.from;
    let travel = deltaY;
    while (travel > 0 && index < drag.heights.length - 1) {
        const next = drag.heights[index + 1]!;
        if (travel <= next / 2) break;
        travel -= next;
        index += 1;
    }
    if (deltaY > 0) return index;
    while (travel < 0 && index > 0) {
        const previous = drag.heights[index - 1]!;
        if (-travel <= previous / 2) break;
        travel += previous;
        index -= 1;
    }
    return index;
}

/**
 * The peers in the order a move puts them: the moved one lifted out and put back
 * at its landing slot. Stated exactly as the move itself is — the row it now
 * follows is whichever peer precedes that slot once it has been lifted out — so
 * the arrangement waited for is the arrangement asked for.
 */
function orderAfterMove(peers: readonly string[], from: number, to: number): readonly string[] {
    const moved = peers[from];
    if (moved === undefined) return peers;
    const remaining = peers.filter((_, index) => index !== from);
    return [...remaining.slice(0, to), moved, ...remaining.slice(to)];
}

/**
 * Which landing slots of a top-level drag would hide a row that is on screen.
 *
 * A folded section hides every row after it up to the next section or
 * separator, so moving a boundary can file rows away: a separator carried past
 * a row below a folded section takes that row into it, and so does a section
 * landing just above it. A drop never makes a row disappear, so such a slot is
 * simply not offered — the drag stops short of it and lands where the rows it
 * showed can stay. A row carried into a folded section would vanish the same
 * way, so that slot is closed too: a section takes new rows while it is open.
 * Folding is the reader's own gesture, and carrying a folded section is that
 * gesture: it folds whatever it is set down on, so its slots all stay open.
 *
 * Each slot is worked out only when a drag asks for it, and once: one costs a
 * pass over the whole list, and a drag passes few of a long list's slots.
 *
 * Computed over every row the list holds, folded ones included, the way a
 * move is applied: a section carries its whole run, any other row carries its
 * nested rows, and a row landing after a folded section lands after its run.
 */
function dragSlotsBlocked(
    all: readonly SidebarItem[],
    peers: readonly string[],
    from: number,
    itemsRequireHeading: boolean,
): (slot: number) => boolean {
    const breaks = (item: SidebarItem): boolean =>
        (item.depth ?? 0) === 0 && (item.kind === "section" || item.kind === "separator");
    const blockEnd = (items: readonly SidebarItem[], index: number): number => {
        let end = index + 1;
        while (end < items.length && !breaks(items[end]!)) end += 1;
        return end;
    };
    const runEnd = (items: readonly SidebarItem[], index: number): number => {
        const item = items[index]!;
        if (item.kind === "section" && item.collapsed === true) return blockEnd(items, index);
        const depth = item.depth ?? 0;
        let end = index + 1;
        while (end < items.length && (items[end]!.depth ?? 0) > depth) end += 1;
        return end;
    };
    const shown = new Set(visibleRows(all).map((row) => row.item.id));
    // A list that opens with a section has no loose run above it to hold a
    // row, so no row lands there: every row stays inside some section.
    const sectioned = itemsRequireHeading && all[0]?.kind === "section";
    const movedId = peers[from];
    const at = all.findIndex((item) => item.id === movedId);
    if (at < 0) return () => false;
    const section = all[at]!.kind === "section";
    if (section && all[at]!.collapsed === true) return () => false;
    const moved = all.slice(at, section ? blockEnd(all, at) : runEnd(all, at));
    const rest = [...all.slice(0, at), ...all.slice(at + moved.length)];
    const remaining = peers.filter((_, index) => index !== from);
    const known = new Map<number, boolean>();
    const blockedAt = (to: number): boolean => {
        if (to === from || to < 0 || to >= peers.length) return false;
        const afterId = to === 0 ? null : remaining[to - 1];
        let insert = rest.findIndex((item) => item.id === (afterId ?? remaining[0]));
        if (insert < 0) return false;
        if (afterId !== null)
            insert =
                section && rest[insert]!.kind !== "separator"
                    ? blockEnd(rest, insert)
                    : runEnd(rest, insert);
        if (sectioned && !section && insert === 0) return true;
        const after = visibleRows([...rest.slice(0, insert), ...moved, ...rest.slice(insert)]);
        const still = new Set(after.map((row) => row.item.id));
        for (const id of shown) if (!still.has(id)) return true;
        return false;
    };
    return (to) => {
        let blocked = known.get(to);
        if (blocked === undefined) known.set(to, (blocked = blockedAt(to)));
        return blocked;
    };
}

/** The slot a drag lands in: the one under the pointer, or the nearest open one short of it. */
function dragSlotOpen(drag: SidebarDrag, to: number): number {
    if (to === drag.from || !drag.blocked) return to;
    const step = to > drag.from ? -1 : 1;
    while (to !== drag.from && drag.blocked(to)) to += step;
    return to;
}

/**
 * Whether the rows on screen already stand in the order a drop asked for.
 *
 * This is what tells the render that rearranged the list apart from one that has
 * not applied the move yet, and it cannot be inferred from anything moving: a
 * drop lands with its neighbours already displaced to exactly where the new order
 * puts them, so the only row that can travel at all is the carried one, by
 * however far it was released from its slot. Release it on the slot — which is
 * what carrying a row cleanly one place down does — and nothing measurable moves,
 * even though the list has been rearranged.
 *
 * The peers are picked out of the rows actually rendered rather than counted, so
 * a drag among one row's children reads its own siblings and a drag at the top
 * level reads the projects without the worktrees nested between them.
 */
function orderArranged(node: HTMLElement | undefined, expected: readonly string[]): boolean {
    const parent = node?.parentElement;
    if (!parent) return false;
    const asked = new Set(expected);
    const rendered = [
        ...parent.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="sidebar-item"]'),
    ]
        .map((row) => row.dataset.itemId)
        .filter((id): id is string => id !== undefined && asked.has(id));
    // A folded section set down on rows folds them away, so the peers the drop
    // took in are no longer drawn: the rest standing in the new order is what
    // the drop asked for.
    const drawn = new Set(rendered);
    const present = expected.filter((id) => drawn.has(id));
    return rendered.length > 0 && rendered.every((id, index) => id === present[index]);
}

/**
 * Keeps the held block inside the slots it is allowed to reorder among. The
 * distances are the measured heights of the peers it can cross, so a leaf stays
 * inside its parent and a top-level folder (including its subtree) stays inside
 * its section even when the captured pointer travels far beyond the sidebar.
 */
function dragDeltaWithinPeers(drag: SidebarDrag, deltaY: number): number {
    return Math.max(drag.minimumDeltaY, Math.min(deltaY, drag.maximumDeltaY));
}

/**
 * How far a block slides while another is dragged across it: every block between
 * the drag's origin and its target steps aside by exactly the dragged block's
 * height, which is what makes the gap follow the pointer.
 */
function blockShift(drag: SidebarDrag, index: number): number {
    if (index === drag.from || drag.across) return 0;
    const height = drag.heights[drag.from] ?? 0;
    if (drag.from < drag.to && index > drag.from && index <= drag.to) return -height;
    if (drag.to < drag.from && index >= drag.to && index < drag.from) return height;
    return 0;
}

/** Whether two arrays hold the same values, by identity, in the same order. */
function arrayItemsSame<Value>(left: readonly Value[], right: readonly Value[]): boolean {
    if (left === right) return true;
    if (left.length !== right.length) return false;
    for (let index = 0; index < left.length; index += 1)
        if (!Object.is(left[index], right[index])) return false;
    return true;
}

/** Which unit each row belongs to, worked out once for a drag's units rather than by every row. */
const unitIndexes = new WeakMap<SidebarDrag["units"], ReadonlyMap<number, number>>();
function unitIndexOf(drag: SidebarDrag, index: number): number {
    let indexes = unitIndexes.get(drag.units);
    if (!indexes) {
        indexes = new Map(
            drag.units.flatMap((unit, at) => unit.map((row): [number, number] => [row, at])),
        );
        unitIndexes.set(drag.units, indexes);
    }
    return indexes.get(index) ?? -1;
}

/** The visual offset shared by rows and the carried surface during a drag. */
function rowDragShift(drag: SidebarDrag | undefined, index: number): number {
    if (!drag || !drag.moved) return 0;
    const unitIndex = unitIndexOf(drag, index);
    if (unitIndex < 0) return 0;
    return unitIndex === drag.from ? drag.deltaY : blockShift(drag, unitIndex);
}

/*
 * Rows are displaced with `translate`, never `top`: the compositor runs its
 * transitions and glides without laying the list out, or painting it, on each frame.
 */

/** The inline style that displaces a row by `shift`, or none for one in its own place. */
function shiftStyle(shift: number | undefined): CSSProperties | undefined {
    return shift ? { translate: shiftText(shift) } : undefined;
}

function shiftText(shift: number): string {
    return `0px ${String(shift)}px`;
}

function shiftParse(translate: string | undefined): number {
    return Number.parseFloat(translate?.split(" ")[1] ?? "") || 0;
}

/** How far a row is painted from its own place now, mid-glide included. */
function shiftPainted(node: HTMLElement): number {
    return shiftParse(getComputedStyle(node).translate);
}

/** Glides a row from one displacement to another, on the compositor. */
function shiftGlide(
    node: HTMLElement,
    from: number,
    to: number,
    timing: KeyframeAnimationOptions,
): Animation {
    return glideBegin(
        node.animate([{ translate: shiftText(from) }, { translate: shiftText(to) }], timing),
    );
}

/** Begins a glide as every other one in the commit begins, so they keep step. */
function glideBegin(glide: Animation): Animation {
    // Held at its first pose, then begun with the next frame. Chromium would wait
    // until the compositor has it, stalling a row handed on mid-glide; WebKit
    // begins it at the frame before, so a slow frame would eat it unseen.
    glide.pause();
    requestAnimationFrame(() => {
        if (glide.playState !== "idle") glide.startTime = document.timeline.currentTime;
    });
    return glide;
}

/**
 * Every animation under `root`, by the element it runs on. One call walks every
 * animation in the document, so it is asked once for all rows, never per row.
 */
function animationsUnder(root: HTMLElement): Map<Element, Animation[]> {
    const found = new Map<Element, Animation[]>();
    for (const animation of root.getAnimations({ subtree: true })) {
        const effect = animation.effect;
        if (!(effect instanceof KeyframeEffect) || effect.pseudoElement !== null) continue;
        const target = effect.target;
        if (target === null) continue;
        const held = found.get(target);
        if (held) held.push(animation);
        else found.set(target, [animation]);
    }
    return found;
}

/**
 * Whether a glide between two window positions can be seen. Each gliding row is
 * a compositor layer, so a long list glides only the rows within a viewport's
 * height of the ones on screen; the rest are simply in their new places.
 */
function glideSight(viewport: HTMLElement | null): (from: number, to: number) => boolean {
    const view = viewport?.getBoundingClientRect();
    if (!view || view.height === 0) return () => true;
    const top = view.top - view.height;
    const bottom = view.bottom + view.height;
    return (from, to) => Math.max(from, to) >= top && Math.min(from, to) <= bottom;
}

/**
 * How much taller than plain rows the rows on a folder's card stand, told to
 * the header that draws it. Only a card holding a row that sizes itself, such
 * as a widget, is measured: the stylesheet knows a plain row's height.
 */
function cardsFit(tree: HTMLElement, items: readonly SidebarItem[]): void {
    if (!items.some((item) => (item.depth ?? 0) > 0 && rowSizesItself(item))) return;
    const rows = [...tree.querySelectorAll<HTMLElement>(":scope > .happy-sidebar__item")];
    if (rows.length !== items.length) return;
    for (const [index, item] of items.entries()) {
        if (!itemTakesInto(item)) continue;
        const plain = rows[index]!.getBoundingClientRect().height;
        const extra = subtreeOf(items, index)
            .slice(1)
            .filter((row) => rowSizesItself(items[row]!))
            .reduce((sum, row) => sum + rows[row]!.getBoundingClientRect().height - plain, 0);
        rows[index]!.style.setProperty("--happy-sidebar-card-extra", `${String(extra)}px`);
    }
}

interface SidebarTreeGeometryProps {
    readonly carriedItemIds: readonly string[];
    readonly items: readonly SidebarItem[];
}

/**
 * The tree's measured-geometry layer: it fits the carried surface to the rows
 * it backs. Each nested row draws its own curved elbow, so no geometry here
 * joins one row to another.
 */
function SidebarTreeGeometry(props: SidebarTreeGeometryProps) {
    const layerRef = useRef<HTMLDivElement>(null);
    /*
     * What the surface was last aligned from, and the observer that keeps it
     * aligned while nothing here renders. Aligning reads every row's box, so it
     * forces a layout in the middle of the commit; a sidebar renders on every
     * row's status change, and one tree per section re-aligning on each of
     * those was most of what such a commit cost. A commit that brought this
     * tree nothing new — the same row objects, the same carried rows — leaves the surface alone, and the observer catches any change of
     * row geometry those do not account for.
     */
    const aligned = useRef<
        | {
              readonly items: readonly SidebarItem[];
              readonly carriedItemIds: readonly string[];
              readonly tree: HTMLElement;
              readonly firstRow: HTMLElement;
              readonly observer: ResizeObserver;
              readonly align: () => void;
          }
        | undefined
    >(undefined);
    // eslint-disable-next-line happy-react/no-layout-effect -- The carried surface requires the browser's used row pitch after zoom quantizes flex row heights and gaps; one tree observer keeps that measured geometry current and is cleaned up with the layer.
    useLayoutEffect(() => {
        const layer = layerRef.current;
        const tree = layer?.parentElement;
        const firstRow = tree?.querySelector<HTMLElement>(":scope > .happy-sidebar__item");
        if (!layer || !tree || !firstRow) return;
        const previous = aligned.current;
        if (
            previous &&
            previous.tree === tree &&
            previous.firstRow === firstRow &&
            arrayItemsSame(previous.carriedItemIds, props.carriedItemIds) &&
            arrayItemsSame(previous.items, props.items)
        )
            return;
        const align = (): void => {
            cardsFit(tree, props.items);
            const surface = tree.querySelector<HTMLSpanElement>(
                ":scope > .happy-sidebar__tree-carried-surface",
            );
            if (!surface) return;
            // The surface is fitted to where its rows rest; the drag displaces
            // it with them. See `heldPlace`.
            // The rows fill only the content box: a group's padding and
            // divider sit below its last row and must not stretch the pitch.
            // Rows are not all one height — a folded section is half of one —
            // so each row's own height is read, and the gap is what the tree's
            // extent leaves between them.
            const rows = [...tree.querySelectorAll<HTMLElement>(":scope > .happy-sidebar__item")];
            const firstHeight = firstRow.getBoundingClientRect().height;
            const heights =
                rows.length === props.items.length
                    ? rows.map((row) => row.getBoundingClientRect().height)
                    : props.items.map(() => firstHeight);
            // A row may stand apart by a margin of its own, which is not gap
            // between rows.
            const margins =
                rows.length === props.items.length
                    ? rows.map((row) => parseFloat(getComputedStyle(row).marginTop) || 0)
                    : props.items.map(() => 0);
            const treeStyle = getComputedStyle(tree);
            const treeHeight =
                tree.getBoundingClientRect().height -
                parseFloat(treeStyle.paddingTop) -
                parseFloat(treeStyle.paddingBottom) -
                parseFloat(treeStyle.borderTopWidth) -
                parseFloat(treeStyle.borderBottomWidth);
            const rowGap =
                props.items.length > 1
                    ? (treeHeight -
                          heights.reduce((sum, height) => sum + height, 0) -
                          margins.reduce((sum, margin) => sum + margin, 0)) /
                      (props.items.length - 1)
                    : 0;
            const rowTops: number[] = [];
            heights.reduce((top, height, index) => {
                rowTops.push(top + margins[index]!);
                return top + margins[index]! + height + rowGap;
            }, 0);
            const carriedIndexes = props.items.flatMap((item, index) =>
                props.carriedItemIds.includes(item.id) ? [index] : [],
            );
            const firstCarried = carriedIndexes[0];
            const lastCarried = carriedIndexes[carriedIndexes.length - 1];
            if (firstCarried !== undefined && lastCarried !== undefined) {
                const top = `${String(rowTops[firstCarried]!)}px`;
                const height = `${String(
                    rowTops[lastCarried]! + heights[lastCarried]! - rowTops[firstCarried]!,
                )}px`;
                if (surface.style.top !== top) surface.style.top = top;
                if (surface.style.height !== height) surface.style.height = height;
            }
        };
        align();
        if (previous && previous.tree === tree && previous.firstRow === firstRow) {
            aligned.current = {
                ...previous,
                items: props.items,
                carriedItemIds: props.carriedItemIds,
                align,
            };
            return;
        }
        previous?.observer.disconnect();
        const observer = new ResizeObserver(() => aligned.current?.align());
        observer.observe(tree);
        observer.observe(firstRow);
        aligned.current = {
            items: props.items,
            carriedItemIds: props.carriedItemIds,
            tree,
            firstRow,
            observer,
            align,
        };
    });
    // eslint-disable-next-line happy-react/no-layout-effect -- the layer's one observer and window listener live as long as the layer does
    useLayoutEffect(() => {
        const resize = () => aligned.current?.align();
        window.addEventListener("resize", resize);
        return () => {
            window.removeEventListener("resize", resize);
            aligned.current?.observer.disconnect();
            aligned.current = undefined;
        };
    }, []);
    return (
        <div
            aria-hidden="true"
            className="happy-sidebar__tree-geometry"
            data-happy-desktop-ui="sidebar-tree-geometry"
            ref={layerRef}
        />
    );
}

/**
 * One carried surface around every row in the held subtree.
 *
 * It brackets the gesture at both ends rather than matching it. A touched row
 * mounts it invisible, so the shadow has somewhere to fade up from once the row
 * is actually being carried; a released one leaves it behind at the geometry the
 * hand left it with, for exactly as long as it takes to fade back out, while the
 * rows themselves are already free to be arranged.
 */
function SidebarDragSurface(props: { readonly drag: SidebarDrag; readonly carried: boolean }) {
    const held = props.drag.units[props.drag.from];
    const first = held?.[0];
    const last = held?.[held.length - 1];
    if (first === undefined || last === undefined) return null;
    const rowPitch = SIDEBAR_ROW_HEIGHT + SIDEBAR_ROW_GAP;
    const surface = props.drag.surface ?? {
        top: first * rowPitch,
        height: (last - first) * rowPitch + SIDEBAR_ROW_HEIGHT,
    };
    return (
        <span
            aria-hidden="true"
            className="happy-sidebar__tree-drag-surface"
            data-happy-desktop-ui="sidebar-tree-drag-surface"
            data-carried={props.carried ? "" : undefined}
            data-across={props.drag.across ? "" : undefined}
            style={{
                height: `${String(surface.height)}px`,
                top: `${String(surface.top)}px`,
                translate: shiftText(rowDragShift(props.drag, first)),
            }}
        />
    );
}

function SidebarRowAction(props: { action: SidebarItemAction; onAction: () => void }) {
    return (
        /* A `span` because the row itself is the button: nesting one button
           inside another is invalid, and this control must sit inside the row
           so it tracks the row's hover. */
        <span
            aria-disabled={props.action.disabled ? "true" : undefined}
            aria-keyshortcuts={props.action.shortcut?.aria}
            aria-label={props.action.label}
            className="happy-sidebar__item-action"
            data-happy-desktop-ui="sidebar-item-action"
            data-reveal={props.action.reveal}
            data-disabled={props.action.disabled ? "" : undefined}
            data-shortcut-hint={props.action.shortcut ? "" : undefined}
            onClick={(event) => {
                event.stopPropagation();
                if (props.action.disabled) return;
                props.onAction();
            }}
            onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                event.stopPropagation();
                if (props.action.disabled) return;
                props.onAction();
            }}
            onPointerDown={(event) => event.stopPropagation()}
            role="button"
            tabIndex={props.action.disabled ? -1 : 0}
        >
            <span className="happy-sidebar__item-action-icon">
                <Icon name={props.action.icon} size={12} />
            </span>
            {props.action.shortcut ? (
                <KeyCap
                    className="happy-sidebar__item-action-shortcut happy-shortcut-hint--floating"
                    decorative
                    keys={props.action.shortcut.caps}
                />
            ) : null}
        </span>
    );
}

/** Where one listed row is, as of the render that drew it. */
interface SidebarRowTarget {
    readonly item: SidebarItem;
    readonly listId: SidebarListId;
    /** The section's rows as they stand on screen, and this row's place among them. */
    readonly items: readonly SidebarItem[];
    readonly index: number;
}

/**
 * Everything a listed row can do, keyed by its row key and shared by every row of one sidebar.
 *
 * The functions never change, and each finds its row in the sidebar's latest render when it
 * runs. A row's props therefore change only when what it shows does, and the other rows skip
 * rendering on a selection or one session's status change.
 */
interface SidebarRowHandlers {
    readonly action: (key: string) => void;
    readonly collapseToggle: (key: string) => void;
    readonly contextMenu: (item: SidebarItem, event: MouseEvent<HTMLElement>) => void;
    /** The pointer entered (`now` false) or pressed (`now` true) a row. */
    readonly intent: (id: string, now: boolean) => void;
    readonly intentCancel: () => void;
    /** A half of the split row `rowId` is carried to a point of the window. */
    readonly halfCarry: (rowId: string, id: string, clientX: number, clientY: number) => void;
    /** The half was let go of: `commit` lands it where the carry last showed. */
    readonly halfCarryEnd: (id: string, commit: boolean) => void;
    readonly keyDown: (key: string, event: ReactKeyboardEvent<HTMLElement>) => void;
    readonly node: (key: string, node: HTMLElement | null) => void;
    readonly pointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
    readonly pointerDown: (key: string, event: ReactPointerEvent<HTMLElement>) => void;
    readonly pointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    readonly pointerUp: (key: string, event: ReactPointerEvent<HTMLElement>) => void;
    readonly renameCancel: () => void;
    readonly renameRequest: (key: string) => boolean;
    readonly renameSubmit: (key: string, name: string) => void;
    readonly secondaryAction: (key: string) => void;
    readonly select: (id: string) => void;
}

/** What a half shows of its entry: its face, its name and what it is doing, and no more. */
function halfOf(item: SidebarItem): SidebarItem {
    const {
        attention: _attention,
        changeStats: _changeStats,
        collapsed: _collapsed,
        count: _count,
        depth: _depth,
        meta: _meta,
        secondaryAction: _secondaryAction,
        shortcut: _shortcut,
        trailingWidth: _trailingWidth,
        ...face
    } = item;
    // A widget is a card only where it has the whole row.
    return item.kind === "widget"
        ? { ...face, icon: item.icon ?? "widget", kind: "project" }
        : face;
}

/** A half carried out of its row, by the pointer that holds it. */
interface SidebarHalfDrag {
    readonly id: string;
    readonly pointerId: number;
    readonly startX: number;
    readonly startY: number;
    readonly moved: boolean;
    readonly dx: number;
    readonly dy: number;
}

/**
 * A `split` row: two entries in the width of one, each half a row of its own
 * with a face and a name. A press on a half is that half's, to open it or
 * carry it out; the divider between them carries the whole row.
 */
function SidebarSplitRow(props: {
    readonly item: SidebarItem;
    readonly rowId: string;
    readonly active: boolean;
    readonly dragging: boolean;
    readonly grabbed: boolean;
    readonly reorderable: boolean;
    readonly shift?: number;
    readonly handlers: SidebarRowHandlers;
    readonly canAction: boolean;
    readonly canRename: boolean;
    readonly rename?: { readonly id: string; readonly initialValue: string };
    /** Set while the arrows walk the list; the half that is its Tab stop, if one is. */
    readonly tabStopId?: string;
    readonly activityPlacement?: SidebarActivityPlacement;
}) {
    const { handlers, item } = props;
    const halves = item.halves ?? [];
    const [drag, dragSet] = useState<SidebarHalfDrag>();
    const clickSpent = useRef(false);
    const halfKey = (id: string) =>
        `${props.rowId.slice(0, props.rowId.length - item.id.length)}${id}`;
    const dragEnd = (event: ReactPointerEvent<HTMLElement>, commit: boolean): void => {
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (drag.moved) {
            // The release's click, if there is one, comes before any timer.
            clickSpent.current = true;
            window.setTimeout(() => {
                clickSpent.current = false;
            });
            handlers.halfCarryEnd(drag.id, commit);
        }
        dragSet(undefined);
    };
    return (
        <div
            aria-label={item.label}
            className="happy-sidebar__item happy-sidebar__split"
            data-active={props.active ? "" : undefined}
            data-carrying={drag?.moved ? "" : undefined}
            data-dragging={props.dragging ? "" : undefined}
            data-grabbed={props.grabbed ? "" : undefined}
            data-happy-desktop-ui="sidebar-item"
            data-item-id={item.id}
            data-kind="split"
            onContextMenu={(event) => handlers.contextMenu(item, event)}
            onKeyDown={
                props.reorderable ? (event) => handlers.keyDown(props.rowId, event) : undefined
            }
            onLostPointerCapture={props.reorderable ? handlers.pointerCancel : undefined}
            onPointerCancel={props.reorderable ? handlers.pointerCancel : undefined}
            onPointerDown={
                props.reorderable ? (event) => handlers.pointerDown(props.rowId, event) : undefined
            }
            onPointerMove={props.reorderable ? handlers.pointerMove : undefined}
            onPointerUp={
                props.reorderable ? (event) => handlers.pointerUp(props.rowId, event) : undefined
            }
            ref={(node) => handlers.node(props.rowId, node)}
            role="group"
            style={shiftStyle(props.shift)}
        >
            {halves.map((half, index) => {
                const key = halfKey(half.id);
                const face = halfOf(half);
                const carried = drag?.moved === true && drag.id === half.id;
                return (
                    <div
                        className="happy-sidebar__split-half"
                        data-carried={carried ? "" : undefined}
                        data-happy-desktop-ui="sidebar-split-half"
                        data-side={index === 0 ? "leading" : "trailing"}
                        // Its own while it is pressed: the row under it is not carried.
                        onLostPointerCapture={(event) => {
                            event.stopPropagation();
                            dragEnd(event, false);
                        }}
                        onPointerCancel={(event) => {
                            event.stopPropagation();
                            dragEnd(event, false);
                        }}
                        onPointerDown={(event) => {
                            event.stopPropagation();
                            if (
                                !props.reorderable ||
                                event.button !== 0 ||
                                props.rename?.id === half.id
                            )
                                return;
                            // Scripted PointerEvents have no browser-owned pointer to
                            // capture. The face holds it, so a plain click is still its.
                            if (event.isTrusted)
                                (event.target as HTMLElement)
                                    .closest<HTMLElement>(".happy-sidebar__item")
                                    ?.setPointerCapture(event.pointerId);
                            dragSet({
                                id: half.id,
                                pointerId: event.pointerId,
                                startX: event.clientX,
                                startY: event.clientY,
                                moved: false,
                                dx: 0,
                                dy: 0,
                            });
                        }}
                        onPointerMove={(event) => {
                            if (!drag || drag.pointerId !== event.pointerId) return;
                            event.stopPropagation();
                            const dx = event.clientX - drag.startX;
                            const dy = event.clientY - drag.startY;
                            if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
                            handlers.halfCarry(item.id, half.id, event.clientX, event.clientY);
                            dragSet({ ...drag, moved: true, dx, dy });
                        }}
                        onPointerUp={(event) => {
                            event.stopPropagation();
                            dragEnd(event, true);
                        }}
                        key={half.id}
                        style={
                            carried
                                ? { translate: `${String(drag.dx)}px ${String(drag.dy)}px` }
                                : undefined
                        }
                    >
                        <SidebarRow
                            active={props.active && item.focusedHalfId === half.id}
                            activityPlacement={props.activityPlacement}
                            half
                            item={face}
                            onAction={
                                props.canAction && half.action
                                    ? () => handlers.action(key)
                                    : undefined
                            }
                            onContextMenu={(_, event) => {
                                event.stopPropagation();
                                handlers.contextMenu(half, event);
                            }}
                            onIntent={(now) => handlers.intent(half.id, now)}
                            onIntentCancel={handlers.intentCancel}
                            onRenameRequest={
                                props.canRename ? () => handlers.renameRequest(key) : undefined
                            }
                            onSelect={(id) => {
                                if (clickSpent.current) {
                                    clickSpent.current = false;
                                    return;
                                }
                                handlers.select(id);
                            }}
                            rename={
                                props.rename?.id === half.id
                                    ? {
                                          initialValue: props.rename.initialValue,
                                          onCancel: handlers.renameCancel,
                                          onSubmit: (name) => handlers.renameSubmit(key, name),
                                      }
                                    : undefined
                            }
                            {...(props.tabStopId === undefined
                                ? {}
                                : { tabStop: props.tabStopId === half.id })}
                        />
                    </div>
                );
            })}
            {/* Laid over the seam between the halves, wider than its hairline,
                so it can be taken hold of. */}
            <span
                aria-hidden="true"
                className="happy-sidebar__split-divider"
                data-happy-desktop-ui="sidebar-split-divider"
            />
        </div>
    );
}

/** One section row, rendered again only when its own props change. */
const SidebarListRow = memo(function SidebarListRow({
    handlers,
    rowId,
    renameInitialValue,
    canAction,
    canCollapse,
    canRename,
    canSecondaryAction,
    halfId,
    ...rest
}: {
    handlers: SidebarRowHandlers;
    /** The row key; see `rowKey`. */
    rowId: string;
    /** For a `split` row: the half being renamed, and the one that is the list's Tab stop. */
    halfId?: { readonly rename?: string; readonly tabStop?: string };
    /** Present while this row's name is being edited. */
    renameInitialValue?: string;
    canAction: boolean;
    canCollapse: boolean;
    canRename: boolean;
    canSecondaryAction: boolean;
    active: boolean;
    /** See `SidebarRow.tabStop`. */
    tabStop?: boolean;
    activityPlacement?: SidebarActivityPlacement;
    foldControlPlacement?: "leading" | "trailing";
    dragging: boolean;
    expandable: boolean;
    cardPlace?: SidebarCardPlace;
    cardRows?: number;
    cardTint?: SidebarCardTint;
    folded: number;
    grabbed: boolean;
    item: SidebarItem;
    reorderable: boolean;
    shift?: number;
    shortcut?: KeyboardShortcut;
    shortcutActive: boolean;
    shortcutAlwaysVisible?: boolean;
    /**
     * The card a `widget` row is drawn as; given to those rows only, which
     * then draw again with their owner, as a live card must.
     */
    card?: (item: SidebarItem) => ReactNode;
}) {
    if (rest.item.kind === "split")
        return (
            <SidebarSplitRow
                active={rest.active}
                activityPlacement={rest.activityPlacement}
                canAction={canAction}
                canRename={canRename}
                dragging={rest.dragging}
                grabbed={rest.grabbed}
                handlers={handlers}
                item={rest.item}
                reorderable={rest.reorderable}
                rowId={rowId}
                {...(halfId?.rename !== undefined && renameInitialValue !== undefined
                    ? { rename: { id: halfId.rename, initialValue: renameInitialValue } }
                    : {})}
                {...(rest.shift === undefined ? {} : { shift: rest.shift })}
                {...(rest.tabStop === undefined ? {} : { tabStopId: halfId?.tabStop ?? "" })}
            />
        );
    return (
        <SidebarRow
            {...rest}
            rename={
                renameInitialValue === undefined
                    ? undefined
                    : {
                          initialValue: renameInitialValue,
                          onCancel: handlers.renameCancel,
                          onSubmit: (name) => handlers.renameSubmit(rowId, name),
                      }
            }
            onRenameRequest={canRename ? () => handlers.renameRequest(rowId) : undefined}
            onContextMenu={handlers.contextMenu}
            onIntent={(now) => handlers.intent(rest.item.id, now)}
            onIntentCancel={handlers.intentCancel}
            onKeyDown={rest.reorderable ? (event) => handlers.keyDown(rowId, event) : undefined}
            onPointerDown={
                rest.reorderable ? (event) => handlers.pointerDown(rowId, event) : undefined
            }
            onPointerCancel={rest.reorderable ? handlers.pointerCancel : undefined}
            onPointerMove={rest.reorderable ? handlers.pointerMove : undefined}
            onPointerUp={rest.reorderable ? (event) => handlers.pointerUp(rowId, event) : undefined}
            onCollapseToggle={canCollapse ? () => handlers.collapseToggle(rowId) : undefined}
            onAction={canAction ? () => handlers.action(rowId) : undefined}
            onSecondaryAction={
                canSecondaryAction ? () => handlers.secondaryAction(rowId) : undefined
            }
            nodeRef={(node) => handlers.node(rowId, node)}
            onSelect={handlers.select}
        />
    );
});

/**
 * Where a row's working spinner reports itself, so the sidebar can stop the
 * ones scrolled out of view. A row outside a sidebar hears nothing and its
 * spinner simply turns.
 */
const SidebarSpinnerSight = createContext<
    ((node: HTMLElement | null) => (() => void) | undefined) | undefined
>(undefined);

/** Whether a press on a widget card landed on one of the card's own controls. */
function sidebarCardControl(target: EventTarget, card: HTMLElement): boolean {
    const control =
        target instanceof Element
            ? target.closest("button, a, input, select, textarea, [role='button']")
            : null;
    return control !== null && control !== card && card.contains(control);
}

function SidebarRow({
    nodeRef,
    ...props
}: {
    active: boolean;
    className?: string;
    /** Keeps the row in its place while refusing to be chosen. */
    disabled?: boolean;
    /** Set only while a reorder drag is live, so a static sidebar is untouched. */
    dragging?: boolean;
    /** The pointer has crossed the drag threshold and is still holding this row. */
    grabbed?: boolean;
    item: SidebarItem;
    rename?: { initialValue: string; onSubmit: (name: string) => void; onCancel: () => void };
    onRenameRequest?: () => boolean;
    /**
     * Set while the arrows walk the list: whether this item is the list's one
     * Tab stop. A walked list renames with F2, since Enter opens.
     */
    tabStop?: boolean;
    /** Which end of the row reports work. See `SidebarProps.activityPlacement`. */
    activityPlacement?: SidebarActivityPlacement;
    onContextMenu?: (item: SidebarItem, event: MouseEvent<HTMLElement>) => void;
    /** See `SidebarRowHandlers.intent`. */
    onIntent?: (now: boolean) => void;
    onIntentCancel?: () => void;
    onKeyDown?: (event: ReactKeyboardEvent<HTMLElement>) => void;
    /** The gesture was taken away rather than finished; nothing is reported. */
    onPointerCancel?: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerDown?: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove?: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp?: (event: ReactPointerEvent<HTMLElement>) => void;
    /** Registers the live node so a drop can measure and animate this row. */
    nodeRef?: (node: HTMLElement | null) => void;
    /** Invoked by the row's trailing control; absent when the row offers none. */
    onAction?: () => void;
    /** Invoked by the control left of it; absent when the row offers no second one. */
    onSecondaryAction?: () => void;
    /** Folds or unfolds this row; absent when the row draws no fold control. */
    onCollapseToggle?: () => void;
    /**
     * The row holds rows under it that its `collapsed` shows or hides, whether
     * or not it draws a fold control: it says so to assistive technology.
     */
    expandable?: boolean;
    /** Where the row stands on a folder's card, a header's count of rows under it there, and its tint. */
    cardPlace?: SidebarCardPlace;
    cardRows?: number;
    cardTint?: SidebarCardTint;
    /** How many rows the row's fold is hiding while it is shut; see `SidebarVisibleRow`. */
    folded?: number;
    foldControlPlacement?: "leading" | "trailing";
    onSelect: (id: string) => void;
    /** The row can be arranged, which is what the keyboard shortcut is offered for. */
    reorderable?: boolean;
    /** The rendered number cap is backed by live Command-number navigation. */
    shortcutActive?: boolean;
    shortcut?: KeyboardShortcut;
    shortcutAlwaysVisible?: boolean;
    tooltip?: string;
    shift?: number;
    /** The row drops a menu, and whether that menu is open now. */
    menuExpanded?: boolean;
    /** The card a `widget` row is drawn as. */
    card?: (item: SidebarItem) => ReactNode;
    /** Half of a `split` row, which is the row the list knows. */
    half?: boolean;
}) {
    const item = () => props.item;
    const renameFinished = useRef(false);
    const renameRestoreFocus = useRef(false);
    // Stable ref identity keeps store renders from selecting the draft again.
    const [renameLabelRef] = useState(() => (node: HTMLSpanElement | null) => {
        if (!node) return;
        renameFinished.current = false;
        node.focus({ preventScroll: true });
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(node);
        selection?.removeAllRanges();
        selection?.addRange(range);
        node.scrollLeft = 0;
    });
    const renameFinish = (name: string | undefined) => {
        if (renameFinished.current) return;
        renameFinished.current = true;
        if (name === undefined || name.trim() === "" || name.trim() === item().label)
            props.rename?.onCancel();
        else props.rename?.onSubmit(name.trim());
    };
    // An editing row hosts an editable label, so it must not be a native button.
    const Row = props.rename ? "div" : "button";
    const unread = () => item().unread === true;
    const mentioned = () => (item().badge ?? 0) > 0;
    /*
     * What the row's unread mark says, if it shows one: that the reader was
     * mentioned, or only that something is new. Never how much — a number
     * would read as the folded count on the row's own mark. A muted row keeps
     * the unread weight on its name and gives up only the mark, and a row
     * with a count badge already says it there.
     */
    const unreadMark = (): "mentioned" | "unread" | undefined =>
        !unread() || item().muted === true || mentioned()
            ? undefined
            : item().unreadMentioned === true
              ? "mentioned"
              : "unread";
    const onCard = props.cardPlace === "item";
    const leading = () =>
        item().imageMark !== undefined ||
        item().scene !== undefined ||
        showsLeadingSlot(item(), onCard) ||
        activityLeading();
    /* The unread mark sits on the corner of the row's own mark, where the eye
       already is when it picks a row out, opposite the folded count. A row with
       no mark of its own wears it in the cell the activity spinner occupies,
       which gives way to the hover controls exactly as the spinner does. */
    const unreadMarkElement = () =>
        ((mark) =>
            mark === undefined ? null : (
                <span
                    aria-label={
                        mark === "mentioned"
                            ? t().shell.sidebar.unreadMentioned
                            : t().shell.sidebar.unread
                    }
                    className="happy-sidebar__item-unread"
                    data-happy-desktop-ui="sidebar-item-unread"
                    data-mentioned={mark === "mentioned" ? "" : undefined}
                    role="img"
                />
            ))(unreadMark());
    const hasChangeStats = () =>
        (item().changeStats?.added ?? 0) > 0 || (item().changeStats?.deleted ?? 0) > 0;
    // Every act the row offers, in the trailing lane: the one about the row
    // itself first, then the one about the work to start in it.
    const trailingActions = (): {
        key: string;
        action: SidebarItemAction;
        onAction: () => void;
    }[] => [
        ...(item().secondaryAction && props.onSecondaryAction
            ? [
                  {
                      key: "secondary",
                      action: item().secondaryAction!,
                      onAction: props.onSecondaryAction,
                  },
              ]
            : []),
        ...(item().action && props.onAction
            ? [{ key: "primary", action: item().action!, onAction: props.onAction }]
            : []),
    ];
    // Every control is waiting for hover anyway, so what the row reports at rest
    // may lie under them and be taken away as they arrive.
    const swapsTrailing = () =>
        trailingActions().length > 0 &&
        trailingActions().every((control) => control.action.reveal === "hover");
    const trailingLane = () => (
        <span
            className="happy-sidebar__item-actions"
            data-happy-desktop-ui="sidebar-item-actions"
            /* Stated here for the same reason the slot's own gap is: it is a
               term in the slot width computed beside it. */
            style={{ columnGap: SIDEBAR_CONTROL_GAP }}
        >
            {trailingActions().map((control) => (
                <SidebarRowAction
                    action={control.action}
                    key={control.key}
                    onAction={control.onAction}
                />
            ))}
        </span>
    );
    /** How far in the row is drawn: on a card, a folder's own rows are level with its header. */
    const depth = () => Math.max(0, (item().depth ?? 0) - (onCard ? 1 : 0));
    const lifecycle = () => item().lifecycle;
    const showStatus = () =>
        item().kind === "agent" &&
        item().activityIndicator !== "glyph" &&
        item().status !== undefined &&
        lifecycle() === undefined &&
        !unread() &&
        !mentioned();
    // A row whose place is still being made, or is gone, says so ahead of any
    // count of what is inside it: the reader is being told the row's own news.
    const showLifecycle = () => lifecycle() !== undefined && item().lifecycleLabel !== undefined;
    const showMeta = () =>
        item().meta !== undefined && !unread() && !mentioned() && !showStatus() && !showLifecycle();
    const showCount = () =>
        (item().count ?? 0) > 0 && !unread() && !mentioned() && !showStatus() && !showLifecycle();
    /*
     * A place that is being made, or has work running inside it, says so in its
     * own name: the name shimmers for as long as that lasts. It is the same
     * report the leading glyph already makes, but it survives the row being
     * skimmed — the eye is on the names when it goes down the list, and a 14px
     * spinner in the gutter is easy to pass over.
     *
     * Only a place: a channel or a person is not something that can be busy, and
     * an agent already spends most of its life running, so shimmering those
     * names would leave the sidebar permanently in motion and say nothing.
     */
    const shimmerLabel = () =>
        item().labelShimmer !== false &&
        (item().kind === "project" || item().kind === "workspace") &&
        (lifecycle() === "creating" || (lifecycle() === undefined && item().status === "working"));
    /*
     * What the row is doing, as one glyph in the trailing slot — a fixed cell at
     * the row's right edge, so a spinner can start and stop without any of the
     * row's own contents moving.
     *
     * The row's own news comes before what is happening inside it: a place still
     * being made, or already gone, reports that rather than reporting that
     * nothing is running in it. `creating` spins in the accent colour where
     * `working` spins muted, because the same glyph would otherwise mean two
     * different things — this place is being made, against work happening inside
     * a place that already exists.
     */
    const activity = ():
        | { kind: "spinner"; tone: "accent" | "muted"; label: string }
        | { kind: "glyph"; icon: IconName; label: string; lifecycle: string }
        | undefined => {
        if (lifecycle() === "creating")
            return {
                kind: "spinner",
                tone: "accent",
                label: t().shell.activity.beingCreated({ name: item().label }),
            };
        if (lifecycle() !== undefined)
            return {
                kind: "glyph",
                icon: lifecycle() === "failed" ? "alert" : "unlink",
                label:
                    item().lifecycleLabel !== undefined
                        ? `${item().label}: ${item().lifecycleLabel}`
                        : t().shell.activity.lifecycleUnavailable({ name: item().label }),
                lifecycle: lifecycle()!,
            };
        if (
            item().kind !== "workspace" &&
            item().kind !== "project" &&
            item().activityIndicator !== "glyph"
        )
            return undefined;
        if (item().status === "working")
            return item().workingIndicator === "none"
                ? undefined
                : {
                      kind: "spinner",
                      tone: "muted",
                      label: t().shell.activity.working({ name: item().label }),
                  };
        if (item().status === "waiting")
            return {
                kind: "glyph",
                icon: "clock",
                label: t().shell.activity.waiting({ name: item().label }),
                lifecycle: "waiting",
            };
        if (item().status === "awaitingInput")
            return {
                kind: "glyph",
                icon: "question",
                label: t().shell.activity.awaitingAnswer({ name: item().label }),
                lifecycle: "awaitingInput",
            };
        return undefined;
    };
    /*
     * Where this row's activity mark is actually drawn.
     *
     * Asked once, and both lanes read the same answer, so the mark is never in
     * two places and never in neither. A row with nothing to report is trailing
     * whatever the window asked for: an empty leading lane opened for a mark
     * that is not there would indent the name of every quiet row.
     */
    const activityLeading = () => props.activityPlacement === "leading" && activity() !== undefined;
    /* One mark, drawn the same in whichever lane it lands in: the cell is the
       square a control occupies, so the two centre on one column when they
       exchange places at the trailing edge, and it is the square a glyph
       occupies at the leading one. */
    const spinnerSight = use(SidebarSpinnerSight);
    const activityMark = (size: 14 | 18 = 14) => {
        const state = activity();
        if (!state) return undefined;
        return (
            <span
                className="happy-sidebar__item-activity"
                data-activity={state.kind === "spinner" ? "spinner" : state.lifecycle}
                data-happy-desktop-ui="sidebar-item-activity"
                ref={state.kind === "spinner" ? spinnerSight : undefined}
            >
                {state.kind === "spinner" ? (
                    <Spinner
                        label={state.label}
                        size={size}
                        tone={state.tone}
                        variant={item().workingIndicator === "circle" ? "circle" : undefined}
                    />
                ) : (
                    <span aria-label={state.label} role="img">
                        <Icon name={state.icon} size={size} />
                    </span>
                )}
            </span>
        );
    };
    /*
     * The face a `person`/`agent`/`project` row wears.
     *
     * A picture or a glyph is a mark something chose, and either says more than
     * a hash of an id can, so both outrank the generated tile. It is the row
     * with neither that reaches for it — a bot, say — because an initials plaque
     * gives every such row the same grey square, and a column of faces is picked
     * out by shape and color long before it is read by name. Both marks are the
     * same box, so which one a row wears never moves its name.
     */
    const identityMark = () => {
        return (
            <Avatar
                grayscale={item().grayscale}
                icon={item().icon}
                imageTile={item().imageTile}
                imageUrl={item().imageUrl}
                initials={item().initials ?? item().label.slice(0, 1).toUpperCase()}
                online={item().kind === "person" ? item().online : undefined}
                placeholderSeed={item().placeholderSeed}
                size="xs"
                tint={item().tint}
                tone={item().tone}
                type={
                    item().kind === "agent" || item().kind === "project" || item().kind === "folder"
                        ? "agent"
                        : "human"
                }
            />
        );
    };
    const ariaKeyShortcuts = () =>
        [
            props.shortcutActive ? props.shortcut?.aria : undefined,
            props.reorderable ? "Alt+ArrowUp Alt+ArrowDown" : undefined,
        ].filter((shortcut) => shortcut !== undefined);
    /*
     * How much of the lane the controls will need. They are laid over the lane
     * rather than placed in it, so they contribute no width of their own. A row
     * that always shows a control reserves this at rest; a row whose controls
     * all wait for hover reserves it only while they show (see the stylesheet),
     * so its name runs to the row's edge until the pointer arrives.
     */
    const trailingLaneMinWidth = (): number => {
        const controls = trailingActions().length;
        return controls === 0
            ? 0
            : controls * SIDEBAR_SLOT_CELL + (controls - 1) * SIDEBAR_CONTROL_GAP;
    };
    const foldInBranch = () =>
        !item().iconless && !showsLeadingSlot(item(), onCard) && !activityLeading();
    const markFolds = () => props.onCollapseToggle !== undefined;
    // A trailing fold puts the row in fixed lanes: name and marks, then controls, then the fold.
    const lanes = props.foldControlPlacement === "trailing";
    // The row is already a button, so its pointer disclosure stays a span.
    const foldControl = () =>
        props.onCollapseToggle ? (
            <span
                aria-hidden="true"
                className="happy-sidebar__item-fold"
                data-happy-desktop-ui="sidebar-item-fold"
                onClick={(event) => {
                    event.stopPropagation();
                    props.onCollapseToggle?.();
                }}
                onPointerDown={(event) => event.stopPropagation()}
            >
                <Icon name={item().collapsed ? "chevron-right" : "chevron-down"} size={12} />
            </span>
        ) : null;
    // How many rows the fold put away, worn by a shut row in the fold's own box
    // and laid over it rather than placed beside it, so it moves nothing.
    const foldedCount = () =>
        props.foldControlPlacement !== "trailing" &&
        markFolds() &&
        item().collapsed &&
        (props.folded ?? 0) > 0 ? (
            <span
                aria-hidden="true"
                className="happy-sidebar__item-folded"
                data-happy-desktop-ui="sidebar-item-folded"
            >
                {props.folded}
            </span>
        ) : null;
    // Without a mark to hold them, a folder's fold and its count follow the name.
    const foldAfterName = () =>
        item().iconless === true && !leading() && markFolds() && !lanes && !props.rename;
    if (item().kind === "widget")
        return (
            /* A widget is its live card, as tall as the card. It is carried
               like any row; a press on one of the card's own controls stays
               the control's, and a click anywhere else opens the widget. */
            <div
                aria-current={props.active ? "page" : undefined}
                aria-keyshortcuts={props.reorderable ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
                aria-label={t().shell.widgetCard.open({ name: item().label })}
                className="happy-sidebar__item happy-sidebar__widget"
                data-active={props.active ? "" : undefined}
                data-dragging={props.dragging ? "" : undefined}
                data-grabbed={props.grabbed ? "" : undefined}
                data-happy-desktop-ui="sidebar-item"
                data-item-id={item().id}
                data-carry-name={item().label}
                data-kind="widget"
                onClick={(event) => {
                    if (!sidebarCardControl(event.target, event.currentTarget))
                        props.onSelect(item().id);
                }}
                onContextMenu={(event) => props.onContextMenu?.(item(), event)}
                onKeyDown={(event) => {
                    if (event.target === event.currentTarget && event.key === "Enter") {
                        event.preventDefault();
                        props.onSelect(item().id);
                        return;
                    }
                    props.onKeyDown?.(event);
                }}
                onLostPointerCapture={props.onPointerCancel}
                onPointerCancel={props.onPointerCancel}
                onPointerDown={(event) => {
                    if (!sidebarCardControl(event.target, event.currentTarget))
                        props.onPointerDown?.(event);
                }}
                onPointerMove={props.onPointerMove}
                onPointerUp={props.onPointerUp}
                ref={(node) => nodeRef?.(node)}
                role="button"
                style={shiftStyle(props.shift)}
                tabIndex={props.tabStop === undefined ? 0 : props.tabStop ? 0 : -1}
            >
                {props.card?.(item())}
                {/* Over the card's top edge: a web page in the card keeps every
                    press on it, so this is where such a widget is carried by. */}
                {props.reorderable ? (
                    <span
                        aria-hidden="true"
                        className="happy-sidebar__widget-handle"
                        data-happy-desktop-ui="sidebar-widget-handle"
                        onClick={(event) => event.stopPropagation()}
                        title={t().shell.documentEditor.dragToMove}
                    />
                ) : null}
                {/* Its row's control, over the card: a press in a web page never
                    reaches the row's menu, so taking it out is offered here. */}
                {item().action && props.onAction ? (
                    <span className="happy-sidebar__widget-action">
                        <SidebarRowAction action={item().action!} onAction={props.onAction} />
                    </span>
                ) : null}
            </div>
        );
    if (item().kind === "separator")
        return (
            /* A separator is only a hairline across the row's whole width. It
               opens nothing and folds nothing; it can still be carried, so it
               is a control that announces itself as a separator. */
            <button
                aria-keyshortcuts={props.reorderable ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
                aria-label={t().shell.sidebar.separator}
                aria-roledescription={t().shell.sidebar.separatorRole}
                className="happy-sidebar__item happy-sidebar__separator"
                data-dragging={props.dragging ? "" : undefined}
                data-grabbed={props.grabbed ? "" : undefined}
                data-happy-desktop-ui="sidebar-item"
                data-item-id={item().id}
                data-kind="separator"
                onContextMenu={(event) => props.onContextMenu?.(item(), event)}
                onKeyDown={props.onKeyDown}
                onLostPointerCapture={props.onPointerCancel}
                onPointerCancel={props.onPointerCancel}
                onPointerDown={props.onPointerDown}
                onPointerMove={props.onPointerMove}
                onPointerUp={props.onPointerUp}
                ref={(node) => nodeRef?.(node)}
                style={shiftStyle(props.shift)}
                tabIndex={props.reorderable && props.tabStop === undefined ? 0 : -1}
                type="button"
            >
                <span aria-hidden="true" className="happy-sidebar__separator-rule" />
            </button>
        );
    if (item().kind === "section" && props.rename)
        return (
            /* Renamed in place: the heading's title becomes the editable text,
               Enter keeps it and Escape leaves it as it was. */
            <div
                className="happy-sidebar__item happy-sidebar__section-item"
                data-happy-desktop-ui="sidebar-item"
                data-item-id={item().id}
                data-kind="section"
                data-renaming=""
                ref={(node) => nodeRef?.(node)}
            >
                <span
                    aria-label={t().shell.sidebar.renameNamed({ name: props.rename.initialValue })}
                    aria-multiline={false}
                    className="happy-sidebar__section-item-label happy-sidebar__item-rename"
                    contentEditable="plaintext-only"
                    // Escape cancels the rename here, before anything behind it.
                    data-escape-own=""
                    data-happy-desktop-ui="sidebar-section-item-label"
                    onBlur={(event) => renameFinish(event.currentTarget.textContent ?? "")}
                    onKeyDown={(event) => {
                        event.stopPropagation();
                        if (event.nativeEvent.isComposing) return;
                        if (event.key !== "Enter" && event.key !== "Escape") return;
                        event.preventDefault();
                        if (event.repeat) return;
                        renameFinish(
                            event.key === "Enter"
                                ? (event.currentTarget.textContent ?? "")
                                : undefined,
                        );
                    }}
                    ref={renameLabelRef}
                    role="textbox"
                    suppressContentEditableWarning
                    tabIndex={0}
                >
                    {props.rename.initialValue}
                </span>
            </div>
        );
    if (item().kind === "section")
        return (
            /* A section heading is arranged like a row and folds the run after
               it from a click anywhere on it; its title is the only text it
               carries. */
            <button
                aria-expanded={props.onCollapseToggle ? item().collapsed !== true : undefined}
                aria-keyshortcuts={props.reorderable ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
                className="happy-sidebar__item happy-sidebar__section-item"
                data-actionable={item().action && props.onAction ? "" : undefined}
                data-collapsed={item().collapsed ? "" : undefined}
                data-dragging={props.dragging ? "" : undefined}
                data-foldable={props.onCollapseToggle ? "" : undefined}
                data-grabbed={props.grabbed ? "" : undefined}
                data-happy-desktop-ui="sidebar-item"
                data-item-id={item().id}
                data-kind="section"
                onClick={() => props.onCollapseToggle?.()}
                onContextMenu={(event) => props.onContextMenu?.(item(), event)}
                onKeyDown={props.onKeyDown}
                onLostPointerCapture={props.onPointerCancel}
                onPointerCancel={props.onPointerCancel}
                onPointerDown={props.onPointerDown}
                onPointerMove={props.onPointerMove}
                onPointerUp={props.onPointerUp}
                ref={(node) => nodeRef?.(node)}
                style={shiftStyle(props.shift)}
                tabIndex={props.tabStop === undefined ? undefined : props.tabStop ? 0 : -1}
                type="button"
            >
                {item().imageUrl || item().glyph ? (
                    /* The reader's own mark for the heading leads its title, in
                       a fixed box, so a picture and a glyph stand alike. */
                    <span
                        aria-hidden="true"
                        className="happy-sidebar__section-item-mark"
                        data-happy-desktop-ui="sidebar-section-item-mark"
                    >
                        {item().imageUrl ? (
                            <img alt="" draggable={false} src={item().imageUrl} />
                        ) : (
                            <VectorGlyphIcon glyph={item().glyph!} size={14} />
                        )}
                    </span>
                ) : null}
                <span
                    className="happy-sidebar__section-item-label"
                    data-happy-desktop-ui="sidebar-section-item-label"
                >
                    {item().label}
                </span>
                {item().action && props.onAction ? (
                    /* What the heading offers — new work under it — stands just
                       before its fold, in a lane the title always keeps clear. */
                    <span
                        className="happy-sidebar__section-item-action"
                        data-happy-desktop-ui="sidebar-section-item-action"
                    >
                        <SidebarRowAction action={item().action!} onAction={props.onAction} />
                    </span>
                ) : null}
                {props.onCollapseToggle ? (
                    <span
                        aria-hidden="true"
                        className="happy-sidebar__section-item-fold"
                        data-happy-desktop-ui="sidebar-section-item-fold"
                    >
                        <Icon
                            name={item().collapsed ? "chevron-right" : "chevron-down"}
                            size={12}
                        />
                    </span>
                ) : null}
            </button>
        );
    return (
        <Row
            aria-current={props.active ? "page" : undefined}
            aria-expanded={
                props.menuExpanded ??
                (props.onCollapseToggle || props.expandable ? item().collapsed !== true : undefined)
            }
            aria-haspopup={props.menuExpanded === undefined ? undefined : "menu"}
            aria-keyshortcuts={
                ariaKeyShortcuts().length > 0 ? ariaKeyShortcuts().join(" ") : undefined
            }
            className={["happy-sidebar__item", props.className].filter(Boolean).join(" ")}
            data-active={props.active ? "" : undefined}
            data-archived={item().archived ? "" : undefined}
            /* Both are needed and neither implies the other: a row that folds is
               styled as one whether it is open or shut, and a row still says it
               is shut while the pointer is elsewhere. */
            data-collapsed={markFolds() && item().collapsed ? "" : undefined}
            data-foldable={markFolds() ? "" : undefined}
            data-fold-placement={props.foldControlPlacement}
            data-fold-reveal={item().foldReveal}
            data-fold-in-branch={props.onCollapseToggle && foldInBranch() ? "" : undefined}
            data-depth={(item().depth ?? 0) > 0 ? String(item().depth) : undefined}
            data-card={props.cardPlace}
            data-card-tint={props.cardTint}
            data-item-id={item().id}
            data-kind={item().kind}
            data-report={item().report ? "" : undefined}
            data-mentioned={mentioned() ? "" : undefined}
            data-happy-desktop-ui={props.half ? "sidebar-split-face" : "sidebar-item"}
            data-lifecycle={lifecycle()}
            data-status={item().status}
            title={props.tooltip}
            data-unread={unread() ? "" : undefined}
            data-muted={item().muted ? "" : undefined}
            data-voice-focus={item().voiceFocus ? "" : undefined}
            data-dragging={props.dragging ? "" : undefined}
            data-grabbed={props.grabbed ? "" : undefined}
            disabled={props.disabled}
            onClick={() => {
                if (!props.rename) props.onSelect(item().id);
            }}
            onContextMenu={(event) => props.onContextMenu?.(item(), event)}
            onKeyDown={(event) => {
                if (
                    event.key === (props.tabStop === undefined ? "Enter" : "F2") &&
                    event.target === event.currentTarget &&
                    !event.ctrlKey &&
                    !event.metaKey &&
                    !event.altKey &&
                    !event.shiftKey &&
                    !event.repeat &&
                    !event.nativeEvent.isComposing &&
                    props.onRenameRequest?.()
                ) {
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }
                props.onKeyDown?.(event);
            }}
            onPointerEnter={props.onIntent ? () => props.onIntent?.(false) : undefined}
            onPointerLeave={props.onIntentCancel}
            onPointerDown={
                props.onIntent || props.onPointerDown
                    ? (event) => {
                          props.onIntent?.(true);
                          props.onPointerDown?.(event);
                      }
                    : undefined
            }
            onPointerMove={props.onPointerMove}
            onPointerCancel={props.onPointerCancel}
            /* The capture is released by the drop itself, so this only fires
               first when something else took the pointer away — the row being
               removed under it, or the system claiming the gesture. */
            onLostPointerCapture={props.onPointerCancel}
            onPointerUp={props.onPointerUp}
            ref={(node: HTMLButtonElement | HTMLDivElement | null) => {
                nodeRef?.(node);
                if (node && !props.rename && renameRestoreFocus.current) {
                    renameRestoreFocus.current = false;
                    node.focus({ preventScroll: true });
                }
            }}
            style={{
                ...(depth() > 0
                    ? {
                          paddingLeft: onCard
                              ? `calc(var(--happy-sidebar-card-inset) + ${String(depth() * SIDEBAR_ROW_INDENT)}px)`
                              : SIDEBAR_ROW_PADDING_X + depth() * SIDEBAR_ROW_INDENT,
                      }
                    : {}),
                ...shiftStyle(props.shift),
                ...(!lanes && swapsTrailing()
                    ? ({
                          "--happy-sidebar-item-controls-reserve": `${String(
                              Math.max(0, trailingLaneMinWidth() - SIDEBAR_CONTROL_NAME_INSET),
                          )}px`,
                      } as CSSProperties)
                    : {}),
            }}
            tabIndex={
                props.rename || props.tabStop === undefined ? undefined : props.tabStop ? 0 : -1
            }
            type={props.rename ? undefined : "button"}
        >
            {props.cardPlace === "header" ? (
                <span
                    aria-hidden="true"
                    className="happy-sidebar__card"
                    data-happy-desktop-ui="sidebar-folder-card"
                    style={{ "--happy-sidebar-card-rows": props.cardRows ?? 0 } as CSSProperties}
                />
            ) : null}
            {depth() > 0 ? (
                <span
                    aria-hidden="true"
                    className="happy-sidebar__item-branch"
                    data-happy-desktop-ui="sidebar-item-branch"
                >
                    {foldInBranch() && props.foldControlPlacement !== "trailing" ? (
                        <>
                            {foldedCount()}
                            {foldControl()}
                        </>
                    ) : null}
                </span>
            ) : null}
            {leading() ? (
                <span
                    className="happy-sidebar__item-leading"
                    data-happy-desktop-ui="sidebar-item-leading"
                    data-context={item().contextAvatars?.length ? "" : undefined}
                >
                    {/* Identity, unless the window asked for work to be reported
                        here. By default it is not: what the row is doing is
                        reported at the trailing edge, so a busy row still shows
                        the face or glyph the reader picks it out by — a column
                        of spinners where the avatars were is a column with
                        nothing left to aim at. A reader who would rather read
                        the column as what is happening says so, and then the
                        mark stands in the lane for as long as the work runs.

                        A nested row that shows no mark of its own keeps showing
                        none when it folds: the branch line beside it already says
                        what it is, and opening the lane for the chevron must not
                        put back the glyph that line replaced. */}
                    {item().report ? (
                        (activityMark(18) ?? (
                            <span
                                className="happy-sidebar__item-activity"
                                data-activity="idle"
                                data-happy-desktop-ui="sidebar-item-activity"
                            >
                                <Octicon
                                    aria-label={item().report!.status}
                                    name="issue-draft"
                                    size={16}
                                />
                            </span>
                        ))
                    ) : item().imageMark ? (
                        <img
                            alt={item().imageMark!.alt ?? ""}
                            className="happy-sidebar__image-mark"
                            src={item().imageMark!.src}
                            srcSet={item().imageMark!.srcSet}
                        />
                    ) : item().scene && !activityLeading() ? (
                        <LottieScene
                            className="happy-sidebar__scene-mark"
                            decorative
                            name={item().scene!}
                            replayLabel={item().label}
                            size={20}
                        />
                    ) : activityLeading() ? (
                        activityMark()
                    ) : item().repositories?.length ? (
                        <RepositoryStack
                            lead={
                                item().kind === "person" ||
                                item().kind === "agent" ||
                                item().kind === "project"
                                    ? identityMark()
                                    : undefined
                            }
                            repositories={item().repositories!}
                        />
                    ) : item().contextAvatars?.length ? (
                        item().contextAvatars?.map((avatar) => (
                            <span
                                key={avatar.id}
                                aria-label={avatar.label}
                                role="img"
                                title={avatar.label}
                                className="happy-sidebar__item-context-avatar"
                                data-happy-desktop-ui="sidebar-item-context-avatar"
                            >
                                <Avatar
                                    imageUrl={avatar.imageUrl}
                                    initials={
                                        avatar.initials ?? avatar.label.slice(0, 1).toUpperCase()
                                    }
                                    icon={avatar.icon}
                                    placeholderSeed={avatar.placeholderSeed}
                                    size="xs"
                                    style={{ width: 16, height: 16, borderRadius: 4 }}
                                    type="agent"
                                />
                            </span>
                        ))
                    ) : !showsLeadingSlot(item(), onCard) ? null : item().kind === "person" ||
                      item().kind === "agent" ||
                      item().kind === "project" ||
                      // A folder wears its picture when it has one.
                      (item().kind === "folder" &&
                          (item().imageUrl !== undefined || item().imageTile !== undefined)) ? (
                        identityMark()
                    ) : item().emoji !== undefined ? (
                        /* The character the reader chose, in a fixed square the
                           same size as the glyph lane beside it, so a row whose
                           emoji is wide or tall still occupies exactly one lane
                           and the column of names below it never shifts. */
                        <span
                            aria-hidden="true"
                            className="happy-sidebar__item-emoji"
                            data-happy-desktop-ui="sidebar-item-emoji"
                        >
                            <span
                                className="happy-sidebar__item-emoji-glyph"
                                data-happy-desktop-ui="sidebar-item-emoji-glyph"
                            >
                                {item().emoji}
                            </span>
                        </span>
                    ) : item().tile !== undefined ? (
                        <IconTile icon={leadingIcon(item())} size="small" tone={item().tile!} />
                    ) : (
                        <Icon name={leadingIcon(item())} size={16} />
                    )}
                    {/* The fold, in the lane the row's own mark occupies rather
                        than in one of its own: the sidebar's rows are already a
                        tree drawn hanging off that lane, and a column of twisties
                        beside it would indent every row in the window to make
                        room for a control most rows do not have.

                        It is stacked over the mark rather than replacing it, so
                        that reaching for the chevron never resizes or reflows the
                        row, and it comes up only while the pointer is on the mark
                        itself: the rest of the row is for opening it. A row that
                        is shut wears the count of what it folded away on the
                        mark's corner instead, so the reader can still find that
                        work by looking down the column. */}
                    {props.foldControlPlacement !== "trailing" && markFolds() ? (
                        <>
                            {foldedCount()}
                            {foldControl()}
                        </>
                    ) : null}
                    {unreadMarkElement()}
                </span>
            ) : null}
            {item().report ? (
                <span
                    className="happy-sidebar__item-report"
                    data-happy-desktop-ui="sidebar-item-report"
                >
                    <span className="happy-sidebar__item-report-line">
                        <span
                            className="happy-sidebar__item-label"
                            data-happy-desktop-ui="sidebar-item-label"
                            title={props.tooltip === undefined ? item().label : undefined}
                        >
                            {item().label}
                        </span>
                        {/* What can be done to it, such as stopping it, stands in the
                            time's place: a row at work was heard from just now. */}
                        {item().action && props.onAction ? (
                            <SidebarRowAction action={item().action!} onAction={props.onAction} />
                        ) : item().report!.time === undefined ? null : (
                            <span
                                className="happy-sidebar__item-report-time"
                                data-happy-desktop-ui="sidebar-item-report-time"
                            >
                                {item().report!.time}
                            </span>
                        )}
                    </span>
                    <span className="happy-sidebar__item-report-line">
                        {item().report!.actor === undefined ? null : (
                            <span
                                aria-label={t().shell.teamProject.actsFor({
                                    name: item().report!.actor!.name,
                                })}
                                className="happy-sidebar__item-report-actor"
                                data-happy-desktop-ui="sidebar-item-report-actor"
                                role="img"
                                title={t().shell.teamProject.actsFor({
                                    name: item().report!.actor!.name,
                                })}
                            >
                                <Avatar
                                    initials={item().report!.actor!.initials}
                                    placeholderSeed={item().report!.actor!.seed}
                                    size="xxs"
                                    {...(item().report!.actor!.imageUrl
                                        ? { imageUrl: item().report!.actor!.imageUrl }
                                        : {})}
                                />
                                <span className="happy-sidebar__item-report-actor-name">
                                    {item().report!.actor!.name}
                                </span>
                            </span>
                        )}
                        <span
                            className="happy-sidebar__item-report-text"
                            data-happy-desktop-ui="sidebar-item-report-text"
                            title={item().report!.text}
                        >
                            {item().report!.text ?? item().report!.status}
                        </span>
                        {hasChangeStats() ? (
                            <ChangeStats
                                added={item().changeStats!.added}
                                className="happy-sidebar__item-change-stats"
                                data-happy-desktop-ui="sidebar-item-change-stats"
                                deleted={item().changeStats!.deleted}
                            />
                        ) : null}
                    </span>
                </span>
            ) : (
                <>
                    {((marks: ReactNode) =>
                        /* With trailing folds, what the row is doing follows its name: the
                   name gives up its width first, so the mark is never pushed off
                   or under the chevron, and the controls at the far edge hold one
                   column whatever the name says. */
                        lanes ? (
                            <span
                                className="happy-sidebar__item-main"
                                data-happy-desktop-ui="sidebar-item-main"
                            >
                                {marks}
                            </span>
                        ) : (
                            marks
                        ))(
                        <>
                            {((name: ReactNode) =>
                                /* Outside the lanes the name takes the row's free space,
                               so what it carries after it would be pushed to the far
                               edge beside the row's report. The name and its marks
                               share one run instead, and the run takes the space. */
                                !lanes &&
                                (item().kindMark ||
                                    item().mark ||
                                    item().tag ||
                                    item().voiceFocus ||
                                    foldAfterName()) ? (
                                    <span
                                        className="happy-sidebar__item-name"
                                        data-happy-desktop-ui="sidebar-item-name"
                                    >
                                        {name}
                                    </span>
                                ) : (
                                    name
                                ))(
                                <>
                                    <span
                                        aria-label={
                                            props.rename
                                                ? t().shell.sidebar.renameNamed({
                                                      name: props.rename.initialValue,
                                                  })
                                                : undefined
                                        }
                                        aria-multiline={props.rename ? false : undefined}
                                        className={
                                            props.rename
                                                ? "happy-sidebar__item-label happy-sidebar__item-rename"
                                                : "happy-sidebar__item-label"
                                        }
                                        contentEditable={
                                            props.rename ? "plaintext-only" : undefined
                                        }
                                        data-escape-own={props.rename ? "" : undefined}
                                        data-happy-desktop-ui="sidebar-item-label"
                                        data-placeholder={
                                            item().labelPlaceholder && !props.rename
                                                ? ""
                                                : undefined
                                        }
                                        onBlur={
                                            props.rename
                                                ? (event) =>
                                                      renameFinish(
                                                          event.currentTarget.textContent ?? "",
                                                      )
                                                : undefined
                                        }
                                        onClick={
                                            props.rename
                                                ? (event) => event.stopPropagation()
                                                : undefined
                                        }
                                        onContextMenu={
                                            props.rename
                                                ? (event) => event.stopPropagation()
                                                : undefined
                                        }
                                        onPointerDown={
                                            props.rename
                                                ? (event) => event.stopPropagation()
                                                : undefined
                                        }
                                        onPaste={
                                            props.rename
                                                ? (event) => {
                                                      event.preventDefault();
                                                      // insertText preserves the browser's undo history for single-line paste.
                                                      document.execCommand(
                                                          "insertText",
                                                          false,
                                                          event.clipboardData
                                                              .getData("text/plain")
                                                              .replace(/[\r\n]+/g, " "),
                                                      );
                                                  }
                                                : undefined
                                        }
                                        onKeyDown={
                                            props.rename
                                                ? (event) => {
                                                      event.stopPropagation();
                                                      if (event.nativeEvent.isComposing) return;
                                                      if (
                                                          event.key === "Enter" ||
                                                          event.key === "Escape"
                                                      ) {
                                                          event.preventDefault();
                                                          if (event.repeat) return;
                                                          renameRestoreFocus.current = true;
                                                          renameFinish(
                                                              event.key === "Enter"
                                                                  ? (event.currentTarget
                                                                        .textContent ?? "")
                                                                  : undefined,
                                                          );
                                                      }
                                                  }
                                                : undefined
                                        }
                                        ref={props.rename ? renameLabelRef : undefined}
                                        role={props.rename ? "textbox" : undefined}
                                        suppressContentEditableWarning={props.rename !== undefined}
                                        tabIndex={props.rename ? 0 : undefined}
                                        // A name ends in an ellipsis when the row's marks need
                                        // its room, and names that share a prefix then read
                                        // alike, so the whole name stays a hover away.
                                        title={
                                            props.rename || props.tooltip !== undefined
                                                ? undefined
                                                : item().label
                                        }
                                    >
                                        {/* The row's own colour, with a near-white band wiping through
                        it. Busy is a passing state, so it may not restyle the name:
                        an unread row is already heavier and darker than its
                        neighbours, and painting the name again here would stack a
                        second emphasis on top of one the row had already earned.
                        Only the travelling band is new. */}
                                        {props.rename ? (
                                            props.rename.initialValue
                                        ) : shimmerLabel() ? (
                                            <ShimmerText sweep="sheen" tone="inherit">
                                                {item().label}
                                            </ShimmerText>
                                        ) : (
                                            item().label
                                        )}
                                    </span>
                                    {item().kindMark ? (
                                        <span
                                            aria-label={item().kindMark!.label}
                                            className="happy-sidebar__item-mark"
                                            data-happy-desktop-ui="sidebar-item-kind-mark"
                                            data-testid="sidebar-item-kind-mark"
                                            role="img"
                                            title={item().kindMark!.label}
                                        >
                                            <Icon name={item().kindMark!.icon} size={12} />
                                        </span>
                                    ) : null}
                                    {item().mark ? (
                                        // The row's own `title` precedent: a bubble would be clipped
                                        // by the list's scrollport and drawn under the next row.
                                        <span
                                            aria-label={item().mark!.label}
                                            className="happy-sidebar__item-mark"
                                            data-happy-desktop-ui="sidebar-item-mark"
                                            data-testid="sidebar-item-mark"
                                            role="img"
                                            title={[item().mark!.label, item().mark!.detail]
                                                .filter(Boolean)
                                                .join("\n")}
                                        >
                                            <Icon name={item().mark!.icon} size={12} />
                                        </span>
                                    ) : null}
                                    {item().tag ? (
                                        <span
                                            className="happy-sidebar__item-tag"
                                            data-happy-desktop-ui="sidebar-item-tag"
                                            data-testid="sidebar-item-tag"
                                        >
                                            {item().tag}
                                        </span>
                                    ) : null}
                                    {foldAfterName() ? (
                                        <span
                                            className="happy-sidebar__item-fold-slot"
                                            data-happy-desktop-ui="sidebar-item-fold-slot"
                                        >
                                            {foldedCount()}
                                            {foldControl()}
                                        </span>
                                    ) : null}
                                    {item().attention ? (
                                        <span
                                            className="happy-sidebar__item-attention"
                                            data-happy-desktop-ui="sidebar-item-attention"
                                            data-testid="sidebar-item-attention"
                                            title={item().attention!.label}
                                        >
                                            <span className="happy-sidebar__item-attention-count">
                                                {String(item().attention!.count)}
                                            </span>
                                            <span className="happy-sidebar__item-attention-label">
                                                {item().attention!.label}
                                            </span>
                                        </span>
                                    ) : null}
                                    {item().voiceFocus ? (
                                        <span
                                            aria-label={t().shell.sidebar.voiceFocus}
                                            className="happy-sidebar__item-voice"
                                            data-happy-desktop-ui="sidebar-item-voice"
                                            role="img"
                                        >
                                            <Icon name="mic" size={12} />
                                        </span>
                                    ) : null}
                                </>,
                            )}
                            {props.shortcut && props.shortcutAlwaysVisible ? (
                                <KeyCap
                                    className="happy-sidebar__item-shortcut"
                                    decorative
                                    keys={props.shortcut.caps}
                                />
                            ) : null}
                            {mentioned() ? (
                                <CountBadge
                                    className="happy-sidebar__item-badge"
                                    count={item().badge!}
                                    max={99}
                                    mention={item().badgeMention === true}
                                    tone={item().badgeTone ?? "accent"}
                                />
                            ) : null}

                            {showLifecycle() ? (
                                <span
                                    className="happy-sidebar__item-lifecycle"
                                    data-happy-desktop-ui="sidebar-item-lifecycle"
                                    data-lifecycle={lifecycle()}
                                >
                                    {item().lifecycleLabel}
                                </span>
                            ) : null}
                            {showStatus() ? (
                                <>
                                    {item().status === "working" ? (
                                        <span
                                            className="happy-sidebar__item-working"
                                            data-happy-desktop-ui="sidebar-item-working"
                                        >
                                            {t().shell.sidebar.working}
                                        </span>
                                    ) : null}
                                    <span
                                        aria-hidden="true"
                                        className="happy-sidebar__item-status"
                                        data-happy-desktop-ui="sidebar-item-status"
                                        data-status={item().status}
                                    />
                                </>
                            ) : null}
                            {lanes && showCount() ? (
                                <span
                                    className="happy-sidebar__item-count"
                                    data-happy-desktop-ui="sidebar-item-count"
                                >
                                    {String(item().count)}
                                </span>
                            ) : null}
                            {lanes && !activityLeading() ? activityMark() : null}
                        </>,
                    )}

                    {showMeta() && item().trailingWidth === undefined ? (
                        <span
                            className="happy-sidebar__item-meta"
                            data-happy-desktop-ui="sidebar-item-meta"
                        >
                            {item().meta}
                        </span>
                    ) : null}

                    {((state, controls, stats, swaps, count, mark) =>
                        /* One lane at the trailing edge, and everything in it is ranged
                   right. The Git delta is the last thing in flow, so at rest it
                   ends the row on the same column as the marks above and below
                   it. Work adds the activity cell after the delta and moves it
                   left by exactly that cell — unless the window put activity in
                   the leading lane, in which case nothing here moves at all. The
                   controls are laid over the lane rather than placed in it, so
                   arriving and leaving costs no reflow: what they cover is
                   hidden where it stands. */
                        state ||
                        controls ||
                        stats ||
                        count !== undefined ||
                        mark !== undefined ||
                        item().trailingWidth !== undefined ? (
                            <span
                                className="happy-sidebar__item-trailing"
                                data-happy-desktop-ui="sidebar-item-trailing"
                                data-fixed={item().trailingWidth !== undefined ? "" : undefined}
                                /* `alone` when the controls are all the lane holds: it
                               takes no width until they show. `covers` when they
                               lie over marks the lane reports at rest. Either way
                               the lane claims the same room while they show. */
                                data-swaps={
                                    controls && swaps
                                        ? state ||
                                          stats ||
                                          count !== undefined ||
                                          mark !== undefined ||
                                          item().trailingWidth !== undefined
                                            ? "covers"
                                            : "alone"
                                        : undefined
                                }
                                style={{
                                    columnGap: SIDEBAR_TRAILING_GAP,
                                    ...(lanes
                                        ? { minWidth: 0 }
                                        : controls && swaps
                                          ? {}
                                          : { minWidth: trailingLaneMinWidth() }),
                                    ...(item().trailingWidth !== undefined
                                        ? {
                                              width: item().trailingWidth,
                                              minWidth: item().trailingWidth,
                                          }
                                        : {}),
                                }}
                            >
                                {showMeta() && item().trailingWidth !== undefined ? (
                                    <span
                                        className="happy-sidebar__item-meta"
                                        data-happy-desktop-ui="sidebar-item-meta"
                                    >
                                        {item().meta}
                                    </span>
                                ) : null}
                                {count !== undefined ? (
                                    <span
                                        className="happy-sidebar__item-count"
                                        data-happy-desktop-ui="sidebar-item-count"
                                    >
                                        {String(count)}
                                    </span>
                                ) : null}
                                {stats ? (
                                    <ChangeStats
                                        added={stats.added}
                                        className="happy-sidebar__item-change-stats"
                                        data-happy-desktop-ui="sidebar-item-change-stats"
                                        deleted={stats.deleted}
                                    />
                                ) : null}
                                {/* One cell at the edge: a mention outranks the
                                spinner, and the spinner outranks the plain dot,
                                which comes back once the work is done. */}
                                {mark === "mentioned" || (mark === "unread" && !state) ? (
                                    <span
                                        className="happy-sidebar__item-unread-cell"
                                        data-happy-desktop-ui="sidebar-item-unread-cell"
                                    >
                                        {unreadMarkElement()}
                                    </span>
                                ) : state ? (
                                    activityMark()
                                ) : null}
                                {controls ? trailingLane() : null}
                            </span>
                        ) : null)(
                        lanes || activityLeading() ? undefined : activity(),
                        trailingActions().length > 0,
                        hasChangeStats() ? item().changeStats! : undefined,
                        // Beside a trailing fold the controls take a place of their own:
                        // nothing a row reports is covered while the pointer is on it.
                        !lanes && swapsTrailing(),
                        !lanes && showCount() ? item().count : undefined,
                        leading() ? undefined : unreadMark(),
                    )}
                    {/* Only a row that folds has a fold at its edge. Revealed on hover, it
                is laid over the trailing lane and takes the delta's place while
                it shows; always shown, it is the row's last column and the delta
                stands left of it. A row with nothing to fold keeps no empty
                column: what it reports ends at the row's edge. */}
                    {lanes ? foldControl() : null}
                </>
            )}
        </Row>
    );
}

/** A section heading's actions; a menu opens through the column, under the control. */
function SidebarSectionActions({
    onAction,
    onMenu,
    section,
}: {
    onAction: (sectionId: string, source: SidebarSectionActionSource) => void;
    onMenu: (source: SidebarSectionActionSource, items: MenuItem[], x: number, y: number) => void;
    section: SidebarSection;
}): ReactNode {
    return (
        [
            ["secondary", section.secondaryAction],
            ["heading", section.action],
        ] as const
    ).map(([source, action]) =>
        action ? (
            <button
                aria-busy={action.busy ? true : undefined}
                aria-keyshortcuts={action.shortcut?.aria}
                aria-label={action.label}
                className="happy-sidebar__section-action"
                data-busy={action.busy ? "" : undefined}
                data-shortcut-hint={action.shortcut ? "" : undefined}
                data-happy-desktop-ui={
                    source === "heading"
                        ? "sidebar-section-action"
                        : "sidebar-section-secondary-action"
                }
                data-reveal={action.reveal ?? "hover"}
                data-slot={source}
                disabled={action.busy || action.disabled}
                aria-haspopup={action.menuItems ? "menu" : undefined}
                key={source}
                onClick={(event) => {
                    if (!action.menuItems) {
                        onAction(section.id, source);
                        return;
                    }
                    // Opened under the control and
                    // hung from its trailing edge,
                    // so it stays over the column.
                    const bounds = event.currentTarget.getBoundingClientRect();
                    onMenu(
                        source,
                        action.menuItems,
                        bounds.right - SIDEBAR_MENU_WIDTH,
                        bounds.bottom + 4,
                    );
                }}
                type="button"
            >
                {action.busy ? (
                    <Spinner size={12} tone="muted" />
                ) : (
                    <Icon name={action.icon} size={12} />
                )}
                {action.shortcut ? (
                    <KeyCap
                        className="happy-shortcut-hint--floating"
                        decorative
                        keys={action.shortcut.caps}
                    />
                ) : null}
            </button>
        ) : null,
    );
}

/**
 * C-009 Sidebar — responsive native navigation column. Header with
 * workspace title, scrollable sectioned rows (views, channels, people, agents,
 * actions), actionable empty-section guidance, and an optional footer.
 */
export function Sidebar(props: SidebarProps) {
    const [local, rest] = partitionComponentProps(props, [
        "actions",
        "actionsDivider",
        "activeItemId",
        "activityPlacement",
        "brand",
        "bodyAccessory",
        "bodyLeading",
        "bottomSection",
        "className",
        "composeActive",
        "composeLabel",
        "composeShortcut",
        "composeTooltip",
        "createRow",
        "searchRow",
        "searchField",
        "composeBeforeSectionId",
        "rowSize",
        "footer",
        "foldControlPlacement",
        "foldControlReveal",
        "headerAccessory",
        "onRowsVisibleChange",
        "rowsVisibleTiming",
        "revealRequest",
        "headerAction",
        "onHeaderMenuSelect",
        "headerTrailing",
        "itemMenuItems",
        "itemRename",
        "onActionReorder",
        "onBack",
        "onHeaderAction",
        "onCompose",
        "onItemSelect",
        "itemCard",
        "onItemIntent",
        "onItemAction",
        "onItemSecondaryAction",
        "onItemMenuSelect",
        "onItemCollapseToggle",
        "itemFoldControls",
        "onItemReorder",
        "itemDragAcrossSections",
        "onItemSplit",
        "onItemDropInto",
        "dropSegmentsOf",
        "onItemDropSegment",
        "onSectionReorder",
        "folderItemsLeave",
        "onInteractionChange",
        "onDragChange",
        "interactionEnabled",
        "keyboardNavigation",
        "numberShortcuts",
        "numberShortcutTargets",
        "onSectionAction",
        "onSectionCollapseToggle",
        "onSectionTailToggle",
        "onSectionMenuSelect",
        "sections",
        "spaceBar",
        "onSpaceSwipe",
        "style",
        "subtitle",
        "titleChevron",
        "title",
    ]);
    const interactionEnabled = props.interactionEnabled !== false;
    const menuRoot = useRef<HTMLDivElement>(null);
    const spaceSwipe = useRef({ at: 0, distance: 0, spent: false });
    const createRowNode = useRef<HTMLElement | null>(null);
    // The item that last had focus, which stays the list's Tab stop until
    // another item comes on screen, as going back or forward brings one.
    const [tabStopFocus, tabStopFocusSet] = useState<{ id: string; activeItemId: string }>();
    /** The items the arrows walk, in the order they are drawn. */
    const walkable = (root: HTMLElement): HTMLElement[] =>
        [
            ...root.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="sidebar-item"]:not([data-kind="separator"], [data-kind="widget"], [data-kind="split"]), [data-happy-desktop-ui="sidebar-split-face"]',
            ),
        ].filter((node) => !node.hasAttribute("data-renaming"));
    const keyboardWalk = (event: ReactKeyboardEvent<HTMLElement>): void => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.nativeEvent.isComposing) return;
        const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
        if (!keys.includes(event.key)) return;
        const items = walkable(event.currentTarget);
        // Only from an item itself: a name being edited keeps its own arrows.
        const from = items.indexOf(event.target as HTMLElement);
        if (from < 0) return;
        event.preventDefault();
        const to =
            event.key === "Home"
                ? 0
                : event.key === "End"
                  ? items.length - 1
                  : Math.min(
                        items.length - 1,
                        Math.max(0, from + (event.key === "ArrowUp" ? -1 : 1)),
                    );
        const next = items[to];
        if (!next || next === items[from]) return;
        // Moving by key brings the item into view, and no further.
        next.focus({ preventScroll: true });
        next.scrollIntoView?.({ block: "nearest" });
    };
    const [renaming, setRenaming] = useState<{ id: string; initialValue: string }>();
    const renameStart = (item: SidebarItem): boolean => {
        const actionId = local.itemRename?.actionId;
        if (
            !actionId ||
            !local
                .itemMenuItems?.(item)
                .some(
                    (action) =>
                        action.kind === "item" && action.id === actionId && !action.disabled,
                )
        )
            return false;
        setRenaming({ id: item.id, initialValue: item.label });
        return true;
    };
    // One menu at a time, opened either from a row or from a heading control.
    const interaction = useRef({ pointer: false, menu: false, reported: false });
    const onInteractionChange = props.onInteractionChange;
    // These identities keep the document-listener ref mounted across menu state
    // changes. Detaching it would dismiss the menu it just opened; the menu
    // attention regression test proves that lifetime contract.
    const interactionReport = useCallback(() => {
        const state = interaction.current;
        const next = interactionEnabled && (state.pointer || state.menu);
        if (next === state.reported) return;
        state.reported = next;
        onInteractionChange?.(next);
    }, [interactionEnabled, onInteractionChange]);
    type OpenMenu = {
        target:
            | { readonly kind: "item"; readonly item: SidebarItem }
            | { readonly kind: "create" }
            | {
                  readonly kind: "section";
                  readonly sectionId: string;
                  readonly source: SidebarSectionActionSource;
              };
        items: MenuItem[];
        x: number;
        y: number;
        /** Where the menu's bottom edge goes instead when it does not fit under `y`. */
        above?: number;
        /**
         * The fixed offsets that put the menu at `x`, `y` in the window, once
         * measured: inside a connection the menu is laid out against the
         * connection's surface, not the window the pointer was reported in.
         */
        left?: number;
        top?: number;
    };
    const [itemMenu, itemMenuSet] = useState<OpenMenu>();
    const setItemMenu = useCallback(
        (next: OpenMenu | undefined) => {
            interaction.current.menu = next !== undefined;
            // Opening transfers this gesture to the menu. Closing it must not
            // cancel a new pointer gesture that dismissed it on another row.
            if (next !== undefined) interaction.current.pointer = false;
            itemMenuSet(next);
            interactionReport();
        },
        [interactionReport],
    );
    const interactionRef = useCallback(
        (node: HTMLElement | null) => {
            if (!node || !onInteractionChange || !interactionEnabled) return;
            const change = (pointer: boolean) => {
                interaction.current.pointer = pointer;
                interactionReport();
            };
            const begin = () => change(true);
            const end = () => change(false);
            const dismiss = () => {
                interaction.current.pointer = false;
                setItemMenu(undefined);
            };
            const leave = (event: PointerEvent) => {
                if (event.buttons === 0) end();
            };
            const owner = node.ownerDocument;
            const view = owner.defaultView;
            node.addEventListener("pointerenter", begin);
            node.addEventListener("pointerdown", begin);
            node.addEventListener("pointerleave", leave);
            owner.addEventListener("pointerup", end);
            owner.addEventListener("pointercancel", end);
            view?.addEventListener("blur", dismiss);
            return () => {
                node.removeEventListener("pointerenter", begin);
                node.removeEventListener("pointerdown", begin);
                node.removeEventListener("pointerleave", leave);
                owner.removeEventListener("pointerup", end);
                owner.removeEventListener("pointercancel", end);
                view?.removeEventListener("blur", dismiss);
                dismiss();
            };
        },
        [interactionEnabled, interactionReport, onInteractionChange, setItemMenu],
    );
    // eslint-disable-next-line happy-react/no-layout-effect -- the context menu must measure its rendered height before clamping the fixed popover to the viewport, and global dismissal listeners require imperative cleanup
    useLayoutEffect(() => {
        if (!itemMenu) return;
        const bounds = menuRoot.current?.getBoundingClientRect();
        if (bounds) {
            const x = Math.max(8, Math.min(itemMenu.x, window.innerWidth - bounds.width - 8));
            const fitsBelow = itemMenu.y + bounds.height <= window.innerHeight - 8;
            const y = Math.max(
                8,
                fitsBelow || itemMenu.above === undefined
                    ? Math.min(itemMenu.y, window.innerHeight - bounds.height - 8)
                    : itemMenu.above - bounds.height,
            );
            const block = fixedBlockMeasure(menuRoot.current?.parentElement ?? document.body);
            const left = x - block.left;
            const top = y - block.top;
            if (
                x !== itemMenu.x ||
                y !== itemMenu.y ||
                left !== itemMenu.left ||
                top !== itemMenu.top
            ) {
                setItemMenu({ ...itemMenu, x, y, left, top });
                return;
            }
        }
        // The create row's menu is dropped from the row, so it takes the focus
        // the way a menu button's does, and the row itself toggles it shut.
        const createMenu = itemMenu.target.kind === "create";
        if (createMenu)
            menuRoot.current
                ?.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')
                ?.focus();
        const close = (event: Event) => {
            const target = event.target as Node;
            if (menuRoot.current?.contains(target)) return;
            if (createMenu && createRowNode.current?.contains(target)) return;
            setItemMenu(undefined);
        };
        const dismiss = () => setItemMenu(undefined);
        const escape = menuRoot.current
            ? escapeLayerRegister(menuRoot.current, "menu", () => {
                  setItemMenu(undefined);
                  if (createMenu) createRowNode.current?.focus();
              })
            : undefined;
        document.addEventListener("pointerdown", close);
        window.addEventListener("resize", dismiss);
        window.addEventListener("blur", dismiss);
        return () => {
            document.removeEventListener("pointerdown", close);
            escape?.();
            window.removeEventListener("resize", dismiss);
            window.removeEventListener("blur", dismiss);
        };
    }, [itemMenu, setItemMenu]);
    // Reorder drag. The live value is kept in a ref as well as in state because
    // the pointer handlers read it in the same gesture that schedules the paint.
    const dragRef = useRef<{ listId: SidebarListId; drag: SidebarDrag } | undefined>(undefined);
    // Live row nodes, so a drop can read where each row was before the new order
    // is applied and animate it from there. Keyed by list as well as by row,
    // because nothing stops one caller's section from naming a row the same
    // thing another one does, and one list's registration must not delete
    // another's node out from under a drop.
    const [rowNodes] = useState(() => new Map<string, HTMLElement>());
    const [carriedSurfaceNodes] = useState(() => new Map<SidebarListId, HTMLSpanElement>());
    // Row tops captured at the drop, consumed by the layout effect below.
    const flipRef = useRef<Map<string, number> | undefined>(undefined);
    // Where each row was headed when the drop was captured, and the layout it
    // was held against while the new order had not been rendered yet.
    const flipTargets = useRef<Map<string, number> | undefined>(undefined);
    const flipHeld = useRef<
        Map<string, { readonly animation: Animation; readonly layout: number }> | undefined
    >(undefined);
    // The arrangement the drop asked for, and the row to read it from, so the
    // render that applies it can be recognised even when it moves nothing.
    const settleRef = useRef<
        { readonly key: string; readonly expected: readonly string[] } | undefined
    >(undefined);
    // Lets go of a capture the rearranging render never came for.
    const flipWait = useRef<number | undefined>(undefined);
    const flipWaitClear = (): void => {
        if (flipWait.current !== undefined) window.clearTimeout(flipWait.current);
        flipWait.current = undefined;
    };
    // The row that was just dropped, kept lit until it has finished travelling.
    const [dropped, setDropped] = useState<{
        readonly carried: boolean;
        readonly itemIds: readonly string[];
        readonly key: string;
        readonly listId: SidebarListId;
    }>();
    // Set by a drag that actually moved, so the click the browser fires on
    // release rearranges rather than also opening what was dragged.
    const dragClick = useRef(false);
    // The body's scrollport, and the pointer and scroll position a live drag
    // last saw, so either one moving can place the held row again.
    const bodyViewport = useRef<HTMLDivElement>(null);
    const dragPointer = useRef({ clientX: 0, clientY: 0, scrollTop: 0 });
    const intentTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [dragPaint, setDragPaint] = useState<{ listId: SidebarListId; drag: SidebarDrag }>();
    // The row the pointer rests over the middle of, until it has long enough to
    // join, and the one it has.
    const joinWait = useRef<{ readonly id: string; readonly timer: number }>(undefined);
    const joinHeld = useRef<string>(undefined);
    const joinWaitClear = (): void => {
        if (joinWait.current) window.clearTimeout(joinWait.current.timer);
        joinWait.current = undefined;
    };
    /** Whether the hand has rested over that row's middle; `again` runs once it has. */
    const joinRested = (id: string | undefined, again: () => void): boolean => {
        if (joinHeld.current !== id) joinHeld.current = undefined;
        if (joinWait.current && joinWait.current.id !== id) joinWaitClear();
        if (id !== undefined && joinHeld.current === undefined && !joinWait.current)
            joinWait.current = {
                id,
                timer: window.setTimeout(() => {
                    joinWait.current = undefined;
                    joinHeld.current = id;
                    again();
                }, JOIN_DWELL_MS),
            };
        return id !== undefined && joinHeld.current === id;
    };
    const dragSet = (next: { listId: SidebarListId; drag: SidebarDrag } | undefined): void => {
        if ((dragRef.current !== undefined) !== (next !== undefined))
            local.onDragChange?.(next !== undefined);
        if (next === undefined) {
            joinWaitClear();
            joinHeld.current = undefined;
            pinnedRest.current = undefined;
        }
        dragRef.current = next;
        setDragPaint(next);
    };
    /*
     * The held rows and the surfaces under them follow the hand through a
     * paused animation each, whose one pose is set as the hand moves: the
     * compositor moves their layers, and no attribute changes for the
     * document's selectors to be matched against again. React draws the drag
     * again only when something other than the hand's position changes, such as
     * the slot it lands in; drawing the whole list for every pointer event is
     * what made a long one drag slowly.
     */
    const held = useRef<{
        readonly holds: ReadonlyMap<HTMLElement, Animation>;
        readonly base: number;
    }>({ holds: new Map(), base: 0 });
    /** The rows standing aside for the held ones: how far, and the glide taking each there. */
    const asides = useRef<
        ReadonlyMap<HTMLElement, { readonly shift: number; readonly glide?: Animation }>
    >(new Map());
    const heldPlace = (): void => {
        const drag = dragRef.current?.drag;
        if (!drag?.moved) return;
        const { base, holds } = held.current;
        const translate = shiftText(drag.deltaY + base);
        for (const { effect } of holds.values())
            if (effect instanceof KeyframeEffect)
                effect.setKeyframes([{ translate }, { translate }]);
    };
    /** The hand moved and nothing else did. */
    const dragTrack = (next: { listId: SidebarListId; drag: SidebarDrag }): void => {
        dragRef.current = next;
        heldPlace();
    };
    const dragOf = (listId: SidebarListId): SidebarDrag | undefined =>
        dragPaint?.listId === listId ? dragPaint.drag : undefined;
    /*
     * The lift a gesture is leaving behind, kept on screen for exactly as long as
     * it takes to fade. A surface torn out of the document cannot animate, so the
     * gesture hands its last geometry over here and the drag itself is released
     * in the same breath: the rows go on to be rearranged while the shadow that
     * was carrying them goes out where the hand let go of it.
     *
     * Held apart from the drop's own settle rather than folded into it. A move
     * that lands cleanly rearranges the list without any row travelling — there
     * is nothing to wait for and the settle ends at once — and the lift still has
     * its fade to run.
     */
    const [liftFade, setLiftFade] = useState<{
        listId: SidebarListId;
        drag: SidebarDrag;
    }>();
    const liftFadeWait = useRef<number | undefined>(undefined);
    const liftFadeStart = (released: { listId: SidebarListId; drag: SidebarDrag }): void => {
        if (!released.drag.moved || reducedMotion()) return;
        setLiftFade(released);
        if (liftFadeWait.current !== undefined) window.clearTimeout(liftFadeWait.current);
        liftFadeWait.current = window.setTimeout(() => {
            liftFadeWait.current = undefined;
            setLiftFade(undefined);
        }, LIFT_MS);
    };
    const liftFadeOf = (listId: SidebarListId): SidebarDrag | undefined =>
        liftFade?.listId === listId ? liftFade.drag : undefined;
    // Pinned rows may carry a tree of their own, folded the way a section's are.
    const actionRows = visibleRows(local.actions ?? []);
    const actions = actionRows.map((row) => row.item);
    const actionsTree = actions.some((action) => (action.depth ?? 0) > 0);
    const numberShortcuts = local.numberShortcuts === true;
    // Rows keep their objects across equal snapshots, so a store update that changes nothing
    // the sidebar shows leaves every row's memoized render standing. See the reuser.
    const [sectionsReuse] = useState(sidebarSectionsReuser);
    const stableSections = sectionsReuse(local.sections);
    // Cross-section moves use the same measured units and settling animation as
    // production reordering, while previewing the actual eventual row order.
    const sections = (() => {
        const current = dragPaint;
        const target = current?.drag.moved ? current.drag.across?.target : undefined;
        if (!current || !target || target.sectionId === current.listId) return stableSections;
        const id = current.drag.peers[current.drag.from];
        const source = stableSections.find((section) => section.id === current.listId);
        const first = source?.items.findIndex((item) => item.id === id) ?? -1;
        if (!source || first < 0) return stableSections;
        let end = first + 1;
        while (end < source.items.length && (source.items[end]!.depth ?? 0) > 0) end++;
        const block = source.items.slice(first, end);
        const ids = new Set(block.map((item) => item.id));
        return stableSections.map((section) => {
            const items =
                section.id === source.id
                    ? section.items.filter((item) => !ids.has(item.id))
                    : [...section.items];
            if (section.id !== target.sectionId)
                return section.id === source.id ? { ...section, items } : section;
            const after =
                target.afterId === null
                    ? -1
                    : items.findIndex((item) => item.id === target.afterId);
            let at = after + 1;
            while (after >= 0 && at < items.length && (items[at]!.depth ?? 0) > 0) at++;
            items.splice(at, 0, ...block);
            return { ...section, items };
        });
    })();
    const previewRoot = useRef<HTMLDivElement>(null);
    const [previewOffset, setPreviewOffset] = useState<{
        readonly rootId: string;
        readonly sectionId: string;
        readonly base: number;
        /** The carried row's own top in the destination tree, before any drag shift. */
        readonly top: number;
    }>();
    // Only the destination changes across sections. Every tree paints the same
    // production drag: one measured unit, opaque backing and shadow.
    const sectionDragOf = (
        listId: SidebarListId,
        items: readonly SidebarItem[],
        /** The live drag at a drop, which has gone further than the one last drawn. */
        current = dragPaint,
    ): SidebarDrag | undefined => {
        if (!current?.drag.across) return current?.listId === listId ? current.drag : undefined;
        const { across, ...drag } = current.drag;
        const target = drag.moved ? across.target : undefined;
        if (!target || target.sectionId === current.listId) {
            if (listId !== current.listId) return undefined;
            return drag;
        }
        if (listId !== target.sectionId) return undefined;
        const index = items.findIndex((item) => item.id === drag.peers[drag.from]);
        if (index < 0) return undefined;
        const { units } = dragUnitsOf(items, index);
        const from = units.findIndex((unit) => unit.includes(index));
        const offset =
            previewOffset?.rootId === drag.peers[drag.from] &&
            previewOffset.sectionId === target.sectionId
                ? previewOffset
                : undefined;
        // The lift was measured in the source tree. In the destination it is
        // fitted to where the carried row stands there, or the shadow would
        // hang at the source's offset over unrelated rows.
        const { surface, ...rest } = drag;
        return {
            ...rest,
            ...(surface && offset ? { surface: { top: offset.top, height: surface.height } } : {}),
            deltaY: drag.deltaY + (offset?.base ?? 0),
            from,
            to: from,
            units,
            peers: units.map((unit) => items[unit[0]!]!.id),
        };
    };
    const previewFirsts = useRef<Map<string, number> | undefined>(undefined);
    const previewHeldTops = useRef<Map<string, number>>(new Map());
    const previewNodes = (): [string, HTMLElement][] => {
        const root = previewRoot.current;
        if (!root) return [];
        return [
            ...root.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="sidebar-item"], [data-happy-desktop-ui="sidebar-section-head"], [data-happy-desktop-ui="sidebar-icon-grid"], [data-happy-desktop-ui="sidebar-icon-grid-empty"], [data-happy-desktop-ui="sidebar-compose-divider"]',
            ),
        ].map((node) => {
            const sectionId = node.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId;
            const ui = node.dataset.happyDesktopUi;
            // A grid glides whole, as a row does; its tiles keep their own places in it.
            return [
                node.dataset.itemId
                    ? `row:${node.dataset.itemId}`
                    : ui === "sidebar-icon-grid" || ui === "sidebar-icon-grid-empty"
                      ? `grid:${sectionId}`
                      : ui === "sidebar-compose-divider"
                        ? "divider"
                        : `head:${sectionId}`,
                node,
            ];
        });
    };
    const previewCapture = (): void => {
        previewFirsts.current = new Map(
            previewNodes().map(([id, node]) => [id, node.getBoundingClientRect().top]),
        );
    };
    // eslint-disable-next-line happy-react/no-layout-effect, react-hooks/exhaustive-deps -- Every layout may change the measured destination; the guarded offset update and production FLIP must finish before paint.
    useLayoutEffect(() => {
        const root = previewRoot.current;
        const current = dragRef.current;
        const across =
            current?.drag.moved &&
            current.drag.across?.target &&
            current.drag.across.target.sectionId !== current.listId;
        const grabbed =
            root && current?.drag.moved
                ? [...root.querySelectorAll<HTMLElement>("[data-grabbed]")]
                : [];
        // Let go of, a row stands where React puts it; held, only the hand moves it.
        for (const hold of held.current.holds.values()) hold.cancel();
        // Just taken, a row may still be gliding from its last move.
        for (const node of grabbed)
            if (!held.current.holds.has(node))
                node.getAnimations().forEach((animation) => animation.cancel());
        let base = 0;
        if (across) {
            const rootId = current.drag.peers[current.drag.from]!;
            const sectionId = current.drag.across!.target!.sectionId;
            const node = rowNodes.get(rowKey(sectionId, rootId));
            const heldTop = previewHeldTops.current.get(`row:${rootId}`);
            if (node && heldTop !== undefined) {
                // Read the unshifted layout directly. Subtracting the authored
                // shift from a browser-quantized rect feeds tiny rounding errors
                // back into the next render at fractional pointer positions.
                const translate = node.style.translate;
                node.style.translate = "none";
                const unshifted = node.getBoundingClientRect().top;
                const treeTop = node.parentElement?.getBoundingClientRect().top ?? unshifted;
                node.style.translate = translate;
                // As the list was scrolled when the row was taken: the travel
                // it is added to counts the scrolling since.
                const scrolledBy =
                    (bodyViewport.current?.scrollTop ?? 0) - current.drag.startScrollTop;
                base = heldTop - unshifted - scrolledBy;
                const rowTop = unshifted - treeTop;
                if (
                    previewOffset?.rootId !== rootId ||
                    previewOffset.sectionId !== sectionId ||
                    previewOffset.base !== base ||
                    previewOffset.top !== rowTop
                )
                    setPreviewOffset({ rootId, sectionId, base, top: rowTop });
            }
        }
        const holding = new Set<HTMLElement>([
            ...grabbed,
            ...(grabbed[0]?.parentElement?.querySelectorAll<HTMLElement>(
                ":scope > .happy-sidebar__tree-drag-surface[data-carried], :scope > .happy-sidebar__tree-carried-surface",
            ) ?? []),
        ]);
        held.current = {
            base,
            holds: new Map(
                [...holding].flatMap((node) => {
                    // A document without Web Animations, such as a test DOM, moves nothing.
                    if (typeof node.animate !== "function") return [];
                    const hold = node.animate([], { duration: 1, fill: "both" });
                    hold.pause();
                    return [[node, hold] as const];
                }),
            ),
        };
        heldPlace();
        // Rows the held ones have passed glide aside, and back once passed again,
        // each from where it is painted. A drag that is over leaves them to the
        // settle, which measures them without a glide of theirs still running.
        const stood = asides.current;
        const standing = new Map<
            HTMLElement,
            { readonly shift: number; readonly glide?: Animation }
        >();
        const stepping: { node: HTMLElement; from: number; shift: number }[] = [];
        if (current?.drag.moved)
            for (const node of rowNodes.values()) {
                if (holding.has(node)) continue;
                const shift = shiftParse(node.style.translate);
                const last = stood.get(node);
                if (shift === (last?.shift ?? 0)) {
                    if (last) standing.set(node, last);
                    continue;
                }
                const from =
                    last?.glide && last.glide.playState !== "finished"
                        ? shiftPainted(node)
                        : (last?.shift ?? 0);
                stepping.push({ node, from, shift });
            }
        for (const [node, { glide }] of stood) if (!standing.has(node)) glide?.cancel();
        const still = reducedMotion();
        for (const { from, node, shift } of stepping)
            standing.set(node, {
                shift,
                ...(still || typeof node.animate !== "function"
                    ? {}
                    : {
                          glide: shiftGlide(node, from, shift, {
                              duration: SETTLE_MS,
                              easing: SETTLE_EASING,
                          }),
                      }),
            });
        asides.current = standing;
        const firsts = previewFirsts.current;
        if (root && firsts) {
            // The rows the carried ones pass glide; those carried track the hand.
            // Every read comes before every write, so the list is laid out once.
            const moving = previewNodes().filter(
                ([id]) =>
                    firsts.has(id) && !(current?.drag.moved && previewHeldTops.current.has(id)),
            );
            const animations = animationsUnder(root);
            for (const [, node] of moving)
                animations.get(node)?.forEach((animation) => animation.cancel());
            const seen = glideSight(bodyViewport.current);
            const glides = moving.flatMap(([id, node]): [HTMLElement, number, number][] => {
                const first = firsts.get(id)!;
                const top = node.getBoundingClientRect().top;
                return first === top || !seen(first, top)
                    ? []
                    : [[node, first - top, shiftParse(node.style.translate)]];
            });
            if (!reducedMotion())
                for (const [node, delta, shift] of glides)
                    shiftGlide(node, shift + delta, shift, {
                        duration: SETTLE_MS,
                        easing: GLIDE_EASING,
                    });
        }
        previewFirsts.current = undefined;
    });
    const onItemSelect = local.onItemSelect;
    const shortcutRows = numberShortcuts
        ? shortcutRowsOf(sections, local.numberShortcutTargets, local.activeItemId)
        : [];
    const shortcutNavigate = useEffectEvent((event: KeyboardEvent) => {
        const index = NUMBER_SHORTCUTS.findIndex((shortcut) =>
            commandShortcutMatches(event, shortcut),
        );
        const row = index >= 0 ? shortcutRows[index] : undefined;
        if (!row || windowShortcutBlocked()) return;
        event.preventDefault();
        onItemSelect(row.item.id);
    });
    // eslint-disable-next-line happy-react/no-layout-effect -- Command-number navigation must reach the sidebar no matter which window control currently owns focus
    useLayoutEffect(() => {
        if (!numberShortcuts) return;
        const onKeyDown = (event: KeyboardEvent) => shortcutNavigate(event);
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [numberShortcuts]);
    const shortcutByRow = new Map<string, CommandShortcut>(
        shortcutRows.map((row, index) => [
            rowKey(row.sectionId, row.item.id),
            NUMBER_SHORTCUTS[index]!,
        ]),
    );
    /**
     * Where one list's moves are reported, and whether it can be arranged at all.
     * The pinned actions and a section are told apart here and nowhere else, so
     * everything below arranges a list of rows without knowing which it has.
     */
    /** Every row a list holds, folded ones included. */
    const listItemsOf = (listId: SidebarListId): readonly SidebarItem[] | undefined =>
        listId === ACTIONS_LIST
            ? local.actions
            : stableSections.find((section) => section.id === listId)?.items;
    const reorderOf = (listId: SidebarListId): ((move: SidebarReorder) => void) | undefined => {
        if (listId === ACTIONS_LIST) return local.onActionReorder;
        const reorder = local.onItemReorder;
        return reorder ? (move) => reorder(listId, move) : undefined;
    };
    // What a keyboard move has just done, for a reader who cannot see the row
    // travel. It is written into two regions in turn: a region whose text is
    // replaced by the same words again has not changed, and a screen reader has
    // nothing to say about it, so each move speaks from the region the previous
    // one left silent.
    const [announcements, setAnnouncements] = useState<readonly [string, string]>(["", ""]);
    const [announceSlot, setAnnounceSlot] = useState(0);
    // Whether rows sit under the header; the header then fades into the list.
    const [scrolled, setScrolled] = useState(false);
    // The search field's own words and which match the arrows have reached.
    const [searchQuery, setSearchQuery] = useState("");
    const [searchHighlight, setSearchHighlight] = useState(0);
    const searchInput = useRef<HTMLInputElement>(null);
    const searchResultsId = useId();
    const searchResults = local.searchField
        ? sidebarSearchResults(
              [
                  ...(local.actions ? [local.actions] : []),
                  ...stableSections.map((section) =>
                      section.items.flatMap((item) => item.halves ?? [item]),
                  ),
                  ...(local.searchField.extraItems ? [local.searchField.extraItems] : []),
              ],
              searchQuery,
          )
        : [];
    const searching = local.searchField !== undefined && searchQuery.trim() !== "";
    const searchEverywhere = searching ? local.searchField?.onSearchEverywhere : undefined;
    const searchChoices = searchResults.length + (searchEverywhere ? 1 : 0);
    const searchAt = Math.min(searchHighlight, Math.max(0, searchChoices - 1));
    const searchClear = (): void => {
        setSearchQuery("");
        setSearchHighlight(0);
        searchArrowRefresh();
    };
    // The rows come and go behind the results: the arrow to the active row is
    // read again once the frame that shows them is laid out.
    const searchArrowRefresh = (): void => {
        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                if (bodyViewport.current) activeArrowShow(bodyViewport.current);
            }),
        );
    };
    const searchChoose = (index: number): void => {
        const item = searchResults[index];
        const query = searchQuery;
        searchClear();
        searchInput.current?.blur();
        if (item) local.onItemSelect(item.id);
        else if (searchEverywhere) searchEverywhere(query);
    };
    const searchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (searchChoices === 0) return;
            const step = event.key === "ArrowDown" ? 1 : -1;
            setSearchHighlight((searchAt + step + searchChoices) % searchChoices);
        } else if (event.key === "Enter") {
            event.preventDefault();
            if (searchChoices > 0) searchChoose(searchAt);
        } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            searchClear();
            event.currentTarget.blur();
        }
    };
    /*
     * A working spinner turns on the compositor, but every one still running
     * makes each main-thread style pass refresh its dots: with a couple of
     * hundred working rows that is most of what any frame costs, though only
     * the few on screen can be seen. One observer on the scrollport marks the
     * spinners well out of view, which stop turning, and lets them start
     * again a little before they come back into it. A spinner keeps its
     * markup, frames and place; only its dots' animations go.
     */
    const [spinnerSight] = useState(() => {
        const nodes = new Set<HTMLElement>();
        let observer: IntersectionObserver | undefined;
        let scrollport: HTMLElement | undefined;
        // Only a row inside the scrollport can scroll out of it; a pinned row
        // above it is always on screen.
        const watch = (node: HTMLElement): void => {
            if (scrollport?.contains(node)) observer?.observe(node);
        };
        return {
            root: (viewport: HTMLElement | null) => {
                observer?.disconnect();
                observer = undefined;
                scrollport = viewport ?? undefined;
                if (!viewport || typeof IntersectionObserver === "undefined") return;
                observer = new IntersectionObserver(
                    (entries) => {
                        for (const entry of entries)
                            entry.target.toggleAttribute("data-offscreen", !entry.isIntersecting);
                    },
                    { root: viewport, rootMargin: `${String(SPINNER_SIGHT_MARGIN)}px 0px` },
                );
                for (const node of nodes) watch(node);
            },
            node: (node: HTMLElement | null) => {
                if (!node) return undefined;
                nodes.add(node);
                watch(node);
                return () => {
                    nodes.delete(node);
                    observer?.unobserve(node);
                    node.removeAttribute("data-offscreen");
                };
            },
        };
    });
    /*
     * The body never scrolls on its own to the active row. When that row is
     * off screen, an arrow floats over the edge it lies past, the transcript's
     * way back to its newest row, and scrolls to it when pressed. Toggled
     * straight on the DOM, like that one, since it follows the scroll offset.
     */
    const [
        {
            show: activeArrowShow,
            viewportSet: activeArrowViewportSet,
            upMount: activeArrowUpMount,
            downMount: activeArrowDownMount,
            reveal: activeReveal,
        },
    ] = useState(() => {
        let up: HTMLElement | null = null;
        let down: HTMLElement | null = null;
        let scrollport: HTMLElement | undefined;
        let glideStop: (() => void) | undefined;
        const show = (viewport: HTMLElement): void => {
            const away = activeRowAway(viewport);
            if (up && up.hidden !== (away !== "up")) up.hidden = away !== "up";
            if (down && down.hidden !== (away !== "down")) down.hidden = away !== "down";
        };
        return {
            show,
            viewportSet: (viewport: HTMLElement | null) => {
                scrollport = viewport ?? undefined;
                if (scrollport) show(scrollport);
            },
            upMount: (node: HTMLDivElement | null) => {
                up = node;
                if (scrollport) show(scrollport);
            },
            downMount: (node: HTMLDivElement | null) => {
                down = node;
                if (scrollport) show(scrollport);
            },
            /** Scrolls the active row into view, as an arrow is pressed. */
            reveal: () => {
                const row = scrollport?.querySelector<HTMLElement>(SIDEBAR_ACTIVE_ROW);
                if (!scrollport || !row) return;
                glideStop?.();
                const target = revealScrollTop(scrollport, row.getBoundingClientRect());
                glideStop = target === undefined ? undefined : revealScroll(scrollport, target);
            },
        };
    });
    /*
     * The top of the rows never moves for something below it. The rows stand
     * at least as tall as the bottom of what is on screen, so a fold, a row
     * leaving near the end shortens them without the
     * scrollport pulling everything down to its new end: the space they gave
     * up stays, blank, where they were. It is let go only as the reader
     * scrolls up away from it, which moves nothing they can see — the same
     * held space the transcript keeps under its last message. At the top
     * nothing is held: no shortening can move rows that are not scrolled.
     * Imperative because the scroll offset is DOM state; the identity is
     * stable so the scrollport's ref is set once.
     */
    const [floor] = useState(() => {
        let observer: ResizeObserver | undefined;
        let mutations: MutationObserver | undefined;
        const hold = (viewport: HTMLElement) => {
            const content = viewport.querySelector<HTMLElement>(".happy-sidebar__body-content");
            if (!content) return;
            if (viewport.scrollTop <= 0) content.style.removeProperty("min-height");
            else
                // Never past the end the rows already reach: an elastic
                // overscroll reports an offset beyond it, and holding that
                // would let the rows scroll up forever.
                content.style.setProperty(
                    "min-height",
                    `${String(Math.min(viewport.scrollTop + viewport.clientHeight, viewport.scrollHeight))}px`,
                );
        };
        // Report at most once a frame, and only when the visible rows change.
        let sightFrame = 0;
        let sightTimer: ReturnType<typeof setTimeout> | undefined;
        let settled = false;
        let sighted = "";
        let sightReport: SidebarProps["onRowsVisibleChange"];
        let sightViewport: HTMLElement | undefined;
        const sightCancel = (): void => {
            clearTimeout(sightTimer);
            cancelAnimationFrame(sightFrame);
            sightFrame = 0;
        };
        const sightSchedule = (viewport: HTMLElement): void => {
            if (sightFrame !== 0) return;
            sightFrame = requestAnimationFrame(() => {
                sightFrame = 0;
                const report = sightReport;
                if (!report) return;
                const view = viewport.getBoundingClientRect();
                const itemIds: string[] = [];
                let firstVisible = -1;
                let lastVisible = -1;
                for (const row of viewport.querySelectorAll<HTMLElement>(
                    '[data-happy-desktop-ui="sidebar-item"][data-item-id]',
                )) {
                    const box = row.getBoundingClientRect();
                    // A row folded away draws no box.
                    if (box.height === 0) continue;
                    const index = itemIds.push(row.dataset.itemId ?? "") - 1;
                    if (box.bottom > view.top && box.top < view.bottom) {
                        if (firstVisible < 0) firstVisible = index;
                        lastVisible = index;
                    }
                }
                const key = `${String(firstVisible)}:${String(lastVisible)}:${itemIds.join(" ")}`;
                if (key === sighted) return;
                sighted = key;
                report({ itemIds, firstVisible, lastVisible });
            });
        };
        const rowsSight = (viewport: HTMLElement): void => {
            if (!sightReport) return;
            if (!settled) return sightSchedule(viewport);
            // Measuring every row can take an entire frame in a dense sidebar.
            // Idle readers only need the rows where scrolling or a fold ends.
            sightCancel();
            sightTimer = setTimeout(() => sightSchedule(viewport), 120);
        };
        return {
            hold,
            rowsReportSet: (
                report: SidebarProps["onRowsVisibleChange"],
                timing: SidebarProps["rowsVisibleTiming"],
            ) => {
                const nextSettled = timing === "settled";
                const changed = !!sightReport !== !!report || settled !== nextSettled;
                sightReport = report;
                settled = nextSettled;
                if (!changed || !sightViewport) return;
                sightCancel();
                sighted = "";
                rowsSight(sightViewport);
            },
            scroll: (viewport: HTMLElement) => {
                rowsSight(viewport);
                hold(viewport);
                activeArrowShow(viewport);
            },
            ref: (viewport: HTMLDivElement | null) => {
                bodyViewport.current = viewport;
                spinnerSight.root(viewport);
                activeArrowViewportSet(viewport);
                observer?.disconnect();
                mutations?.disconnect();
                sightCancel();
                sighted = "";
                sightViewport = viewport ?? undefined;
                observer = undefined;
                mutations = undefined;
                if (!viewport) return;
                observer = new ResizeObserver(() => {
                    rowsSight(viewport);
                    hold(viewport);
                    activeArrowShow(viewport);
                });
                observer.observe(viewport);
                const content = viewport.querySelector<HTMLElement>(".happy-sidebar__body-content");
                if (content) observer.observe(content);
                // A drop or a fold changes which rows there are, and which is active.
                mutations = new MutationObserver(() => {
                    rowsSight(viewport);
                    activeArrowShow(viewport);
                });
                if (content)
                    mutations.observe(content, {
                        attributeFilter: ["data-collapsed", "data-active"],
                        attributes: true,
                        childList: true,
                        subtree: true,
                    });
                hold(viewport);
                rowsSight(viewport);
                activeArrowShow(viewport);
            },
        };
    });
    /**
     * A `revealRequest` brings its row into view, once per serial: a row
     * already wholly on screen moves nothing, and one that is not glides in
     * to stand clear of the edge (`revealScrollTop`). One naming a row that is
     * not drawn is dropped rather than held. Nothing else scrolls the body:
     * the active row off screen is pointed at by an arrow instead.
     */
    const requestRevealed = useRef<number | undefined>(undefined);
    const revealStop = useRef<() => void>(undefined);
    // eslint-disable-next-line happy-react/no-layout-effect -- the row an address lands on is known only once it is laid out, and it must be scrolled to before paint so it never shows off screen first
    useLayoutEffect(() => {
        const viewport = bodyViewport.current;
        const request = local.revealRequest;
        if (!viewport || request === undefined || requestRevealed.current === request.serial)
            return;
        requestRevealed.current = request.serial;
        const row = [
            ...viewport.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="sidebar-item"][data-item-id]',
            ),
        ].find((node) => node.dataset.itemId === request.itemId);
        if (!row) return;
        revealStop.current?.();
        revealStop.current = undefined;
        const box = row.getBoundingClientRect();
        // A row folded away draws no box, and unfolding it is the caller's part.
        if (box.height === 0) return;
        const target = revealScrollTop(viewport, box);
        if (target !== undefined) revealStop.current = revealScroll(viewport, target);
    });
    const moveAnnounce = (text: string): void => {
        const slot = announceSlot === 0 ? 1 : 0;
        setAnnounceSlot(slot);
        setAnnouncements(slot === 0 ? [text, ""] : ["", text]);
    };

    /**
     * Every place a carried top-level row can land, measured once as the drag
     * begins: before each other top-level row of every section that takes drops,
     * after the last, and under the heading of a section with none showing. The
     * row's own children travel with it, so they are never a landing place.
     */
    const dropSlotsOf = (
        row: HTMLElement,
        listId: string,
        heldId: string,
        pointerY: number,
    ): NonNullable<SidebarDrag["across"]> | undefined => {
        const content = row.closest<HTMLElement>('[data-happy-desktop-ui="sidebar-body-content"]');
        if (!content) return undefined;
        const origin = content.getBoundingClientRect().top;
        const slots: SidebarDropSlot[] = [];
        let home: SidebarDropSlot | undefined;
        for (const section of local.sections) {
            if (section.id !== listId && section.acceptsDrops === false) continue;
            // A grid of tiles is aimed at in two dimensions; see `pinnedAt`.
            if (sectionIsGrid(section)) continue;
            const element = [
                ...content.querySelectorAll<HTMLElement>(
                    '[data-happy-desktop-ui="sidebar-section"]',
                ),
            ].find((candidate) => candidate.dataset.sectionId === section.id);
            if (!element) continue;
            const tree = element.querySelector<HTMLElement>(
                '[data-happy-desktop-ui="sidebar-tree"]',
            );
            const rows = tree
                ? [
                      ...tree.querySelectorAll<HTMLElement>(
                          ':scope > [data-happy-desktop-ui="sidebar-item"]',
                      ),
                  ]
                : [];
            // Each top-level row with the bottom of the last row it carries.
            const blocks: { id: string; top: number; bottom: number }[] = [];
            for (const node of rows) {
                const bounds = node.getBoundingClientRect();
                if (node.dataset.depth === undefined)
                    blocks.push({
                        id: node.dataset.itemId ?? "",
                        top: bounds.top - origin,
                        bottom: bounds.bottom - origin,
                    });
                else if (blocks.length > 0)
                    blocks[blocks.length - 1]!.bottom = bounds.bottom - origin;
            }
            let afterId: string | null = null;
            let previousBottom: number | undefined;
            for (const block of blocks) {
                if (block.id === heldId) {
                    home = { sectionId: section.id, afterId, y: block.top };
                    continue;
                }
                slots.push({
                    sectionId: section.id,
                    afterId,
                    y:
                        previousBottom === undefined
                            ? block.top - 1
                            : (previousBottom + block.top) / 2,
                });
                afterId = block.id;
                previousBottom = block.bottom;
            }
            const head = element.querySelector<HTMLElement>(
                '[data-happy-desktop-ui="sidebar-section-head"]',
            );
            // An empty section without a heading lands where it would begin.
            const end =
                previousBottom !== undefined
                    ? previousBottom + 1
                    : head
                      ? head.getBoundingClientRect().bottom - origin + 2
                      : element.dataset.empty !== undefined
                        ? element.getBoundingClientRect().top - origin
                        : undefined;
            if (end !== undefined) slots.push({ sectionId: section.id, afterId, y: end });
        }
        return { slots, ...(home ? { home } : {}), startY: pointerY - origin };
    };

    /** Whether a carried row may be joined onto this one: split with it, or go into a folder. */
    const joinTarget = (item: SidebarItem | undefined, held?: SidebarItem): boolean =>
        itemTakesInto(item)
            ? local.onItemDropInto !== undefined
            : local.onItemSplit !== undefined &&
              itemJoins(item) &&
              item?.splits !== false &&
              held?.splits !== false;
    /** Whether a held row may be joined onto another at all. A folder goes into nothing. */
    const joinHeldMay = (item: SidebarItem | undefined): boolean =>
        itemJoins(item) &&
        item?.kind !== "folder" &&
        ((local.onItemSplit !== undefined && item?.splits !== false) ||
            local.onItemDropInto !== undefined);
    /** Every row on screen another may be joined onto, as they stand now. */
    const joinRowsOf = (heldIds: readonly string[]): readonly SidebarJoinRow[] => {
        const content = previewRoot.current;
        if (!content || (!local.onItemSplit && !local.onItemDropInto)) return [];
        const origin = content.getBoundingClientRect().top;
        const items = new Map(
            local.sections
                .filter((section) => section.acceptsDrops !== false && !sectionIsGrid(section))
                .flatMap((section) => section.items.map((item) => [item.id, item] as const)),
        );
        const held = local.sections
            .flatMap((section) => section.items)
            .find((item) => heldIds.includes(item.id) && item.splits === false);
        return [
            ...content.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="sidebar-tree"] > [data-happy-desktop-ui="sidebar-item"]',
            ),
        ].flatMap((node): SidebarJoinRow[] => {
            const id = node.dataset.itemId ?? "";
            if (heldIds.includes(id) || !joinTarget(items.get(id), held)) return [];
            const { top, bottom, left, right } = node.getBoundingClientRect();
            const into = itemTakesInto(items.get(id));
            return [
                {
                    id,
                    top: top - origin,
                    bottom: bottom - origin,
                    left,
                    right,
                    ...(into ? { into } : {}),
                },
            ];
        });
    };

    /** `null` once a drag has found none. */
    const pinnedRest = useRef<SidebarPinnedRest | null>(undefined);
    /** Reads the pinned sections, still at rest, as places for `heldId`. */
    const pinnedMeasure = (
        heldId: string,
        lists: { readonly slots: readonly SidebarDropSlot[]; readonly home?: SidebarDropSlot },
    ): SidebarPinnedRest | null => {
        const root = previewRoot.current;
        if (!root) return null;
        const origin = root.getBoundingClientRect();
        const width = root.clientWidth;
        const segments = local.dropSegmentsOf?.(heldId) ?? [];
        const pinned = local.sections.filter(
            (section) =>
                section.movable !== undefined ||
                (sectionIsGrid(section) && section.acceptsDrops === true),
        );
        const last = pinned.at(-1);
        const sectionIds = new Set(pinned.map((section) => section.id));
        const boxOf = (node: Element) => {
            const box = node.getBoundingClientRect();
            return {
                left: box.left - origin.left,
                right: box.right - origin.left,
                top: box.top - origin.top,
                bottom: box.bottom - origin.top,
            };
        };
        const gridNodeOf = (section: SidebarSection | undefined) =>
            section &&
            root.querySelector<HTMLElement>(
                `[data-happy-desktop-ui="sidebar-section"][data-section-id="${CSS.escape(section.id)}"] [data-happy-desktop-ui="sidebar-icon-grid"]`,
            );
        const tilesOf = (grid: HTMLElement): SidebarPinnedTile[] =>
            [
                ...grid.querySelectorAll<HTMLElement>(
                    '[data-happy-desktop-ui="sidebar-icon-grid-tile"]',
                ),
            ].flatMap((tile) =>
                tile.dataset.itemId === undefined || tile.dataset.itemId === heldId
                    ? []
                    : [{ id: tile.dataset.itemId, ...boxOf(tile) }],
            );
        const bottoms = [
            ...root.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="sidebar-section"]'),
        ].flatMap((node) =>
            sectionIds.has(node.dataset.sectionId ?? "") && node.dataset.empty === undefined
                ? [boxOf(node).bottom]
                : [],
        );
        // Where the other rows begin: the first of the section after the pinned ones.
        const nextId = local.sections[last ? local.sections.indexOf(last) + 1 : 0]?.id;
        const all = [...lists.slots, ...(lists.home ? [lists.home] : [])];
        const nextY = Math.min(
            ...all.filter((slot) => slot.sectionId === nextId).map((slot) => slot.y),
        );
        const divider = root.querySelector('[data-happy-desktop-ui="sidebar-compose-divider"]');
        const end =
            bottoms.length > 0
                ? Math.max(...bottoms)
                : divider
                  ? boxOf(divider).top
                  : Number.isFinite(nextY)
                    ? nextY
                    : 0;
        const gap = nextY - end;
        const foot = !Number.isFinite(nextY)
            ? end + DROP_OPTION_HEIGHT
            : gap > DROP_OPTION_HEIGHT
              ? nextY - 14
              : end + gap / 2;
        const below: SidebarDropLine = {
            top: bottoms.length > 0 ? end + SIDEBAR_SECTION_GAP / 2 : end,
        };
        const slots = lists.slots.filter((slot) => sectionIds.has(slot.sectionId));
        const home = lists.home && sectionIds.has(lists.home.sectionId) ? lists.home : undefined;
        const homeIs = (slot: SidebarDropSlot): boolean =>
            slot.sectionId === home?.sectionId && slot.afterId === home.afterId;
        const row = segments.find((segment) => segment.shape === "row" && !segment.apart);
        const rowApart = segments.find((segment) => segment.shape === "row" && segment.apart);
        const listed = pinned.some((section) => !sectionIsGrid(section));
        const apartOf = (slot: SidebarDropSlot): SidebarPinnedRow["apart"] => {
            const at = pinned.findIndex((section) => section.id === slot.sectionId);
            const node = root.querySelector<HTMLElement>(
                `[data-happy-desktop-ui="sidebar-section"][data-section-id="${CSS.escape(slot.sectionId)}"]`,
            );
            const box = node ? boxOf(node) : { top: slot.y, bottom: slot.y };
            // Above its first row, above the section; anywhere else, below it.
            return slot.afterId === null
                ? {
                      afterSectionId: pinned[at - 1]?.id ?? null,
                      line: { top: Math.max(1, box.top - 3) },
                  }
                : { afterSectionId: slot.sectionId, line: { top: box.bottom + 3 } };
        };
        const rows: SidebarPinnedRow[] = [
            ...slots.map((slot) => ({
                y: slot.y,
                apart: apartOf(slot),
                landing: homeIs(slot)
                    ? { shape: "chip" as const }
                    : {
                          shape: "chip" as const,
                          place: { sectionId: slot.sectionId, afterId: slot.afterId },
                          line: { top: slot.y },
                      },
            })),
            ...(home && !slots.some(homeIs)
                ? [{ y: home.y, apart: apartOf(home), landing: { shape: "chip" as const } }]
                : []),
            // With no pinned rows yet, they begin below everything.
            ...(row && !listed
                ? [
                      {
                          y: below.top,
                          apart: { afterSectionId: last?.id ?? null, line: below },
                          landing: { shape: "chip" as const, segment: row.id, line: below },
                      },
                  ]
                : []),
        ];
        // Beside grids alone there is no row to land by, so a row starts its own there.
        if (rowApart) {
            const drawn = pinned.flatMap((section) => {
                const node = root.querySelector<HTMLElement>(
                    `[data-happy-desktop-ui="sidebar-section"][data-section-id="${CSS.escape(section.id)}"]`,
                );
                return node && node.dataset.empty === undefined
                    ? [{ section, ...boxOf(node) }]
                    : [];
            });
            for (let at = 0; at <= drawn.length; at += 1) {
                const above = drawn[at - 1];
                const under = drawn[at];
                if (!above && !under) continue;
                if ([above, under].some((side) => side && !sectionIsGrid(side.section))) continue;
                // Below everything is offered above, while there are no rows at all.
                if (!under && row && !listed) continue;
                const half = SIDEBAR_SECTION_GAP / 2;
                const y = above ? above.bottom + half : Math.max(1, under!.top - half);
                const line = { top: y };
                const afterSectionId = above?.section.id ?? null;
                rows.push({
                    y,
                    reach: SIDEBAR_SECTION_GAP,
                    apart: { afterSectionId, line },
                    landing: { shape: "chip", segment: rowApart.id, afterSectionId, line },
                });
            }
        }
        const shapeOf = (section: SidebarSection): "avatar" | "icon" =>
            section.layout === "avatars" ? "avatar" : "icon";
        const heldIn = local.sections.find((section) =>
            section.items.some((item) => item.id === heldId),
        );
        const heldKind = heldIn?.items.find((item) => item.id === heldId)?.kind;
        const grids = pinned.flatMap((section) => {
            const shape = shapeOf(section);
            // Its own grid arranges it, and one that may not hold it is passed over.
            if (
                !sectionIsGrid(section) ||
                section.acceptsDrops !== true ||
                section.items.some((item) => item.id === heldId) ||
                heldKind === "split" ||
                heldKind === "folder" ||
                heldKind === "widget" ||
                // What stands in one grid of a kind may stand in another.
                (local.dropSegmentsOf &&
                    heldIn?.layout !== section.layout &&
                    !segments.some((segment) => segment.shape === shape))
            )
                return [];
            const grid = gridNodeOf(section);
            const tiles = grid ? tilesOf(grid) : [];
            if (!grid || tiles.length === 0) return [];
            const { top, bottom } = boxOf(grid);
            return [{ sectionId: section.id, shape, top, bottom, tiles }];
        });
        if (rows.length === 0 && grids.length === 0) return null;
        const options =
            rows.length === 0
                ? []
                : segments.filter(
                      (segment): segment is SidebarDropOption => segment.shape !== "row",
                  );
        const inset =
            Number.parseFloat(getComputedStyle(root).getPropertyValue("--happy-panel-inset")) || 0;
        return {
            sectionIds,
            foot,
            grids,
            rows,
            options,
            optionLines: options.map(({ shape }) => {
                const grid = gridNodeOf(
                    pinned.find((section) => sectionIsGrid(section) && shapeOf(section) === shape),
                );
                const tiles = grid ? tilesOf(grid) : [];
                // The first of its kind starts a section of its own, below the others.
                return tileLine(tiles, tiles.length, width) ?? below;
            }),
            optionsLeft: width - inset - dropOptionStart(options, options.length) + DROP_OPTION_GAP,
        };
    };
    /**
     * Where the hand has a carried row or tile landing among the pinned
     * sections, or nothing once it is below them. Up and down says where, and
     * moving right along the line says as what.
     */
    const pinnedAt = (clientX: number, clientY: number): SidebarPinnedLanding | undefined => {
        const rest = pinnedRest.current;
        const root = previewRoot.current;
        if (!rest || !root) return undefined;
        const origin = root.getBoundingClientRect();
        const width = root.clientWidth;
        const x = clientX - origin.left;
        const y = clientY - origin.top;
        if (y > rest.foot + (rest.kind ? 10 : 0)) {
            rest.kind = undefined;
            rest.over = undefined;
            return undefined;
        }
        // Drifting sideways on the way here picks nothing.
        if (!rest.kind) rest.came = x;
        else if (rest.came !== undefined && Math.abs(x - rest.came) >= 16) rest.came = undefined;
        // What the hand is on already holds a little past its edge.
        const hold = rest.kind === "grid" ? 6 : rest.kind === "rows" ? -8 : 0;
        const nearest = <Entry,>(
            entries: readonly Entry[],
            distance: (entry: Entry) => number,
        ): { entry: Entry; far: number } | undefined => {
            let best: { entry: Entry; far: number } | undefined;
            for (const entry of entries) {
                const far = distance(entry);
                if (!best || far < best.far) best = { entry, far };
            }
            return best;
        };
        const grid = nearest(rest.grids, ({ top, bottom }) =>
            Math.max(0, top - hold - y, y - bottom - hold),
        );
        const row = nearest(rest.rows, (entry) => Math.abs(entry.y - y));
        if (grid && (!row || (grid.far < row.far && row.far > (row.entry.reach ?? -1)))) {
            rest.kind = "grid";
            rest.over = undefined;
            const { sectionId, shape, tiles } = grid.entry;
            const line = nearest(tiles, (tile) => Math.max(0, tile.top - y, y - tile.bottom))!.entry
                .top;
            // After every tile of the rows above, and those of this one it is past.
            const index = tiles.filter(
                (tile) =>
                    tile.top < line - 1 ||
                    (tile.top < line + 1 && (tile.left + tile.right) / 2 < x),
            ).length;
            const first = tiles.findIndex((tile) => tile.top > line - 1);
            return {
                shape,
                place: { sectionId, afterId: tiles[index - 1]?.id ?? null },
                // At the head of a lower row, it is drawn there, not after the row above.
                line:
                    index === first
                        ? tileLine(tiles.slice(first), 0, width)
                        : tileLine(tiles, index, width),
            };
        }
        if (!row) return undefined;
        rest.kind = "rows";
        const { options, optionsLeft } = rest;
        if (
            options.length === 0 ||
            rest.came !== undefined ||
            x < optionsLeft - (rest.over === undefined ? 0 : 6)
        )
            rest.over = undefined;
        else {
            const startOf = (index: number) => optionsLeft + dropOptionStart(options, index);
            if (
                rest.over === undefined ||
                x < startOf(rest.over) - 6 ||
                x > startOf(rest.over + 1) + 6
            )
                rest.over = Math.max(
                    0,
                    options.filter((_, index) => x >= startOf(index)).length - 1,
                );
        }
        // On an option, up and down still says where, but takes a longer reach.
        if (rest.over === undefined || !rest.row || Math.abs(rest.row.y - y) > 28)
            rest.row = row.entry;
        const { apart, landing, y: rowY } = rest.row;
        const top = Math.max(0, rowY - DROP_OPTION_HEIGHT / 2);
        // The line ends where the options begin.
        const beside = (line: SidebarDropLine): SidebarDropLine => ({
            ...line,
            right: width - optionsLeft + 6,
        });
        const offered = options.length > 0 && {
            top,
            left: optionsLeft,
            width: dropOptionStart(options, options.length) - DROP_OPTION_GAP,
            segments: options,
        };
        if (rest.over !== undefined && offered) {
            const { apart: isApart, id, shape } = options[rest.over]!;
            return {
                shape: shape === "avatar" ? "avatar" : "icon",
                segment: id,
                afterSectionId: apart.afterSectionId,
                line: isApart ? beside(apart.line) : rest.optionLines[rest.over],
                options: { ...offered, over: rest.over },
            };
        }
        return {
            ...landing,
            ...(landing.line && offered ? { line: beside(landing.line) } : {}),
            ...(offered ? { options: offered } : {}),
        };
    };
    /** Draws what is carried as it would land there, snapped into an option it is on. */
    const pinnedCarry = (
        id: string,
        clientX: number,
        clientY: number,
        { options, shape }: SidebarPinnedLanding,
    ): void => {
        const hold: SidebarCarryHold | undefined = options && {
            ...(options.over === undefined
                ? { right: options.left - 4 }
                : {
                      at: {
                          x:
                              options.left +
                              dropOptionStart(options.segments, options.over) +
                              DROP_OPTION_WIDTHS[options.segments[options.over]!.shape] / 2,
                          y: options.top + DROP_OPTION_HEIGHT / 2,
                      },
                  }),
        };
        carryObject.carry(id, clientX, clientY, shape, hold);
    };

    // A pinned tile carried out of its grid lands between rows, as a carried
    // row does: the line says where, and nothing moves until the drop. A half
    // carried out of its split row lands the same way. Either is joined onto
    // the row whose middle it is held over.
    const [tileDrop, tileDropSet] = useState<
        SidebarDropSlot & {
            readonly split?: SidebarSplitTarget;
            /** Set among the pinned sections, where it lands as this says. */
            readonly pinned?: SidebarPinnedLanding;
        }
    >();
    // The one picture a carried row or tile is while it is shown as something
    // else, from its place to wherever it lands.
    const [carryObject] = useState(sidebarCarryObjectCreate);
    const [carryHost] = useState(
        () =>
            (node: HTMLElement | null): void =>
                carryObject.host(node),
    );
    /**
     * A movable section carried by its handle: it follows the hand, the others
     * hold still, and the line says where it lands, as a carried row's does.
     */
    const [sectionCarry, sectionCarrySet] = useState<{
        readonly id: string;
        readonly pointerId: number;
        readonly startY: number;
        readonly deltaY: number;
        readonly moved: boolean;
        /** Where its middle stood, in the body content's coordinates. */
        readonly middle: number;
        /** Between the other movable sections, in the body content's coordinates. */
        readonly slots: readonly { readonly afterId: string | null; readonly y: number }[];
        /** The section it stands after now, which landing after again moves nothing. */
        readonly home: string | null;
        readonly afterId: string | null;
        readonly y: number;
    }>();
    const sectionCarryStart = (sectionId: string, event: ReactPointerEvent<HTMLElement>): void => {
        const root = previewRoot.current;
        if (!root || event.button !== 0 || !local.onSectionReorder) return;
        const origin = root.getBoundingClientRect().top;
        const boxes = local.sections
            .filter((section) => section.movable)
            .flatMap((section) => {
                const node = root.querySelector<HTMLElement>(
                    `[data-happy-desktop-ui="sidebar-section"][data-section-id="${CSS.escape(section.id)}"]`,
                );
                if (!node) return [];
                const bounds = node.getBoundingClientRect();
                return [
                    { id: section.id, top: bounds.top - origin, bottom: bounds.bottom - origin },
                ];
            });
        const at = boxes.findIndex((box) => box.id === sectionId);
        const held = boxes[at];
        if (!held) return;
        const others = boxes.filter((box) => box.id !== sectionId);
        // Halfway across the gap between two sections.
        const half = SIDEBAR_SECTION_GAP / 2;
        const slots = [
            ...(others[0] ? [{ afterId: null, y: others[0].top - half }] : []),
            ...others.map((box) => ({ afterId: box.id, y: box.bottom + half })),
        ];
        const home = at === 0 ? null : boxes[at - 1]!.id;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.preventDefault();
        sectionCarrySet({
            id: sectionId,
            pointerId: event.pointerId,
            startY: event.clientY,
            deltaY: 0,
            moved: false,
            middle: (held.top + held.bottom) / 2,
            slots,
            home,
            afterId: home,
            y: 0,
        });
    };
    const sectionCarryMove = (event: ReactPointerEvent<HTMLElement>): void => {
        const carry = sectionCarry;
        if (!carry || carry.pointerId !== event.pointerId) return;
        const deltaY = event.clientY - carry.startY;
        if (!carry.moved && Math.abs(deltaY) < DRAG_THRESHOLD) return;
        const middle = carry.middle + deltaY;
        let slot = carry.slots[0];
        for (const candidate of carry.slots)
            if (slot && Math.abs(candidate.y - middle) < Math.abs(slot.y - middle))
                slot = candidate;
        const afterId = slot ? slot.afterId : carry.home;
        // The hand's position is written straight to the section, on the compositor;
        // the sidebar draws again only when the section lands somewhere else.
        const node = event.currentTarget.closest<HTMLElement>(
            '[data-happy-desktop-ui="sidebar-section"]',
        );
        if (node) node.style.transform = `translateY(${String(deltaY)}px)`;
        if (carry.moved && afterId === carry.afterId) return;
        if (afterId !== carry.afterId) haptic("selection");
        sectionCarrySet({ ...carry, deltaY, moved: true, afterId, y: slot?.y ?? 0 });
    };
    const sectionCarryEnd = (event: ReactPointerEvent<HTMLElement>, commit: boolean): void => {
        const carry = sectionCarry;
        if (!carry || carry.pointerId !== event.pointerId) return;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
        sectionCarrySet(undefined);
        if (!carry.moved) return;
        // Every section glides whole from where it stands, the carried one from
        // the hand, to its new place or back home.
        sectionFirsts.current = {
            carriedId: carry.id,
            tops: new Map(
                sectionNodes().flatMap((node) => {
                    const top = contentTopOf(node);
                    return top === undefined ? [] : [[node.dataset.sectionId ?? "", top]];
                }),
            ),
        };
        if (!commit || carry.afterId === carry.home) return;
        haptic("impact");
        local.onSectionReorder?.(carry.id, carry.afterId);
    };
    const sectionNodes = (): HTMLElement[] => [
        ...(previewRoot.current?.querySelectorAll<HTMLElement>(
            '[data-happy-desktop-ui="sidebar-section"]',
        ) ?? []),
    ];
    /** Where the sections stood when a carried one was let go, until they glide from there. */
    const sectionFirsts = useRef<{
        readonly carriedId: string;
        readonly tops: ReadonlyMap<string, number>;
    }>(undefined);
    const sectionGlides = useRef<readonly Animation[]>([]);
    const carryLand = (
        next:
            | (SidebarDropSlot & {
                  readonly split?: SidebarSplitTarget;
                  readonly pinned?: SidebarPinnedLanding;
              })
            | undefined,
    ): void => {
        if (
            next?.sectionId === tileDrop?.sectionId &&
            next?.afterId === tileDrop?.afterId &&
            JSON.stringify(next?.pinned) === JSON.stringify(tileDrop?.pinned) &&
            next?.split?.id === tileDrop?.split?.id &&
            next?.split?.side === tileDrop?.split?.side
        )
            return;
        if (next) haptic("selection");
        tileDropSet(next);
    };
    /** The row a point of the window is over the middle of, as a place to join `id` onto. */
    const carrySplitAt = (
        heldIds: readonly string[],
        clientX: number,
        clientY: number,
    ): SidebarSplitTarget | undefined => {
        const origin = previewRoot.current?.getBoundingClientRect().top;
        if (origin === undefined) return undefined;
        const row = joinRowAt(joinRowsOf(heldIds), clientX, clientY - origin);
        return (
            row && {
                id: row.id,
                side: joinSideAt(row, clientX),
                top: row.top,
                bottom: row.bottom,
            }
        );
    };
    const tileCarry = (id: string, clientX: number, clientY: number): boolean => {
        const source = local.sections.find((section) =>
            section.items.some((item) => item.id === id),
        );
        // Its own grid, by section: a grid it is aimed at shows its tile too.
        const grid = source
            ? previewRoot.current?.querySelector<HTMLElement>(
                  `[data-happy-desktop-ui="sidebar-section"][data-section-id="${CSS.escape(source.id)}"] [data-happy-desktop-ui="sidebar-icon-grid"]`,
              )
            : undefined;
        const bounds = grid?.getBoundingClientRect();
        // Along its own grid it is arranged there, and off either side of it too.
        // The one it is in, or out of, holds a little past the edge.
        const edge = tileDrop ? -3 : 3;
        const inside =
            bounds !== undefined && clientY >= bounds.top - edge && clientY <= bounds.bottom + edge;
        if (!grid || !source || inside) {
            if (pinnedRest.current) pinnedRest.current.kind = undefined;
            joinRested(undefined, () => {});
            carryObject.carry(id, clientX, clientY, "rest");
            carryLand(undefined);
            return false;
        }
        const across = dropSlotsOf(grid, source.id, id, clientY);
        if (!across) return false;
        if (pinnedRest.current === undefined) pinnedRest.current = pinnedMeasure(id, across);
        const pinned = pinnedAt(clientX, clientY);
        const split =
            pinned && (pinned.options?.over !== undefined || pinned.shape !== "chip")
                ? undefined
                : carrySplitAt([id], clientX, clientY);
        const joined = joinRested(split?.id, () =>
            rowLatest.current?.tileCarry(id, clientX, clientY),
        )
            ? { split }
            : {};
        if (pinned) {
            pinnedCarry(id, clientX, clientY, pinned);
            carryLand({ sectionId: "", afterId: null, y: 0, pinned, ...joined });
            return true;
        }
        const target = dropSlotNearest(slotsUnpinned(across.slots), across.startY);
        // Out of its grid, it is what it lands as.
        carryObject.carry(id, clientX, clientY, target ? "chip" : "rest");
        carryLand(target && { ...target, ...joined });
        return target !== undefined;
    };
    /** The places below the pinned sections, which is where a hand below them aims. */
    const slotsUnpinned = (slots: readonly SidebarDropSlot[]): readonly SidebarDropSlot[] =>
        slots.filter((slot) => !pinnedRest.current?.sectionIds.has(slot.sectionId));
    /**
     * Where rows that come into being with the next arrangement glide from, by
     * their own ID: what a split row was joined from, or came apart into.
     */
    const restSeeds = useRef<ReadonlyMap<string, number>>(undefined);
    // Where every row last stood at rest, and the arrangement that was.
    const restTops = useRef<Map<string, number> | undefined>(undefined);
    const restArrangement = useRef<string | undefined>(undefined);
    // How tall each folder's card last stood, by its row's ID, and the glides of those changing.
    const cardHeights = useRef<ReadonlyMap<string, number>>(new Map());
    const cardGlides = useRef(new WeakMap<HTMLElement, Animation>());
    const contentTopOf = (node: Element | null | undefined): number | undefined => {
        const origin = previewRoot.current?.getBoundingClientRect().top;
        return node && origin !== undefined ? node.getBoundingClientRect().top - origin : undefined;
    };
    /** Lets go of the carried picture: it flies to where the item stands next. */
    const carryLandObject = (id: string, split: SidebarSplitTarget | undefined): void =>
        carryObject.land(
            id,
            split ? (split.side === "into" ? { into: split.id } : { join: split.id }) : {},
        );
    const tileCarryEnd = (id: string, commit: boolean): void => {
        joinRested(undefined, () => {});
        pinnedRest.current = undefined;
        carryLandObject(id, commit ? tileDrop?.split : undefined);
        if (commit && tileDrop?.split) {
            const { side } = tileDrop.split;
            haptic("impact");
            if (side === "into") local.onItemDropInto?.(id, tileDrop.split.id);
            else {
                restSeeds.current = new Map([[tileDrop.split.id, tileDrop.split.top]]);
                local.onItemSplit?.(id, tileDrop.split.id, side);
            }
        } else if (commit && tileDrop?.pinned) pinnedLand(id, tileDrop.pinned);
        else if (commit && tileDrop)
            local.onItemReorder?.(tileDrop.sectionId, { id, afterId: tileDrop.afterId });
        tileDropSet(undefined);
    };
    const pinnedLand = (
        id: string,
        { afterSectionId = null, place, segment }: SidebarPinnedLanding,
    ): void => {
        if (segment === undefined && !place) return;
        haptic("impact");
        if (segment !== undefined) local.onItemDropSegment?.(id, segment, afterSectionId);
        else if (place) local.onItemReorder?.(place.sectionId, { id, afterId: place.afterId });
    };
    const halfCarry = (splitId: string, id: string, clientX: number, clientY: number): void => {
        const row = previewRoot.current?.querySelector<HTMLElement>(
            `[data-kind="split"][data-item-id="${CSS.escape(splitId)}"]`,
        );
        const source = local.sections.find((section) =>
            section.items.some((item) => item.id === splitId),
        );
        const bounds = row?.getBoundingClientRect();
        // Over its own row it is still where it was.
        if (!row || !source || !bounds || (clientY >= bounds.top && clientY <= bounds.bottom)) {
            joinRested(undefined, () => {});
            carryObject.carry(id, clientX, clientY, "rest");
            carryLand(undefined);
            return;
        }
        const across = dropSlotsOf(row, source.id, id, clientY);
        const target = across && dropSlotNearest(across.slots, across.startY);
        const aimed = carrySplitAt([id], clientX, clientY);
        const split = joinRested(aimed?.id, () =>
            rowLatest.current?.halfCarry(splitId, id, clientX, clientY),
        )
            ? aimed
            : undefined;
        carryObject.carry(id, clientX, clientY, "chip");
        carryLand(target && { ...target, ...(split ? { split } : {}) });
    };
    const halfCarryEnd = (id: string, commit: boolean): void => {
        joinRested(undefined, () => {});
        carryLandObject(id, commit ? tileDrop?.split : undefined);
        if (commit && tileDrop) {
            const row = previewRoot.current?.querySelector<HTMLElement>(
                `[data-kind="split"]:has([data-item-id="${CSS.escape(id)}"])`,
            );
            const faces = [
                ...(row?.querySelectorAll<HTMLElement>(
                    '[data-happy-desktop-ui="sidebar-split-face"]',
                ) ?? []),
            ];
            // The half glides on from where it was let go, and the one left
            // stands where the two did.
            restSeeds.current = new Map([
                ...faces.flatMap((face) => {
                    const top = face.dataset.itemId === id ? contentTopOf(face) : contentTopOf(row);
                    // Joined onto another row, it goes on as half of that one.
                    return face.dataset.itemId !== undefined &&
                        top !== undefined &&
                        !(tileDrop.split && face.dataset.itemId === id)
                        ? [[face.dataset.itemId, top] as const]
                        : [];
                }),
                ...(tileDrop.split && tileDrop.split.side !== "into"
                    ? [[tileDrop.split.id, tileDrop.split.top] as const]
                    : []),
            ]);
            haptic("impact");
            if (tileDrop.split?.side === "into") local.onItemDropInto?.(id, tileDrop.split.id);
            else if (tileDrop.split)
                local.onItemSplit?.(id, tileDrop.split.id, tileDrop.split.side);
            else local.onItemReorder?.(tileDrop.sectionId, { id, afterId: tileDrop.afterId });
        }
        tileDropSet(undefined);
    };

    const dragStart = (
        event: ReactPointerEvent<HTMLElement>,
        listId: SidebarListId,
        items: readonly SidebarItem[],
        rowIndex: number,
    ): void => {
        const { units, parentId } = dragUnitsOf(items, rowIndex);
        const blocks = units;
        const blockIndex = units.findIndex((unit) => unit.includes(rowIndex));
        dragClick.current = false;
        if (
            !reorderOf(listId) ||
            event.button !== 0 ||
            blocks.length < (local.itemDragAcrossSections ? 1 : 2)
        )
            return;
        // A pointer-down on the row's own control is that control's, not a drag.
        if ((event.target as HTMLElement).closest('[data-happy-desktop-ui="sidebar-item-action"]'))
            return;
        // Heights are the distance a block actually displaces, measured from the
        // laid-out rows: the step from one block's top to the next block's top,
        // which counts the rows a block holds and the gap between them. Reading
        // the section's children directly would count its heading too, and
        // summing row heights alone would drop every gap — either way the block
        // travels a little less than it should and the drop lands off by that
        // much. The last block has no next top, so it takes its own extent plus
        // the same gap.
        const rows = [
            ...(event.currentTarget.parentElement?.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="sidebar-item"]',
            ) ?? []),
        ];
        // Keep pointer travel, peer distances, and the drop capture in the same
        // fractional CSS coordinates. offsetTop/offsetHeight round these values
        // and make displaced neighbours land short at fractional browser zoom.
        const bounds = rows.map((row) => row.getBoundingClientRect());
        const top = (blockIndex: number): number => bounds[blocks[blockIndex]?.[0] ?? -1]?.top ?? 0;
        const bottom = (block: readonly number[]): number => {
            return bounds[block[block.length - 1] ?? -1]?.bottom ?? 0;
        };
        const gap = blocks.length > 1 ? Math.max(0, top(1) - bottom(blocks[0]!)) : 0;
        const heights = blocks.map((block, index) =>
            index + 1 < blocks.length
                ? top(index + 1) - top(index)
                : bottom(block) - top(index) + gap,
        );
        const across =
            local.itemDragAcrossSections && listId !== ACTIONS_LIST && parentId === undefined
                ? dropSlotsOf(event.currentTarget, listId, items[rowIndex]!.id, event.clientY)
                : undefined;
        const contentTop = previewRoot.current?.getBoundingClientRect().top ?? 0;
        const heldRow = bounds[blocks[blockIndex]?.[0] ?? -1];
        // A row in a folder may leave it, landing among the top-level rows.
        const folderIndex =
            parentId === undefined ? -1 : items.findIndex((item) => item.id === parentId);
        const leaveSlots =
            local.itemDragAcrossSections &&
            local.folderItemsLeave &&
            listId !== ACTIONS_LIST &&
            itemTakesInto(items[folderIndex]) &&
            (items[rowIndex]!.depth ?? 0) === 1
                ? dropSlotsOf(event.currentTarget, listId, items[rowIndex]!.id, event.clientY)
                : undefined;
        const folderRows = leaveSlots
            ? subtreeOf(items, folderIndex).flatMap((index) => {
                  const node = rows[index];
                  return node ? [node.getBoundingClientRect()] : [];
              })
            : [];
        const leave =
            leaveSlots && folderRows.length > 0
                ? {
                      slots: leaveSlots.slots,
                      startY: leaveSlots.startY,
                      top: folderRows[0]!.top - contentTop,
                      bottom: folderRows[folderRows.length - 1]!.bottom - contentTop,
                  }
                : undefined;
        const joins: SidebarJoins | undefined =
            across && heldRow && joinHeldMay(items[rowIndex])
                ? {
                      rows: joinRowsOf([items[rowIndex]!.id]),
                      passes: blocks.map((block, index) => {
                          const row = bounds[block[0]!]!;
                          const middle = (top(index) + bottom(block)) / 2 - contentTop;
                          if (!joinTarget(items[block[0]!], items[rowIndex]))
                              return { down: middle, up: middle };
                          return {
                              down: Math.max(
                                  middle,
                                  row.bottom - row.height * JOIN_EDGE - contentTop,
                              ),
                              up: row.top + row.height * JOIN_EDGE - contentTop,
                          };
                      }),
                  }
                : undefined;
        previewHeldTops.current.clear();
        if (across) {
            for (const index of blocks[blockIndex] ?? []) {
                const node = rows[index];
                if (node)
                    previewHeldTops.current.set(
                        `row:${items[index]!.id}`,
                        node.getBoundingClientRect().top,
                    );
            }
        }
        // Scripted PointerEvents have no browser-owned pointer to capture.
        if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
        const peers = units.map((unit) => items[unit[0]!]!.id);
        const all = listItemsOf(listId) ?? items;
        const headed = sections.find((section) => section.id === listId)?.itemsRequireHeading;
        let slots: ((slot: number) => boolean) | undefined;
        // Compares every row with every other, so not until the row leaves its slot:
        // a press is a click far more often than a drag.
        const blocked = (slot: number) =>
            (slots ??= dragSlotsBlocked(all, peers, blockIndex, headed === true))(slot);
        const held = blocks[blockIndex]!;
        const heldFirst = bounds[held[0]!];
        const scrollTop = bodyViewport.current?.scrollTop ?? 0;
        dragPointer.current = { clientX: event.clientX, clientY: event.clientY, scrollTop };
        dragSet({
            listId,
            drag: {
                ...(across ? { across: { ...across, ...(joins ? { joins } : {}) } } : {}),
                deltaY: 0,
                from: blockIndex,
                heights,
                ...(heldFirst && bounds[0]
                    ? {
                          surface: {
                              top: heldFirst.top - bounds[0].top,
                              height: bottom(held) - heldFirst.top,
                          },
                      }
                    : {}),
                maximumDeltaY: bottom(blocks[blocks.length - 1]!) - bottom(blocks[blockIndex]!),
                minimumDeltaY: top(0) - top(blockIndex),
                moved: false,
                peers,
                ...(parentId === undefined && !across ? { blocked } : {}),
                pointerId: event.pointerId,
                startY: event.clientY,
                startScrollTop: scrollTop,
                to: blockIndex,
                units,
                ...(parentId !== undefined ? { parentId } : {}),
                ...(leave ? { leave } : {}),
            },
        });
    };

    const dragMove = (event: ReactPointerEvent<HTMLElement>): void => {
        const current = dragRef.current;
        if (!current || event.pointerId !== current.drag.pointerId) return;
        dragPointer.current = {
            ...dragPointer.current,
            clientX: event.clientX,
            clientY: event.clientY,
        };
        if (!current.drag.moved) {
            if (Math.abs(dragTravel(current.drag)) < DRAG_THRESHOLD) return;
            // Keep ordinary clicks on their row. Only a real drag transfers its
            // capture to the parent that survives moving the row between sections.
            if (current.drag.across && event.isTrusted)
                previewRoot.current?.setPointerCapture(event.pointerId);
        }
        dragFollow(current);
    };

    /**
     * A wheel turned mid-drag scrolls the rows under a pointer that has not
     * moved, and no pointer event says so. The held row is carried along by the
     * scroll as well, so it stays where the hand has it. Only a drag already
     * under way follows: a scroll never turns a press into one.
     */
    const dragScroll = (scrollTop: number): void => {
        const current = dragRef.current;
        if (!current) return;
        dragPointer.current = { ...dragPointer.current, scrollTop };
        if (current.drag.moved) dragFollow(current);
    };

    /** How far the hand has carried the held row through the list, scrolling included. */
    const dragTravel = (drag: SidebarDrag): number =>
        dragPointer.current.clientY -
        drag.startY +
        (dragPointer.current.scrollTop - drag.startScrollTop);

    const dragFollow = (current: { listId: SidebarListId; drag: SidebarDrag }): void => {
        const pointerDeltaY = dragTravel(current.drag);
        const across = current.drag.across;
        const heldId = current.drag.peers[current.drag.from];
        if (across) {
            const { clientX, clientY } = dragPointer.current;
            if (heldId !== undefined && pinnedRest.current === undefined)
                pinnedRest.current = pinnedMeasure(heldId, across);
            const pinned = pinnedAt(clientX, clientY);
            const joins = across.joins;
            const pointerY = across.startY + pointerDeltaY;
            // Resting over another row's middle joins the two; until it has
            // rested there, that row stays where it is.
            const aimed =
                pinned && (pinned.options?.over !== undefined || pinned.shape !== "chip")
                    ? undefined
                    : joins && joinRowAt(joins.rows, clientX, pointerY);
            const rested = joinRested(aimed?.id, () => {
                if (dragRef.current) rowLatest.current?.dragFollow(dragRef.current);
            });
            const split: SidebarSplitTarget | undefined =
                aimed && rested
                    ? {
                          id: aimed.id,
                          side: joinSideAt(aimed, clientX),
                          top: aimed.top,
                          bottom: aimed.bottom,
                      }
                    : undefined;
            const rejoined = split?.id !== across.split?.id || split?.side !== across.split?.side;
            // Among the pinned sections the line says where it lands, and the
            // rows stand as they did when the drag began.
            if (pinned) {
                if (heldId !== undefined) pinnedCarry(heldId, clientX, clientY, pinned);
                const relined = JSON.stringify(pinned) !== JSON.stringify(across.pinned);
                if (current.drag.moved && !relined && !rejoined) {
                    dragTrack({
                        ...current,
                        drag: { ...current.drag, deltaY: pointerDeltaY },
                    });
                    return;
                }
                if (relined || (rejoined && split)) haptic("selection");
                if (across.target && across.target.sectionId !== current.listId) previewCapture();
                dragSet({
                    ...current,
                    drag: {
                        ...current.drag,
                        across: { ...across, target: undefined, split, pinned },
                        deltaY: pointerDeltaY,
                        moved: true,
                        to: current.drag.from,
                    },
                });
                return;
            }
            // The row follows the hand wherever it goes, and the rows it passes
            // make room. Aimed at a row to join, everything stays where the hand
            // left it: the row is marked as the target and nothing moves until
            // the drop.
            let target = split
                ? (across.target ?? across.home)
                : aimed && across.target
                  ? across.target
                  : dropSlotNearest(
                        slotsUnpinned([...across.slots, ...(across.home ? [across.home] : [])]),
                        pointerY,
                    );
            let to = current.drag.to;
            if (!split && target?.sectionId === current.listId) {
                to = joins
                    ? joinPeerIndex(joins, current.drag.from, pointerY)
                    : dragTargetIndex(
                          current.drag,
                          dragDeltaWithinPeers(current.drag, pointerDeltaY),
                      );
                const remaining = current.drag.peers.filter(
                    (_, index) => index !== current.drag.from,
                );
                target = { ...target, afterId: to === 0 ? null : (remaining[to - 1] ?? null) };
            }
            if (heldId !== undefined)
                carryObject.carry(heldId, clientX, clientY, split ? "chip" : "rest");
            // It stays under the hand, joined or not.
            const deltaY = pointerDeltaY;
            const retargeted =
                target?.sectionId !== across.target?.sectionId ||
                target?.afterId !== across.target?.afterId;
            if (
                current.drag.moved &&
                !retargeted &&
                !rejoined &&
                across.pinned === undefined &&
                to === current.drag.to
            ) {
                dragTrack({ ...current, drag: { ...current.drag, deltaY } });
                return;
            }
            if (rejoined && split) haptic("selection");
            if (retargeted) {
                haptic("selection");
                if (
                    (target && target.sectionId !== current.listId) ||
                    (across.target && across.target.sectionId !== current.listId)
                )
                    previewCapture();
            }
            dragSet({
                ...current,
                drag: {
                    ...current.drag,
                    across: {
                        ...across,
                        ...(target ? { target } : {}),
                        split,
                        pinned: undefined,
                    },
                    deltaY,
                    moved: true,

                    to,
                },
            });
            return;
        }
        const deltaY = dragDeltaWithinPeers(current.drag, pointerDeltaY);
        const leave = current.drag.leave;
        // Past its folder's rows, a row on its way out lands where the line
        // says, and its siblings hold still where they stand.
        const leaveY = leave ? leave.startY + pointerDeltaY : 0;
        const leaveTarget =
            leave && (leaveY < leave.top || leaveY > leave.bottom)
                ? dropSlotNearest(leave.slots, leaveY)
                : undefined;
        const to = leaveTarget
            ? current.drag.from
            : dragSlotOpen(current.drag, dragTargetIndex(current.drag, deltaY));
        const releft =
            leaveTarget?.sectionId !== leave?.target?.sectionId ||
            leaveTarget?.afterId !== leave?.target?.afterId;
        if (current.drag.moved && to === current.drag.to && !releft) {
            dragTrack({ ...current, drag: { ...current.drag, deltaY } });
            return;
        }
        // A tick each time the row crosses into a new slot, so the arrangement
        // can be felt without watching it.
        if (to !== current.drag.to || (releft && leaveTarget)) haptic("selection");
        dragSet({
            ...current,
            drag: {
                ...current.drag,
                deltaY,
                moved: true,

                to,
                ...(leave
                    ? {
                          leave: {
                              slots: leave.slots,
                              startY: leave.startY,
                              top: leave.top,
                              bottom: leave.bottom,
                              ...(leaveTarget ? { target: leaveTarget } : {}),
                          },
                      }
                    : {}),
            },
        });
    };

    /**
     * Where every row is right now, held until the render that rearranges them:
     * the row that is moving where the reader left it and its neighbours where
     * they were pushed to. The rows animate from these positions to wherever the
     * new order puts them, so the one commit that moves DOM nodes happens while
     * the move is being made and never once the rows are sitting still.
     */
    const settleCapture = (settle: {
        /** The move was carried by hand, so its lift belongs to the drag surface. */
        readonly carried: boolean;
        readonly expected: readonly string[];
        readonly items: readonly SidebarItem[];
        readonly listId: SidebarListId;
        readonly movedId: string;
    }): void => {
        const { expected, items, listId, movedId } = settle;
        const firsts = new Map<string, number>();
        const targets = new Map<string, number>();
        for (const item of items) {
            const node = rowNodes.get(rowKey(listId, item.id));
            if (!node) continue;
            const top = node.getBoundingClientRect().top;
            firsts.set(rowKey(listId, item.id), top);
            // Where the row's glide aside is taking it: the slot the drop shows.
            const painted = shiftPainted(node);
            // A held row stays where the hand let go of it.
            const authored = held.current.holds.has(node)
                ? painted
                : shiftParse(node.style.translate);
            targets.set(rowKey(listId, item.id), top - painted + authored);
        }
        flipRef.current = firsts;
        flipTargets.current = targets;
        flipHeld.current = undefined;
        settleRef.current = { expected, key: rowKey(listId, movedId) };
        // Released lit, not resting: the highlight is handed from the drag to
        // the travelling row and only let go once it has arrived.
        const movedIndex = items.findIndex((item) => item.id === movedId);
        setDropped({
            carried: settle.carried,
            itemIds:
                movedIndex < 0
                    ? [movedId]
                    : subtreeOf(items, movedIndex).map((index) => items[index]!.id),
            key: rowKey(listId, movedId),
            listId,
        });
        // The capture waits for the render that applies the new order, but
        // it cannot wait forever: a move the caller declines to make, or one
        // the server rejects, never produces that render, and an unclaimed
        // capture would leave the row lit and then play it back from stale
        // coordinates on the next unrelated render.
        flipWaitClear();
        flipWait.current = window.setTimeout(() => {
            flipWait.current = undefined;
            // Rows held for an order that never came glide back from where they
            // were held, once, to where the list still has them.
            // The holds are kept by reference: a finished hold that fills forwards
            // is no longer listed by `getAnimations()` in Chromium, but it still
            // holds its row.
            const returning = [...(flipHeld.current ?? [])].map(([key, { animation }]) => {
                const node = rowNodes.get(key);
                return { animation, node, from: node ? shiftPainted(node) : 0 };
            });
            for (const { animation, from, node } of returning) {
                animation.cancel();
                if (node && from !== 0)
                    shiftGlide(node, from, 0, { duration: SETTLE_MS, easing: SETTLE_EASING });
            }
            flipRef.current = undefined;
            flipHeld.current = undefined;
            settleRef.current = undefined;
            setDropped(undefined);
        }, SETTLE_WAIT_MS);
    };

    const dragEnd = (
        event: ReactPointerEvent<HTMLElement>,
        items: readonly SidebarItem[],
    ): void => {
        const current = dragRef.current;
        if (!current || event.pointerId !== current.drag.pointerId) return;
        const { drag } = current;
        if (!drag.moved) {
            dragSet(undefined);
            return;
        }
        // The release's click, if the browser fires one, comes before any timer.
        // A drag released away from its row gets none, and an unclaimed flag
        // would swallow the next click on any row.
        dragClick.current = true;
        window.setTimeout(() => {
            dragClick.current = false;
        });
        const movedId = drag.peers[drag.from];
        if (movedId !== undefined) carryLandObject(movedId, drag.across?.split);
        // Let go among the pinned sections: every row goes on from where it
        // stands, the carried one from the hand, to where that puts it.
        if (drag.across?.pinned && !drag.across.split && movedId !== undefined) {
            const { pinned } = drag.across;
            const nodes = previewNodes();
            restTops.current = new Map(
                nodes.flatMap(([key, node]) => {
                    const at = contentTopOf(node);
                    return at === undefined ? [] : [[key, at]];
                }),
            );
            dragSet(undefined);
            pinnedLand(movedId, pinned);
            return;
        }
        if (drag.across?.split && movedId !== undefined) {
            const { id, side, top } = drag.across.split;
            const into = side === "into";
            // Every row goes on from where it stands, and the split row from
            // the row it was joined onto, which it takes the place of. A row
            // carried into a folder goes on from where it was let go.
            const nodes = previewNodes();
            restTops.current = new Map(
                nodes.flatMap(([key, node]) => {
                    const at = contentTopOf(node);
                    return at === undefined || (!into && key === `row:${movedId}`)
                        ? []
                        : [[key, at]];
                }),
            );
            if (!into) restSeeds.current = new Map([[id, top]]);
            dragSet(undefined);
            haptic("impact");
            if (side === "into") local.onItemDropInto?.(movedId, id);
            else local.onItemSplit?.(movedId, id, side);
            return;
        }
        // Carried out of its folder, it goes on from where it was let go to
        // where the line had it, and every other row from where it stands.
        if (drag.leave?.target && movedId !== undefined) {
            const target = drag.leave.target;
            const nodes = previewNodes();
            restTops.current = new Map(
                nodes.flatMap(([key, node]) => {
                    const at = contentTopOf(node);
                    return at === undefined ? [] : [[key, at]];
                }),
            );
            dragSet(undefined);
            haptic("impact");
            local.onItemReorder?.(target.sectionId, { id: movedId, afterId: target.afterId });
            return;
        }
        if (drag.across?.target && drag.across.target.sectionId !== current.listId) {
            const target = drag.across.target;
            if (movedId === undefined) {
                dragSet(undefined);
                return;
            }
            const section = sections.find((candidate) => candidate.id === target.sectionId);
            const shown = section
                ? sectionRows(section, local.activeItemId).map((row) => row.item)
                : [];
            const visual = sectionDragOf(target.sectionId, shown, current);
            if (visual && !reducedMotion()) {
                settleCapture({
                    carried: true,
                    expected: visual.peers,
                    items: shown,
                    listId: target.sectionId,
                    movedId,
                });
                const node = rowNodes.get(rowKey(target.sectionId, movedId));
                liftFadeStart({
                    listId: target.sectionId,
                    drag: { ...visual, deltaY: node ? shiftPainted(node) : visual.deltaY },
                });
            }
            previewFirsts.current = undefined;
            dragSet(undefined);
            haptic("impact");
            local.onItemReorder?.(target.sectionId, { id: movedId, afterId: target.afterId });
            return;
        }
        // Captured even when the row lands back on its own slot: it was let go of
        // wherever the hand had it, and it glides home from there rather than
        // snapping the last few pixels.
        if (!reducedMotion() && movedId !== undefined)
            settleCapture({
                carried: true,
                expected: orderAfterMove(drag.peers, drag.from, drag.to),
                items,
                listId: current.listId,
                movedId,
            });
        liftFadeStart({
            listId: current.listId,
            drag: sectionDragOf(current.listId, items, current) ?? drag,
        });
        dragSet(undefined);
        if (drag.from === drag.to || movedId === undefined) return;
        haptic("impact");
        // Stated against the peers the drag started with: the row it now follows
        // is whichever peer precedes its landing slot once it has been lifted
        // out, and nothing at the front of the list.
        const remaining = drag.peers.filter((_, index) => index !== drag.from);
        reorderOf(current.listId)?.({
            afterId: drag.to === 0 ? null : (remaining[drag.to - 1] ?? null),
            id: movedId,
            ...(drag.parentId !== undefined ? { parentId: drag.parentId } : {}),
        });
    };

    /**
     * Lets a gesture go without moving anything. The pointer can be taken away
     * mid-drag — the system claims it, the row the reader is holding is removed
     * by something else in the workspace — and a drag that was interrupted is
     * not a drag anybody finished: the rows go back to where they were, and the
     * list must not be left holding a capture nobody will ever release.
     */
    const dragCancel = (event: ReactPointerEvent<HTMLElement>): void => {
        const current = dragRef.current;
        if (!current || event.pointerId !== current.drag.pointerId) return;
        if (
            event.type === "lostpointercapture" &&
            current.drag.across &&
            previewRoot.current?.hasPointerCapture(event.pointerId)
        )
            return;
        dragRelease(current);
    };
    /**
     * Interrupted is still let go of: every row glides back to the order they
     * were already in, the carried one from the hand, and the lift over it goes
     * out the way it would have if the gesture had finished.
     */
    const dragRelease = (current: { listId: SidebarListId; drag: SidebarDrag }): void => {
        const heldId = current.drag.peers[current.drag.from];
        if (current.drag.moved) {
            if (heldId !== undefined) carryLandObject(heldId, undefined);
            previewCapture();
        }
        liftFadeStart(current);
        dragSet(undefined);
    };

    /*
     * The row being dragged can be taken out of the list by something else in a
     * live workspace — a machine disconnecting, a plugin unloading. Its node
     * still holds the pointer capture, and a capture released by a node that is
     * no longer in the document is announced to the document rather than to the
     * node, so the row's own handler is never called and the drag would be left
     * holding rows nobody can move any more.
     *
     * A drop that ends normally has already cleared the drag by the time its
     * capture is released, so this listener finds nothing to do and cannot take
     * a legitimate move away.
     */
    const dragLive = dragPaint !== undefined;
    const dragAbandon = useEffectEvent(() => {
        if (dragRef.current) dragSet(undefined);
    });
    const dragCaptureLost = useEffectEvent((event: Event): void => {
        const current = dragRef.current;
        if (!current || (event as PointerEvent).pointerId !== current.drag.pointerId) return;
        if (current.drag.across && previewRoot.current?.hasPointerCapture(current.drag.pointerId))
            return;
        dragRelease(current);
    });
    // eslint-disable-next-line happy-react/no-layout-effect -- a capture lost with its own element is announced only to the document, which no declarative boundary exposes; the listener lives for one gesture and must be removed imperatively
    useLayoutEffect(() => {
        if (!dragLive || !interactionEnabled) {
            dragAbandon();
            return;
        }
        document.addEventListener("lostpointercapture", dragCaptureLost);
        return () => {
            document.removeEventListener("lostpointercapture", dragCaptureLost);
            dragAbandon();
        };
    }, [dragLive, interactionEnabled]);

    /**
     * Arranging by keyboard, for a reader who is not holding a pointer. Option
     * with an arrow rather than the arrow alone, because the bare arrows belong
     * to the reader's own way of moving through the rows, and a row that walked
     * out from under the caret would take that away.
     *
     * The row travels among exactly the peers a drag would give it — a project
     * carries its worktrees, a worktree stays inside its project — so the two
     * ways of arranging the list can never disagree about what moved.
     */
    const moveByKey = (
        event: ReactKeyboardEvent<HTMLElement>,
        listId: SidebarListId,
        items: readonly SidebarItem[],
        rowIndex: number,
    ): void => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const reorder = reorderOf(listId);
        if (!reorder) return;
        // The row says it takes this shortcut, so it takes it: a list with
        // nowhere to move to, or a row already at the end of one, is not an
        // error and not a scroll either — it simply does nothing.
        event.preventDefault();
        // A hand already holds this list. Two arrangements of the same rows in
        // flight at once would each be stated against peers the other has
        // already moved, and the second would undo the first.
        if (dragRef.current) return;
        const { units, parentId } = dragUnitsOf(items, rowIndex);
        const from = units.findIndex((unit) => unit.includes(rowIndex));
        if (units.length < 2 || from < 0) return;
        const peers = units.map((unit) => items[unit[0]!]!.id);
        const blocked =
            parentId === undefined
                ? dragSlotsBlocked(
                      listItemsOf(listId) ?? items,
                      peers,
                      from,
                      sections.find((section) => section.id === listId)?.itemsRequireHeading ===
                          true,
                  )
                : undefined;
        const step = event.key === "ArrowUp" ? -1 : 1;
        let to = from + step;
        while (blocked?.(to)) to += step;
        if (to < 0 || to >= units.length) return;
        const movedId = peers[from]!;
        if (!reducedMotion())
            settleCapture({
                carried: false,
                expected: orderAfterMove(peers, from, to),
                items,
                listId,
                movedId,
            });
        haptic("selection");
        const remaining = peers.filter((_, index) => index !== from);
        reorder({
            afterId: to === 0 ? null : (remaining[to - 1] ?? null),
            id: movedId,
            ...(parentId !== undefined ? { parentId } : {}),
        });
        moveAnnounce(
            t().shell.sidebar.moved({
                name: items[rowIndex]!.label,
                position: to + 1,
                total: units.length,
            }),
        );
    };

    /*
     * FLIP: the rows have already been rearranged by the render this runs after,
     * so each one is measured again and played back from where the drop left it.
     * It has to be a layout effect reading real geometry — the distance a row
     * travels is only known once the browser has laid the new order out — and it
     * animates through the Web Animations API rather than a CSS transition so
     * that moving a node between parents, which is what rearranging the list
     * does, cannot restart or strand it.
     */
    // eslint-disable-next-line happy-react/no-layout-effect -- a drop animation must measure the laid-out result of the render it follows, which no declarative or event-driven boundary exposes
    useLayoutEffect(() => {
        const firsts = flipRef.current;
        if (!firsts) return;
        const settle = settleRef.current;
        const arranged =
            settle !== undefined && orderArranged(rowNodes.get(settle.key), settle.expected);
        if (!arranged && flipHeld.current) return;
        // A row held by an earlier pass starts from where that hold has it now.
        const held = flipHeld.current;
        const starts = new Map(firsts);
        if (held)
            for (const [key, { layout }] of held) {
                const node = rowNodes.get(key);
                if (node) starts.set(key, layout + shiftPainted(node));
            }
        if (held) for (const { animation } of held.values()) animation.cancel();
        if (!arranged) {
            // The new order has not been rendered yet. Every row carries on to
            // the slot the drop showed and waits there until it has, so the list
            // never shows the old order in between; a drop nobody applies glides
            // back once from there.
            const holds = new Map<string, { animation: Animation; layout: number }>();
            const waiting = [...firsts].flatMap(([key, first]) => {
                const node = rowNodes.get(key);
                if (!node) return [];
                const layout = node.getBoundingClientRect().top;
                const target = flipTargets.current?.get(key) ?? first;
                // One already standing where it waits needs no holding.
                return first === layout && target === layout
                    ? []
                    : [{ first, key, layout, node, target }];
            });
            for (const { first, key, layout, node, target } of waiting)
                holds.set(key, {
                    animation: shiftGlide(node, first - layout, target - layout, {
                        duration: SETTLE_MS,
                        easing: SETTLE_EASING,
                        fill: "forwards",
                    }),
                    layout,
                });
            flipHeld.current = holds;
            return;
        }
        flipHeld.current = undefined;
        const played: Animation[] = [];
        const seen = glideSight(bodyViewport.current);
        // Every read comes before every write, so the list is laid out once.
        const travels = [...starts].flatMap(([key, first]) => {
            const node = rowNodes.get(key);
            if (!node) return [];
            const top = node.getBoundingClientRect().top;
            // Even a fraction of a CSS pixel can cross a backing-pixel boundary
            // at browser zoom. Settle it rather than snapping on pointer-up.
            return first === top || !seen(first, top) ? [] : [{ delta: first - top, key, node }];
        });
        for (const { delta, key, node } of travels) {
            const timing = { duration: SETTLE_MS, easing: SETTLE_EASING };
            played.push(shiftGlide(node, delta, 0, timing));
            const surface =
                dropped?.carried && key === dropped.key
                    ? carriedSurfaceNodes.get(dropped.listId)
                    : undefined;
            if (surface) played.push(shiftGlide(surface, delta, 0, timing));
        }
        // Played only once the list is actually arranged the way the drop asked:
        // the reorder may reach it one render later than the drop, and playing on
        // the first pass would glide every row back toward the old order and then
        // throw it into the new one. Movement alone cannot answer that question —
        // a row released on its slot travels nowhere — so the rendered order is
        // what is waited for, and a pass that arranged the rows without moving
        // any of them is still the pass that finished the drop.
        flipRef.current = undefined;
        settleRef.current = undefined;
        flipWaitClear();
        // Arrived without travelling: there is nothing to stay lit for, and
        // holding the lift any longer is the pause that reads as the row still
        // being carried after it was let go. It is let go of from a timer rather
        // than from here, because this effect runs after every render and a state
        // write in its body cascades one more render out of every one of them.
        if (played.length === 0) {
            flipWait.current = window.setTimeout(() => {
                flipWait.current = undefined;
                setDropped(undefined);
            }, 0);
            return;
        }
        // The row stays lit until it stops moving. Rearranging the list moves its
        // node, which drops `:hover` until the pointer moves again — so releasing
        // straight into the resting style would blink the highlight out and let
        // it fade back in, which is the flicker itself.
        //
        // Let go of through the animation's own promise rather than a `finish`
        // listener. This effect has no dependency list — it has to run after
        // whichever render applies the new order — so any teardown of its own
        // runs on the very next render, and a live workspace renders constantly:
        // a listener would be taken away long before the row arrived, and the
        // pass that removed it finds no capture left to re-register one, leaving
        // the row lit for good. The promise also settles when an animation is
        // cancelled with its node, which `finish` never reports.
        const last = played[played.length - 1]!;
        void last.finished.catch(() => undefined).then(() => setDropped(undefined));
        // The animations are deliberately not cancelled either: cancelling on
        // teardown would abort the drop animation on the next unrelated render.
    });

    /*
     * Nothing the reader is not moving jumps. When the rows themselves change —
     * a move refused and put back, a row another device moved, one created or
     * removed — every row that was already on screen glides once from where it
     * stood to where the new arrangement puts it. A fold is the reader's own
     * gesture on the list's shape and lands at once, so only a change in which
     * rows there are, or their order, glides; a render that changes neither
     * moves nothing. A drag and the drop's own settle above own the motion
     * while they last, and the resting positions are read afresh after them.
     */
    const arrangement = arrangementOf(stableSections, local.actions ?? []);
    // eslint-disable-next-line happy-react/no-layout-effect -- a row's glide starts from where the previous layout put it and must be applied before the new one is painted, which only measured geometry can give
    useLayoutEffect(() => {
        const root = previewRoot.current;
        // A document without Web Animations, such as a test DOM, has nothing to glide.
        if (
            !root ||
            typeof root.getAnimations !== "function" ||
            dragRef.current ||
            flipRef.current ||
            // Rows behind a search's results take no room: none glides from there.
            searching
        ) {
            restTops.current = undefined;
            return;
        }
        // Sections still gliding whole carry their rows; those rest where they were read.
        const sectionsFrom = sectionFirsts.current;
        sectionFirsts.current = undefined;
        if (
            !sectionsFrom &&
            restArrangement.current === arrangement &&
            sectionGlides.current.some((glide) => glide.playState === "running")
        )
            return;
        const nodes = previewNodes();
        const seeds = restArrangement.current !== arrangement ? restSeeds.current : undefined;
        if (seeds) restSeeds.current = undefined;
        /** Where a row not on screen before begins, when the last drop says. */
        const seedOf = (node: HTMLElement): number | undefined => {
            if (!seeds) return undefined;
            const id = node.dataset.itemId;
            if (id !== undefined && seeds.has(id)) return seeds.get(id);
            if (node.dataset.kind !== "split") return undefined;
            for (const half of node.querySelectorAll<HTMLElement>("[data-item-id]")) {
                const top = seeds.get(half.dataset.itemId ?? "");
                if (top !== undefined) return top;
            }
            return undefined;
        };
        const previous =
            restArrangement.current !== arrangement && !reducedMotion() && !sectionsFrom
                ? restTops.current
                : undefined;
        // Every read comes before every write, and the document's animations
        // are asked for at most once, and only when a glide may cancel some or
        // a row stands displaced. Each `getAnimations()` call walks every
        // animation in the document — ten for each spinner — and each write
        // between reads makes the next read lay the page out again: with a few
        // hundred rows wearing spinners, asking per row took two seconds of the
        // main thread on every leave or insert, and asking once still cost
        // every render tens of milliseconds. Every row below a leave is
        // displaced while it glides, and a working list commits many times in
        // that glide, so asking those rows one by one stalled each of those
        // commits for hundreds of milliseconds again.
        let rowAnimations: Map<Element, Animation[]> | undefined;
        const rowAnimationsRead = (): Map<Element, Animation[]> => {
            rowAnimations ??= animationsUnder(root);
            return rowAnimations;
        };
        // Read where each row is painted now before anything is cancelled, so a
        // row caught mid-glide carries on from where it actually is. A row
        // standing at its own place has nothing to carry on from; only one
        // displaced from it is looked up among the animations.
        const offsets = nodes.map(([, node]) => {
            const shift = shiftPainted(node);
            if (shift === 0) return 0;
            return rowAnimationsRead().has(node) ? shift : 0;
        });
        if (previous)
            for (const [id, node] of nodes)
                if (previous.has(id))
                    for (const animation of rowAnimationsRead().get(node) ?? []) animation.cancel();
        const rootTop = root.getBoundingClientRect().top;
        const tops = new Map<string, number>();
        const glides: [HTMLElement, number][] = [];
        const seen = glideSight(bodyViewport.current);
        for (const [index, [id, node]] of nodes.entries()) {
            const top = node.getBoundingClientRect().top - rootTop;
            const from = previous ? (previous.get(id) ?? seedOf(node)) : undefined;
            if (from === undefined) {
                tops.set(id, top - offsets[index]!);
                continue;
            }
            tops.set(id, top);
            const delta = from + offsets[index]! - top;
            if (Math.abs(delta) >= 0.5 && seen(rootTop + top + delta, rootTop + top))
                glides.push([node, delta]);
        }
        // A card whose folder gained or lost a row grows or shrinks with the rows'
        // own glide, so its edge never leaves the last of them.
        const heights = new Map<string, number>();
        const resized: [HTMLElement, number, number][] = [];
        for (const card of root.querySelectorAll<HTMLElement>(".happy-sidebar__card")) {
            const id = card.parentElement?.dataset.itemId;
            if (id === undefined) continue;
            const painted = card.getBoundingClientRect().height;
            const last = cardHeights.current.get(id);
            const glide = cardGlides.current.get(card);
            const gliding = glide?.playState === "running" || glide?.playState === "paused";
            if (!previous) {
                // Mid-glide, its box is not yet the height it is going to.
                heights.set(id, gliding && last !== undefined ? last : painted);
                continue;
            }
            if (gliding) glide.cancel();
            const height = card.getBoundingClientRect().height;
            heights.set(id, height);
            const from = gliding ? painted : last;
            if (from !== undefined && Math.abs(from - height) >= 0.5)
                resized.push([card, from, height]);
        }
        cardHeights.current = heights;
        for (const [card, from, to] of resized)
            cardGlides.current.set(
                card,
                glideBegin(
                    card.animate([{ height: `${String(from)}px` }, { height: `${String(to)}px` }], {
                        duration: SETTLE_MS,
                        easing: GLIDE_EASING,
                    }),
                ),
            );
        for (const [node, delta] of glides)
            shiftGlide(node, delta, 0, { duration: SETTLE_MS, easing: GLIDE_EASING });
        restTops.current = tops;
        restArrangement.current = arrangement;
        if (sectionsFrom && !reducedMotion())
            sectionGlides.current = sectionNodes().flatMap((node) => {
                const id = node.dataset.sectionId ?? "";
                const first = sectionsFrom.tops.get(id);
                const delta = first === undefined ? 0 : first - contentTopOf(node)!;
                const carried = id === sectionsFrom.carriedId;
                if (!carried && Math.abs(delta) < 0.5) return [];
                // Over the ones it passes, opaque, until it has arrived; its shadow goes out.
                const lift = carried
                    ? { zIndex: 4, backgroundColor: "var(--groupped-background)" }
                    : {};
                const from = `translateY(${String(delta)}px)`;
                const timing = { duration: SETTLE_MS, easing: GLIDE_EASING };
                return [
                    node.animate(
                        [
                            { transform: from, ...lift },
                            { transform: "none", ...lift },
                        ],
                        timing,
                    ),
                ];
            });
    });
    // eslint-disable-next-line happy-react/no-layout-effect -- the carried picture lands on where each commit's layout puts the item, before that commit is painted
    useLayoutEffect(() => carryObject.sync());

    // The row a carried one is joined onto if it is let go now.
    const joinTargeted = dragPaint?.drag.moved ? dragPaint.drag.across?.split : tileDrop?.split;
    // Where it lands among the pinned sections, and what else it may be there.
    const pinnedLanding = dragPaint?.drag.moved ? dragPaint.drag.across?.pinned : tileDrop?.pinned;
    // The line where a section, a tile, a half or a row leaving its folder lands.
    const dropLineOf = (): SidebarDropLine | undefined => {
        if (sectionCarry?.moved)
            return sectionCarry.afterId === sectionCarry.home
                ? undefined
                : { top: sectionCarry.y, section: true };
        if (joinTargeted) return undefined;
        if (pinnedLanding) return pinnedLanding.line;
        if (tileDrop) return { top: tileDrop.y };
        const leave = dragPaint?.drag.moved ? dragPaint.drag.leave?.target : undefined;
        return leave && { top: leave.y };
    };
    const dropLine = dropLineOf();

    /** A heading's own controls, the same buttons in either heading layout. */
    const sectionMenuOpen = (
        section: SidebarSection,
        source: SidebarSectionActionSource,
        items: MenuItem[],
        x: number,
        y: number,
    ) => setItemMenu({ target: { kind: "section", sectionId: section.id, source }, items, x, y });
    const openItemMenu = (item: SidebarItem, event: MouseEvent<HTMLElement>) => {
        const items = local.itemMenuItems?.(item) ?? [];
        if (!items.some((entry) => entry.kind === "item")) {
            setItemMenu(undefined);
            return;
        }
        event.preventDefault();
        setItemMenu({
            target: { kind: "item", item },
            items,
            x: event.clientX,
            y: event.clientY,
        });
    };
    // New closes the section it is told to follow, as the next sibling of that
    // section's box rather than inside it, so a drag among the section's rows
    // never measures it.
    const composeRowElement = local.onCompose ? (
        <SidebarRow
            active={local.composeActive === true}
            className="happy-sidebar__compose"
            item={{
                icon: "plus",
                id: "new-chat",
                kind: "action",
                label: local.composeLabel ?? t().common.action.create,
            }}
            onSelect={local.onCompose}
            shortcut={local.composeShortcut}
            shortcutActive={local.composeShortcut !== undefined}
            shortcutAlwaysVisible={local.composeShortcut !== undefined}
            tooltip={local.composeTooltip}
        />
    ) : null;
    // Above the section it names, when the sidebar draws that section.
    const composePlaced =
        local.composeBeforeSectionId !== undefined &&
        sections.some((section) => section.id === local.composeBeforeSectionId);
    const createRowElement = local.createRow ? (
        <SidebarRow
            key="sidebar-create-row"
            active={false}
            className="happy-sidebar__create"
            item={{
                icon: "plus",
                id: "create",
                kind: "action",
                label: local.createRow.label,
            }}
            menuExpanded={itemMenu?.target.kind === "create"}
            nodeRef={(node) => {
                createRowNode.current = node;
            }}
            onSelect={() => {
                if (itemMenu?.target.kind === "create") {
                    setItemMenu(undefined);
                    return;
                }
                const bounds = createRowNode.current?.getBoundingClientRect();
                if (!bounds || !local.createRow) return;
                // Dropped from the row's leading edge, under it,
                // or raised over it when the window ends first.
                setItemMenu({
                    target: { kind: "create" },
                    items: [],
                    x: bounds.left,
                    y: bounds.bottom + 4,
                    above: bounds.top - 4,
                });
            }}
        />
    ) : null;
    // Filled while the sections render below, and handed to the row handlers after commit.
    const rowTargets = new Map<string, SidebarRowTarget>();
    const rowAct = (key: string, act: (target: SidebarRowTarget) => unknown): unknown => {
        const target = rowTargets.get(key);
        return target === undefined ? undefined : act(target);
    };
    const rowLatest = useRef<{
        readonly act: typeof rowAct;
        readonly dragCancel: typeof dragCancel;
        readonly dragEnd: typeof dragEnd;
        readonly dragFollow: typeof dragFollow;
        readonly halfCarry: typeof halfCarry;
        readonly tileCarry: typeof tileCarry;
        readonly halfCarryEnd: typeof halfCarryEnd;
        readonly dragMove: typeof dragMove;
        readonly dragStart: typeof dragStart;
        readonly moveByKey: typeof moveByKey;
        readonly openItemMenu: typeof openItemMenu;
        readonly renameStart: typeof renameStart;
        readonly local: typeof local;
    }>(undefined);
    // eslint-disable-next-line happy-react/no-layout-effect -- row handlers must see this render before any input reaches the rows it drew
    useLayoutEffect(() => {
        rowLatest.current = {
            act: rowAct,
            dragCancel,
            dragEnd,
            dragFollow,
            dragMove,
            dragStart,
            halfCarry,
            halfCarryEnd,
            local,
            moveByKey,
            openItemMenu,
            renameStart,
            tileCarry,
        };
        floor.rowsReportSet(local.onRowsVisibleChange, local.rowsVisibleTiming);
    });
    const [rowHandlers] = useState((): SidebarRowHandlers => {
        const latest = () => rowLatest.current!;
        return {
            action: (key) =>
                void latest().act(key, ({ item }) => latest().local.onItemAction?.(item.id)),
            collapseToggle: (key) => {
                // A section folds from a click on the whole row, and the click
                // that ends a drag of one is not that.
                if (dragClick.current) {
                    dragClick.current = false;
                    return;
                }
                latest().act(key, ({ item }) => latest().local.onItemCollapseToggle?.(item.id));
            },
            contextMenu: (item, event) => latest().openItemMenu(item, event),
            // One row can be pointed at at a time, so one timer serves the list.
            intent: (id, now) => {
                clearTimeout(intentTimer.current);
                const report = () => latest().local.onItemIntent?.(id);
                if (now) report();
                else intentTimer.current = setTimeout(report, ROW_INTENT_DWELL_MS);
            },
            intentCancel: () => clearTimeout(intentTimer.current),
            halfCarry: (rowId, id, clientX, clientY) =>
                latest().halfCarry(rowId, id, clientX, clientY),
            halfCarryEnd: (id, commit) => latest().halfCarryEnd(id, commit),
            keyDown: (key, event) =>
                void latest().act(key, ({ index, items, listId }) =>
                    latest().moveByKey(event, listId, items, index),
                ),
            node: (key, node) => {
                if (node) rowNodes.set(key, node);
                else rowNodes.delete(key);
            },
            pointerCancel: (event) => latest().dragCancel(event),
            pointerDown: (key, event) =>
                void latest().act(key, ({ index, items, listId }) =>
                    latest().dragStart(event, listId, items, index),
                ),
            pointerMove: (event) => latest().dragMove(event),
            pointerUp: (key, event) =>
                void latest().act(key, ({ items }) => latest().dragEnd(event, items)),
            renameCancel: () => setRenaming(undefined),
            renameRequest: (key) =>
                latest().act(key, ({ item }) => latest().renameStart(item)) === true,
            renameSubmit: (key, name) =>
                void latest().act(key, ({ item }) => {
                    setRenaming(undefined);
                    latest().local.itemRename?.onSubmit(item, name);
                }),
            secondaryAction: (key) =>
                void latest().act(key, ({ item }) =>
                    latest().local.onItemSecondaryAction?.(item.id),
                ),
            select: (id) => {
                if (dragClick.current) {
                    dragClick.current = false;
                    return;
                }
                latest().local.onItemSelect(id);
            },
        };
    });
    // The one item a Tab reaches while the arrows walk the list: the one last
    // focused, else the one on screen, else the first.
    const walkedIds = local.keyboardNavigation
        ? sections.flatMap((section) =>
              section.collapsed
                  ? []
                  : sectionRows(section, local.activeItemId)
                        .map((row) => row.item)
                        .filter((item) => item.kind !== "separator")
                        .flatMap((item) => (item.halves ?? [item]).map((entry) => entry.id)),
          )
        : [];
    // The open row the walk begins at: a split's is the half the keyboard is in.
    const activeWalkId =
        sections
            .flatMap((section) => section.items)
            .find((item) => item.kind === "split" && item.id === local.activeItemId)
            ?.focusedHalfId ?? local.activeItemId;
    // The corner badges are placed in whole device pixels; see sidebar.css.
    const devicePixel = 1 / useDevicePixelRatio();
    const tabStop =
        tabStopFocus !== undefined &&
        tabStopFocus.activeItemId === local.activeItemId &&
        walkedIds.includes(tabStopFocus.id)
            ? tabStopFocus.id
            : walkedIds.includes(activeWalkId)
              ? activeWalkId
              : walkedIds[0];
    const sidebar = (
        <nav
            {...rest}
            className={["happy-sidebar", local.className].filter(Boolean).join(" ")}
            ref={interactionRef}
            data-back={local.onBack ? "" : undefined}
            data-actions-divider={local.actionsDivider ? "" : undefined}
            data-fold-control-reveal={local.foldControlReveal}
            data-happy-desktop-ui="sidebar"
            data-row-size={local.rowSize === "roomy" ? "roomy" : undefined}
            data-scrolled={scrolled ? "" : undefined}
            onWheel={
                local.onSpaceSwipe
                    ? (event) => {
                          rest.onWheel?.(event);
                          // One sideways swipe is one step, however long its tail runs.
                          if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
                          const swipe = spaceSwipe.current;
                          if (event.timeStamp - swipe.at > 250) {
                              swipe.distance = 0;
                              swipe.spent = false;
                          }
                          swipe.at = event.timeStamp;
                          swipe.distance += event.deltaX;
                          if (!swipe.spent && Math.abs(swipe.distance) > 60) {
                              swipe.spent = true;
                              local.onSpaceSwipe?.(swipe.distance > 0 ? 1 : -1);
                          }
                      }
                    : rest.onWheel
            }
            style={
                {
                    "--happy-device-pixel": `${devicePixel}px`,
                    ...local.style,
                } as CSSProperties
            }
        >
            <header className="happy-sidebar__header" data-happy-desktop-ui="sidebar-header">
                {local.onBack ? (
                    <div className="happy-sidebar__heading" data-happy-desktop-ui="sidebar-heading">
                        <button
                            aria-label={t().common.action.back}
                            className="happy-sidebar__back"
                            data-happy-desktop-ui="sidebar-back"
                            onClick={local.onBack}
                            type="button"
                        >
                            <Icon name="chevron-right" size={16} />
                        </button>
                        <span
                            className="happy-sidebar__title happy-sidebar__title--back"
                            data-happy-desktop-ui="sidebar-title"
                        >
                            {local.title}
                        </span>
                    </div>
                ) : (
                    <div className="happy-sidebar__heading" data-happy-desktop-ui="sidebar-heading">
                        {local.brand ? (
                            <img
                                alt={BRAND_NAME}
                                aria-label={BRAND_NAME}
                                className="happy-wordmark happy-sidebar__brand-logo"
                                data-happy-desktop-ui="sidebar-brand-logo"
                                draggable={false}
                                src={happyWordmarkLightUrl}
                            />
                        ) : local.title !== undefined ? (
                            <span className="happy-sidebar__title-row">
                                <span
                                    className="happy-sidebar__title"
                                    data-happy-desktop-ui="sidebar-title"
                                >
                                    {local.title}
                                </span>
                                {local.titleChevron === false ? null : (
                                    <span
                                        className="happy-sidebar__title-chevron"
                                        aria-hidden="true"
                                    >
                                        <Icon name="chevron-down" size={14} />
                                    </span>
                                )}
                            </span>
                        ) : null}
                        {local.subtitle ? (
                            <span
                                className="happy-sidebar__subtitle"
                                data-happy-desktop-ui="sidebar-subtitle"
                            >
                                {local.subtitle}
                            </span>
                        ) : null}
                    </div>
                )}
                {local.headerTrailing ? (
                    <div
                        className="happy-sidebar__header-trailing"
                        data-happy-desktop-ui="sidebar-header-trailing"
                    >
                        {local.headerTrailing}
                    </div>
                ) : null}
                {local.headerAction?.menu ? (
                    <MenuButton
                        align="start"
                        className="happy-sidebar__header-menu"
                        data-testid="sidebar-header-menu"
                        disabled={local.headerAction.disabled}
                        icon={local.headerAction.icon}
                        items={local.headerAction.menu}
                        label={local.headerAction.label}
                        onSelect={(id) => local.onHeaderMenuSelect?.(id)}
                        overlay
                    />
                ) : local.headerAction ? (
                    <button
                        aria-label={local.headerAction.label}
                        className="happy-sidebar__header-action"
                        data-happy-desktop-ui="sidebar-header-action"
                        disabled={local.headerAction.disabled}
                        onClick={local.onHeaderAction}
                        title={local.headerAction.label}
                        type="button"
                    >
                        <Icon name={local.headerAction.icon} size={16} />
                    </button>
                ) : null}
            </header>
            {local.headerAccessory ? (
                <div
                    className="happy-sidebar__header-accessory"
                    data-happy-desktop-ui="sidebar-header-accessory"
                >
                    {local.headerAccessory}
                </div>
            ) : null}
            <ScrollArea
                className="happy-sidebar__body"
                data-happy-desktop-ui="sidebar-body"
                data-scrollbar-rows=""
                viewportClassName="happy-sidebar__body-viewport"
                viewportRef={floor.ref}
                overlay={
                    <>
                        <div
                            className="happy-sidebar__active-arrow"
                            data-edge="top"
                            hidden
                            ref={activeArrowUpMount}
                        >
                            <Button
                                aria-label={t().shell.sidebar.scrollToCurrent}
                                iconOnly
                                onClick={activeReveal}
                                size="small"
                                variant="secondary"
                            >
                                <Icon name="arrow-up" size={16} />
                            </Button>
                        </div>
                        <div
                            className="happy-sidebar__active-arrow"
                            data-edge="bottom"
                            hidden
                            ref={activeArrowDownMount}
                        >
                            <Button
                                aria-label={t().shell.sidebar.scrollToCurrent}
                                iconOnly
                                onClick={activeReveal}
                                size="small"
                                variant="secondary"
                            >
                                <Icon name="arrow-down" size={16} />
                            </Button>
                        </div>
                    </>
                }
                viewportProps={{
                    onScroll: (event) => {
                        const scrollTop = event.currentTarget.scrollTop;
                        setScrolled(scrollTop > 0);
                        dragScroll(scrollTop);
                        floor.scroll(event.currentTarget);
                    },
                }}
            >
                <div
                    className="happy-sidebar__body-content"
                    data-happy-desktop-ui="sidebar-body-content"
                    data-dragging={dragPaint?.drag.moved ? "" : undefined}
                    onFocus={
                        local.keyboardNavigation
                            ? (event) => {
                                  const id = event.target.getAttribute("data-item-id");
                                  if (
                                      id !== null &&
                                      ["sidebar-item", "sidebar-split-face"].includes(
                                          event.target.getAttribute("data-happy-desktop-ui") ?? "",
                                      )
                                  )
                                      tabStopFocusSet({ id, activeItemId: local.activeItemId });
                              }
                            : undefined
                    }
                    onKeyDown={local.keyboardNavigation ? keyboardWalk : undefined}
                    ref={previewRoot}
                    onPointerMove={(event) => {
                        if (event.target === event.currentTarget) dragMove(event);
                    }}
                    onPointerUp={(event) => {
                        const current = dragRef.current;
                        if (event.target === event.currentTarget && current)
                            dragEnd(
                                event,
                                local.sections.find((section) => section.id === current.listId)
                                    ?.items ?? [],
                            );
                    }}
                    onPointerCancel={(event) => {
                        if (event.target === event.currentTarget) dragCancel(event);
                    }}
                >
                    <span className="happy-sidebar__carry-host" ref={carryHost} />
                    {/* What else the carried thing may be dropped as, in grey at the
                        right end of the line, laid over the rows. */}
                    <SidebarFade value={pinnedLanding?.options}>
                        {({ left, over, segments, top, width }, fadeShown, gone) => (
                            <div
                                aria-hidden="true"
                                className="happy-sidebar__drop-options"
                                data-happy-desktop-ui="sidebar-drop-options"
                                data-shown={fadeShown ? "" : undefined}
                                onTransitionEnd={(event) => {
                                    if (
                                        event.target === event.currentTarget &&
                                        event.propertyName === "opacity"
                                    )
                                        gone();
                                }}
                                style={{
                                    gap: DROP_OPTION_GAP,
                                    height: DROP_OPTION_HEIGHT,
                                    left,
                                    top,
                                    width,
                                }}
                            >
                                {segments.map((segment, index) => (
                                    <span
                                        className="happy-sidebar__drop-option"
                                        data-happy-desktop-ui="sidebar-drop-option"
                                        data-over={over === index ? "" : undefined}
                                        data-segment-id={segment.id}
                                        data-shape={segment.shape}
                                        key={segment.id}
                                        style={{ width: DROP_OPTION_WIDTHS[segment.shape] }}
                                    >
                                        <span className="happy-sidebar__drop-option-face">
                                            {segment.apart ? <Icon name="plus" size={12} /> : null}
                                        </span>
                                        {segment.shape === "avatar" ? (
                                            <span className="happy-sidebar__drop-option-name" />
                                        ) : null}
                                    </span>
                                ))}
                            </div>
                        )}
                    </SidebarFade>
                    {/* Outlines the target where it stands; nothing moves until the drop. */}
                    <SidebarFade value={joinTargeted}>
                        {(target, fadeShown, gone) => (
                            <span
                                aria-hidden="true"
                                className="happy-sidebar__join-target"
                                data-happy-desktop-ui="sidebar-join-target"
                                data-shown={fadeShown ? "" : undefined}
                                data-side={target.side}
                                onTransitionEnd={(event) => {
                                    if (event.propertyName === "opacity") gone();
                                }}
                                style={{
                                    translate: shiftText(target.top),
                                    height: target.bottom - target.top,
                                }}
                            />
                        )}
                    </SidebarFade>
                    {/* One lies between rows, the other stands between tiles: turning
                        from one to the other, they fade across. */}
                    {[false, true].map((upright) => (
                        <SidebarFade
                            key={String(upright)}
                            value={
                                (dropLine?.height !== undefined) === upright ? dropLine : undefined
                            }
                        >
                            {(line, fadeShown, gone) => (
                                <span
                                    aria-hidden="true"
                                    className="happy-sidebar__drop-line"
                                    data-happy-desktop-ui="sidebar-drop-line"
                                    data-over-section={line.section ? "" : undefined}
                                    data-shown={fadeShown ? "" : undefined}
                                    onTransitionEnd={(event) => {
                                        if (event.propertyName === "opacity") gone();
                                    }}
                                    style={{
                                        height: line.height,
                                        left: line.left,
                                        right: line.right,
                                        translate: shiftText(line.top),
                                    }}
                                />
                            )}
                        </SidebarFade>
                    ))}
                    {local.bodyLeading ? (
                        <div
                            className="happy-sidebar__body-leading"
                            data-happy-desktop-ui="sidebar-body-leading"
                        >
                            {local.bodyLeading}
                        </div>
                    ) : null}
                    {local.searchField ? (
                        <div
                            className="happy-sidebar__search"
                            data-happy-desktop-ui="sidebar-search"
                        >
                            {local.searchField.onOpen ? (
                                <SidebarSearchLauncher
                                    onOpen={local.searchField.onOpen}
                                    placeholder={local.searchField.placeholder}
                                    {...((local.searchField.shortcut?.caps ??
                                    local.searchField.shortcutCaps)
                                        ? {
                                              shortcutCaps:
                                                  local.searchField.shortcut?.caps ??
                                                  local.searchField.shortcutCaps,
                                          }
                                        : {})}
                                />
                            ) : (
                                <SidebarSearchField
                                    activeDescendant={
                                        searching && searchChoices > 0
                                            ? `${searchResultsId}-${String(searchAt)}`
                                            : undefined
                                    }
                                    inputRef={searchInput}
                                    onChange={(value) => {
                                        setSearchQuery(value);
                                        setSearchHighlight(0);
                                        searchArrowRefresh();
                                    }}
                                    onKeyDown={searchKeyDown}
                                    placeholder={local.searchField.placeholder}
                                    resultsId={searchResultsId}
                                    shortcutCaps={
                                        local.searchField.shortcut?.caps ??
                                        local.searchField.shortcutCaps
                                    }
                                    value={searchQuery}
                                />
                            )}
                            {local.searchField.shortcut ? (
                                <WindowShortcuts
                                    actions={[
                                        {
                                            run:
                                                local.searchField.onOpen ??
                                                (() => {
                                                    searchInput.current?.focus();
                                                    searchInput.current?.select();
                                                }),
                                            shortcut: local.searchField.shortcut,
                                        },
                                    ]}
                                />
                            ) : null}
                        </div>
                    ) : local.searchRow ? (
                        <Tooltip
                            align="start"
                            className="happy-sidebar__search-tooltip"
                            label={local.searchRow.label}
                            placement="bottom"
                            shortcut={local.searchRow.shortcut}
                        >
                            <SidebarRow
                                active={false}
                                className="happy-sidebar__compose"
                                item={{
                                    icon: "search",
                                    id: "search",
                                    kind: "action",
                                    label: local.searchRow.label,
                                }}
                                onSelect={local.searchRow.onOpen}
                                shortcut={local.searchRow.shortcut}
                                shortcutActive={local.searchRow.shortcut !== undefined}
                                shortcutAlwaysVisible={local.searchRow.shortcut !== undefined}
                            />
                        </Tooltip>
                    ) : null}
                    {searching ? (
                        <div
                            aria-label={t().shell.sidebar.searchResults}
                            className="happy-sidebar__search-results"
                            data-happy-desktop-ui="sidebar-search-results"
                            id={searchResultsId}
                            role="listbox"
                        >
                            {searchResults.map((item, index) => (
                                <div
                                    aria-selected={index === searchAt}
                                    id={`${searchResultsId}-${String(index)}`}
                                    key={item.id}
                                    role="option"
                                    tabIndex={-1}
                                    // The field keeps focus while a result is pointed at.
                                    onMouseDown={(event) => event.preventDefault()}
                                    onMouseEnter={() => setSearchHighlight(index)}
                                >
                                    <SidebarRow
                                        active={index === searchAt}
                                        item={{
                                            ...item,
                                            action: undefined,
                                            secondaryAction: undefined,
                                            collapsed: undefined,
                                        }}
                                        onSelect={() => searchChoose(index)}
                                    />
                                </div>
                            ))}
                            {searchEverywhere ? (
                                <div
                                    aria-selected={searchAt === searchResults.length}
                                    id={`${searchResultsId}-${String(searchResults.length)}`}
                                    role="option"
                                    tabIndex={-1}
                                    onMouseDown={(event) => event.preventDefault()}
                                    onMouseEnter={() => setSearchHighlight(searchResults.length)}
                                >
                                    <SidebarRow
                                        active={searchAt === searchResults.length}
                                        className="happy-sidebar__compose"
                                        item={{
                                            icon: "search",
                                            id: "search-everywhere",
                                            kind: "action",
                                            label: t().shell.sidebar.searchEverywhere({
                                                query: searchQuery.trim(),
                                            }),
                                        }}
                                        onSelect={() => searchChoose(searchResults.length)}
                                    />
                                </div>
                            ) : null}
                            {searchChoices === 0 ? (
                                <div
                                    className="happy-sidebar__search-empty"
                                    data-happy-desktop-ui="sidebar-search-empty"
                                >
                                    {t().shell.sidebar.noMatches}
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                    {/* While a search is on, the rows stay mounted but out of
                        sight, so nothing loses its place, focus or measurements. */}
                    <div
                        className="happy-sidebar__browse"
                        data-happy-desktop-ui="sidebar-browse"
                        // Sections and rows are reordered around widgets' running pages.
                        ref={frameMovesKeep}
                        hidden={searching}
                    >
                        {local.onCompose && !composePlaced ? composeRowElement : null}
                        {actions.length > 0 ? (
                            /* The pinned rows are wrapped rather than left loose in
                           the body, because a drag measures the rows laid out
                           beside the one it started on: sharing a parent with the
                           compose row and every section would have it measuring
                           the whole sidebar. */
                            <div
                                className={[
                                    "happy-sidebar__actions",
                                    actionsTree ? "happy-sidebar__tree" : undefined,
                                ]
                                    .filter(Boolean)
                                    .join(" ")}
                                data-happy-desktop-ui="sidebar-actions"
                                data-reordering={dragOf(ACTIONS_LIST)?.moved ? "" : undefined}
                            >
                                {actionRows.map(({ foldable, folded, item: action }, index) => {
                                    const drag = dragOf(ACTIONS_LIST);
                                    const dragging = drag?.moved === true;
                                    return (
                                        <SidebarRow
                                            active={local.activeItemId === action.id}
                                            folded={folded}
                                            foldControlPlacement={local.foldControlPlacement}
                                            // A nested row is drawn as a section's is.
                                            className={
                                                (action.depth ?? 0) > 0
                                                    ? undefined
                                                    : "happy-sidebar__compose"
                                            }
                                            dragging={
                                                (dragging &&
                                                    drag.from === unitIndexOf(drag, index)) ||
                                                rowKey(ACTIONS_LIST, action.id) === dropped?.key
                                            }
                                            grabbed={
                                                dragging && drag.from === unitIndexOf(drag, index)
                                            }
                                            item={action}
                                            key={action.id}
                                            nodeRef={(node) => {
                                                const key = rowKey(ACTIONS_LIST, action.id);
                                                if (node) rowNodes.set(key, node);
                                                else rowNodes.delete(key);
                                            }}
                                            onContextMenu={openItemMenu}
                                            onCollapseToggle={
                                                local.onItemCollapseToggle && foldable
                                                    ? () => local.onItemCollapseToggle?.(action.id)
                                                    : undefined
                                            }
                                            onKeyDown={
                                                local.onActionReorder
                                                    ? (event) =>
                                                          moveByKey(
                                                              event,
                                                              ACTIONS_LIST,
                                                              actions,
                                                              index,
                                                          )
                                                    : undefined
                                            }
                                            onPointerDown={
                                                local.onActionReorder
                                                    ? (event) =>
                                                          dragStart(
                                                              event,
                                                              ACTIONS_LIST,
                                                              actions,
                                                              index,
                                                          )
                                                    : undefined
                                            }
                                            onPointerCancel={
                                                local.onActionReorder ? dragCancel : undefined
                                            }
                                            onPointerMove={
                                                local.onActionReorder ? dragMove : undefined
                                            }
                                            onPointerUp={
                                                local.onActionReorder
                                                    ? (event) => dragEnd(event, actions)
                                                    : undefined
                                            }
                                            onSelect={(id) => {
                                                if (dragClick.current) {
                                                    dragClick.current = false;
                                                    return;
                                                }
                                                local.onItemSelect(id);
                                            }}
                                            reorderable={local.onActionReorder !== undefined}
                                            shift={rowDragShift(drag, index) || undefined}
                                        />
                                    );
                                })}
                            </div>
                        ) : null}
                        {local.bodyAccessory ? (
                            <div
                                className="happy-sidebar__body-accessory"
                                data-happy-desktop-ui="sidebar-body-accessory"
                            >
                                {local.bodyAccessory}
                            </div>
                        ) : null}
                        {sections.flatMap((section) => {
                            // The rows as they stand on screen. Everything below —
                            // the tree elbows, a drag's units, a keyboard move —
                            // is stated against these rather than against the rows
                            // the caller gave, so a row folded away can neither be
                            // dragged past nor counted as a neighbour of anything.
                            const shown = section.collapsed
                                ? []
                                : sectionRows(section, local.activeItemId);
                            const tailCount = section.tail
                                ? Math.max(
                                      0,
                                      rootCount(visibleRows(section.items)) -
                                          (section.tail.expanded
                                              ? section.tail.visibleCount
                                              : rootCount(shown)),
                                  )
                                : 0;
                            const shownItems = shown.map((row) => row.item);
                            const cards = cardPlacesOf(shownItems);
                            const sectionDrag = sectionDragOf(section.id, shownItems);
                            // The lift belongs to the live gesture while there is one
                            // — from the moment a row is touched, so the shadow has a
                            // node to come up in — and to the fading remains of the
                            // last one after that. It is one element either way, so
                            // the same node carries the shadow in and back out again.
                            const sectionLift = sectionDrag ?? liftFadeOf(section.id);
                            // Who paints the lift in this tree. The surface owns it
                            // for the whole of a carried move, including the travel
                            // after the shadow has gone out: a row that took its own
                            // lift back at that point would light up again once, on
                            // its way to a place it is already nearly standing in.
                            const surfaceLift =
                                sectionLift !== undefined ||
                                (dropped?.carried === true && dropped.listId === section.id);
                            const carriedItemIds =
                                sectionDrag?.moved === true
                                    ? sectionDrag.units[sectionDrag.from]!.map(
                                          (index) => shownItems[index]!.id,
                                      )
                                    : dropped?.carried === true && dropped.listId === section.id
                                      ? dropped.itemIds
                                      : [];
                            // A section with nothing to show draws nothing: no
                            // placeholder and no gap. It stays mounted, empty, so a
                            // carried row can still be dropped into it.
                            const empty =
                                section.items.length === 0 &&
                                !section.label &&
                                !section.headingOnly &&
                                !section.emptyAction &&
                                !section.empty &&
                                !section.tail &&
                                !section.context &&
                                !section.recentFocus &&
                                section.error === undefined;
                            const sectionElement = (
                                <section
                                    className="happy-sidebar__section"
                                    key={section.id}
                                    data-empty={empty ? "" : undefined}
                                    data-grid={sectionIsGrid(section) ? "" : undefined}
                                    data-happy-desktop-ui="sidebar-section"
                                    data-reordering={sectionDrag?.moved ? "" : undefined}
                                    data-carrying={
                                        sectionDrag?.moved ||
                                        (dropped?.carried && dropped.listId === section.id)
                                            ? ""
                                            : undefined
                                    }
                                    data-section-id={section.id}
                                    data-lifted={
                                        sectionCarry?.moved && sectionCarry.id === section.id
                                            ? ""
                                            : undefined
                                    }
                                    style={
                                        sectionCarry?.moved && sectionCarry.id === section.id
                                            ? {
                                                  transform: `translateY(${String(sectionCarry.deltaY)}px)`,
                                              }
                                            : undefined
                                    }
                                >
                                    {section.movable && local.onSectionReorder && !empty ? (
                                        /* In the gap above the section, taking no room. */
                                        <div
                                            aria-hidden="true"
                                            className="happy-sidebar__section-handle-anchor"
                                        >
                                            <div
                                                className="happy-sidebar__section-handle"
                                                data-happy-desktop-ui="sidebar-section-handle"
                                                data-held={
                                                    sectionCarry?.id === section.id ? "" : undefined
                                                }
                                                onPointerCancel={(event) =>
                                                    sectionCarryEnd(event, false)
                                                }
                                                onPointerDown={(event) =>
                                                    sectionCarryStart(section.id, event)
                                                }
                                                onPointerMove={sectionCarryMove}
                                                onPointerUp={(event) =>
                                                    sectionCarryEnd(event, true)
                                                }
                                                title={t().shell.sidebar.sectionMove}
                                            >
                                                <span className="happy-sidebar__section-handle-bar" />
                                                <span className="happy-sidebar__section-handle-title">
                                                    {section.movable.title}
                                                </span>
                                            </div>
                                        </div>
                                    ) : null}
                                    {section.label && local.foldControlPlacement === "trailing" ? (
                                        /* The heading in the rows' lanes: its name and what
                                       is waiting inside, then its controls with the fold
                                       last, on the column every row's chevron uses. Both
                                       controls only show while the pointer is on it. */
                                        <div
                                            className="happy-sidebar__section-head"
                                            data-happy-desktop-ui="sidebar-section-head"
                                            data-lanes=""
                                            data-collapsed={section.collapsed ? "" : undefined}
                                        >
                                            <button
                                                className="happy-sidebar__section-disclosure"
                                                data-happy-desktop-ui="sidebar-section-disclosure"
                                                aria-expanded={
                                                    section.collapsed === undefined
                                                        ? undefined
                                                        : !section.collapsed
                                                }
                                                aria-label={
                                                    section.collapsed === undefined
                                                        ? undefined
                                                        : (section.collapsed
                                                              ? t().shell.sidebar.expand
                                                              : t().shell.sidebar.collapse)({
                                                              name: section.label,
                                                          })
                                                }
                                                disabled={section.collapsed === undefined}
                                                onClick={() =>
                                                    local.onSectionCollapseToggle?.(section.id)
                                                }
                                                type="button"
                                            >
                                                <span
                                                    className="happy-sidebar__section-label"
                                                    data-happy-desktop-ui="sidebar-section-label"
                                                >
                                                    {section.label}
                                                </span>
                                                {section.attentionCount ? (
                                                    <span
                                                        className="happy-sidebar__section-attention"
                                                        aria-label={t().shell.sidebar.waitingOnYou({
                                                            count: section.attentionCount,
                                                        })}
                                                        data-happy-desktop-ui="sidebar-section-attention"
                                                        role="status"
                                                    >
                                                        <Icon name="question" size={12} />
                                                        {section.attentionCount}
                                                    </span>
                                                ) : null}
                                            </button>
                                            <span
                                                className="happy-sidebar__section-actions"
                                                data-happy-desktop-ui="sidebar-section-actions"
                                                style={{ columnGap: SIDEBAR_CONTROL_GAP }}
                                            >
                                                <SidebarSectionActions
                                                    onAction={(sectionId, source) =>
                                                        local.onSectionAction?.(sectionId, source)
                                                    }
                                                    onMenu={(source, items, x, y) =>
                                                        sectionMenuOpen(
                                                            section,
                                                            source,
                                                            items,
                                                            x,
                                                            y,
                                                        )
                                                    }
                                                    section={section}
                                                />
                                                {section.collapsed !== undefined ? (
                                                    // The heading itself is the disclosure for
                                                    // the keyboard; this is its pointer target.
                                                    <button
                                                        aria-hidden="true"
                                                        className="happy-sidebar__section-action"
                                                        data-happy-desktop-ui="sidebar-section-fold"
                                                        data-reveal="always"
                                                        onClick={() =>
                                                            local.onSectionCollapseToggle?.(
                                                                section.id,
                                                            )
                                                        }
                                                        tabIndex={-1}
                                                        type="button"
                                                    >
                                                        <Icon
                                                            name={
                                                                section.collapsed
                                                                    ? "chevron-right"
                                                                    : "chevron-down"
                                                            }
                                                            size={12}
                                                        />
                                                    </button>
                                                ) : null}
                                            </span>
                                        </div>
                                    ) : section.label ? (
                                        <div
                                            className="happy-sidebar__section-head"
                                            data-happy-desktop-ui="sidebar-section-head"
                                            data-collapsed={section.collapsed ? "" : undefined}
                                        >
                                            {section.headingDisclosure ? (
                                                <button
                                                    className="happy-sidebar__section-disclosure"
                                                    data-happy-desktop-ui="sidebar-section-disclosure"
                                                    aria-expanded={!section.collapsed}
                                                    aria-label={(section.collapsed
                                                        ? t().shell.sidebar.expand
                                                        : t().shell.sidebar.collapse)({
                                                        name: section.label,
                                                    })}
                                                    onClick={() =>
                                                        local.onSectionCollapseToggle?.(section.id)
                                                    }
                                                    type="button"
                                                >
                                                    <span
                                                        className="happy-sidebar__section-label"
                                                        data-happy-desktop-ui="sidebar-section-label"
                                                    >
                                                        {section.label}
                                                    </span>
                                                    <span
                                                        className="happy-sidebar__section-fold"
                                                        aria-hidden="true"
                                                    >
                                                        <Icon
                                                            name={
                                                                section.collapsed
                                                                    ? "chevron-right"
                                                                    : "chevron-down"
                                                            }
                                                            size={12}
                                                        />
                                                    </span>
                                                </button>
                                            ) : (
                                                <span
                                                    className="happy-sidebar__section-label"
                                                    data-happy-desktop-ui="sidebar-section-label"
                                                >
                                                    {section.label}
                                                </span>
                                            )}
                                            {section.voiceFocus ? (
                                                <span
                                                    aria-label={t().shell.sidebar.voiceFocusInside}
                                                    className="happy-sidebar__section-voice"
                                                    data-happy-desktop-ui="sidebar-section-voice"
                                                    role="img"
                                                >
                                                    <Icon name="mic" size={12} />
                                                </span>
                                            ) : null}
                                            {section.headingDisclosure || section.attentionCount ? (
                                                <span className="happy-sidebar__section-trailing">
                                                    <span className="happy-sidebar__section-marks">
                                                        <span
                                                            className="happy-sidebar__section-attention"
                                                            aria-label={
                                                                section.attentionCount
                                                                    ? t().shell.sidebar.waitingOnYou(
                                                                          {
                                                                              count: section.attentionCount,
                                                                          },
                                                                      )
                                                                    : undefined
                                                            }
                                                            aria-hidden={!section.attentionCount}
                                                            role={
                                                                section.attentionCount
                                                                    ? "status"
                                                                    : undefined
                                                            }
                                                            style={{
                                                                visibility: section.attentionCount
                                                                    ? "visible"
                                                                    : "hidden",
                                                            }}
                                                        >
                                                            <Icon name="question" size={12} />
                                                            {section.attentionCount ?? 0}
                                                        </span>
                                                    </span>
                                                </span>
                                            ) : null}
                                            {!section.headingDisclosure &&
                                            section.collapsed !== undefined ? (
                                                <button
                                                    aria-expanded={!section.collapsed}
                                                    aria-label={(section.collapsed
                                                        ? t().shell.sidebar.expand
                                                        : t().shell.sidebar.collapse)({
                                                        name: section.label,
                                                    })}
                                                    className="happy-sidebar__section-fold"
                                                    onClick={() =>
                                                        local.onSectionCollapseToggle?.(section.id)
                                                    }
                                                    type="button"
                                                >
                                                    <Icon
                                                        name={
                                                            section.collapsed
                                                                ? "chevron-right"
                                                                : "chevron-down"
                                                        }
                                                        size={12}
                                                    />
                                                </button>
                                            ) : null}
                                            {section.action || section.secondaryAction ? (
                                                // The controls share one lane, a row's
                                                // control gap apart, and the lane rather
                                                // than either control hangs into the padding.
                                                <span
                                                    className="happy-sidebar__section-actions"
                                                    data-happy-desktop-ui="sidebar-section-actions"
                                                    style={{ columnGap: SIDEBAR_CONTROL_GAP }}
                                                >
                                                    <SidebarSectionActions
                                                        onAction={(sectionId, source) =>
                                                            local.onSectionAction?.(
                                                                sectionId,
                                                                source,
                                                            )
                                                        }
                                                        onMenu={(source, items, x, y) =>
                                                            sectionMenuOpen(
                                                                section,
                                                                source,
                                                                items,
                                                                x,
                                                                y,
                                                            )
                                                        }
                                                        section={section}
                                                    />
                                                </span>
                                            ) : null}
                                        </div>
                                    ) : null}
                                    {section.context ? (
                                        <SidebarSectionContext text={section.context} />
                                    ) : null}
                                    {section.recentFocus ? (
                                        <SidebarSectionContext
                                            text={section.recentFocus}
                                            reserveTwoLines
                                        />
                                    ) : null}
                                    {section.error !== undefined ? (
                                        <p
                                            className="happy-sidebar__section-error"
                                            data-happy-desktop-ui="sidebar-section-error"
                                            role="status"
                                        >
                                            {section.error}
                                        </p>
                                    ) : null}
                                    {!section.headingOnly &&
                                    !section.collapsed &&
                                    sectionIsGrid(section) ? (
                                        <SidebarIconGrid
                                            activeItemId={local.activeItemId}
                                            large={section.layout === "avatars"}
                                            items={section.items}
                                            onContextMenu={openItemMenu}
                                            onReorder={
                                                local.onItemReorder
                                                    ? (move) =>
                                                          local.onItemReorder?.(section.id, move)
                                                    : undefined
                                            }
                                            {...(local.onItemReorder && local.itemDragAcrossSections
                                                ? {
                                                      onCarry: tileCarry,
                                                      onCarryEnd: tileCarryEnd,
                                                  }
                                                : {})}
                                            onSelect={local.onItemSelect}
                                            {...(renaming &&
                                            section.items.some((item) => item.id === renaming.id)
                                                ? {
                                                      rename: {
                                                          ...renaming,
                                                          onCancel: () => setRenaming(undefined),
                                                          onSubmit: (name: string) => {
                                                              const item = section.items.find(
                                                                  (entry) =>
                                                                      entry.id === renaming.id,
                                                              );
                                                              setRenaming(undefined);
                                                              if (item)
                                                                  local.itemRename?.onSubmit(
                                                                      item,
                                                                      name,
                                                                  );
                                                          },
                                                      },
                                                  }
                                                : {})}
                                        />
                                    ) : null}
                                    {!section.headingOnly &&
                                    !section.collapsed &&
                                    !sectionIsGrid(section) ? (
                                        <div
                                            className="happy-sidebar__tree"
                                            ref={frameMovesKeep}
                                            data-connector-dragging={
                                                surfaceLift && (!sectionLift || sectionLift.moved)
                                                    ? ""
                                                    : undefined
                                            }
                                            data-happy-desktop-ui="sidebar-tree"
                                        >
                                            {sectionLift ? (
                                                <SidebarDragSurface
                                                    carried={sectionDrag?.moved === true}
                                                    drag={sectionLift}
                                                />
                                            ) : null}
                                            {carriedItemIds.length > 0 ? (
                                                <span
                                                    aria-hidden="true"
                                                    className="happy-sidebar__tree-carried-surface"
                                                    data-happy-desktop-ui="sidebar-tree-carried-surface"
                                                    ref={(node) => {
                                                        if (node)
                                                            carriedSurfaceNodes.set(
                                                                section.id,
                                                                node,
                                                            );
                                                        else carriedSurfaceNodes.delete(section.id);
                                                    }}
                                                />
                                            ) : null}
                                            <SidebarTreeGeometry
                                                carriedItemIds={carriedItemIds}
                                                items={shownItems}
                                            />
                                            {shown.map(({ foldable, folded, item }, index) => {
                                                const reorderable =
                                                    local.onItemReorder !== undefined &&
                                                    item.reorderable !== false;
                                                const drag = sectionDrag;
                                                const dragging = drag?.moved === true;
                                                const shortcut = shortcutByRow.get(
                                                    rowKey(section.id, item.id),
                                                );
                                                // While a drag is live the row's position
                                                // is read from that drag's own units, which
                                                // are the top-level blocks or one row's
                                                // children depending on where it started.
                                                const unitIndex = dragging
                                                    ? unitIndexOf(drag, index)
                                                    : -1;
                                                const key = rowKey(section.id, item.id);
                                                rowTargets.set(key, {
                                                    index,
                                                    item,
                                                    items: shownItems,
                                                    listId: section.id,
                                                });
                                                for (const half of item.halves ?? [])
                                                    rowTargets.set(rowKey(section.id, half.id), {
                                                        index,
                                                        item: half,
                                                        items: shownItems,
                                                        listId: section.id,
                                                    });
                                                const renamed =
                                                    renaming !== undefined &&
                                                    [item, ...(item.halves ?? [])].some(
                                                        (entry) => entry.id === renaming.id,
                                                    );
                                                const held = dragging && unitIndex === drag.from;
                                                return (
                                                    <SidebarListRow
                                                        handlers={rowHandlers}
                                                        rowId={key}
                                                        renameInitialValue={
                                                            renamed
                                                                ? renaming?.initialValue
                                                                : undefined
                                                        }
                                                        {...(item.kind === "split" &&
                                                        (renamed || local.keyboardNavigation)
                                                            ? {
                                                                  halfId: {
                                                                      ...(renamed
                                                                          ? { rename: renaming!.id }
                                                                          : {}),
                                                                      ...(tabStop === undefined
                                                                          ? {}
                                                                          : { tabStop }),
                                                                  },
                                                              }
                                                            : {})}
                                                        canAction={
                                                            local.onItemAction !== undefined &&
                                                            (item.action !== undefined ||
                                                                item.halves !== undefined)
                                                        }
                                                        canCollapse={
                                                            local.onItemCollapseToggle !==
                                                                undefined &&
                                                            foldable &&
                                                            (item.kind === "section" ||
                                                                local.itemFoldControls !== false)
                                                        }
                                                        expandable={
                                                            foldable && item.collapsed !== undefined
                                                        }
                                                        folded={folded}
                                                        cardPlace={cards[index]?.place}
                                                        cardRows={cards[index]?.rows}
                                                        cardTint={cards[index]?.tint}
                                                        canRename={local.itemRename !== undefined}
                                                        tabStop={
                                                            local.keyboardNavigation
                                                                ? item.id === tabStop
                                                                : undefined
                                                        }
                                                        canSecondaryAction={
                                                            local.onItemSecondaryAction !==
                                                                undefined &&
                                                            item.secondaryAction !== undefined
                                                        }
                                                        active={item.id === local.activeItemId}
                                                        activityPlacement={local.activityPlacement}
                                                        foldControlPlacement={
                                                            local.foldControlPlacement
                                                        }
                                                        dragging={
                                                            held ||
                                                            (dropped?.listId === section.id &&
                                                                (dropped.carried
                                                                    ? dropped.itemIds.includes(
                                                                          item.id,
                                                                      )
                                                                    : key === dropped.key))
                                                        }
                                                        grabbed={held}
                                                        key={item.id}
                                                        item={item}
                                                        {...(item.kind === "widget" &&
                                                        local.itemCard
                                                            ? { card: local.itemCard }
                                                            : {})}
                                                        reorderable={reorderable}
                                                        shortcutActive={
                                                            item.shortcut !== undefined ||
                                                            numberShortcuts
                                                        }
                                                        shortcut={item.shortcut ?? shortcut}
                                                        shortcutAlwaysVisible={
                                                            item.shortcut !== undefined
                                                        }
                                                        // Absent, not 0, for a row the drag has
                                                        // not passed, so taking hold of
                                                        // one row draws no other.
                                                        shift={
                                                            rowDragShift(drag, index) || undefined
                                                        }
                                                    />
                                                );
                                            })}
                                        </div>
                                    ) : null}
                                    {!section.headingOnly &&
                                    !section.collapsed &&
                                    section.tail &&
                                    tailCount > 0 ? (
                                        <SidebarSectionTail
                                            expanded={section.tail.expanded}
                                            hiddenCount={tailCount}
                                            sectionLabel={section.label ?? section.id}
                                            onToggle={() => local.onSectionTailToggle?.(section.id)}
                                        />
                                    ) : null}
                                    {!section.headingOnly &&
                                    !section.collapsed &&
                                    section.items.length === 0 &&
                                    section.emptyAction ? (
                                        <SidebarRow
                                            active={false}
                                            className="happy-sidebar__create"
                                            disabled={section.emptyAction.disabled}
                                            item={{
                                                icon: section.emptyAction.icon ?? "plus",
                                                id: "empty",
                                                kind: "action",
                                                label: section.emptyAction.label,
                                            }}
                                            onSelect={() =>
                                                local.onSectionAction?.(section.id, "empty")
                                            }
                                        />
                                    ) : null}
                                    {!section.headingOnly &&
                                    !section.collapsed &&
                                    (section.items.length === 0 ? section.empty : undefined)
                                        ? ((empty) => (
                                              <div
                                                  className="happy-sidebar__empty"
                                                  data-happy-desktop-ui="sidebar-section-empty"
                                              >
                                                  <span
                                                      className="happy-sidebar__empty-description"
                                                      data-happy-desktop-ui="sidebar-section-empty-description"
                                                  >
                                                      {empty.description}
                                                  </span>
                                                  {empty.actionLabel === undefined ? null : (
                                                      <Button
                                                          className="happy-sidebar__empty-action"
                                                          onClick={() =>
                                                              local.onSectionAction?.(
                                                                  section.id,
                                                                  "empty",
                                                              )
                                                          }
                                                          size="small"
                                                          variant="ghost"
                                                      >
                                                          {empty.actionLabel}
                                                      </Button>
                                                  )}
                                              </div>
                                          ))(
                                              (section.items.length === 0
                                                  ? section.empty
                                                  : undefined)!,
                                          )
                                        : null}
                                </section>
                            );
                            const before =
                                composePlaced && section.id === local.composeBeforeSectionId
                                    ? [
                                          <div
                                              aria-hidden="true"
                                              className="happy-sidebar__compose-divider"
                                              data-happy-desktop-ui="sidebar-compose-divider"
                                              key="compose-divider"
                                          />,
                                          <div
                                              className="happy-sidebar__compose-slot"
                                              key="compose-slot"
                                          >
                                              {composeRowElement}
                                          </div>,
                                      ]
                                    : [];
                            return section.id === local.createRow?.afterSectionId
                                ? [...before, sectionElement, createRowElement]
                                : [...before, sectionElement];
                        })}
                    </div>
                </div>
            </ScrollArea>
            {/* A row moved by keyboard travels without the reader's caret leaving
                it, so where it has landed is said out loud here. Both regions
                are always mounted, because one that arrives with its own text is
                a region a screen reader may never have been watching. */}
            {announcements.map((text, slot) => (
                <span
                    aria-live="polite"
                    className="happy-sidebar__announcement"
                    data-happy-desktop-ui="sidebar-announcement"
                    key={slot === 0 ? "first" : "second"}
                    role="status"
                >
                    {text}
                </span>
            ))}
            {local.bottomSection ? (
                <section
                    className="happy-sidebar__bottom-section"
                    data-happy-desktop-ui="sidebar-bottom-section"
                    data-section-id={local.bottomSection.id}
                >
                    <SidebarRow
                        active={false}
                        item={{
                            id: local.bottomSection.id,
                            label: local.bottomSection.label,
                            kind: "folder",
                            count: local.bottomSection.items.length,
                            collapsed: local.bottomSection.collapsed,
                        }}
                        onSelect={() => local.onSectionCollapseToggle?.(local.bottomSection!.id)}
                        onCollapseToggle={() =>
                            local.onSectionCollapseToggle?.(local.bottomSection!.id)
                        }
                        foldControlPlacement={local.foldControlPlacement}
                    />
                    {!local.bottomSection.collapsed ? (
                        <ScrollArea className="happy-sidebar__bottom-content">
                            <div className="happy-sidebar__tree">
                                {local.bottomSection.items.map((item) => (
                                    <SidebarRow
                                        key={item.id}
                                        item={item}
                                        active={local.activeItemId === item.id}
                                        onContextMenu={openItemMenu}
                                        onSelect={local.onItemSelect}
                                    />
                                ))}
                            </div>
                        </ScrollArea>
                    ) : null}
                </section>
            ) : null}
            {/* One footer: the strip of spaces and the window's own controls
                share its row rather than stacking two bars. */}
            {local.spaceBar || local.footer ? (
                <footer
                    className="happy-sidebar__footer"
                    data-happy-desktop-ui="sidebar-footer"
                    data-spaces={local.spaceBar ? "" : undefined}
                >
                    {local.spaceBar ? (
                        <div
                            className="happy-sidebar__space-bar"
                            data-happy-desktop-ui="sidebar-space-bar-slot"
                        >
                            {local.spaceBar}
                        </div>
                    ) : null}
                    {local.footer && local.spaceBar ? (
                        <div className="happy-sidebar__footer-controls">{local.footer}</div>
                    ) : (
                        local.footer
                    )}
                </footer>
            ) : null}
            {itemMenu ? (
                <div
                    className="happy-sidebar__item-menu"
                    data-happy-desktop-ui="sidebar-item-menu"
                    ref={menuRoot}
                    style={{ left: itemMenu.left ?? itemMenu.x, top: itemMenu.top ?? itemMenu.y }}
                >
                    <Menu
                        // The create row's entries are read live, so one that
                        // becomes unavailable while the menu is open says so.
                        items={
                            itemMenu.target.kind === "create" && local.createRow
                                ? [...local.createRow.items]
                                : itemMenu.items
                        }
                        onSelect={(actionId) => {
                            const target = itemMenu.target;
                            try {
                                if (
                                    target.kind === "item" &&
                                    actionId === local.itemRename?.actionId
                                ) {
                                    renameStart(target.item);
                                    return;
                                }
                                if (target.kind === "create") local.createRow?.onSelect(actionId);
                                else if (target.kind === "item")
                                    local.onItemMenuSelect?.(target.item, actionId, {
                                        x: itemMenu.x,
                                        y: itemMenu.y,
                                    });
                                else
                                    local.onSectionMenuSelect?.(
                                        target.sectionId,
                                        target.source,
                                        actionId,
                                    );
                            } finally {
                                setItemMenu(undefined);
                            }
                        }}
                        width={SIDEBAR_MENU_WIDTH}
                    />
                </div>
            ) : null}
        </nav>
    );
    return <SidebarSpinnerSight value={spinnerSight.node}>{sidebar}</SidebarSpinnerSight>;
}
