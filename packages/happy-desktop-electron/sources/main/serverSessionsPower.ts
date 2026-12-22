import type { ServerSessions } from "./serverSessions";

/** After a wake the network takes a moment to return; refreshes wait this long for it. */
const SETTLE_MS = 2_500;

/**
 * When team-server sign-ins may refresh on their own: while the computer is
 * awake and its screen unlocked. macOS resumes a sleeping computer for moments
 * at a time behind its locked screen (DarkWake), so a resume alone does not
 * mean anyone is there; a refresh sent then can be answered after the computer
 * is asleep again, which loses the replacement token and the sign-in.
 */
export interface ServerSessionsPower {
    suspended(): void;
    resumed(): void;
    screenLocked(): void;
    screenUnlocked(): void;
    /** Someone is at the computer: ends a pause whose unlock was never heard. */
    windowFocused(): void;
}

export function serverSessionsPowerCreate(deps: {
    readonly sessions: Pick<ServerSessions, "pause" | "wake">;
    /** Whether the system says its screen is locked now. */
    screenLocked(): boolean;
}): ServerSessionsPower {
    let locked = deps.screenLocked();
    let paused = false;
    let settling: ReturnType<typeof setTimeout> | undefined;

    const pause = (): void => {
        clearTimeout(settling);
        settling = undefined;
        paused = true;
        deps.sessions.pause();
    };
    const settle = (): void => {
        clearTimeout(settling);
        settling = setTimeout(() => {
            settling = undefined;
            paused = false;
            deps.sessions.wake();
        }, SETTLE_MS);
        settling.unref?.();
    };

    if (locked) pause();
    return {
        suspended: pause,
        resumed() {
            if (locked || deps.screenLocked()) pause();
            else settle();
        },
        screenLocked() {
            locked = true;
            pause();
        },
        screenUnlocked() {
            locked = false;
            settle();
        },
        windowFocused() {
            if (!paused || settling || deps.screenLocked()) return;
            locked = false;
            settle();
        },
    };
}
