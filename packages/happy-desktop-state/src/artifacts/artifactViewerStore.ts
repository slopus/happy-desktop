import type { HappyAgentGenUiSource } from "../happyAgent/happyAgentGenUiActions.js";
import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentArtifactSiteOpening } from "../happyAgent/happyAgentHostServices.js";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { UserError } from "../types.js";
import { requestRetriable } from "../utils/requestRetriable.js";
import {
    HAPPY_AGENT_ARTIFACT_EVENT_TYPES,
    happyAgentArtifactEventApply,
    happyAgentArtifactEventProject,
    happyAgentArtifactVersionNewer,
    type HappyAgentArtifactEvent,
} from "./artifactCatalog.js";
import {
    happyAgentArtifactMarkdownDiffOffered,
    happyAgentArtifactMarkdownViewDefault,
    type HappyAgentArtifactMarkdownView,
} from "./artifactMarkdownDiff.js";
import {
    happyAgentArtifactPageModeRead,
    type HappyAgentArtifactPageMode,
} from "./artifactPageMode.js";
import {
    happyAgentArtifactMemoryRequestRead,
    type HappyAgentArtifactMemoryAccessClient,
    type HappyAgentArtifactMemoryAccessLevel,
    type HappyAgentArtifactMemoryGrant,
    type HappyAgentArtifactMemoryRequest,
} from "./artifactMemoryAccess.js";
import { happyAgentArtifactAuthors } from "./artifactPeopleStore.js";
import {
    happyAgentArtifactLinksCreate,
    happyAgentArtifactProject,
    happyAgentArtifactVersionProject,
} from "./artifactProject.js";
import {
    HAPPY_AGENT_GEN_UI_RENDER_PATH,
    happyAgentArtifactCollaborative,
    type HappyAgentArtifact,
    type HappyAgentArtifactAuthor,
    type HappyAgentArtifactFile,
    type HappyAgentArtifactId,
    type HappyAgentArtifactLive,
    type HappyAgentArtifactRef,
    type HappyAgentArtifactVersion,
    type HappyAgentCollaborativeArtifactType,
} from "./artifactTypes.js";
import { t } from "happy-desktop-i18n";

/** How many versions one history read asks for. */
const VERSION_PAGE_LIMIT = 50;
/**
 * What a static page preview inlines. A page is shown from its own files, and
 * the frame it runs in can reach none of the daemon's routes, so every file it
 * names is handed to it as data; these bounds keep a page that ships a film
 * beside its markup from being read whole into memory to show a thumbnail.
 */
const HTML_ASSET_MAX_BYTES = 8 * 1024 * 1024;
const HTML_ASSETS_MAX_BYTES = 24 * 1024 * 1024;

/** One file of the version on screen and the address it is served at. */
export interface HappyAgentArtifactFileLink {
    readonly file: HappyAgentArtifactFile;
    /** The daemon's route for this file of this numbered version. */
    readonly url: string;
}

/** Why an HTML version is drawn as a static preview rather than run as a site. */
export type HappyAgentArtifactStaticReason =
    /** This host has no isolated guest to run a page in, as in a browser tab. */
    | { readonly type: "no-guest" }
    /** The desktop app around this renderer predates running pages; updating it runs them. */
    | { readonly type: "app-outdated" }
    /** The host runs pages, and could not serve this one. */
    | { readonly type: "failed"; readonly error: UserError };

/** How an HTML version's page is shown. */
export type HappyAgentArtifactPage =
    /** Served by the host as a site of its own, where its scripts run. */
    | { readonly kind: "site"; readonly url: string }
    /** Drawn from its own files with every asset inlined, and no script. */
    | {
          readonly kind: "static";
          readonly reason: HappyAgentArtifactStaticReason;
          readonly text: string;
          /** The version's other files by path, as `data:` URLs the page can load. */
          readonly assets: ReadonlyMap<string, string>;
          /** Files too large to inline, which the page will find missing. */
          readonly omitted: readonly string[];
      };

/** The version before a Markdown version, which that version is read against as a diff. */
export interface HappyAgentArtifactMarkdownBefore {
    readonly number: number;
    readonly text: string;
    /** Every file of that version by path, so what the diff shows removed still resolves. */
    readonly files: ReadonlyMap<string, string>;
}

/** What the viewer shows for the version on screen, by the artifact's type. */
export type HappyAgentArtifactContent =
    | { readonly type: "loading" }
    | { readonly type: "error"; readonly error: UserError }
    | {
          readonly type: "markdown";
          readonly entryPath: string;
          readonly text: string;
          /** Every file of the version by path, so the entry's references resolve to it. */
          readonly files: ReadonlyMap<string, string>;
          /**
           * The version before this one. Absent for version 1, and for a
           * version whose predecessor could not be read.
           */
          readonly before?: HappyAgentArtifactMarkdownBefore;
      }
    | {
          readonly type: "html";
          readonly entryPath: string;
          readonly page: HappyAgentArtifactPage;
          /** What the entry declares itself: a scrolling page, or a full-screen app. */
          readonly pageMode: HappyAgentArtifactPageMode;
          /** What the entry asks to do with memory as its viewer. */
          readonly memoryRequest: HappyAgentArtifactMemoryRequest;
      }
    /**
     * A version of a live artifact: the address it recorded, reached through
     * the network the artifact was made on. Its files are only a placeholder
     * for older clients, so none of them is read or served.
     */
    | { readonly type: "live"; readonly live: HappyAgentArtifactLive }
    | { readonly type: "image"; readonly image: HappyAgentArtifactFileLink }
    | { readonly type: "image_series"; readonly images: readonly HappyAgentArtifactFileLink[] }
    | { readonly type: "video"; readonly video: HappyAgentArtifactFileLink }
    | {
          /** A 3D model: its entry is the model, and the rest of its files what the model reads. */
          readonly type: "model";
          readonly model: HappyAgentArtifactFileLink;
          /** Every file of the version by path, so the model's buffers, materials, and textures resolve to them. */
          readonly files: ReadonlyMap<string, string>;
      }
    | {
          readonly type: "document";
          readonly document: HappyAgentArtifactFileLink;
          /** An object URL of the bytes, when this host shows the document inline. */
          readonly inlineUrl?: string;
      }
    | {
          /** A Gen UI artifact: its compiled render document's text, parsed where it is drawn. */
          readonly type: "gen_ui";
          /** The version its actions are sent against. */
          readonly source: HappyAgentGenUiSource;
          readonly render: string;
          /** Every file of the version by path, so the document's pictures resolve to them. */
          readonly files: ReadonlyMap<string, string>;
      }
    /**
     * A document, todo list, or calendar: its content is live and read
     * through its own store, never from a version's files, which hold only a
     * placeholder for older clients.
     */
    | { readonly type: "collaborative"; readonly kind: HappyAgentCollaborativeArtifactType }
    /** A type this build does not know: its files are the whole of what can be shown. */
    | { readonly type: "files" };

