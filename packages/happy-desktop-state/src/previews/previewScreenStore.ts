import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { UserError } from "../types.js";
import { happyAgentPreviewClosedRefusal, type HappyAgentPreviewsApi } from "./previewRead.js";
import type {
    HappyAgentPreviewId,
    HappyAgentPreviewReadSnapshot,
    HappyPreviewScreenMedia,
    HappyPreviewScreenMediaHandlers,
    HappyPreviewScreenMediaOpen,
    HappyPreviewScreenSnapshot,
    HappyPreviewScreenStore,
    HappyPreviewViewerSession,
} from "./previewTypes.js";

/** How long before a viewer session expires it is renewed. */
export const HAPPY_PREVIEW_VIEWER_RENEW_LEAD_MS = 2 * 60_000;
/** The soonest a renewal is asked for, whatever the expiry says. */
const RENEW_MIN_MS = 5_000;
/** How long after a refused relay or a failed renewal it is asked again, doubling to the most. */
const RETRY_MIN_MS = 2_000;
const RETRY_MAX_MS = 30_000;
/**
 * How long the viewer stays after its last subscriber left. A tab moved
 * between panes unmounts and mounts again at once; it keeps its stream.
 */
const LEAVE_GRACE_MS = 1_500;

const noop = () => undefined;

/** One joined viewer: its session, its media once open, and what ends them. */
interface Joined {
    readonly controller: AbortController;
    session?: HappyPreviewViewerSession;
    media?: HappyPreviewScreenMedia;
    renewTimer?: ReturnType<typeof setTimeout>;
    retryMs: number;
}

/**
 * One screen preview's viewer. The first subscriber joins (a viewer session
 * from the server, then the media through `mediaOpen`), the session is
 * renewed ahead of its expiry for as long as anyone watches, and the viewer
 * leaves shortly after the last subscriber does or at once when the preview
 * closes. The person's choices (control, sound, the overlay) outlive a
 * rejoin.
 */
