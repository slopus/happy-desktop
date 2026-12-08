import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { TaskLayout } from "../happyAgentConnection/taskLayout.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import type {
    HappyAgentBotSubtask,
    HappyAgentLayoutOwner,
    HappyAgentSessionId,
    HappyAgentTask,
} from "./happyAgentTypes.js";

declare const happyAgentTaskLayoutTabIdBrand: unique symbol;

/**
 * Branded identifier of one tab in a task's layout. The client names a new
 * tab itself (2-96 lowercase letters and digits, starting with a letter,
 * inside the server's 1-64 of `[A-Za-z0-9_-]`), so a retried write carries
 * the same tabs its first attempt did.
 */
export type HappyAgentTaskLayoutTabId = string & {
    readonly [happyAgentTaskLayoutTabIdBrand]: true;
};

/** How a file tab shows its file: its text, its changes, rendered media, or a page. */
export type HappyAgentTaskLayoutFileView = "file" | "diff" | "media" | "document";

/** One thing a pane of a task shows. */
export type HappyAgentTaskLayoutTab =
    | {
          readonly id: HappyAgentTaskLayoutTabId;
          readonly kind: "chat";
          readonly agentId: HappyAgentSessionId;
      }
    | {
          readonly id: HappyAgentTaskLayoutTabId;
          readonly kind: "artifact";
          readonly artifactId: HappyAgentArtifactId;
          /** The version it is held at; null follows the latest. */
          readonly version: number | null;
      }
    | {
          readonly id: HappyAgentTaskLayoutTabId;
          readonly kind: "browser";
          readonly agentId: HappyAgentSessionId;
          readonly url: string;
      }
    | {
          readonly id: HappyAgentTaskLayoutTabId;
          readonly kind: "files";
          /** Whose folder: its tree and its changes. */
          readonly agentId: HappyAgentSessionId;
      }
    | {
          readonly id: HappyAgentTaskLayoutTabId;
          readonly kind: "file";
          readonly agentId: HappyAgentSessionId;
          /** Relative to the agent's folder. */
          readonly path: string;
          readonly view: HappyAgentTaskLayoutFileView;
      };

export type HappyAgentTaskLayoutPaneName = "main" | "side";

/** A pane's tabs, never empty, and the one of them it shows. */
export interface HappyAgentTaskLayoutPane {
    readonly tabs: readonly HappyAgentTaskLayoutTab[];
    readonly active: HappyAgentTaskLayoutTabId;
}

/**
 * How a split shares its room: whole-number parts (1-16) that follow the
 * window, or the side pane held at a pixel width (120-4096) with main taking
 * the rest.
 */
export type HappyAgentTaskLayoutSize =
    | { readonly kind: "ratio"; readonly main: number; readonly side: number }
    | { readonly kind: "fixed"; readonly side: number };

/**
 * What a task shows beyond its plain chat, the same for everyone on it. A
 * task without one (`null`) is that chat.
 */
export type HappyAgentTaskLayout =
    | { readonly kind: "single"; readonly main: HappyAgentTaskLayoutPane }
    | {
          readonly kind: "split";
          readonly main: HappyAgentTaskLayoutPane;
          readonly side: HappyAgentTaskLayoutPane;
          /**
           * Null until a person sizes it or opens a file beside main; see
           * `happyAgentTaskLayoutSizeShown` and `happyAgentTaskLayoutTabOpen`.
           */
          readonly size: HappyAgentTaskLayoutSize | null;
          readonly sideCollapsed: boolean;
      };

/** The server's limits, which a layout this client sends never exceeds. */
const TABS_MAX = 64;
const RATIO_PART_MAX = 16;
const FIXED_SIDE_MIN = 120;
const FIXED_SIDE_MAX = 4096;
const FILE_PATH_MAX_BYTES = 4096;

/**
 * What a split is drawn at before anyone has sized it, whatever is in front.
 * A task's layout and a local project's panel share it.
 */
export const HAPPY_AGENT_TASK_LAYOUT_DEFAULT_SIZE: HappyAgentTaskLayoutSize = {
    kind: "ratio",
    main: 2,
    side: 1,
};

