import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { AppApiResponse } from "../spaces/appApi.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentWidgetsApiCreate } from "./widgetRead.js";
import { widgetsAvailability, widgetsStoreCreate } from "./widgetsStore.js";
import type {
    HappyAgentWidgetCore,
    HappyAgentWidgetFilePersistence,
    HappyAgentWidgetPageStylePersistence,
    HappyAgentWidgetPreamblePersistence,
    HappyAgentWidgets,
} from "./widgetTypes.js";

export * from "./widgetTypes.js";
export { happyAgentWidgetIdRead, happyAgentWidgetRead } from "./widgetRead.js";
export type { AppApiRequest } from "../spaces/appApi.js";
export { happyAgentWidgetMediaCreate, type HappyAgentWidgetMediaSource } from "./widgetMedia.js";
export { happyAgentWidgetScriptsCreate, type HappyAgentWidgetScripts } from "./widgetScripts.js";

/**
 * One server's widgets over its connection's own transport. The store is made
 * on first access, opens nothing until subscribed, and says through its
 * `availability` whether the server keeps widgets at all (`capabilities.widgets`).
 */
export function happyAgentWidgetsCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    /** The connection's transport with its streams, which pages' requests go through. */
    readonly response?: AppApiResponse;
    readonly idCreate: () => string;
    /** Loads what runs widgets' scripts; absent leaves their snapshots. */
    readonly core?: () => Promise<HappyAgentWidgetCore>;
    /** Where scripts' preambles are kept on this device; absent keeps none. */
    readonly preamblePersistence?: HappyAgentWidgetPreamblePersistence;
    /** Where widgets' files and pages' base styles are kept; absent downloads them again. */
    readonly filePersistence?: HappyAgentWidgetFilePersistence;
    readonly pageStylePersistence?: HappyAgentWidgetPageStylePersistence;
}): HappyAgentWidgets {
    const api = happyAgentWidgetsApiCreate(deps.request);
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
                ...(deps.filePersistence ? { filePersistence: deps.filePersistence } : {}),
                ...(deps.pageStylePersistence
                    ? { pageStylePersistence: deps.pageStylePersistence }
                    : {}),
                ...(deps.response ? { response: deps.response } : {}),
            })),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            list?.[Symbol.dispose]();
        },
    };
}
