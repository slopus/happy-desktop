import { t } from "happy-desktop-i18n";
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
    type HappyAgentActivities,
    type HappyAgentActivitiesLiveSnapshot,
    type HappyAgentActivityId,
    happyAgentActivityIdRead,
    type HappyAgentActivityReference,
    type HappyAgentBot,
    type HappyAgentClockStore,
    type HappyAgentFeed,
    type HappyAgentFeedBot,
    type HappyAgentFeedItem,
    type HappyAgentFeedReferencesSnapshot,
    type HappyAgentProjectGroup,
    type HappyAgentSurface,
    type HappyAgentSurfacePerson,
    type HappyAgentTask,
    type HappyAgentWorkspaceStore,
    type FeedSubject,
    type HappyAgentArtifactPeopleStore,
    type HappyInboxConversation,
    type HappyInboxEntry,
    type HappyInboxSnapshot,
    type HappyInboxStore,
} from "happy-desktop-state";
import {
    EmptyState,
    HappyAgentActivityCard,
    HappyAgentActivityLive,
    happyAgentActivityOutcomeText,
    HappyAgentFeedPage,
    messageReferencesPlainText,
    type HappyAgentActivityCardActions,
    type HappyAgentFeedActor,
    type HappyAgentFeedEntry,
    type HappyAgentFeedFace,
    type HappyAgentFeedSubjectKind,
} from "happy-desktop-ui";
import { activityAgentOf, activityCardOf, activityIsRoot } from "../activityPresentation";
import { botFace, ownerInitials, taskFace } from "../agentFaces";
import { taskNameSaid } from "../taskContentKinds";
import { reactFrameSubscribe } from "../reactFrameSubscribe";

/** People are named from the feed's own references, so the shared lookup is given none. */
const PEOPLE_NAMES_NONE: ReadonlyMap<string, string> = new Map();
const PROJECTS_NONE: readonly HappyAgentProjectGroup[] = [];
const ACTIVITY_REFERENCES_NONE: ReadonlyMap<HappyAgentActivityId, HappyAgentActivityReference> =
    new Map();
const LIVE_NONE: HappyAgentActivitiesLiveSnapshot = {
    availability: "unsupported",
    items: new Map(),
    loading: false,
    error: null,
};
const SUBSCRIBE_NONE = () => () => undefined;
const activityReferencesNone = () => ACTIVITY_REFERENCES_NONE;
const liveNone = () => LIVE_NONE;
const INBOX_NONE: HappyInboxSnapshot = {
    status: "loading",
    entries: [],
    unread: 0,
    hasMore: false,
    loadingMore: false,
};
const inboxNone = () => INBOX_NONE;
const PEOPLE_NONE: ReadonlyMap<string, string> = new Map();
const peopleNone = () => PEOPLE_NONE;

/** What an inbox entry needs named: who did it, and where. */
interface InboxWorld {
    readonly feed: FeedWorld;
    /** Reads what an agent is called, once; it shows as soon as it is known. */
    readonly agentRequest: (agentId: string) => void;
    readonly people: HappyAgentArtifactPeopleStore | undefined;
    readonly place: ((conversation: HappyInboxConversation) => string | undefined) | undefined;
}

/** "Mia", or an agent's name; a person not known yet is asked for. */
function inboxActorOf(
    entry: HappyInboxEntry,
    world: InboxWorld,
): { readonly name: string; readonly face: HappyAgentFeedFace } {
    const actor = entry.actor;
    if (actor.kind === "user") {
        const person = world.people?.person(actor.id);
        const name = person?.name ?? world.people?.get().get(actor.id);
        if (name === undefined) world.people?.userNameRequest(actor.id);
        const shown = name ?? t().app.who.someone;
        return {
            name: shown,
            face: {
                type: "human",
                initials: ownerInitials(shown),
                placeholderSeed: actor.id,
                ...(person?.imageUrl === undefined ? {} : { imageUrl: person.imageUrl }),
            },
        };
    }
    if (!actor.hidden) {
        const agent = feedActorOf({ agentId: actor.id, userId: null }, world.feed);
        if (agent !== undefined) return agent;
        world.agentRequest(actor.id);
    }
    return {
        name: t().app.who.anAgent,
        face: { type: "agent", initials: "A", placeholderSeed: actor.id },
    };
}

/**
 * One inbox entry in the Feed's words: who did what to the reader, and where.
 * A folder shared with them is shown as nothing: the sidebar has no folders.
 */
