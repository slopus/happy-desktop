import { t } from "happy-desktop-i18n";
import {
    happyAgentBotSubtasks,
    happyAgentEntityTile,
    happyAgentSessionGroupIdOf,
    happyAgentTaskContentShown,
    happyAgentTeamProjectIs,
    happyReferencePlaceholder,
    type ConversationSummary,
    type HappyAgentArtifactId,
    type HappyAgentArtifactPeopleStore,
    type HappyAgentArtifactTitle,
    type HappyAgentArtifactTitlesSnapshot,
    type HappyAgentArtifactTitlesStore,
    type HappyAgentAgentTitlesSnapshot,
    type HappyAgentAgentTitlesStore,
    type HappyAgentGroupId,
    type HappyAgentHandbookItem,
    type HappyAgentHandbookSnapshot,
    type HappyAgentResourceKind,
    type HappyAgentResourceNamesSnapshot,
    type HappyAgentSessionListSnapshot,
    type HappyAgentSurfaceCatalogSnapshot,
    type HappyAgentSurfaceId,
    type HappyAgentTask,
    type HappyAgentTaskContentsSnapshot,
    type HappyMessagingChannelId,
    type HappyMessagingSnapshot,
    type HappyReference,
    type SubagentSummary,
    happyAgentBotSubtaskName,
} from "happy-desktop-state";
import type {
    MessageArtifactPreview,
    MessageHandbookPages,
    MessageHandbookPageView,
    MessageProjectFace,
    MessageReferences,
    MessageReferenceView,
} from "happy-desktop-ui";

const TITLES_EMPTY: HappyAgentArtifactTitlesSnapshot = new Map();

/** A titles store with nothing behind it, for a Happy Agent that keeps no artifacts. */
export const artifactTitlesStoreNoop: HappyAgentArtifactTitlesStore = {
    get: () => TITLES_EMPTY,
    subscribe: () => () => undefined,
    request: () => undefined,
    [Symbol.dispose]: () => undefined,
};

/** What an artifact reads as until its title has been read. */
export const ARTIFACT_READING: MessageReferenceView = {
    type: "link",
    label: "artifact",
    busy: false,
    reading: true,
};

/** One agent, workspace, or project a reference can name, as the list shows it. */
interface ReferenceEntity {
    readonly label: string;
    readonly busy: boolean;
    /** The group the entity is opened through. */
    readonly groupId: HappyAgentGroupId;
    /** The conversation it opens on; absent opens the group where it was left. */
    readonly agentId?: string;
    /** What the task whose own agent this is holds besides its conversation. */
    readonly about?: HappyAgentTask["about"];
    /** The picture of the Happy Cloud project whose own agent this is, by its row. */
    readonly face?: MessageProjectFace;
    /**
     * That project, while it is not archived: it opens as its row does, on the
     * reader's own agent there. An archived one opens on its own conversation.
     */
    readonly place?: HappyAgentTask;
    /** The project it is an agent in, a person's or a thread's; absent for any other. */
    readonly project?: HappyAgentTask["about"];
}

/** Every agent, workspace, and project the reader's list holds, by the id a tag names. */
export interface MessageReferenceEntities {
    readonly agents: ReadonlyMap<string, ReferenceEntity>;
    readonly workspaces: ReadonlyMap<string, ReferenceEntity>;
    readonly projects: ReadonlyMap<string, ReferenceEntity>;
}

const ENTITIES_EMPTY: MessageReferenceEntities = {
    agents: new Map(),
    workspaces: new Map(),
    projects: new Map(),
};

/**
 * Doing work right now. A scheduled wait or an open question is the agent
 * deliberately not working, so neither shimmers the reference.
 */
function agentBusy(conversation: ConversationSummary): boolean {
    return conversation.activity === "running";
}

/** The picture a project's row wears; nothing in it where it wears the mark every project has. */
function projectFace(task: HappyAgentTask): MessageProjectFace {
    const avatar = task.avatar;
    if (!avatar) return {};
    return {
        imageUrl: avatar.url,
        ...(avatar.icon ? { imageTile: happyAgentEntityTile(avatar.icon) } : {}),
    };
}

