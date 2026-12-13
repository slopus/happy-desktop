import { createStore } from "zustand/vanilla";
import type { HappyAgentSpaceLink } from "./spaceLink.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { SpaceResponse } from "./spaceApp.js";
import { spaceCatalogStoreCreate, type HappyAgentSpaceCatalogStore } from "./spaceCatalogStore.js";
import { spaceFollowCreate } from "./spaceFollow.js";
import { spacePath, spaceRead } from "./spaceRead.js";
import { spaceViewerStoreCreate, type HappyAgentSpaceViewerStore } from "./spaceViewerStore.js";

export interface SpaceTransport {
    readonly request: HappyCloudRequest;
    readonly response: SpaceResponse;
}
export interface SpaceNavigation {
    /** Only Spaces opened full-page on this connection. Membership is unrelated. */
    readonly opened: readonly HappyAgentSpaceLink[];
    readonly titles: ReadonlyMap<string, string>;
}
export interface HappyAgentSpaces {
    get(): SpaceNavigation;
    subscribe(listener: () => void): () => void;
    spaceClose(id: string): void;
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
    const state = createStore<SpaceNavigation>()(() => ({ opened: [], titles: new Map() }));
    const spaceClose = (id: string) => {
        const { opened } = state.getState();
        if (opened.some((item) => item.spaceId === id))
            state.setState({ opened: opened.filter((item) => item.spaceId !== id) });
    };
    const removed = (id: string) => {
        const titles = new Map(state.getState().titles);
        titles.delete(id);
        state.setState({
            titles,
            opened: state.getState().opened.filter((item) => item.spaceId !== id),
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
                    const { title } = spaceRead(answer, id);
                    const { titles } = state.getState();
                    if (titles.get(id) !== title)
                        state.setState({ titles: new Map(titles).set(id, title) });
                } catch (error) {
                    if (signal.aborted || !state.getState().opened.includes(item)) continue;
                    if (
                        error instanceof HappyCloudRequestRefusal &&
                        [401, 403, 404, 410].includes(error.status)
                    )
                        removed(id);
                }
            }
        },
        () => undefined,
    );
    return {
        get: state.getState,
        subscribe: (listener) => follow.subscribe(state.subscribe(listener)),
        spaceClose,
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
                    titleRead(title) {
                        if (management) return;
                        const { opened, titles } = state.getState();
                        const found = opened.find((item) => item.spaceId === id);
                        const relabel = titles.get(id) !== title;
                        const address = !management && found?.preview !== preview;
                        if (!address && !relabel) return;
                        const item = { spaceId: id, preview };
                        state.setState({
                            titles: relabel ? new Map(titles).set(id, title) : titles,
                            opened: !address
                                ? opened
                                : found
                                  ? opened.map((entry) => (entry === found ? item : entry))
                                  : [...opened, item],
                        });
                    },
                    removed: () => removed(id),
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
            state.setState({ opened: [], titles: new Map() });
        },
    };
}
