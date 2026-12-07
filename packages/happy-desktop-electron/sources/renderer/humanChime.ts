import type { HappyAgentRoute } from "happy-desktop-app";
import {
    happyAgentAttentionConnection,
    type HappyAgentAttentionSnapshot,
} from "happy-desktop-state";
import { humanChimeSamples } from "./humanChimeSamples";

/** The least time between two message sounds, however many messages arrive. */
const HUMAN_CHIME_THROTTLE_MS = 2_000;

let humanChimeContext: AudioContext | undefined;
let humanChimeBuffer: AudioBuffer | undefined;
const humanChimeSources = new Set<AudioBufferSourceNode>();
let humanChimeSuspendTimer: ReturnType<typeof setTimeout> | undefined;
let humanChimeRequest = 0;
let humanChimePlayedAt = Number.NEGATIVE_INFINITY;

/**
 * Plays the sound of a message from a person, at most once every two seconds.
 * The samples are computed once and played from one shared context, as the
 * completion chime's are and for its reason: an OscillatorNode builds its sine
 * table with an inverse FFT on the renderer's main thread, which crashed the
 * renderer with SIGILL on newer Apple Silicon.
 */
export function humanChimePlay(wanted: () => boolean): void {
    if (!wanted()) return;
    if (performance.now() - humanChimePlayedAt < HUMAN_CHIME_THROTTLE_MS) return;
    const request = ++humanChimeRequest;
    try {
        humanChimeContext ??= new window.AudioContext();
        const context = humanChimeContext;
        clearTimeout(humanChimeSuspendTimer);
        humanChimeSuspendTimer = undefined;
        // Resume even if state is still "running": an idle suspend may be queued.
        void context
            .resume()
            .then(() => {
                // A suspended device must not accumulate scheduled sounds. Only
                // the newest request may play, under the choices and focus now.
                if (request !== humanChimeRequest) return;
                const now = performance.now();
                if (
                    context.state !== "running" ||
                    now - humanChimePlayedAt < HUMAN_CHIME_THROTTLE_MS ||
                    !wanted()
                ) {
                    if (humanChimeSources.size === 0) void context.suspend().catch(() => {});
                    return;
                }
                humanChimePlayedAt = now;
                humanChimeBuffer ??= humanChimeRender(context);
                const source = context.createBufferSource();
                source.buffer = humanChimeBuffer;
                source.connect(context.destination);
                source.onended = () => {
                    source.disconnect();
                    humanChimeSources.delete(source);
                    if (humanChimeSources.size > 0) return;
                    // Let buffered output drain before releasing the device.
                    const drainSeconds = context.baseLatency + context.outputLatency;
                    humanChimeSuspendTimer = setTimeout(
                        () => {
                            humanChimeSuspendTimer = undefined;
                            if (humanChimeSources.size === 0) {
                                void context.suspend().catch(() => {});
                            }
                        },
                        Math.max(250, drainSeconds * 1000 + 100),
                    );
                };
                source.start();
                humanChimeSources.add(source);
            })
            .catch(() => {});
    } catch {
        // A missing or policy-blocked audio device must not interrupt reconciliation.
    }
}

function humanChimeRender(context: AudioContext): AudioBuffer {
    const samples = humanChimeSamples(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
}

/**
 * Whether a person's message that notifies the reader should be heard, by the
 * reader's choice for its connection. The store already left out muted
 * channels, unnamed messages where only mentions notify, and the reader's own.
 *
 * The conversation the reader is looking at in a focused window is never
 * heard, whatever is chosen: `route` is where the message's connection stands
 * and `activeHappyAgentId` the connection selected in the rail.
 */
export function humanChimeWanted(input: {
    readonly attention: HappyAgentAttentionSnapshot;
    readonly happyAgentId: string;
    readonly channelId: string;
    readonly activeHappyAgentId: string;
    readonly route: HappyAgentRoute | undefined;
    readonly windowFocused: boolean;
}): boolean {
    const connection = happyAgentAttentionConnection(input.attention, input.happyAgentId);
    if (!connection.completionSoundReady) return false;
    const sound = connection.messageSound;
    if (sound === "never") return false;
    if (!input.windowFocused) return true;
    if (sound === "unfocused") return false;
    return !(
        input.activeHappyAgentId === input.happyAgentId &&
        input.route?.kind === "messagingChannel" &&
        input.route.channelId === input.channelId
    );
}