/** What a project the reader may read is called, by its agent's ID; undefined for anything else. */
export function messageReferenceProjectName(
    entities: MessageReferenceEntities,
    agentId: string,
): string | undefined {
    const entity = entities.agents.get(agentId);
    return entity?.face === undefined ? undefined : entity.label;
}

const entitiesCache = new WeakMap<HappyAgentSessionListSnapshot, MessageReferenceEntities>();

/**
 * The agents, workspaces, and projects a reference can open, read out of the
 * session list the sidebar already draws, together with the tasks the reader
 * has not joined and the archived tasks and chats, which open read-only where
 * they are. What the list does not hold at all — not visible to this reader,
 * or a delegated subagent — is not something the window can open, and its
 * reference stays inert. Cached per list snapshot, so an unchanged list keeps
 * one index and one identity.
 */
export function messageReferenceEntities(
    list: HappyAgentSessionListSnapshot | undefined,
): MessageReferenceEntities {
    if (list === undefined) return ENTITIES_EMPTY;
    const cached = entitiesCache.get(list);
    if (cached) return cached;
    const agents = new Map<string, ReferenceEntity>();
    const workspaces = new Map<string, ReferenceEntity>();
    const projects = new Map<string, ReferenceEntity>();
    const agentAdd = (
        conversation: ConversationSummary,
        groupId: HappyAgentGroupId,
        label = conversation.title,
        about?: HappyAgentTask["about"],
        project?: HappyAgentTask["about"],
        face?: MessageProjectFace,
        place?: HappyAgentTask,
    ) =>
        agents.set(conversation.id, {
            label,
            busy: agentBusy(conversation),
            groupId,
            agentId: conversation.id,
            ...(about === undefined ? {} : { about }),
            ...(project === undefined ? {} : { project }),
            ...(face === undefined ? {} : { face }),
            ...(place === undefined ? {} : { place }),
        });
    for (const project of list.projects.type === "ready" ? list.projects.value : []) {
        projects.set(project.id, {
            label: project.name,
            busy: project.lifecycle.phase === "creating",
            groupId: project.id,
        });
        for (const conversation of project.conversations) agentAdd(conversation, project.id);
        for (const worktree of project.worktrees) {
            workspaces.set(worktree.id, {
                label: worktree.name,
                busy: worktree.lifecycle.phase === "creating",
                groupId: worktree.id,
            });
            for (const conversation of worktree.conversations) agentAdd(conversation, worktree.id);
        }
    }
    // A bot's or task's own agent is called by the bot's or task's name, and
    // so is the workspace it is opened through. Joined tasks come first, so a
    // task listed twice keeps the entry the sidebar draws. An archived task
    // opens alone, without the subtasks it had.
    const openable = [...list.bots, ...list.tasks, ...list.taskDirectory];
    const archived = new Set<unknown>(list.tasksArchived);
    for (const owner of [...openable, ...list.tasksArchived]) {
        if (agents.has(owner.conversation.id)) continue;
        const project = "about" in owner && happyAgentTeamProjectIs(owner) ? owner : undefined;
        agentAdd(
            owner.conversation,
            owner.workspaceId,
            owner.name,
            "about" in owner ? owner.about : undefined,
            undefined,
            project && projectFace(project),
            archived.has(owner) ? undefined : project,
        );
        workspaces.set(owner.workspaceId, {
            label: owner.name,
            busy: false,
            groupId: owner.workspaceId,
            agentId: owner.conversation.id,
        });
    }
    const projectAgents = new Map<string, HappyAgentTask["about"]>();
    for (const task of [...list.tasks, ...list.taskDirectory])
        if (happyAgentTeamProjectIs(task))
            for (const subtask of happyAgentBotSubtasks([task]))
                projectAgents.set(subtask.conversation.id, task.about);
    for (const subtask of happyAgentBotSubtasks(openable)) {
        if (agents.has(subtask.conversation.id)) continue;
        agentAdd(
            subtask.conversation,
            subtask.workspaceId,
            happyAgentBotSubtaskName(subtask),
            undefined,
            projectAgents.get(subtask.conversation.id),
        );
        if (!workspaces.has(subtask.workspaceId))
            workspaces.set(subtask.workspaceId, {
                label: subtask.conversation.title,
                busy: false,
                groupId: subtask.workspaceId,
                agentId: subtask.conversation.id,
            });
    }
    // An archived chat opens in its project or workspace, as the palette opens
    // one; a delegated chat is opened only through the session that runs it.
    for (const session of list.archivedSessions) {
        if (session.parentSessionId !== undefined || agents.has(session.id)) continue;
        agents.set(session.id, {
            label: session.title ?? "",
            busy: false,
            groupId: happyAgentSessionGroupIdOf(session),
            agentId: session.id,
        });
    }
    const entities = { agents, workspaces, projects };
    entitiesCache.set(list, entities);
    return entities;
}

