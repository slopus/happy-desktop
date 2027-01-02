import { useSyncExternalStore } from "react";
import { t } from "happy-desktop-i18n";
import {
    happyAgentEntityTile,
    happyAgentTeamProjectThreads,
    projectOverviewAppTabId,
    type HappyAgentArtifactCatalogStore,
    type HappyAgentProjectOverviewApp,
    type HappyAgentTask,
    type HappyAgentTeamProject,
    type HappyAgentTeamProjects,
} from "happy-desktop-state";
import {
    EmptyState,
    HappyAgentProjectOverview,
    HappyAgentProjectOverviewPicker,
    type HappyAgentProjectOverviewPick,
    type MessageReferences,
} from "happy-desktop-ui";

/** A project's Overview in its pane: read live, and changed by who may write in the project. */
export function HappyAgentProjectOverviewSurface(props: {
    readonly projects: HappyAgentTeamProjects;
    readonly project: HappyAgentTeamProject;
    readonly task: HappyAgentTask;
    readonly writable: boolean;
    readonly serverUrl?: string;
    readonly entities?: MessageReferences;
    readonly artifacts?: HappyAgentArtifactCatalogStore;
    /** The tasks the reader has, of which those that are artifacts can be pinned. */
    readonly tasks: readonly HappyAgentTask[];
    readonly onAppOpen: (app: HappyAgentProjectOverviewApp) => void;
}) {
    const { project, task } = props;
    const store = props.projects.overview(project.id);
    const { overview, failure, picking } = useSyncExternalStore(
        store.subscribe,
        store.get,
        store.get,
    );
    // Until it was read, and in the moment before the pane turns to Activity.
    if (!overview) return <EmptyState animation="snail" icon="widget" size="panel" title="" />;
    const threads = happyAgentTeamProjectThreads(task).flatMap(
        function all(entry): readonly (typeof entry)[] {
            return [entry, ...entry.subtasks.flatMap(all)];
        },
    );
    return (
        <>
            <HappyAgentProjectOverview
                cards={overview.cards}
                {...(props.writable
                    ? {
                          edit: {
                              onPin: store.pickerOpen,
                              onUnpin: store.cardUnpin,
                              onResize: store.cardResize,
                              onMove: store.cardMove,
                          },
                      }
                    : {})}
                {...(props.entities ? { entities: props.entities } : {})}
                face={store.face}
                {...(failure === undefined
                    ? {}
                    : { failure: failure.message, onFailureDismiss: store.failureDismiss })}
                facts={{
                    threads: threads.length,
                    working: threads.filter((entry) => entry.conversation.activity === "running")
                        .length,
                    people: project.members.length,
                }}
                onOpen={(cardId) => {
                    const card = overview.cards.find((entry) => entry.id === cardId);
                    if (card?.state === "shown") props.onAppOpen(card.app);
                }}
                {...(props.serverUrl === undefined ? {} : { serverUrl: props.serverUrl })}
                text={overview.text}
            />
            {picking && props.writable ? (
                <ProjectOverviewPicker
                    {...(props.artifacts ? { artifacts: props.artifacts } : {})}
                    onClose={store.pickerClose}
                    onPin={store.cardPin}
                    pinned={
                        new Set(
                            overview.cards.flatMap((card) =>
                                card.state === "shown" ? [projectOverviewAppTabId(card.app)] : [],
                            ),
                        )
                    }
                    private={project.private}
                    projects={props.projects}
                    tasks={props.tasks}
                />
            ) : null}
        </>
    );
}

const subscribeNone = () => () => undefined;
const artifactsNone = () => undefined;

/** Everything the reader could pin: the server's artifacts, the Spaces they may open, and tasks that are artifacts. */
function ProjectOverviewPicker(props: {
    readonly projects: HappyAgentTeamProjects;
    readonly artifacts?: HappyAgentArtifactCatalogStore;
    readonly tasks: readonly HappyAgentTask[];
    readonly pinned: ReadonlySet<string>;
    readonly private: boolean;
    readonly onPin: (app: HappyAgentProjectOverviewApp) => void;
    readonly onClose: () => void;
}) {
    const spacesStore = props.projects.spaces();
    const spaces = useSyncExternalStore(spacesStore.subscribe, spacesStore.get, spacesStore.get);
    const artifacts = useSyncExternalStore(
        props.artifacts?.subscribe ?? subscribeNone,
        props.artifacts?.get ?? artifactsNone,
        props.artifacts?.get ?? artifactsNone,
    );
    const apps = new Map<string, HappyAgentProjectOverviewApp>();
    const pick = (
        app: HappyAgentProjectOverviewApp,
        rest: Omit<HappyAgentProjectOverviewPick, "id" | "pinned">,
    ): HappyAgentProjectOverviewPick => {
        const id = projectOverviewAppTabId(app);
        apps.set(id, app);
        return { ...rest, id, pinned: props.pinned.has(id) };
    };
    const picks = [
        // One never published has nothing to open.
        ...spaces.spaces
            .filter((space) => space.publishedVersion !== null)
            .map((space) =>
                pick({ kind: "space", id: space.id }, { title: space.title, type: "space" }),
            ),
        ...props.tasks
            .filter((task) => task.about?.kind === "artifact")
            .map((task) =>
                pick(
                    { kind: "task", id: task.conversation.id },
                    { title: task.name, type: "html" },
                ),
            ),
        ...(artifacts?.artifacts ?? [])
            .filter((artifact) => artifact.status === "active")
            .map((artifact) => {
                const tile = happyAgentEntityTile(artifact.image?.icon);
                return pick(
                    { kind: "artifact", id: artifact.id },
                    {
                        title: artifact.title,
                        type: artifact.type,
                        ...(artifact.image === null
                            ? {}
                            : { icon: { url: artifact.image.url, ...(tile ? { tile } : {}) } }),
                    },
                );
            }),
    ];
    return (
        <HappyAgentProjectOverviewPicker
            apps={picks}
            loading={spaces.loading || artifacts?.loading === true}
            onClose={() => {
                spacesStore.queryUpdate("");
                props.onClose();
            }}
            onQueryChange={spacesStore.queryUpdate}
            onPin={(id) => {
                const app = apps.get(id);
                if (app) props.onPin(app);
            }}
            private={props.private}
        />
    );
}
