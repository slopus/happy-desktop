import { t } from "happy-desktop-i18n";
import { createContext, use, useSyncExternalStore, type ReactNode } from "react";
import {
    formatHappyFileUrl,
    formatHappyQuestNodeUrl,
    formatHappyReferenceUrl,
    happyAgentArtifactCatalogStoreNoop,
    happyAgentArtifactTypeProject,
    HAPPY_AGENT_TASK_UNNAMED,
    happyAgentTaskContentShown,
    questArtifactKey,
    type QuestArtifactChoice,
    happyMessagingStoreNoop,
    parseHappyUrl,
    type HappyAgentArtifactPeopleStore,
    type HappyAgentMemoryGraphStore,
    type HappyAgentMemoryPredicate,
    type HappyAgentQuestMissions,
    type HappyMessagingPerson,
    type QuestAttachment,
    type QuestFieldLink,
    type QuestMissionsAvailability,
    type QuestNodeDetail,
    type QuestNodeName,
    type QuestPostStore,
    type QuestSection,
} from "happy-desktop-state";
import {
    ConversationMediaLightbox,
    HappyAgentQuestMissionsPage,
    HappyAgentTaskContentPage,
    ModalOverlay,
    QuestArtifacts,
    QuestBoard,
    QuestChildren,
    QuestFeed,
    QuestFindList,
    QuestNodeModal,
    QuestNodeState,
    QuestNodeView,
    QuestNotices,
    QuestOverview,
    QuestPostView,
    questSectionOf,
    QuestTeamViewModal,
    QuestViewSettings,
    QuestWorkflow,
    type DocumentEditorUser,
    type FileLinkOpenHandler,
    type IconName,
    type LinkOpenHandler,
    type MessageHandbookPages,
    type QuestArtifactPick,
    type QuestEntityPick,
    type QuestGrantPick,
    type QuestHost,
    type QuestPredicatePick,
} from "happy-desktop-ui";
import type { AppHappyAgentSession } from "../AppHappyAgentView";
import { artifactGlyph } from "../commandPaletteResults";
import { fileDownload } from "../fileDownload";
import { imageCopy } from "../imageCopy";
import {
    artifactTitlesStoreNoop,
    messageReferenceEntities,
    messageReferencesCreate,
    type MessageReferenceSurfaces,
} from "../messageReferences";
import type { HappyAgentQuestPlace } from "../navigation/happyAgentRoute";
import { AppChannelNamesContext } from "../sharesContext";
import { documentPersonTone } from "../documentPersonTone";
import { HappyAgentDocumentSurface } from "./HappyAgentCollaborativeEditors";

/*
 * Quests with their missions and tasks, over the stores of one Happy Cloud
 * server: the page of them all, the window over whatever page they are opened
 * from, and a quest's own tab. Each store has one component that reads it.
 */

/** What the window around quests supplies to every place they are drawn. */
export interface QuestWindow {
    readonly missions: HappyAgentQuestMissions;
    readonly session: Pick<
        AppHappyAgentSession,
        | "clock"
        | "workspace"
        | "messaging"
        | "artifacts"
        | "search"
        | "team"
        | "teamMemory"
        | "handbook"
        | "taskContents"
    >;
    /** The reader as others see their caret in a quest's documents. */
    readonly user: DocumentEditorUser;
    readonly instanceId?: string;
    readonly webOrigin?: string;
    readonly surfaces?: MessageReferenceSurfaces;
    readonly handbook?: MessageHandbookPages;
    readonly onPlaceShow: (place: HappyAgentQuestPlace, replace?: boolean) => void;
    readonly onClose: () => void;
    /** Opens a Happy link as a page of its own; Back returns to the quests. */
    readonly onPageOpen: (url: string) => void;
    /** Opens a web address where the reader chose for links. */
    readonly onWebOpen: LinkOpenHandler;
    /** A link as it is sent to others. */
    readonly linkOf: (url: string) => string;
}

/** The quests of the server on screen, for a quest's tab to be drawn from; absent without missions. */
export const QuestWindowContext = createContext<QuestWindow | undefined>(undefined);

const SUBSCRIBE_NONE = () => () => undefined;
const SUPPORT_NONE = (): QuestMissionsAvailability => "unsupported";
const MINUTE = 60_000;

/** Whether a server's quests have missions, followed as its health changes. */
export function useQuestSupport(
    missions: HappyAgentQuestMissions | undefined,
): QuestMissionsAvailability {
    const support = missions?.support();
    return useSyncExternalStore(
        support?.subscribe ?? SUBSCRIBE_NONE,
        support?.get ?? SUPPORT_NONE,
        support?.get ?? SUPPORT_NONE,
    );
}

const GONE_NOT = (): boolean => false;

/** Whether the reader has lost this quest, so that nothing of it, its conversation included, may stay in sight. */
export function useQuestGone(questId: string | undefined): boolean {
    const missions = use(QuestWindowContext)?.missions;
    const store = questId === undefined ? undefined : missions?.node(questId);
    return useSyncExternalStore(
        store?.subscribe ?? SUBSCRIBE_NONE,
        store ? () => store.get().phase === "gone" : GONE_NOT,
    );
}

