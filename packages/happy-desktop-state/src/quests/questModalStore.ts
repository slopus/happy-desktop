import { createStore } from "zustand/vanilla";

/** One part of an open node. */
export type QuestSection =
    | "overview"
    | "missions"
    | "tasks"
    | "feed"
    | "artifacts"
    | "board"
    | "workflow"
    | "view";

/** What the quest window shows: a node, or the team's own view settings. */
export interface QuestModalPlace {
    /** Null for the team's settings, which belong to no quest. */
    readonly questId: string | null;
    readonly nodeId: string | null;
    readonly postId?: string;
}

export interface QuestModalEntry extends QuestModalPlace {
    readonly section: QuestSection;
}

export interface QuestModalSnapshot {
    /** Where the reader has been in the window, what it shows now last. Empty while it is closed. */
    readonly entries: readonly QuestModalEntry[];
}

/**
 * Where the reader is inside the quest window. The window's address names the
 * node it shows; what was open before it, and which part, are kept here.
 */
export interface QuestModalStore {
    get(): QuestModalSnapshot;
    subscribe(listener: () => void): () => void;
    /** The address names this place now: the one shown, the one before it, or a new one. */
    placeUpdate(place: QuestModalPlace): void;
    /** Another part of the node shown; one chosen over an open post leaves the post. */
    sectionUpdate(section: QuestSection): void;
    closed(): void;
}

const samePlace = (left: QuestModalPlace, right: QuestModalPlace): boolean =>
    left.questId === right.questId && left.nodeId === right.nodeId && left.postId === right.postId;

/** The entries once the address names `place`. */
export function questModalEntries(
    entries: readonly QuestModalEntry[],
    place: QuestModalPlace,
): readonly QuestModalEntry[] {
    const last = entries.at(-1);
    if (last && samePlace(last, place)) return entries;
    const before = entries.at(-2);
    if (before && samePlace(before, place)) return entries.slice(0, -1);
    return [
        ...entries,
        {
            ...place,
            section:
                place.nodeId === null ? "view" : place.postId === undefined ? "overview" : "board",
        },
    ];
}

export function questModalStoreCreate(): QuestModalStore {
    const state = createStore<QuestModalSnapshot>()(() => ({ entries: [] }));
    return {
        get: state.getState,
        subscribe: state.subscribe,
        placeUpdate(place) {
            const entries = questModalEntries(state.getState().entries, place);
            if (entries !== state.getState().entries) state.setState({ entries });
        },
        sectionUpdate(section) {
            const { entries } = state.getState();
            const last = entries.at(-1);
            if (!last || (last.section === section && last.postId === undefined)) return;
            const { questId, nodeId } = last;
            const before = entries.at(-2);
            // The board the post was opened from is where leaving it returns to.
            const kept = before && samePlace(before, { questId, nodeId }) ? -2 : -1;
            state.setState({
                entries: [...entries.slice(0, kept), { questId, nodeId, section }],
            });
        },
        closed() {
            if (state.getState().entries.length > 0) state.setState({ entries: [] });
        },
    };
}
