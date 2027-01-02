import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { TaskArtifactAccess } from "../taskContent/taskArtifactAccess.js";
import { questAccessCreate, type QuestAccess } from "./questAccess.js";
import { questArtifactOffersCreate, type QuestArtifactOffers } from "./questArtifactOffers.js";
import { questArtifactsStoreCreate, type QuestArtifactsStore } from "./questArtifactsStore.js";
import { questBoardStoreCreate, type QuestBoardStore } from "./questBoardStore.js";
import { questEditsCreate } from "./questEdits.js";
import { questFeedStoreCreate, type QuestFeedStore } from "./questFeedStore.js";
import {
    questGrantAgentsStoreCreate,
    questGrantsStoreCreate,
    type QuestGrantAgentsStore,
    type QuestGrantsStore,
    type QuestAgentsHeld,
} from "./questGrantsStore.js";
import { questGrantSightCreate, type QuestGrantSight } from "./questGrantSight.js";
import { questNodeStoreCreate, type QuestNodeStore } from "./questNodeStore.js";
import { questPostStoreCreate, type QuestPostStore } from "./questPostStore.js";
import { questSpendStoreCreate, type QuestSpendStore } from "./questSpendStore.js";
import {
    questFoldsCreate,
    questSupportStoreCreate,
    type QuestsOffered,
    questTreeStoreCreate,
    type QuestFoldsPersistence,
    type QuestSupportStore,
    type QuestTreeScope,
    type QuestTreeStore,
} from "./questTreeStore.js";
import { questViewStoreCreate, type QuestViewStore } from "./questViewStore.js";
import {
    questMediaStoreCreate,
    questSectionsStoreCreate,
    type QuestMediaStore,
    type QuestSectionsStore,
} from "./questWindowStores.js";

/**
 * Quests, missions and mission tasks of one Happy Cloud server. Each store is
 * made when first asked for, opens nothing until it is subscribed to, and is
 * kept for the life of the connection, so what the reader was writing is still
 * there when they come back. The reader's edits are shared by them all.
 */
export interface HappyAgentQuestMissions {
    /** Whether this server has missions at all; one without them keeps the page of quests alone. */
    support(): QuestSupportStore;
    /** Every quest with what is in it. */
    tree(): QuestTreeStore;
    /** One quest's missions with their tasks, or one mission's tasks. */
    children(scope: QuestTreeScope): QuestTreeStore;
    node(nodeId: string): QuestNodeStore;
    feed(nodeId: string): QuestFeedStore;
    artifacts(nodeId: string): QuestArtifactsStore;
    /** Which of the artifacts offered to be linked are not the reader's to read any more. */
    artifactOffers(): QuestArtifactOffers;
    board(nodeId: string): QuestBoardStore;
    post(postId: string): QuestPostStore;
    spend(questId: string): QuestSpendStore;
    /** Which agents may prove a quest, or something in it, to outside services. */
    grants(questId: string): QuestGrantsStore;
    /** Whom a grant in a quest may be given to. */
    grantAgents(questId: string): QuestGrantAgentsStore;
    /** One layer of how quests are shown; the team's for `null`. */
    view(nodeId: string | null): QuestViewStore;
    /** Which part of each node the quest window shows, while it is open. */
    modal(): QuestSectionsStore;
    /** Which part of each quest its own tab shows. */
    tabs(): QuestSectionsStore;
    /** The pictures and videos open full size. */
    media(): QuestMediaStore;
    /** The address an attachment's bytes are read from. */
    attachmentUrl(attachmentId: string): string;
    attachmentRead(attachmentId: string): Promise<Blob>;
    [Symbol.dispose](): void;
}

export function happyAgentQuestMissionsCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly endpoint: string;
    readonly viewerId: () => string | null;
    readonly idCreate: () => string;
    readonly folds?: QuestFoldsPersistence;
    readonly taskArtifacts: TaskArtifactAccess;
    /** The agents of the tasks this connection holds that are artifacts. */
    readonly taskArtifactsHeld?: () => Iterable<string>;
    readonly offered: QuestsOffered;
    /** What this connection holds of agents, which follows each change of their names. */
    readonly agentsHeld?: QuestAgentsHeld;
    /** Told of a quest that is not the reader's any more, as the server answered. */
    readonly questLost?: (questId: string) => void;
}): HappyAgentQuestMissions {
    const { sync, offered, endpoint, idCreate, taskArtifacts, viewerId } = deps;
    const request: HappyCloudRequest = async (...asked) => {
        try {
            return await deps.request(...asked);
        } catch (error) {
            // Nothing is there once quests are off, which no event says.
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) offered.check();
            throw error;
        }
    };
    const edits = questEditsCreate({ request, endpoint, idCreate });
    const folds = questFoldsCreate(deps.folds);
    const modal = questSectionsStoreCreate();
    const tabs = questSectionsStoreCreate();
    const media = questMediaStoreCreate();
    const questAccess = questAccessCreate({
        request,
        sync,
        idOf: edits.idOf,
        hinted: edits.heard,
        questLost(questId) {
            edits.questForget(questId);
            deps.questLost?.(questId);
            const { shown } = media.get();
            if (shown?.questId && edits.idOf(shown.questId) === questId) media.mediaClose();
        },
    });
    const access: QuestAccess = {
        ...questAccess,
        start() {
            questAccess.start();
            taskArtifacts.start();
        },
    };
    /** While quests are off their page says so, and why an edit found nothing would be old news after. */
    const refusalsForget = (): void => {
        if (offered.get() !== false) return;
        for (const { id, error } of edits.failures())
            if (error.code === "not_found") edits.failureDismiss(id);
    };
    const offeredStop = offered.subscribe(refusalsForget);
    const editsStop = edits.listen({
        changed: refusalsForget,
        settled(_edit, nodes) {
            // One made here is known to be in its quest before anything is read of it.
            for (const node of nodes) access.nodeKnown(node.id, node.questId);
        },
    });
    const stores = new Map<string, { [Symbol.dispose](): void }>();
    let disposed = false;
    const storeOf = <Store extends { [Symbol.dispose](): void }>(
        key: string,
        create: () => Store,
    ): Store => {
        // Each key is made by one `create` alone, so what it holds is of its kind.
        let store = stores.get(key) as Store | undefined;
        if (!store) {
            store = create();
            // A window can render one last time from a connection just let go.
            if (disposed) store[Symbol.dispose]();
            else stores.set(key, store);
        }
        return store;
    };
    const sights = new Map<string, QuestGrantSight>();
    const sightOf = (questId: string): QuestGrantSight => {
        const id = edits.idOf(questId);
        let sight = sights.get(id);
        if (!sight) sights.set(id, (sight = questGrantSightCreate()));
        return sight;
    };
    const node = (nodeId: string): QuestNodeStore =>
        storeOf(`node:${nodeId}`, () =>
            questNodeStoreCreate({
                request,
                sync,
                endpoint,
                edits,
                access,
                idCreate,
                nodeId,
                sight: sightOf,
            }),
        );
    const grantAgents = (questId: string): QuestGrantAgentsStore =>
        storeOf(`grantAgents:${questId}`, () =>
            questGrantAgentsStoreCreate({
                request,
                sync,
                access,
                questId: () => edits.idOf(questId),
                sight: sightOf(questId),
                ...(deps.agentsHeld ? { agentsHeld: deps.agentsHeld } : {}),
            }),
        );
    /** The quest a node is in, once the server said: its hints name the quest. */
    const questIdOf = (nodeId: string) => (): string | null => access.questOf(nodeId);
    const attachmentPath = (attachmentId: string): string =>
        `v0/quest-attachments/${encodeURIComponent(attachmentId)}`;

    return {
        support: () => storeOf("support", () => questSupportStoreCreate(sync, offered)),
        tree: () =>
            storeOf("tree", () =>
                questTreeStoreCreate({
                    request,
                    sync,
                    offered,
                    endpoint,
                    edits,
                    access,
                    folds,
                    idCreate,
                    viewerId,
                }),
            ),
        children: (scope) =>
            storeOf(`children:${scope.questId}:${scope.missionId ?? ""}`, () =>
                questTreeStoreCreate({
                    request,
                    sync,
                    offered,
                    endpoint,
                    edits,
                    access,
                    folds,
                    idCreate,
                    viewerId,
                    scope,
                }),
            ),
        node,
        feed: (nodeId) =>
            storeOf(`feed:${nodeId}`, () =>
                questFeedStoreCreate({
                    request,
                    sync,
                    endpoint,
                    edits,
                    access,
                    taskArtifacts,
                    idCreate,
                    nodeId,
                    questId: questIdOf(nodeId),
                }),
            ),
        artifacts: (nodeId) =>
            storeOf(`artifacts:${nodeId}`, () =>
                questArtifactsStoreCreate({
                    request,
                    sync,
                    edits,
                    access,
                    taskArtifacts,
                    idCreate,
                    nodeId,
                    questId: questIdOf(nodeId),
                }),
            ),
        artifactOffers: () =>
            storeOf("artifactOffers", () =>
                questArtifactOffersCreate({
                    taskArtifacts,
                    offered: deps.taskArtifactsHeld ?? (() => []),
                }),
            ),
        board: (nodeId) =>
            storeOf(`board:${nodeId}`, () =>
                questBoardStoreCreate({
                    request,
                    sync,
                    edits,
                    access,
                    idCreate,
                    nodeId,
                    questId: questIdOf(nodeId),
                }),
            ),
        post: (postId) =>
            storeOf(`post:${postId}`, () =>
                questPostStoreCreate({ request, sync, access, idCreate, postId }),
            ),
        spend: (questId) =>
            storeOf(`spend:${questId}`, () =>
                questSpendStoreCreate({
                    request,
                    sync,
                    access,
                    questId: () => edits.idOf(questId),
                    timeZone: () => new Intl.DateTimeFormat().resolvedOptions().timeZone,
                }),
            ),
        grants: (questId) =>
            storeOf(`grants:${questId}`, () =>
                questGrantsStoreCreate({
                    request,
                    sync,
                    access,
                    idCreate,
                    idOf: edits.idOf,
                    questId: () => edits.idOf(questId),
                    agents: grantAgents(questId),
                    sight: sightOf(questId),
                    ...(deps.agentsHeld ? { agentsHeld: deps.agentsHeld } : {}),
                    node,
                }),
            ),
        grantAgents,
        view: (nodeId) =>
            storeOf(`view:${nodeId ?? ""}`, () =>
                questViewStoreCreate({
                    request,
                    sync,
                    edits,
                    access,
                    idCreate,
                    ...(nodeId === null ? {} : { nodeId }),
                }),
            ),
        modal: () => modal,
        tabs: () => tabs,
        media: () => media,
        attachmentUrl: (attachmentId) =>
            `${endpoint.replace(/\/$/u, "")}/${attachmentPath(attachmentId)}`,
        async attachmentRead(attachmentId) {
            const bytes = await request("GET", attachmentPath(attachmentId), undefined, {
                accept: "*/*",
            });
            if (!(bytes instanceof Blob)) throw new Error("The attachment answered no bytes.");
            return bytes;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            for (const store of stores.values()) store[Symbol.dispose]();
            stores.clear();
            media.mediaClose();
            editsStop();
            offeredStop();
            access[Symbol.dispose]();
            edits[Symbol.dispose]();
        },
    };
}