/**
 * Renaming the open document, todo list, or calendar: the dialog that names
 * it, the name being saved, or the refusal, which keeps the dialog open.
 */
export type HappyAgentArtifactRename =
    | { readonly phase: "closed" }
    | { readonly phase: "editing" }
    | { readonly phase: "pending" }
    | { readonly phase: "failed"; readonly error: UserError };

/** Where deleting the open artifact stands. */
export type HappyAgentArtifactDeletion =
    | { readonly phase: "idle" }
    | { readonly phase: "confirming" }
    | { readonly phase: "pending" }
    | { readonly phase: "failed"; readonly error: UserError };

/**
 * The reader's consent for the open app to change the team's memory as them.
 * Reading needs none; an app asks to write in its markup, and the reader is
 * asked once, inline, without stopping the page.
 */
export type HappyAgentArtifactMemoryAccess =
    /** Nothing to ask or show: no app running here, or no consent on this server. */
    | { readonly phase: "none" }
    | { readonly phase: "loading" }
    | {
          readonly phase: "ready";
          /** Whether the page on screen asks to change memory. */
          readonly requested: boolean;
          /** What the reader let the app do, or `null` when they never answered or took it back. */
          readonly grant: HappyAgentArtifactMemoryGrant | null;
          /**
           * Whether to ask now: the page asks, the reader has not answered,
           * and has not just taken their answer back here.
           */
          readonly prompt: boolean;
          readonly saving: boolean;
          /** Why the last answer did not go through; a policy's or permission's is `forbidden`. */
          readonly error?: UserError;
      };

export type HappyAgentArtifactViewerArtifact =
    | { readonly type: "loading" }
    | { readonly type: "ready"; readonly value: HappyAgentArtifact }
    /** No artifact has this id on this Happy Agent. */
    | { readonly type: "missing" }
    | { readonly type: "error"; readonly error: UserError };

export interface HappyAgentArtifactViewerSnapshot {
    /**
     * The catalog artifact the viewer is open on; absent until navigation
     * names one, and always for the one a task holds.
     */
    readonly artifactId?: HappyAgentArtifactId;
    readonly artifact: HappyAgentArtifactViewerArtifact;
    /** The history, newest first; empty for a deleted artifact, which serves none. */
    readonly versions: readonly HappyAgentArtifactVersion[];
    readonly versionsLoading: boolean;
    readonly versionsHasMore: boolean;
    /** The version the reader picked; absent follows the latest as it changes. */
    readonly versionSelected?: number;
    /** The version on screen, once its manifest has been read. */
    readonly version?: HappyAgentArtifactVersion;
    /**
     * Every file of the version on screen, in path order. None for a version
     * of a live artifact, whose files are only its placeholder.
     */
    readonly files: readonly HappyAgentArtifactFileLink[];
    readonly content: HappyAgentArtifactContent;
    /**
     * How a Markdown version with one before it is shown. Decided once, when
     * the viewer opens on an artifact, by how recently the version it opens on
     * was made. From then on only the reader changes it: a new version or a
     * version picked from the history is shown in the same view.
     */
    readonly markdownView: HappyAgentArtifactMarkdownView;
    readonly deletion: HappyAgentArtifactDeletion;
    readonly rename: HappyAgentArtifactRename;
    readonly memoryAccess: HappyAgentArtifactMemoryAccess;
}

export interface HappyAgentArtifactViewerStore {
    get(): HappyAgentArtifactViewerSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Owner input: the artifact navigation opened, or none, and the numbered
     * version it named when it named one. Without a version the viewer follows
     * the latest; with one it opens on that version, as if the reader had
     * picked it from the history. A task's viewer opens no other.
     */
    artifactOpen(artifactId: HappyAgentArtifactId | undefined, version?: number): void;
    /** Shows one numbered version; the latest number follows the latest again. */
    versionSelect(number: number): void;
    /** Shows Markdown versions as their diff or as the document, for as long as the artifact is open. */
    markdownViewSelect(view: HappyAgentArtifactMarkdownView): void;
    /** Reads the next page of older versions. */
    versionsNextLoad(): void;
    /** Asks the reader to confirm deleting the open artifact. */
    deletionRequest(): void;
    deletionCancel(): void;
    /**
     * Deletes the open artifact against the version on screen. Retrying a
     * failed attempt reuses its mutation id; the tombstone replaces the
     * artifact when the daemon confirms it.
     */
    deletionConfirm(): void;
    /** Opens the dialog that renames the open document, todo list, or calendar. */
    renameOpen(): void;
    renameCancel(): void;
    /**
     * Gives the open document, todo list, or calendar this title against the
     * version on screen. Its content is untouched and no version is made; the
     * dialog closes once the daemon confirms.
     */
    renameSubmit(title: string): void;
    /** Lets the open app change memory as the reader. */
    memoryAccessAllow(): void;
    /**
     * Answers the app's ask with no: it keeps reading as the reader, and is
     * not asked about again until the reader takes the answer back.
     */
    memoryAccessDecline(): void;
    /** Takes back whatever the reader let the open app do. */
    memoryAccessRevoke(): void;
    /** Puts away the reason the last answer did not go through. */
    memoryAccessErrorDismiss(): void;
    [Symbol.dispose](): void;
}

