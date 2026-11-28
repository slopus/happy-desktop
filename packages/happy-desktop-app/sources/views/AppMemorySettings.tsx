import type { HappyAgentMemorySnapshot, HappyAgentMemoryStore } from "happy-desktop-state";
import {
    HappyAgentMemorySettings,
    memoryGraphLayoutCreate,
    type GenUiMessageHost,
    type MemoryGraphLayout,
} from "happy-desktop-ui";

/**
 * Each server's canvas layout, kept for as long as its store lives: leaving
 * Memory and coming back finds every node, and each one the person placed,
 * where it was. It is this window's view of the graph, never product state.
 */
const layouts = new WeakMap<HappyAgentMemoryStore, MemoryGraphLayout>();

function layoutOf(store: HappyAgentMemoryStore): MemoryGraphLayout {
    let layout = layouts.get(store);
    if (!layout) {
        layout = memoryGraphLayoutCreate();
        layouts.set(store, layout);
    }
    return layout;
}

/** Settings › Memory on Happy Cloud, composed from the server's memory graph store. */
export function AppMemorySettings(props: {
    readonly snapshot: HappyAgentMemorySnapshot;
    readonly store: HappyAgentMemoryStore;
    /** Opens a link an entity's fields or evidence name. */
    readonly linkOpen: (url: string) => void;
    readonly unavailable?: string;
}) {
    const { snapshot, store } = props;
    const selection = snapshot.selection;
    // An entity's document is read-only here: it may copy text and open a link.
    const host: GenUiMessageHost = {
        actionsSupported: new Set(["open", "copy"]),
        async onAction(_key, action) {
            if (action.type === "open") props.linkOpen(action.url);
            else if (action.type === "copy") await navigator.clipboard.writeText(action.text);
        },
    };
    return (
        <HappyAgentMemorySettings
            assertions={snapshot.assertions}
            entities={snapshot.entities}
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            host={host}
            layout={layoutOf(store)}
            loading={snapshot.loading}
            onEntitySelect={(entityId) => store.entitySelect(entityId)}
            onEntitySelectionClear={() => store.entitySelectionClear()}
            predicates={snapshot.predicates}
            {...(selection
                ? {
                      selection: {
                          entityId: selection.entityId,
                          loading: selection.loading,
                          ...(selection.detail ? { detail: selection.detail } : {}),
                          ...(selection.error ? { error: selection.error.message } : {}),
                      },
                  }
                : {})}
            truncated={snapshot.truncated}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
            unserved={!snapshot.served}
        />
    );
}