/**
 * What a split is given when a person opens a file beside main while nobody
 * has sized it: half the room. It is stored, so it holds when the file closes
 * or another tab comes to the front, and a size already set is never touched.
 */
export const HAPPY_AGENT_TASK_LAYOUT_FILE_SIZE: HappyAgentTaskLayoutSize = {
    kind: "ratio",
    main: 1,
    side: 1,
};

/** The id the chat of a stored `overlay` takes as the side pane's tab. */
const DOCKED_CHAT_TAB = "dockedchat";

/**
 * The layout as the server stated it, with this client's identifiers. The
 * connection's reader has already refused anything unreadable, so a `single`
 * or a `split` only gains the brands.
 *
 * This client does not float a chat over main. A stored `overlay`, which the
 * server still keeps and its agent tools still make, is drawn as the split it
 * stands for: main as it is, and the floated chat as the side pane's one tab.
 * Nothing is written for that; the next change a person makes is made to the
 * split and stores it. The chat's tab takes the same id every time, so the
 * same stored layout always reads as the same split.
 */
export function happyAgentTaskLayoutProject(
    layout: TaskLayout | null | undefined,
): HappyAgentTaskLayout | null | undefined {
    if (layout?.kind !== "overlay") return layout as HappyAgentTaskLayout | null | undefined;
    const main = layout.main as HappyAgentTaskLayoutPane;
    let id = DOCKED_CHAT_TAB;
    for (let n = 2; main.tabs.some((tab) => tab.id === id); n++) id = `${DOCKED_CHAT_TAB}${n}`;
    const chat: HappyAgentTaskLayoutTab = {
        id: id as HappyAgentTaskLayoutTabId,
        kind: "chat",
        agentId: layout.agentId as HappyAgentSessionId,
    };
    return {
        kind: "split",
        main,
        side: { tabs: [chat], active: chat.id },
        size: null,
        sideCollapsed: false,
    };
}

/**
 * The task or subtask that owns a layout. Both carry the same fields a layout
 * is drawn from: its own agent's conversation, the folder it works in, its
 * subtasks, and the layout itself.
 */
export function happyAgentLayoutOwnerEntry(
    owner: HappyAgentLayoutOwner,
): HappyAgentTask | HappyAgentBotSubtask {
    return owner.kind === "task" ? owner.task : owner.subtask;
}

/**
 * Whether `path` names a file the way a file tab may: relative to the agent's
 * folder, 1-4096 bytes, without an empty, `.` or `..` segment.
 */
export function happyAgentTaskLayoutFilePathValid(path: string): boolean {
    const bytes = new TextEncoder().encode(path).length;
    return (
        bytes >= 1 &&
        bytes <= FILE_PATH_MAX_BYTES &&
        path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..")
    );
}

const tabIdCreate = cuid2Create(Date.now);

/** A fresh tab identifier the server accepts. */
export function happyAgentTaskLayoutTabIdCreate(): HappyAgentTaskLayoutTabId {
    return tabIdCreate() as HappyAgentTaskLayoutTabId;
}

/** The plain chat's one tab carries this id when it is drawn without a stored layout. */
const PLAIN_CHAT_TAB = "chat" as HappyAgentTaskLayoutTabId;

/**
 * Names a layout's shared side pane as viewers see it: whose layout it is,
 * whether there is one, whether it is folded, and which of its tabs is in
 * front. Two layouts with the same name show the same side pane; a change of
 * name is the pane having changed, whoever changed it. A subtask working in
 * its parent's folder shares that folder's panel, so the owner is named too:
 * a view opened beside one's pane is not left open beside the other's.
 */
export function happyAgentTaskLayoutSideKey(
    layout: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
): string {
    const shown = happyAgentTaskLayoutShown(layout, ownAgentId);
    return shown.kind === "split"
        ? `${ownAgentId}:split:${shown.sideCollapsed ? "folded" : "shown"}:${shown.side.active}`
        : `${ownAgentId}:none`;
}

