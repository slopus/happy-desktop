import { createStore } from "zustand/vanilla";
import type { QuestAttachment } from "./questNodeTypes.js";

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

export interface QuestSectionsSnapshot {
    /** The part of each node the reader chose, by node; the overview for one not in it. */
    readonly sections: ReadonlyMap<string, QuestSection>;
}

/**
 * Which part of each node the reader is on. The address names the node and
 * the post shown; the part is kept here, so Back returns to it.
 */
export interface QuestSectionsStore {
    get(): QuestSectionsSnapshot;
    subscribe(listener: () => void): () => void;
    sectionUpdate(nodeId: string, section: QuestSection): void;
    /** Starts over, as the window does each time it opens. */
    sectionsForget(): void;
}

export function questSectionsStoreCreate(): QuestSectionsStore {
    const state = createStore<QuestSectionsSnapshot>()(() => ({ sections: new Map() }));
    return {
        get: state.getState,
        subscribe: state.subscribe,
        sectionUpdate(nodeId, section) {
            const { sections } = state.getState();
            if (sections.get(nodeId) === section) return;
            state.setState({ sections: new Map(sections).set(nodeId, section) });
        },
        sectionsForget() {
            if (state.getState().sections.size > 0) state.setState({ sections: new Map() });
        },
    };
}

/** The pictures and videos open full size, and which of them is shown. */
export interface QuestMediaSnapshot {
    readonly shown: {
        readonly items: readonly QuestAttachment[];
        readonly index: number;
        /** The quest they are from; null for none. */
        readonly questId: string | null;
    } | null;
}

export interface QuestMediaStore {
    get(): QuestMediaSnapshot;
    subscribe(listener: () => void): () => void;
    mediaOpen(
        attachment: QuestAttachment,
        among: readonly QuestAttachment[],
        questId: string | null,
    ): void;
    /** The next picture, or the one before; the last stays the last. */
    mediaStep(by: 1 | -1): void;
    mediaClose(): void;
}

export function questMediaStoreCreate(): QuestMediaStore {
    const state = createStore<QuestMediaSnapshot>()(() => ({ shown: null }));
    return {
        get: state.getState,
        subscribe: state.subscribe,
        mediaOpen(attachment, among, questId) {
            const items = among.filter((item) => item.kind !== "file");
            const index = items.findIndex((item) => item.id === attachment.id);
            state.setState({
                shown:
                    index < 0
                        ? { items: [attachment], index: 0, questId }
                        : { items, index, questId },
            });
        },
        mediaStep(by) {
            const { shown } = state.getState();
            const index = (shown?.index ?? 0) + by;
            if (shown?.items[index]) state.setState({ shown: { ...shown, index } });
        },
        mediaClose() {
            if (state.getState().shown) state.setState({ shown: null });
        },
    };
}
