/*
 * happy-stream-v1 input batches (screens.md, Input batches): the events a
 * viewer sends and their little-endian wire form, and the USB HID keyboard
 * usage (page 0x07) of each `KeyboardEvent.code`.
 */

/** One input event, as the host applies it. */
export type ScreenInputEvent =
    /** 0 to 65535 of the frame's width and height. */
    | { readonly kind: "moveAbs"; readonly x: number; readonly y: number }
    /** Device pixels, under pointer lock. */
    | { readonly kind: "moveRel"; readonly dx: number; readonly dy: number }
    /** The whole button state: left 1, right 2, middle 4, back 8, forward 16. */
    | { readonly kind: "buttons"; readonly mask: number }
    /** 120 is one notch; positive `dy` scrolls down, positive `dx` right. */
    | { readonly kind: "wheel"; readonly dx: number; readonly dy: number }
    | { readonly kind: "key"; readonly usage: number; readonly down: boolean }
    /** Composed text, at most 255 bytes of UTF-8. */
    | { readonly kind: "text"; readonly utf8: Uint8Array }
    /** One pad's whole state in the standard mapping. */
    | {
          readonly kind: "gamepad";
          readonly index: number;
          readonly buttons: number;
          readonly lx: number;
          readonly ly: number;
          readonly rx: number;
          readonly ry: number;
          readonly lt: number;
          readonly rt: number;
      }
    /** The whole set of keys held. */
    | { readonly kind: "held"; readonly usages: readonly number[] };

/** At most this many events go in one batch. */
export const SCREEN_INPUT_BATCH_EVENTS = 255;

const i16 = (value: number): number => Math.max(-32768, Math.min(32767, Math.round(value)));
const u16 = (value: number): number => Math.max(0, Math.min(65535, Math.round(value)));
const u8 = (value: number): number => Math.max(0, Math.min(255, Math.round(value)));

function eventBytes(event: ScreenInputEvent): number {
    switch (event.kind) {
        case "moveAbs":
        case "moveRel":
        case "wheel":
            return 5;
        case "buttons":
            return 2;
        case "key":
            return 4;
        case "text":
            return 2 + event.utf8.length;
        case "gamepad":
            return 16;
        case "held":
            return 2 + 2 * event.usages.length;
    }
}

/** `seq u64 ‖ viewerTime u64 ‖ count u8 ‖ events…`, little-endian. */
export function screenInputBatchEncode(
    seq: bigint,
    viewerTimeMicros: bigint,
    events: readonly ScreenInputEvent[],
): Uint8Array<ArrayBuffer> {
    const count = Math.min(events.length, SCREEN_INPUT_BATCH_EVENTS);
    let size = 17;
    for (let index = 0; index < count; index++) size += eventBytes(events[index]!);
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    view.setBigUint64(0, seq, true);
    view.setBigUint64(8, viewerTimeMicros, true);
    view.setUint8(16, count);
    let at = 17;
    for (let index = 0; index < count; index++) {
        const event = events[index]!;
        switch (event.kind) {
            case "moveAbs":
                view.setUint8(at, 0x01);
                view.setUint16(at + 1, u16(event.x), true);
                view.setUint16(at + 3, u16(event.y), true);
                break;
            case "moveRel":
                view.setUint8(at, 0x02);
                view.setInt16(at + 1, i16(event.dx), true);
                view.setInt16(at + 3, i16(event.dy), true);
                break;
            case "buttons":
                view.setUint8(at, 0x03);
                view.setUint8(at + 1, event.mask & 0x1f);
                break;
            case "wheel":
                view.setUint8(at, 0x04);
                view.setInt16(at + 1, i16(event.dx), true);
                view.setInt16(at + 3, i16(event.dy), true);
                break;
            case "key":
                view.setUint8(at, 0x05);
                view.setUint16(at + 1, event.usage, true);
                view.setUint8(at + 3, event.down ? 1 : 0);
                break;
            case "text":
                view.setUint8(at, 0x06);
                view.setUint8(at + 1, event.utf8.length);
                bytes.set(event.utf8, at + 2);
                break;
            case "gamepad":
                view.setUint8(at, 0x07);
                view.setUint8(at + 1, event.index);
                view.setUint32(at + 2, event.buttons >>> 0, true);
                view.setInt16(at + 6, i16(event.lx), true);
                view.setInt16(at + 8, i16(event.ly), true);
                view.setInt16(at + 10, i16(event.rx), true);
                view.setInt16(at + 12, i16(event.ry), true);
                view.setUint8(at + 14, u8(event.lt));
                view.setUint8(at + 15, u8(event.rt));
                break;
            case "held":
                view.setUint8(at, 0x08);
                view.setUint8(at + 1, event.usages.length);
                event.usages.forEach((usage, slot) =>
                    view.setUint16(at + 2 + 2 * slot, usage, true),
                );
                break;
        }
        at += eventBytes(event);
    }
    return bytes;
}

