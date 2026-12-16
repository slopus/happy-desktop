import { HAPPY_CALL_FRAME_SCHEME } from "happy-desktop-state";

/*
 * happy-calls-frame-v1: every media frame sealed end to end with the call's
 * key, which the relay never holds. WebCrypto does the work on the main
 * thread, where it runs on the platform's AES instructions.
 *
 * - Each sender's key is HKDF-SHA256 of the call key, with an empty salt and
 *   info `happy-calls-frame-v1/<participantId>/<track>`, to AES-256-GCM.
 * - The nonce is 4 zero bytes and the frame's counter, 8 bytes big-endian,
 *   from 0 for each participant's track and one more each frame.
 * - The additional data is the frame's hang timestamp in microseconds, 8
 *   bytes big-endian, which stays in the clear.
 * - A sealed frame is `0x01 || counter || ciphertext || tag`.
 */

const VERSION = 0x01;
const COUNTER_BYTES = 8;
const TAG_BYTES = 16;
const HEADER_BYTES = 1 + COUNTER_BYTES;
const encoder = new TextEncoder();

/** The call key, ready to derive each sender's key from; it is never used on frames itself. */
export async function callFrameKeyImport(keyBase64: string): Promise<CryptoKey> {
    let raw: Uint8Array<ArrayBuffer>;
    try {
        raw = Uint8Array.from(atob(keyBase64), (char) => char.charCodeAt(0));
    } catch {
        throw new Error("The call's media key is not base64.");
    }
    if (raw.length !== 32) throw new Error("The call's media key is not 32 bytes.");
    return crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
}

/** One sender's track key, derived once and never extractable. */
export function callFrameSenderKey(
    callKey: CryptoKey,
    participantId: string,
    track: string,
): Promise<CryptoKey> {
    return crypto.subtle.deriveKey(
        {
            name: "HKDF",
            hash: "SHA-256",
            salt: new Uint8Array(0),
            info: encoder.encode(`${HAPPY_CALL_FRAME_SCHEME}/${participantId}/${track}`),
        },
        callKey,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
    );
}

function nonceOf(counter: bigint): Uint8Array<ArrayBuffer> {
    const nonce = new Uint8Array(12);
    new DataView(nonce.buffer).setBigUint64(4, counter);
    return nonce;
}

function aadOf(timestampMicros: number): Uint8Array<ArrayBuffer> {
    const aad = new Uint8Array(8);
    new DataView(aad.buffer).setBigUint64(0, BigInt(timestampMicros));
    return aad;
}

/** Seals one frame's codec payload under its counter and timestamp. */
export async function callFrameSeal(
    key: CryptoKey,
    counter: bigint,
    timestampMicros: number,
    payload: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
    const sealed = await crypto.subtle.encrypt(
        {
            name: "AES-GCM",
            iv: nonceOf(counter),
            additionalData: aadOf(timestampMicros),
            tagLength: 128,
        },
        key,
        payload,
    );
    const frame = new Uint8Array(HEADER_BYTES + sealed.byteLength);
    frame[0] = VERSION;
    new DataView(frame.buffer).setBigUint64(1, counter);
    frame.set(new Uint8Array(sealed), HEADER_BYTES);
    return frame;
}

/** A frame opened: its counter and codec payload. */
export interface CallFrameOpened {
    readonly counter: bigint;
    readonly payload: Uint8Array<ArrayBuffer>;
}

/**
 * Opens one sealed frame, or `undefined` for anything that is not one sealed
 * with this key at this timestamp. Never throws.
 */
export async function callFrameOpen(
    key: CryptoKey,
    timestampMicros: number,
    frame: Uint8Array,
): Promise<CallFrameOpened | undefined> {
    if (frame.byteLength < HEADER_BYTES + TAG_BYTES || frame[0] !== VERSION) return undefined;
    const counter = new DataView(frame.buffer, frame.byteOffset, frame.byteLength).getBigUint64(1);
    try {
        const plain = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv: nonceOf(counter),
                additionalData: aadOf(timestampMicros),
                tagLength: 128,
            },
            key,
            frame.slice(HEADER_BYTES),
        );
        return { counter, payload: new Uint8Array(plain) };
    } catch {
        return undefined;
    }
}

/**
 * The next counter of each participant's track this window has sent, so a
 * media reopened under the same participant never reuses a nonce.
 */
const counters = new Map<string, bigint>();

/** Takes the next counter for a participant's track. */
export function callFrameCounterNext(participantId: string, track: string): bigint {
    const slot = `${participantId}/${track}`;
    const counter = counters.get(slot) ?? 0n;
    counters.set(slot, counter + 1n);
    return counter;
}