/**
 * Whether a link to this agent is a link to its chat, which a peek can show.
 * The agent of a document, todo list, quest or artifact opens what its task
 * holds instead, and one whose conversation is not the reader's says so. An
 * agent in a project, a person's or a thread's, opens as its tab there, and the
 * project's own opens the project.
 */
export function messageReferenceAgentIsChat(
    agentId: string,
    entities: MessageReferenceEntities,
    titles: HappyAgentAgentTitlesSnapshot,
    contents: Pick<HappyAgentTaskContentsSnapshot, "shown" | "loading" | "plain"> | undefined,
): boolean {
    const entity = entities.agents.get(agentId);
    const read = titles.get(agentId);
    if (entity === undefined && (read?.type === "private" || read?.type === "missing"))
        return false;
    const about = entity?.about ?? (read?.type === "ready" ? read.about : undefined);
    if (contents === undefined) return true;
    if (happyAgentTaskContentShown(entity?.project, contents)?.kind === "project") return false;
    return happyAgentTaskContentShown(about, contents) === undefined;
}

/** The Surfaces a reference can name, by ID, and where opening one goes. */
export interface MessageReferenceSurfaces {
    readonly names: ReadonlyMap<string, string>;
    readonly open: (surfaceId: HappyAgentSurfaceId) => void;
    /**
     * They are a Happy Cloud server's vaults, and it has no Surfaces: an older
     * link that names none of them may name an artifact, which kept its id.
     */
    readonly vaultsOnly?: boolean;
    /** The channels a reference can name beside them; absent, every one reads as its words. */
    readonly channels?: MessageReferenceChannels;
}

/** The channels a reference can name, by ID, and where opening one goes. */
export interface MessageReferenceChannels {
    readonly names: ReadonlyMap<string, string>;
    readonly open: (channelId: HappyMessagingChannelId) => void;
}

/**
 * The computers and repositories of the Happy Cloud server a reference can
 * name, by their current names, and where opening one goes. A kind is absent
 * from `names` until `request` has had its list read.
 */
export interface MessageReferenceResources {
    readonly names: HappyAgentResourceNamesSnapshot;
    /** Has a kind's list read, for the first reference to name one of it; publishes nothing. */
    readonly request: (kind: HappyAgentResourceKind) => void;
    /** Goes to it in Settings. It only navigates. */
    readonly open: (reference: HappyReference) => void;
}

const channelNamesCache = new WeakMap<HappyMessagingSnapshot, ReadonlyMap<string, string>>();

/**
 * What each channel the reader can see is called: those they are in, hidden
 * or not, and every public one, once read. A direct message is never one,
 * and a channel not here reads as the `#name` it was written with. Cached
 * per messaging snapshot.
 */
export function messageReferenceChannelNames(
    snapshot: HappyMessagingSnapshot,
): ReadonlyMap<string, string> {
    const cached = channelNamesCache.get(snapshot);
    if (cached) return cached;
    const names = new Map<string, string>();
    const browsed = snapshot.channelsPublic ?? [];
    for (const channel of [
        ...browsed,
        ...[...snapshot.channels, ...snapshot.hidden].map((joined) => joined.channel),
    ])
        if (channel.kind === "channel" && channel.name !== null)
            names.set(channel.id, channel.name);
    channelNamesCache.set(snapshot, names);
    return names;
}

