import { t } from "happy-desktop-i18n";
import { UserError, type HappyCallRecordingPlayerOpen } from "happy-desktop-state";

/** One recorded voice, decoded, and where it starts in the call. */
interface Voice {
    readonly buffer: AudioBuffer;
    readonly startMs: number;
}

/**
 * Loads every voice of a ready recording and plays them together through Web
 * Audio, each started at its track's offset from the call's start, so the
 * people who joined late come in where they did.
 */
export const callRecordingPlayerOpen: HappyCallRecordingPlayerOpen = async (
    recording,
    trackRead,
    handlers,
    signal,
) => {
    const context = new AudioContext();
    const cleanup = (): void => void context.close().catch(() => undefined);
    let voices: Voice[];
    try {
        voices = await Promise.all(
            // A track that recorded nothing has nothing to decode.
            recording.tracks
                .filter((track) => track.size > 0)
                .map(async (track) => {
                    const bytes = await (await trackRead(track, signal)).arrayBuffer();
                    signal.throwIfAborted();
                    return {
                        buffer: await context.decodeAudioData(bytes),
                        startMs: Math.max(0, track.startOffsetMs),
                    };
                }),
        );
        signal.throwIfAborted();
    } catch (error) {
        cleanup();
        if (signal.aborted) throw error;
        throw error instanceof UserError ? error : new UserError(t().app.calls.recordingNotPlayed);
    }
    const lengthMs = Math.max(
        recording.durationMs ?? 0,
        ...voices.map((voice) => voice.startMs + voice.buffer.duration * 1000),
    );
    /** Where a paused or ended playback stands, in milliseconds into the call. */
    let positionMs = 0;
    /** While playing: the context time it began, and where in the call that was. */
    let running: { readonly at: number; readonly fromMs: number } | undefined;
    let sources: AudioBufferSourceNode[] = [];
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;

    const positionRead = (): number =>
        running === undefined
            ? positionMs
            : Math.min(lengthMs, running.fromMs + (context.currentTime - running.at) * 1000);

    const stop = (): void => {
        if (endTimer !== undefined) clearTimeout(endTimer);
        endTimer = undefined;
        for (const source of sources) {
            source.onended = null;
            try {
                source.stop();
            } catch {
                // A source that never started has nothing to stop.
            }
            source.disconnect();
        }
        sources = [];
        running = undefined;
    };

    const play = (): void => {
        if (closed || running !== undefined) return;
        if (positionMs >= lengthMs) positionMs = 0;
        const fromMs = positionMs;
        const at = context.currentTime;
        void context.resume().catch(() => undefined);
        for (const voice of voices) {
            const endMs = voice.startMs + voice.buffer.duration * 1000;
            if (fromMs >= endMs) continue;
            const source = context.createBufferSource();
            source.buffer = voice.buffer;
            source.connect(context.destination);
            const waitMs = Math.max(0, voice.startMs - fromMs);
            const intoMs = Math.max(0, fromMs - voice.startMs);
            source.start(at + waitMs / 1000, intoMs / 1000);
            sources.push(source);
        }
        running = { at, fromMs };
        endTimer = setTimeout(
            () => {
                stop();
                positionMs = lengthMs;
                handlers.ended();
            },
            Math.max(0, lengthMs - fromMs),
        );
    };

    return {
        play,
        pause() {
            if (closed || running === undefined) return;
            positionMs = positionRead();
            stop();
        },
        seek(target) {
            if (closed) return;
            const playing = running !== undefined;
            stop();
            positionMs = Math.min(lengthMs, Math.max(0, target));
            if (playing) play();
        },
        positionRead,
        close() {
            if (closed) return;
            closed = true;
            stop();
            cleanup();
        },
    };
};
