import type { HappyAgentEntityAvatarsStore } from "../happyAgent/happyAgentEntityAvatarsStore.js";
import type { HappyAgentPictureCropStore } from "../happyAgent/happyAgentPictureCropStore.js";
import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentTeamRoster } from "../happyAgentConnection/types.js";
import type { HappyAgentArtifactSiteOpening } from "../happyAgent/happyAgentHostServices.js";
import type { HappyAgentSessionId } from "../happyAgent/happyAgentTypes.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import { UserError } from "../types.js";
import { requestRetriable } from "../utils/requestRetriable.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import {
    happyAgentArtifactCreationStoreCreate,
    type HappyAgentArtifactCreationStore,
} from "./artifactCreationStore.js";
import {
    happyAgentCalendarStoreCreate,
    type HappyAgentCalendarStore,
} from "./artifactCalendarStore.js";
import {
    happyAgentSurfaceDocumentStoreCreate,
    type HappyAgentSurfaceDocumentStore,
} from "./artifactDocumentStore.js";
import {
    happyAgentTodoListStoreCreate,
    type HappyAgentTodoListStore,
} from "./artifactTodoListStore.js";
import type { HappyAgentSurfaceId } from "../surfaces/surfaceTypes.js";
import {
    happyAgentArtifactCalendarClient,
    happyAgentArtifactDocumentClient,
    happyAgentArtifactTodoClient,
    type HappyAgentArtifactCalendarClient,
    type HappyAgentArtifactDocumentClient,
    type HappyAgentArtifactTodoClient,
} from "./artifactCollaborative.js";
import type {
    HappyAgentArtifactId,
    HappyAgentArtifactLive,
    HappyAgentCollaborativeArtifactType,
} from "./artifactTypes.js";
import {
    happyAgentArtifactCatalogStoreCreate,
    type HappyAgentArtifactCatalogStore,
} from "./artifactCatalogStore.js";
import {
    happyAgentArtifactPeopleCreate,
    type HappyAgentArtifactPeople,
    type HappyAgentArtifactPeopleStore,
} from "./artifactPeopleStore.js";
import {
    happyAgentArtifactTitlesStoreCreate,
    type HappyAgentArtifactTitlesStore,
} from "./artifactTitlesStore.js";
import type { HappyAgentArtifactHistoryReads } from "./artifactHistoryRead.js";
import {
    happyAgentInlineArtifactsStoreCreate,
    type HappyAgentInlineArtifactsStore,
} from "./artifactInlineStore.js";
import type { HappyAgentArtifactMemoryAccessClient } from "./artifactMemoryAccess.js";
import {
    happyAgentArtifactViewerStoreCreate,
    type HappyAgentArtifactViewerStore,
} from "./artifactViewerStore.js";
import { t } from "happy-desktop-i18n";

/**
 * One Happy Agent's artifact surfaces. Each store is materialized on first
 * access and opens nothing until something subscribes to it, so a window that
 * never shows artifacts costs this connection nothing.
 */