const surfaceNamesCache = new WeakMap<
    HappyAgentSurfaceCatalogSnapshot,
    ReadonlyMap<string, string>
>();

/**
 * What each Surface the reader can see is called, read out of the catalog the
 * sidebar already draws. A Surface it does not hold — deleted, or not visible
 * to this reader — stays inert. Cached per catalog snapshot.
 */
export function messageReferenceSurfaceNames(
    catalog: HappyAgentSurfaceCatalogSnapshot,
): ReadonlyMap<string, string> {
    const cached = surfaceNamesCache.get(catalog);
    if (cached) return cached;
    const names = new Map(catalog.surfaces.map((surface) => [surface.id, surface.name]));
    surfaceNamesCache.set(catalog, names);
    return names;
}

const handbookPagesCache = new WeakMap<
    readonly HappyAgentHandbookItem[],
    ReadonlyMap<string, MessageHandbookPageView>
>();

/**
 * The handbook pages a message can link to, read out of the handbook's list:
 * the team's pages and the reader's own private ones, which is all the server
 * lists for them. Any other page, removed, unknown or another member's
 * private one, reads the same: unavailable. Nothing is known while the list
 * is first read. Cached per list snapshot.
 */
export function messageReferenceHandbookPages(
    snapshot: HappyAgentHandbookSnapshot,
    open: (itemId: string) => void,
): MessageHandbookPages {
    let pages = handbookPagesCache.get(snapshot.items);
    if (!pages) {
        pages = new Map(
            snapshot.items.map((item) => [item.id, { title: item.title, private: item.private }]),
        );
        handbookPagesCache.set(snapshot.items, pages);
    }
    const ready = snapshot.status === "ready";
    const known = pages;
    return {
        page: (itemId) => (ready ? (known.get(itemId) ?? null) : undefined),
        open: (itemId) => {
            if (known.has(itemId)) open(itemId);
        },
    };
}

function inert(reference: HappyReference): MessageReferenceView {
    return { type: "text", label: happyReferencePlaceholder(reference) };
}

/**
 * A computer or repository under the name the server lists it by now. One it
 * does not list reads as a vault the reader cannot see does, whether it is
 * hidden from them, deleted, or never was.
 */
function resourceView(
    kind: HappyAgentResourceKind,
    id: string,
    resources: MessageReferenceResources,
): MessageReferenceView {
    const names = resources.names[kind];
    if (names === undefined) {
        // Records what is wanted; the read answers through the subscription.
        resources.request(kind);
        return {
            type: "link",
            label: t().conversation.messageReferences.linkCard.kind({ kind }),
            busy: false,
            reading: true,
        };
    }
    const name = names.get(id);
    if (name === undefined) return { type: "text", label: t().app.view.notAvailable };
    return { type: "link", label: name.trim() || t().app.references.untitled, busy: false };
}

function artifactView(
    reference: HappyReference,
    titles: HappyAgentArtifactTitlesSnapshot,
    store: HappyAgentArtifactTitlesStore,
): MessageReferenceView {
    const artifactId = reference.id as HappyAgentArtifactId;
    const artifact = titles.get(artifactId);
    if (artifact === undefined) {
        // Recording what is wanted publishes nothing in this call; the read
        // answers later through the subscription.
        store.request([artifactId]);
        return ARTIFACT_READING;
    }
    if (artifact.type === "missing") return inert(reference);
    // Always the current title: a pinned version only decides what opens.
    const title = artifact.title.trim();
    // A deleted artifact serves nothing, so it is named and not offered.
    if (artifact.status === "deleted")
        return { type: "text", label: title || happyReferencePlaceholder(reference) };
    // Artifacts have no busy state.
    return { type: "link", label: title || t().app.references.untitledArtifact, busy: false };
}

/** Each artifact's card, by the title it was made from, which the store keeps while unchanged. */
const artifactPreviews = new WeakMap<HappyAgentArtifactTitle, MessageArtifactPreview>();

