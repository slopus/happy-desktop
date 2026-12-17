import { useSyncExternalStore, type ReactNode } from "react";
import {
    HAPPY_AGENT_AUTOMATON_INSTRUCTIONS_MAX_BYTES,
    happyAgentAutomatonIdRead,
    happyAgentAutomatonLocation,
    happyAgentAutomatonMenus,
    type HappyAgentActivities,
    type HappyAgentActivitiesAgentSnapshot,
    type HappyAgentAutomata,
    type HappyAgentAutomataSnapshot,
    type HappyAgentAutomaton,
    type HappyAgentAutomatonId,
    type HappyAgentAutomatonLogLine,
    type HappyAgentAutomatonModel,
    type HappyAgentClockStore,
    type HappyAgentSessionLocation,
    type HappyAgentWorkspaceStore,
} from "happy-desktop-state";
import {
    ComposerModelControl,
    EmptyState,
    HappyAgentAutomatonPage,
    HappyAgentBotSettingsDialog,
    happyAgentComposerModelControlProps,
    type SidebarItem,
    type SidebarSection,
} from "happy-desktop-ui";
import { activityCardOf } from "../activityPresentation";
import { ownerInitials } from "../agentFaces";
import { reactFrameSubscribe } from "../reactFrameSubscribe";

/** The sidebar's Automata heading, one per window: it lists the addressed server's. */
export const AUTOMATA_SECTION_ID = "automata";

const AUTOMATON_ROW_PREFIX = "automaton:";

export function automatonRowId(id: string): string {
    return `${AUTOMATON_ROW_PREFIX}${id}`;
}

/** The automaton a sidebar row opens, or undefined for any other row. */
export function automatonRowParse(rowId: string): HappyAgentAutomatonId | undefined {
    return rowId.startsWith(AUTOMATON_ROW_PREFIX)
        ? happyAgentAutomatonIdRead(rowId.slice(AUTOMATON_ROW_PREFIX.length))
        : undefined;
}

/** The list of a connection without automata: nothing, and nothing to wait for. */
export const AUTOMATA_NONE: HappyAgentAutomataSnapshot = {
    availability: "unsupported",
    automata: [],
    loading: false,
    error: null,
    chatsClosed: new Set(),
    modelsPending: new Map(),
    modelErrors: new Map(),
    settings: null,
};

/** The activities of a server that keeps none, or before the automaton is known. */
const ACTIVITIES_NONE: HappyAgentActivitiesAgentSnapshot = {
    availability: "unsupported",
    own: [],
    subagents: [],
    history: [],
    loading: false,
    historyHasMore: false,
    historyLoadingMore: false,
    error: null,
};
const ACTIVITIES_NONE_STORE = {
    get: () => ACTIVITIES_NONE,
    subscribe: () => () => undefined,
};

/** The log while the automaton's conversation is still opening. */
const AUTOMATON_LOG_NONE: readonly HappyAgentAutomatonLogLine[] = [];

/** An automaton's face: its picture, or the live placeholder its id picks, as a bot's. */
function automatonFace(automaton: HappyAgentAutomaton) {
    return {
        initials: ownerInitials(automaton.name),
        ...(automaton.avatar
            ? { imageUrl: automaton.avatar.url }
            : { placeholderSeed: automaton.id }),
    };
}

/**
 * Where an automaton stands, in its row's activity lane: ongoing work spins,
 * and one blocked on a person asks for the reader, as an agent waiting on a
 * question does.
 */
function automatonRowStatus(automaton: HappyAgentAutomaton): Pick<SidebarItem, "status"> {
    switch (automaton.status.state) {
        case "ongoing":
            return { status: "working" };
        case "blocked":
            return { status: "awaitingInput" };
        case "paused":
        case "completed":
            return {};
    }
}

/**
 * The Automata heading and its rows, under the bots, on a server that has
 * automata. The heading stays with none, offering to ask the Chief of Staff
 * for the first one; archived automata leave the list.
 */
