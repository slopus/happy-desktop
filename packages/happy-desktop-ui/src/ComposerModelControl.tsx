import {
    Fragment,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent as ReactMouseEvent,
    type PointerEvent as ReactPointerEvent,
    type WheelEvent as ReactWheelEvent,
} from "react";
import { flushSync } from "react-dom";
import { Button } from "./Button";
import { ContextMenu } from "./ContextMenu";
import { Icon } from "./Icon";
import type { MenuItem } from "./Menu";
import { ScrollArea } from "./Scrollbar";
import { Tooltip } from "./Tooltip";
import { UsageRing, usageRingTone } from "./UsageRing";
import { Octicon } from "./vectorIcons/VectorIcon";
import { formatDate, formatPercent, formatTime, t } from "happy-desktop-i18n";

export type ComposerModelEffort = {
    id: string;
    label: string;
    /** A shorter name where space is tight, such as "Extra" for Extra High in a quick pick. */
    shortLabel?: string;
};
export type ComposerModelChoice = {
    id: string;
    label: string;
    /** Every effort the model supports, least to most. Empty shows no effort. */
    efforts: readonly ComposerModelEffort[];
    /** The effort the model starts on when picked without one. */
    effort?: string;
    /**
     * The account offers it at Ultrafast, marked beside its name in the model
     * list only: quick picks and the pill name it bare.
     */
    ultrafast?: boolean;
    disabled?: boolean;
};
export type ComposerModelUsageWindow = {
    /** Short window name, such as "Week" or "Session". */
    label: string;
    /** The share already spent, 0–100. The picker shows what is left. */
    usedPercent: number;
    /**
     * Already-formatted local reset moment, such as "resets 4:10 PM", or
     * "reset 4:10 PM" once it has passed.
     */
    resets?: string;
    /**
     * When the service last reported this window, in milliseconds. A window
     * much older than the rest of the account's reading says when it is from.
     */
    capturedAt?: number;
    /** The account cannot be used until this window starts over. */
    blocking?: boolean;
    /**
     * The window has started over since it was read, so `usedPercent` is from
     * the window before and says nothing about what is left now.
     */
    lapsed?: boolean;
};
/**
 * Why an account that spent its limit cannot be counted on. It is `blocked`
 * until `resets`, such as "3:05 PM", when the service says. Once that moment
 * has passed with no reading since, it is `unconfirmed`: the service has not
 * yet said the account is usable again, and `reset` says when it should have.
 */
export type ComposerModelAccountLimit =
    | { state: "blocked"; resets?: string }
    | { state: "unconfirmed"; reset: string };
export type ComposerModelAccountUsage = {
    /** The weekly window, the one each account's row shows. Absent when the service has not reported it. */
    week?: ComposerModelUsageWindow;
    /** The short session window, such as five hours, shown beneath the week. */
    session?: ComposerModelUsageWindow;
    /** When the account was last read successfully, in milliseconds. */
    updatedAt?: number;
    /** The account is being read now. */
    refreshing?: boolean;
    /** Why the last read failed; whatever the windows show is from an earlier one. */
    refreshError?: string;
    /** The account has spent its limit, and whether that still holds. */
    limit?: ComposerModelAccountLimit;
    /** The service asked not to be read again before this moment, in milliseconds. */
    retryAt?: number;
    /** The account's sign-in is missing or was refused, so nothing can be sent to it. */
    signedOut?: boolean;
    /** The account is switched off, so nothing is sent to it until it is switched back on. */
    paused?: boolean;
    /**
     * The account is an API key, billed per use: it has no quota, so no usage
     * gauge or usage details are drawn for it.
     */
    billedPerUse?: boolean;
};
/** Every account's usage, and the moment its ages are told from. */
export type ComposerModelUsage = {
    /** Keyed by account id; an account missing here has no reading. */
    accounts: ReadonlyMap<string, ComposerModelAccountUsage>;
    /** Happy Cloud pools, keyed by the account that is the pool; a service on one shows its dial. */
    pools?: ReadonlyMap<string, ComposerModelServicePool>;
    /**
     * The accounts each Happy Cloud provider routes through, keyed by the
     * account that is the provider. The catalog does not list them; each one's
     * usage is in `accounts` under its own id.
     */
    members?: ReadonlyMap<string, readonly ComposerModelPoolMember[]>;
    /** Now, in milliseconds. It moves on while the control is mounted, so ages keep counting. */
    now: number;
};
/** One account a pool routes through, listed under the pool for its state alone. */
export type ComposerModelPoolMember = {
    id: string;
    label: string;
    /** What the account is, said after its name: its plan, or a token or key. */
    kind?: string;
};
export type ComposerModelAccount = {
    id: string;
    label: string;
    /** The service's own account, named "Default account" rather than by its id. */
    default?: boolean;
    /** The models this account offers, in catalog order. */
    models: readonly ComposerModelChoice[];
    /**
     * A pool's accounts, in the order it routes through them. They are nested
     * under the pool so a signed-out or spent one can be told apart, and are
     * never picked from there: a hidden one stays reachable only through its
     * pool, and a visible one is its own row in the list as well.
     */
    members?: readonly ComposerModelPoolMember[];
};
/**
 * A Happy Cloud provider's pool, as its header shows it: what it has used on
 * a small dial, and its number only once that is high.
 */
export type ComposerModelServicePool = {
    /** The pool's used share, 0–100: the plain mean of its accounts'. */
    value: number;
    /** Already worded: "Pool: 62% used · 5 hours 30% · Week 62%". */
    detail: string;
};
export type ComposerModelService = {
    id: string;
    label: string;
    /** A cloud header only needs the pool's name when there is a choice of pools. */
    omitSoleAccountName?: boolean;
    /** The pool behind a Happy Cloud provider; absent for anything else. */
    pool?: ComposerModelServicePool;
    /** The account whose models the service lists until another is picked. */
    account: string;
    accounts: readonly ComposerModelAccount[];
};
export type ComposerModelSelection = {
    service: string;
    account: string;
    model: string;
    effort?: string;
    /**
     * On a Happy Cloud provider, the one of its accounts the chat is on: the
     * one picked, or the one the cloud moved it to when that one refused it,
     * so the check and the pill follow it. Absent, the provider picks. A
     * pick is reported through `onMemberSelect`, never `onSelect`.
     */
    member?: string;
};
/**
 * A model kept at the top of the menu, at one effort. It names a service, a
 * group of accounts, and never an account: it runs on whichever account the
 * service is showing, or its first that offers the model.
 */
export type ComposerModelPin = {
    service: string;
    model: string;
    /** Absent for a model that takes no effort. */
    effort?: string;
};
/**
 * Why the selected account is shown beside the pill although it is not one of
 * the choices. A `hidden` account still works and stays selected; it is only
 * kept out of the lists. An `unavailable` one no longer serves the
 * conversation, and can come with a prepared request for help.
 */
export type ComposerModelAccountNotice =
    | { kind: "hidden" }
    | {
          kind: "unavailable";
          /** One line saying what happened to the account. */
          explanation: string;
          /** The exact text `onAsk` hands over, shown before it is asked. */
          request: string;
          /** Asks for help. A rejection's message is shown beside the button. */
          onAsk(): Promise<void>;
      }
    | { kind: "retired"; explanation: string };
/**
 * Live account usage for the pill and its menu, and for a failure card's
 * switch, which read it the same way through `useComposerModelUsage`. Each
 * holds one subscription for as long as it is mounted, so the closed pill
 * warns as the selected account runs low; it only follows what the owner
 * already reads and never asks for a refresh while closed. Opening the menu
 * asks for a refresh of every account it lists, and moving the selection onto
 * another account asks for that one; the owner decides what is actually worth
 * reading again. `get` and `subscribe` are called detached from the watch.
 */
export type ComposerModelUsageWatch = {
    /**
     * The usage the owner holds now, so a surface's first frame already shows
     * it. The same value until `subscribe` tells of a change; absent before the
     * owner has any reading.
     */
    get(): ComposerModelUsage | undefined;
    subscribe(listener: (usage: ComposerModelUsage) => void): () => void;
    refresh(accounts: readonly string[]): void;
    /**
     * Re-checks every account now, however recently it was read. Settles once
     * the owner has taken the request; a rejection's message is shown under
     * the button. Without it the account panel offers no re-check.
     */
    recheck?(): Promise<void>;
};
const USAGE_NONE = {
    get: (): ComposerModelUsage | undefined => undefined,
    subscribe: () => () => undefined,
};

/**
 * Reads a usage watch as the picker does: its held usage on the first frame,
 * then each change, holding the watch exactly while mounted. A failure card's
 * switch reads it through this too, so the two never show different usage.
 */
export function useComposerModelUsage(
    watch: ComposerModelUsageWatch | undefined,
): ComposerModelUsage | undefined {
    const source = watch ?? USAGE_NONE;
    return useSyncExternalStore(source.subscribe, source.get, source.get);
}
/** The menu's own two rows, and the list each of them opens beside it. */
export type ComposerModelPanel = "main" | "model" | "effort";
/**
 * Transient states rendered directly, so a blueprint or test can show them
 * without driving a pointer. Each value only seeds the control's local state.
 */
export type ComposerModelControlPreview = {
    /** The open menu, and which of its lists is open beside it. */
    panel?: ComposerModelPanel;
    /** The model row shown as hovered. */
    activeModel?: { service: string; model: string };
    /** Service whose header is drawn as the pointer is over it. */
    accountButtonHover?: string;
    /** Service whose account list is open; it opens the model list too. */
    accounts?: string;
    /** Account whose usage the account list shows. */
    accountHover?: string;
    /** A pool's account whose usage the account list shows, in place of `accountHover`. */
    poolMemberHover?: { pool: string; member: string };
    /** The model row whose pin panel is open; it opens the model list too. */
    pinning?: { service: string; model: string };
    /** Place among the menu's pins of the one drawn as the pointer is over it. */
    pinHover?: number;
    /** Service whose header carries the keyboard focus ring. */
    accountFocus?: string;
    /** The account notice's tooltip or popover, shown open. */
    accountNoticeOpen?: boolean;
    /** The pill's usage warning label, shown open. */
    usageWarningOpen?: boolean;
};
export type ComposerModelControlProps = {
    className?: string;
    "data-testid"?: string;
    disabled?: boolean;
    services: readonly ComposerModelService[];
    selection?: ComposerModelSelection;
    /**
     * The selected model when its account is not among `services`' choices —
     * hidden, switched off, or gone — so the pill can still name it and offer
     * its efforts.
     */
    selectionModel?: ComposerModelChoice;
    /** Shown beside the pill when the selected account is not an ordinary choice. */
    accountNotice?: ComposerModelAccountNotice;
    /**
     * The models the person pinned, in their own order, listed above Model and
     * Effort. One no account of its service offers any more is left out.
     */
    pins?: readonly ComposerModelPin[];
    /**
     * Pins a model at an effort, or takes that pin out. With it every model
     * row offers a pin, which opens the model's efforts to pin.
     */
    onPinChange?(pin: ComposerModelPin, pinned: boolean): void;
    /** Changes a pin's effort where it stands. One pinned at that effort already joins it. */
    onPinEffortChange?(pin: ComposerModelPin, effort: string): void;
    /**
     * Moves a pin in front of another, or to the end without one. The new
     * order must be in `pins` by the time it returns, as a store's is.
     */
    onPinMove?(pin: ComposerModelPin, before?: ComposerModelPin): void;
    /** The Chief of Staff bot's live name, which help is asked of. Defaults to "Chief of Staff". */
    chiefOfStaffName?: string;
    /**
     * Each service header names its account but cannot change it. Settings
     * picks a default model this way: the account is whichever one was picked
     * last in a conversation's model menu.
     */
    accountsReadOnly?: boolean;
    /**
     * Adds "Manage accounts" to the model list's footer. The
     * menu closes once it settles; a rejection's message is shown under it.
     */
    onAccountsManage?(): Promise<void>;
    /**
     * A model, its account, its effort, or several changed. Picking from a list
     * closes the menu; stepping with horizontal scroll or arrow keys keeps it open.
     */
    onSelect?(selection: ComposerModelSelection): void;
    /**
     * Moves the chat to one account of the Happy Cloud provider `pool`, or
     * leaves the choice to the provider when `member` is absent. Without it a
     * provider's accounts are listed for their usage alone, not as choices.
     */
    onMemberSelect?(pool: string, member: string | undefined): void;
    /** Must keep one identity while its source is unchanged: a new one restarts the watch. */
    usageWatch?: ComposerModelUsageWatch;
    preview?: ComposerModelControlPreview;
    /** Opens the menus under the pill, for one at the top of a page. Above it by default. */
    opensBelow?: boolean;
    style?: CSSProperties;
};

