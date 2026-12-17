/**
 * A one-time code in groups, as authenticator apps show it: six digits as
 * `123 456`, seven as `123 4567`, eight as `1234 5678`. Spaces are only
 * drawn; copying takes the code without them.
 */
export function oneTimeCodeGroups(code: string): readonly string[] {
    if (code.length < 6) return [code];
    const split = Math.floor(code.length / 2);
    return [code.slice(0, split), code.slice(split)];
}

/**
 * Whole seconds a code has left at `now`, counting a started second as one,
 * so it reads 30 the moment it arrives and 1 in its last second. Zero once it
 * has expired. Both times are on the same clock.
 */
export function oneTimeCodeSecondsLeft(expiresAt: number, now: number): number {
    return Math.max(0, Math.ceil((expiresAt - now) / 1_000));
}