export function previewScreenStoreCreate(deps: {
    readonly api: HappyAgentPreviewsApi;
    readonly previewId: HappyAgentPreviewId;
    /** The preview followed by id, which says when it closes. */
    readonly preview: {
        get(): HappyAgentPreviewReadSnapshot;
        subscribe(listener: () => void): () => void;
    };
    readonly mediaOpen: HappyPreviewScreenMediaOpen;
    readonly now?: () => number;
}): HappyPreviewScreenStore & { [Symbol.dispose](): void } {
    const { api, previewId } = deps;
    const now = deps.now ?? Date.now;
    const listeners = new Set<() => void>();
    let snapshot: HappyPreviewScreenSnapshot = {
        phase: "joining",
        error: null,
        controlAllowed: false,
        controlEnabled: true,
        audioMuted: false,
        statsShown: false,
        stats: null,
        pointerCaptured: false,
        pointerLocked: false,
    };
    let joined: Joined | undefined;
    let previewUnsubscribe: (() => void) | undefined;
    let leaveTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    const publish = (next: Partial<HappyPreviewScreenSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            (Object.keys(merged) as (keyof HappyPreviewScreenSnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    const leave = (): void => {
        const current = joined;
        joined = undefined;
        if (!current) return;
        clearTimeout(current.renewTimer);
        current.controller.abort();
        current.media?.close();
    };

    const closedNow = (): boolean => {
        const read = deps.preview.get();
        return read.type === "missing" || (read.type === "ready" && read.value.state === "closed");
    };
    const closed = (): void => {
        leave();
        publish({ phase: "closed", error: null, stats: null, pointerLocked: false });
    };

    /** Asks for a renewed session after `delay`, for as long as this viewer stays joined. */
    const renewAfter = (delay: number): void => {
        const current = joined;
        if (!current?.session) return;
        clearTimeout(current.renewTimer);
        current.renewTimer = setTimeout(() => {
            const session = current.session;
            if (joined !== current || !session) return;
            api.viewerRenew(previewId, session.viewerId, current.controller.signal).then(
                (renewed) => {
                    if (joined !== current) return;
                    current.session = renewed;
                    current.retryMs = RETRY_MIN_MS;
                    current.media?.relayUpdate(renewed.relay);
                    renewScheduled();
                },
                (error: unknown) => {
                    if (joined !== current) return;
                    if (happyAgentPreviewClosedRefusal(error)) {
                        closed();
                        return;
                    }
                    // A session past its expiry is off the host's list: join anew.
                    if (now() >= session.expiresAt) {
                        rejoin();
                        return;
                    }
                    const wait = current.retryMs;
                    current.retryMs = Math.min(RETRY_MAX_MS, current.retryMs * 2);
                    renewAfter(wait);
                },
            );
        }, delay);
    };
    const renewScheduled = (): void => {
        const session = joined?.session;
        if (!session) return;
        renewAfter(
            Math.max(RENEW_MIN_MS, session.expiresAt - HAPPY_PREVIEW_VIEWER_RENEW_LEAD_MS - now()),
        );
    };

    const handlersOf = (current: Joined): HappyPreviewScreenMediaHandlers => ({
        statusUpdated(status) {
            if (joined !== current) return;
            if (status === "live") current.retryMs = RETRY_MIN_MS;
            publish({ phase: status, error: status === "live" ? null : snapshot.error });
        },
        relayRefused(error) {
            if (joined !== current) return;
            publish({ phase: "reconnecting", error });
            // A fresh credential is what dials the relay again.
            const wait = current.retryMs;
            current.retryMs = Math.min(RETRY_MAX_MS, current.retryMs * 2);
            renewAfter(wait);
        },
        failed(error) {
            if (joined !== current) return;
            leave();
            publish({ phase: "failed", error, stats: null, pointerLocked: false });
        },
        statsUpdated(stats) {
            if (joined !== current || !snapshot.statsShown) return;
            publish({ stats });
        },
        pointerCapturedUpdated(captured) {
            if (joined === current) publish({ pointerCaptured: captured });
        },
        pointerLockedUpdated(locked) {
            if (joined === current) publish({ pointerLocked: locked });
        },
    });

    const join = (): void => {
        if (joined || disposed) return;
        if (closedNow()) {
            closed();
            return;
        }
        const current: Joined = {
            controller: new AbortController(),
            retryMs: RETRY_MIN_MS,
        };
        joined = current;
        publish({ phase: "joining", error: null, stats: null });
        const signal = current.controller.signal;
        void (async () => {
            try {
                const session = await api.viewerCreate(previewId, signal);
                if (joined !== current) return;
                current.session = session;
                publish({
                    phase: "connecting",
                    controlAllowed: session.control !== null,
                });
                renewScheduled();
                const media = await deps.mediaOpen(session, handlersOf(current), signal);
                if (joined !== current) {
                    media.close();
                    return;
                }
                current.media = media;
                media.controlUpdate(snapshot.controlEnabled && session.control !== null);
                media.audioMutedUpdate(snapshot.audioMuted);
                media.statsUpdate(snapshot.statsShown);
            } catch (error) {
                if (joined !== current || signal.aborted) return;
                if (happyAgentPreviewClosedRefusal(error)) {
                    closed();
                    return;
                }
                leave();
                publish({
                    phase: "failed",
                    error: error instanceof UserError ? error : happyAgentUserError(error),
                    stats: null,
                });
            }
        })();
    };
    const rejoin = (): void => {
        leave();
        join();
    };

    const start = (): void => {
        clearTimeout(leaveTimer);
        leaveTimer = undefined;
        previewUnsubscribe ??= deps.preview.subscribe(() => {
            if (closedNow()) closed();
        });
        if (snapshot.phase !== "failed" && snapshot.phase !== "closed") join();
        else if (snapshot.phase === "closed" && !closedNow()) join();
    };
    const stop = (): void => {
        leave();
        previewUnsubscribe?.();
        previewUnsubscribe = undefined;
        // A later viewer starts from the beginning, keeping the person's choices.
        if (snapshot.phase !== "closed")
            snapshot = { ...snapshot, phase: "joining", error: null, stats: null };
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            start();
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                clearTimeout(leaveTimer);
                leaveTimer = setTimeout(() => {
                    leaveTimer = undefined;
                    if (listeners.size === 0) stop();
                }, LEAVE_GRACE_MS);
            };
        },
        controlToggle() {
            if (!snapshot.controlAllowed) return;
            const enabled = !snapshot.controlEnabled;
            publish({ controlEnabled: enabled });
            joined?.media?.controlUpdate(enabled);
        },
        audioMutedToggle() {
            const muted = !snapshot.audioMuted;
            publish({ audioMuted: muted });
            joined?.media?.audioMutedUpdate(muted);
        },
        statsToggle() {
            const shown = !snapshot.statsShown;
            publish({ statsShown: shown, ...(shown ? {} : { stats: null }) });
            joined?.media?.statsUpdate(shown);
        },
        pointerLockRequest() {
            joined?.media?.pointerLockRequest();
        },
        retry() {
            if (snapshot.phase !== "failed") return;
            join();
        },
        [Symbol.dispose]() {
            disposed = true;
            clearTimeout(leaveTimer);
            stop();
            listeners.clear();
        },
    };
}
