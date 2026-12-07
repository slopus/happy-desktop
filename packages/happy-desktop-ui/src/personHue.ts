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
