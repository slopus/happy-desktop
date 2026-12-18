/*
 * A screen stream's audio playback, loaded into the stream's own 48 kHz
 * AudioContext: one stereo ring that holds 20 to 60 ms (happy-stream-v1,
 * Audio). It starts low, grows 10 ms each time it runs dry, and sheds 5 ms
 * after every 10 s without running dry. Video never waits for it.
 *
 * Messages:
 * - `{ kind: "push", left, right }`: decoded samples at the context's rate.
 * - `{ kind: "reset" }`: the stream moved on; drop what is held.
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

const TARGET_MIN_SECONDS = 0.02;
const TARGET_MAX_SECONDS = 0.06;
const TARGET_STEP_UP_SECONDS = 0.01;
const TARGET_STEP_DOWN_SECONDS = 0.005;
/** How long the ring plays without running dry before its target shrinks. */
const CLEAN_SECONDS = 10;
/** How far past the target the ring may hold before its oldest samples are dropped. */
const SLACK_SECONDS = 0.04;
const RING_SECONDS = 0.5;

type Message =
    | { readonly kind: "push"; readonly left: Float32Array; readonly right: Float32Array }
    | { readonly kind: "reset" };

class ScreenPlaybackProcessor extends AudioWorkletProcessor {
    private readonly size = Math.round(sampleRate * RING_SECONDS);
    private readonly left = new Float32Array(this.size);
    private readonly right = new Float32Array(this.size);
    private read = 0;
    private queued = 0;
    private playing = false;
    private target = Math.round(sampleRate * TARGET_MIN_SECONDS);
    private clean = 0;

    constructor() {
        super();
        this.port.onmessage = (event: MessageEvent<Message>) => {
            const message = event.data;
            if (message.kind === "reset") {
                this.queued = 0;
                this.playing = false;
                return;
            }
            this.push(message.left, message.right);
        };
    }

    private push(left: Float32Array, right: Float32Array): void {
        const count = Math.min(left.length, right.length, this.size);
        let write = (this.read + this.queued) % this.size;
        for (let index = 0; index < count; index++) {
            this.left[write] = left[index]!;
            this.right[write] = right[index]!;
            write = (write + 1) % this.size;
        }
        this.queued = Math.min(this.size, this.queued + count);
        // Fallen behind: keep only the target, the newest of it.
        const most = this.target + Math.round(sampleRate * SLACK_SECONDS);
        if (this.queued > most) {
            const dropped = this.queued - this.target;
            this.read = (this.read + dropped) % this.size;
            this.queued = this.target;
        }
    }

    process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
        const output = outputs[0];
        const outLeft = output?.[0];
        if (!output || !outLeft) return true;
        const outRight = output[1] ?? outLeft;
        if (!this.playing && this.queued >= this.target) this.playing = true;
        let written = 0;
        if (this.playing) {
            const take = Math.min(outLeft.length, this.queued);
            for (let index = 0; index < take; index++) {
                outLeft[index] = this.left[this.read]!;
                outRight[index] = this.right[this.read]!;
                this.read = (this.read + 1) % this.size;
            }
            this.queued -= take;
            written = take;
        }
        for (let index = written; index < outLeft.length; index++) {
            outLeft[index] = 0;
            outRight[index] = 0;
        }
        if (this.playing && written < outLeft.length) {
            // Ran dry: hold more before playing again.
            this.playing = false;
            this.clean = 0;
            this.target = Math.min(
                Math.round(sampleRate * TARGET_MAX_SECONDS),
                this.target + Math.round(sampleRate * TARGET_STEP_UP_SECONDS),
            );
        } else if (this.playing) {
            this.clean += outLeft.length;
            if (this.clean >= sampleRate * CLEAN_SECONDS) {
                this.clean = 0;
                this.target = Math.max(
                    Math.round(sampleRate * TARGET_MIN_SECONDS),
                    this.target - Math.round(sampleRate * TARGET_STEP_DOWN_SECONDS),
                );
            }
        }
        return true;
    }
}

registerProcessor("happy-screen-playback", ScreenPlaybackProcessor);
