import type { MessageMode } from "@slopus/happy-agent-client";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { automataListStoreCreate } from "./automataListStore.js";
import { automatonChatStoreCreate } from "./automatonChatStore.js";
import { happyAgentAutomataApiCreate } from "./automatonRead.js";
import type { HappyAgentAutomata, HappyAgentAutomatonId } from "./automatonTypes.js";

export * from "./automatonTypes.js";
export { happyAgentAutomatonIdRead } from "./automatonRead.js";

/**
 * One Happy Cloud server's automata over its connection's own transport.
 * Every store is made on first access and opens nothing until subscribed;
 * the list says through its `availability` whether the server has automata.
 */
export function happyAgentAutomataCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** The server's public address, which pictures are read from. */
    readonly endpoint: string;
    /** The model and access a message is sent with. */
    readonly mode: (signal: AbortSignal) => Promise<MessageMode>;
}): HappyAgentAutomata {
    const api = happyAgentAutomataApiCreate(deps.request, deps.endpoint);
    let list: ReturnType<typeof automataListStoreCreate> | undefined;
    const chats = new Map<HappyAgentAutomatonId, ReturnType<typeof automatonChatStoreCreate>>();
    let disposed = false;
    return {
        list: () => (list ??= automataListStoreCreate({ api, sync: deps.sync })),
        chat(automatonId) {
            const held = chats.get(automatonId);
            if (held) return held;
            const store = automatonChatStoreCreate({
                api,
                sync: deps.sync,
                automatonId,
                mode: deps.mode,
            });
            if (!disposed) chats.set(automatonId, store);
            return store;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            list?.[Symbol.dispose]();
            for (const store of chats.values()) store[Symbol.dispose]();
            chats.clear();
        },
    };
}
