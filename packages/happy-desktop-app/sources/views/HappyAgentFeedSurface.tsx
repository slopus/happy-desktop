import { useSyncExternalStore } from "react";
import {
    feedTodoKey,
    happyAgentArtifactNames,
    happyAgentSurfaceShown,
    type FeedActor,
    type HappyAgentArtifactId,
    type HappyAgentArtifactNames,
    type HappyAgentArtifactTitlesSnapshot,
    type HappyAgentArtifactTitlesStore,
    type HappyAgentBot,
    type HappyAgentClockStore,
    type HappyAgentFeed,
    type HappyAgentFeedBot,
    type HappyAgentFeedItem,
    type HappyAgentFeedReferencesSnapshot,
    type HappyAgentProjectGroup,
    type HappyAgentSpace,
    type HappyAgentSpacesSnapshot,
    type HappyAgentSpacesStore,
    type HappyAgentSurface,
    type HappyAgentSurfacePerson,
    type HappyAgentTask,
    type HappyAgentWorkspaceStore,
    type FeedSubject,
} from "happy-desktop-state";
import {
    EmptyState,
    HappyAgentFeedPage,
    type HappyAgentFeedActor,
    type HappyAgentFeedEntry,
    type HappyAgentFeedFace,
    type HappyAgentFeedSubjectKind,
} from "happy-desktop-ui";
import { botFace, ownerInitials, taskFace } from "../agentFaces";
import { reactFrameSubscribe } from "../reactFrameSubscribe";

/** People are named from the feed's own references, so the shared lookup is given none. */
const PEOPLE_NAMES_NONE: ReadonlyMap<string, string> = new Map();
const PROJECTS_NONE: readonly HappyAgentProjectGroup[] = [];

/**
 * Everything a name or a face on the feed is read from: the stores that sync
 * each kind of thing, never a copy the feed was sent. A rename anywhere shows
 * here as soon as its own store has it.
 */
/** The Spaces of a server that has none: nothing to name. */
const SPACES_NONE: HappyAgentSpacesSnapshot = { loading: false, spaces: [] };
const spacesStoreNone: Pick<HappyAgentSpacesStore, "get" | "subscribe"> = {
    get: () => SPACES_NONE,
    subscribe: () => () => undefined,
};

interface FeedWorld {
    readonly projects: readonly HappyAgentProjectGroup[];
    /** The active bots, as the sidebar shows them. */
    readonly bots: readonly HappyAgentBot[];
    /** Every task, joined or not, archived or not. */
    readonly tasks: readonly HappyAgentTask[];
    readonly surfaces: readonly HappyAgentSurface[];
    /** The Spaces the reader is in, which Space entries are named by. */
    readonly spaces: readonly HappyAgentSpace[];
    readonly titles: HappyAgentArtifactTitlesSnapshot;
    /** People, agents, archived bots, todos, and the reader, read as entries name them. */
    readonly references: HappyAgentFeedReferencesSnapshot;
    readonly names: HappyAgentArtifactNames;
}

/** A bot by id, as the sidebar has it, or from the whole catalog once it is archived. */
type FeedBotFound =
    | { readonly kind: "listed"; readonly bot: HappyAgentBot }
    | { readonly kind: "catalog"; readonly bot: HappyAgentFeedBot };

function feedBotFind(world: FeedWorld, match: (bot: { id: string; agentId: string }) => boolean) {
    const listed = world.bots.find((bot) => match({ id: bot.id, agentId: bot.conversation.id }));
    if (listed) return { kind: "listed", bot: listed } satisfies FeedBotFound;
    for (const bot of world.references.bots?.values() ?? [])
        if (match(bot)) return { kind: "catalog", bot } satisfies FeedBotFound;
    return undefined;
}

function feedBotName(found: FeedBotFound): string {
    return found.bot.name;
}

function feedBotFace(found: FeedBotFound): HappyAgentFeedFace {
    const initials = ownerInitials(found.bot.name);
    if (found.kind === "listed") return { type: "agent", initials, ...botFace(found.bot) };
    const bot = found.bot;
    if (bot.avatar) return { type: "agent", initials, imageUrl: bot.avatar.url };
    return bot.systemKey === "chief_of_staff"
        ? { type: "agent", initials }
        : { type: "agent", initials, placeholderSeed: bot.id };
}

function personFace(person: HappyAgentSurfacePerson | undefined, name: string, seed?: string) {
    return {
        type: "human",
        initials: ownerInitials(name),
        ...(seed === undefined ? {} : { placeholderSeed: seed }),
        ...(person?.photo ? { imageUrl: person.photo.url } : {}),
    } satisfies HappyAgentFeedFace;
}

