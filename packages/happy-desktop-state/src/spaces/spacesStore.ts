import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { entitiesSettle } from "../happyAgentConnection/projection.js";
import { listOf, recordOf } from "../handbook/handbookRead.js";
import { pipelineFollowCreate } from "../pipelines/pipelineFollow.js";
import { spaceRead } from "./spaceRead.js";
import type { HappyAgentSpacesSnapshot, HappyAgentSpacesStore } from "./spaceTypes.js";

/**
 * The Spaces the reader may see, for the Spaces list and the feed and search
 * entries that name them. Read once on screen, then again on every `space.*`
 * event and reconnect; nothing is polled.
 */
export function happyAgentSpacesStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
}): HappyAgentSpacesStore {
    const store = createStore<HappyAgentSpacesSnapshot>()(() => ({ loading: true, spaces: [] }));
    let disposed = false;
    let listeners = 0;

    const follow = pipelineFollowCreate({
        sync: deps.sync,
        events: ["space.created", "space.updated", "space.deleted"],
        read: async () => {
            const answer = await deps.request("GET", "v0/spaces");
            if (disposed) return;
            const spaces = listOf(recordOf(answer)?.spaces).flatMap(
                (entry) => spaceRead(entry) ?? [],
            );
            const { error: _cleared, ...current } = store.getState();
            store.setState(
                { ...current, loading: false, spaces: entitiesSettle(current.spaces, spaces) },
                true,
            );
        },
        failed: (error) => {
            store.setState({ loading: false, error: happyAgentUserError(error) });
        },
    });

    return {
        get: () => store.getState(),
        subscribe(listener) {
            const unsubscribe = store.subscribe(listener);
            listeners += 1;
            if (listeners === 1 && !disposed) follow.start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners -= 1;
                if (listeners === 0) follow.stop();
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            follow.stop();
        },
    };
}
