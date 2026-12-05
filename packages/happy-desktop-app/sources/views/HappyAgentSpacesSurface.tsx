import { useSyncExternalStore } from "react";
import type {
    HappyAgentClockStore,
    HappyAgentSessionId,
    HappyAgentSpaceActor,
    HappyAgentSpaceId,
    HappyAgentSpaceStore,
    HappyAgentSpacesStore,
    HappyAgentTeamRoster,
    HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import {
    HappyAgentSpaceMembersDialog,
    HappyAgentSpacePage,
    HappyAgentSpacesPage,
    localAgoTime,
    type GenUiAction,
    type GenUiActionType,
    type SpaceLabels,
} from "happy-desktop-ui";
import { genUiLinkOpen } from "../conversationGenUiHost";
import { messageReferenceEntities } from "../messageReferences";
import { reactFrameSubscribe } from "../reactFrameSubscribe";

/** A member by the name the team knows them by, the reader as "You". */
function personName(team: HappyAgentTeamRoster | undefined, userId: string): string | undefined {
    if (userId === team?.viewerId) return "You";
    return team?.members.find((member) => member.id === userId)?.name;
}

/**
 * One Happy Cloud server's Spaces: the list, or one Space's canvas when
 * `space` is given. Each stays current on its own from the server's `space.*`
 * events; a node's Gen UI messages its agent through the reader's own
 * conversation send, as a Gen UI card in a message does.
 */
export function HappyAgentSpacesSurface(props: {
    readonly spaces: HappyAgentSpacesStore;
    /** The Space the address opens. */
    readonly space?: HappyAgentSpaceStore;
    readonly clock: HappyAgentClockStore;
    /** Names the people changes credit; without it they are "A person". */
    readonly team?: HappyAgentTeamRoster;
    /** Names the agents this window knows, and sends their messages. */
    readonly workspace: HappyAgentWorkspaceStore;
    onSpaceOpen(spaceId: HappyAgentSpaceId): void;
    onSpacesOpen(): void;
    /** Opens an agent's conversation. */
    onAgentOpen(agentId: HappyAgentSessionId): void;
    /** Opens a safe HTTPS link outside Happy. */
    onExternalLinkOpen(url: string): void;
    /** Opens a plugin's page, where the window has one. */
    onPluginOpen?(pluginId: string): void;
}) {
    const list = useSyncExternalStore(props.spaces.subscribe, props.spaces.get, props.spaces.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    if (props.space === undefined)
        return (
            <HappyAgentSpacesPage
                labels={{ time: (at) => localAgoTime(at, now) }}
                onSpaceOpen={props.onSpaceOpen}
                spaces={list}
            />
        );
    return <HappyAgentSpaceSurface {...props} now={now} store={props.space} />;
}

function HappyAgentSpaceSurface(props: {
    readonly store: HappyAgentSpaceStore;
    readonly now: number;
    readonly team?: HappyAgentTeamRoster;
    readonly workspace: HappyAgentWorkspaceStore;
    onSpacesOpen(): void;
    onAgentOpen(agentId: HappyAgentSessionId): void;
    onExternalLinkOpen(url: string): void;
    onPluginOpen?(pluginId: string): void;
}) {
    const store = props.store;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    // The workspace repaints as a transcript streams; its list is read once a frame.
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const agents = messageReferenceEntities(workspace.list).agents;
    const canvasAgents = new Map(
        [...snapshot.nodes.values()].flatMap((node) =>
            node.kind === "agent" && node.agent?.title ? [[node.agentId, node.agent.title]] : [],
        ),
    );
    const actorLabel = (actor: HappyAgentSpaceActor): string => {
        if (actor.agentId !== null) {
            const agent = canvasAgents.get(actor.agentId) ?? agents.get(actor.agentId)?.label;
            if (agent !== undefined) return agent;
            // An agent this window doesn't list is still credited to the member it acted for.
            const person = actor.userId === null ? undefined : personName(props.team, actor.userId);
            if (person === "You") return "Your agent";
            return person === undefined ? "An agent" : `${person}'s agent`;
        }
        if (actor.userId !== null) return personName(props.team, actor.userId) ?? "A person";
        return "Happy";
    };
    const labels: SpaceLabels = {
        actor: actorLabel,
        time: (at) => localAgoTime(at, props.now),
    };
    const supported: GenUiActionType[] = ["message", "open", "copy"];
    if (props.onPluginOpen) supported.push("plugin");
    const action = async (agentId: HappyAgentSessionId | null, act: GenUiAction) => {
        switch (act.type) {
            case "message":
                if (agentId === null) return;
                await props.workspace.messageSend(agentId, act.text);
                return;
            case "open":
                genUiLinkOpen(act.url, undefined, props.onExternalLinkOpen);
                return;
            case "copy":
                await navigator.clipboard.writeText(act.text);
                return;
            case "plugin":
                props.onPluginOpen?.(act.plugin.id);
                return;
            default:
                return;
        }
    };
    return (
        <>
            <HappyAgentSpacePage
                genUiActionsSupported={new Set(supported)}
                labels={labels}
                onAgentOpen={props.onAgentOpen}
                onBack={props.onSpacesOpen}
                onGenUiAction={action}
                onHistoryOpen={store.historyOpen}
                onMembersOpen={store.membersOpen}
                onNodeDelete={store.nodeDelete}
                onNodeLayout={store.nodeLayoutUpdate}
                onNodeMoving={store.nodeMoving}
                snapshot={snapshot}
            />
            {snapshot.members && snapshot.space ? (
                <HappyAgentSpaceMembersDialog
                    onClose={store.membersClose}
                    onQueryChange={store.membersQueryUpdate}
                    onRemove={store.memberRemove}
                    onRoleChange={store.memberRoleUpdate}
                    sheet={snapshot.members}
                    space={snapshot.space}
                />
            ) : null}
        </>
    );
}
