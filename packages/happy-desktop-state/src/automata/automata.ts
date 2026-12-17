import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { automataListStoreCreate } from "./automataListStore.js";
import { happyAgentAutomataApiCreate } from "./automatonRead.js";
import type { HappyAgentAutomata } from "./automatonTypes.js";

export * from "./automatonTypes.js";
export { happyAgentAutomatonIdRead } from "./automatonRead.js";
export { happyAgentAutomatonLocation } from "./automataListStore.js";

/**
 * One Happy Cloud server's automata over its connection's own transport.
 * The list is made on first access and opens nothing until subscribed; it
 * says through its `availability` whether the server has automata. An
 * automaton's chat is its root agent's ordinary conversation, opened through
 * the workspace at `happyAgentAutomatonLocation`.
 */
export function happyAgentAutomataCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** The server's public address, which pictures are read from. */
    readonly endpoint: string;
}): HappyAgentAutomata {
    const api = happyAgentAutomataApiCreate(deps.request, deps.endpoint);
    let list: ReturnType<typeof automataListStoreCreate> | undefined;
    let disposed = false;
    return {
        list: () => (list ??= automataListStoreCreate({ api, sync: deps.sync })),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            list?.[Symbol.dispose]();
        },
    };
}
