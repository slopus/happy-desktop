import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentStickersApiCreate } from "./stickerRead.js";
import { stickersAvailability, stickersStoreCreate } from "./stickersStore.js";
import type { HappyAgentStickers, HappyAgentStickersAvailablePersistence } from "./stickerTypes.js";

export * from "./stickerTypes.js";

/**
 * One server's stickers over its connection's own transport. The store is made
 * on first access, opens nothing until subscribed, and says through its
 * `availability` whether the server keeps stickers at all (`capabilities.stickers`).
 */
export function happyAgentStickersCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** The server's public address, which stickers' pictures are read from. */
    readonly endpoint: string;
    /** Where the server's last `available` is kept between windows. */
    readonly availablePersistence?: HappyAgentStickersAvailablePersistence;
}): HappyAgentStickers {
    let list: ReturnType<typeof stickersStoreCreate> | undefined;
    let disposed = false;
    return {
        availability: () => stickersAvailability(deps.sync),
        list: () =>
            (list ??= stickersStoreCreate({
                api: happyAgentStickersApiCreate(deps.request, deps.endpoint),
                sync: deps.sync,
                ...(deps.availablePersistence
                    ? { availablePersistence: deps.availablePersistence }
                    : {}),
            })),
        refresh: () => list?.refresh(),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            list?.[Symbol.dispose]();
        },
    };
}
