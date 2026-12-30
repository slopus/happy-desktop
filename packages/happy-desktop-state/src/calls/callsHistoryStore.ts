import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { messagingListOf, messagingRecordOf } from "../messaging/messagingRead.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";
import { UserError } from "../types.js";
import {
    callAnswerRead,
    callEventTargetRead,
    callRead as callValueRead,
    callRecordingRead,
} from "./callsRead.js";
import { HAPPY_CALLS_EVENT_TYPES, happyCallPath, happyCallsChannelPath } from "./callsStore.js";
import type {
    HappyMessagingCall,
    HappyCallId,
    HappyCallRecording,
    HappyCallRecordingPlayer,
    HappyCallRecordingPlayerOpen,
    HappyCallRecordingTrack,
} from "./callsTypes.js";
import { t } from "happy-desktop-i18n";

/** A call's recording as this window holds it. */
export type HappyCallRecordingState =
    | { readonly status: "loading" }
    | { readonly status: "loaded"; readonly recording: HappyCallRecording }
    | { readonly status: "missing" };

/**
 * A call a call message names, as this window holds it: not there to be read
 * (`missing`, such as a call from before calls were messages), or deleted
 * with its message. A call not in the map is not read yet.
 */
export type HappyCallState =
    | { readonly status: "loaded"; readonly call: HappyMessagingCall }
    | { readonly status: "missing" }
    | { readonly status: "deleted" };

export interface HappyCallsHistorySnapshot {
    readonly channelId: HappyMessagingChannelId;
    /** The calls of the channel's call messages asked for so far, by ID, and any heard of since. */
    readonly calls: ReadonlyMap<HappyCallId, HappyCallState>;
    readonly recordings: ReadonlyMap<HappyCallId, HappyCallRecordingState>;
    /** The one recording this channel is playing, or paused in. */
    readonly playback?: HappyCallsPlayback;
    /** Why the last recording could not be played, and which it was. */
    readonly playbackFailure?: { readonly callId: HappyCallId; readonly error: UserError };
}

export interface HappyCallsPlayback {
    readonly callId: HappyCallId;
    readonly status: "loading" | "playing" | "paused";
}

/**
 * The calls one channel's or direct message's call messages name, each read
 * by its ID once its message is on screen, and each call's recording, for the
 * channel's page. The constructor opens nothing. The first subscriber reads
 * the call going on in the channel, if any, again on every reconnect, and
 * follows `calls.*` events, each a hint to read that call, or its recording,
 * again, or that it was deleted.
 */
export interface HappyCallsHistoryStore {
    get(): HappyCallsHistorySnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads a call a call message names, unless it is held or being read. */
    callWant(callId: HappyCallId): void;
    /** One recorded voice's bytes, as the server stores them; rejects with why not. */
    recordingTrackRead(
        callId: HappyCallId,
        track: HappyCallRecordingTrack,
        signal?: AbortSignal,
    ): Promise<Blob>;
    /**
     * Plays a ready recording, every voice at its offset; another one playing
     * stops. Playing the one paused resumes it.
     */
    recordingPlay(callId: HappyCallId): void;
    recordingPause(): void;
    /**
     * Moves a recording's playback to this far into its call: the one playing
     * or paused keeps playing or stays paused there; any other starts playing
     * from there.
     */
    recordingSeek(callId: HappyCallId, positionMs: number): void;
    /** How far into the playing recording playback is, in milliseconds. */
    recordingPositionRead(): number;
    playbackFailureDismiss(): void;
    [Symbol.dispose](): void;
}

export interface HappyCallsHistoryStoreDeps {
    readonly channelId: HappyMessagingChannelId;
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly playerOpen: HappyCallRecordingPlayerOpen;
}

const NO_CALLS: ReadonlyMap<HappyCallId, HappyCallState> = new Map();
const NO_RECORDINGS: ReadonlyMap<HappyCallId, HappyCallRecordingState> = new Map();

/** Whether a refusal is the server saying it has no such route or thing. */
function missing(error: unknown): boolean {
    return error instanceof HappyCloudRequestRefusal && error.status === 404;
}