/** Breathing room kept between an opened list and the top of the pane. */
const VIEWPORT_GAP = 16;
/** A long catalog scrolls rather than covering the conversation. */
const MENU_MAX_HEIGHT = 480;
/** Space between a panel and the one beside it, and a panel and the pane edge. */
const SIDE_GAP = 8;
/** Horizontal scroll that steps an effort or account once. */
const STEP_SCROLL = 48;
/** After a step, momentum still arriving from the same flick is ignored this long. */
const STEP_COOLDOWN = 140;
/** A pause this long between scroll events starts a new gesture. */
const GESTURE_IDLE = 200;
/** How long a pin glides to a new place, matching `composer-model-control.css`. */
const PIN_GLIDE = 160;
/** The pins the menu shows before they scroll, matching `composer-model-control.css`. */
const PINS_SHOWN = 10;
/** Firefox reports a wheel notch in lines. */
const WHEEL_LINE_HEIGHT = 16;

type Row = {
    key: string;
    service: string;
    account: string;
    model: ComposerModelChoice;
    selected: boolean;
};
type Side = "left" | "right";
/** A pin held by its handle: where it was, where it would land, and how far it has moved. */
type PinDrag = {
    key: string;
    from: number;
    to: number;
    offset: number;
    /** From one pin to the next. */
    pitch: number;
    /** Where the pointer took hold, and where it is. */
    grabbed: number;
    pointer: number;
    /** How far the pins were scrolled when it did. */
    scrolled: number;
};
/** The right-click menu of a pin, or of a model row, and where it was asked for. */
type PinMenu = { x: number; y: number; origin: HTMLElement } & (
    | { kind: "pin"; key: string }
    | { kind: "model"; key: string }
);

function rowKey(service: string, account: string, model: string) {
    return `${service}\n${account}\n${model}`;
}

function pinKey(pin: ComposerModelPin) {
    return `${pin.service}\n${pin.model}\n${pin.effort ?? ""}`;
}

/**
 * Applies a change to the pins and glides every pin that moved from where it
 * was drawn to its new place, once. The menu stands on its bottom edge, so its
 * top glides with them.
 */