/** What of the client reads one artifact's versions and files. */
export type HappyAgentArtifactReadClient = Pick<
    HappyAgentClient,
    | "getArtifact"
    | "listArtifactVersions"
    | "getArtifactVersion"
    | "getArtifactFile"
    | "artifactFileUrl"
    | "artifactPreviewUrl"
    | "endpoint"
>;

export interface HappyAgentArtifactViewerDeps {
    readonly client: HappyAgentArtifactReadClient &
        // Absent for an artifact that is not deleted or renamed by itself.
        Partial<Pick<HappyAgentClient, "deleteArtifact" | "updateArtifact">>;
    readonly sync: HappyAgentSync;
    /**
     * The agent of the task whose own artifact this viewer shows, and no
     * other, from the start. `client`, `sync` and `siteOpen` are then that
     * artifact's: they take the agent's ID, and never reach the catalog.
     * Absent, the viewer shows the catalog's artifacts, one after another.
     */
    readonly taskAgentId?: string;
    /** The server says there is no such artifact for this reader, or no longer; a task's alone. */
    readonly gone?: () => void;
    /** Whether this host renders a document of this media type inline. */
    readonly documentInline?: (mimeType: string) => boolean;
    /**
     * Serves an HTML version as a live site and names its entry's address.
     * Absent, refused, or too old to serve one, the page is shown as a static
     * preview that says which of those it is.
     */
    readonly siteOpen?: (
        artifactId: string,
        version: number,
    ) => Promise<HappyAgentArtifactSiteOpening>;
    /** Reports who the artifact and its history credit, so the people among them can be named. */
    readonly authorsSeen?: (authors: readonly (HappyAgentArtifactAuthor | null)[]) => void;
    /** The reader's clock, which decides whether the version opened on is recent enough for its diff. */
    readonly now?: () => number;
    /** The viewer shows another artifact: what is new in it is no longer news. */
    readonly artifactShown?: (artifactId: HappyAgentArtifactId) => void;
    /**
     * Where the reader's consent for an app to use memory is kept. Absent
     * where the server keeps none, and then nothing is asked.
     */
    readonly memoryAccess?: HappyAgentArtifactMemoryAccessClient;
}

const LOADING = { type: "loading" } as const;
const DELETION_IDLE: HappyAgentArtifactDeletion = { phase: "idle" };
const RENAME_CLOSED: HappyAgentArtifactRename = { phase: "closed" };
const MEMORY_ACCESS_NONE: HappyAgentArtifactMemoryAccess = { phase: "none" };

function snapshotEmpty(
    artifactId?: HappyAgentArtifactId,
    versionSelected?: number,
): HappyAgentArtifactViewerSnapshot {
    return {
        ...(artifactId === undefined ? {} : { artifactId }),
        ...(versionSelected === undefined ? {} : { versionSelected }),
        artifact: LOADING,
        versions: [],
        versionsLoading: false,
        versionsHasMore: false,
        files: [],
        content: LOADING,
        markdownView: "document",
        deletion: DELETION_IDLE,
        rename: RENAME_CLOSED,
        memoryAccess: MEMORY_ACCESS_NONE,
    };
}

function notFound(error: unknown): boolean {
    return error instanceof HappyAgentApiError && error.status === 404;
}

function base64Of(data: ArrayBuffer): string {
    const bytes = new Uint8Array(data);
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return btoa(binary);
}

/** Versions merged newest first, a newly read copy replacing the one held. */
function versionsMerge(
    held: readonly HappyAgentArtifactVersion[],
    read: readonly HappyAgentArtifactVersion[],
): readonly HappyAgentArtifactVersion[] {
    const byNumber = new Map(held.map((version) => [version.number, version]));
    for (const version of read) byNumber.set(version.number, version);
    return [...byNumber.values()].sort((left, right) => right.number - left.number);
}

/**
 * The artifact viewer: one artifact, its history, and the content of the
 * version on screen, kept live.
 *
 * Navigation opens an artifact by id; the constructor opens nothing, and the
 * first subscriber follows `artifact.*` events while the viewer is on screen.
 * Every file is addressed through a numbered version, never `latest`, so a
 * page and everything it refers to always come from the same version. A
 * numbered version never changes, so its content is read once and survives a
 * reconnect; only the artifact and its history are reconciled.
 */
