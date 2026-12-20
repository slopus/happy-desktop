import { HappyAgentApiError, type Artifact, type HappyAgentClient } from "happy-desktop-client";
import type { HappyAgentArtifactHistoryReads } from "./artifactHistoryRead.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import {
    HAPPY_AGENT_ARTIFACT_EVENT_TYPES,
    happyAgentArtifactEventProject,
} from "./artifactCatalog.js";
import {
    happyAgentArtifactPageModeRead,
    type HappyAgentArtifactPageMode,
} from "./artifactPageMode.js";
import {
    happyAgentArtifactCoverProject,
    happyAgentArtifactLinksCreate,
    happyAgentArtifactThumbnailProject,
    happyAgentArtifactThumbnailSame,
    happyAgentArtifactTypeProject,
    happyAgentArtifactVersionProject,
} from "./artifactProject.js";
import type {
    HappyAgentArtifactId,
    HappyAgentArtifactLive,
    HappyAgentArtifactThumbnail,
    HappyAgentArtifactType,
} from "./artifactTypes.js";

/** An artifact a transcript names, as it is now. */
export type HappyAgentInlineArtifact =
    | {
          readonly type: "ready";
          readonly title: string;
          readonly status: "active" | "deleted";
          readonly artifactType: HappyAgentArtifactType;
          readonly latestVersion: number;
          /**
           * What an HTML artifact's latest entry declares itself, so its row
           * can say it is an app before it draws anything.
           */
          readonly pageMode?: HappyAgentArtifactPageMode;
          /** Present for a live artifact, whose page is this address instead of its files. */
          readonly live?: HappyAgentArtifactLive;
          /**
           * The picture its card leads with: its cover, else an image or
           * video's own preview; `null` for none, and the card is its title.
           */
          readonly thumbnail: HappyAgentArtifactThumbnail | null;
          /**
           * A 3D model's entry, which its card draws live in place of a
           * picture: present for a `model` artifact with no cover.
           */
          readonly model?: HappyAgentInlineArtifactModel;
      }
    /** No artifact has this id here, or this reader cannot see it. */
    | { readonly type: "missing" };

/** The file a model artifact's card draws: its latest version's entry, where it is read from. */
export interface HappyAgentInlineArtifactModel {
    readonly url: string;
    readonly path: string;
    readonly mimeType: string;
}

/** Every artifact asked for and read so far, by id; an absent one is still being read. */
export type HappyAgentInlineArtifactsSnapshot = ReadonlyMap<
    HappyAgentArtifactId,
    HappyAgentInlineArtifact
>;

/**
 * The artifacts a transcript names, each at its latest version.
 *
 * A call that creates an artifact, or takes one up to edit, asks the chat to
 * follow it: the agent writes the artifact's files after that call, so every
 * version that matters comes later. This reads each such artifact once and
 * keeps its latest version, title, picture, and what an HTML artifact declares
 * itself current from the `artifact.*` events. An update's event does not
 * carry the new version's cover or preview, so an artifact that may have one
 * is read again for it.
 *
 * `request` only records what is wanted and starts reads; it never publishes in
 * its own call, so a surface may ask while it renders. Reads run only while the
 * store has a subscriber, and a reconnect reads every artifact held again.
 */