function useStore<Snapshot>(store: {
    get(): Snapshot;
    subscribe(listener: () => void): () => void;
}): Snapshot {
    return useSyncExternalStore(store.subscribe, store.get, store.get);
}

const nodeName = (questId: string, nodeId: string): HappyAgentQuestPlace => ({
    kind: "node",
    questId,
    nodeId,
});

const agentUrl = (agentId: string): string =>
    formatHappyReferenceUrl({ kind: "agent", id: agentId });
const artifactUrl = (artifactId: string, version?: number): string =>
    formatHappyReferenceUrl({
        kind: "artifact",
        id: artifactId,
        ...(version === undefined ? {} : { version }),
    });

/** Everyone the reader knows, by name, who a quest may be given to or asked. */
function peopleOf(
    window: QuestWindow,
    known: ReadonlyMap<string, HappyMessagingPerson>,
): readonly HappyMessagingPerson[] {
    const people = known.size > 0 ? [...known.values()] : (window.session.team?.().members ?? []);
    return people
        .map(({ id, name, imageUrl }) => ({ id, name, ...(imageUrl ? { imageUrl } : {}) }))
        .sort((left, right) => left.name.localeCompare(right.name));
}

/** Follows a link written inside a quest: what is in quests opens in the window, the rest over it. */
function questLinkOpen(window: QuestWindow, url: string): void {
    const link = parseHappyUrl(url);
    if (link?.type !== "questNode" || link.instanceId !== undefined) {
        window.onPageOpen(url);
        return;
    }
    const { questId, nodeId, postId } = link.questNode;
    window.onPlaceShow({ kind: "node", questId, nodeId, ...(postId ? { postId } : {}) });
}

/** The window's names, clock, links and pictures, as every quest component asks for them. */
function useQuestHost(window: QuestWindow, questId: string | null = null): QuestHost {
    const { missions, session } = window;
    const minute = () => Math.floor(session.clock.get() / MINUTE) * MINUTE;
    // Nothing here says seconds, so a minute is as often as the clock is worth a render.
    const now = useSyncExternalStore(session.clock.subscribe, minute, minute);
    const messaging = useStore(session.messaging?.() ?? happyMessagingStoreNoop);
    const listGet = () => session.workspace.get().list;
    const list = useSyncExternalStore(session.workspace.subscribe, listGet, listGet);
    const titlesStore = session.artifacts?.titles() ?? artifactTitlesStoreNoop;
    const titles = useStore(titlesStore);
    const agentTitles = session.workspace.agentTitles();
    useSyncExternalStore(agentTitles.subscribe, agentTitles.get, agentTitles.get);
    const peopleStore: HappyAgentArtifactPeopleStore | undefined = session.artifacts?.people();
    useSyncExternalStore(
        peopleStore?.subscribe ?? SUBSCRIBE_NONE,
        () => peopleStore?.get(),
        () => peopleStore?.get(),
    );
    const channelNames = use(AppChannelNamesContext);
    const entities = messageReferenceEntities(list);
    const people = peopleOf(window, messaging.people);
    const open = (url: string): void => questLinkOpen(window, url);
    const fileOpen: FileLinkOpenHandler = ({ target, path, selection }) =>
        window.onPageOpen(
            formatHappyFileUrl({
                target,
                path,
                ...(selection
                    ? { lines: { start: selection.startLine, end: selection.endLine } }
                    : {}),
            }),
        );
    return {
        now,
        viewerId: messaging.viewerId ?? session.team?.().viewerId ?? null,
        people,
        person: (userId) => {
            const person = messaging.people.get(userId) ?? peopleStore?.person(userId);
            const name = person?.name ?? peopleStore?.get().get(userId);
            if (name === undefined) peopleStore?.userNameRequest(userId);
            return name === undefined
                ? undefined
                : { name, ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}) };
        },
        agentName: (agentId) => entities.agents.get(agentId)?.label,
        onAgentOpen: (agentId) => window.onPageOpen(agentUrl(agentId)),
        references: messageReferencesCreate({
            instanceId: window.instanceId,
            webOrigin: window.webOrigin,
            titles,
            titlesStore,
            entities,
            agentTitles,
            ...(peopleStore ? { people: peopleStore } : {}),
            ...(channelNames === undefined ? {} : { channelNames }),
            ...(window.surfaces ? { surfaces: window.surfaces } : {}),
            ...(window.handbook ? { handbook: window.handbook } : {}),
            onArtifactOpen: (artifactId, version) =>
                window.onPageOpen(artifactUrl(artifactId, version)),
            onGroupOpen: (groupId, agentId) =>
                window.onPageOpen(
                    agentId === undefined
                        ? formatHappyReferenceUrl({ kind: "workspace", id: groupId })
                        : agentUrl(agentId),
                ),
            onUserOpen: (userId) =>
                window.onPageOpen(formatHappyReferenceUrl({ kind: "user", id: userId })),
            onSpaceOpen: (spaceId, preview) =>
                window.onPageOpen(`happy://spaces/${spaceId}${preview ? "?preview=true" : ""}`),
            onMessageLinkOpen: open,
            onAgentNoAccess: () => session.workspace.agentNoAccessShow(),
        }),
        onLinkOpen: window.onWebOpen,
        onFileLinkOpen: fileOpen,
        attachmentUrl: missions.attachmentUrl,
        onAttachmentOpen: (attachment, among) =>
            missions.media().mediaOpen(attachment, among, questId),
        onAttachmentSave: (attachment) => attachmentSave(missions, attachment),
        onArtifactOpen: ({ artifactId, kind }) =>
            window.onPageOpen(kind === "task" ? agentUrl(artifactId) : artifactUrl(artifactId)),
    };
}

