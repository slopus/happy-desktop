/**
 * Writes the sound of a person's message to a WAV file: 48 kHz, mono, 16-bit,
 * from the same samples the desktop app plays.
 *
 *     pnpm exec tsx scripts/human-chime-wav.ts [human.wav]
 */
import { writeFileSync } from "node:fs";
import {
    HUMAN_CHIME_SAMPLE_RATE,
    humanChimeSamples,
} from "../packages/happy-desktop-electron/sources/renderer/humanChimeSamples.js";

const samples = humanChimeSamples(HUMAN_CHIME_SAMPLE_RATE);
const data = Buffer.alloc(samples.length * 2);
samples.forEach((sample, index) => {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), index * 2);
});
const header = Buffer.alloc(44);
header.write("RIFF", 0, "ascii");
header.writeUInt32LE(36 + data.length, 4);
header.write("WAVEfmt ", 8, "ascii");
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(HUMAN_CHIME_SAMPLE_RATE, 24);
header.writeUInt32LE(HUMAN_CHIME_SAMPLE_RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36, "ascii");
header.writeUInt32LE(data.length, 40);
const path = process.argv[2] ?? "human.wav";
writeFileSync(path, Buffer.concat([header, data]));
console.log(`${path}: ${String(samples.length)} samples at ${String(HUMAN_CHIME_SAMPLE_RATE)} Hz`);
