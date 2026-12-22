import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { messagingListOf, messagingRecordOf } from "../messaging/messagingRead.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";
import { UserError } from "../types.js";
import { callAnswerRead, callEventTargetRead, callRead, callRecordingRead } from "./callsRead.js";
import { HAPPY_CALLS_EVENT_TYPES, happyCallPath, happyCallsChannelPath } from "./callsStore.js";
import type {
    HappyCall,
    HappyCallId,
    HappyCallRecording,
    HappyCallRecordingPlayer,
    HappyCallRecordingPlayerOpen,
    HappyCallRecordingTrack,
} from "./callsTypes.js";
import { t } from "happy-desktop-i18n";

/** How many calls one read of a channel's history brings. */
export const HAPPY_CALLS_HISTORY_PAGE = 20;

/** A call's recording as this window holds it. */
export type HappyCallRecordingState =
    | { readonly status: "loading" }
    | { readonly status: "loaded"; readonly recording: HappyCallRecording }
    | { readonly status: "missing" };

export interface HappyCallsHistorySnapshot {
    readonly channelId: HappyMessagingChannelId;
    /** `unavailable` on a server that keeps no calls for the channel. */
    readonly status: "loading" | "ready" | "unavailable";
    /** The channel's calls, the newest first, including one in progress. */
    readonly calls: readonly HappyCall[];
    /** Whether older calls than the oldest held are there to read. */
    readonly older: "none" | "more" | "loading";
    readonly recordings: ReadonlyMap<HappyCallId, HappyCallRecordingState>;
    /** The last read failed; what was held stays. */
    readonly error?: UserError;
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
 * One channel's or direct message's calls, and each call's recording, for
 * the channel's page. The constructor opens nothing. The first subscriber
 * reads the newest page and follows `calls.*` events, each a hint to read
 * that call, or its recording, again.
 */
export interface HappyCallsHistoryStore {
    get(): HappyCallsHistorySnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads the page of calls before the oldest held. */
    olderLoad(): void;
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

const NO_CALLS: readonly HappyCall[] = [];
const NO_RECORDINGS: ReadonlyMap<HappyCallId, HappyCallRecordingState> = new Map();

/** Whether a refusal is the server saying it has no such route or thing. */
function missing(error: unknown): boolean {
    return error instanceof HappyCloudRequestRefusal && error.status === 404;
}

function byNewest(left: HappyCall, right: HappyCall): number {
    return right.startedAt - left.startedAt || right.id.localeCompare(left.id);
}

export function happyCallsHistoryStoreCreate(
    deps: HappyCallsHistoryStoreDeps,
): HappyCallsHistoryStore {
    const { channelId } = deps;
    const listPath = `${happyCallsChannelPath(channelId)}/calls`;
    let snapshot: HappyCallsHistorySnapshot = {
        channelId,
        status: "loading",
        calls: NO_CALLS,
        older: "none",
        recordings: NO_RECORDINGS,
    };
    const listeners = new Set<() => void>();
    /** The cursor of the page before the oldest held, while there is one. */
    let olderCursor: string | undefined;
    let follow: AbortController | undefined;
    /** Whether the newest page was read, which gives the cursor of the page before it. */
    let headHeld = false;
    let headReading = false;
    let headAgain = false;
    const callReading = new Map<HappyCallId, { again: boolean }>();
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

    /** Lays calls over those held, by ID, keeping the reference of any unchanged. */
    const callsMerge = (arrived: readonly HappyCall[]): void => {
        const byId = new Map(snapshot.calls.map((call) => [call.id, call]));
        for (const call of arrived) if (call.channelId === channelId) byId.set(call.id, call);
        const calls = [...byId.values()].sort(byNewest);
        const { error: _cleared, ...rest } = snapshot;
        snapshot = rest;
        publish({ status: "ready", calls: calls.length === 0 ? NO_CALLS : calls });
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
                    if (disposed) return;
                    const recording = callRecordingRead(messagingRecordOf(answer)?.recording);
                    const state: HappyCallRecordingState = recording
                        ? { status: "loaded", recording }
                        : { status: "missing" };
                    publish({ recordings: new Map(snapshot.recordings).set(callId, state) });
                },
                (error: unknown) => {
                    if (disposed) return;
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
     * Reads the recording of every call read whose recording may still change.
     * A `calls.recording.updated` hint lost, or one that came before its call
     * was held, would otherwise leave it saving for good.
     */
    const recordingsFollow = (calls: readonly HappyCall[]): void => {
        for (const call of calls)
            if (call.recording && recordingOpen(call.id)) recordingRead(call.id);
    };

    const pageRead = async (
        before: string | undefined,
    ): Promise<{ calls: readonly HappyCall[]; next: string | undefined }> => {
        const query = new URLSearchParams({ limit: String(HAPPY_CALLS_HISTORY_PAGE) });
        if (before !== undefined) query.set("before", before);
        const answer = messagingRecordOf(
            await deps.request(
                "GET",
                `${listPath}?${query.toString()}`,
                undefined,
                undefined,
                life.signal,
            ),
        );
        const calls = messagingListOf(answer?.calls).flatMap((value) => {
            const call = callRead(value);
            return call ? [call] : [];
        });
        const next =
            typeof answer?.next === "string" && answer.next !== "" ? answer.next : undefined;
        return { calls, next };
    };

    /** Reads the newest page again, merging it over what is held. */
    const headRead = (): void => {
        if (disposed || listeners.size === 0) return;
        if (headReading) {
            headAgain = true;
            return;
        }
        headReading = true;
        headAgain = false;
        void pageRead(undefined)
            .then(
                ({ calls, next }) => {
                    if (disposed) return;
                    if (!headHeld) {
                        headHeld = true;
                        olderCursor = next;
                        publish({ older: next === undefined ? "none" : "more" });
                    }
                    callsMerge(calls);
                    recordingsFollow(calls);
                },
                (error: unknown) => {
                    if (disposed) return;
                    if (missing(error)) {
                        publish({ status: "unavailable" });
                        return;
                    }
                    publish({
                        error: happyAgentUserError(error),
                        ...(snapshot.status === "loading" ? { status: "ready" } : {}),
                    });
                },
            )
            .finally(() => {
                headReading = false;
                if (headAgain) headRead();
            });
    };

    const callReadAgain = (callId: HappyCallId): void => {
        const held = callReading.get(callId);
        if (held) {
            held.again = true;
            return;
        }
        const entry = { again: false };
        callReading.set(callId, entry);
        void deps
            .request("GET", happyCallPath(callId), undefined, undefined, life.signal)
            .then(
                (answer) => {
                    const call = callAnswerRead(answer);
                    if (disposed || call === undefined || call.channelId !== channelId) return;
                    callsMerge([call]);
                    recordingsFollow([call]);
                    if (!headHeld && !headReading) headRead();
                },
                () => undefined,
            )
            .finally(() => {
                callReading.delete(callId);
                if (entry.again && !disposed) callReadAgain(callId);
            });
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
                    headRead();
                    continue;
                }
                if (input.kind !== "update") continue;
                const update = input.update;
                if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
                else if (update.kind === "connected") {
                    if (dropped) {
                        headRead();
                        for (const callId of snapshot.recordings.keys())
                            if (recordingOpen(callId)) recordingRead(callId);
                    }
                    dropped = false;
                } else if (update.kind === "event") {
                    const event = update.event as {
                        readonly type: string;
                        readonly payload: unknown;
                    };
                    const target = callEventTargetRead(event.payload);
                    if (target === undefined) continue;
                    if (event.type === "calls.call.updated") {
                        // A hint about another channel's call is not this page's.
                        if (target.channelId === undefined || target.channelId === channelId)
                            callReadAgain(target.callId);
                    } else if (event.type === "calls.recording.updated") {
                        if (snapshot.calls.some((call) => call.id === target.callId))
                            recordingRead(target.callId);
                        // A call not held yet is read, and its recording with it, if it is this channel's.
                        else callReadAgain(target.callId);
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
                queueMicrotask(headRead);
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
        olderLoad() {
            const cursor = olderCursor;
            if (disposed || snapshot.older !== "more" || cursor === undefined) return;
            publish({ older: "loading" });
            void pageRead(cursor).then(
                ({ calls, next }) => {
                    if (disposed) return;
                    olderCursor = next;
                    publish({ older: next === undefined ? "none" : "more" });
                    callsMerge(calls);
                    recordingsFollow(calls);
                },
                (error: unknown) => {
                    if (disposed) return;
                    publish({ older: "more", error: happyAgentUserError(error) });
                },
            );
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