/**
 * What an artifact a message links to shows as its card: its feed post in
 * brief, from the same titles the link reads as. Nothing until it has been
 * read, which asking starts, so a transcript asking for the rows near the
 * screen has their cards before they scroll in; nothing once it is gone.
 */
function artifactPreviewOf(
    reference: HappyReference,
    titles: HappyAgentArtifactTitlesSnapshot,
    store: HappyAgentArtifactTitlesStore,
): MessageArtifactPreview | undefined {
    const artifactId = reference.id as HappyAgentArtifactId;
    const artifact = titles.get(artifactId);
    if (artifact === undefined) {
        // Records what is wanted; the read answers through the subscription.
        store.request([artifactId]);
        return undefined;
    }
    if (artifact.type !== "ready" || artifact.status === "deleted") return undefined;
    const held = artifactPreviews.get(artifact);
    if (held !== undefined) return held;
    const cover = artifact.cover;
    const preview: MessageArtifactPreview = {
        title: artifact.title,
        artifactType: artifact.artifactType,
        ...(artifact.summary === null ? {} : { summary: artifact.summary }),
        ...(artifact.background === null ? {} : { background: artifact.background }),
        ...(cover === null
            ? {}
            : {
                  cover: {
                      url: cover.url,
                      aspect: cover.aspect,
                      ...(cover.thumbhash === null ? {} : { thumbhash: cover.thumbhash }),
                  },
              }),
    };
    artifactPreviews.set(artifact, preview);
    return preview;
}

/** What an agent reads as until the host has said what it is called. */
const AGENT_READING: MessageReferenceView = {
    type: "link",
    label: "agent",
    busy: false,
    reading: true,
};

/**
 * What an agent whose conversation the reader may not see reads as, in the
 * middle of a sentence. It is never called deleted, since it is there, and
 * opening it says why it does not open.
 */
function agentNoAccess(): MessageReferenceView {
    return {
        type: "link",
        label: t().app.references.agentNoAccess,
        busy: false,
        noAccess: true,
    };
}

/**
 * An agent the list does not hold, such as an archived subtask, read from the
 * host by id: a link under its title that opens its conversation to read, or
 * words saying it is private when it is not the reader's to see.
 */
function agentFetchedView(
    reference: HappyReference,
    titles: HappyAgentAgentTitlesSnapshot | undefined,
    store: HappyAgentAgentTitlesStore,
): MessageReferenceView {
    const agent = titles?.get(reference.id);
    if (agent === undefined) {
        // Recording what is wanted publishes nothing in this call; the read
        // answers later through the subscription.
        store.request([reference.id]);
        return AGENT_READING;
    }
    if (agent.type === "missing") return inert(reference);
    // It is there, and not the reader's to open: said so, never as deleted.
    if (agent.type === "private") return agentNoAccess();
    return {
        type: "link",
        label: agent.title || t().app.references.untitledAgent,
        busy: false,
        ...(agent.about?.kind === "project" ? { project: {} } : {}),
    };
}

/** A quest is its own task's agent, by the same ID, so a link to one is a link to that agent. */
function questAgent(reference: HappyReference): HappyReference {
    return reference.kind === "quest" ? { ...reference, kind: "agent" } : reference;
}

function entityOf(
    reference: HappyReference,
    entities: MessageReferenceEntities,
): ReferenceEntity | undefined {
    switch (reference.kind) {
        case "agent":
            return entities.agents.get(reference.id);
        case "workspace":
            return entities.workspaces.get(reference.id);
        case "project":
            return entities.projects.get(reference.id);
        default:
            // Services stay inert until the window has somewhere to open one.
            return undefined;
    }
}

/**
 * The live side of the Happy references a transcript shows: what each one
 * reads as in the current store snapshots, and where opening it goes.
 *
 * Built from immutable snapshots, so a new snapshot is a new value and the
 * transcript re-renders and re-sizes the rows that name what changed.
 */