/** Saves an attachment under its own name; a failed save says so among the window's downloads. */
function attachmentSave(missions: HappyAgentQuestMissions, attachment: QuestAttachment): void {
    void fileDownload(attachment.name, {
        type: "url",
        url: missions.attachmentUrl(attachment.id),
    }).catch(() => undefined);
}

/* ---- Pickers -------------------------------------------------------------- */

/** One artifact to pick, and when it last changed. */
interface ArtifactOffer extends QuestArtifactChoice {
    readonly icon: IconName;
    readonly at: number;
}

/**
 * The team's artifacts and the tasks that are artifacts, newest first, and
 * those the server's search finds for the words typed.
 */
function ArtifactPicker(props: { window: QuestWindow; pick: QuestArtifactPick }) {
    const { artifacts, search, taskContents, workspace } = props.window.session;
    // Tasks that went private a moment ago, while this list is open.
    const goneTasks = useStore(props.window.missions.artifactOffers());
    const catalog = useStore(artifacts?.catalog() ?? happyAgentArtifactCatalogStoreNoop);
    const answer = useSyncExternalStore(
        search?.subscribe ?? SUBSCRIBE_NONE,
        () => search?.get(),
        () => search?.get(),
    );
    const listGet = () => workspace.get().list;
    // Subscribed to by this, the workspace holds every task the reader may read.
    const list = useSyncExternalStore(
        workspace.taskDirectory?.subscribe ?? workspace.subscribe,
        listGet,
        listGet,
    );
    const contents = taskContents?.();
    const contentsGet = () => contents?.get();
    const shown = useSyncExternalStore(
        contents?.subscribe ?? SUBSCRIBE_NONE,
        contentsGet,
        contentsGet,
    );
    const words = t().quests.artifacts;
    const { untitled } = words;
    const offers = new Map<string, ArtifactOffer>();
    const offer = (one: ArtifactOffer): void => {
        const key = questArtifactKey(one);
        if (!offers.has(key)) offers.set(key, one);
    };
    for (const artifact of catalog.artifacts)
        if (artifact.status === "active")
            offer({
                kind: "catalog",
                artifactId: artifact.id,
                title: artifact.title.trim() || untitled,
                icon: artifactGlyph(artifact.type),
                at: artifact.updatedAt,
            });
    for (const task of shown ? [...list.tasks, ...list.taskDirectory] : []) {
        const content = shown && happyAgentTaskContentShown(task.about, shown);
        if (content?.kind === "artifact" && !goneTasks.has(content.agentId))
            offer({
                kind: "task",
                artifactId: content.agentId,
                title:
                    task.name === HAPPY_AGENT_TASK_UNNAMED
                        ? t().documents.untitledArtifact
                        : task.name,
                icon: "spark",
                at: task.conversation.updatedAt,
            });
    }
    const listed = [...offers.values()].sort((left, right) => right.at - left.at);
    for (const hit of answer && "hits" in answer ? answer.hits : [])
        if (hit.type === "artifact")
            offer({
                kind: "catalog",
                artifactId: hit.artifactId,
                title: hit.title.trim() || untitled,
                icon: artifactGlyph(happyAgentArtifactTypeProject(hit.artifactType)),
                at: 0,
            });
    const found = [...offers.values()].slice(listed.length);
    return (
        <QuestFindList
            chosen={props.pick.chosen.map(questArtifactKey)}
            {...(catalog.error ? { error: catalog.error.message } : {})}
            items={[...listed, ...found].map((one) => ({
                id: questArtifactKey(one),
                label: one.title,
                icon: one.icon,
            }))}
            label={t().quests.modal.artifacts}
            loading={catalog.loading || answer?.status === "searching"}
            noneLabel={words.noneFound}
            onChoose={(item) => {
                const one = offers.get(item.id);
                if (one)
                    props.pick.onPick({
                        kind: one.kind,
                        artifactId: one.artifactId,
                        title: one.title,
                    });
            }}
            {...(search ? { onQuery: (query) => search.queryUpdate(query, "artifacts") } : {})}
            placeholder={words.find}
        />
    );
}

