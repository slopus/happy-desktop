/**
 * The two panes a split shows: the window's own, which its address names, and
 * the one beside it, which holds the split's other item.
 */
export type HappyAgentSplitPane = "window" | "beside";

export interface HappyAgentSplitFocusSnapshot {
    /** The pane typing, Back and Forward, and links opened from the window act on. */
    readonly focused: HappyAgentSplitPane;
}

/**
 * Which half of the split on screen has focus. It is this window's alone and
 * never kept: a split opens with the half that was pressed.
 */
export interface HappyAgentSplitFocusStore {
    get(): HappyAgentSplitFocusSnapshot;
    subscribe(listener: () => void): () => void;
    /** The reader pressed in, or moved focus into, a pane. */
    focusUpdate(pane: HappyAgentSplitPane): void;
}

/** Creates the focus of one window, in its own pane until told otherwise. */
export function happyAgentSplitFocusStoreCreate(): HappyAgentSplitFocusStore {
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentSplitFocusSnapshot = { focused: "window" };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        focusUpdate(pane) {
            if (snapshot.focused === pane) return;
            snapshot = { focused: pane };
            for (const listener of listeners) listener();
        },
    };
}
