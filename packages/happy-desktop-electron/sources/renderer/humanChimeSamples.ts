/** How long the sound for a person's message lasts, in seconds. */
export const HUMAN_CHIME_SECONDS = 0.4;
/** The rate the recipe is stated at; any other rate renders the same sound. */
export const HUMAN_CHIME_SAMPLE_RATE = 48_000;

const NOTES = [
    { frequency: 880.0, start: 0, gain: 1 },
    { frequency: 1174.66, start: 0.085, gain: 0.8 },
] as const;
const ATTACK_SECONDS = 0.004;
const DECAY_SECONDS = 0.07;
const OVERTONE_GAIN = 0.25;
const OVERTONE_DECAY_SECONDS = 0.012;
/** -6 dBFS. */
const PEAK = 0.5012;
const FADE_SECONDS = 0.01;

/**
 * The sound of a message from a person: A5 then D6, each a sine with a short
 * click of its fourth harmonic, a 4 ms attack and a 70 ms decay. The peak is
 * normalised to -6 dBFS and the last 10 ms fade to silence.
 *
 * This is the one statement of the recipe: the app plays these samples and
 * `scripts/human-chime-wav.ts` writes the same ones to `human.wav`, which the
 * other clients ship.
 */
export function humanChimeSamples(sampleRate: number = HUMAN_CHIME_SAMPLE_RATE): Float32Array {
    const length = Math.round(sampleRate * HUMAN_CHIME_SECONDS);
    const samples = new Float32Array(length);
    let peak = 0;
    for (let index = 0; index < length; index += 1) {
        const time = index / sampleRate;
        let value = 0;
        for (const note of NOTES) {
            const local = time - note.start;
            if (local < 0) continue;
            const envelope =
                local < ATTACK_SECONDS
                    ? local / ATTACK_SECONDS
                    : Math.exp(-(local - ATTACK_SECONDS) / DECAY_SECONDS);
            const phase = 2 * Math.PI * note.frequency * local;
            value +=
                note.gain *
                envelope *
                (Math.sin(phase) +
                    OVERTONE_GAIN *
                        Math.exp(-local / OVERTONE_DECAY_SECONDS) *
                        Math.sin(4 * phase));
        }
        samples[index] = value;
        peak = Math.max(peak, Math.abs(value));
    }
    const fade = Math.round(sampleRate * FADE_SECONDS);
    const scale = peak === 0 ? 0 : PEAK / peak;
    for (let index = 0; index < length; index += 1) {
        const left = length - 1 - index;
        samples[index] = (samples[index] ?? 0) * scale * (left < fade ? left / fade : 1);
    }
    return samples;
}