export interface HappyAgentInlineArtifactsStore {
    get(): HappyAgentInlineArtifactsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Owner input: the artifacts the visible transcript names. */
    request(artifactIds: readonly HappyAgentArtifactId[]): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentInlineArtifactsDeps {
    readonly client: Pick<
        HappyAgentClient,
        | "getArtifact"
        | "getArtifactVersion"
        | "getArtifactFile"
        | "artifactFileUrl"
        | "artifactPreviewUrl"
        | "endpoint"
    >;
    readonly sync: HappyAgentSync;
    /** The artifacts transcript reads carried, held as read without asking again. */
    readonly historyArtifacts?: HappyAgentArtifactHistoryReads;
}

function notFound(error: unknown): boolean {
    return (
        error instanceof HappyAgentApiError &&
        (error.status === 404 || error.status === 403 || error.status === 400)
    );
}

type Ready = Extract<HappyAgentInlineArtifact, { type: "ready" }>;

function readyEqual(left: Ready, right: Ready): boolean {
    return (
        left.title === right.title &&
        left.status === right.status &&
        left.artifactType === right.artifactType &&
        left.latestVersion === right.latestVersion &&
        left.pageMode === right.pageMode &&
        left.live?.url === right.live?.url &&
        left.live?.networkId === right.live?.networkId &&
        left.model?.url === right.model?.url &&
        happyAgentArtifactThumbnailSame(left.thumbnail, right.thumbnail)
    );
}

const EMPTY: HappyAgentInlineArtifactsSnapshot = new Map();

export function happyAgentInlineArtifactsStoreCreate(
    deps: HappyAgentInlineArtifactsDeps,
): HappyAgentInlineArtifactsStore {
    const listeners = new Set<() => void>();
    let snapshot = EMPTY;
    const wanted = new Set<HappyAgentArtifactId>();
    const reading = new Set<HappyAgentArtifactId>();
    /** Artifacts changed while being read, read once more when that read ends. */
    const stale = new Set<HappyAgentArtifactId>();
    /** How an artifact's pictures are addressed; covers where the daemon has them. */
    const links = () =>
        happyAgentArtifactLinksCreate(
            deps.client,
            happyAgentHealthCapability(deps.sync.health(), "artifactCovers"),
        );
    /**
     * What each HTML version's entry declares, as `<id>:<version>`. A version
     * never changes, so each is read once; one that could not be read is
     * forgotten and read again the next time it is asked for.
     */
    const pageModes = new Map<string, Promise<HappyAgentArtifactPageMode>>();
    let following: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    const publish = (next: HappyAgentInlineArtifactsSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const artifactSet = (artifactId: HappyAgentArtifactId, artifact: HappyAgentInlineArtifact) => {
        const held = snapshot.get(artifactId);
        if (
            held !== undefined &&
            (held.type === "missing"
                ? artifact.type === "missing"
                : artifact.type === "ready" && readyEqual(held, artifact))
        )
            return;
        const next = new Map(snapshot);
        next.set(artifactId, artifact);
        publish(next);
    };
    /**
     * What one version of an HTML artifact declares; a page when it cannot be
     * read. A read cut short by `signal` rejects, and is read again next time.
     */
    const pageModeOf = (
        artifactId: HappyAgentArtifactId,
        version: number,
        signal: AbortSignal,
    ): Promise<HappyAgentArtifactPageMode> => {
        const key = `${artifactId}:${String(version)}`;
        const held = pageModes.get(key);
        if (held) return held;
        const read = (async (): Promise<HappyAgentArtifactPageMode> => {
            const manifest = happyAgentArtifactVersionProject(
                (await deps.client.getArtifactVersion(artifactId, version, { signal })).version,
            );
            const entry = await deps.client.getArtifactFile(
                artifactId,
                version,
                manifest.entry.path,
                { signal },
            );
            if (entry === null) throw new Error("The artifact file could not be read.");
            return happyAgentArtifactPageModeRead(new TextDecoder().decode(entry.data));
        })().catch((error: unknown) => {
            pageModes.delete(key);
            if (signal.aborted) throw error;
            return "page" as const;
        });
        pageModes.set(key, read);
        return read;
    };
    /**
     * Follows what the latest version of an HTML artifact declares. The mode
     * held stays until the new version's is read.
     */
    const pageModeEnsure = (artifactId: HappyAgentArtifactId, signal: AbortSignal): void => {
        const held = snapshot.get(artifactId);
        if (held?.type !== "ready" || held.artifactType !== "html" || held.live !== undefined)
            return;
        const version = held.latestVersion;
        pageModeOf(artifactId, version, signal).then(
            (pageMode) => {
                if (signal.aborted) return;
                const current = snapshot.get(artifactId);
                if (current?.type !== "ready" || current.latestVersion !== version) return;
                artifactSet(artifactId, { ...current, pageMode });
            },
            () => undefined,
        );
    };
    const readyOf = (
        artifact: Artifact,
        pageMode: HappyAgentArtifactPageMode | undefined,
    ): Ready => {
        const pictures = links();
        const cover = pictures.covers ? happyAgentArtifactCoverProject(artifact, pictures) : null;
        const thumbnail = happyAgentArtifactThumbnailProject(artifact, cover, pictures);
        return {
            type: "ready",
            title: artifact.title,
            status: artifact.status,
            artifactType: happyAgentArtifactTypeProject(artifact.type),
            latestVersion: artifact.latestVersion,
            ...(artifact.live ? { live: artifact.live } : {}),
            ...(pageMode === undefined ? {} : { pageMode }),
            thumbnail,
            ...(artifact.type === "model" && thumbnail === null
                ? {
                      model: {
                          url: pictures.file(
                              artifact.id as HappyAgentArtifactId,
                              artifact.latestVersion,
                              artifact.entry.path,
                          ),
                          path: artifact.entry.path,
                          mimeType: artifact.entry.mimeType,
                      },
                  }
                : {}),
        };
    };
    /**
     * Holds what a transcript read carried, keeping an HTML artifact's mode
     * while its version is the one held. Not asked for, so not read again on
     * a reconnect: the transcript's next read carries it again.
     */
    const historySet = (
        artifacts: Iterable<Artifact>,
        next: Map<HappyAgentArtifactId, HappyAgentInlineArtifact>,
    ): boolean => {
        let changed = false;
        for (const artifact of artifacts) {
            const artifactId = artifact.id as HappyAgentArtifactId;
            const held = next.get(artifactId);
            const pageMode =
                held?.type === "ready" && held.latestVersion === artifact.latestVersion
                    ? held.pageMode
                    : undefined;
            const ready = readyOf(artifact, pageMode);
            if (held?.type === "ready" && readyEqual(held, ready)) continue;
            next.set(artifactId, ready);
            changed = true;
        }
        return changed;
    };
    const historyPageModesEnsure = (artifacts: Iterable<Artifact>): void => {
        if (!following) return;
        for (const artifact of artifacts)
            pageModeEnsure(artifact.id as HappyAgentArtifactId, following.signal);
    };
    const artifactRead = (artifactId: HappyAgentArtifactId, signal: AbortSignal): void => {
        if (reading.has(artifactId)) {
            stale.add(artifactId);
            return;
        }
        reading.add(artifactId);
        void happyAgentSyncRead(
            signal,
            async () => {
                const artifact = await deps.client.getArtifact(artifactId, { signal }).then(
                    (response) => response.artifact,
                    (error: unknown) => {
                        if (notFound(error)) return undefined;
                        throw error;
                    },
                );
                if (artifact === undefined) return undefined;
                // An HTML artifact's row is drawn once what its entry declares
                // is known, so an app never starts out as a page.
                const pageMode =
                    happyAgentArtifactTypeProject(artifact.type) === "html" && !artifact.live
                        ? await pageModeOf(artifactId, artifact.latestVersion, signal)
                        : undefined;
                return { artifact, pageMode };
            },
            () => undefined,
        )
            .then((read) => {
                if (signal.aborted) return;
                if (read === undefined) {
                    artifactSet(artifactId, { type: "missing" });
                    return;
                }
                const { artifact, pageMode } = read;
                artifactSet(artifactId, readyOf(artifact, pageMode));
                pageModeEnsure(artifactId, signal);
            })
            .catch(() => undefined)
            .finally(() => {
                reading.delete(artifactId);
                if (stale.delete(artifactId) && !signal.aborted) artifactRead(artifactId, signal);
            });
    };
    const reconcile = (signal: AbortSignal): void => {
        for (const artifactId of wanted) artifactRead(artifactId, signal);
        for (const artifactId of snapshot.keys())
            if (!wanted.has(artifactId)) pageModeEnsure(artifactId, signal);
    };
    /* What reads before this store carried, then each read as it lands, in its
       transcript's own task. */
    const history = deps.historyArtifacts;
    if (history) {
        const seeded = new Map(snapshot);
        if (historySet(history.held(), seeded)) snapshot = seeded;
    }
    const historyUnsubscribe = history?.subscribe((artifacts) => {
        if (disposed) return;
        const next = new Map(snapshot);
        if (historySet(artifacts, next)) publish(next);
        historyPageModesEnsure(artifacts);
    });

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
                    reconcile(active.signal);
                    continue;
                }
                if (input.kind !== "update" || input.update.kind !== "event") continue;
                const raw = input.update.event;
                const event = happyAgentArtifactEventProject(raw);
                if (event === undefined || event.type === "created") continue;
                const held = snapshot.get(event.artifactId);
                // An event about an artifact not read yet is answered by the
                // read already in flight for it.
                if (held?.type !== "ready") continue;
                if (event.type === "deleted") {
                    artifactSet(event.artifactId, { ...held, status: "deleted" });
                    continue;
                }
                const changes = raw.type === "artifact.updated" ? raw.payload.changes : undefined;
                const live = changes?.live === undefined ? held.live : (changes.live ?? undefined);
                artifactSet(event.artifactId, {
                    type: "ready",
                    title: event.changes.title,
                    status: held.status,
                    artifactType: held.artifactType,
                    latestVersion: event.changes.latestVersion,
                    ...(live === undefined ? {} : { live }),
                    ...(held.pageMode === undefined || live !== undefined
                        ? {}
                        : { pageMode: held.pageMode }),
                    // The picture held stays until the new version's is read.
                    thumbnail: held.thumbnail,
                    ...(held.model === undefined ? {} : { model: held.model }),
                });
                pageModeEnsure(event.artifactId, active.signal);
                if (
                    event.type === "updated" &&
                    (links().covers ||
                        held.artifactType === "image" ||
                        held.artifactType === "image_series" ||
                        held.artifactType === "video" ||
                        held.artifactType === "model")
                )
                    artifactRead(event.artifactId, active.signal);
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
        reading.clear();
        stale.clear();
        if (retry) clearTimeout(retry);
        retry = undefined;
    };

    return {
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
        request(artifactIds) {
            if (disposed) return;
            for (const artifactId of artifactIds) {
                if (wanted.has(artifactId)) continue;
                wanted.add(artifactId);
                if (following) artifactRead(artifactId, following.signal);
            }
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            historyUnsubscribe?.();
            stop();
            pageModes.clear();
            listeners.clear();
        },
    };
}
