import { useSyncExternalStore } from "react";
import {
    happyAgentAutomatonIdRead,
    type HappyAgentAutomata,
    type HappyAgentAutomataSnapshot,
    type HappyAgentAutomataStore,
    type HappyAgentAutomaton,
    type HappyAgentAutomatonId,
    type HappyAgentClockStore,
    type HappyAgentTeamRoster,
} from "happy-desktop-state";
import {
    EmptyState,
    HappyAgentAutomatonChatPanel,
    HappyAgentAutomatonCreateDialog,
    HappyAgentAutomatonPage,
    type HappyAgentAutomatonPerson,
    type SidebarItem,
    type SidebarSection,
} from "happy-desktop-ui";
import { ownerInitials } from "../agentFaces";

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
    createDialog: { phase: "closed" },
};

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
 * automata. The heading stays with none, since its + is where the first one
 * is named; archived automata leave the list.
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
            action: {
                disabled: !online,
                icon: "plus",
                label: "New automaton",
                reveal: "always",
            },
        },
    ];
}

/** The dialog a new automaton is named in, while the list's store holds it open. */
export function HappyAgentAutomatonCreateHost(props: {
    readonly store: HappyAgentAutomataStore;
    readonly snapshot: HappyAgentAutomataSnapshot;
    readonly onCreated: (automatonId: HappyAgentAutomatonId) => void;
}) {
    const dialog = props.snapshot.createDialog;
    if (dialog.phase !== "open") return null;
    return (
        <HappyAgentAutomatonCreateDialog
            dialog={dialog}
            onClose={props.store.createDialogClose}
            onNameChange={props.store.createNameUpdate}
            onSubmit={() =>
                void props.store.createSubmit().then((id) => {
                    if (id !== undefined) props.onCreated(id);
                })
            }
        />
    );
}

export interface HappyAgentAutomatonSurfaceProps {
    readonly automata: HappyAgentAutomata;
    readonly automatonId: string;
    readonly clock: HappyAgentClockStore;
    readonly team: HappyAgentTeamRoster;
    readonly online: boolean;
}

/**
 * One automaton, from its server's list and its own chat store: the canvas
 * with its status, and its chat beside it. Its agent's transcript is never
 * read; the chat holds only messages and replies.
 */
export function HappyAgentAutomatonSurface(props: HappyAgentAutomatonSurfaceProps) {
    const list = props.automata.list();
    const snapshot = useSyncExternalStore(list.subscribe, list.get, list.get);
    const id = happyAgentAutomatonIdRead(props.automatonId);
    const automaton =
        id === undefined ? undefined : snapshot.automata.find((entry) => entry.id === id);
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
    return <HappyAgentAutomatonOpen {...props} automaton={automaton} />;
}

function HappyAgentAutomatonOpen(
    props: HappyAgentAutomatonSurfaceProps & { readonly automaton: HappyAgentAutomaton },
) {
    const { automaton } = props;
    const store = props.automata.chat(automaton.id);
    const chat = useSyncExternalStore(store.subscribe, store.get, store.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const people = new Map<string, HappyAgentAutomatonPerson>(
        props.team.members.map((member) => [
            member.id,
            { name: member.name, ...(member.imageUrl ? { imageUrl: member.imageUrl } : {}) },
        ]),
    );
    const face = automatonFace(automaton);
    return (
        <HappyAgentAutomatonPage
            automaton={{
                name: automaton.name,
                face,
                status: automaton.status,
                subtasks: automaton.subtaskIds.length,
                archived: automaton.archivedAt !== null,
            }}
            chat={
                <HappyAgentAutomatonChatPanel
                    automaton={{
                        id: automaton.id,
                        name: automaton.name,
                        ...(automaton.avatar ? { imageUrl: automaton.avatar.url } : {}),
                    }}
                    chat={chat}
                    focusOnType={chat.panelOpen}
                    onDraftChange={store.draftUpdate}
                    onDraftSubmit={store.draftSubmit}
                    onFailureDismiss={store.failureDismiss}
                    onMessageRetry={store.messageRetry}
                    onOlderLoad={store.olderLoad}
                    people={people}
                    {...(props.team.viewerId === undefined
                        ? {}
                        : { viewerId: props.team.viewerId })}
                    {...(!props.online
                        ? {
                              unavailable:
                                  "The server is unreachable. Messages send once it's back.",
                          }
                        : automaton.archivedAt !== null
                          ? { unavailable: "This automaton is archived." }
                          : {})}
                />
            }
            chatOpen={chat.panelOpen}
            now={now}
            onChatOpenChange={store.panelOpenUpdate}
        />
    );
}
