/*
 * The call's two audio worklet processors, loaded into the call's own
 * AudioContext. Capture posts the microphone's samples to the main thread in
 * 10 ms blocks for the encoder. Playback mixes everyone else's decoded voice,
 * each through its own small jitter buffer.
 *
 * Messages to playback:
 * - `{ kind: "push", id, samples }`: mono samples at the context's rate.
 * - `{ kind: "remove", id }`: that voice is gone; drop what it holds.
 */

export {};

declare const sampleRate: number;
declare class AudioWorkletProcessor {
    readonly port: MessagePort;
}
declare function registerProcessor(
    name: string,
    processor: new (options?: unknown) => AudioWorkletProcessor,
): void;

/** How much each voice holds before it plays, and again after it runs dry. */
const TARGET_SECONDS = 0.05;
/** How far past the target a voice may fall behind before its oldest audio is dropped. */
const SLACK_SECONDS = 0.15;
/** The capture block posted to the main thread: 10 ms. */
const CAPTURE_SECONDS = 0.01;

class CaptureProcessor extends AudioWorkletProcessor {
    private readonly size = Math.round(sampleRate * CAPTURE_SECONDS);
    private block = new Float32Array(this.size);
    private filled = 0;

    process(inputs: Float32Array[][]): boolean {
        const channel = inputs[0]?.[0];
        if (!channel) return true;
        let read = 0;
        while (read < channel.length) {
            const take = Math.min(channel.length - read, this.block.length - this.filled);
            this.block.set(channel.subarray(read, read + take), this.filled);
            this.filled += take;
            read += take;
            if (this.filled === this.block.length) {
                // Transferring detaches the block, so the next is sized afresh.
                this.port.postMessage(this.block, [this.block.buffer]);
                this.block = new Float32Array(this.size);
                this.filled = 0;
            }
        }
        return true;
    }
}

interface Voice {
    readonly chunks: Float32Array[];
    /** Samples already played from the first chunk. */
    offset: number;
    /** Samples held, from `offset` on. */
    queued: number;
    playing: boolean;
}

class PlaybackProcessor extends AudioWorkletProcessor {
    private readonly voices = new Map<string, Voice>();
    private readonly target = Math.round(sampleRate * TARGET_SECONDS);
    private readonly limit = Math.round(sampleRate * (TARGET_SECONDS + SLACK_SECONDS));

    constructor() {
        super();
        this.port.onmessage = (event: MessageEvent) => {
            const message = event.data as
                | { kind: "push"; id: string; samples: Float32Array }
                | { kind: "remove"; id: string };
            if (message.kind === "remove") {
                this.voices.delete(message.id);
                return;
            }
            let voice = this.voices.get(message.id);
            if (!voice) {
                voice = { chunks: [], offset: 0, queued: 0, playing: false };
                this.voices.set(message.id, voice);
            }
            voice.chunks.push(message.samples);
            voice.queued += message.samples.length;
            // Fallen too far behind: catch up to the target by dropping the oldest.
            if (voice.queued > this.limit) this.drop(voice, voice.queued - this.target);
        };
    }

    private drop(voice: Voice, count: number): void {
        let left = count;
        while (left > 0 && voice.chunks.length > 0) {
            const first = voice.chunks[0]!;
            const available = first.length - voice.offset;
            if (available <= left) {
                voice.chunks.shift();
                voice.offset = 0;
                left -= available;
                voice.queued -= available;
            } else {
                voice.offset += left;
                voice.queued -= left;
                left = 0;
            }
        }
    }

    process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
        const output = outputs[0];
        const mix = output?.[0];
        if (!output || !mix) return true;
        mix.fill(0);
        for (const voice of this.voices.values()) {
            if (!voice.playing) {
                if (voice.queued < this.target) continue;
                voice.playing = true;
            }
            let written = 0;
            while (written < mix.length && voice.chunks.length > 0) {
                const first = voice.chunks[0]!;
                const take = Math.min(mix.length - written, first.length - voice.offset);
                for (let index = 0; index < take; index++)
                    mix[written + index]! += first[voice.offset + index]!;
                written += take;
                voice.offset += take;
                voice.queued -= take;
                if (voice.offset === first.length) {
                    voice.chunks.shift();
                    voice.offset = 0;
                }
            }
            // Ran dry: hold this voice back until it has the target again.
            if (written < mix.length) voice.playing = false;
        }
        for (let index = 0; index < mix.length; index++)
            mix[index] = Math.max(-1, Math.min(1, mix[index]!));
        for (let channel = 1; channel < output.length; channel++) output[channel]!.set(mix);
        return true;
    }
}

registerProcessor("happy-call-capture", CaptureProcessor);
registerProcessor("happy-call-playback", PlaybackProcessor);