/**
 * Who made a change, by the name and face the window knows them by now. An
 * agent is its bot's or task's face and name, or its conversation's title; a
 * person is their photo and name from the user directory. The one person of a
 * standalone installation is credited with no id at all, and is the reader.
 * One the window cannot name — a person or agent since deleted — is left out
 * of the list rather than given a stand-in; the count still holds them.
 */
function feedActorOf(actor: FeedActor, world: FeedWorld): HappyAgentFeedActor | undefined {
    if (actor.agentId !== null) {
        const agentId = actor.agentId;
        const bot = feedBotFind(world, (each) => each.agentId === agentId);
        if (bot) return { key: `agent:${agentId}`, name: feedBotName(bot), face: feedBotFace(bot) };
        const task = world.tasks.find((each) => each.conversation.id === agentId);
        if (task)
            return {
                key: `agent:${agentId}`,
                name: task.name,
                face: { type: "agent", ...taskFace(task) },
            };
        const read = world.references.agents.get(agentId);
        const name =
            world.names.agent?.(agentId) ?? (read?.type === "ready" ? read.value.title : undefined);
        if (name === undefined) return undefined;
        return {
            key: `agent:${agentId}`,
            name,
            face: { type: "agent", initials: ownerInitials(name), placeholderSeed: agentId },
        };
    }
    if (actor.userId !== null) {
        const read = world.references.people.get(actor.userId);
        if (read?.type !== "ready" || read.value.name === null) return undefined;
        const name = read.value.name;
        return {
            key: `user:${actor.userId}`,
            name,
            face: personFace(read.value, name, actor.userId),
        };
    }
    // The reader of a standalone installation, as their own chat names them: by
    // their profile's photo, else the initials of its name, else of "You".
    const profile = world.references.profile;
    const own = profile?.name?.trim() || "You";
    return { key: "you", name: "You", face: personFace(profile ?? undefined, own) };
}

/** What an entry is about, in the words and face the window has for it now. */
interface FeedSubjectShown {
    readonly kind: HappyAgentFeedSubjectKind;
    readonly title: string;
    readonly face?: HappyAgentFeedFace;
    readonly artifactType?: HappyAgentFeedEntry["artifactType"];
    /** An artifact's cover and its summary, either of which makes its entry a post. */
    readonly cover?: HappyAgentFeedEntry["cover"];
    readonly summary?: string;
}

/**
 * A subject as its own store has it: a bot's name and face, a task's, a
 * Surface's name and picture, an artifact's title and type. A subject the
 * window does not hold — a kind it does not know, one since gone, or a Surface
 * the desktop does not show — is not shown at all.
 */
function feedSubjectOf(subject: FeedSubject, world: FeedWorld): FeedSubjectShown | undefined {
    const id = subject.id;
    switch (subject.type) {
        case "bot": {
            const bot = feedBotFind(world, (each) => each.id === id);
            return bot && { kind: "bot", title: feedBotName(bot), face: feedBotFace(bot) };
        }
        case "task": {
            const task = world.tasks.find((each) => each.id === id);
            return (
                task && {
                    kind: "task",
                    title: task.name,
                    face: { type: "agent", ...taskFace(task) },
                }
            );
        }
        case "surface": {
            const surface = world.surfaces.find((each) => each.id === id);
            if (!surface || !happyAgentSurfaceShown(surface.type)) return undefined;
            return {
                kind: "surface",
                title: surface.name,
                ...(surface.image
                    ? {
                          face: {
                              type: "agent",
                              initials: ownerInitials(surface.name),
                              imageUrl: surface.image.url,
                          },
                      }
                    : {}),
            };
        }
        case "space": {
            const space = world.spaces.find((each) => each.id === id);
            return space && { kind: "space", title: space.name };
        }
        case "artifact": {
            const artifact = world.titles.get(id as HappyAgentArtifactId);
            if (artifact?.type !== "ready") return undefined;
            const cover = artifact.cover;
            return {
                kind: "artifact",
                title: artifact.title,
                artifactType: artifact.artifactType,
                ...(cover === null
                    ? {}
                    : {
                          cover: {
                              url: cover.url,
                              aspect: cover.aspect,
                              ...(cover.thumbhash === null ? {} : { thumbhash: cover.thumbhash }),
                              ...(artifact.background === null
                                  ? {}
                                  : { background: artifact.background }),
                          },
                      }),
                ...(artifact.summary === null ? {} : { summary: artifact.summary }),
            };
        }
        default:
            return undefined;
    }
}

/** The todo an entry's newest change added, in its current words. */
function feedDetailOf(entry: HappyAgentFeedItem, world: FeedWorld): string | undefined {
    if (entry.todo === undefined) return undefined;
    const todo = world.references.todos.get(feedTodoKey(entry.todo));
    return todo?.type === "ready" && todo.value.text.trim() !== "" ? todo.value.text : undefined;
}

