/**
 * The hues a person can take wherever they are told apart by colour: the ring
 * around their face among a page's viewers, and their name inside their
 * bubbles in a channel. Each is one of the theme's solid tile roles
 * (`--happy-tile-<hue>`), legible on a surface and on an incoming bubble in
 * every appearance.
 */
export const PERSON_HUES = ["blue", "green", "orange", "indigo", "purple", "red", "teal"] as const;
export type PersonHue = (typeof PERSON_HUES)[number];

/**
 * The same hue for a person everywhere, from nothing but their user ID: the
 * 32-bit `hash * 31 + code unit` hash of the ID, its absolute value modulo
 * the palette's length.
 */
export function personHue(userId: string): PersonHue {
    let hash = 0;
    for (let index = 0; index < userId.length; index += 1)
        hash = (Math.imul(hash, 31) + userId.charCodeAt(index)) | 0;
    return PERSON_HUES[Math.abs(hash) % PERSON_HUES.length]!;
}

/** How many name colours there are; see `--happy-person-name-<index>` in theme.css. */
export const PERSON_NAME_TONES = 7;
export type PersonNameTone = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const utf8 = new TextEncoder();

/**
 * The colour of a person's name inside their bubbles, the same on every
 * platform: the unsigned 32-bit FNV-1a hash of the user ID's UTF-8 bytes,
 * modulo the palette's length.
 */
export function personNameTone(userId: string): PersonNameTone {
    let hash = 0x811c9dc5;
    for (const byte of utf8.encode(userId)) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
    return (hash % PERSON_NAME_TONES) as PersonNameTone;
}
