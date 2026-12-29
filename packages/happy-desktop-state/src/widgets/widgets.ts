import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentWidgetsApiCreate } from "./widgetRead.js";
import { widgetsAvailability, widgetsStoreCreate } from "./widgetsStore.js";
import type {
    HappyAgentWidgetCore,
    HappyAgentWidgetPreamblePersistence,
    HappyAgentWidgets,
} from "./widgetTypes.js";

export * from "./widgetTypes.js";
export { happyAgentWidgetIdRead } from "./widgetRead.js";
export { happyAgentWidgetScriptsCreate, type HappyAgentWidgetScripts } from "./widgetScripts.js";

/**
 * One server's widgets over its connection's own transport. The store is made
 * on first access, opens nothing until subscribed, and says through its
 * `availability` whether the server keeps widgets at all (`capabilities.widgets`).
 */
export function happyAgentWidgetsCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** The server's public address, which widgets' pictures are read from. */
    readonly endpoint: string;
    readonly idCreate: () => string;
    /** Loads what runs widgets' scripts; absent in an app that does not carry it. */
    readonly core?: () => Promise<HappyAgentWidgetCore | undefined>;
    /** Where scripts' preambles are kept on this device; absent keeps none. */
    readonly preamblePersistence?: HappyAgentWidgetPreamblePersistence;
}): HappyAgentWidgets {
    const api = happyAgentWidgetsApiCreate(deps.request, deps.endpoint);
    let list: ReturnType<typeof widgetsStoreCreate> | undefined;
    let disposed = false;
    return {
        availability: () => widgetsAvailability(deps.sync),
        list: () =>
            (list ??= widgetsStoreCreate({
                api,
                sync: deps.sync,
                idCreate: deps.idCreate,
                ...(deps.core ? { core: deps.core } : {}),
                ...(deps.preamblePersistence
                    ? { preamblePersistence: deps.preamblePersistence }
                    : {}),
            })),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            list?.[Symbol.dispose]();
        },
    };
}