function pinsGlide(from: Element, change: () => void) {
    const menuSelector = '[data-happy-desktop-ui="composer-model-control-menu"]';
    const menu =
        from.closest<HTMLElement>(menuSelector) ?? from.querySelector<HTMLElement>(menuSelector);
    const boxes = () =>
        new Map(
            [...(menu?.querySelectorAll<HTMLElement>("[data-pin]") ?? [])].map((row) => [
                row.dataset.pin ?? "",
                { row, top: row.getBoundingClientRect().top },
            ]),
        );
    const before = boxes();
    const height = menu?.offsetHeight ?? 0;
    // One commit holds the new order and the end of the drag, so no frame shows either alone.
    flushSync(change);
    if (!menu || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timing = { duration: PIN_GLIDE, easing: "ease-out" };
    for (const [key, { row, top }] of boxes()) {
        const was = before.get(key);
        if (was === undefined) row.animate([{ opacity: 0 }, { opacity: 1 }], timing);
        else if (Math.abs(was.top - top) >= 0.5)
            row.animate(
                [{ transform: `translateY(${was.top - top}px)` }, { transform: "none" }],
                timing,
            );
    }
    if (menu.offsetHeight !== height)
        menu.animate([{ height: `${height}px` }, { height: `${menu.offsetHeight}px` }], timing);
}

function memberKey(pool: string, member: string) {
    return `${pool}\n${member}`;
}

/** A list opened from the keyboard takes focus on its current choice. */
function popupFocus(node: HTMLElement, anchor: HTMLElement | null, preferred?: HTMLElement | null) {
    if (anchor === null || document.activeElement !== anchor) return;
    (
        preferred ??
        node.querySelector<HTMLElement>('[aria-checked="true"]') ??
        node.querySelector<HTMLElement>("[data-menu-item]")
    )?.focus({ preventScroll: true });
}

/**
 * The part of the window a child of node can paint in: the window, cut down by
 * every ancestor that clips its overflow, such as a conversation pane beside a
 * sidebar. It is read once as a panel opens, so nothing watches layout.
 */
function paintableBox(node: Element) {
    const box = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    for (let element = node.parentElement; element; element = element.parentElement) {
        const style = getComputedStyle(element);
        if (
            style.overflowX === "visible" &&
            style.overflowY === "visible" &&
            !/paint|strict|content/.test(style.contain)
        )
            continue;
        const bounds = element.getBoundingClientRect();
        const left = bounds.left + element.clientLeft;
        const top = bounds.top + element.clientTop;
        box.left = Math.max(box.left, left);
        box.top = Math.max(box.top, top);
        box.right = Math.min(box.right, left + element.clientWidth);
        box.bottom = Math.min(box.bottom, top + element.clientHeight);
    }
    return box;
}

/**
 * Sets a panel beside the panel it belongs to, on the preferred side when the
 * pane it is painted in has room there, otherwise on the other. When neither
 * side fits it takes the roomier one and stays inside the pane, over its
 * neighbour. Returns the parent's box and the pane for vertical placement.
 */
function placeBeside(node: HTMLElement, prefer: Side) {
    const parent = node.parentElement!;
    const box = parent.getBoundingClientRect();
    const pane = paintableBox(parent);
    const width = node.offsetWidth;
    const first = pane.left + SIDE_GAP;
    const last = pane.right - SIDE_GAP - width;
    const at = { left: box.left - SIDE_GAP - width, right: box.right + SIDE_GAP };
    const room = { left: at.left - first, right: last - at.right };
    const other: Side = prefer === "left" ? "right" : "left";
    const side = room[prefer] >= 0 || room[prefer] >= room[other] ? prefer : other;
    node.dataset.side = side;
    // Offsets are from the parent's padding box, which starts inside its border.
    node.style.left = `${Math.max(first, Math.min(last, at[side])) - box.left - parent.clientLeft}px`;
    return { box, pane, parent };
}

/**
 * Opens a list beside the menu, bottom edges level, towards the conversation:
 * the pills sit at the composer's trailing edge. A long list may use every
 * pixel of the pane above that edge except one gap, scrolling only past that.
 * Under a pill that opens below, top edges are level and it grows downwards.
 */
function placeList(node: HTMLDivElement | null) {
    if (node === null) return;
    const { box, pane } = placeBeside(node, "left");
    const room = node.closest("[data-opens-below]")
        ? pane.bottom - box.top - VIEWPORT_GAP
        : box.bottom - pane.top - VIEWPORT_GAP;
    node.style.maxHeight = `${Math.max(96, Math.min(MENU_MAX_HEIGHT, room))}px`;
    const viewport = node.querySelector<HTMLElement>("[data-scrollbar-viewport]");
    const service = viewport?.querySelector<HTMLElement>("[data-selected-service]");
    const row = service?.querySelector<HTMLElement>("[data-selected]");
    const accounts = node.querySelector<HTMLDivElement>(":scope > [data-popup]");
    // A blueprint seeded with an account panel is already open on its header.
    if (viewport && service && !accounts) placeOpeningScroll(viewport, service, row);
    popupFocus(node, node.parentElement!.querySelector("[data-panel-anchor]"), row);
    // React places children first, so an account panel that mounted with this
    // list was placed against where the list was before it moved.
    if (accounts) placeAccounts(accounts);
}

/** Center the whole service on open. Move only far enough to give the chosen
 * row two rows of breathing room; in a short viewport share the space equally.
 * The native scroll range clamps either end. No scroll work on later renders. */
function placeOpeningScroll(viewport: HTMLElement, service: HTMLElement, row?: HTMLElement | null) {
    const view = viewport.getBoundingClientRect();
    const group = service.getBoundingClientRect();
    let shift = (group.top + group.bottom - view.top - view.bottom) / 2;
    if (row) {
        const choice = row.getBoundingClientRect();
        const margin = Math.min(2 * choice.height, (view.height - choice.height) / 2);
        shift = Math.max(
            choice.bottom + margin - view.bottom,
            Math.min(shift, choice.top - margin - view.top),
        );
    }
    viewport.scrollTo({ top: viewport.scrollTop + shift, behavior: "instant" });
}

/**
 * Opens the account panel beside the model list, away from the menu, its first
 * account level with the header that opened it. It never reaches below the
 * model list.
 */
function placeAccounts(node: HTMLDivElement | null) {
    const anchor = node?.parentElement?.querySelector<HTMLElement>("[data-popup-anchor]");
    const header = anchor?.closest("[data-service-header], [data-pin-anchor]");
    if (!node || !anchor || !header) return;
    // It keeps going the way the model list went from the menu.
    const { box, pane, parent } = placeBeside(
        node,
        node.parentElement!.dataset.side === "right" ? "right" : "left",
    );
    const row = header.getBoundingClientRect();
    const item = node.querySelector<HTMLElement>(
        ".happy-composer-model-control__account, .happy-composer-model-control__pin-effort",
    );
    const itemMiddle = item ? node.clientTop + item.offsetTop + item.offsetHeight / 2 : 0;
    const top = Math.max(
        pane.top + SIDE_GAP,
        Math.min(row.top + row.height / 2 - itemMiddle, box.bottom - node.offsetHeight),
    );
    node.style.top = `${top - box.top - parent.clientTop}px`;
    popupFocus(node, anchor);
}

/** Horizontal scroll, or a vertical wheel with Shift, in pixels; 0 for plain vertical scroll. */
function horizontalDelta(event: ReactWheelEvent) {
    const scale = event.deltaMode === 1 ? WHEEL_LINE_HEIGHT : 1;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return event.deltaX * scale;
    return event.shiftKey ? event.deltaY * scale : 0;
}

/** The mark on the current choice, set right after its name. */
function Check() {
    return (
        <span className="happy-composer-model-control__check">
            <Icon name="check" size={14} />
        </span>
    );
}

/** The mark of a pin: in full ink while pinned, faint while it is only offered. */
function Pin(props: { pinned: boolean }) {
    return (
        <span
            className="happy-composer-model-control__pin-mark"
            data-pinned={props.pinned ? "" : undefined}
        >
            <Icon name="pushpin" size={14} />
        </span>
    );
}

/** One of the menu's two rows: its name, its current choice, and a chevron to its list. */
/** The lightning beside a model the account can run Ultrafast. */
function Ultrafast() {
    return (
        <span
            aria-label={t().conversation.modelControl.ultrafast}
            className="happy-composer-model-control__speed"
            role="img"
        >
            <Icon name="zap" size={12} />
        </span>
    );
}

function Setting(props: {
    kind: "model" | "effort";
    label: string;
    value: string;
    open: boolean;
    onClick(): void;
    onKeyDown?(event: ReactKeyboardEvent): void;
    onWheel?(event: ReactWheelEvent): void;
}) {
    return (
        <button
            aria-expanded={props.open}
            aria-haspopup={props.kind === "model" ? "dialog" : "menu"}
            className="happy-composer-model-control__setting"
            data-happy-desktop-ui={`composer-model-control-${props.kind}-setting`}
            data-menu-item="main"
            data-panel-anchor={props.open ? "" : undefined}
            onClick={props.onClick}
            onKeyDown={props.onKeyDown}
            onWheel={props.onWheel}
            type="button"
        >
            <span>{props.label}</span>
            <span className="happy-composer-model-control__setting-value">{props.value}</span>
            <span className="happy-composer-model-control__setting-chevron">
                <Icon name="chevron-right" size={16} />
            </span>
        </button>
    );
}

/** The whole share of a window still left, as the rings and their numbers read it. */
function usageLeft(window: ComposerModelUsageWindow) {
    return Math.round(Math.min(100, Math.max(0, 100 - window.usedPercent)));
}

/** Which of an account's windows a reading is, by the field it came from. */
type UsageWindowKind = "week" | "session";

/**
 * The one window an account warns about, on the closed pill and on its
 * service's header alike: the week when it is low, otherwise the session, and
 * none while both have room. A window holding a spent account back is critical
 * whatever its number says.
 */
function usageWarning(usage: ComposerModelAccountUsage | undefined) {
    // A spent account whose reset passed unread is not counted on: its window
    // warns with the empty ring of a number not known, never as having room.
    const limit = usage?.limit;
    const words = t().conversation.modelControl;
    if (limit?.state === "unconfirmed") {
        const kind = usage?.week?.lapsed ? "week" : usage?.session?.lapsed ? "session" : undefined;
        const window = kind === undefined ? undefined : usage?.[kind];
        if (kind !== undefined && window !== undefined)
            return {
                kind,
                window,
                left: undefined,
                tone: "ample" as const,
                label: words.limitResetUnconfirmed({ kind, reset: limit.reset }),
            };
    }
    const candidates = (["week", "session"] as const).flatMap((kind) => {
        const window = usage?.[kind];
        // A lapsed window's number is from before it started over, so it warns of nothing.
        if (window === undefined || window.lapsed) return [];
        const left = usageLeft(window);
        const tone = usageRingTone(left, window.blocking === true);
        return tone === "ample" ? [] : [{ kind, window, left, tone }];
    });
    const warning = candidates[0];
    if (warning === undefined) return undefined;
    const name = words.limitName({ kind: warning.kind });
    const text =
        warning.window.blocking === true
            ? words.limitReached({ name })
            : words.limitLeft({ name, percent: formatPercent(warning.left / 100) });
    const resets = warning.window.resets;
    return {
        ...warning,
        label: resets ? words.withResets({ text, resets }) : text,
    };
}

/**
 * The share of a window left, as the native menu bar draws it: the number,
 * then a small ring that drains as the window is spent. It turns yellow when
 * little is left, and red when almost nothing is or the account is blocked.
 * A window whose number is no longer current reads as a dash beside the empty
 * track: nothing measured, not nothing left.
 */
function UsageGauge(props: {
    window: ComposerModelUsageWindow;
    blocked: boolean;
    /** The number as it reads, such as "62% left". */
    text(left: number): string;
    /** The number is not current, whatever the window says. */
    unknown?: boolean;
    title?: string;
}) {
    const unknown = props.unknown === true || props.window.lapsed === true;
    const left = usageLeft(props.window);
    const tone = unknown ? "ample" : usageRingTone(left, props.blocked);
    return (
        <span
            className="happy-composer-model-control__usage-gauge"
            data-happy-desktop-ui="composer-model-control-usage-gauge"
            data-tone={tone}
            data-unknown={unknown ? "" : undefined}
            title={props.title}
        >
            <span className="happy-composer-model-control__usage-value">
                {unknown ? "—" : props.text(left)}
            </span>
            <UsageRing left={unknown ? undefined : left} tone={tone} />
        </span>
    );
}

/**
 * An account's usage at the end of its row: what is left of its week, as
 * "62%", or of its session when its service reports no week. An account without a
 * reading (an API key, one never read) shows nothing, so its name keeps the
 * whole row. A signed-out account says so instead, since whatever it had
 * left cannot be used. The model picker's account list and the failure card's
 * switch list draw it alike.
 */
export function ComposerModelAccountGauge(props: { usage: ComposerModelAccountUsage | undefined }) {
    const usage = props.usage;
    const words = t().conversation.modelControl;
    if (usage?.signedOut)
        return (
            <span
                className="happy-composer-model-control__signed-out"
                data-happy-desktop-ui="composer-model-control-signed-out"
            >
                {words.signedOut}
            </span>
        );
    if (usage?.paused)
        return (
            <span
                className="happy-composer-model-control__paused"
                data-happy-desktop-ui="composer-model-control-paused"
            >
                {words.paused}
            </span>
        );
    const window = usage?.week ?? usage?.session;
    if (usage === undefined || usage.billedPerUse || window === undefined) return null;
    // A spent account whose reset has passed is not counted on until a reading says so.
    const unconfirmed = usage.limit?.state === "unconfirmed";
    return (
        <UsageGauge
            blocked={usage.limit?.state === "blocked"}
            title={
                unconfirmed
                    ? words.limitResetNotConfirmed
                    : window.lapsed
                      ? words.windowStartedOver({ window: window.label })
                      : words.windowLeft({
                            window: window.label,
                            percent: formatPercent(usageLeft(window) / 100),
                        })
            }
            // The week goes unsaid, as it nearly always is; a session alone is named.
            text={usage.week ? percentText : percentSessionText}
            unknown={unconfirmed}
            window={window}
        />
    );
}

/*
 * The usage details' box, as `composer-model-control.css` lays it out: 6px
 * above and below, 4px between its lines, a leading week 20px tall and every
 * other line 16px, the freshness caption's own lines 2px apart. Every line is
 * one line: the windows and the caption truncate rather than wrap.
 */
const USAGE_DETAILS_PADDING = 12;
const USAGE_DETAILS_GAP = 4;
const USAGE_LINE_PRIMARY = 20;
const USAGE_LINE = 16;
const USAGE_FRESHNESS_GAP = 2;

/**
 * How tall the usage details are for one account, line for line as
 * `ComposerModelAccountUsageDetails` draws them.
 */
function usageDetailsHeight(
    usage: ComposerModelAccountUsage | undefined,
    now: number | undefined,
    windowsUniform: boolean,
): number {
    const lines: number[] = [];
    if (usage?.week) lines.push(windowsUniform ? USAGE_LINE : USAGE_LINE_PRIMARY);
    if (usage?.session) lines.push(USAGE_LINE);
    if (!usage?.week && !usage?.session) lines.push(USAGE_LINE);
    const freshness = usage && now !== undefined ? usageFreshnessLines(usage, now) : undefined;
    if (freshness) {
        const count =
            (freshness.limit ? 1 : 0) +
            (freshness.updated ? 1 : 0) +
            (freshness.retry ? 1 : 0) +
            freshness.behind.length;
        lines.push(count * USAGE_LINE + (count - 1) * USAGE_FRESHNESS_GAP);
    }
    return (
        USAGE_DETAILS_PADDING +
        lines.reduce((sum, line) => sum + line, 0) +
        (lines.length - 1) * USAGE_DETAILS_GAP
    );
}

/**
 * The account shown under a list of accounts: its week and session, each with
 * when it starts over, then how current the numbers are. An account with no
 * windows says its usage is unknown.
 */
export function ComposerModelAccountUsageDetails(props: {
    usage: ComposerModelAccountUsage | undefined;
    /** The moment ages are told from; without it no freshness is said. */
    now: number | undefined;
    className?: string;
    /** Both windows read alike, as in Settings, where neither leads. */
    windowsUniform?: boolean;
    /**
     * Whose numbers these are, said above them, where no row in the list is
     * highlighted to tell: on Happy Cloud, the pool or one of its accounts.
     */
    title?: string;
    /**
     * Every account the list above can show here. The details stand as tall as
     * the tallest of them, so pointing from one account to the next never
     * changes the height of the list they sit under.
     */
    reserve?: readonly (ComposerModelAccountUsage | undefined)[];
}) {
    const usage = props.usage;
    const windowsUniform = props.windowsUniform === true;
    const reserved = props.reserve
        ? Math.max(
              ...[usage, ...props.reserve].map((candidate) =>
                  usageDetailsHeight(candidate, props.now, windowsUniform),
              ),
          ) + (props.title === undefined ? 0 : USAGE_LINE + USAGE_DETAILS_GAP)
        : undefined;
    return (
        <div
            className={["happy-composer-model-control__usage", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="composer-model-control-usage-details"
            style={reserved === undefined ? undefined : { minHeight: reserved }}
        >
            {props.title === undefined ? null : (
                <span
                    className="happy-composer-model-control__usage-title"
                    data-happy-desktop-ui="composer-model-control-usage-title"
                >
                    {props.title}
                </span>
            )}
            {usage?.week ? (
                <UsageLine primary={props.windowsUniform !== true} window={usage.week} />
            ) : null}
            {usage?.session ? <UsageLine window={usage.session} /> : null}
            {usage?.week || usage?.session ? null : (
                <span
                    className="happy-composer-model-control__usage-unknown"
                    data-happy-desktop-ui="composer-model-control-usage-unknown"
                >
                    {t().conversation.modelControl.usageUnknown}
                </span>
            )}
            {usage && props.now !== undefined ? (
                <UsageFreshness now={props.now} usage={usage} />
            ) : null}
        </div>
    );
}

/**
 * Every account a menu of these services lists, and the selected one: the
 * accounts whose usage is worth reading again when that menu opens.
 */
export function composerModelListedAccounts(
    services: readonly ComposerModelService[],
    selection: ComposerModelSelection | undefined,
): readonly string[] {
    const listed = new Set(
        services.flatMap((service) =>
            service.accounts.flatMap((account) => [
                account.id,
                ...(account.members ?? []).map((member) => member.id),
            ]),
        ),
    );
    if (selection) listed.add(selection.account);
    return [...listed];
}

/**
 * The model an account is switched onto: the same model when it offers it,
 * otherwise its top model. An account offering neither is no switch at all.
 */
export function composerModelAccountModel(
    account: ComposerModelAccount,
    model: string | undefined,
): ComposerModelChoice | undefined {
    return (
        account.models.find((candidate) => candidate.id === model && !candidate.disabled) ??
        account.models.find((candidate) => !candidate.disabled)
    );
}

/** One window under the account list: its name, when it starts over, and what is left. */
function UsageLine(props: { window: ComposerModelUsageWindow; primary?: boolean }) {
    const window = props.window;
    return (
        <div
            className="happy-composer-model-control__usage-window"
            data-happy-desktop-ui="composer-model-control-usage"
            data-primary={props.primary ? "" : undefined}
        >
            <span className="happy-composer-model-control__usage-label">{window.label}</span>
            <span className="happy-composer-model-control__usage-resets">{window.resets}</span>
            <UsageGauge blocked={window.blocking === true} text={percentLeftText} window={window} />
        </div>
    );
}

/**
 * A service header's glance at its account: the one window running low, as
 * the pill would warn of it, naming the window, what is left and its reset on
 * hover; nothing while the account has room. The ring sits inside the header's
 * button, so pointing at it still opens the accounts.
 */
function HeaderUsage(props: { usage: ComposerModelAccountUsage | undefined }) {
    const warning = usageWarning(props.usage);
    if (warning === undefined) return null;
    return (
        <span
            className="happy-composer-model-control__header-usage"
            data-happy-desktop-ui="composer-model-control-header-usage"
            data-window={warning.kind}
        >
            <Tooltip label={warning.label} placement="bottom">
                <UsageGauge
                    blocked={warning.window.blocking === true}
                    text={warning.kind === "week" ? percentText : percentSessionText}
                    window={warning.window}
                />
            </Tooltip>
        </span>
    );
}

/** A reading this much older than its account's newest window says when it is from. */
const USAGE_WINDOW_STALE_MS = 10 * 60_000;

/** A gauge's number alone: "62%". */
function percentText(left: number) {
    return formatPercent(left / 100);
}

/** A session's number, named: "62% session". */
function percentSessionText(left: number) {
    return t().conversation.modelControl.percentSession({ percent: formatPercent(left / 100) });
}

/** A window's number under the account list: "62% left". */
function percentLeftText(left: number) {
    return t().conversation.modelControl.percentLeft({ percent: formatPercent(left / 100) });
}

function clockTime(at: number, now: number) {
    const time = formatTime(at);
    return now - at < 20 * 60 * 60_000
        ? time
        : t().conversation.modelControl.dayTime({
              day: formatDate(at, { weekday: "short" }),
              time,
          });
}

function usageAge(at: number, now: number) {
    const words = t().conversation.modelControl;
    const minutes = Math.floor((now - at) / 60_000);
    if (minutes < 1) return words.justNow;
    if (minutes < 60) return words.minutesAgo({ count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 20) return words.hoursAgo({ count: hours });
    return words.atTime({ time: clockTime(at, now) });
}

/** The caption's lines, or `undefined` when it has nothing to say. */
function usageFreshnessLines(usage: ComposerModelAccountUsage, now: number) {
    const windows = [usage.week, usage.session].filter(
        (window): window is ComposerModelUsageWindow => window !== undefined,
    );
    const newest = Math.max(
        usage.updatedAt ?? 0,
        ...windows.map((window) => window.capturedAt ?? 0),
    );
    const behind = windows.filter(
        (window) =>
            window.capturedAt !== undefined && newest - window.capturedAt > USAGE_WINDOW_STALE_MS,
    );
    const words = t().conversation.modelControl;
    const updated = usage.refreshing
        ? words.updating
        : usage.refreshError !== undefined
          ? usage.updatedAt === undefined
              ? words.couldNotRefresh
              : words.updatedCouldNotRefresh({ time: clockTime(usage.updatedAt, now) })
          : usage.updatedAt === undefined
            ? undefined
            : words.updated({ age: usageAge(usage.updatedAt, now) });
    const retry =
        !usage.refreshing && usage.retryAt !== undefined && usage.retryAt > now
            ? words.nextCheck({ time: clockTime(usage.retryAt, now) })
            : undefined;
    if (
        updated === undefined &&
        retry === undefined &&
        behind.length === 0 &&
        usage.limit === undefined &&
        usage.signedOut !== true &&
        usage.paused !== true
    )
        return undefined;
    /* A signed-out or paused account says so on the line a spent one names its reset. */
    return {
        behind,
        limit: usage.limit !== undefined || usage.signedOut === true || usage.paused === true,
        updated,
        retry,
    };
}

/** The line a spent account leads its caption with: when it lifts, or that it lifted unconfirmed. */
function limitText(limit: ComposerModelAccountLimit) {
    const words = t().conversation.modelControl;
    if (limit.state === "unconfirmed") return words.resetNotConfirmed({ reset: limit.reset });
    return limit.resets ? words.limitResets({ resets: limit.resets }) : words.limitReachedPlain;
}

/**
 * How current an account's numbers are, in one quiet line under its windows: how
 * long ago it was read, that it is being read now, or when it was last read
 * and that the latest attempt failed. A window left behind from an earlier
 * reading than the rest is named with its own time, so an old number is never
 * read as a new one. A spent account leads with when its limit lifts, or, once
 * that has passed with no reading since, that it is not confirmed yet. When the
 * service asked to wait, the caption says when the account is read next.
 */
function UsageFreshness(props: { usage: ComposerModelAccountUsage; now: number }) {
    const { usage, now } = props;
    const lines = usageFreshnessLines(usage, now);
    if (lines === undefined) return null;
    const { behind, updated, retry } = lines;
    return (
        <div
            className="happy-composer-model-control__usage-freshness"
            data-happy-desktop-ui="composer-model-control-usage-freshness"
        >
            {usage.signedOut ? (
                <span
                    className="happy-composer-model-control__usage-limit"
                    data-happy-desktop-ui="composer-model-control-usage-signed-out"
                >
                    {t().conversation.modelControl.signedOut}
                </span>
            ) : usage.paused ? (
                <span
                    className="happy-composer-model-control__usage-limit"
                    data-happy-desktop-ui="composer-model-control-usage-paused"
                    data-state="paused"
                >
                    {t().conversation.modelControl.paused}
                </span>
            ) : usage.limit ? (
                <span
                    className="happy-composer-model-control__usage-limit"
                    data-happy-desktop-ui="composer-model-control-usage-limit"
                    data-state={usage.limit.state}
                >
                    {limitText(usage.limit)}
                </span>
            ) : null}
            {updated === undefined ? null : (
                <span
                    className="happy-composer-model-control__usage-updated"
                    data-failed={usage.refreshError === undefined ? undefined : ""}
                    data-refreshing={usage.refreshing ? "" : undefined}
                    title={usage.refreshError}
                >
                    {updated}
                </span>
            )}
            {retry === undefined ? null : (
                <span
                    className="happy-composer-model-control__usage-updated"
                    data-happy-desktop-ui="composer-model-control-usage-retry"
                >
                    {retry}
                </span>
            )}
            {behind.map((window) => (
                <span
                    className="happy-composer-model-control__usage-updated"
                    data-happy-desktop-ui="composer-model-control-usage-window-age"
                    key={window.label}
                >
                    {t().conversation.modelControl.windowAsOf({
                        window: window.label,
                        time: clockTime(window.capturedAt ?? 0, now),
                    })}
                </span>
            ))}
        </div>
    );
}

function failureMessage(error: unknown, fallback: string) {
    return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * The account panel's header, sized like a service's: "All accounts", and the
 * one button on it, which re-checks every account now. The line itself is not
 * a target. The arrows turn while the request is on its way or any account is
 * being read.
 */
function AccountsRecheck(props: { reading: boolean; onRecheck(): Promise<void> }) {
    const [request, setRequest] = useState<{ pending: boolean; error?: string }>({
        pending: false,
    });
    const busy = request.pending || props.reading;
    const words = t().conversation.modelControl;
    return (
        <>
            <div
                className="happy-composer-model-control__service-header happy-composer-model-control__recheck"
                data-happy-desktop-ui="composer-model-control-accounts-recheck"
            >
                <span className="happy-composer-model-control__service-name">
                    {words.allAccounts}
                </span>
                <Button
                    aria-busy={busy}
                    aria-label={words.recheckAll}
                    className="happy-composer-model-control__recheck-button"
                    data-busy={busy ? "" : undefined}
                    data-menu-item="account"
                    iconOnly
                    onClick={() => {
                        if (request.pending) return;
                        setRequest({ pending: true });
                        props.onRecheck().then(
                            () => setRequest({ pending: false }),
                            (error: unknown) =>
                                setRequest({
                                    pending: false,
                                    error: failureMessage(error, words.recheckFailed),
                                }),
                        );
                    }}
                    size="small"
                    title={words.recheckAll}
                    variant="ghost"
                >
                    <Octicon name="sync" size={14} />
                </Button>
            </div>
            {request.error ? (
                <span className="happy-composer-model-control__footer-error" role="alert">
                    {request.error}
                </span>
            ) : null}
        </>
    );
}

/**
 * The mark beside the pill for a selected account that is not an ordinary
 * choice. A hidden one is a quiet grey triangle that explains itself on hover.
 * An unavailable one is red and opens a small popover above it, holding the
 * request for help and the one button that asks for it.
 */
function AccountNotice(props: {
    notice: ComposerModelAccountNotice;
    open?: boolean;
    chiefOfStaffName: string;
}) {
    const notice = props.notice;
    const [open, setOpen] = useState(props.open ?? false);
    const [ask, setAsk] = useState<{ pending: boolean; error?: string }>({ pending: false });
    const words = t().conversation.modelControl;
    if (notice.kind === "hidden")
        return (
            <Tooltip label={words.hiddenAccount} open={props.open}>
                <span
                    aria-label={words.hiddenAccount}
                    className="happy-composer-model-control__notice"
                    data-happy-desktop-ui="composer-model-control-notice"
                    data-kind="hidden"
                    role="img"
                >
                    <Octicon name="alert" size={14} />
                </span>
            </Tooltip>
        );
    const onAsk = notice.kind === "unavailable" ? notice.onAsk : undefined;
    const label = notice.kind === "retired" ? words.providerRetired : words.accountUnavailable;
    return (
        <div
            className="happy-composer-model-control__notice-anchor"
            data-escape-own={open ? "" : undefined}
            data-open={open ? "" : undefined}
            onKeyDown={(event) => {
                if (event.key !== "Escape" || !open) return;
                event.stopPropagation();
                setOpen(false);
            }}
        >
            <Tooltip label={label}>
                <button
                    aria-expanded={open}
                    aria-haspopup="dialog"
                    aria-label={label}
                    className="happy-composer-model-control__notice"
                    data-happy-desktop-ui="composer-model-control-notice"
                    data-kind="unavailable"
                    onClick={() => setOpen((value) => !value)}
                    type="button"
                >
                    <Octicon name="alert" size={14} />
                </button>
            </Tooltip>
            {open ? (
                <>
                    {/* Transparent full-window backdrop closes the popover on an
                        outside pointer-down without a document listener. */}
                    <button
                        aria-hidden="true"
                        className="happy-composer-model-control__notice-backdrop"
                        onClick={() => setOpen(false)}
                        tabIndex={-1}
                        type="button"
                    />
                    <div
                        aria-label={label}
                        className="happy-composer-model-control__notice-popover"
                        data-happy-desktop-ui="composer-model-control-notice-popover"
                        role="dialog"
                    >
                        <p className="happy-composer-model-control__notice-explanation">
                            {notice.explanation}
                        </p>
                        {notice.kind === "unavailable" && onAsk ? (
                            <>
                                <div
                                    className="happy-composer-model-control__notice-request"
                                    data-happy-desktop-ui="composer-model-control-notice-request"
                                >
                                    {notice.request}
                                </div>
                                <div className="happy-composer-model-control__notice-actions">
                                    <Button
                                        loading={ask.pending}
                                        onClick={() => {
                                            setAsk({ pending: true });
                                            onAsk().then(
                                                () => {
                                                    setAsk({ pending: false });
                                                    setOpen(false);
                                                },
                                                (error: unknown) =>
                                                    setAsk({
                                                        pending: false,
                                                        error: failureMessage(
                                                            error,
                                                            words.askFailed({
                                                                name: props.chiefOfStaffName,
                                                            }),
                                                        ),
                                                    }),
                                            );
                                        }}
                                        size="small"
                                        variant="primary"
                                    >
                                        {words.ask({ name: props.chiefOfStaffName })}
                                    </Button>
                                    {ask.error ? (
                                        <span
                                            className="happy-composer-model-control__notice-error"
                                            role="alert"
                                        >
                                            {ask.error}
                                        </span>
                                    ) : null}
                                </div>
                            </>
                        ) : null}
                    </div>
                </>
            ) : null}
        </div>
    );
}

/**
 * C-145 ComposerModelControl — the composer's model pill. It opens a small
 * menu of two rows, Model and Effort, each naming its current choice. Model
 * opens the catalog beside it, where each service's header names its account
 * and opens the accounts; Effort opens the chosen model's efforts. Horizontal
 * scroll over the Effort row or a header steps the effort or account in place.
 * Selection stays controlled; local state only holds the transient panels.
 */
export function ComposerModelControl(props: ComposerModelControlProps) {
    const preview = props.preview;
    const selection = props.selection;
    const [panel, setPanel] = useState<ComposerModelPanel | null>(
        preview?.accounts || preview?.pinning ? "model" : (preview?.panel ?? null),
    );
    /** Accounts picked for services that do not hold the selection; they only change the list. */
    const [accountShown, setAccountShown] = useState<ReadonlyMap<string, string>>(() => new Map());
    const accountOf = (service: ComposerModelService) =>
        service.id === selection?.service &&
        service.accounts.some((account) => account.id === selection.account)
            ? selection.account
            : (accountShown.get(service.id) ?? service.account);
    const [activeRow] = useState<string | null>(() => {
        const target = preview?.activeModel;
        const service = props.services.find((candidate) => candidate.id === target?.service);
        return target && service ? rowKey(service.id, accountOf(service), target.model) : null;
    });
    /** The service whose account panel is open. */
    const [accounts, setAccounts] = useState<string | null>(preview?.accounts ?? null);
    // A pool's account may be listed on its own as well, so pointing at it
    // under the pool names the pool too.
    const [accountHover, setAccountHover] = useState<string | null>(() =>
        preview?.poolMemberHover
            ? memberKey(preview.poolMemberHover.pool, preview.poolMemberHover.member)
            : (preview?.accountHover ?? null),
    );
    /** The model row whose efforts are open to pin; never open beside an account panel. */
    const [pinning, setPinning] = useState<string | null>(() => {
        const target = preview?.pinning;
        const service = props.services.find((candidate) => candidate.id === target?.service);
        return target && service ? rowKey(service.id, accountOf(service), target.model) : null;
    });
    const [pinDrag, setPinDrag] = useState<PinDrag | null>(null);
    const [pinMenu, setPinMenu] = useState<PinMenu | null>(null);
    const pinMenuOpen = pinMenu !== null;
    const popupsClose = () => {
        setAccounts(null);
        setPinning(null);
    };
    const liveUsage = useComposerModelUsage(props.usageWatch);
    const [remembered, setRemembered] = useState<ReadonlyMap<string, string>>(() => new Map());
    const gesture = useRef({ target: "", scrolled: 0, last: 0, cooldownUntil: 0 });
    const hasModels =
        props.selectionModel !== undefined ||
        props.services.some((service) =>
            service.accounts.some((account) => account.models.length > 0),
        );
    const usageWatch = props.usageWatch;
    const root = useRef<HTMLDivElement>(null);
    // A removed catalog closes the picker; restoring it must not reopen an old menu.
    if (!hasModels && panel !== null) setPanel(null);
    const open = panel !== null;
    const trigger = useRef<HTMLButtonElement>(null);
    // eslint-disable-next-line happy-react/no-layout-effect -- an open model menu owns a document-level outside-pointer listener that is attached after commit and completely removed when it closes
    useLayoutEffect(() => {
        // A right-click menu hangs outside this one and takes the presses while it is up.
        if (!open || pinMenuOpen) return;
        const outsidePointerDown = (event: PointerEvent) => {
            if (event.target instanceof Node && !root.current?.contains(event.target)) {
                setPanel(null);
                setAccounts(null);
                setPinning(null);
                setPinDrag(null);
            }
        };
        document.addEventListener("pointerdown", outsidePointerDown, true);
        return () => document.removeEventListener("pointerdown", outsidePointerDown, true);
    }, [open, pinMenuOpen]);

    const selectedService = props.services.find((service) => service.id === selection?.service);
    const selectedAccount = selectedService?.accounts.find(
        (account) => account.id === selection?.account,
    );
    const selectedModel =
        selectedAccount?.models.find((model) => model.id === selection?.model) ??
        props.selectionModel;
    const effortIndex = (row: Row) => {
        const ids = row.model.efforts.map((effort) => effort.id);
        const candidates = row.selected
            ? [selection?.effort, remembered.get(row.key), row.model.effort]
            : [remembered.get(row.key), row.model.effort];
        for (const candidate of candidates) {
            const index = candidate === undefined ? -1 : ids.indexOf(candidate);
            if (index >= 0) return index;
        }
        return 0;
    };
    const sections = props.services.map((service) => {
        const account = accountOf(service);
        const models = service.accounts.find((candidate) => candidate.id === account)?.models;
        const rows: Row[] = (models ?? []).map((model) => ({
            key: rowKey(service.id, account, model.id),
            service: service.id,
            account,
            model,
            selected:
                service.id === selection?.service &&
                account === selection.account &&
                model.id === selection.model,
        }));
        return { service, rows };
    });
    // A selection on an account the lists do not offer has no row of its own;
    // it still names its model and steps its effort from the menu.
    const selectedRow =
        sections.flatMap((section) => section.rows).find((row) => row.selected) ??
        (selection && props.selectionModel
            ? {
                  key: rowKey(selection.service, selection.account, props.selectionModel.id),
                  service: selection.service,
                  account: selection.account,
                  model: props.selectionModel,
                  selected: true,
              }
            : undefined);
    const [manage, setManage] = useState<{ pending: boolean; error?: string }>({
        pending: false,
    });
    const words = t().conversation.modelControl;
    // A model nothing lists any more goes by its ID, without its provider's before it.
    const modelUnlisted = selection?.model.startsWith(`${selection.account}/`)
        ? selection.model.slice(selection.account.length + 1)
        : selection?.model;
    const modelLabel = !hasModels
        ? words.modelsNotConfigured
        : (selectedModel?.label ?? modelUnlisted ?? "");
    const effortCurrent = selectedRow ? effortIndex(selectedRow) : -1;
    const effortLabel = selectedRow?.model.efforts[effortCurrent]?.label;
    const warning = selection
        ? // A pinned account warns for itself, not for its pool's average.
          usageWarning(liveUsage?.accounts.get(selection.member ?? selection.account))
        : undefined;
    const effortCurrentId = selectedRow?.model.efforts[effortCurrent]?.id;
    /**
     * Each pin its service still offers, on the account the service is showing
     * or its first that serves the model; checked when it is what is selected,
     * on whichever account that is.
     */
    const pins = (props.pins ?? []).flatMap((pin) => {
        const service = props.services.find((candidate) => candidate.id === pin.service);
        if (service === undefined) return [];
        const shown = accountOf(service);
        const served = [
            ...service.accounts.filter((account) => account.id === shown),
            ...service.accounts.filter((account) => account.id !== shown),
        ].flatMap((account) => {
            const model = account.models.find((candidate) => candidate.id === pin.model);
            if (model === undefined || model.disabled) return [];
            const effort = model.efforts.find((candidate) => candidate.id === pin.effort);
            return (model.efforts.length === 0) === (pin.effort === undefined) &&
                (effort !== undefined || pin.effort === undefined)
                ? [{ account: account.id, model, effort }]
                : [];
        })[0];
        if (served === undefined) return [];
        return [
            {
                pin,
                key: pinKey(pin),
                service,
                ...served,
                selected:
                    selectedRow !== undefined &&
                    selectedRow.service === pin.service &&
                    selectedRow.model.id === pin.model &&
                    effortCurrentId === served.effort?.id,
            },
        ];
    });
    // A pin taken out elsewhere mid-drag ends the drag; there is nothing left to hold.
    const drag = pinDrag && pins[pinDrag.from]?.key === pinDrag.key ? pinDrag : null;
    const pinsSortable = props.onPinMove !== undefined && pins.length > 1;

    const close = () => {
        setPanel(null);
        popupsClose();
        setPinDrag(null);
        setPinMenu(null);
    };
    /** Opening the menu is the moment to ask for current usage of every account it lists. */
    const menuOpen = () => {
        setPanel("main");
        props.usageWatch?.refresh(composerModelListedAccounts(props.services, selection));
    };
    /** A selection moved onto another account asks for that account's current usage. */
    const select = (next: ComposerModelSelection) => {
        if (next.account !== selection?.account) props.usageWatch?.refresh([next.account]);
        props.onSelect?.(next);
    };
    /** A row of the menu toggles its own list; the menu itself stays open. */
    const panelToggle = (next: "model" | "effort") => {
        popupsClose();
        setPanel((current) => (current === next ? "main" : next));
    };
    /** Moves a row to an effort, which also makes its model the selected one. */
    const effortPick = (row: Row, index: number) => {
        const effort = row.model.efforts[index];
        if (effort === undefined || row.model.disabled) return;
        setRemembered((current) => new Map(current).set(row.key, effort.id));
        if (row.selected && effort.id === selection?.effort) return;
        select({
            service: row.service,
            account: row.account,
            model: row.model.id,
            effort: effort.id,
        });
    };
    const effortStep = (row: Row, direction: number) => {
        const next = effortIndex(row) + direction;
        if (next >= 0 && next < row.model.efforts.length) effortPick(row, next);
    };
    /** A pin moves to its model and effort at once, and closes the menu. */
    const pinPick = (entry: (typeof pins)[number]) => {
        if (!entry.selected) {
            const effort = entry.effort;
            const key = rowKey(entry.service.id, entry.account, entry.model.id);
            if (effort !== undefined)
                setRemembered((current) => new Map(current).set(key, effort.id));
            select({
                service: entry.service.id,
                account: entry.account,
                model: entry.model.id,
                effort: effort?.id,
            });
        }
        close();
    };
    const pinsOf = (row: Row) =>
        (props.pins ?? []).filter(
            (pin) => pin.service === row.service && pin.model === row.model.id,
        );
    const pinToggle = (at: Element, row: Row, effort: string | undefined) => {
        const pinned = pinsOf(row).some((pin) => pin.effort === effort);
        pinsGlide(at, () =>
            props.onPinChange?.(
                {
                    service: row.service,
                    model: row.model.id,
                    ...(effort === undefined ? {} : { effort }),
                },
                !pinned,
            ),
        );
    };
    /** Puts the pin at `from` in place `to`, naming the pin it then stands before. */
    const pinPlace = (at: Element, from: number, to: number) => {
        const moved = pins[from];
        const target = Math.max(0, Math.min(pins.length - 1, to));
        pinsGlide(at, () => {
            setPinDrag(null);
            if (moved && target !== from)
                props.onPinMove?.(moved.pin, pins.filter((entry) => entry !== moved)[target]?.pin);
        });
    };
    const pinHold = (event: ReactPointerEvent<HTMLElement>, key: string, from: number) => {
        if (event.button !== 0) return;
        const rows = event.currentTarget
            .closest('[role="group"]')
            ?.querySelectorAll<HTMLElement>("[data-pin]");
        const [first, second] = [rows?.[0], rows?.[1]];
        const list = first?.parentElement;
        if (!first || !second || !list) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setPinDrag({
            key,
            from,
            to: from,
            offset: 0,
            grabbed: event.clientY,
            pointer: event.clientY,
            scrolled: list.scrollTop,
            pitch: second.offsetTop - first.offsetTop,
        });
    };
    /** Keeps the held pin under the pointer, however far the list has scrolled since. */
    const pinCarry = (list: Element | null, pointer: number) => {
        if (!drag || !list) return;
        const offset = Math.max(
            -drag.from * drag.pitch,
            Math.min(
                (pins.length - 1 - drag.from) * drag.pitch,
                pointer - drag.grabbed + list.scrollTop - drag.scrolled,
            ),
        );
        setPinDrag({ ...drag, pointer, offset, to: drag.from + Math.round(offset / drag.pitch) });
    };
    const pinCarried = (event: ReactPointerEvent<HTMLElement>) => {
        const list = event.currentTarget.closest('[role="group"]');
        if (!drag || !list) return;
        // Carried to either end of a long list, it brings the next pins into view.
        const box = list.getBoundingClientRect();
        const edge = drag.pitch / 2;
        if (event.clientY < box.top + edge) list.scrollTop -= edge;
        else if (event.clientY > box.bottom - edge) list.scrollTop += edge;
        pinCarry(list, event.clientY);
    };
    const pinMenuAsk = (
        event: ReactMouseEvent<HTMLElement>,
        kind: PinMenu["kind"],
        key: string,
    ) => {
        event.preventDefault();
        event.stopPropagation();
        const origin = event.currentTarget.querySelector<HTMLElement>("[data-menu-item]");
        if (origin && !drag) setPinMenu({ kind, key, x: event.clientX, y: event.clientY, origin });
    };
    /** How far a pin stands from its own place while one is held: that one by hand, others aside. */
    const pinShift = (index: number) => {
        if (!drag) return 0;
        if (index === drag.from) return drag.offset;
        if (index > drag.from && index <= drag.to) return -drag.pitch;
        return index < drag.from && index >= drag.to ? drag.pitch : 0;
    };
    const modelPick = (row: Row) => {
        if (row.model.disabled) return;
        if (!row.selected)
            select({
                service: row.service,
                account: row.account,
                model: row.model.id,
                effort: row.model.efforts[effortIndex(row)]?.id,
            });
        close();
    };

    /**
     * Switching the account of the service that holds the selection moves the
     * selected model onto it. An account without that model is never refused:
     * the selection moves to the account's top model, on its remembered or
     * default effort. Elsewhere a switch only changes which account's models
     * the service lists.
     */
    const accountApply = (service: ComposerModelService, account: ComposerModelAccount) => {
        if (service.id !== selection?.service) {
            setAccountShown((current) => new Map(current).set(service.id, account.id));
            return;
        }
        if (account.id === selection.account) return;
        const model = composerModelAccountModel(account, selection.model);
        if (model === undefined) return;
        const same = model.id === selection.model;
        const efforts = model.efforts.map((effort) => effort.id);
        const effort = [
            same ? selection.effort : undefined,
            remembered.get(rowKey(service.id, account.id, model.id)),
            model.effort,
            efforts[0],
        ].find((candidate) => candidate !== undefined && efforts.includes(candidate));
        select({ service: service.id, account: account.id, model: model.id, effort });
    };
    /** Steps to the neighbouring account, stopping at either end. */
    const accountStep = (service: ComposerModelService, direction: number) => {
        const current = service.accounts.findIndex((account) => account.id === accountOf(service));
        const account = service.accounts[current + direction];
        if (account !== undefined) accountApply(service, account);
    };

    /**
     * Horizontal scroll steps one choice per 48px. After a step, momentum still
     * arriving from the same flick is dropped, so one flick moves one step.
     */
    const scrollStep = (event: ReactWheelEvent, target: string) => {
        const delta = horizontalDelta(event);
        if (delta === 0) return 0;
        const state = gesture.current;
        if (state.target !== target || event.timeStamp - state.last > GESTURE_IDLE) {
            state.target = target;
            state.scrolled = 0;
        }
        state.last = event.timeStamp;
        if (event.timeStamp < state.cooldownUntil) return 0;
        state.scrolled += delta;
        if (Math.abs(state.scrolled) < STEP_SCROLL) return 0;
        const direction = Math.sign(state.scrolled);
        state.scrolled = 0;
        state.cooldownUntil = event.timeStamp + STEP_COOLDOWN;
        return direction;
    };
    const arrowStep = (event: ReactKeyboardEvent) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return 0;
        event.preventDefault();
        return event.key === "ArrowRight" ? 1 : -1;
    };
    /** Up and Down walk the items of the menu, or of the list the focus is in. */
    const itemMove = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        const from = event.target;
        const scope = from instanceof HTMLElement ? from.dataset.menuItem : undefined;
        if (!(from instanceof HTMLElement) || scope === undefined) return;
        event.preventDefault();
        const items = Array.from(
            root.current?.querySelectorAll<HTMLElement>(`[data-menu-item="${scope}"]`) ?? [],
        ).filter((item) => !(item as HTMLButtonElement).disabled);
        const next = items.indexOf(from) + (event.key === "ArrowDown" ? 1 : -1);
        items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
    };

    const usageOf = (account: ComposerModelAccount) => liveUsage?.accounts.get(account.id);
    /** A pool's accounts: the catalog's, or on Happy Cloud the usage feed's. */
    const membersOf = (account: ComposerModelAccount): readonly ComposerModelPoolMember[] =>
        account.members ?? liveUsage?.members?.get(account.id) ?? [];
    const recheck = usageWatch?.recheck ? () => usageWatch.recheck!() : undefined;
    /** Whether any account, on any service, is being read now. */
    const reading = [...(liveUsage?.accounts.values() ?? [])].some(
        (usage) => usage.refreshing === true,
    );
    /** An account says that it is one: the service's own is its default, any other is its id. */
    const accountName = (account: ComposerModelAccount) =>
        account.default ? words.defaultAccount : account.label;
    /** The pool behind a service's current account: the service's own, or as the usage feed reads it. */
    const poolOf = (service: ComposerModelService) =>
        service.pool ?? liveUsage?.pools?.get(accountOf(service));
    /*
     * A Happy Cloud provider that is its service's only account: the provider
     * itself is no choice, but which of its accounts a chat starts on is —
     * "Any account" by default, or one of them.
     */
    const routedOf = (service: ComposerModelService) =>
        service.accounts.length === 1 &&
        service.accounts[0]!.members === undefined &&
        liveUsage?.members?.has(service.accounts[0]!.id) === true;
    /** The account the selection is pinned to on this service, when it is. */
    const pinnedOf = (service: ComposerModelService) =>
        selection?.service === service.id && selection.member !== undefined
            ? liveUsage?.members
                  ?.get(selection.account)
                  ?.find((member) => member.id === selection.member)
            : undefined;
    /** Starts the chat on one of a Happy Cloud provider's accounts, or on any of them. */
    const memberApply = (
        service: ComposerModelService,
        pool: ComposerModelAccount,
        member: string | undefined,
    ) => {
        // Another provider's account moves the chat to that provider first.
        if (selection?.service !== service.id || selection.account !== pool.id) {
            const model = composerModelAccountModel(pool, selection?.model);
            if (model === undefined) return;
            props.onSelect?.({
                service: service.id,
                account: pool.id,
                model: model.id,
                ...(model.effort === undefined ? {} : { effort: model.effort }),
            });
        }
        props.onMemberSelect?.(pool.id, member);
        setAccounts(null);
    };
    /** The header names the account after its service; its full usage belongs to the account panel. */
    const accountSummary = (service: ComposerModelService) => {
        const account = service.accounts.find((candidate) => candidate.id === accountOf(service));
        if (account === undefined) return accountOf(service);
        return account.default ? words.defaultAccountLower : account.label;
    };
    /** What the header's button is called: its account, then the window it warns of. */
    const headerLabel = (service: ComposerModelService) => {
        const warning = usageWarning(liveUsage?.accounts.get(accountOf(service)));
        const account = words.serviceAccount({
            service: service.label,
            account: accountSummary(service),
        });
        return warning ? words.headerLabelWarning({ account, warning: warning.label }) : account;
    };

    const renderRow = (row: Row) => {
        const pinned = pinsOf(row).length > 0;
        const open = pinning === row.key;
        // One effort, or none, leaves nothing to choose: the pin itself toggles.
        const choice = row.model.efforts.length > 1;
        return (
            <div
                className="happy-composer-model-control__model"
                data-active={activeRow === row.key || open ? "" : undefined}
                data-pin-anchor=""
                key={row.key}
                onContextMenu={
                    props.onPinChange && !row.model.disabled
                        ? (event) => pinMenuAsk(event, "model", row.key)
                        : undefined
                }
            >
                <button
                    aria-pressed={row.selected}
                    className="happy-composer-model-control__row"
                    data-active={activeRow === row.key || open ? "" : undefined}
                    data-happy-desktop-ui="composer-model-control-row"
                    data-menu-item="model"
                    data-pinnable={props.onPinChange ? "" : undefined}
                    data-selected={row.selected ? "" : undefined}
                    disabled={row.model.disabled}
                    onClick={() => modelPick(row)}
                    type="button"
                >
                    <span className="happy-composer-model-control__name">{row.model.label}</span>
                    {row.model.ultrafast ? <Ultrafast /> : null}
                    {row.selected ? <Check /> : null}
                </button>
                {props.onPinChange && (!row.model.disabled || pinned) ? (
                    <button
                        {...(choice
                            ? { "aria-expanded": open, "aria-haspopup": "menu" as const }
                            : { "aria-pressed": pinned })}
                        aria-label={words.pinModel({ model: row.model.label })}
                        className="happy-composer-model-control__pin-toggle"
                        data-happy-desktop-ui="composer-model-control-pin-toggle"
                        data-pinned={pinned ? "" : undefined}
                        data-popup-anchor={open ? "" : undefined}
                        onClick={(event) => {
                            setAccounts(null);
                            if (choice) setPinning(open ? null : row.key);
                            else {
                                setPinning(null);
                                pinToggle(event.currentTarget, row, row.model.efforts[0]?.id);
                            }
                        }}
                        title={words.pinModel({ model: row.model.label })}
                        type="button"
                    >
                        <Pin pinned={pinned} />
                    </button>
                ) : null}
            </div>
        );
    };

    /**
     * The model's efforts beside its row, each pinned on its own. It stays open
     * as they are, so one model can be pinned at several.
     */
    const renderPinning = (row: Row) => {
        const pinned = pinsOf(row);
        return (
            <div
                aria-label={words.pinModel({ model: row.model.label })}
                className="happy-composer-model-control__popup happy-composer-model-control__pinning"
                data-happy-desktop-ui="composer-model-control-pinning"
                data-popup=""
                key={row.key}
                ref={placeAccounts}
                role="menu"
            >
                <span className="happy-composer-model-control__pinning-title">
                    {words.pinModel({ model: row.model.label })}
                </span>
                <div className="happy-composer-model-control__account-list">
                    {row.model.efforts.map((effort) => {
                        const on = pinned.some((pin) => pin.effort === effort.id);
                        return (
                            <button
                                aria-checked={on}
                                className="happy-composer-model-control__option happy-composer-model-control__pin-effort"
                                data-happy-desktop-ui="composer-model-control-pin-effort"
                                data-menu-item="pinning"
                                key={effort.id}
                                onClick={(event) => pinToggle(event.currentTarget, row, effort.id)}
                                role="menuitemcheckbox"
                                type="button"
                            >
                                <span className="happy-composer-model-control__option-main">
                                    <span className="happy-composer-model-control__name">
                                        {effort.label}
                                    </span>
                                </span>
                                <Pin pinned={on} />
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    };

    /**
     * A pool's account, under the pool on a branch from it, as a child sits in
     * the sidebar. It is not a choice: pointing at it shows its usage below the
     * list, and one that is signed out says so in place of its gauge.
     */
    const renderMember = (pool: ComposerModelAccount, member: ComposerModelPoolMember) => {
        const usage = liveUsage?.accounts.get(member.id);
        const key = memberKey(pool.id, member.id);
        return (
            <div
                aria-disabled="true"
                className="happy-composer-model-control__option happy-composer-model-control__member"
                data-happy-desktop-ui="composer-model-control-member"
                data-menu-item="account"
                data-shown={key === accountHover ? "" : undefined}
                key={member.id}
                onFocus={() => setAccountHover(key)}
                onPointerEnter={() => setAccountHover(key)}
                role="menuitem"
                tabIndex={-1}
            >
                <span aria-hidden="true" className="happy-composer-model-control__member-branch" />
                <span className="happy-composer-model-control__option-main">
                    <span className="happy-composer-model-control__name">{member.label}</span>
                    {member.kind ? (
                        <span className="happy-composer-model-control__member-kind">
                            {`· ${member.kind}`}
                        </span>
                    ) : null}
                </span>
                <ComposerModelAccountGauge usage={usage} />
            </div>
        );
    };

    /**
     * One of a Happy Cloud provider's accounts, on the same branch, as a
     * choice: the chat starts on it. One signed out or paused cannot be
     * started on and says why in place of its gauge.
     */
    const renderChoiceMember = (
        service: ComposerModelService,
        pool: ComposerModelAccount,
        member: ComposerModelPoolMember,
        checked: boolean,
    ) => {
        const usage = liveUsage?.accounts.get(member.id);
        const key = memberKey(pool.id, member.id);
        const unusable = usage?.signedOut === true || usage?.paused === true;
        return (
            <button
                aria-checked={checked}
                className="happy-composer-model-control__option happy-composer-model-control__member"
                data-happy-desktop-ui="composer-model-control-member"
                data-choice=""
                data-menu-item="account"
                data-shown={key === accountHover ? "" : undefined}
                disabled={unusable}
                key={member.id}
                onClick={() => memberApply(service, pool, member.id)}
                onFocus={() => setAccountHover(key)}
                onPointerEnter={() => setAccountHover(key)}
                role="menuitemradio"
                type="button"
            >
                <span aria-hidden="true" className="happy-composer-model-control__member-branch" />
                <span className="happy-composer-model-control__option-main">
                    <span className="happy-composer-model-control__name">{member.label}</span>
                    {member.kind ? (
                        <span className="happy-composer-model-control__member-kind">
                            {`· ${member.kind}`}
                        </span>
                    ) : null}
                    {checked ? <Check /> : null}
                </span>
                <ComposerModelAccountGauge usage={usage} />
            </button>
        );
    };

    const renderAccounts = (service: ComposerModelService) => {
        const shownMember =
            service.accounts
                .flatMap((pool) =>
                    membersOf(pool).map((member) => ({
                        key: memberKey(pool.id, member.id),
                        member,
                    })),
                )
                .find((entry) => entry.key === accountHover)?.member ??
            (accountHover === null ? pinnedOf(service) : undefined);
        const shown =
            shownMember ??
            service.accounts.find((account) => account.id === accountHover) ??
            service.accounts.find((account) => account.id === accountOf(service));
        const shownUsage = shown ? liveUsage?.accounts.get(shown.id) : undefined;
        const routedOnly = routedOf(service);
        const pickable = routedOnly && props.onMemberSelect !== undefined;
        const pinned = pinnedOf(service);
        return (
            <div
                aria-label={words.serviceAccountMenu({ service: service.label })}
                className="happy-composer-model-control__popup happy-composer-model-control__accounts"
                data-happy-desktop-ui="composer-model-control-accounts"
                data-popup=""
                data-routed={routedOnly ? "" : undefined}
                key={service.id}
                ref={placeAccounts}
                role="menu"
            >
                <div className="happy-composer-model-control__account-list">
                    {recheck ? <AccountsRecheck onRecheck={recheck} reading={reading} /> : null}
                    {routedOnly ? (
                        <span
                            className="happy-composer-model-control__routed-note"
                            data-happy-desktop-ui="composer-model-control-routed-note"
                        >
                            {words.fallsBack}
                        </span>
                    ) : null}
                    {service.accounts.map((account) => {
                        const current = account.id === accountOf(service);
                        return (
                            <Fragment key={account.id}>
                                {routedOnly ? (
                                    <button
                                        aria-checked={current && pinned === undefined}
                                        className="happy-composer-model-control__option happy-composer-model-control__routed"
                                        data-happy-desktop-ui="composer-model-control-routed"
                                        data-menu-item="account"
                                        data-shown={accountHover === account.id ? "" : undefined}
                                        onClick={() => memberApply(service, account, undefined)}
                                        onFocus={() => setAccountHover(account.id)}
                                        onPointerEnter={() => setAccountHover(account.id)}
                                        role="menuitemradio"
                                        type="button"
                                    >
                                        <span className="happy-composer-model-control__option-main">
                                            <span className="happy-composer-model-control__name">
                                                {words.anyAccount}
                                            </span>
                                            {current && pinned === undefined ? <Check /> : null}
                                        </span>
                                        <ComposerModelAccountGauge usage={usageOf(account)} />
                                    </button>
                                ) : (
                                    <button
                                        aria-checked={current}
                                        className="happy-composer-model-control__option happy-composer-model-control__account"
                                        data-happy-desktop-ui="composer-model-control-account"
                                        data-menu-item="account"
                                        data-shown={
                                            shownMember === undefined && account.id === shown?.id
                                                ? ""
                                                : undefined
                                        }
                                        onClick={(event) => {
                                            accountApply(service, account);
                                            // An account is not the last choice: the picker stays
                                            // open on that account's models, focus on its header.
                                            event.currentTarget
                                                .closest("[data-popup]")
                                                ?.parentElement?.querySelector<HTMLElement>(
                                                    "[data-popup-anchor]",
                                                )
                                                ?.focus();
                                            setAccounts(null);
                                        }}
                                        onFocus={() => setAccountHover(account.id)}
                                        onPointerEnter={() => setAccountHover(account.id)}
                                        role="menuitemradio"
                                        type="button"
                                    >
                                        <span className="happy-composer-model-control__option-main">
                                            <span className="happy-composer-model-control__name">
                                                {accountName(account)}
                                            </span>
                                            {current ? <Check /> : null}
                                        </span>
                                        <ComposerModelAccountGauge usage={usageOf(account)} />
                                    </button>
                                )}
                                {membersOf(account).length === 0 ? null : (
                                    <div
                                        aria-label={words.poolAccounts({
                                            name: accountName(account),
                                        })}
                                        className="happy-composer-model-control__members"
                                        data-happy-desktop-ui="composer-model-control-members"
                                        role="group"
                                    >
                                        {membersOf(account).map((member) =>
                                            pickable
                                                ? renderChoiceMember(
                                                      service,
                                                      account,
                                                      member,
                                                      current && pinned?.id === member.id,
                                                  )
                                                : renderMember(account, member),
                                        )}
                                    </div>
                                )}
                            </Fragment>
                        );
                    })}
                </div>
                {shown ? (
                    <div className="happy-composer-model-control__separator" role="separator" />
                ) : null}
                {shown && shownUsage?.billedPerUse !== true ? (
                    <ComposerModelAccountUsageDetails
                        now={liveUsage?.now}
                        {...(routedOnly
                            ? {
                                  title:
                                      shownMember === undefined
                                          ? words.anyAccountAverage
                                          : shownMember.label,
                              }
                            : {})}
                        reserve={service.accounts.flatMap((account) => [
                            liveUsage?.accounts.get(account.id),
                            ...membersOf(account).map((member) =>
                                liveUsage?.accounts.get(member.id),
                            ),
                        ])}
                        usage={shownUsage}
                    />
                ) : null}
            </div>
        );
    };

    const pinningRow = sections
        .flatMap((section) => section.rows)
        .find((row) => row.key === pinning);
    const pinMenuClose = () => {
        setPinMenu(null);
        if (pinMenu?.origin.isConnected) pinMenu.origin.focus({ preventScroll: true });
    };
    /**
     * What a right click offers: on a pin, the efforts to move it to and taking
     * it out; on a model row, the efforts to pin it at. A pin or row that has
     * gone meanwhile offers nothing, which takes the menu down.
     */
    const pinMenuContent = (): { items: MenuItem[]; onSelect: (id: string) => void } | null => {
        if (!pinMenu || !open) return null;
        const effortItem = (effort: ComposerModelEffort, checked: boolean): MenuItem => ({
            kind: "item",
            id: `effort:${effort.id}`,
            label: effort.label,
            checked,
        });
        const at = pinMenu.origin;
        if (pinMenu.kind === "pin") {
            const entry = pins.find((candidate) => candidate.key === pinMenu.key);
            if (!entry) return null;
            const efforts = props.onPinEffortChange ? entry.model.efforts : [];
            return {
                items: [
                    ...(efforts.length > 1
                        ? [
                              { kind: "label" as const, label: words.effort },
                              ...efforts.map((effort) =>
                                  effortItem(effort, effort.id === entry.effort?.id),
                              ),
                              { kind: "separator" as const },
                          ]
                        : []),
                    { kind: "item", id: "unpin", icon: "pushpin", label: words.unpinModel },
                ],
                onSelect: (id) => {
                    const menu = at.closest<HTMLElement>('[role="dialog"]');
                    const effort = id === "unpin" ? undefined : id.slice("effort:".length);
                    pinsGlide(at, () => {
                        setPinMenu(null);
                        if (effort === undefined) props.onPinChange?.(entry.pin, false);
                        else props.onPinEffortChange?.(entry.pin, effort);
                    });
                    // The row asked about may be gone; the keyboard stays in the menu.
                    const key = effort && pinKey({ ...entry.pin, effort });
                    const row = [...(menu?.querySelectorAll<HTMLElement>("[data-pin]") ?? [])].find(
                        (candidate) => candidate.dataset.pin === key,
                    );
                    (row ?? menu)
                        ?.querySelector<HTMLElement>("[data-menu-item]")
                        ?.focus({ preventScroll: true });
                },
            };
        }
        const row = sections
            .flatMap((section) => section.rows)
            .find((candidate) => candidate.key === pinMenu.key);
        if (!row) return null;
        const pinned = pinsOf(row);
        const title = words.pinModel({ model: row.model.label });
        const choice = row.model.efforts.length > 1;
        return {
            items: choice
                ? [
                      { kind: "label", label: title },
                      ...row.model.efforts.map((effort) =>
                          effortItem(
                              effort,
                              pinned.some((pin) => pin.effort === effort.id),
                          ),
                      ),
                  ]
                : [
                      {
                          kind: "item",
                          id: "pin",
                          icon: "pushpin",
                          label: pinned.length > 0 ? words.unpinModel : title,
                      },
                  ],
            onSelect: (id) => {
                setPinMenu(null);
                pinToggle(at, row, choice ? id.slice("effort:".length) : row.model.efforts[0]?.id);
            },
        };
    };
    const pinMenuShown = pinMenuContent();
    if (pinMenu && !pinMenuShown) setPinMenu(null);
    const accountsService = props.services.find((service) => service.id === accounts);
    const renderEfforts = (row: Row) => (
        <div
            aria-label={words.selectEffort}
            className="happy-composer-model-control__list-panel happy-composer-model-control__efforts"
            data-happy-desktop-ui="composer-model-control-efforts"
            ref={placeList}
            role="menu"
        >
            {row.model.efforts.map((effort, index) => (
                <button
                    aria-checked={index === effortCurrent}
                    className="happy-composer-model-control__option"
                    data-menu-item="effort"
                    key={effort.id}
                    onClick={() => {
                        effortPick(row, index);
                        close();
                    }}
                    role="menuitemradio"
                    type="button"
                >
                    <span className="happy-composer-model-control__option-main">
                        <span className="happy-composer-model-control__name">{effort.label}</span>
                        {index === effortCurrent ? <Check /> : null}
                    </span>
                </button>
            ))}
        </div>
    );

    return (
        <>
            <div
                className={["happy-composer-model-control", props.className]
                    .filter(Boolean)
                    .join(" ")}
                // Its Escape steps back one panel at a time, so it keeps the key
                // while it is open.
                data-escape-own={open ? "" : undefined}
                data-happy-desktop-ui="composer-model-control"
                data-open={open ? "" : undefined}
                data-opens-below={props.opensBelow ? "" : undefined}
                data-testid={props["data-testid"]}
                onKeyDown={(event) => {
                    if (!open) return;
                    itemMove(event);
                    if (event.key !== "Escape") return;
                    if (drag) pinPlace(event.currentTarget, drag.from, drag.from);
                    else if (accounts !== null || pinningRow) {
                        root.current?.querySelector<HTMLElement>("[data-popup-anchor]")?.focus();
                        popupsClose();
                    } else if (panel === "model" || panel === "effort") {
                        root.current?.querySelector<HTMLElement>("[data-panel-anchor]")?.focus();
                        setPanel("main");
                    } else {
                        close();
                        trigger.current?.focus();
                    }
                }}
                ref={root}
                style={props.style}
            >
                {props.accountNotice ? (
                    <AccountNotice
                        chiefOfStaffName={props.chiefOfStaffName ?? words.chiefOfStaff}
                        notice={props.accountNotice}
                        open={preview?.accountNoticeOpen}
                    />
                ) : null}
                <button
                    aria-expanded={hasModels ? open : undefined}
                    aria-haspopup={hasModels ? "dialog" : undefined}
                    aria-label={
                        hasModels
                            ? `${words.triggerModel({ model: modelLabel })}${effortLabel ? words.triggerEffort({ effort: effortLabel }) : ""}${warning ? words.triggerWarning({ warning: warning.label }) : ""}`
                            : modelLabel
                    }
                    className="happy-composer-model-control__trigger"
                    data-happy-desktop-ui="composer-model-control-trigger"
                    data-empty={hasModels ? undefined : ""}
                    disabled={props.disabled || !hasModels}
                    onClick={() => (open ? close() : menuOpen())}
                    ref={trigger}
                    type="button"
                >
                    {warning ? (
                        <Tooltip
                            className="happy-composer-model-control__warning"
                            label={warning.label}
                            open={preview?.usageWarningOpen}
                        >
                            <UsageRing
                                className="happy-composer-model-control__warning-ring"
                                left={warning.left}
                                tone={warning.tone}
                            />
                        </Tooltip>
                    ) : null}
                    <span className="happy-composer-model-control__summary">
                        <span>{modelLabel}</span>
                        {hasModels && effortLabel ? (
                            <span className="happy-composer-model-control__effort">
                                {effortLabel}
                            </span>
                        ) : null}
                    </span>
                    {hasModels ? (
                        <span className="happy-composer-model-control__trigger-chevron">
                            <Icon name="chevron-down" size={16} />
                        </span>
                    ) : null}
                </button>
                {hasModels && open ? (
                    <div
                        aria-label={words.configuration}
                        className="happy-composer-model-control__menu"
                        data-happy-desktop-ui="composer-model-control-menu"
                        data-pinnable={props.onPinChange ? "" : undefined}
                        role="dialog"
                    >
                        {pins.length > 0 ? (
                            <>
                                <div
                                    aria-label={words.pinnedModels}
                                    className="happy-composer-model-control__pins"
                                    data-dragging={drag ? "" : undefined}
                                    data-scrolls={pins.length > PINS_SHOWN ? "" : undefined}
                                    data-happy-desktop-ui="composer-model-control-pins"
                                    onScroll={(event) => {
                                        if (drag) pinCarry(event.currentTarget, drag.pointer);
                                    }}
                                    role="group"
                                >
                                    {pins.map((entry, index) => (
                                        <div
                                            className="happy-composer-model-control__pin"
                                            data-held={drag?.key === entry.key ? "" : undefined}
                                            data-hover={
                                                preview?.pinHover === index ? "" : undefined
                                            }
                                            data-pin={entry.key}
                                            data-sortable={pinsSortable ? "" : undefined}
                                            key={entry.key}
                                            onContextMenu={(event) =>
                                                pinMenuAsk(event, "pin", entry.key)
                                            }
                                            style={
                                                drag
                                                    ? {
                                                          transform: `translateY(${pinShift(index)}px)`,
                                                      }
                                                    : undefined
                                            }
                                        >
                                            <button
                                                aria-checked={entry.selected}
                                                aria-keyshortcuts={
                                                    pinsSortable
                                                        ? "Alt+ArrowUp Alt+ArrowDown"
                                                        : undefined
                                                }
                                                className="happy-composer-model-control__option happy-composer-model-control__quick-pick"
                                                data-happy-desktop-ui="composer-model-control-pin"
                                                data-menu-item="main"
                                                onClick={() => pinPick(entry)}
                                                onKeyDown={(event) => {
                                                    if (!event.altKey || !pinsSortable) return;
                                                    if (
                                                        event.key !== "ArrowUp" &&
                                                        event.key !== "ArrowDown"
                                                    )
                                                        return;
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    pinPlace(
                                                        event.currentTarget,
                                                        index,
                                                        index + (event.key === "ArrowUp" ? -1 : 1),
                                                    );
                                                    // Moving its node takes the focus off a row.
                                                    event.currentTarget.focus({
                                                        preventScroll: true,
                                                    });
                                                }}
                                                role="menuitemradio"
                                                type="button"
                                            >
                                                <span className="happy-composer-model-control__name">
                                                    {entry.model.label}
                                                </span>
                                                {entry.effort ? (
                                                    <span className="happy-composer-model-control__quick-pick-effort">
                                                        {entry.effort.shortLabel ??
                                                            entry.effort.label}
                                                    </span>
                                                ) : null}
                                                {/* Always laid out, so every effort ends on the same edge. */}
                                                <Check />
                                            </button>
                                            {pinsSortable ? (
                                                <span
                                                    aria-hidden="true"
                                                    className="happy-composer-model-control__pin-handle"
                                                    data-happy-desktop-ui="composer-model-control-pin-handle"
                                                    onLostPointerCapture={(event) => {
                                                        if (drag)
                                                            pinPlace(
                                                                event.currentTarget,
                                                                drag.from,
                                                                drag.to,
                                                            );
                                                    }}
                                                    onPointerCancel={(event) => {
                                                        if (drag)
                                                            pinPlace(
                                                                event.currentTarget,
                                                                drag.from,
                                                                drag.from,
                                                            );
                                                    }}
                                                    onPointerDown={(event) =>
                                                        pinHold(event, entry.key, index)
                                                    }
                                                    onPointerMove={pinCarried}
                                                    title={words.reorderPin}
                                                >
                                                    <Octicon name="grabber" size={14} />
                                                </span>
                                            ) : null}
                                        </div>
                                    ))}
                                </div>
                                <div
                                    className="happy-composer-model-control__separator"
                                    role="separator"
                                />
                            </>
                        ) : null}
                        <Setting
                            kind="model"
                            label={words.model}
                            onClick={() => panelToggle("model")}
                            open={panel === "model"}
                            value={modelLabel}
                        />
                        {selectedRow && effortLabel ? (
                            <Setting
                                kind="effort"
                                label={words.effort}
                                onClick={() => panelToggle("effort")}
                                onKeyDown={(event) => {
                                    const direction = arrowStep(event);
                                    if (direction !== 0) effortStep(selectedRow, direction);
                                }}
                                onWheel={(event) => {
                                    const direction = scrollStep(event, "effort");
                                    if (direction !== 0) effortStep(selectedRow, direction);
                                }}
                                open={panel === "effort"}
                                value={effortLabel}
                            />
                        ) : null}
                        {panel === "model" ? (
                            <div
                                aria-label={words.selectModel}
                                className="happy-composer-model-control__list-panel happy-composer-model-control__models"
                                data-happy-desktop-ui="composer-model-control-models"
                                onPointerDown={(event) => {
                                    // Pressing anywhere outside a panel and what it hangs from closes it.
                                    if (
                                        (accounts !== null || pinning !== null) &&
                                        event.target instanceof Element &&
                                        !event.target.closest("[data-popup], [data-popup-anchor]")
                                    )
                                        popupsClose();
                                }}
                                ref={placeList}
                                role="dialog"
                            >
                                <ScrollArea
                                    className="happy-composer-model-control__list"
                                    data-happy-desktop-ui="composer-model-control-list"
                                    data-scrollbar-always=""
                                    viewportClassName="happy-composer-model-control__list-viewport"
                                    viewportProps={{ onScroll: popupsClose }}
                                >
                                    <div className="happy-composer-model-control__list-content">
                                        {sections.map(({ service, rows }, index) => {
                                            const accountsOpen = accounts === service.id;
                                            const pool = poolOf(service);
                                            const showAccountName = service.omitSoleAccountName
                                                ? service.accounts.length > 1
                                                : !pool;
                                            return (
                                                <Fragment key={service.id}>
                                                    {index > 0 ? (
                                                        <div
                                                            className="happy-composer-model-control__separator"
                                                            role="separator"
                                                        />
                                                    ) : null}
                                                    <div
                                                        aria-label={service.label}
                                                        className="happy-composer-model-control__service"
                                                        data-happy-desktop-ui="composer-model-control-service"
                                                        data-selected-service={
                                                            service.id === selection?.service
                                                                ? ""
                                                                : undefined
                                                        }
                                                        role="group"
                                                    >
                                                        <div
                                                            className="happy-composer-model-control__service-header"
                                                            data-service-header={service.id}
                                                            onWheel={(event) => {
                                                                if (props.accountsReadOnly) return;
                                                                const direction = scrollStep(
                                                                    event,
                                                                    service.id,
                                                                );
                                                                if (direction !== 0)
                                                                    accountStep(service, direction);
                                                            }}
                                                        >
                                                            <button
                                                                aria-expanded={accountsOpen}
                                                                aria-haspopup="menu"
                                                                aria-label={headerLabel(service)}
                                                                className="happy-composer-model-control__text-button happy-composer-model-control__account-label"
                                                                data-focus-visible={
                                                                    preview?.accountFocus ===
                                                                    service.id
                                                                        ? ""
                                                                        : undefined
                                                                }
                                                                data-happy-desktop-ui="composer-model-control-account-label"
                                                                data-hover={
                                                                    preview?.accountButtonHover ===
                                                                    service.id
                                                                        ? ""
                                                                        : undefined
                                                                }
                                                                data-menu-item="model"
                                                                data-popup-anchor={
                                                                    accountsOpen ? "" : undefined
                                                                }
                                                                disabled={props.accountsReadOnly}
                                                                onClick={() => {
                                                                    setAccountHover(null);
                                                                    setPinning(null);
                                                                    setAccounts(
                                                                        accountsOpen
                                                                            ? null
                                                                            : service.id,
                                                                    );
                                                                }}
                                                                onKeyDown={(event) => {
                                                                    const direction =
                                                                        arrowStep(event);
                                                                    if (direction !== 0)
                                                                        accountStep(
                                                                            service,
                                                                            direction,
                                                                        );
                                                                }}
                                                                type="button"
                                                            >
                                                                <span className="happy-composer-model-control__service-name">
                                                                    {service.label}
                                                                </span>
                                                                {/* A Cloud provider names the account a chat starts on; a pool, only when there is a choice of pools. */}
                                                                {routedOf(service) ? (
                                                                    <span className="happy-composer-model-control__account-name">
                                                                        {pinnedOf(service)?.label ??
                                                                            words.anyAccount}
                                                                    </span>
                                                                ) : showAccountName ? (
                                                                    <span className="happy-composer-model-control__account-name">
                                                                        {accountSummary(service)}
                                                                    </span>
                                                                ) : null}
                                                                {/* A pool's own row carries its average; the header warns only once a window runs low. */}
                                                                <HeaderUsage
                                                                    usage={liveUsage?.accounts.get(
                                                                        accountOf(service),
                                                                    )}
                                                                />
                                                                {props.accountsReadOnly ? null : (
                                                                    <span className="happy-composer-model-control__account-chevron">
                                                                        <Icon
                                                                            name="chevron-right"
                                                                            size={12}
                                                                        />
                                                                    </span>
                                                                )}
                                                            </button>
                                                        </div>
                                                        {rows.map(renderRow)}
                                                    </div>
                                                </Fragment>
                                            );
                                        })}
                                    </div>
                                </ScrollArea>
                                {props.onAccountsManage ? (
                                    <div className="happy-composer-model-control__footer">
                                        <div
                                            className="happy-composer-model-control__separator"
                                            role="separator"
                                        />
                                        <button
                                            className="happy-composer-model-control__footer-action"
                                            data-happy-desktop-ui="composer-model-control-accounts-manage"
                                            data-menu-item="model"
                                            disabled={manage.pending}
                                            onClick={() => {
                                                const accountsManage = props.onAccountsManage;
                                                if (!accountsManage) return;
                                                setManage({ pending: true });
                                                accountsManage().then(
                                                    () => {
                                                        setManage({ pending: false });
                                                        close();
                                                    },
                                                    (error: unknown) =>
                                                        setManage({
                                                            pending: false,
                                                            error: failureMessage(
                                                                error,
                                                                words.openFailed({
                                                                    name:
                                                                        props.chiefOfStaffName ??
                                                                        words.chiefOfStaff,
                                                                }),
                                                            ),
                                                        }),
                                                );
                                            }}
                                            type="button"
                                        >
                                            <span className="happy-composer-model-control__name">
                                                {words.manageAccounts}
                                            </span>
                                        </button>
                                        {manage.error ? (
                                            <span
                                                className="happy-composer-model-control__footer-error"
                                                role="alert"
                                            >
                                                {manage.error}
                                            </span>
                                        ) : null}
                                    </div>
                                ) : null}
                                {accountsService ? renderAccounts(accountsService) : null}
                                {pinningRow ? renderPinning(pinningRow) : null}
                            </div>
                        ) : null}
                        {panel === "effort" && selectedRow ? renderEfforts(selectedRow) : null}
                    </div>
                ) : null}
            </div>
            {pinMenu && pinMenuShown ? (
                <ContextMenu
                    data-testid="composer-model-control-pin-menu"
                    items={pinMenuShown.items}
                    onClose={pinMenuClose}
                    onSelect={pinMenuShown.onSelect}
                    x={pinMenu.x}
                    y={pinMenu.y}
                />
            ) : null}
        </>
    );
}