export interface HappyAgentArtifacts {
    /** The whole catalog, as the Artifacts page and its sidebar row read it. */
    catalog(): HappyAgentArtifactCatalogStore;
    /** The list beside the open chat, narrowed to it by the chat's own context. */
    panel(): HappyAgentArtifactCatalogStore;
    /**
     * The whole catalog, every page of it read while subscribed, as the
     * command palette searches it. It is its own list so the Artifacts page's
     * filters never narrow what a search can find.
     */
    search(): HappyAgentArtifactCatalogStore;
    /**
     * The documents one task made, newest first: the catalog narrowed to the
     * task's own artifacts of type `rich_document`. A task that made one is
     * shown as its document, with the conversation under it. The most
     * recently asked for are kept, like `tabViewer`.
     */
    taskDocuments(taskId: string): HappyAgentArtifactCatalogStore;
    /**
     * The person opened an artifact: they followed a link to it or picked it
     * somewhere. Whoever carries that out says so here; a viewer never does,
     * as it also shows what a restarted window puts back where it was.
     */
    opened(artifactId: HappyAgentArtifactId): void;
    /** The open artifact, its history, and the version on screen. */
    viewer(): HappyAgentArtifactViewerStore;
    /**
     * The artifact one tab reads: a main-content artifact tab, or a group's
     * side panel artifact tab, named by `viewId`. Each has a viewer of its
     * own, so a tab left and shown again finds what it read — its version,
     * its content — still there and is ready at once. The most recently asked
     * for are kept; one asked for again after it was let go starts over.
     */
    tabViewer(viewId: string): HappyAgentArtifactViewerStore;
    /**
     * Gives the viewer of `from` to `to`, or to the artifact's own page
     * without one, as it is: what it read, its version, its page. What `to`
     * had is let go. Undefined where `from` has no viewer.
     */
    viewerMove(from: string, to: string | undefined): HappyAgentArtifactViewerStore | undefined;
    /** The live titles of the artifacts conversations name. */
    titles(): HappyAgentArtifactTitlesStore;
    /** The artifacts conversations show inline, each at its latest version. */
    inline(): HappyAgentInlineArtifactsStore;
    /** The names of the people artifacts credit. */
    people(): HappyAgentArtifactPeopleStore;
    /**
     * One todo list artifact's todos. Each list keeps its own store for the
     * life of the connection, so a change is still sent after the reader has
     * moved on, and a list opened again shows what it held at once.
     */
    todoList(artifactId: HappyAgentArtifactId): HappyAgentTodoListStore;
    /** One document artifact's live text, kept for the life of the connection like a todo list. */
    document(artifactId: HappyAgentArtifactId): HappyAgentSurfaceDocumentStore;
    /** One calendar artifact's events, kept for the life of the connection like a todo list. */
    calendar(artifactId: HappyAgentArtifactId): HappyAgentCalendarStore;
    /**
     * Making a document, todo list, or calendar: from the Artifacts page,
     * outside any conversation, or a document in a conversation, from a new
     * tab. Its id is known at once, and its content store waits for the Happy
     * Agent to have it.
     */
    creation(): HappyAgentArtifactCreationStore;
    /**
     * Changing an artifact's own icon, the picture beside its title; undefined
     * without `capabilities.entityAvatars`. The artifact's update brings the
     * new icon back to every viewer.
     */
    icons(): HappyAgentEntityAvatarsStore | undefined;
    /** Where a picture picked for an artifact's icon is cropped before `icons` sends it. */
    pictureCrop(): HappyAgentPictureCropStore | undefined;
    /**
     * Reads whether an artifact is a live page, and the address it shows: the
     * numbered version's when `version` names one, else the latest's. Resolves
     * `undefined` for an artifact that is not live, is deleted, or cannot be
     * read; it never rejects, so opening falls back to the viewer.
     */
    liveRead(
        artifactId: HappyAgentArtifactId,
        version?: number,
    ): Promise<HappyAgentArtifactLiveTarget | undefined>;
    [Symbol.dispose](): void;
}

/** A live artifact as a browser tab opens it: its address, and the title it is known by. */
export interface HappyAgentArtifactLiveTarget {
    readonly title: string;
    readonly live: HappyAgentArtifactLive;
}

export interface HappyAgentArtifactsDeps {
    readonly client: Pick<
        HappyAgentClient,
        | "listArtifacts"
        | "getArtifact"
        | "listArtifactVersions"
        | "getArtifactVersion"
        | "getArtifactFile"
        | "artifactFileUrl"
        | "artifactPreviewUrl"
        | "deleteArtifact"
        | "createArtifact"
        | "getUsers"
        | "updateArtifact"
    > &
        HappyAgentArtifactTodoClient &
        HappyAgentArtifactDocumentClient &
        HappyAgentArtifactCalendarClient;
    readonly sync: HappyAgentSync;
    /** The artifacts transcript reads carried, so their cards are drawn with the transcript. */
    readonly historyArtifacts?: HappyAgentArtifactHistoryReads;
    /** Whether this host renders a document of this media type inline. */
    readonly documentInline?: (mimeType: string) => boolean;
    /** Serves an HTML version as a live site, where the host has a guest to show it in. */
    readonly siteOpen?: (
        artifactId: string,
        version: number,
    ) => Promise<HappyAgentArtifactSiteOpening>;
    /** The person opened an artifact (`opened`). */
    readonly artifactOpened?: (artifactId: HappyAgentArtifactId) => void;
    /** A viewer shows an artifact, opened by the person or put back by a restarted window. */
    readonly artifactShown?: (artifactId: HappyAgentArtifactId) => void;
    /** Where the reader's consent for an app to use memory is kept, on a server that keeps it. */
    readonly memoryAccess?: HappyAgentArtifactMemoryAccessClient;
    /** The team, for who a mention names. */
    readonly team?: () => HappyAgentTeamRoster;
    /** Icon changes, on a server that keeps entities' own icons. */
    readonly icons?: () => HappyAgentEntityAvatarsStore | undefined;
    /** The crop a picked icon goes through first. */
    readonly pictureCrop?: () => HappyAgentPictureCropStore | undefined;
}