export function happyCallsHistoryStoreCreate(
    deps: HappyCallsHistoryStoreDeps,
): HappyCallsHistoryStore {
    const { channelId } = deps;
    let snapshot: HappyCallsHistorySnapshot = {
        channelId,
        calls: NO_CALLS,
        recordings: NO_RECORDINGS,
    };
    const listeners = new Set<() => void>();
    let follow: AbortController | undefined;
    const callReading = new Map<HappyCallId, { again: boolean }>();
    /** Calls whose last read failed, read again only once the connection comes back. */
    const callFailed = new Set<HappyCallId>();
    const recordingReading = new Map<HappyCallId, { again: boolean }>();
    let disposed = false;
    const life = new AbortController();
    /** The recording loaded or loading, which `snapshot.playback` names. */
    let player:
        | {
              readonly abort: AbortController;
              held?: HappyCallRecordingPlayer;
              /** Where playback starts once loaded, when it was moved while loading. */
              seekMs?: number;
          }
        | undefined;

    const publish = (next: Partial<HappyCallsHistorySnapshot>): void => {
        snapshot = { ...snapshot, ...next };
        for (const listener of listeners) listener();
    };

    const callSet = (callId: HappyCallId, state: HappyCallState): void => {
        publish({ calls: new Map(snapshot.calls).set(callId, state) });
    };

    const recordingRead = (callId: HappyCallId): void => {
        const held = recordingReading.get(callId);
        if (held) {
            held.again = true;
            return;
        }
        const entry = { again: false };
        recordingReading.set(callId, entry);
        if (snapshot.recordings.get(callId) === undefined)
            publish({
                recordings: new Map(snapshot.recordings).set(callId, { status: "loading" }),
            });
        void deps
            .request("GET", `${happyCallPath(callId)}/recording`, undefined, undefined, life.signal)
            .then(
                (answer) => {
                    if (disposed || snapshot.calls.get(callId)?.status === "deleted") return;
                    const recording = callRecordingRead(messagingRecordOf(answer)?.recording);
                    const state: HappyCallRecordingState = recording
                        ? { status: "loaded", recording }
                        : { status: "missing" };
                    publish({ recordings: new Map(snapshot.recordings).set(callId, state) });
                },
                (error: unknown) => {
                    if (disposed || snapshot.calls.get(callId)?.status === "deleted") return;
                    // A call whose recording the server has not begun reads as missing.
                    if (missing(error))
                        publish({
                            recordings: new Map(snapshot.recordings).set(callId, {
                                status: "missing",
                            }),
                        });
                },
            )
            .finally(() => {
                recordingReading.delete(callId);
                if (entry.again && !disposed) recordingRead(callId);
            });
    };

    /**
     * Whether a recording held may still change: not read yet, its read
     * failed, missing, or not settled.
     */
    const recordingOpen = (callId: HappyCallId): boolean => {
        const state = snapshot.recordings.get(callId);
        return (
            state === undefined ||
            (state.status === "loading" && !recordingReading.has(callId)) ||
            state.status === "missing" ||
            (state.status === "loaded" &&
                state.recording.status !== "ready" &&
                state.recording.status !== "failed")
        );
    };

    /**
     * Reads the recording of a call read whose recording may still change. A
     * `calls.recording.updated` hint lost, or one that came before its call
     * was held, would otherwise leave it saving for good.
     */
    const recordingFollow = (call: HappyMessagingCall): void => {
        if (call.recording && recordingOpen(call.id)) recordingRead(call.id);
    };

    /** Forgets a call deleted with its message, and stops its recording playing. */
    const callGone = (callId: HappyCallId): void => {
        if (snapshot.playback?.callId === callId || snapshot.playbackFailure?.callId === callId) {
            playerClose();
            const { playback: _playback, playbackFailure: _failure, ...rest } = snapshot;
            snapshot = rest;
        }
        const recordings = new Map(snapshot.recordings);
        recordings.delete(callId);
        callFailed.delete(callId);
        publish({
            calls: new Map(snapshot.calls).set(callId, { status: "deleted" }),
            recordings: recordings.size === 0 ? NO_RECORDINGS : recordings,
        });
    };

    const callRead = (callId: HappyCallId): void => {
        const held = callReading.get(callId);
        if (held) {
            held.again = true;
            return;
        }
        const entry = { again: false };
        callReading.set(callId, entry);
        callFailed.delete(callId);
        void deps
            .request("GET", happyCallPath(callId), undefined, undefined, life.signal)
            .then(
                (answer) => {
                    if (disposed || snapshot.calls.get(callId)?.status === "deleted") return;
                    const call = callAnswerRead(answer);
                    // A call message names a call of its own channel.
                    if (call === undefined || call.channelId !== channelId) {
                        callSet(callId, { status: "missing" });
                        return;
                    }
                    const held = snapshot.calls.get(callId);
                    if (held?.status !== "loaded" || held.call !== call)
                        callSet(callId, { status: "loaded", call });
                    recordingFollow(call);
                },
                (error: unknown) => {
                    if (disposed || snapshot.calls.get(callId)?.status === "deleted") return;
                    if (missing(error)) callSet(callId, { status: "missing" });
                    else callFailed.add(callId);
                },
            )
            .finally(() => {
                callReading.delete(callId);
                if (entry.again && !disposed) callRead(callId);
            });
    };

    /**
     * Reads the channel's newest call, which holds the one going on: a channel
     * has at most one. Held only while it is not over, so the page offers it
     * wherever the chat is scrolled; the history is its call messages'.
     */
    const currentRead = (): void => {
        if (disposed || listeners.size === 0) return;
        void deps
            .request(
                "GET",
                `${happyCallsChannelPath(channelId)}/calls?limit=1`,
                undefined,
                undefined,
                life.signal,
            )
            .then(
                (answer) => {
                    const call = callValueRead(
                        messagingListOf(messagingRecordOf(answer)?.calls)[0],
                    );
                    if (disposed || call === undefined || call.status === "ended") return;
                    if (call.channelId !== channelId) return;
                    const held = snapshot.calls.get(call.id);
                    if (held === undefined || held.status === "loaded")
                        callSet(call.id, { status: "loaded", call });
                },
                () => undefined,
            );
    };

    /** Reads again every call held that may have changed, after the connection was lost. */
    const callsReconcile = (): void => {
        currentRead();
        for (const [callId, state] of snapshot.calls)
            if (state.status === "loaded") {
                callRead(callId);
                if (recordingOpen(callId)) recordingFollow(state.call);
            }
        for (const callId of [...callFailed]) callRead(callId);
    };

    const followStart = (): void => {
        if (follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let dropped = false;
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: [...HAPPY_CALLS_EVENT_TYPES],
            })) {
                if (input.kind === "bootstrap" || input.kind === "reconcile") {
                    dropped = false;
                    callsReconcile();
                    continue;
                }
                if (input.kind !== "update") continue;
                const update = input.update;
                if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
                else if (update.kind === "connected") {
                    if (dropped) callsReconcile();
                    dropped = false;
                } else if (update.kind === "event") {
                    const event = update.event as {
                        readonly type: string;
                        readonly payload: unknown;
                    };
                    const target = callEventTargetRead(event.payload);
                    if (target === undefined) continue;
                    const held = snapshot.calls.get(target.callId);
                    if (event.type === "calls.call.deleted") {
                        if (held !== undefined || target.channelId === channelId)
                            callGone(target.callId);
                    } else if (held?.status === "deleted") continue;
                    else if (event.type === "calls.call.updated") {
                        // A call of this channel's is held, as it starts or changes,
                        // so the page knows of one in progress before its row is on screen.
                        if (held !== undefined || target.channelId === channelId)
                            callRead(target.callId);
                    } else if (event.type === "calls.recording.updated") {
                        if (held?.status === "loaded") recordingRead(target.callId);
                    }
                }
            }
        })().catch(() => undefined);
    };

    const trackRead = (
        callId: HappyCallId,
        track: HappyCallRecordingTrack,
        signal?: AbortSignal,
    ): Promise<Blob> =>
        deps
            .request(
                "GET",
                `${happyCallPath(callId)}/recording/tracks/${encodeURIComponent(track.participantId)}/${encodeURIComponent(track.track)}`,
                undefined,
                { accept: "application/octet-stream" },
                signal ?? life.signal,
            )
            .then((bytes) => {
                if (!(bytes instanceof Blob)) throw new UserError(t().desktop.calls.noRecording);
                return bytes;
            });

    const playerClose = (): void => {
        const current = player;
        player = undefined;
        current?.abort.abort();
        current?.held?.close();
    };

    const playbackPublish = (
        callId: HappyCallId,
        status: HappyCallsPlayback["status"] | undefined,
        failure?: UserError,
    ): void => {
        const { playback: _playback, playbackFailure: _failure, ...rest } = snapshot;
        snapshot = rest;
        publish({
            ...(status === undefined ? {} : { playback: { callId, status } }),
            ...(failure === undefined ? {} : { playbackFailure: { callId, error: failure } }),
        });
    };

    const store: HappyCallsHistoryStore = {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            if (listeners.size === 1) {
                followStart();
                // Subscribing during React's commit never publishes synchronously.
                queueMicrotask(currentRead);
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                if (listeners.size > 0) return;
                follow?.abort();
                follow = undefined;
            };
        },
        callWant(callId) {
            if (disposed || snapshot.calls.has(callId) || callReading.has(callId)) return;
            if (callFailed.has(callId)) return;
            // Asked for as its row is drawn: the read publishes only once answered.
            callRead(callId);
        },
        async recordingTrackRead(callId, track, signal) {
            if (disposed) throw new UserError(t().desktop.calls.closed);
            return trackRead(callId, track, signal);
        },
        recordingPlay(callId) {
            if (disposed) return;
            const current = snapshot.playback;
            if (current?.callId === callId && player?.held) {
                player.held.play();
                playbackPublish(callId, "playing");
                return;
            }
            if (current?.callId === callId) return;
            const state = snapshot.recordings.get(callId);
            if (state?.status !== "loaded" || state.recording.status !== "ready") return;
            playerClose();
            const entry: NonNullable<typeof player> = { abort: new AbortController() };
            player = entry;
            playbackPublish(callId, "loading");
            const owned = (): boolean => player === entry && !disposed;
            void deps
                .playerOpen(
                    state.recording,
                    (track, signal) => trackRead(callId, track, signal),
                    {
                        ended: () => {
                            if (owned()) playbackPublish(callId, "paused");
                        },
                        failed: (error) => {
                            if (!owned()) return;
                            player = undefined;
                            playbackPublish(callId, undefined, error);
                        },
                    },
                    entry.abort.signal,
                )
                .then(
                    (opened) => {
                        if (!owned()) {
                            opened.close();
                            return;
                        }
                        entry.held = opened;
                        if (entry.seekMs !== undefined) opened.seek(entry.seekMs);
                        opened.play();
                        playbackPublish(callId, "playing");
                    },
                    (error: unknown) => {
                        if (!owned()) return;
                        player = undefined;
                        playbackPublish(callId, undefined, happyAgentUserError(error));
                    },
                );
        },
        recordingPause() {
            const current = snapshot.playback;
            if (disposed || current === undefined) return;
            if (current.status === "loading") {
                playerClose();
                playbackPublish(current.callId, undefined);
                return;
            }
            player?.held?.pause();
            playbackPublish(current.callId, "paused");
        },
        recordingSeek(callId, positionMs) {
            if (disposed) return;
            const position = Math.max(0, positionMs);
            if (snapshot.playback?.callId !== callId) store.recordingPlay(callId);
            if (snapshot.playback?.callId !== callId || player === undefined) return;
            if (player.held) player.held.seek(position);
            else player.seekMs = position;
        },
        recordingPositionRead() {
            return player?.held?.positionRead() ?? 0;
        },
        playbackFailureDismiss() {
            if (disposed || snapshot.playbackFailure === undefined) return;
            const { playbackFailure: _failure, ...rest } = snapshot;
            snapshot = rest;
            publish({});
        },
        [Symbol.dispose]() {
            disposed = true;
            playerClose();
            life.abort();
            follow?.abort();
            follow = undefined;
            listeners.clear();
        },
    };
    return store;
}