/** Splits composed text into Text events of at most 255 bytes, never inside a character. */
export function screenInputTextEvents(text: string): ScreenInputEvent[] {
    const encoder = new TextEncoder();
    const events: ScreenInputEvent[] = [];
    let chunk = "";
    for (const char of text) {
        if (encoder.encode(chunk + char).length > 255) {
            events.push({ kind: "text", utf8: encoder.encode(chunk) });
            chunk = "";
        }
        chunk += char;
    }
    if (chunk !== "") events.push({ kind: "text", utf8: encoder.encode(chunk) });
    return events;
}

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The HID keyboard usage of each `KeyboardEvent.code` the host can type. */
export const SCREEN_HID_USAGES: ReadonlyMap<string, number> = new Map<string, number>([
    ...[...letters].map((letter, index): [string, number] => [`Key${letter}`, 0x04 + index]),
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit): [string, number] => [
        `Digit${String(digit)}`,
        0x1d + digit,
    ]),
    ["Digit0", 0x27],
    ["Enter", 0x28],
    ["Escape", 0x29],
    ["Backspace", 0x2a],
    ["Tab", 0x2b],
    ["Space", 0x2c],
    ["Minus", 0x2d],
    ["Equal", 0x2e],
    ["BracketLeft", 0x2f],
    ["BracketRight", 0x30],
    ["Backslash", 0x31],
    ["IntlHash", 0x32],
    ["Semicolon", 0x33],
    ["Quote", 0x34],
    ["Backquote", 0x35],
    ["Comma", 0x36],
    ["Period", 0x37],
    ["Slash", 0x38],
    ["CapsLock", 0x39],
    ...Array.from({ length: 12 }, (_, index): [string, number] => [
        `F${String(index + 1)}`,
        0x3a + index,
    ]),
    ["PrintScreen", 0x46],
    ["ScrollLock", 0x47],
    ["Pause", 0x48],
    ["Insert", 0x49],
    ["Home", 0x4a],
    ["PageUp", 0x4b],
    ["Delete", 0x4c],
    ["End", 0x4d],
    ["PageDown", 0x4e],
    ["ArrowRight", 0x4f],
    ["ArrowLeft", 0x50],
    ["ArrowDown", 0x51],
    ["ArrowUp", 0x52],
    ["NumLock", 0x53],
    ["NumpadDivide", 0x54],
    ["NumpadMultiply", 0x55],
    ["NumpadSubtract", 0x56],
    ["NumpadAdd", 0x57],
    ["NumpadEnter", 0x58],
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit): [string, number] => [
        `Numpad${String(digit)}`,
        0x58 + digit,
    ]),
    ["Numpad0", 0x62],
    ["NumpadDecimal", 0x63],
    ["IntlBackslash", 0x64],
    ["ContextMenu", 0x65],
    ["Power", 0x66],
    ["NumpadEqual", 0x67],
    ...Array.from({ length: 12 }, (_, index): [string, number] => [
        `F${String(index + 13)}`,
        0x68 + index,
    ]),
    ["NumpadComma", 0x85],
    ["IntlRo", 0x87],
    ["KanaMode", 0x88],
    ["IntlYen", 0x89],
    ["Convert", 0x8a],
    ["NonConvert", 0x8b],
    ["Lang1", 0x90],
    ["Lang2", 0x91],
    ["ControlLeft", 0xe0],
    ["ShiftLeft", 0xe1],
    ["AltLeft", 0xe2],
    ["MetaLeft", 0xe3],
    ["ControlRight", 0xe4],
    ["ShiftRight", 0xe5],
    ["AltRight", 0xe6],
    ["MetaRight", 0xe7],
]);