export function messageReferencesCreate(input: {
    /** The instance references resolve against; a link naming another resolves to nothing. */
    readonly instanceId?: string | undefined;
    /** The Happy Cloud server's web origin, whose web links resolve here like its `happy://` links. */
    readonly webOrigin?: string | undefined;
    readonly titles: HappyAgentArtifactTitlesSnapshot;
    readonly titlesStore: HappyAgentArtifactTitlesStore;
    readonly entities: MessageReferenceEntities;
    /**
     * The agents this conversation delegated to. The window does not open
     * them, so a reference to one is named rather than offered.
     */
    readonly subagents?: readonly SubagentSummary[];
    /** Opens one artifact: its latest version, or the one a reference pinned. */
    readonly onArtifactOpen?: (artifactId: HappyAgentArtifactId, version?: number) => void;
    /** Opens a Space live or in draft preview on the current server. */
    readonly onSpaceOpen?: (spaceId: string, preview: boolean) => void;
    /** Opens a link to one message; absent, such a link reads as its words. */
    readonly onMessageLinkOpen?: (url: string) => void;
    /** Opens a group on one of its conversations, or where it was left. */
    readonly onGroupOpen?: (groupId: HappyAgentGroupId, agentId?: string) => void;
    /** The Surfaces a reference can name; absent, every one stays inert. */
    readonly surfaces?: MessageReferenceSurfaces;
    /** The computers and repositories a reference can name; absent, every one reads as written. */
    readonly resources?: MessageReferenceResources | undefined;
    /** The handbook pages a link can name; absent, every one reads as unavailable. */
    readonly handbook?: MessageHandbookPages;
    /** The names of the people a message can mention, and how to read one not known yet. */
    readonly people?: HappyAgentArtifactPeopleStore;
    /**
     * The titles of agents the list does not hold, such as an archived
     * subtask, read from the host by id; absent, such a reference is inert.
     */
    readonly agentTitles?: HappyAgentAgentTitlesStore;
    /** Opens a person's profile from a mention of them; absent, a mention opens nothing. */
    readonly onUserOpen?: (userId: string) => void;
    /** Says the agent a link names is not the reader's to see, as opening one does. */
    readonly onAgentNoAccess?: () => void;
    /**
     * The channels and direct messages the reader is in, by ID, under the
     * titles the sidebar gives them: a link to one is shared as its surface.
     * It opens through `onMessageLinkOpen`.
     */
    readonly channelNames?: ReadonlyMap<string, string>;
}): MessageReferences {
    const peopleNames = input.people?.get();
    const agentTitles = input.agentTitles?.get();
    return {
        ...(input.instanceId === undefined ? {} : { instanceId: input.instanceId }),
        ...(input.webOrigin === undefined ? {} : { webOrigin: input.webOrigin }),
        ...(input.handbook === undefined ? {} : { handbook: input.handbook }),
        ...(input.onSpaceOpen ? { spaceOpen: input.onSpaceOpen } : {}),
        ...(input.onMessageLinkOpen ? { messageLinkOpen: input.onMessageLinkOpen } : {}),
        ...(input.onArtifactOpen === undefined
            ? {}
            : {
                  artifactPreview: (reference: HappyReference) =>
                      reference.kind === "artifact"
                          ? artifactPreviewOf(reference, input.titles, input.titlesStore)
                          : undefined,
              }),
        view(named) {
            const reference = questAgent(named);
            if (reference.kind === "user") {
                // A person is named, not opened: a teammate as their tag, in
                // the name their profile carries now.
                const person = input.people?.person(reference.id);
                if (person !== undefined)
                    return {
                        type: "person",
                        label: `@${person.name}`,
                        name: person.name,
                        ...(person.imageUrl === undefined ? {} : { imageUrl: person.imageUrl }),
                        ...(person.role === undefined ? {} : { role: person.role }),
                        self: person.self,
                    };
                const name = peopleNames?.get(reference.id);
                if (name === undefined) input.people?.userNameRequest(reference.id);
                return { type: "text", label: name === undefined ? "@…" : `@${name}` };
            }
            if (reference.kind === "channel") {
                const name = input.surfaces?.channels?.names.get(reference.id);
                if (name === undefined) return inert(reference);
                return { type: "link", label: `#${name}`, busy: false };
            }
            if (reference.kind === "computer" || reference.kind === "repository")
                return input.resources === undefined
                    ? inert(reference)
                    : resourceView(reference.kind, reference.id, input.resources);
            if (reference.kind === "surface" || reference.kind === "vault") {
                const name =
                    input.surfaces?.names.get(reference.id) ??
                    (reference.kind === "surface"
                        ? input.channelNames?.get(reference.id)
                        : undefined);
                if (name === undefined && input.surfaces?.vaultsOnly) {
                    const artifact =
                        reference.kind === "vault" || input.onArtifactOpen === undefined
                            ? undefined
                            : artifactView(reference, input.titles, input.titlesStore);
                    // Nothing here calls it a Surface, nor can say what it was.
                    return artifact === undefined || artifact.type === "text"
                        ? { type: "text", label: t().app.view.notAvailable }
                        : artifact;
                }
                if (name === undefined) return inert(reference);
                return {
                    type: "link",
                    label: name.trim() || t().app.references.untitled,
                    busy: false,
                    ...(input.surfaces?.vaultsOnly && input.surfaces.names.has(reference.id)
                        ? { vault: true }
                        : {}),
                };
            }
            if (reference.kind === "artifact")
                return input.onArtifactOpen === undefined
                    ? inert(reference)
                    : artifactView(reference, input.titles, input.titlesStore);
            const entity = entityOf(reference, input.entities);
            if (entity === undefined && reference.kind === "agent") {
                const subagent = input.subagents?.find((one) => one.id === reference.id);
                const name = subagent?.description.trim();
                if (name) return { type: "text", label: name };
                if (input.agentTitles !== undefined && input.onGroupOpen !== undefined)
                    return agentFetchedView(reference, agentTitles, input.agentTitles);
            }
            if (entity === undefined || input.onGroupOpen === undefined) return inert(reference);
            return {
                type: "link",
                label:
                    entity.label.trim() ||
                    t().app.references.untitledKind({ kind: reference.kind }),
                busy: entity.busy,
                ...(entity.face === undefined ? {} : { project: entity.face }),
            };
        },
        open(named) {
            const reference = questAgent(named);
            if (reference.kind === "user") {
                input.onUserOpen?.(reference.id);
                return;
            }
            if (reference.kind === "channel") {
                if (input.surfaces?.channels?.names.has(reference.id))
                    input.surfaces.channels.open(reference.id as HappyMessagingChannelId);
                return;
            }
            if (reference.kind === "computer" || reference.kind === "repository") {
                if (input.resources?.names[reference.kind]?.has(reference.id))
                    input.resources.open(reference);
                return;
            }
            if (reference.kind === "surface" || reference.kind === "vault") {
                if (input.surfaces?.names.has(reference.id))
                    input.surfaces.open(reference.id as HappyAgentSurfaceId);
                else if (reference.kind === "vault") return;
                else if (input.channelNames?.has(reference.id))
                    input.onMessageLinkOpen?.(`happy://surfaces/${reference.id}`);
                else if (input.surfaces?.vaultsOnly)
                    input.onArtifactOpen?.(reference.id as HappyAgentArtifactId);
                return;
            }
            if (reference.kind === "artifact") {
                input.onArtifactOpen?.(reference.id as HappyAgentArtifactId, reference.version);
                return;
            }
            const entity = entityOf(reference, input.entities);
            if (entity !== undefined) {
                // A project opens where its row does, never on its coordinator's chat.
                input.onGroupOpen?.(
                    entity.groupId,
                    entity.place === undefined ? entity.agentId : undefined,
                );
                return;
            }
            const read = reference.kind === "agent" ? agentTitles?.get(reference.id) : undefined;
            if (read?.type === "ready")
                input.onGroupOpen?.(
                    read.workspaceId as HappyAgentGroupId,
                    read.about?.kind === "project" && !read.archived ? undefined : reference.id,
                );
            else if (read?.type === "private") input.onAgentNoAccess?.();
        },
    };
}
