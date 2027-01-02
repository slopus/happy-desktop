import { agentContextFilePathValid } from "happy-desktop-client";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import { happyAgentPreviewIdRead } from "../previews/previewRead.js";
import type { HappyAgentPreviewId } from "../previews/previewTypes.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { happyAgentBrowserUrl } from "./happyAgentBrowserUrl.js";
import type {
    HappyAgentBotSubtask,
    HappyAgentBrowserPlace,
    HappyAgentLayoutOwner,
    HappyAgentSessionId,
    HappyAgentTask,
} from "./happyAgentTypes.js";

declare const happyAgentTaskLayoutTabIdBrand: unique symbol;

/** Branded identifier of one tab in a task's layout, named when the tab opens. */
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
          /** Where the page is browsed from; only the reader changes it. */
          readonly place: HappyAgentBrowserPlace;
      }
    | {
          readonly id: HappyAgentTaskLayoutTabId;
          readonly kind: "preview";
          /** A web page or screen stream an agent opened on its computer. */
          readonly previewId: HappyAgentPreviewId;
          /** The agent that opened it. */
          readonly agentId: HappyAgentSessionId;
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
          /** Relative to the agent's folder or an absolute task context path. */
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
 * window, the side pane held at a pixel width (120-4096) with main taking
 * the rest, or the side pane as wide as the window's sidebar, following it
 * as the sidebar is resized.
 */
export type HappyAgentTaskLayoutSize =
    | { readonly kind: "ratio"; readonly main: number; readonly side: number }
    | { readonly kind: "fixed"; readonly side: number }
    | { readonly kind: "sidebar" };

/**
 * What the reader's window on a task shows beyond its plain chat, kept on
 * this machine alone. A window without one (`null`) is that chat.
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

/** The bounds a layout is kept within. */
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

/**
 * What a split is drawn at before anyone has sized it. Beside what a task
 * holds, such as a document, it is the half an opened file is given.
 */
export function happyAgentTaskLayoutSizeDefault(content: boolean): HappyAgentTaskLayoutSize {
    return content ? HAPPY_AGENT_TASK_LAYOUT_FILE_SIZE : HAPPY_AGENT_TASK_LAYOUT_DEFAULT_SIZE;
}

/** The plain chat's one tab carries this id when it is drawn without a stored layout. */
const PLAIN_CHAT_TAB = "chat" as HappyAgentTaskLayoutTabId;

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
 * folder or within /context, 1-4096 bytes, without an empty, `.` or `..` segment.
 */
export function happyAgentTaskLayoutFilePathValid(path: string): boolean {
    const bytes = new TextEncoder().encode(path).length;
    return (
        bytes >= 1 &&
        bytes <= FILE_PATH_MAX_BYTES &&
        (agentContextFilePathValid(path) ||
            path
                .split("/")
                .every((segment) => segment !== "" && segment !== "." && segment !== ".."))
    );
}

const tabIdCreate = cuid2Create(Date.now);

/** A fresh tab identifier. */
export function happyAgentTaskLayoutTabIdCreate(): HappyAgentTaskLayoutTabId {
    return tabIdCreate() as HappyAgentTaskLayoutTabId;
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
 * resizes the split. `content` says whether the task holds something.
 */
export function happyAgentTaskLayoutSizeShown(
    layout: Extract<HappyAgentTaskLayout, { kind: "split" }>,
    content: boolean,
): HappyAgentTaskLayoutSize {
    return layout.size ?? happyAgentTaskLayoutSizeDefault(content);
}

/**
 * What a tab points at, for the one-of-each rules: one chat per
 * agent, one tab per artifact, one Files per agent, one tab per file, one
 * tab per preview. A browser page may be open twice.
 */
function targetOf(tab: HappyAgentTaskLayoutTab): string | undefined {
    switch (tab.kind) {
        case "chat":
            return `chat:${tab.agentId}`;
        case "artifact":
            return `artifact:${tab.artifactId}`;
        case "files":
            return `files:${tab.agentId}`;
        case "preview":
            return `preview:${tab.previewId}`;
        case "file":
            return `file:${tab.agentId}:${tab.path}`;
        case "browser":
            return undefined;
    }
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

/** A size within bounds: whole parts of 1-16, or a side of 120-4096px. */
export function happyAgentTaskLayoutSizeClamp(
    size: HappyAgentTaskLayoutSize,
): HappyAgentTaskLayoutSize {
    const part = (value: number) => Math.min(RATIO_PART_MAX, Math.max(1, Math.round(value)));
    switch (size.kind) {
        case "ratio":
            return { kind: "ratio", main: part(size.main), side: part(size.side) };
        case "fixed":
            return {
                kind: "fixed",
                side: Math.min(FIXED_SIDE_MAX, Math.max(FIXED_SIDE_MIN, Math.round(size.side))),
            };
        case "sidebar":
            return size;
    }
}

/** Whether two sizes share the room the same way. */
export function happyAgentTaskLayoutSizeSame(
    left: HappyAgentTaskLayoutSize | undefined,
    right: HappyAgentTaskLayoutSize | undefined,
): boolean {
    if (left === undefined || right === undefined) return left === right;
    switch (left.kind) {
        case "ratio":
            return right.kind === "ratio" && left.main === right.main && left.side === right.side;
        case "fixed":
            return right.kind === "fixed" && left.side === right.side;
        case "sidebar":
            return right.kind === "sidebar";
    }
}

/**
 * The layout kept for these panes: one tab per target and a fresh id for a
 * repeated one, no empty pane, an active tab that is in its pane, a size
 * within bounds, and `null` for the plain chat. A layout over the tab limit
 * keeps every tab: dropping one would close a tab the reader opened, so it is
 * refused instead (see `happyAgentTaskLayoutTabsOver`).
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

/** Whether a layout has more tabs than one keeps; a change to it is refused. */
export function happyAgentTaskLayoutTabsOver(layout: HappyAgentTaskLayout | null): boolean {
    if (layout === null) return false;
    const side = layout.kind === "split" ? layout.side.tabs.length : 0;
    return layout.main.tabs.length + side > TABS_MAX;
}

/** The same layout, cleaned the way it is kept; see `layoutMake`. */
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

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function wholeNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function fileView(value: unknown): value is HappyAgentTaskLayoutFileView {
    return value === "file" || value === "diff" || value === "media" || value === "document";
}

function tabParse(value: unknown): HappyAgentTaskLayoutTab | undefined {
    const tab = recordOf(value);
    if (tab === undefined || typeof tab.id !== "string" || tab.id.length === 0) return undefined;
    const id = tab.id as HappyAgentTaskLayoutTabId;
    const agentId =
        typeof tab.agentId === "string" ? (tab.agentId as HappyAgentSessionId) : undefined;
    if (tab.kind === "chat" && agentId !== undefined) return { id, kind: "chat", agentId };
    if (tab.kind === "files" && agentId !== undefined) return { id, kind: "files", agentId };
    if (
        tab.kind === "artifact" &&
        typeof tab.artifactId === "string" &&
        (tab.version === null || wholeNumber(tab.version))
    )
        return {
            id,
            kind: "artifact",
            artifactId: tab.artifactId as HappyAgentArtifactId,
            version: tab.version,
        };
    if (tab.kind === "browser" && agentId !== undefined && typeof tab.url === "string")
        return {
            id,
            kind: "browser",
            agentId,
            url: tab.url,
            place: tab.place === "computer" ? "computer" : "local",
        };
    const previewId = happyAgentPreviewIdRead(tab.previewId);
    if (tab.kind === "preview" && agentId !== undefined && previewId !== undefined)
        return { id, kind: "preview", previewId, agentId };
    if (
        tab.kind === "file" &&
        agentId !== undefined &&
        typeof tab.path === "string" &&
        happyAgentTaskLayoutFilePathValid(tab.path) &&
        fileView(tab.view)
    )
        return { id, kind: "file", agentId, path: tab.path, view: tab.view };
    return undefined;
}

function paneParse(value: unknown): HappyAgentTaskLayoutPane | undefined {
    const pane = recordOf(value);
    if (pane === undefined || typeof pane.active !== "string" || !Array.isArray(pane.tabs))
        return undefined;
    const tabs: HappyAgentTaskLayoutTab[] = [];
    for (const entry of pane.tabs) {
        const tab = tabParse(entry);
        if (tab === undefined) return undefined;
        tabs.push(tab);
    }
    if (!tabs.some((tab) => tab.id === pane.active)) return undefined;
    return { tabs, active: pane.active as HappyAgentTaskLayoutTabId };
}

function sizeParse(value: unknown): HappyAgentTaskLayoutSize | null | undefined {
    if (value === null) return null;
    const size = recordOf(value);
    if (size?.kind === "ratio" && wholeNumber(size.main) && wholeNumber(size.side))
        return { kind: "ratio", main: size.main, side: size.side };
    if (size?.kind === "fixed" && wholeNumber(size.side)) return { kind: "fixed", side: size.side };
    if (size?.kind === "sidebar") return { kind: "sidebar" };
    return undefined;
}

/**
 * A window's layout as an earlier run kept it, or `undefined` where `value`
 * is not one this client keeps: a split with `ownAgentId`'s chat alone in
 * main. The record may come from an older version, so it is read rather than
 * trusted, and one that is not that shape is forgotten.
 */
export function happyAgentTaskLayoutParse(
    value: unknown,
    ownAgentId: HappyAgentSessionId,
): HappyAgentTaskLayout | undefined {
    const layout = recordOf(value);
    const main = paneParse(layout?.main);
    if (layout?.kind !== "split" || main === undefined || typeof layout.sideCollapsed !== "boolean")
        return undefined;
    const side = paneParse(layout.side);
    const size = sizeParse(layout.size);
    if (side === undefined || size === undefined) return undefined;
    const kept = layoutMake(ownAgentId, {
        kind: "split",
        main,
        side,
        size,
        sideCollapsed: layout.sideCollapsed,
    });
    const chat = kept?.main.tabs.length === 1 ? kept.main.tabs[0] : undefined;
    return kept !== null && chat?.kind === "chat" && chat.agentId === ownAgentId ? kept : undefined;
}

/**
 * A layout without a side pane gaining one with `tab` in front: main keeps
 * its tabs and the one it shows.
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

/** `layout` with `pane` replaced, made again so the result is a layout as it is kept. */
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
 * Moves a side tab to `index` among the side pane's tabs, or after the last.
 * The tab in front stays in front: a move rearranges the strip, it does not
 * choose a tab.
 */
export function happyAgentTaskLayoutTabMove(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    tabId: HappyAgentTaskLayoutTabId,
    index?: number,
): HappyAgentTaskLayout | null {
    if (stored?.kind !== "split") return stored;
    const tab = stored.side.tabs.find((candidate) => candidate.id === tabId);
    if (tab === undefined) return stored;
    const tabs = stored.side.tabs.filter((candidate) => candidate.id !== tabId);
    tabs.splice(Math.min(index ?? tabs.length, tabs.length), 0, tab);
    return layoutMake(ownAgentId, { ...stored, side: { tabs, active: stored.side.active } });
}

/**
 * Records where a browser tab's page is, and where it is browsed from when the
 * reader chose another place. The tab stays where it is in its strip.
 */
export function happyAgentTaskLayoutBrowserUpdate(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    tabId: HappyAgentTaskLayoutTabId,
    update: { readonly url?: string; readonly place?: HappyAgentBrowserPlace },
): HappyAgentTaskLayout | null {
    if (stored?.kind !== "split") return stored;
    const tab = stored.side.tabs.find((candidate) => candidate.id === tabId);
    if (tab?.kind !== "browser") return stored;
    const kept = update.url === undefined ? undefined : happyAgentBrowserUrl(update.url);
    const url = kept === undefined || kept === "about:blank" ? tab.url : kept;
    const place = update.place ?? tab.place;
    if (url === tab.url && place === tab.place) return stored;
    return layoutMake(ownAgentId, {
        ...stored,
        side: {
            ...stored.side,
            tabs: stored.side.tabs.map((candidate) =>
                candidate === tab ? { ...tab, url, place } : candidate,
            ),
        },
    });
}

/** A tab to open, before it has an identifier. */
export type HappyAgentTaskLayoutTabOpen = HappyAgentTaskLayoutTab extends infer Tab
    ? Tab extends HappyAgentTaskLayoutTab
        ? Omit<Tab, "id">
        : never
    : never;

/**
 * Opens something in the side pane, after the tab in front there, and brings
 * it to the front; main is the task's own chat alone. What is open already,
 * anywhere in the layout, is brought to the front where it is instead, and a
 * file opened again in another view takes that view. Opening shows the side
 * pane.
 *
 * A file that ends up in front of the side pane of a split nobody has sized
 * gives the split half the room, in the same change. Nothing else opened,
 * and no move, ever sizes it.
 */
export function happyAgentTaskLayoutTabOpen(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    opened: HappyAgentTaskLayoutTabOpen,
): HappyAgentTaskLayout | null {
    const next = tabOpen(stored, ownAgentId, opened);
    if (opened.kind !== "file" || next?.kind !== "split" || next.size !== null) return next;
    const front = next.side.tabs.find((tab) => tab.id === next.side.active);
    return front?.kind === "file" && front.agentId === opened.agentId && front.path === opened.path
        ? { ...next, size: HAPPY_AGENT_TASK_LAYOUT_FILE_SIZE }
        : next;
}

function tabOpen(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    opened: HappyAgentTaskLayoutTabOpen,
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