/**
 * Whom a quest's owner may let prove it to outside services: the tasks in it,
 * and the direct subtasks of its agent, which are no members. The quest's own
 * agent always can, and what is below any of these is covered with it. The
 * quest itself is proved by its agent's subtasks without being let to.
 */
function GrantAgentPicker(props: {
    window: QuestWindow;
    node: QuestNodeName & { readonly questId: string };
    pick: QuestGrantPick;
}) {
    const { node, pick, window } = props;
    const { questId } = node;
    const { workspace } = window.session;
    const { error, members } = useStore(window.missions.members(questId));
    const listGet = () => workspace.get().list;
    // Subscribed to by this, the workspace holds every task the reader may read.
    const list = useSyncExternalStore(
        workspace.taskDirectory?.subscribe ?? workspace.subscribe,
        listGet,
        listGet,
    );
    const words = t().quests.grants;
    const quest = [...list.tasks, ...list.taskDirectory].find(
        (task) => task.conversation.id === questId,
    );
    const offers = new Map(
        [
            ...(members ?? []).map(({ agentId, title }) => ({ agentId, title, subtask: false })),
            ...((node.kind === "quest" ? undefined : quest?.subtasks) ?? []).map(
                ({ conversation }) => ({
                    agentId: conversation.id,
                    title: conversation.title,
                    subtask: true,
                }),
            ),
        ]
            .filter(({ agentId }) => agentId !== questId && !pick.taken.includes(agentId))
            .map((one) => [one.agentId, one]),
    );
    return (
        <QuestFindList
            {...(error ? { error: error.message } : {})}
            items={[...offers.values()].map(({ agentId, subtask, title }) => ({
                id: agentId,
                label: title.trim() || t().quests.workers.agent,
                icon: "agents",
                ...(subtask ? { detail: words.subtask } : {}),
            }))}
            label={words.agents}
            loading={members === null}
            noneLabel={words.noAgents}
            onChoose={({ id }) => {
                const agent = offers.get(id);
                if (agent) pick.onPick({ agentId: agent.agentId, title: agent.title });
            }}
            placeholder={words.find}
        />
    );
}

/** Memory's records, for a field that links to one or several. */
function EntityPicker(props: { graph: HappyAgentMemoryGraphStore; pick: QuestEntityPick }) {
    const { pick } = props;
    const { error, graph, loading } = useStore(props.graph);
    const words = t().quests.field;
    const items = [...(graph?.entities.values() ?? [])].flatMap((entity) =>
        entity.disabled || !entity.name?.trim()
            ? []
            : [
                  {
                      id: entity.id as string,
                      label: entity.name,
                      ...(entity.types.length === 0 ? {} : { detail: entity.types.join(", ") }),
                  },
              ],
    );
    const linkOf = (id: string): QuestFieldLink => {
        const entity = [...(graph?.entities.values() ?? [])].find((each) => each.id === id);
        return {
            id,
            name: entity?.name ?? null,
            baseType: entity?.baseType ?? null,
            baseId: entity?.baseId ?? null,
        };
    };
    return (
        <QuestFindList
            chosen={pick.selected.map((link) => link.id)}
            {...(error ? { error: error.message } : {})}
            items={items}
            label={words.records}
            loading={loading}
            many={!pick.single}
            noneLabel={words.noRecords}
            onChoose={({ id }) =>
                pick.onPick(
                    pick.selected.some((link) => link.id === id)
                        ? pick.selected.filter((link) => link.id !== id)
                        : pick.single
                          ? [linkOf(id)]
                          : [...pick.selected, linkOf(id)],
                )
            }
            placeholder={words.findRecord}
        />
    );
}

/** How a predicate's values are first shown; the view's own settings change it. */
function componentOf(predicate: HappyAgentMemoryPredicate) {
    switch (predicate.valueType) {
        case "timestamp":
            return "date";
        case "number":
            return "number";
        case "entity":
            return "entity";
        case "boolean":
            return "badge";
        default:
            return "text";
    }
}