/**
 * How many main-content artifact tabs keep their viewer: more than a window
 * keeps views of, so a kept view always finds its viewer still there.
 */
const TAB_VIEWERS_KEPT = 16;

export function happyAgentArtifactsCreate(deps: HappyAgentArtifactsDeps): HappyAgentArtifacts {
    let catalog: HappyAgentArtifactCatalogStore | undefined;
    let panel: HappyAgentArtifactCatalogStore | undefined;
    let search: HappyAgentArtifactCatalogStore | undefined;
    let viewer: HappyAgentArtifactViewerStore | undefined;
    /** The main content's artifact tabs' viewers, the least recently asked for first. */
    const tabViewers = new Map<string, HappyAgentArtifactViewerStore>();
    const taskDocuments = new Map<string, HappyAgentArtifactCatalogStore>();
    let titles: HappyAgentArtifactTitlesStore | undefined;
    let inline: HappyAgentInlineArtifactsStore | undefined;
    let people: HappyAgentArtifactPeople | undefined;
    let creation: HappyAgentArtifactCreationStore | undefined;
    const todoLists = new Map<HappyAgentArtifactId, HappyAgentTodoListStore>();
    const documents = new Map<HappyAgentArtifactId, HappyAgentSurfaceDocumentStore>();
    const calendars = new Map<HappyAgentArtifactId, HappyAgentCalendarStore>();
    /** Artifacts this connection is making, until the daemon answers, for their stores to wait on. */
    const creating = new Map<HappyAgentArtifactId, Promise<void>>();
    const artifactIdCreate = cuid2Create(Date.now);
    let disposed = false;
    /** Ends what is still being made when the connection is let go. */
    const life = new AbortController();
    /*
     * A window can render one last time from a session whose connection has
     * just been disposed. A surface asking then gets a store that is already
     * disposed — it holds nothing and opens nothing — rather than an exception
     * thrown out of a render.
     */
    const inert = <Store extends { [Symbol.dispose](): void }>(store: Store): Store => {
        if (disposed) store[Symbol.dispose]();
        return store;
    };
    const viewerCreate = (): HappyAgentArtifactViewerStore =>
        inert(
            happyAgentArtifactViewerStoreCreate({
                client: deps.client,
                sync: deps.sync,
                ...(deps.documentInline ? { documentInline: deps.documentInline } : {}),
                ...(deps.siteOpen ? { siteOpen: deps.siteOpen } : {}),
                ...(deps.artifactShown ? { artifactShown: deps.artifactShown } : {}),
                ...(deps.memoryAccess ? { memoryAccess: deps.memoryAccess } : {}),
                authorsSeen: (authors) => peopleOf().request(authors),
            }),
        );
    const peopleOf = (): HappyAgentArtifactPeople =>
        (people ??= inert(happyAgentArtifactPeopleCreate(deps.client, deps.team)));
    /** One document's live store, made once and kept for the connection. */
    const documentOf = (artifactId: HappyAgentArtifactId): HappyAgentSurfaceDocumentStore => {
        let store = documents.get(artifactId);
        if (store === undefined) {
            const created = creating.get(artifactId);
            store = inert(
                happyAgentSurfaceDocumentStoreCreate({
                    client: happyAgentArtifactDocumentClient(deps.client),
                    sync: deps.sync,
                    surfaceId: artifactId as string as HappyAgentSurfaceId,
                    ...(created === undefined ? {} : { surfaceCreated: created }),
                }),
            );
            if (!disposed) documents.set(artifactId, store);
        }
        return store;
    };
    /**
     * Makes a document, todo list, or calendar the reader named, under an id
     * minted here, in the conversation `agentId` when one is named. Its picture
     * goes with it where the Happy Agent keeps artifact pictures; one that
     * cannot be read leaves it without. It is asked for until the Happy Agent
     * answers, as the reader may be writing in it already; only a refusal ends it.
     */
    function collaborativeCreate(
        type: HappyAgentCollaborativeArtifactType,
        title: string,
        picture: Blob | undefined,
        agentId: HappyAgentSessionId | undefined,
    ): { readonly artifactId: HappyAgentArtifactId; readonly created: Promise<void> } {
        const artifactId = artifactIdCreate() as HappyAgentArtifactId;
        const mutationId = globalThis.crypto.randomUUID();
        const pictured =
            picture !== undefined &&
            happyAgentHealthCapability(deps.sync.health(), "artifactImages");
        const created = disposed
            ? Promise.reject(new UserError(t().desktop.general.agentNoLongerConnected))
            : (pictured
                  ? base64Of(picture).then(
                        (data) => ({ data }),
                        () => undefined,
                    )
                  : Promise.resolve(undefined)
              )
                  .then((image) =>
                      happyAgentSyncRead(
                          life.signal,
                          () =>
                              deps.client.createArtifact({
                                  type,
                                  title,
                                  // One id and key for every attempt, so a retried create
                                  // makes one artifact.
                                  id: artifactId,
                                  mutationId,
                                  ...(agentId === undefined
                                      ? {}
                                      : { source: { kind: "agent" as const, agentId } }),
                                  ...(image === undefined ? {} : { image }),
                              }),
                          (error) => {
                              if (
                                  error instanceof HappyAgentApiError &&
                                  !requestRetriable(error.status)
                              )
                                  throw error;
                          },
                      ),
                  )
                  .then(
                      () => undefined,
                      (error: unknown) => {
                          throw life.signal.aborted
                              ? new UserError(t().desktop.general.agentNoLongerConnected)
                              : happyAgentUserError(error);
                      },
                  );
        creating.set(artifactId, created);
        // A document is given its store while it is being made, so the store
        // knows it was made here however late its tab opens: it is open for
        // writing at once, with the caret in its first line. A refusal lets
        // it go, since nothing will open it.
        const made = type === "rich_document" ? documentOf(artifactId) : undefined;
        const done = (): void => {
            creating.delete(artifactId);
        };
        created.then(done, () => {
            done();
            if (made === undefined || documents.get(artifactId) !== made) return;
            documents.delete(artifactId);
            made[Symbol.dispose]();
        });
        return { artifactId, created };
    }
    return {
        catalog() {
            return (catalog ??= inert(
                happyAgentArtifactCatalogStoreCreate({
                    client: deps.client,
                    sync: deps.sync,
                    authorsSeen: (authors) => peopleOf().request(authors),
                }),
            ));
        },
        panel() {
            return (panel ??= inert(
                happyAgentArtifactCatalogStoreCreate(
                    {
                        client: deps.client,
                        sync: deps.sync,
                        authorsSeen: (authors) => peopleOf().request(authors),
                    },
                    { scope: "chat" },
                ),
            ));
        },
        search() {
            return (search ??= inert(
                happyAgentArtifactCatalogStoreCreate(
                    {
                        client: deps.client,
                        sync: deps.sync,
                        authorsSeen: (authors) => peopleOf().request(authors),
                    },
                    { pagesAll: true },
                ),
            ));
        },
        taskDocuments(taskId) {
            const kept = taskDocuments.get(taskId);
            taskDocuments.delete(taskId);
            const documents =
                kept ??
                inert(
                    happyAgentArtifactCatalogStoreCreate({
                        client: deps.client,
                        sync: deps.sync,
                        authorsSeen: (authors) => peopleOf().request(authors),
                    }),
                );
            if (kept === undefined) {
                // Narrowed before anything subscribes, so its first read is the task's.
                documents.filterTypeUpdate("rich_document");
                documents.filterSourceUpdate({ kind: "task", id: taskId });
            }
            if (disposed) return documents;
            taskDocuments.set(taskId, documents);
            // The task on screen asks with every render, so it is never the one let go.
            for (const [staleId, stale] of taskDocuments) {
                if (taskDocuments.size <= TAB_VIEWERS_KEPT) break;
                taskDocuments.delete(staleId);
                stale[Symbol.dispose]();
            }
            return documents;
        },
        opened(artifactId) {
            if (!disposed) deps.artifactOpened?.(artifactId);
        },
        viewer() {
            return (viewer ??= viewerCreate());
        },
        tabViewer(tabId) {
            const kept = tabViewers.get(tabId);
            tabViewers.delete(tabId);
            const viewer = kept ?? viewerCreate();
            tabViewers.set(tabId, viewer);
            // The tab on screen asks with every render, so it is never the one let go.
            for (const [staleId, stale] of tabViewers) {
                if (tabViewers.size <= TAB_VIEWERS_KEPT) break;
                tabViewers.delete(staleId);
                stale[Symbol.dispose]();
            }
            return viewer;
        },
        viewerMove(from, to) {
            const moved = tabViewers.get(from);
            if (moved === undefined || from === to) return moved;
            const replaced = to === undefined ? viewer : tabViewers.get(to);
            tabViewers.delete(from);
            if (to === undefined) viewer = moved;
            else {
                tabViewers.delete(to);
                tabViewers.set(to, moved);
            }
            replaced?.[Symbol.dispose]();
            return moved;
        },
        titles() {
            return (titles ??= inert(
                happyAgentArtifactTitlesStoreCreate({ client: deps.client, sync: deps.sync }),
            ));
        },
        inline() {
            return (inline ??= inert(
                happyAgentInlineArtifactsStoreCreate({
                    client: deps.client,
                    sync: deps.sync,
                    ...(deps.historyArtifacts ? { historyArtifacts: deps.historyArtifacts } : {}),
                }),
            ));
        },
        people() {
            return peopleOf().store;
        },
        todoList(artifactId) {
            let store = todoLists.get(artifactId);
            if (store === undefined) {
                const created = creating.get(artifactId);
                store = inert(
                    happyAgentTodoListStoreCreate({
                        client: happyAgentArtifactTodoClient(deps.client),
                        sync: deps.sync,
                        // The artifact kept the id it had as a Surface, which its events still name.
                        surfaceId: artifactId as string as HappyAgentSurfaceId,
                        ...(created === undefined ? {} : { surfaceCreated: created }),
                    }),
                );
                if (!disposed) todoLists.set(artifactId, store);
            }
            return store;
        },
        document: documentOf,
        calendar(artifactId) {
            let store = calendars.get(artifactId);
            if (store === undefined) {
                const created = creating.get(artifactId);
                store = inert(
                    happyAgentCalendarStoreCreate({
                        client: happyAgentArtifactCalendarClient(deps.client),
                        sync: deps.sync,
                        surfaceId: artifactId as string as HappyAgentSurfaceId,
                        ...(created === undefined ? {} : { surfaceCreated: created }),
                    }),
                );
                if (!disposed) calendars.set(artifactId, store);
            }
            return store;
        },
        icons: () => deps.icons?.(),
        pictureCrop: () => deps.pictureCrop?.(),
        creation() {
            return (creation ??= inert(
                happyAgentArtifactCreationStoreCreate({ create: collaborativeCreate }),
            ));
        },
        async liveRead(artifactId, version) {
            if (disposed) return undefined;
            try {
                const { artifact } = await deps.client.getArtifact(artifactId);
                if (artifact.status === "deleted") return undefined;
                const live =
                    version === undefined || version === artifact.latestVersion
                        ? artifact.live
                        : (await deps.client.getArtifactVersion(artifactId, version)).version.live;
                if (!live) return undefined;
                return {
                    title: artifact.title,
                    live: { url: live.url, networkId: live.networkId },
                };
            } catch {
                return undefined;
            }
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            life.abort();
            catalog?.[Symbol.dispose]();
            panel?.[Symbol.dispose]();
            search?.[Symbol.dispose]();
            viewer?.[Symbol.dispose]();
            for (const viewer of tabViewers.values()) viewer[Symbol.dispose]();
            tabViewers.clear();
            for (const documents of taskDocuments.values()) documents[Symbol.dispose]();
            taskDocuments.clear();
            titles?.[Symbol.dispose]();
            inline?.[Symbol.dispose]();
            people?.[Symbol.dispose]();
            creation?.[Symbol.dispose]();
            for (const store of todoLists.values()) store[Symbol.dispose]();
            todoLists.clear();
            for (const store of documents.values()) store[Symbol.dispose]();
            documents.clear();
            for (const store of calendars.values()) store[Symbol.dispose]();
            calendars.clear();
        },
    };
}

/** A whole picture as base64, the way the daemon takes it. */
async function base64Of(blob: Blob): Promise<string> {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let start = 0; start < bytes.length; start += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
    return btoa(binary);
}