/** A task's layout to draw: its stored one, or its plain chat as a lone tab in main. */
export function happyAgentTaskLayoutShown(
    layout: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
): HappyAgentTaskLayout {
    return (
        layout ?? {
            kind: "single",
            main: {
                tabs: [{ id: PLAIN_CHAT_TAB, kind: "chat", agentId: ownAgentId }],
                active: PLAIN_CHAT_TAB,
            },
        }
    );
}

/**
 * What a split is drawn at: its stored size, or the default where it has
 * none. Which tab is in front never changes it, so switching tabs never
 * resizes the split.
 */
export function happyAgentTaskLayoutSizeShown(
    layout: Extract<HappyAgentTaskLayout, { kind: "split" }>,
): HappyAgentTaskLayoutSize {
    return layout.size ?? HAPPY_AGENT_TASK_LAYOUT_DEFAULT_SIZE;
}

/**
 * What a tab points at, for the server's one-of-each rules: one chat per
 * agent, one tab per artifact, one Files per agent, one tab per file. A
 * browser page may be open twice.
 */
function targetOf(tab: HappyAgentTaskLayoutTab): string | undefined {
    switch (tab.kind) {
        case "chat":
            return `chat:${tab.agentId}`;
        case "artifact":
            return `artifact:${tab.artifactId}`;
        case "files":
            return `files:${tab.agentId}`;
        case "file":
            return `file:${tab.agentId}:${tab.path}`;
        case "browser":
            return undefined;
    }
}

function panesOf(layout: HappyAgentTaskLayout): readonly HappyAgentTaskLayoutPane[] {
    return layout.kind === "split" ? [layout.main, layout.side] : [layout.main];
}

/** Which pane holds a tab, if any. */
export function happyAgentTaskLayoutPaneOf(
    layout: HappyAgentTaskLayout,
    tabId: HappyAgentTaskLayoutTabId,
): HappyAgentTaskLayoutPaneName | undefined {
    if (layout.main.tabs.some((tab) => tab.id === tabId)) return "main";
    if (layout.kind === "split" && layout.side.tabs.some((tab) => tab.id === tabId)) return "side";
    return undefined;
}

function paneOf(
    tabs: readonly HappyAgentTaskLayoutTab[],
    active: HappyAgentTaskLayoutTabId | undefined,
): HappyAgentTaskLayoutPane | undefined {
    const first = tabs[0];
    if (first === undefined) return undefined;
    return { tabs, active: tabs.some((tab) => tab.id === active) ? active! : first.id };
}

function sizeClamp(size: HappyAgentTaskLayoutSize | null): HappyAgentTaskLayoutSize | null {
    return size === null ? null : happyAgentTaskLayoutSizeClamp(size);
}

/** A size within the server's bounds: whole parts of 1-16, or a side of 120-4096px. */
export function happyAgentTaskLayoutSizeClamp(
    size: HappyAgentTaskLayoutSize,
): HappyAgentTaskLayoutSize {
    const part = (value: number) => Math.min(RATIO_PART_MAX, Math.max(1, Math.round(value)));
    return size.kind === "ratio"
        ? { kind: "ratio", main: part(size.main), side: part(size.side) }
        : {
              kind: "fixed",
              side: Math.min(FIXED_SIDE_MAX, Math.max(FIXED_SIDE_MIN, Math.round(size.side))),
          };
}

/**
 * The layout the server would keep for these panes, so nothing this client
 * sends is refused: one tab per target and a fresh id for a repeated one, no
 * empty pane, an active tab that is in
 * its pane, a size within bounds, and `null` for the plain chat, which is
 * what the server stores for it. A layout over the tab limit keeps every tab:
 * dropping one would close someone's tab for everyone, so it is refused
 * instead (see `happyAgentTaskLayoutTabsOver`).
 */
