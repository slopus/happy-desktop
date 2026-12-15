import { useSyncExternalStore } from "react";
import type { HappyAgentActivitiesAgentStore } from "happy-desktop-state";
import { HappyAgentActivityHeaderStatus } from "happy-desktop-ui";

/**
 * Where a conversation's open activities stand, in its header: its own and
 * its subagents', the same ones its side pane's Activity tab draws. Nothing
 * is drawn while none are open.
 */
export function HappyAgentActivityHeaderStatusSurface(props: {
    store: HappyAgentActivitiesAgentStore;
    /** Shows the side pane on its Activity tab. */
    onOpen: () => void;
}) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    if (snapshot.availability !== "available") return null;
    return (
        <HappyAgentActivityHeaderStatus
            activities={[...snapshot.own, ...snapshot.subagents]}
            onOpen={props.onOpen}
        />
    );
}
