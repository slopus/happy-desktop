/**
 * What the palette searches: everything, or one kind of thing. A scope narrows
 * both what this window offers and what the Happy Agent is asked for.
 */
export type CommandPaletteScope = "everything" | "channels" | "people" | "agents" | "artifacts";

/** Every scope, in the order the palette offers them. */
export const COMMAND_PALETTE_SCOPES: readonly CommandPaletteScope[] = [
    "everything",
    "channels",
    "people",
    "agents",
    "artifacts",
];

/**
 * Whether the command palette is showing, what has been typed into it, and
 * which of the offered rows Enter would run.
 *
 * This is the window's own transient view state and nothing else: it is not in
 * the address, it is not remembered across launches, and it holds no results.
 * The rows the palette shows are a pure transform of the snapshots the surface
 * already reads, recomputed as those change, so keeping a copy of them here
 * would be a second, staler answer to a question another store already owns.
 *
 * The highlight is a row's key rather than its place, because the offered rows
 * move while they are on screen: a chat that was just written in, or an update
 * that became ready, takes the top. Enter runs the row the reader is looking
 * at, wherever it now stands.
 */
export interface CommandPaletteSnapshot {
    /** The row the reader moved to, by the key its owner gives it; none until they move. */
    readonly activeKey?: string;
    /** Counts the lists shown: each opening, and each query, starts a new one. */
    readonly list: number;
    readonly open: boolean;
    /**
     * What was typed. Closing keeps the last query, so a palette still leaving
     * shows the list the reader left rather than a different one; opening
     * always starts empty.
     */
    readonly query: string;
    /** What the query searches; opening always starts on everything. */
    readonly scope: CommandPaletteScope;
}

export interface CommandPaletteStore {
    get(): CommandPaletteSnapshot;
    subscribe(listener: () => void): () => void;
    /** Shows the palette with an empty query, as if it had never been opened. */
    paletteOpen(): void;
    paletteClose(): void;
    paletteToggle(): void;
    /** Records what has been typed; a new query is a new list, highlighted at its top. */
    queryUpdate(value: string): void;
    /** Moves the highlight to one row of the owner's list. */
    activeKeyUpdate(value: string): void;
    /** Narrows the search to one kind of thing; a new scope is a new list, highlighted at its top. */
    scopeUpdate(value: CommandPaletteScope): void;
}

const CLOSED: CommandPaletteSnapshot = {
    list: 0,
    open: false,
    query: "",
    scope: "everything",
};

/**
 * Creates the window-lifetime command palette store.
 *
 * The constructor opens nothing — there is no transport, no timer, and no
 * storage behind an open palette — so a host can materialize this the moment a
 * window exists and pay for it only while someone is looking at it.
 */
export function commandPaletteStoreCreate(): CommandPaletteStore {
    let snapshot: CommandPaletteSnapshot = CLOSED;
    const listeners = new Set<() => void>();

    const publish = (next: CommandPaletteSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const opened = (): CommandPaletteSnapshot => ({
        scope: "everything",
        list: snapshot.list + 1,
        open: true,
        query: "",
    });

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        paletteOpen() {
            if (snapshot.open) return;
            publish(opened());
        },
        paletteClose() {
            if (!snapshot.open) return;
            publish({ ...snapshot, open: false });
        },
        paletteToggle() {
            publish(snapshot.open ? { ...snapshot, open: false } : opened());
        },
        queryUpdate(value) {
            // A closed palette has no query to change, so a keystroke arriving
            // from a card being taken down cannot bring one back.
            if (!snapshot.open || snapshot.query === value) return;
            publish({ list: snapshot.list + 1, open: true, scope: snapshot.scope, query: value });
        },
        activeKeyUpdate(value) {
            if (!snapshot.open || snapshot.activeKey === value) return;
            publish({ ...snapshot, activeKey: value });
        },
        scopeUpdate(value) {
            if (!snapshot.open || snapshot.scope === value) return;
            publish({ open: true, list: snapshot.list + 1, query: snapshot.query, scope: value });
        },
    };
}

/**
 * The palette a surface that offers no commands stands in. It stays closed and
 * ignores every action, so a screen can subscribe without branching on whether
 * this window has one.
 */
export const commandPaletteStoreNoop: CommandPaletteStore = {
    get: () => CLOSED,
    subscribe: () => () => {},
    paletteOpen: () => {},
    paletteClose: () => {},
    paletteToggle: () => {},
    queryUpdate: () => {},
    activeKeyUpdate: () => {},
    scopeUpdate: () => {},
};