function inboxFeedEntryOf(
    entry: HappyInboxEntry,
    world: InboxWorld,
): HappyAgentFeedEntry | undefined {
    if (entry.kind === "folder_shared") return undefined;
    const actor = inboxActorOf(entry, world);
    const place = entry.conversation === null ? undefined : world.place?.(entry.conversation);
    const words = t().app.feed;
    const name = actor.name;
    const emoji = entry.emoji ?? "";
    // A question on a quest's board is written as a mention, for older apps.
    const title = entry.quest
        ? t().quests.inbox.asked({
              name,
              title: entry.quest.title.trim() || t().quests.board.untitled,
          })
        : place === undefined
          ? entry.kind === "mention"
              ? words.mentioned({ name })
              : entry.kind === "reaction"
                ? words.reacted({ name, emoji })
                : words.pinned({ name })
          : entry.kind === "mention"
            ? words.mentionedIn({ name, place })
            : entry.kind === "reaction"
              ? words.reactedIn({ name, emoji, place })
              : words.pinnedIn({ name, place });
    // A question's own words are its title already: which quest it is in says more.
    const excerpt = entry.excerpt === entry.quest?.title ? (place ?? null) : entry.excerpt;
    return {
        id: entry.id,
        subject: "unknown",
        title,
        face: actor.face,
        actors: [],
        actorCount: 0,
        created: false,
        updates: 0,
        // The excerpt is the message's own text: its links read as their words.
        detail: excerpt === null ? "" : messageReferencesPlainText(excerpt, undefined),
        lastAt: entry.createdAt,
        unread: !entry.read,
    };
}

/**
 * Everything a name or a face on the feed is read from: the stores that sync
 * each kind of thing, never a copy the feed was sent. A rename anywhere shows
 * here as soon as its own store has it.
 */