/** What people call a field: its own label, or its name without the namespace, in words. */
function predicateLabel({ label, name }: HappyAgentMemoryPredicate): string {
    if (label !== null) return label;
    const words = name.slice(name.lastIndexOf("/") + 1).replaceAll("_", " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The fields the team's agents made, for a view to show one more of. Those memory runs on itself are not offered. */
function PredicatePicker(props: { graph: HappyAgentMemoryGraphStore; pick: QuestPredicatePick }) {
    const { pick } = props;
    const { error, graph, loading } = useStore(props.graph);
    const words = t().quests.view;
    const predicates = [...(graph?.predicates.values() ?? [])].filter(
        ({ builtIn, name, valueType }) =>
            !builtIn &&
            valueType !== "json" &&
            !pick.taken.some(({ predicate }) => predicate === name),
    );
    const labels = predicates.map(predicateLabel);
    const twice = (label: string): boolean => labels.indexOf(label) !== labels.lastIndexOf(label);
    return (
        <QuestFindList
            {...(error ? { error: error.message } : {})}
            foundNone={(query) =>
                pick.taken.some(({ label }) => label.toLowerCase() === query.toLowerCase())
                    ? words.fieldShown({ name: query })
                    : words.fieldNone({ name: query })
            }
            items={predicates.map((predicate, index) => ({
                id: predicate.name,
                label: labels[index]!,
                // Two may be called the same: their whole names tell them apart.
                ...(twice(labels[index]!) ? { detail: predicate.name } : {}),
            }))}
            label={words.fields}
            loading={loading}
            noneLabel={words.noFields}
            onChoose={(item) => {
                const predicate = predicates.find((each) => each.name === item.id);
                if (predicate)
                    pick.onPick({
                        predicate: predicate.name,
                        label: item.label,
                        places: ["detail"],
                        component: componentOf(predicate),
                        valueType: predicate.valueType,
                        many: predicate.cardinality === "many",
                    });
            }}
            placeholder={words.findField}
        />
    );
}

/** The team's handbook pages, for one to say how its quests work. */
function HandbookPicker(props: { window: QuestWindow; onPick: (itemId: string) => void }) {
    const handbook = props.window.session.handbook?.();
    const snapshot = useSyncExternalStore(
        handbook?.subscribe ?? SUBSCRIBE_NONE,
        () => handbook?.get(),
        () => handbook?.get(),
    );
    const words = t().quests.workflow;
    return (
        <QuestFindList
            {...(snapshot?.error ? { error: snapshot.error.message } : {})}
            // A private page is its writer's alone, and this one is everyone's.
            items={(snapshot?.items ?? [])
                .filter((item) => !item.private)
                .map((item) => ({
                    id: item.id as string,
                    label: item.title.trim() || t().quests.workflow.untitledPage,
                    icon: "book" as const,
                }))}
            label={words.choosePage}
            loading={snapshot?.status !== "ready"}
            noneLabel={words.noPages}
            onChoose={(item) => props.onPick(item.id)}
            placeholder={words.findPage}
        />
    );
}

/** The pickers this server has something to pick from. */
function pickersOf(window: QuestWindow) {
    const graph = window.session.teamMemory?.()?.graph();
    return {
        ...(window.session.artifacts
            ? {
                  artifactPicker: (pick: QuestArtifactPick): ReactNode => (
                      <ArtifactPicker pick={pick} window={window} />
                  ),
              }
            : {}),
        ...(graph
            ? {
                  entityPicker: (pick: QuestEntityPick): ReactNode => (
                      <EntityPicker graph={graph} pick={pick} />
                  ),
                  predicatePicker: (pick: QuestPredicatePick): ReactNode => (
                      <PredicatePicker graph={graph} pick={pick} />
                  ),
              }
            : {}),
    };
}

/* ---- The parts of a node -------------------------------------------------- */

interface PartProps {
    readonly window: QuestWindow;
    readonly host: QuestHost;
    readonly detail: QuestNodeDetail;
    readonly column: "page" | "fill";
    readonly onSectionChange: (section: QuestSection) => void;
}

function NodeDocument(props: { window: QuestWindow; host: QuestHost; documentId: string }) {
    const { documentId, host, window } = props;
    const contents = window.session.taskContents?.();
    const viewer = host.viewerId === null ? undefined : host.person(host.viewerId);
    if (!contents) return null;
    return (
        <HappyAgentDocumentSurface
            flow
            focusOnType={false}
            key={documentId}
            onLinkOpen={(url) =>
                parseHappyUrl(url) ? questLinkOpen(window, url) : window.onWebOpen(url, "browser")
            }
            store={contents.document(documentId)}
            // Whoever is in quests is known by name before a Surface has said who reads.
            user={
                viewer === undefined
                    ? window.user
                    : { name: viewer.name, tone: documentPersonTone(host.viewerId) }
            }
        />
    );
}

function Overview(props: PartProps) {
    const { detail, host, window } = props;
    const { missions } = window;
    const { node } = detail;
    const spend = missions.spend(node.questId);
    const spendShown = node.kind === "quest";
    const spent = useSyncExternalStore(
        spendShown ? spend.subscribe : SUBSCRIBE_NONE,
        spend.get,
        spend.get,
    );
    const grants = missions.grants(node.questId);
    // A server without grants says none of a node, and is then asked for none.
    const granting = detail.grants !== null;
    const granted = useSyncExternalStore(
        granting ? grants.subscribe : SUBSCRIBE_NONE,
        grants.get,
        grants.get,
    );
    const { entityPicker } = pickersOf(window);
    return (
        <QuestOverview
            detail={detail}
            document={
                detail.documentId === null ? null : (
                    <NodeDocument documentId={detail.documentId} host={host} window={window} />
                )
            }
            {...(entityPicker ? { entityPicker } : {})}
            {...(granting
                ? {
                      grants: {
                          snapshot: granted,
                          actions: grants,
                          agentPicker: (pick: QuestGrantPick) => (
                              <GrantAgentPicker pick={pick} node={node} window={window} />
                          ),
                          onNodeOpen: ({ id }: QuestNodeName) =>
                              window.onPlaceShow(nodeName(node.questId, id)),
                      },
                  }
                : {})}
            host={props.host}
            onChange={(change) => missions.node(node.id).nodeChange(change)}
            onNeedsOpen={() => props.onSectionChange("board")}
            onNodeOpen={(nodeId) => window.onPlaceShow(nodeName(node.questId, nodeId))}
            onSpendRetry={spend.spendRetry}
            {...(spendShown ? { spend: spent } : {})}
        />
    );
}

function Children(props: PartProps) {
    const { window } = props;
    const { node } = props.detail;
    const store = window.missions.children(
        node.kind === "quest"
            ? { questId: node.id }
            : { questId: node.questId, missionId: node.id },
    );
    const { entityPicker } = pickersOf(window);
    return (
        <QuestChildren
            actions={store}
            column={props.column}
            {...(entityPicker ? { entityPicker } : {})}
            host={props.host}
            kind={node.kind === "quest" ? "mission" : "task"}
            onLinkCopy={(child) => linkCopy(window, child.questId, child.id)}
            onOpen={(child) => window.onPlaceShow(nodeName(child.questId, child.id))}
            parentId={node.id}
            tree={useStore(store)}
        />
    );
}

function Feed(props: PartProps) {
    const { detail, window } = props;
    const { questId, id } = detail.node;
    const store = window.missions.feed(id);
    const { artifactPicker, entityPicker } = pickersOf(window);
    return (
        <QuestFeed
            actions={store}
            {...(artifactPicker ? { artifactPicker } : {})}
            {...(entityPicker ? { entityPicker } : {})}
            detail={detail}
            feed={useStore(store)}
            host={props.host}
            onNodeOpen={(node) => window.onPlaceShow(nodeName(questId, node.id))}
            onPostOpen={(postId, node) =>
                window.onPlaceShow({ kind: "node", questId, nodeId: node.id, postId })
            }
        />
    );
}

function Artifacts(props: PartProps) {
    const { detail, window } = props;
    const store = window.missions.artifacts(detail.node.id);
    const { artifactPicker } = pickersOf(window);
    return (
        <QuestArtifacts
            actions={store}
            {...(artifactPicker ? { artifactPicker } : {})}
            artifacts={useStore(store)}
            detail={detail}
            host={props.host}
            onNodeOpen={(node) => window.onPlaceShow(nodeName(detail.node.questId, node.id))}
        />
    );
}

function Board(props: PartProps) {
    const { detail, window } = props;
    const { questId, id } = detail.node;
    const store = window.missions.board(id);
    return (
        <QuestBoard
            actions={store}
            board={useStore(store)}
            detail={detail}
            host={props.host}
            onNodeOpen={(node) => window.onPlaceShow(nodeName(questId, node.id))}
            onPostOpen={(postId) =>
                window.onPlaceShow({ kind: "node", questId, nodeId: id, postId })
            }
        />
    );
}

function Post(props: PartProps & { postId: string; onLeave: () => void }) {
    const { detail, window } = props;
    const store = window.missions.post(props.postId);
    return (
        <QuestPostView
            actions={store}
            detail={detail}
            host={props.host}
            onLeave={props.onLeave}
            onNodeOpen={(node) => window.onPlaceShow(nodeName(detail.node.questId, node.id))}
            post={useStore(store)}
        />
    );
}

/** The title of a handbook page: undefined until the handbook is read, null for one not there. */
function useHandbookTitle(window: QuestWindow, itemId: string | null): string | null | undefined {
    const handbook = window.session.handbook?.();
    const snapshot = useSyncExternalStore(
        handbook?.subscribe ?? SUBSCRIBE_NONE,
        () => handbook?.get(),
        () => handbook?.get(),
    );
    if (itemId === null) return null;
    const item = snapshot?.items.find((each) => each.id === itemId);
    if (item) return item.title.trim() || t().quests.workflow.untitledPage;
    return snapshot?.status === "ready" ? null : undefined;
}

function Workflow(props: PartProps) {
    const { detail, host, window } = props;
    const store = window.missions.node(detail.node.id);
    const node = useStore(store);
    const { workflowItemId } = useStore(window.missions.view(null));
    const title = useHandbookTitle(window, workflowItemId);
    const { handbook } = window;
    return (
        <QuestWorkflow
            changing={node.workflowChanging}
            {...(detail.workflowDocumentId === null
                ? {}
                : {
                      document: (
                          <NodeDocument
                              documentId={detail.workflowDocumentId}
                              host={host}
                              window={window}
                          />
                      ),
                  })}
            failure={node.workflowFailure}
            kind={detail.node.kind}
            onFailureDismiss={store.workflowFailureDismiss}
            onStart={store.workflowStart}
            onStop={store.workflowStop}
            {...(workflowItemId !== null && title && handbook
                ? { teamPage: { title, onOpen: () => handbook.open(workflowItemId) } }
                : {})}
        />
    );
}

function View(props: {
    window: QuestWindow;
    layer: "team" | "quest" | "mission";
    nodeId: string | null;
}) {
    const { layer, window } = props;
    const store = window.missions.view(props.nodeId);
    const settings = useStore(store);
    const { workflowItemId } = settings;
    const title = useHandbookTitle(window, workflowItemId);
    const { predicatePicker } = pickersOf(window);
    const { handbook } = window;
    return (
        <QuestViewSettings
            actions={store}
            layer={layer}
            {...(predicatePicker ? { predicatePicker } : {})}
            settings={settings}
            {...(layer === "team" && window.session.handbook?.()
                ? {
                      workflowPage: {
                          title,
                          ...(workflowItemId !== null && handbook
                              ? { onOpen: () => handbook.open(workflowItemId) }
                              : {}),
                          picker: ({ onPick }) => (
                              <HandbookPicker onPick={onPick} window={window} />
                          ),
                      },
                  }
                : {})}
        />
    );
}

function Section(
    props: PartProps & { section: QuestSection; postId?: string; onPostLeave: () => void },
) {
    const { detail, postId, section, onPostLeave, ...part } = props;
    const { node } = detail;
    if (postId !== undefined)
        return (
            <Post {...part} detail={detail} key={postId} onLeave={onPostLeave} postId={postId} />
        );
    switch (questSectionOf(node.kind, section)) {
        case "overview":
            return <Overview {...part} detail={detail} />;
        case "missions":
        case "tasks":
            return <Children {...part} detail={detail} />;
        case "feed":
            return <Feed {...part} detail={detail} />;
        case "artifacts":
            return <Artifacts {...part} detail={detail} />;
        case "board":
            return <Board {...part} detail={detail} />;
        case "workflow":
            return <Workflow {...part} detail={detail} />;
        case "view":
            return (
                <View
                    layer={node.kind === "mission" ? "mission" : "quest"}
                    nodeId={node.id}
                    window={part.window}
                />
            );
    }
}

/* ---- Where they are shown -------------------------------------------------- */

function linkCopy(window: QuestWindow, questId: string, nodeId: string): void {
    void navigator.clipboard
        ?.writeText(window.linkOf(formatHappyQuestNodeUrl({ questId, nodeId })))
        .catch(() => undefined);
}

/** Every quest of the server with its missions and tasks, as a page of the window. */
export function HappyAgentQuestMissionsSurface(props: {
    readonly window: QuestWindow;
    /** What the quest window shows over it. */
    readonly shown?: HappyAgentQuestPlace;
}) {
    const { shown, window } = props;
    const store = window.missions.tree();
    const { entityPicker } = pickersOf(window);
    return (
        <HappyAgentQuestMissionsPage
            actions={store}
            {...(entityPicker ? { entityPicker } : {})}
            host={useQuestHost(window)}
            onLinkCopy={(node) => linkCopy(window, node.questId, node.id)}
            onOpen={(node) => window.onPlaceShow(nodeName(node.questId, node.id))}
            onViewOpen={() => window.onPlaceShow({ kind: "view" })}
            openId={shown?.kind === "node" ? shown.nodeId : null}
            tree={useStore(store)}
        />
    );
}

/**
 * What opens over the page on screen: the quest window, while the address
 * names what it shows, and a picture from it or from a quest's tab.
 */
export function HappyAgentQuestOverlays(props: {
    readonly window: QuestWindow;
    readonly shown?: HappyAgentQuestPlace;
    /** Shows what the window showed before; absent on the first place. */
    readonly onBack?: () => void;
    /** Whether the window's own pane draws this, which shows the pictures of both. */
    readonly media: boolean;
}) {
    const { shown, window } = props;
    return (
        <>
            {shown ? (
                <QuestDialog
                    {...(props.onBack ? { onBack: props.onBack } : {})}
                    shown={shown}
                    window={window}
                />
            ) : null}
            {props.media ? <QuestMedia missions={window.missions} /> : null}
        </>
    );
}

function QuestDialog(props: {
    window: QuestWindow;
    shown: HappyAgentQuestPlace;
    onBack?: () => void;
}) {
    const { shown, window } = props;
    return (
        <ModalOverlay onDismiss={window.onClose}>
            {shown.kind === "view" ? (
                <QuestTeamViewModal onClose={window.onClose}>
                    <View layer="team" nodeId={null} window={window} />
                </QuestTeamViewModal>
            ) : (
                <NodeDialog
                    {...(props.onBack ? { onBack: props.onBack } : {})}
                    shown={shown}
                    window={window}
                />
            )}
        </ModalOverlay>
    );
}

function NodeDialog(props: {
    window: QuestWindow;
    shown: Extract<HappyAgentQuestPlace, { kind: "node" }>;
    onBack?: () => void;
}) {
    const { shown, window } = props;
    const { missions } = window;
    const { nodeId, postId, questId } = shown;
    const host = useQuestHost(window, questId);
    const store = missions.node(nodeId);
    const node = useStore(store);
    const modal = missions.modal();
    const { sections } = useStore(modal);
    const post = postId === undefined ? undefined : missions.post(postId);
    const title = useSyncExternalStore(
        post?.subscribe ?? SUBSCRIBE_NONE,
        () => postTitle(post),
        () => postTitle(post),
    );
    const section = sections.get(nodeId) ?? "overview";
    const sectionUpdate = (next: QuestSection): void => {
        modal.sectionUpdate(nodeId, next);
        // The post open over the board is left with it, in the same step.
        if (postId !== undefined) window.onPlaceShow(nodeName(questId, nodeId), true);
    };
    const postLeave = (): void => sectionUpdate("board");
    const { detail } = node;
    return (
        <QuestNodeModal
            acts={{
                onLinkCopy: () => linkCopy(window, questId, nodeId),
                onArchivedChange: (archived) => store.nodeChange({ archived }),
            }}
            host={host}
            node={node}
            {...(props.onBack ? { onBack: props.onBack } : {})}
            onClose={window.onClose}
            onFailureDismiss={store.failureDismiss}
            onNodeOpen={(name: QuestNodeName) => window.onPlaceShow(nodeName(questId, name.id))}
            onPostLeave={postLeave}
            onRetry={store.nodeRetry}
            onSectionChange={sectionUpdate}
            {...(postId === undefined ? {} : { post: { id: postId, title } })}
            section={section}
        >
            {detail ? (
                <Section
                    column="fill"
                    detail={detail}
                    host={host}
                    onPostLeave={postLeave}
                    onSectionChange={sectionUpdate}
                    {...(postId === undefined ? {} : { postId })}
                    section={section}
                    window={window}
                />
            ) : null}
        </QuestNodeModal>
    );
}

/** What a dialog calls the post it shows. */
function postTitle(post: QuestPostStore | undefined): string {
    const snapshot = post?.get();
    const words = t().quests.board;
    return snapshot?.phase === "gone" ? words.gone : snapshot?.post?.title || words.untitled;
}

/** The picture or video open full size, over whatever it was opened from. */
function QuestMedia(props: { missions: HappyAgentQuestMissions }) {
    const { missions } = props;
    const media = missions.media();
    const { shown } = useStore(media);
    const item = shown?.items[shown.index];
    if (!shown || !item) return null;
    const urlOf = (one: QuestAttachment | undefined) =>
        one?.kind === "image" ? missions.attachmentUrl(one.id) : undefined;
    return (
        <ConversationMediaLightbox
            media={{
                kind: item.kind === "video" ? "video" : "image",
                alt: item.name,
                name: item.name,
                url: missions.attachmentUrl(item.id),
                previousUrl: urlOf(shown.items[shown.index - 1]),
                nextUrl: urlOf(shown.items[shown.index + 1]),
                index: shown.index,
                total: shown.items.length,
            }}
            onClose={media.mediaClose}
            onCopy={imageCopy}
            onDownload={async () =>
                fileDownload(item.name, {
                    type: "blob",
                    blob: await missions.attachmentRead(item.id),
                })
            }
            onNext={() => media.mediaStep(1)}
            onPrevious={() => media.mediaStep(-1)}
        />
    );
}

const GONE_NODE = { phase: "gone", error: null } as const;

/** The page of a quest the reader lost while it was open: nothing of it, and what became of it. */
export function HappyAgentQuestLostPage() {
    return (
        <HappyAgentTaskContentPage
            gone={t().quests.modal.goneTitle}
            icon="folder"
            titlePlaceholder=""
        >
            <QuestNodeState node={GONE_NODE} onRetry={() => undefined} />
        </HappyAgentTaskContentPage>
    );
}

/** A quest as its own tab shows it, beside its chat; what is in it opens in the quest window. */
export function HappyAgentQuestTab(props: {
    readonly window: QuestWindow;
    readonly questId: string;
    /** Puts it under the header of its tab, which says `gone` in place of a name the reader has lost. */
    readonly page: (content: ReactNode, gone?: string) => ReactNode;
}) {
    const { page, questId, window } = props;
    const { missions } = window;
    const host = useQuestHost(window, questId);
    const store = missions.node(questId);
    const node = useStore(store);
    const tabs = missions.tabs();
    const { sections } = useStore(tabs);
    const section = sections.get(questId) ?? "overview";
    const sectionUpdate = (next: QuestSection): void => tabs.sectionUpdate(questId, next);
    const { detail } = node;
    if (!detail || node.phase === "gone")
        return page(
            <QuestNodeState node={node} onRetry={store.nodeRetry} />,
            node.phase === "gone" ? t().quests.modal.goneTitle : undefined,
        );
    return page(
        <QuestNodeView
            column="page"
            detail={detail}
            notices={
                <QuestNotices
                    error={node.error?.message}
                    failures={node.failures}
                    offline={node.offline}
                    onDismiss={store.failureDismiss}
                    onRetry={store.nodeRetry}
                />
            }
            onSectionChange={sectionUpdate}
            section={section}
        >
            <Section
                column="page"
                detail={detail}
                host={host}
                onPostLeave={() => undefined}
                onSectionChange={sectionUpdate}
                section={section}
                window={window}
            />
        </QuestNodeView>,
    );
}