function feedEntryOf(
    entry: HappyAgentFeedItem,
    unread: boolean,
    world: FeedWorld,
): HappyAgentFeedEntry | undefined {
    const subject = feedSubjectOf(entry.subject, world);
    if (!subject) return undefined;
    const detail = feedDetailOf(entry, world);
    return {
        id: entry.id,
        subject: subject.kind,
        ...(subject.artifactType ? { artifactType: subject.artifactType } : {}),
        title: subject.title,
        ...(subject.face ? { face: subject.face } : {}),
        actors: entry.actors.flatMap((actor) => feedActorOf(actor, world) ?? []),
        actorCount: entry.actorCount,
        created: entry.created,
        updates: entry.updates,
        ...(detail === undefined ? {} : { detail }),
        ...(subject.cover ? { cover: subject.cover } : {}),
        ...(subject.summary === undefined ? {} : { summary: subject.summary }),
        lastAt: entry.lastAt,
        unread,
    };
}

/**
 * The reader's feed on one Happy Agent, in the window's content area. The
 * feed holds references only; every name, face, and picture on it is read
 * here from the stores that sync that thing, so it is never out of date.
 * Being on it reads every entry; those new to the reader stay marked for the
 * visit. Opening an entry goes to its subject.
 */
export function HappyAgentFeedSurface(props: {
    feed: HappyAgentFeed;
    clock: HappyAgentClockStore;
    /** The workspace whose list names projects, workspaces, bots, tasks, and conversations. */
    workspace: HappyAgentWorkspaceStore;
    /** The live titles of artifacts, which artifact entries are named by. */
    artifactTitles: HappyAgentArtifactTitlesStore;
    /** The Happy Agent's Surfaces, whose names and pictures their entries wear. */
    surfaces: readonly HappyAgentSurface[];
    /** The Spaces the reader is in, whose names their entries wear; absent where the server has none. */
    spaces?: HappyAgentSpacesStore;
    /** Why this Happy Agent cannot take the reader's changes right now. */
    unavailable?: string;
    /** Goes to what an entry is about; an unknown kind of subject goes nowhere. */
    onSubjectOpen: (subject: FeedSubject) => void;
}) {
    const pageStore = props.feed.page();
    const page = useSyncExternalStore(pageStore.subscribe, pageStore.get, pageStore.get);
    const referencesStore = props.feed.references();
    const references = useSyncExternalStore(
        referencesStore.subscribe,
        referencesStore.get,
        referencesStore.get,
    );
    const titles = useSyncExternalStore(
        props.artifactTitles.subscribe,
        props.artifactTitles.get,
        props.artifactTitles.get,
    );
    // The workspace repaints as a transcript streams; its list is read once a frame.
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const spacesStore = props.spaces ?? spacesStoreNone;
    const spaces = useSyncExternalStore(spacesStore.subscribe, spacesStore.get, spacesStore.get);
    if (page.availability === "unsupported")
        return (
            <EmptyState
                description="This Happy Agent does not track activity yet. Update it to see activity here."
                icon="feed"
                size="panel"
                title="No activity here"
            />
        );
    const list = workspace.list;
    const projects = list.projects.type === "ready" ? list.projects.value : PROJECTS_NONE;
    const tasks = [...list.taskDirectory, ...list.tasksArchived];
    const world: FeedWorld = {
        projects,
        bots: list.bots,
        tasks,
        surfaces: props.surfaces,
        spaces: spaces.spaces,
        titles,
        references,
        names: happyAgentArtifactNames({ projects, bots: list.bots, tasks }, PEOPLE_NAMES_NONE),
    };
    const entries = page.items.flatMap(
        (item) => feedEntryOf(item, item.seenAt === null || page.newIds.has(item.id), world) ?? [],
    );
    return (
        <HappyAgentFeedPage
            feed={{
                items: entries,
                loading: page.loading,
                hasMore: page.hasMore,
                loadingMore: page.loadingMore,
                ...(page.error ? { error: page.error.message } : {}),
            }}
            filter={page.filter}
            highlights={page.highlightsAvailable}
            now={now}
            onEntryOpen={(itemId) => {
                const item = page.items.find((entry) => entry.id === itemId);
                if (!item) return;
                pageStore.entryOpen(itemId);
                props.onSubjectOpen(item.subject);
            }}
            onFilterChange={pageStore.filterUpdate}
            onLoadMore={pageStore.pageNextLoad}
            // Where the reader left the list is kept with it, so going back from
            // what they opened finds that entry where it was.
            scrollPosition={page.scrollPosition}
            onScrollPositionChange={pageStore.scrollPositionUpdate}
            unread={entries.filter((entry) => entry.unread).length}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}
