import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { previewAgentStoreCreate } from "./previewAgentStore.js";
import { previewsAvailability } from "./previewFollow.js";
import { happyAgentPreviewsApiCreate } from "./previewRead.js";
import { previewReadStoreCreate } from "./previewReadStore.js";
import { previewScreenStoreCreate } from "./previewScreenStore.js";
import type { HappyAgentPreviewId, HappyAgentPreviews } from "./previewTypes.js";

export * from "./previewTypes.js";
export { happyAgentPreviewIdRead } from "./previewRead.js";

/**
 * One server's computer previews over its connection's own transport. Every
 * store is made on first access, opens nothing until subscribed, and says
 * through its `availability` whether the server keeps previews at all
 * (`capabilities.previews`).
 */
export function happyAgentPreviewsCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyAgentPreviews {
    const api = happyAgentPreviewsApiCreate(deps.request);
    const agents = new Map<string, ReturnType<typeof previewAgentStoreCreate>>();
    const reads = new Map<HappyAgentPreviewId, ReturnType<typeof previewReadStoreCreate>>();
    const screens = new Map<HappyAgentPreviewId, ReturnType<typeof previewScreenStoreCreate>>();
    let disposed = false;
    const previewOf = (previewId: HappyAgentPreviewId) => {
        const held = reads.get(previewId);
        if (held) return held;
        const store = previewReadStoreCreate({ api, sync: deps.sync, previewId });
        if (!disposed) reads.set(previewId, store);
        return store;
    };
    return {
        availability: () => previewsAvailability(deps.sync),
        agent(agentId) {
            const held = agents.get(agentId);
            if (held) return held;
            const store = previewAgentStoreCreate({ api, sync: deps.sync, agentId });
            if (!disposed) agents.set(agentId, store);
            return store;
        },
        preview: previewOf,
        screen(previewId, mediaOpen) {
            const held = screens.get(previewId);
            if (held) return held;
            const store = previewScreenStoreCreate({
                api,
                previewId,
                preview: previewOf(previewId),
                mediaOpen,
            });
            if (!disposed) screens.set(previewId, store);
            return store;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            for (const store of screens.values()) store[Symbol.dispose]();
            for (const store of reads.values()) store[Symbol.dispose]();
            for (const store of agents.values()) store[Symbol.dispose]();
            screens.clear();
            reads.clear();
            agents.clear();
        },
    };
}
