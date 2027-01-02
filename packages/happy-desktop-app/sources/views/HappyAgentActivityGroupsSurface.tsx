import { useSyncExternalStore, type ReactNode } from "react";
import type {
    HappyAgentActivitiesAgentSnapshot,
    HappyAgentActivitiesAgentStore,
    HappyAgentClockStore,
    HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import { HappyAgentActivityGroups, type HappyAgentActivityCardActions } from "happy-desktop-ui";
import { activityCardOf } from "../activityPresentation";
import { reactFrameSubscribe } from "../reactFrameSubscribe";

const ACTIVITIES_NONE: HappyAgentActivitiesAgentSnapshot = {
    availability: "unsupported",
    own: [],
    subagents: [],
    history: [],
    historyHasMore: false,
    historyLoadingMore: false,
    loading: false,
    error: null,
};
const activitiesNoneGet = () => ACTIVITIES_NONE;
const activitiesNoneSubscribe = () => () => undefined;

/**
 * One conversation's activities in its side panel's Activity tab: its own
 * open cards, its subagents', and what it finished. On a server without
 * `capabilities.activities` nothing is drawn, and the tab reads as before.
 */
export function HappyAgentActivityGroupsSurface(props: {
    /** Absent on a server without `capabilities.activities`, where only previews lead. */
    store: HappyAgentActivitiesAgentStore | undefined;
    /** The previews its agent has open, leading the groups. */
    previews?: ReactNode;
    workspace: HappyAgentWorkspaceStore;
    clock: HappyAgentClockStore;
    /** Opens a subagent's conversation from its card's header. */
    onAgentOpen?: (agentId: string) => void;
    actions?: HappyAgentActivityCardActions;
    /** Draws only the conversation's own open cards, under no heading. */
    ownOnly?: boolean;
}) {
    const store = props.store;
    const snapshot = useSyncExternalStore(
        store?.subscribe ?? activitiesNoneSubscribe,
        store?.get ?? activitiesNoneGet,
        store?.get ?? activitiesNoneGet,
    );
    // The workspace repaints as a transcript streams; its list is read once a frame.
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    if (snapshot.availability !== "available" || store === undefined)
        return props.ownOnly || props.previews === undefined ? null : (
            <HappyAgentActivityGroups
                history={[]}
                own={[]}
                previews={props.previews}
                subagents={[]}
            />
        );
    const list = workspace.list;
    const world = { bots: list.bots, tasks: [...list.taskDirectory, ...list.tasksArchived] };
    const host = { ...(props.actions ? { actions: props.actions } : {}) };
    const own = snapshot.own.map((activity) => ({
        id: activity.id,
        ...activityCardOf(activity, world, now, host),
        // The pane already says whose work it is.
        ...(props.ownOnly ? { author: "hidden" as const } : {}),
    }));
    if (props.ownOnly)
        return <HappyAgentActivityGroups headingsHidden history={[]} own={own} subagents={[]} />;
    return (
        <HappyAgentActivityGroups
            history={snapshot.history.map((activity) => ({
                id: activity.id,
                ...activityCardOf(activity, world, now, host),
            }))}
            historyHasMore={snapshot.historyHasMore}
            historyLoadingMore={snapshot.historyLoadingMore}
            onHistoryMore={store.historyNextLoad}
            {...(props.previews === undefined ? {} : { previews: props.previews })}
            own={own}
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
