import { useSyncExternalStore } from "react";
import type {
    HappyAgentActivitiesAgentStore,
    HappyAgentClockStore,
    HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import { HappyAgentActivityGroups, type HappyAgentActivityCardActions } from "happy-desktop-ui";
import { activityCardOf, activityHistoryRowOf } from "../activityPresentation";
import { reactFrameSubscribe } from "../reactFrameSubscribe";

/**
 * One conversation's activities in its side panel's Activity tab: its own
 * open cards, its subagents', and what it finished. On a server without
 * `capabilities.activities` nothing is drawn, and the tab reads as before.
 */
export function HappyAgentActivityGroupsSurface(props: {
    store: HappyAgentActivitiesAgentStore;
    workspace: HappyAgentWorkspaceStore;
    clock: HappyAgentClockStore;
    /** Opens a subagent's conversation from its card's header. */
    onAgentOpen?: (agentId: string) => void;
    actions?: HappyAgentActivityCardActions;
}) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    // The workspace repaints as a transcript streams; its list is read once a frame.
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    if (snapshot.availability !== "available") return null;
    const list = workspace.list;
    const world = { bots: list.bots, tasks: [...list.taskDirectory, ...list.tasksArchived] };
    const host = { ...(props.actions ? { actions: props.actions } : {}) };
    return (
        <HappyAgentActivityGroups
            history={snapshot.history.map((activity) => ({
                id: activity.id,
                ...activityHistoryRowOf(activity),
            }))}
            historyHasMore={snapshot.historyHasMore}
            historyLoadingMore={snapshot.historyLoadingMore}
            onHistoryMore={props.store.historyNextLoad}
            own={snapshot.own.map((activity) => ({
                id: activity.id,
                ...activityCardOf(activity, world, now, host),
            }))}
            subagents={snapshot.subagents.map((activity) => ({
                id: activity.id,
                ...activityCardOf(activity, world, now, {
                    ...host,
                    ...(props.onAgentOpen ? { onAgentOpen: props.onAgentOpen } : {}),
                }),
            }))}
        />
    );
}
