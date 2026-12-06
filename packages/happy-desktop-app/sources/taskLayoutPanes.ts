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

/**
 * The chat an `overlay` layout floats, drawn as the side pane's one tab until
 * the floating chat is wired. Its id holds a colon, which no stored tab's can,
 * so no operation ever finds it in the layout.
 */
const OVERLAY_CHAT_TAB = "overlay:chat" as HappyAgentTaskLayoutTabId;

/** One pane as drawn: its shared tabs and the one in front of them. */
export interface TaskPane {
    readonly tabs: readonly HappyAgentTaskLayoutTab[];
    readonly active: HappyAgentTaskLayoutTabId;
    /**
     * The pane stands in for something that is not a pane of the layout (an
     * overlay's floated chat), so nothing in it can be closed, moved, or
     * reordered.
     */
    readonly fixed: boolean;
}

/** A task's layout as its panes are drawn. */
export interface TaskPanes {
    readonly main: TaskPane;
    readonly side?: TaskPane;
    /** The shared side pane is folded away; false where there is none. */
    readonly sideCollapsed: boolean;
    /** The split's size as drawn; absent where the layout has no split. */
    readonly size?: HappyAgentTaskLayoutSize;
}

/**
 * The panes `stored` draws, `null` being the plain chat as a lone tab in
 * main. An `overlay` is drawn as its main pane with the floated chat in the
 * side pane until the floating chat card is wired to the layout.
 */
export function taskPanesOf(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
): TaskPanes {
    const layout = happyAgentTaskLayoutShown(stored, ownAgentId);
    const main: TaskPane = { ...layout.main, fixed: false };
    switch (layout.kind) {
        case "single":
            return { main, sideCollapsed: false };
        case "split":
            return {
                main,
                side: { ...layout.side, fixed: false },
                sideCollapsed: layout.sideCollapsed,
                size: happyAgentTaskLayoutSizeShown(layout),
            };
        case "overlay":
            return {
                main,
                side: {
                    tabs: [{ id: OVERLAY_CHAT_TAB, kind: "chat", agentId: layout.agentId }],
                    active: OVERLAY_CHAT_TAB,
                    fixed: true,
                },
                sideCollapsed: false,
            };
    }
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
