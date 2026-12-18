import { createStore } from "zustand/vanilla";
import { happyAgentSpaceIdValid, type HappyAgentSpaceLink } from "./spaceLink.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { SpaceResponse } from "./spaceApp.js";
import { spaceCatalogStoreCreate, type HappyAgentSpaceCatalogStore } from "./spaceCatalogStore.js";
import { spaceFollowCreate } from "./spaceFollow.js";
import { spacePath, spaceRead, type HappyAgentSpace } from "./spaceRead.js";
import { spaceViewerStoreCreate, type HappyAgentSpaceViewerStore } from "./spaceViewerStore.js";

export interface SpaceTransport {
    readonly request: HappyCloudRequest;
    readonly response: SpaceResponse;
}
export interface SpaceNavigation {
    /** Only Spaces opened full-page on this connection. Membership is unrelated. */
    readonly opened: readonly HappyAgentSpaceLink[];
    readonly titles: ReadonlyMap<string, string>;
    /** The opened Spaces the reader may share (`canShare`), as last read. */
    readonly shareable: ReadonlySet<string>;
}
export interface HappyAgentSpaces {
    get(): SpaceNavigation;
    subscribe(listener: () => void): () => void;
    /** Only an explicit navigation promotes the shortcut. History and data refreshes never do. */
    shortcutOpen(id: string, preview: boolean): void;
    shortcutRemove(id: string): void;
    catalog(): HappyAgentSpaceCatalogStore;
    viewer(id: string, preview: boolean, management?: boolean): HappyAgentSpaceViewerStore;
    [Symbol.dispose](): void;
}

/** One connection’s catalog and its addressed viewers. Neither reads until shown. */
export function happyAgentSpacesCreate(
    transport: SpaceTransport,
    sync: HappyAgentSync,
): HappyAgentSpaces {
    let catalog: HappyAgentSpaceCatalogStore | undefined;
    const viewers = new Map<string, HappyAgentSpaceViewerStore>();
    const state = createStore<SpaceNavigation>()(() => ({
        opened: [],
        titles: new Map(),
        shareable: new Set(),
    }));
    /** Keeps what a read said of an opened Space: its title, and whether it can be shared. */
    const detailKeep = (id: string, space: HappyAgentSpace): void => {
        const { opened, titles, shareable } = state.getState();
        if (!opened.some((entry) => entry.spaceId === id)) return;
        const canShare = space.canShare === true;
        if (titles.get(id) === space.title && shareable.has(id) === canShare) return;
        const nextShareable = new Set(shareable);
        if (canShare) nextShareable.add(id);
        else nextShareable.delete(id);
        state.setState({ titles: new Map(titles).set(id, space.title), shareable: nextShareable });
    };
    const shortcutRemove = (id: string) => {
        const { opened, titles, shareable } = state.getState();
        if (!opened.some((entry) => entry.spaceId === id)) return;
        const nextTitles = new Map(titles);
        nextTitles.delete(id);
        const nextShareable = new Set(shareable);
        nextShareable.delete(id);
        state.setState({
            titles: nextTitles,
            shareable: nextShareable,
            opened: opened.filter((entry) => entry.spaceId !== id),
        });
    };
    // The active viewer follows its own version. Other open rows only need metadata,
    // and never cause an app, SDK bundle or Memory grant to load in the background.
    const follow = spaceFollowCreate(
        sync,
        async (signal) => {
            for (const item of state.getState().opened) {
                const id = item.spaceId;
                if (signal.aborted) return;
                if (viewers.get(`false:${id}:${item.preview}`)?.get().page) continue;
                try {
                    const answer = await transport.request(
                        "GET",
                        spacePath(id),
                        undefined,
                        undefined,
                        signal,
                    );
                    if (signal.aborted || !state.getState().opened.includes(item)) continue;
                    detailKeep(id, spaceRead(answer, id));
                } catch (error) {
                    if (signal.aborted || !state.getState().opened.includes(item)) continue;
                    if (
                        error instanceof HappyCloudRequestRefusal &&
                        [401, 403, 404, 410].includes(error.status)
                    )
                        shortcutRemove(id);
                }
            }
        },
        () => undefined,
    );
    return {
        get: state.getState,
        subscribe: (listener) => follow.subscribe(state.subscribe(listener)),
        shortcutOpen(id, preview) {
            if (!happyAgentSpaceIdValid(id)) return;
            const { opened } = state.getState();
            if (opened[0]?.spaceId === id && opened[0].preview === preview) return;
            state.setState({
                opened: [
                    { spaceId: id, preview },
                    ...opened.filter((entry) => entry.spaceId !== id),
                ],
            });
        },
        shortcutRemove,
        catalog: () => (catalog ??= spaceCatalogStoreCreate(transport.request, sync)),
        viewer(id, preview, management = false) {
            const key = `${management}:${id}:${preview}`;
            const held = viewers.get(key);
            if (held) return held;
            const store = spaceViewerStoreCreate(
                {
                    ...transport,
                    sync,
                    management,
                    detailRead(space) {
                        if (!management) detailKeep(id, space);
                    },
                    removed: () => shortcutRemove(id),
                },
                id,
                preview,
            );
            viewers.set(key, store);
            return store;
        },
        [Symbol.dispose]() {
            follow[Symbol.dispose]();
            catalog?.[Symbol.dispose]();
            for (const store of viewers.values()) store[Symbol.dispose]();
            viewers.clear();
            state.setState({ opened: [], titles: new Map(), shareable: new Set() });
        },
    };
}