function layoutMake(
    ownAgentId: HappyAgentSessionId,
    shape:
        | { readonly kind: "single"; readonly main: HappyAgentTaskLayoutPane }
        | {
              readonly kind: "split";
              readonly main: HappyAgentTaskLayoutPane;
              readonly side: HappyAgentTaskLayoutPane;
              readonly size: HappyAgentTaskLayoutSize | null;
              readonly sideCollapsed: boolean;
          },
): HappyAgentTaskLayout | null {
    const targets = new Set<string>();
    const ids = new Set<string>();
    const clean = (pane: HappyAgentTaskLayoutPane): HappyAgentTaskLayoutPane | undefined => {
        const tabs: HappyAgentTaskLayoutTab[] = [];
        for (const tab of pane.tabs) {
            const target = targetOf(tab);
            if (target !== undefined && targets.has(target)) continue;
            if (target !== undefined) targets.add(target);
            const kept = ids.has(tab.id) ? { ...tab, id: happyAgentTaskLayoutTabIdCreate() } : tab;
            ids.add(kept.id);
            tabs.push(kept);
        }
        return paneOf(tabs, pane.active);
    };
    const main = clean(shape.main);
    if (shape.kind === "split") {
        const side = clean(shape.side);
        if (main !== undefined && side !== undefined)
            return {
                kind: "split",
                main,
                side,
                size: sizeClamp(shape.size),
                sideCollapsed: shape.sideCollapsed,
            };
        const only = main ?? side;
        return only === undefined ? null : plainOrSingle(only, ownAgentId);
    }
    return main === undefined ? null : plainOrSingle(main, ownAgentId);
}

function plainOrSingle(
    main: HappyAgentTaskLayoutPane,
    ownAgentId: HappyAgentSessionId,
): HappyAgentTaskLayout | null {
    const only = main.tabs.length === 1 ? main.tabs[0] : undefined;
    return only?.kind === "chat" && only.agentId === ownAgentId ? null : { kind: "single", main };
}

/** Whether a layout has more tabs than the server keeps, which it refuses. */
export function happyAgentTaskLayoutTabsOver(layout: HappyAgentTaskLayout | null): boolean {
    if (layout === null) return false;
    const side = layout.kind === "split" ? layout.side.tabs.length : 0;
    return layout.main.tabs.length + side > TABS_MAX;
}

/** The same layout, cleaned the way the server would keep it; see `layoutMake`. */
export function happyAgentTaskLayoutNormalise(
    layout: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
): HappyAgentTaskLayout | null {
    return layout === null ? null : layoutMake(ownAgentId, layout);
}

