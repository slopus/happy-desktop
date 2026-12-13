import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { SpaceResponse } from "./spaceApp.js";
import { spaceCatalogStoreCreate, type HappyAgentSpaceCatalogStore } from "./spaceCatalogStore.js";
import { spaceViewerStoreCreate, type HappyAgentSpaceViewerStore } from "./spaceViewerStore.js";

export interface SpaceTransport {
    readonly request: HappyCloudRequest;
    readonly response: SpaceResponse;
}
export interface HappyAgentSpaces {
    catalog(): HappyAgentSpaceCatalogStore;
    viewer(id: string, preview: boolean): HappyAgentSpaceViewerStore;
    [Symbol.dispose](): void;
}

/** One connection's catalog and last addressed viewer. Neither reads until shown. */
export function happyAgentSpacesCreate(
    transport: SpaceTransport,
    sync: HappyAgentSync,
): HappyAgentSpaces {
    let catalog: HappyAgentSpaceCatalogStore | undefined;
    let viewer: { id: string; preview: boolean; store: HappyAgentSpaceViewerStore } | undefined;
    return {
        catalog: () => (catalog ??= spaceCatalogStoreCreate(transport.request, sync)),
        viewer(id, preview) {
            if (!viewer || viewer.id !== id || viewer.preview !== preview)
                viewer = {
                    id,
                    preview,
                    store: spaceViewerStoreCreate({ ...transport, sync }, id, preview),
                };
            return viewer.store;
        },
        [Symbol.dispose]() {
            catalog?.[Symbol.dispose]();
            viewer?.store[Symbol.dispose]();
        },
    };
}
