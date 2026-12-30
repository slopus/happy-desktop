import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { activityAgentStoreCreate } from "./activityAgentStore.js";
import { activitiesAvailability } from "./activityFollow.js";
import { activityLiveStoreCreate } from "./activityLiveStore.js";
import { happyAgentActivitiesApiCreate } from "./activityRead.js";
import { activityReferencesStoreCreate } from "./activityReferencesStore.js";
import type { HappyAgentActivities } from "./activityTypes.js";

export * from "./activityTypes.js";
export { happyAgentActivityIdRead } from "./activityRead.js";

/**
 * One server's activities over its connection's own transport. Every store
 * is made on first access, opens nothing until subscribed, and says through
 * its `availability` whether the server keeps activities at all
 * (`capabilities.activities`).
 */
export function happyAgentActivitiesCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** The server's public address, which activities' pictures are read from. */
    readonly endpoint: string;
}): HappyAgentActivities & {
    /** Private input: this conversation is not the reader's any more, or, for `null`, some may not be. */
    accessChanged(rootAgentId: string | null): void;
} {
    const api = happyAgentActivitiesApiCreate(deps.request, deps.endpoint);
    let live: ReturnType<typeof activityLiveStoreCreate> | undefined;
    let references: ReturnType<typeof activityReferencesStoreCreate> | undefined;
    const agents = new Map<string, ReturnType<typeof activityAgentStoreCreate>>();
    let disposed = false;
    return {
        availability: () => activitiesAvailability(deps.sync),
        live: () => (live ??= activityLiveStoreCreate({ api, sync: deps.sync })),
        agent(agentId) {
            const held = agents.get(agentId);
            if (held) return held;
            const store = activityAgentStoreCreate({ api, sync: deps.sync, agentId });
            if (!disposed) agents.set(agentId, store);
            return store;
        },
        references: () => (references ??= activityReferencesStoreCreate({ api, sync: deps.sync })),
        accessChanged(rootAgentId) {
            live?.accessChanged(rootAgentId);
            references?.accessChanged(rootAgentId);
            if (rootAgentId === null) return;
            agents.get(rootAgentId)?.[Symbol.dispose]();
            agents.delete(rootAgentId);
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            live?.[Symbol.dispose]();
            references?.[Symbol.dispose]();
            for (const store of agents.values()) store[Symbol.dispose]();
            agents.clear();
        },
    };
}