/** Whether two layouts say the same thing, field for field. */
export function happyAgentTaskLayoutSame(
    left: HappyAgentTaskLayout | null,
    right: HappyAgentTaskLayout | null,
): boolean {
    return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * A layout without a side pane gaining one with `tab` in front, as the
 * server's `open_task_tab` makes it: main keeps its tabs and the one it shows.
 */
function sideOpened(
    main: HappyAgentTaskLayoutPane,
    tab: HappyAgentTaskLayoutTab,
    ownAgentId: HappyAgentSessionId,
): HappyAgentTaskLayout | null {
    return layoutMake(ownAgentId, {
        kind: "split",
        main,
        side: { tabs: [tab], active: tab.id },
        size: null,
        sideCollapsed: false,
    });
}

/** `layout` with `pane` replaced, made again so the result is a layout the server keeps. */
function paneReplace(
    layout: HappyAgentTaskLayout,
    name: HappyAgentTaskLayoutPaneName,
    pane: HappyAgentTaskLayoutPane,
    ownAgentId: HappyAgentSessionId,
): HappyAgentTaskLayout | null {
    if (name === "side")
        return layout.kind === "split" ? layoutMake(ownAgentId, { ...layout, side: pane }) : layout;
    return layoutMake(ownAgentId, { ...layout, main: pane });
}

/** `pane` without `tabId`; the neighbour sliding into its place comes to the front. */
function tabRemoved(
    pane: HappyAgentTaskLayoutPane,
    tabId: HappyAgentTaskLayoutTabId,
): HappyAgentTaskLayoutPane {
    const at = pane.tabs.findIndex((tab) => tab.id === tabId);
    if (at < 0) return pane;
    const tabs = pane.tabs.filter((tab) => tab.id !== tabId);
    const active =
        pane.active === tabId
            ? (tabs[Math.min(at, tabs.length - 1)]?.id ?? pane.active)
            : pane.active;
    return { tabs, active };
}

/** Brings a tab to the front of its pane. */
export function happyAgentTaskLayoutTabSelect(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    tabId: HappyAgentTaskLayoutTabId,
): HappyAgentTaskLayout | null {
    const layout = happyAgentTaskLayoutShown(stored, ownAgentId);
    const name = happyAgentTaskLayoutPaneOf(layout, tabId);
    if (name === undefined) return stored;
    const pane =
        name === "main" ? layout.main : (layout as { side: HappyAgentTaskLayoutPane }).side;
    return paneReplace(layout, name, { ...pane, active: tabId }, ownAgentId);
}

/**
 * Closes a tab. A pane left empty leaves the layout: the other pane is all of
 * it. The last tab closing leaves the plain chat.
 */
export function happyAgentTaskLayoutTabClose(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    tabId: HappyAgentTaskLayoutTabId,
): HappyAgentTaskLayout | null {
    if (stored === null) return null;
    const without = (pane: HappyAgentTaskLayoutPane) => tabRemoved(pane, tabId);
    return layoutMake(
        ownAgentId,
        stored.kind === "split"
            ? { ...stored, main: without(stored.main), side: without(stored.side) }
            : { ...stored, main: without(stored.main) },
    );
}

/**
 * Moves a tab to `to`, at `index` among that pane's tabs or after the last,
 * and brings it to the front there. Moving to the side of a layout without
 * one opens the side pane with it (see `sideOpened`). Moving within a pane
 * reorders it.
 *
 * A side pane's one tab, not a chat, moved to main as a whole (no `index`)
 * while main holds only the task's own chat trades places with that chat: the
 * document takes the room and the chat stays at hand beside it. Dropped into
 * main's strip at a slot, it is a tab among tabs.
 */
export function happyAgentTaskLayoutTabMove(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    tabId: HappyAgentTaskLayoutTabId,
    to: HappyAgentTaskLayoutPaneName,
    index?: number,
): HappyAgentTaskLayout | null {
    const layout = happyAgentTaskLayoutShown(stored, ownAgentId);
    const from = happyAgentTaskLayoutPaneOf(layout, tabId);
    if (from === undefined) return stored;
    const tab = panesOf(layout)
        .flatMap((pane) => pane.tabs)
        .find((candidate) => candidate.id === tabId)!;
    const insert = (pane: HappyAgentTaskLayoutPane | undefined): HappyAgentTaskLayoutPane => {
        const tabs = (pane?.tabs ?? []).filter((candidate) => candidate.id !== tabId);
        tabs.splice(Math.min(index ?? tabs.length, tabs.length), 0, tab);
        return { tabs, active: tabId };
    };
    const remove = (pane: HappyAgentTaskLayoutPane) => tabRemoved(pane, tabId);
    if (layout.kind !== "split") {
        if (to === "main") return paneReplace(layout, "main", insert(layout.main), ownAgentId);
        return sideOpened(remove(layout.main), tab, ownAgentId);
    }
    const mainOnly = layout.main.tabs.length === 1 ? layout.main.tabs[0] : undefined;
    if (
        to === "main" &&
        from === "side" &&
        index === undefined &&
        layout.side.tabs.length === 1 &&
        tab.kind !== "chat" &&
        mainOnly?.kind === "chat" &&
        mainOnly.agentId === ownAgentId
    )
        return layoutMake(ownAgentId, {
            ...layout,
            main: { tabs: [tab], active: tab.id },
            side: { tabs: [mainOnly], active: mainOnly.id },
            sideCollapsed: false,
        });
    const main =
        to === "main" ? insert(layout.main) : from === "main" ? remove(layout.main) : layout.main;
    const side =
        to === "side" ? insert(layout.side) : from === "side" ? remove(layout.side) : layout.side;
    return layoutMake(ownAgentId, {
        ...layout,
        main,
        side,
        sideCollapsed: to === "side" ? false : layout.sideCollapsed,
    });
}

/** A tab to open, before it has an identifier. */
export type HappyAgentTaskLayoutTabOpen = HappyAgentTaskLayoutTab extends infer Tab
    ? Tab extends HappyAgentTaskLayoutTab
        ? Omit<Tab, "id">
        : never
    : never;

/**
 * Opens something in `pane`, after the tab in front there, and brings it to
 * the front. What is open already, anywhere in the layout, is brought to the
 * front where it is instead, and a file opened again in another view takes
 * that view. Opening to the side shows the side pane.
 *
 * A file that ends up in front of the side pane of a split nobody has sized
 * gives the split half the room, in the same change, as the server's
 * `open_task_tab` does. Nothing else opened, and no move, ever sizes it.
 */
export function happyAgentTaskLayoutTabOpen(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    opened: HappyAgentTaskLayoutTabOpen,
    pane: HappyAgentTaskLayoutPaneName,
): HappyAgentTaskLayout | null {
    const next = tabOpen(stored, ownAgentId, opened, pane);
    if (opened.kind !== "file" || pane !== "side" || next?.kind !== "split" || next.size !== null)
        return next;
    const front = next.side.tabs.find((tab) => tab.id === next.side.active);
    return front?.kind === "file" && front.agentId === opened.agentId && front.path === opened.path
        ? { ...next, size: HAPPY_AGENT_TASK_LAYOUT_FILE_SIZE }
        : next;
}

function tabOpen(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    opened: HappyAgentTaskLayoutTabOpen,
    pane: HappyAgentTaskLayoutPaneName,
): HappyAgentTaskLayout | null {
    const layout = happyAgentTaskLayoutShown(stored, ownAgentId);
    const candidate = {
        ...opened,
        id: happyAgentTaskLayoutTabIdCreate(),
    } as HappyAgentTaskLayoutTab;
    const target = targetOf(candidate);
    if (target !== undefined) {
        for (const name of ["main", "side"] as const) {
            const open =
                name === "main" ? layout.main : layout.kind === "split" ? layout.side : undefined;
            const found = open?.tabs.find((tab) => targetOf(tab) === target);
            if (open === undefined || found === undefined) continue;
            const tabs = open.tabs.map((tab) =>
                tab === found ? ({ ...candidate, id: found.id } as HappyAgentTaskLayoutTab) : tab,
            );
            const next = paneReplace(layout, name, { tabs, active: found.id }, ownAgentId);
            return next?.kind === "split" && name === "side"
                ? { ...next, sideCollapsed: false }
                : next;
        }
    }
    const after = (into: HappyAgentTaskLayoutPane): HappyAgentTaskLayoutPane => {
        const tabs = [...into.tabs];
        tabs.splice(tabs.findIndex((tab) => tab.id === into.active) + 1, 0, candidate);
        return { tabs, active: candidate.id };
    };
    if (pane === "main") return paneReplace(layout, "main", after(layout.main), ownAgentId);
    if (layout.kind === "split")
        return layoutMake(ownAgentId, {
            ...layout,
            side: after(layout.side),
            sideCollapsed: false,
        });
    return sideOpened(layout.main, candidate, ownAgentId);
}

/** Sets the split's size; the person's, kept from then on. */
export function happyAgentTaskLayoutSizeSet(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    size: HappyAgentTaskLayoutSize,
): HappyAgentTaskLayout | null {
    return stored?.kind === "split" ? layoutMake(ownAgentId, { ...stored, size }) : stored;
}

/** Folds the side pane away, or shows it again. */
export function happyAgentTaskLayoutSideCollapsedSet(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    sideCollapsed: boolean,
): HappyAgentTaskLayout | null {
    return stored?.kind === "split" ? layoutMake(ownAgentId, { ...stored, sideCollapsed }) : stored;
}

/**
 * Moves `agentId`'s chat out of main to the side pane, in front there, where
 * main keeps something else to show: what main shows takes the room and the
 * chat stays at hand beside it.
 */
export function happyAgentTaskLayoutChatBeside(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    agentId: HappyAgentSessionId,
): HappyAgentTaskLayout | null {
    const { main } = happyAgentTaskLayoutShown(stored, ownAgentId);
    const chat = main.tabs.find((tab) => tab.kind === "chat" && tab.agentId === agentId);
    return chat === undefined || main.tabs.length < 2
        ? stored
        : happyAgentTaskLayoutTabMove(stored, ownAgentId, chat.id, "side");
}