interface FeedWorld {
    readonly projects: readonly HappyAgentProjectGroup[];
    /** The active bots, as the sidebar shows them. */
    readonly bots: readonly HappyAgentBot[];
    /** Every task, joined or not, archived or not. */
    readonly tasks: readonly HappyAgentTask[];
    readonly surfaces: readonly HappyAgentSurface[];
    readonly titles: HappyAgentArtifactTitlesSnapshot;
    /** People, agents, archived bots, todos, and the reader, read as entries name them. */
    readonly references: HappyAgentFeedReferencesSnapshot;
    readonly names: HappyAgentArtifactNames;
    /** Completed activities, which their entries are named by. */
    readonly activities: ReadonlyMap<HappyAgentActivityId, HappyAgentActivityReference>;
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
    if (bot.avatar)
        return {
            type: "agent",
            initials,
            imageUrl: bot.avatar.url,
            ...(bot.avatar.tile === undefined ? {} : { imageTile: bot.avatar.tile }),
        };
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
                name: taskNameSaid(task),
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
            userId: actor.userId,
            name,
            face: personFace(read.value, name, actor.userId),
        };
    }
    // The reader of a standalone installation, as their own chat names them: by
    // their profile's photo, else the initials of its name, else of "You".
    const profile = world.references.profile;
    const own = profile?.name?.trim() || t().app.who.you;
    return { key: "you", name: t().app.who.you, face: personFace(profile ?? undefined, own) };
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
    /** A few words about what happened, such as how an activity ended. */
    readonly detail?: string;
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
                    title: taskNameSaid(task),
                    face: { type: "agent", ...taskFace(task) },
                }
            );
        }
        case "vault":
        case "surface": {
            const surface = world.surfaces.find((each) => each.id === id);
            if (!surface || !happyAgentSurfaceShown(surface.type)) return undefined;
            return {
                kind: subject.type === "vault" ? "vault" : "surface",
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
        case "activity": {
            const activityId = happyAgentActivityIdRead(id);
            const read = activityId ? world.activities.get(activityId) : undefined;
            if (read?.type !== "ready") return undefined;
            const activity = read.value;
            // Only a completed activity has an entry; an open one is live above.
            if (activity.outcome === null) return undefined;
            const agent = activityAgentOf(activity, world);
            return {
                kind: "activity",
                title: activity.title,
                face: agent.face,
                detail: `${agent.name} · ${happyAgentActivityOutcomeText({
                    outcome: activity.outcome,
                    status: activity.status,
                    summary: activity.summary,
                })}`,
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
    const detail = subject.detail ?? feedDetailOf(entry, world);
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
    /** Why this Happy Agent cannot take the reader's changes right now. */
    unavailable?: string;
    /** Goes to what an entry is about; an unknown kind of subject goes nowhere. */
    onSubjectOpen: (subject: FeedSubject) => void;
    /**
     * Agents' live activities, on a server that keeps them: the open ones
     * lead the page as "Live now", and completed ones are named in the Feed.
     */
    activities?: HappyAgentActivities;
    /** Opens an agent's conversation, from an activity card's header or entry. */
    onAgentOpen?: (agentId: string) => void;
    /** What an activity card's buttons can do here. */
    activityActions?: HappyAgentActivityCardActions;
    /**
     * The reader's activity inbox, on a server that keeps one: the page opens
     * on it as "For you".
     */
    inbox?: HappyInboxStore;
    /** Who the people acting in the inbox are. */
    people?: HappyAgentArtifactPeopleStore;
    /** A conversation's name as an inbox row says where: "#humans", "Mia", a bot's name. */
    inboxPlace?: (conversation: HappyInboxConversation) => string | undefined;
    /** Goes to what an inbox entry is about: its message. */
    onInboxOpen?: (entry: HappyInboxEntry) => void;
}) {
    const inboxStore = props.inbox;
    const inbox = useSyncExternalStore(
        inboxStore?.subscribe ?? SUBSCRIBE_NONE,
        inboxStore?.get ?? inboxNone,
        inboxStore?.get ?? inboxNone,
    );
    // Names arrive as they are read; each is a new snapshot.
    useSyncExternalStore(
        props.people?.subscribe ?? SUBSCRIBE_NONE,
        props.people?.get ?? peopleNone,
        props.people?.get ?? peopleNone,
    );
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
    const liveStore = props.activities?.live();
    const live = useSyncExternalStore(
        liveStore?.subscribe ?? SUBSCRIBE_NONE,
        liveStore?.get ?? liveNone,
        liveStore?.get ?? liveNone,
    );
    const activityReferencesStore = props.activities?.references();
    const activityReferences = useSyncExternalStore(
        activityReferencesStore?.subscribe ?? SUBSCRIBE_NONE,
        activityReferencesStore?.get ?? activityReferencesNone,
        activityReferencesStore?.get ?? activityReferencesNone,
    );
    if (page.availability === "unsupported")
        return (
            <EmptyState
                description={t().app.feed.unsupported}
                icon="feed"
                size="panel"
                title={t().app.feed.unsupportedTitle}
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
        titles,
        references,
        names: happyAgentArtifactNames({ projects, bots: list.bots, tasks }, PEOPLE_NAMES_NONE),
        activities: activityReferences,
    };
    // Without `capabilities.activities` the page is the Feed alone, as it always was.
    // Only bots' and tasks' own activities are live here; a subtask's stay in its conversation.
    const liveItems =
        live.availability === "available" ? [...live.items.values()].filter(activityIsRoot) : [];
    const liveCards = liveItems.map((activity) => ({
        id: activity.id,
        content: (
            <HappyAgentActivityCard
                {...activityCardOf(activity, world, now, {
                    ...(props.activityActions ? { actions: props.activityActions } : {}),
                    ...(props.onAgentOpen ? { onAgentOpen: props.onAgentOpen } : {}),
                })}
            />
        ),
    }));
    const leading =
        liveCards.length === 0 ? undefined : (
            <HappyAgentActivityLive
                agentCount={new Set(liveItems.map((activity) => activity.agentId)).size}
                cards={liveCards}
            />
        );
    const entries = page.items.flatMap(
        (item) => feedEntryOf(item, item.seenAt === null || page.newIds.has(item.id), world) ?? [],
    );
    const inboxWorld: InboxWorld = {
        feed: world,
        agentRequest: (agentId) => referencesStore.request({ agentIds: [agentId] }),
        people: props.people,
        place: props.inboxPlace,
    };
    const forYou =
        inboxStore === undefined
            ? undefined
            : {
                  list: {
                      items: inbox.entries.flatMap(
                          (entry) => inboxFeedEntryOf(entry, inboxWorld) ?? [],
                      ),
                      loading: inbox.status === "loading",
                      hasMore: inbox.hasMore,
                      loadingMore: inbox.loadingMore,
                      ...(inbox.failure ? { error: inbox.failure.message } : {}),
                  },
                  unread: inbox.unread,
                  onOpen: (entryId: string) => {
                      const entry = inbox.entries.find((candidate) => candidate.id === entryId);
                      if (entry === undefined) return;
                      inboxStore.entriesRead([entry.id]);
                      props.onInboxOpen?.(entry);
                  },
                  onLoadMore: inboxStore.olderLoad,
                  onAllRead: inboxStore.allRead,
              };
    return (
        <HappyAgentFeedPage
            {...(forYou === undefined ? {} : { forYou })}
            feed={{
                items: entries,
                loading: page.loading,
                hasMore: page.hasMore,
                loadingMore: page.loadingMore,
                ...(page.error ? { error: page.error.message } : {}),
            }}
            now={now}
            onEntryOpen={(itemId) => {
                const item = page.items.find((entry) => entry.id === itemId);
                if (!item) return;
                pageStore.entryOpen(itemId);
                if (item.subject.type === "activity") {
                    const activityId = happyAgentActivityIdRead(item.subject.id);
                    const read = activityId ? activityReferences.get(activityId) : undefined;
                    if (read?.type === "ready") props.onAgentOpen?.(read.value.agentId);
                    return;
                }
                props.onSubjectOpen(item.subject);
            }}
            {...(leading === undefined ? {} : { leading })}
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
