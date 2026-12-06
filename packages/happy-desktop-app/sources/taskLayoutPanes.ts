import {
    happyAgentTaskLayoutShown,
    happyAgentTaskLayoutSizeShown,
    type HappyAgentSessionId,
    type HappyAgentTaskLayout,
    type HappyAgentTaskLayoutPaneName,
    type HappyAgentTaskLayoutSize,
    type HappyAgentTaskLayoutTab,
    type HappyAgentTaskLayoutTabId,
} from "happy-desktop-state";

/**
 * How a cloud task's shared layout is drawn beside each viewer's own views.
 *
 * A pane's strip lists the task's shared tabs first and this viewer's local
 * views after them. Shared tabs are named in the strip by their layout id
 * behind a prefix the server never puts in one (its ids are `[A-Za-z0-9_-]`),
 * so they can never be mistaken for a local view such as "files".
 */
const STRIP_PREFIX = "task-tab:";

/** The strip id a shared tab is drawn under. */
export function taskTabStripId(tabId: HappyAgentTaskLayoutTabId): string {
    return `${STRIP_PREFIX}${tabId}`;
}

/** The shared tab a strip id names, or undefined for a local view. */
export function taskTabIdOf(stripId: string): HappyAgentTaskLayoutTabId | undefined {
    return stripId.startsWith(STRIP_PREFIX)
        ? (stripId.slice(STRIP_PREFIX.length) as HappyAgentTaskLayoutTabId)
        : undefined;
}

/** One pane as drawn: its shared tabs and the one in front of them. */
export interface TaskPane {
    readonly tabs: readonly HappyAgentTaskLayoutTab[];
    readonly active: HappyAgentTaskLayoutTabId;
}

/** A task's layout as its panes are drawn. */
export interface TaskPanes {
    readonly main: TaskPane;
    readonly side?: TaskPane;
    /** The chat floated over main, by its agent; an `overlay` layout's `agentId`. */
    readonly floating?: HappyAgentSessionId;
    /** The shared side pane is folded away; false where there is none. */
    readonly sideCollapsed: boolean;
    /** The split's size as drawn; absent where the layout has no split. */
    readonly size?: HappyAgentTaskLayoutSize;
}

/** The panes `stored` draws, `null` being the plain chat as a lone tab in main. */
export function taskPanesOf(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
): TaskPanes {
    const layout = happyAgentTaskLayoutShown(stored, ownAgentId);
    switch (layout.kind) {
        case "single":
            return { main: layout.main, sideCollapsed: false };
        case "split":
            return {
                main: layout.main,
                side: layout.side,
                sideCollapsed: layout.sideCollapsed,
                size: happyAgentTaskLayoutSizeShown(layout),
            };
        case "overlay":
            return { main: layout.main, floating: layout.agentId, sideCollapsed: false };
    }
}

/**
 * How a pane's top edge is drawn, from what it holds and never stored: a lone
 * chat runs to the edge with nothing over it; a lone anything else keeps the
 * strip's band clear and shows only its pane controls there; two or more
 * tabs, shared or this viewer's own, show the strip in that same band, so a
 * second tab arriving moves nothing.
 */
export type TaskPaneChrome = "none" | "controls" | "strip";

/** The chrome a pane of `count` tabs draws, its front tab being `front`. */
export function taskPaneChrome(
    count: number,
    front: HappyAgentTaskLayoutTab | undefined,
): TaskPaneChrome {
    if (count > 1) return "strip";
    return front === undefined || front.kind === "chat" ? "none" : "controls";
}

/** The pane holding `agentId`'s chat, if any. */
export function taskPanesChatPane(
    panes: TaskPanes,
    agentId: HappyAgentSessionId,
): HappyAgentTaskLayoutPaneName | undefined {
    const holds = (pane: TaskPane | undefined) =>
        pane?.tabs.some((tab) => tab.kind === "chat" && tab.agentId === agentId) === true;
    return holds(panes.main) ? "main" : holds(panes.side) ? "side" : undefined;
}

/**
 * Where a shared tab lands among its pane's shared tabs after the strip was
 * reordered to `stripIds`: its place among the other shared tabs. One dropped
 * among local views therefore lands at the end of the shared group.
 */
export function taskTabReorderIndex(stripIds: readonly string[], movedStripId: string): number {
    return stripIds
        .slice(0, Math.max(0, stripIds.indexOf(movedStripId)))
        .filter((id) => taskTabIdOf(id) !== undefined).length;
}

/**
 * Where a shared tab dropped on another pane's strip at `index` lands among
 * that pane's `sharedCount` shared tabs: at the slot it was let go at, or at
 * the end of the shared group when let go among local views.
 */
export function taskTabDropIndex(index: number | undefined, sharedCount: number): number {
    return index === undefined ? sharedCount : Math.min(index, sharedCount);
}

/** A browser tab's name until its page says otherwise: the address's host. */
export function taskBrowserLabel(url: string): string {
    try {
        return new URL(url).host || url;
    } catch {
        return url;
    }
}