export function automataSections(
    snapshot: HappyAgentAutomataSnapshot,
    online: boolean,
): SidebarSection[] {
    if (snapshot.availability !== "available") return [];
    return [
        {
            id: AUTOMATA_SECTION_ID,
            label: "Automata",
            acceptsDrops: false,
            items: snapshot.automata
                .filter((automaton) => automaton.archivedAt === null)
                .map((automaton) => ({
                    id: automatonRowId(automaton.id),
                    // Drawn as a bot's row is, whose identity it shares.
                    kind: "project",
                    label: automaton.name,
                    reorderable: false,
                    ...automatonRowStatus(automaton),
                    ...automatonFace(automaton),
                })),
            // Only the Chief of Staff makes automata, so the heading has no +:
            // an empty list asks it for the first one.
            emptyAction: {
                disabled: !online,
                icon: "spark",
                label: "Ask the Chief of Staff for one",
            },
        },
    ];
}

export interface HappyAgentAutomatonSurfaceProps {
    readonly automata: HappyAgentAutomata;
    readonly automatonId: string;
    readonly clock: HappyAgentClockStore;
    /** The window's workspace, whose open conversation is the automaton's chat. */
    readonly workspace: HappyAgentWorkspaceStore;
    /** The server's activities, whose agent listing names the automaton's tree's. */
    readonly activities?: HappyAgentActivities | undefined;
    /** Whether the server can take a change now. */
    readonly online: () => boolean;
    /** Opens one of its agents' conversations, from an activity card's header. */
    readonly onAgentOpen?: (location: HappyAgentSessionLocation) => void;
    /**
     * The automaton's chat as the window composes every chat: its root agent's
     * ordinary conversation, transcript and composer, at `location`.
     */
    readonly chatConversation: (
        location: HappyAgentSessionLocation,
        automatonName: string,
    ) => ReactNode;
}

/**
 * One automaton, from its server's list: the canvas with its status, and
 * beside it its root agent's own conversation, which shows people's messages
 * and the automaton's replies alone.
 */
