import { createContext, useContext, useSyncExternalStore } from "react";
import type {
    HappyAgentWidgetId,
    HappyAgentWidgetsSnapshot,
    HappyAgentWidgetsStore,
} from "happy-desktop-state";
import type { ConversationWidgets, HappyAgentActivityCardActions } from "happy-desktop-ui";

/**
 * The addressed server's widgets, for the conversations drawn under it: the
 * transcript draws each widget an agent presented, live, from this one store.
 */
export interface AppWidgetsHost {
    readonly store: HappyAgentWidgetsStore;
    readonly actions?: HappyAgentActivityCardActions;
    /** The server's public address; the window's own when absent. */
    readonly serverUrl?: string;
    readonly open: (id: HappyAgentWidgetId) => void;
}

export const AppWidgetsContext = createContext<AppWidgetsHost | undefined>(undefined);

const SUBSCRIBE_NONE = () => () => undefined;
const SNAPSHOT_NONE = () => undefined;

/**
 * What a transcript needs to draw presented widgets, followed while it is on
 * screen; undefined where the server keeps none.
 */
export function useConversationWidgets(): ConversationWidgets | undefined {
    const host = useContext(AppWidgetsContext);
    const snapshot: HappyAgentWidgetsSnapshot | undefined = useSyncExternalStore(
        host?.store.subscribe ?? SUBSCRIBE_NONE,
        host?.store.get ?? SNAPSHOT_NONE,
        host?.store.get ?? SNAPSHOT_NONE,
    );
    if (!host || !snapshot || snapshot.availability === "unsupported") return undefined;
    return {
        items: snapshot.items,
        removed: snapshot.removed,
        widgetsRequest: host.store.widgetsRequest,
        widgetScript: host.store.widgetScript,
        widgetMedia: host.store.widgetMedia,
        ...(host.serverUrl === undefined ? {} : { serverUrl: host.serverUrl }),
        ...(host.actions ? { actions: host.actions } : {}),
        widgetOpen: host.open,
    };
}
