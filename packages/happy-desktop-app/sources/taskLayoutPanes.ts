import {
    happyAgentTaskLayoutShown,
    happyAgentTaskLayoutSizeShown,
    type HappyAgentSessionId,
    type HappyAgentTaskLayout,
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
    /** The shared side pane is folded away; false where there is none. */
    readonly sideCollapsed: boolean;
    /** The split's size as drawn; absent where the layout has no split. */
    readonly size?: HappyAgentTaskLayoutSize;
}

/**
 * The panes `stored` draws, `null` being the plain chat as a lone tab in main.
 * `content` says whether the task holds something, such as a document.
 */
export function taskPanesOf(
    stored: HappyAgentTaskLayout | null,
    ownAgentId: HappyAgentSessionId,
    content: boolean,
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
                size: happyAgentTaskLayoutSizeShown(layout, content),
            };
    }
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

/** A browser tab's name until its page says otherwise: the address's host. */
export function taskBrowserLabel(url: string): string {
    try {
        return new URL(url).host || url;
    } catch {
        return url;
    }
}