export function happyAgentArtifactViewerStoreCreate(
    deps: HappyAgentArtifactViewerDeps,
): HappyAgentArtifactViewerStore & {
    /** Private input: the open artifact is not the reader's to read any more. */
    lost(): void;
    /** Private input: nothing else can say whether it still is. Lets go of it unless its own route does. */
    confirm(): void;
    /** Private input: it may be again. */
    reread(): void;
} {
    const listeners = new Set<() => void>();
    let snapshot = snapshotEmpty();
    /** Which artifact is open: what every request, grant and event is about. */
    let open: HappyAgentArtifactRef | undefined =
        deps.taskAgentId === undefined
            ? undefined
            : { kind: "taskArtifact", agentId: deps.taskAgentId };
    /** Its ID, on the routes and in the events of its own kind. */
    const openId = (): string | undefined =>
        open?.kind === "taskArtifact" ? open.agentId : open?.artifactId;
    let following: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    /** Everything read for the open artifact; aborted when another is opened. */
    let opened = new AbortController();
    /** The content read in flight, and the version number it is for. */
    let contentRead: { readonly controller: AbortController; readonly number: number } | undefined;
    /** The version number whose content is on screen. */
    let contentNumber: number | undefined;
    let versionsCursor: string | null = null;
    let inlineUrl: string | undefined;
    let deletionMutationId: string | undefined;
    /** The name being saved and the key every attempt at it reuses. */
    let renameMutationId: { readonly title: string; readonly id: string } | undefined;
    /**
     * Whether how Markdown is shown is settled for the open artifact: by the
     * first version it opened on, or by the reader picking first.
     */
    let markdownViewSettled = false;
    let disposed = false;
    /**
     * What the reader let the open app do with memory: unread, none, or
     * their grant. Read once the app runs, and again after a gap.
     */
    let memoryGrant: HappyAgentArtifactMemoryGrant | null | undefined;
    let memoryGrantReading = false;
    /** Rises with each answer the reader gives, so a read begun before it is not taken. */
    let memoryAnswers = 0;
    /** The server keeps no consent here, or it could not be read this time the artifact opened. */
    let memoryUnavailable = false;
    /** The reader answered, or took their answer back, while the artifact is open. */
    let memoryAnswered = false;
    let memorySaving = false;
    let memoryError: UserError | undefined;
    /**
     * How the artifact's picture is addressed; the viewer draws no cover. A
     * task's artifact has none: the picture is the task's own.
     */
    const links =
        deps.taskAgentId === undefined
            ? happyAgentArtifactLinksCreate(deps.client, false)
            : undefined;

    const publish = (next: Partial<HappyAgentArtifactViewerSnapshot>): void => {
        snapshot = { ...snapshot, ...next };
        for (const listener of listeners) listener();
    };

    /** Whether the version on screen is a page running as a site, where an app can reach memory. */
    const appRunning = (): boolean =>
        snapshot.artifact.type === "ready" &&
        snapshot.artifact.value.status === "active" &&
        snapshot.content.type === "html" &&
        snapshot.content.page.kind === "site";

    /** The consent as the snapshot shows it, from what is held; published only when it changed. */
    const memoryAccessPublish = (): void => {
        const content = snapshot.content;
        let next: HappyAgentArtifactMemoryAccess;
        if (!deps.memoryAccess || memoryUnavailable || !appRunning()) next = MEMORY_ACCESS_NONE;
        else if (memoryGrant === undefined) next = { phase: "loading" };
        else {
            const requested = content.type === "html" && content.memoryRequest === "write";
            next = {
                phase: "ready",
                requested,
                grant: memoryGrant,
                prompt: requested && memoryGrant === null && !memoryAnswered,
                saving: memorySaving,
                ...(memoryError ? { error: memoryError } : {}),
            };
        }
        const held = snapshot.memoryAccess;
        const same =
            held.phase === next.phase &&
            (held.phase !== "ready" ||
                (next.phase === "ready" &&
                    held.requested === next.requested &&
                    held.grant === next.grant &&
                    held.prompt === next.prompt &&
                    held.saving === next.saving &&
                    held.error === next.error));
        if (!same) publish({ memoryAccess: next });
        if (next.phase === "loading") memoryGrantLoad();
    };

    /**
     * Reads what the reader let the open app do. A grant already held stays
     * on screen while it is read again; one that cannot be read the first
     * time leaves the app asking nothing.
     */
    const memoryGrantLoad = (): void => {
        const client = deps.memoryAccess;
        const artifact = open;
        if (!client || artifact === undefined || memoryGrantReading || memoryUnavailable) return;
        memoryGrantReading = true;
        const signal = opened.signal;
        const answers = memoryAnswers;
        void happyAgentSyncRead(
            signal,
            () => client.grantRead(artifact, signal),
            (error) => {
                const status =
                    error instanceof HappyCloudRequestRefusal || error instanceof HappyAgentApiError
                        ? error.status
                        : undefined;
                if (!requestRetriable(status)) throw error;
            },
        ).then(
            (grant) => {
                if (signal.aborted) return;
                memoryGrantReading = false;
                if (answers !== memoryAnswers) return;
                memoryGrant =
                    memoryGrant !== undefined &&
                    memoryGrant !== null &&
                    grant !== null &&
                    memoryGrant.access === grant.access &&
                    memoryGrant.grantedAt === grant.grantedAt
                        ? memoryGrant
                        : grant;
                memoryAccessPublish();
            },
            () => {
                if (signal.aborted) return;
                memoryGrantReading = false;
                if (memoryGrant === undefined) memoryUnavailable = true;
                memoryAccessPublish();
            },
        );
    };

    /** Sends one answer about memory, or takes it back; the open artifact's alone. */
    const memoryAnswer = (answer: HappyAgentArtifactMemoryAccessLevel | "revoke"): void => {
        const client = deps.memoryAccess;
        const access = snapshot.memoryAccess;
        const artifact = open;
        if (disposed || !client || artifact === undefined || access.phase !== "ready") return;
        if (memorySaving) return;
        const signal = opened.signal;
        memorySaving = true;
        memoryError = undefined;
        memoryAccessPublish();
        const sent =
            answer === "revoke"
                ? client.grantRevoke(artifact).then(() => null)
                : client.grantWrite(artifact, answer);
        void sent.then(
            (grant) => {
                if (signal.aborted) return;
                memorySaving = false;
                memoryAnswers += 1;
                memoryGrant = grant;
                memoryAnswered = true;
                memoryAccessPublish();
            },
            (error: unknown) => {
                if (signal.aborted) return;
                memorySaving = false;
                memoryError = happyAgentUserError(error);
                memoryAccessPublish();
            },
        );
    };

    const inlineRelease = (): void => {
        if (inlineUrl !== undefined && typeof URL.revokeObjectURL === "function")
            URL.revokeObjectURL(inlineUrl);
        inlineUrl = undefined;
    };

    const fileLink = (
        artifactId: string,
        number: number,
        file: HappyAgentArtifactFile,
    ): HappyAgentArtifactFileLink => ({
        file,
        url: deps.client.artifactFileUrl(artifactId, number, file.path),
    });

    const fileText = async (
        artifactId: string,
        number: number,
        path: string,
        signal: AbortSignal,
    ): Promise<{ readonly data: ArrayBuffer; readonly contentType: string }> => {
        const file = await deps.client.getArtifactFile(artifactId, number, path, { signal });
        if (file === null) throw new UserError(t().desktop.artifact.fileUnreadable);
        return { data: file.data, contentType: file.contentType };
    };

    /**
     * The version before a Markdown version, to read it against. One that
     * cannot be read is left out rather than failing the version, which still
     * reads on its own.
     */
    const markdownBefore = async (
        id: string,
        artifact: HappyAgentArtifact,
        number: number,
        signal: AbortSignal,
    ): Promise<HappyAgentArtifactMarkdownBefore | undefined> => {
        if (!happyAgentArtifactMarkdownDiffOffered(artifact.type, number)) return undefined;
        const previous = number - 1;
        try {
            const version =
                snapshot.versions.find((held) => held.number === previous) ??
                happyAgentArtifactVersionProject(
                    (await deps.client.getArtifactVersion(id, previous, { signal })).version,
                );
            const { data } = await fileText(id, previous, version.entry.path, signal);
            return {
                number: previous,
                text: new TextDecoder().decode(data),
                files: new Map(
                    version.files.map((file) => [
                        file.path,
                        deps.client.artifactFileUrl(id, previous, file.path),
                    ]),
                ),
            };
        } catch {
            return undefined;
        }
    };

    /** Reads what one version shows, by the artifact's type. */
    const contentOf = async (
        of: HappyAgentArtifactRef,
        artifact: HappyAgentArtifact,
        version: HappyAgentArtifactVersion,
        signal: AbortSignal,
    ): Promise<HappyAgentArtifactContent> => {
        const id = of.kind === "artifact" ? of.artifactId : of.agentId;
        const number = version.number;
        if (happyAgentArtifactCollaborative(artifact.type))
            return { type: "collaborative", kind: artifact.type };
        // The version's own address, so a version picked from the history
        // shows what it recorded rather than the latest.
        if (version.live) return { type: "live", live: version.live };
        const entry = fileLink(id, number, version.entry);
        switch (artifact.type) {
            case "markdown": {
                const [{ data }, before] = await Promise.all([
                    fileText(id, number, version.entry.path, signal),
                    markdownBefore(id, artifact, number, signal),
                ]);
                return {
                    type: "markdown",
                    entryPath: version.entry.path,
                    text: new TextDecoder().decode(data),
                    files: new Map(
                        version.files.map((file) => [
                            file.path,
                            deps.client.artifactFileUrl(id, number, file.path),
                        ]),
                    ),
                    ...(before === undefined ? {} : { before }),
                };
            }
            case "html": {
                // The entry is read either way: what it declares decides how
                // the viewer lays the page out before it is drawn.
                const entryText = fileText(id, number, version.entry.path, signal).then(
                    ({ data }) => new TextDecoder().decode(data),
                );
                // Handled below on either path; this keeps a failure while the
                // site is being served from being reported as unhandled.
                entryText.catch(() => undefined);
                // Whatever keeps the page from running as a site, the static
                // preview is still shown, and says why it is not the page.
                let reason: HappyAgentArtifactStaticReason = { type: "no-guest" };
                if (deps.siteOpen) {
                    const opening = await deps.siteOpen(id, number).then(
                        (value) => value,
                        (error: unknown) => ({
                            type: "failed" as const,
                            error: happyAgentUserError(error),
                        }),
                    );
                    if (opening.type === "opened") {
                        // A served page whose entry cannot be read here is
                        // still the page; it is shown as one that scrolls.
                        const pageMode = await entryText.then(
                            happyAgentArtifactPageModeRead,
                            () => "page" as const,
                        );
                        const memoryRequest = await entryText.then(
                            happyAgentArtifactMemoryRequestRead,
                            () => "none" as const,
                        );
                        return {
                            type: "html",
                            entryPath: version.entry.path,
                            page: { kind: "site", url: opening.url },
                            pageMode,
                            memoryRequest,
                        };
                    }
                    reason = opening;
                }
                const text = await entryText;
                const assets = new Map<string, string>();
                const omitted: string[] = [];
                let budget = HTML_ASSETS_MAX_BYTES;
                for (const file of version.files) {
                    if (file.path === version.entry.path) continue;
                    if (file.size > HTML_ASSET_MAX_BYTES || file.size > budget) {
                        omitted.push(file.path);
                        continue;
                    }
                    budget -= file.size;
                    const asset = await fileText(id, number, file.path, signal);
                    assets.set(file.path, `data:${file.mimeType};base64,${base64Of(asset.data)}`);
                }
                return {
                    type: "html",
                    entryPath: version.entry.path,
                    page: { kind: "static", reason, text, assets, omitted },
                    pageMode: happyAgentArtifactPageModeRead(text),
                    memoryRequest: happyAgentArtifactMemoryRequestRead(text),
                };
            }
            case "image":
                return { type: "image", image: entry };
            case "image_series":
                return {
                    type: "image_series",
                    images: version.files.map((file) => fileLink(id, number, file)),
                };
            case "video":
                return { type: "video", video: entry };
            case "model":
                return {
                    type: "model",
                    model: entry,
                    files: new Map(
                        version.files.map((file) => [
                            file.path,
                            deps.client.artifactFileUrl(id, number, file.path),
                        ]),
                    ),
                };
            case "document": {
                if (
                    deps.documentInline?.(version.entry.mimeType) !== true ||
                    typeof URL.createObjectURL !== "function"
                )
                    return { type: "document", document: entry };
                const { data } = await fileText(id, number, version.entry.path, signal);
                const url = URL.createObjectURL(new Blob([data], { type: version.entry.mimeType }));
                if (signal.aborted) {
                    URL.revokeObjectURL(url);
                    return { type: "document", document: entry };
                }
                inlineRelease();
                inlineUrl = url;
                return { type: "document", document: entry, inlineUrl: url };
            }
            case "gen_ui": {
                const { data } = await fileText(id, number, HAPPY_AGENT_GEN_UI_RENDER_PATH, signal);
                return {
                    type: "gen_ui",
                    source: {
                        ...(of.kind === "artifact"
                            ? { artifactId: of.artifactId }
                            : { taskArtifactId: of.agentId }),
                        version: number,
                        // What is done on a card a task holds is told to that
                        // task's agent, whichever agent wrote the version.
                        origin: of.kind === "taskArtifact" || version.createdBy.kind === "agent",
                        originAgentId:
                            of.kind === "taskArtifact"
                                ? of.agentId
                                : version.createdBy.kind === "agent"
                                  ? version.createdBy.agentId
                                  : null,
                        ...(version.createdBy.kind === "agent" &&
                        version.createdBy.reviewedBaseRevision !== undefined
                            ? { reviewedBaseRevision: version.createdBy.reviewedBaseRevision }
                            : {}),
                    },
                    render: new TextDecoder().decode(data),
                    files: new Map(
                        version.files.map((file) => [
                            file.path,
                            deps.client.artifactFileUrl(id, number, file.path),
                        ]),
                    ),
                };
            }
            case "unknown":
                return { type: "files" };
        }
    };

    /**
     * The view the viewer opens on, from the first version it shows. A version
     * whose text is the same as the one before it — a new title, say — has
     * nothing to show as a diff, so it opens on the document.
     */
    const markdownViewDefault = (
        artifact: HappyAgentArtifact,
        version: HappyAgentArtifactVersion,
        content: HappyAgentArtifactContent,
    ): HappyAgentArtifactMarkdownView => {
        if (content.type !== "markdown" || content.before === undefined) return "document";
        if (content.before.text === content.text) return "document";
        return happyAgentArtifactMarkdownViewDefault({
            type: artifact.type,
            number: version.number,
            createdAt: version.createdAt,
            now: (deps.now ?? Date.now)(),
        });
    };

    /**
     * Shows the version the reader picked, or the latest. Content of a numbered
     * version never changes, so a version already on screen is not read again.
     */
    const contentLoad = (): void => {
        const state = snapshot.artifact;
        const of = open;
        const id = openId();
        if (state.type !== "ready" || of === undefined || id === undefined) return;
        const artifact = state.value;
        if (artifact.status === "deleted") {
            contentRead?.controller.abort();
            contentRead = undefined;
            return;
        }
        const number = snapshot.versionSelected ?? artifact.latestVersion;
        if (contentNumber === number && snapshot.content.type !== "error") return;
        if (contentRead?.number === number) return;
        contentRead?.controller.abort();
        const controller = new AbortController();
        contentRead = { controller, number };
        const signal = AbortSignal.any([opened.signal, controller.signal]);
        if (contentNumber !== number) {
            // Off the screen now, so going back to it reads it again.
            contentNumber = undefined;
            publish({ content: LOADING });
        }
        void (async () => {
            const held = snapshot.versions.find((version) => version.number === number);
            const version =
                held ??
                happyAgentArtifactVersionProject(
                    (await deps.client.getArtifactVersion(id, number, { signal })).version,
                );
            if (signal.aborted) return;
            publish({
                version,
                files: version.live ? [] : version.files.map((file) => fileLink(id, number, file)),
            });
            const content = await contentOf(of, artifact, version, signal);
            if (signal.aborted) return;
            contentNumber = number;
            // Decided once, as the viewer opens, and never again while it stays
            // open: the reader may be looking at it.
            const markdownView = markdownViewSettled
                ? snapshot.markdownView
                : markdownViewDefault(artifact, version, content);
            markdownViewSettled = true;
            publish({ content, markdownView });
            memoryAccessPublish();
        })()
            .catch((error: unknown) => {
                if (signal.aborted) return;
                publish({ content: { type: "error", error: happyAgentUserError(error) } });
                accessCheck(error);
            })
            .finally(() => {
                if (contentRead?.controller === controller) contentRead = undefined;
            });
    };

    /** Reads the newest page of the history, keeping older pages already read. */
    const versionsLoad = (artifactId: string): void => {
        const signal = opened.signal;
        publish({ versionsLoading: true });
        void deps.client
            .listArtifactVersions(artifactId, { limit: VERSION_PAGE_LIMIT }, { signal })
            .then(
                (response) => {
                    if (signal.aborted) return;
                    if (snapshot.versions.length === 0) versionsCursor = response.nextPageCursor;
                    const read = response.versions.map(happyAgentArtifactVersionProject);
                    deps.authorsSeen?.(read.map((version) => version.createdBy));
                    publish({
                        versions: versionsMerge(snapshot.versions, read),
                        versionsLoading: false,
                        versionsHasMore: versionsCursor !== null,
                    });
                },
                (error: unknown) => {
                    // A deleted artifact serves no history, and a failed read is
                    // retried by the next reconcile; the viewer still shows the
                    // version it can read.
                    if (signal.aborted) return;
                    publish({ versionsLoading: false });
                    accessCheck(error);
                },
            );
    };

    const artifactAdopt = (artifact: HappyAgentArtifact): void => {
        const held = snapshot.artifact.type === "ready" ? snapshot.artifact.value : undefined;
        if (held && happyAgentArtifactVersionNewer(held.version, artifact.version)) return;
        deps.authorsSeen?.(happyAgentArtifactAuthors([artifact]));
        // A version named on opening that turns out to be the latest is the
        // latest, and follows it from here like any other.
        if (held === undefined && snapshot.versionSelected === artifact.latestVersion) {
            const { versionSelected: _selected, ...rest } = snapshot;
            snapshot = rest;
        }
        publish({
            artifact: { type: "ready", value: artifact },
        });
    };

    /** Nothing of the open artifact is held, asked for or answered any more. */
    const forget = (): void => {
        opened.abort();
        opened = new AbortController();
        contentRead = undefined;
        contentNumber = undefined;
        versionsCursor = null;
        deletionMutationId = undefined;
        markdownViewSettled = false;
        memoryGrant = undefined;
        memoryGrantReading = false;
        memoryUnavailable = false;
        memoryAnswered = false;
        memorySaving = false;
        memoryError = undefined;
        inlineRelease();
    };

    /**
     * The server has no such artifact for this reader. A catalog one is said
     * to be missing. A task's was theirs to read until now and no longer is,
     * so everything read of it goes with it.
     */
    const missing = (): void => {
        if (open?.kind !== "taskArtifact") {
            publish({ artifact: { type: "missing" } });
            return;
        }
        forget();
        snapshot = { ...snapshotEmpty(), artifact: { type: "missing" } };
        for (const listener of listeners) listener();
        deps.gone?.();
    };

    /** A version or file of a task's artifact was not there: asks whether the artifact still is. */
    const accessCheck = (error: unknown): void => {
        const id = openId();
        if (open?.kind !== "taskArtifact" || id === undefined || !notFound(error)) return;
        const signal = opened.signal;
        deps.client.getArtifact(id, { signal }).catch((refusal: unknown) => {
            if (!signal.aborted && notFound(refusal)) missing();
        });
    };

    /** Reads the open artifact and its history again; its content only if the version moved. */
    const reconcile = (): void => {
        const artifactId = openId();
        if (artifactId === undefined || following === undefined) return;
        const signal = opened.signal;
        void deps.client.getArtifact(artifactId, { signal }).then(
            (response) => {
                if (signal.aborted) return;
                artifactAdopt(happyAgentArtifactProject(response.artifact, links));
                if (
                    snapshot.artifact.type === "ready" &&
                    snapshot.artifact.value.status === "active"
                )
                    versionsLoad(artifactId);
                contentLoad();
                // The reader may have answered elsewhere meanwhile.
                memoryAccessPublish();
                if (appRunning()) memoryGrantLoad();
            },
            (error: unknown) => {
                if (signal.aborted) return;
                if (notFound(error)) {
                    missing();
                    return;
                }
                if (snapshot.artifact.type !== "ready")
                    publish({ artifact: { type: "error", error: happyAgentUserError(error) } });
            },
        );
    };

    const eventApply = (event: HappyAgentArtifactEvent): void => {
        const artifactId = openId();
        if (artifactId === undefined) return;
        if (event.type === "created") {
            if (event.artifact.id !== artifactId || snapshot.artifact.type === "ready") return;
            artifactAdopt(event.artifact);
            versionsLoad(artifactId);
            contentLoad();
            return;
        }
        if (event.artifactId !== artifactId || snapshot.artifact.type !== "ready") return;
        const held = snapshot.artifact.value;
        if (
            held.version === event.version ||
            happyAgentArtifactVersionNewer(held.version, event.version)
        )
            return;
        if (held.version !== event.previousVersion) {
            reconcile();
            return;
        }
        artifactAdopt(happyAgentArtifactEventApply(held, event));
        if (event.type === "updated") versionsLoad(artifactId);
        contentLoad();
    };

    const start = (): void => {
        if (disposed || following || listeners.size === 0) return;
        const active = new AbortController();
        following = active;
        let failed = false;
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: [...HAPPY_AGENT_ARTIFACT_EVENT_TYPES],
            })) {
                if (input.kind === "error") {
                    failed = true;
                    continue;
                }
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    (input.kind === "update" && input.update.kind === "connected" && failed)
                ) {
                    failed = false;
                    reconcile();
                    continue;
                }
                if (input.kind !== "update" || input.update.kind !== "event") continue;
                const event = happyAgentArtifactEventProject(input.update.event, links);
                if (event !== undefined) eventApply(event);
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (following === active) following = undefined;
                if (!active.signal.aborted && !disposed && listeners.size > 0)
                    retry = setTimeout(start, 1_000);
            });
    };

    const stop = (): void => {
        following?.abort();
        following = undefined;
        if (retry) clearTimeout(retry);
        retry = undefined;
    };

    const deletionFailure = (error: unknown): UserError => {
        if (error instanceof HappyAgentApiError && error.status === 409)
            return new UserError(t().desktop.artifact.changedWhileDeciding, "conflict", error);
        return happyAgentUserError(error);
    };

    const versionSelect = (number: number): void => {
        if (disposed || snapshot.artifact.type !== "ready") return;
        const latest = snapshot.artifact.value.latestVersion;
        const next = number === latest ? undefined : number;
        if (next === snapshot.versionSelected) return;
        const { versionSelected: _selected, ...rest } = snapshot;
        snapshot = next === undefined ? rest : { ...rest, versionSelected: next };
        for (const listener of listeners) listener();
        contentLoad();
    };

    const markdownViewSelect = (view: HappyAgentArtifactMarkdownView): void => {
        if (disposed || open === undefined) return;
        markdownViewSettled = true;
        if (view !== snapshot.markdownView) publish({ markdownView: view });
    };

    return {
        lost() {
            if (!disposed && openId() !== undefined && snapshot.artifact.type !== "missing")
                missing();
        },
        confirm() {
            const id = openId();
            if (disposed || id === undefined || snapshot.artifact.type === "missing") return;
            const signal = opened.signal;
            deps.client.getArtifact(id, { signal }).catch(() => {
                if (!signal.aborted) missing();
            });
        },
        reread() {
            if (!disposed) reconcile();
        },
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        artifactOpen(artifactId, version) {
            if (disposed || deps.taskAgentId !== undefined) return;
            if (artifactId === snapshot.artifactId) {
                if (version !== undefined && artifactId !== undefined) versionSelect(version);
                return;
            }
            forget();
            open = artifactId === undefined ? undefined : { kind: "artifact", artifactId };
            snapshot = snapshotEmpty(artifactId, version);
            for (const listener of listeners) listener();
            reconcile();
            if (artifactId !== undefined) deps.artifactShown?.(artifactId);
        },
        versionSelect,
        markdownViewSelect,
        versionsNextLoad() {
            const artifactId = openId();
            if (
                disposed ||
                artifactId === undefined ||
                versionsCursor === null ||
                snapshot.versionsLoading
            )
                return;
            const signal = opened.signal;
            const pageCursor = versionsCursor;
            publish({ versionsLoading: true });
            void deps.client
                .listArtifactVersions(
                    artifactId,
                    { limit: VERSION_PAGE_LIMIT, pageCursor },
                    { signal },
                )
                .then(
                    (response) => {
                        if (signal.aborted) return;
                        versionsCursor = response.nextPageCursor;
                        const read = response.versions.map(happyAgentArtifactVersionProject);
                        deps.authorsSeen?.(read.map((version) => version.createdBy));
                        publish({
                            versions: versionsMerge(snapshot.versions, read),
                            versionsLoading: false,
                            versionsHasMore: versionsCursor !== null,
                        });
                    },
                    () => {
                        if (!signal.aborted) publish({ versionsLoading: false });
                    },
                );
        },
        deletionRequest() {
            if (
                disposed ||
                deps.client.deleteArtifact === undefined ||
                snapshot.artifact.type !== "ready" ||
                snapshot.artifact.value.status !== "active" ||
                snapshot.deletion.phase !== "idle"
            )
                return;
            deletionMutationId = globalThis.crypto.randomUUID();
            publish({ deletion: { phase: "confirming" } });
        },
        deletionCancel() {
            if (disposed || snapshot.deletion.phase === "pending") return;
            deletionMutationId = undefined;
            publish({ deletion: DELETION_IDLE });
        },
        deletionConfirm() {
            if (
                disposed ||
                snapshot.artifact.type !== "ready" ||
                (snapshot.deletion.phase !== "confirming" && snapshot.deletion.phase !== "failed")
            )
                return;
            const { client } = deps;
            if (client.deleteArtifact === undefined) return;
            const artifact = snapshot.artifact.value;
            const mutationId = (deletionMutationId ??= globalThis.crypto.randomUUID());
            const signal = opened.signal;
            publish({ deletion: { phase: "pending" } });
            void client
                .deleteArtifact(artifact.id, { ifMatch: artifact.version, mutationId, signal })
                .then(
                    (response) => {
                        if (signal.aborted) return;
                        deletionMutationId = undefined;
                        artifactAdopt(happyAgentArtifactProject(response.artifact, links));
                        publish({ deletion: DELETION_IDLE });
                        contentLoad();
                    },
                    (error: unknown) => {
                        if (signal.aborted) return;
                        publish({ deletion: { phase: "failed", error: deletionFailure(error) } });
                        // A conflict means the artifact moved on; show the version
                        // the deletion would now have to name. Deleting that one is
                        // a new decision, so it is a new mutation rather than a
                        // retry of the refused one.
                        if (error instanceof HappyAgentApiError && error.status === 409) {
                            deletionMutationId = undefined;
                            reconcile();
                        }
                    },
                );
        },
        renameOpen() {
            if (
                disposed ||
                deps.client.updateArtifact === undefined ||
                snapshot.artifact.type !== "ready" ||
                snapshot.artifact.value.status !== "active" ||
                !happyAgentArtifactCollaborative(snapshot.artifact.value.type) ||
                snapshot.rename.phase !== "closed"
            )
                return;
            renameMutationId = undefined;
            publish({ rename: { phase: "editing" } });
        },
        renameCancel() {
            if (disposed || snapshot.rename.phase === "pending") return;
            renameMutationId = undefined;
            publish({ rename: RENAME_CLOSED });
        },
        renameSubmit(title) {
            const name = title.trim();
            if (
                disposed ||
                name.length === 0 ||
                snapshot.artifact.type !== "ready" ||
                (snapshot.rename.phase !== "editing" && snapshot.rename.phase !== "failed")
            )
                return;
            const { client } = deps;
            if (client.updateArtifact === undefined) return;
            const artifact = snapshot.artifact.value;
            if (name === artifact.title) {
                publish({ rename: RENAME_CLOSED });
                return;
            }
            // One key for every attempt at this name, so a retry renames once.
            const key = renameMutationId?.title === name ? renameMutationId.id : undefined;
            const mutationId = key ?? globalThis.crypto.randomUUID();
            renameMutationId = { title: name, id: mutationId };
            const signal = opened.signal;
            publish({ rename: { phase: "pending" } });
            void client
                .updateArtifact(
                    artifact.id,
                    { title: name, mutationId },
                    { ifMatch: artifact.version, signal },
                )
                .then(
                    (response) => {
                        if (signal.aborted) return;
                        renameMutationId = undefined;
                        artifactAdopt(happyAgentArtifactProject(response.artifact, links));
                        publish({ rename: RENAME_CLOSED });
                    },
                    (error: unknown) => {
                        if (signal.aborted) return;
                        const conflict =
                            error instanceof HappyAgentApiError && error.status === 409;
                        publish({
                            rename: {
                                phase: "failed",
                                error: conflict
                                    ? new UserError(
                                          t().desktop.artifact.renameConflict,
                                          "conflict",
                                          error,
                                      )
                                    : happyAgentUserError(error),
                            },
                        });
                        // The artifact moved on: naming it again is a new decision.
                        if (conflict) {
                            renameMutationId = undefined;
                            reconcile();
                        }
                    },
                );
        },
        memoryAccessAllow() {
            memoryAnswer("write");
        },
        memoryAccessDecline() {
            memoryAnswer("read");
        },
        memoryAccessRevoke() {
            memoryAnswer("revoke");
        },
        memoryAccessErrorDismiss() {
            if (disposed || memoryError === undefined) return;
            memoryError = undefined;
            memoryAccessPublish();
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            opened.abort();
            stop();
            inlineRelease();
            listeners.clear();
        },
    };
}