export function HappyAgentAutomatonSurface(props: HappyAgentAutomatonSurfaceProps) {
    const list = props.automata.list();
    const snapshot = useSyncExternalStore(list.subscribe, list.get, list.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const id = happyAgentAutomatonIdRead(props.automatonId);
    const automaton =
        id === undefined ? undefined : snapshot.automata.find((entry) => entry.id === id);
    // Its tree's open activities: its root agent's, and its subtasks' and helpers'.
    const activityStore =
        automaton !== undefined && props.activities?.availability() === "available"
            ? props.activities.agent(automaton.agentId)
            : ACTIVITIES_NONE_STORE;
    const activities = useSyncExternalStore(
        activityStore.subscribe,
        activityStore.get,
        activityStore.get,
    );
    if (id === undefined || automaton === undefined)
        return (
            <EmptyState
                description={
                    snapshot.loading
                        ? "Reading this server's automata."
                        : "It may have been removed, or it isn't yours to see."
                }
                icon="spark"
                size="panel"
                title={snapshot.loading ? "Opening…" : "This automaton isn't here"}
            />
        );
    const chatOpen = !snapshot.chatsClosed.has(automaton.id);
    // Its log is read from the same conversation its chat shows, once open.
    const conversation =
        workspace.conversation.type === "ready" &&
        workspace.conversation.value.conversationId === automaton.agentId
            ? workspace.conversation.value
            : undefined;
    const location = happyAgentAutomatonLocation(automaton);
    const model = snapshot.modelsPending.get(automaton.id) ?? automaton.model;
    const modelUpdate = (next: Partial<HappyAgentAutomatonModel>): void => {
        if (props.online()) list.modelUpdate(automaton.id, { ...model, ...next });
    };
    const menus = conversation?.menus;
    const world = {
        bots: workspace.list.bots,
        tasks: [...workspace.list.taskDirectory, ...workspace.list.tasksArchived],
    };
    const face = automatonFace(automaton);
    const onAgentOpen = props.onAgentOpen;
    const activityCards = [...activities.own, ...activities.subagents]
        // Oldest first, so a new card arrives under the ones already there.
        .sort((left, right) => left.createdAt - right.createdAt)
        .map((activity) => {
            const card = activityCardOf(activity, world, now, {
                ...(onAgentOpen
                    ? {
                          onAgentOpen: (agentId: string) =>
                              onAgentOpen({
                                  ...location,
                                  sessionId: agentId as HappyAgentSessionLocation["sessionId"],
                              }),
                      }
                    : {}),
            });
            // No bot or task owns an automaton's tree, so it names its own agents.
            const own = activity.agentId === automaton.agentId;
            return {
                id: activity.id,
                ...card,
                agent: own
                    ? {
                          name: automaton.name,
                          place: "Automaton",
                          face: { type: "agent" as const, ...face },
                      }
                    : { ...card.agent, place: `Subtask of ${automaton.name}` },
            };
        });
    const modelError = snapshot.modelErrors.get(automaton.id);
    // Its settings, in the editor a bot's use; an untouched field follows the
    // automaton's own value, so a rewrite it makes itself shows at once.
    const settings = snapshot.settings?.automatonId === automaton.id ? snapshot.settings : null;
    const instructions = settings?.instructionsDraft ?? automaton.instructions ?? "";
    const settingsDialog = settings ? (
        <HappyAgentBotSettingsDialog
            instructions={instructions}
            instructionsBytes={new TextEncoder().encode(instructions).byteLength}
            instructionsMaximumBytes={HAPPY_AGENT_AUTOMATON_INSTRUCTIONS_MAX_BYTES}
            name={automaton.name}
            nameDraft={settings.nameDraft ?? automaton.name}
            onClose={() => list.settingsCancel()}
            onInstructionsChange={(value) => list.settingsInstructionsUpdate(value)}
            onNameChange={(value) => list.settingsNameUpdate(value)}
            onSubmit={() => {
                if (props.online()) list.settingsSubmit();
            }}
            subject="automaton"
            submitting={settings.submitting}
            {...(automaton.avatar
                ? { imageUrl: automaton.avatar.url }
                : { placeholderSeed: automaton.id })}
            {...(settings.error ? { error: settings.error.message } : {})}
        />
    ) : null;
    return (
        <>
            {settingsDialog}
            <HappyAgentAutomatonPage
                onInstructionsOpen={() => list.settingsOpen(automaton.id)}
                activities={activityCards}
                {...(menus
                    ? {
                          model: (
                              <ComposerModelControl
                                  {...happyAgentComposerModelControlProps(
                                      happyAgentAutomatonMenus(menus, model),
                                      {
                                          onModelChange: (selection) =>
                                              modelUpdate({
                                                  ...(selection.providerId === undefined
                                                      ? {}
                                                      : { providerId: selection.providerId }),
                                                  modelId: selection.modelId,
                                                  ...(selection.effort === undefined
                                                      ? {}
                                                      : { effort: selection.effort }),
                                              }),
                                          onEffortChange: (effort) => {
                                              if (effort !== undefined) modelUpdate({ effort });
                                          },
                                      },
                                  )}
                              />
                          ),
                      }
                    : {})}
                {...(modelError ? { modelError: modelError.message } : {})}
                automaton={{
                    name: automaton.name,
                    face,
                    status: automaton.status,
                    log: conversation?.automatonLog ?? AUTOMATON_LOG_NONE,
                    subtasks: automaton.subtaskIds.length,
                    archived: automaton.archivedAt !== null,
                }}
                chat={props.chatConversation(location, automaton.name)}
                chatOpen={chatOpen}
                now={now}
                onChatOpenChange={(open) => list.chatOpenUpdate(automaton.id, open)}
            />
        </>
    );
}
