/**
 * One drag along a recording's timeline.
 *
 * The recording is held still while the timeline is in the reader's hand, and
 * carries on from where they let go if it was playing when they took it. Seeks
 * go one at a time: a pointer reports far faster than a decoder can seek, and a
 * new seek cancels the one before it, so asking on every report would leave the
 * picture frozen until the drag ends. Only the latest position waits its turn.
 */
export type VideoScrub = {
    readonly to: (seconds: number) => void;
    /** Lets go, landing on the last position. Says whether playback carries on. */
    readonly end: (onRefused: () => void) => boolean;
};

export function videoScrubStart(element: HTMLVideoElement): VideoScrub {
    const resume = !element.paused && !element.ended;
    let target: number | undefined;
    const next = () => {
        if (target === undefined || element.seeking) return;
        const seconds = target;
        target = undefined;
        element.currentTime = seconds;
    };
    element.addEventListener("seeked", next);
    element.pause();
    return {
        to: (seconds) => {
            target = seconds;
            next();
        },
        end: (onRefused) => {
            element.removeEventListener("seeked", next);
            if (target !== undefined) element.currentTime = target;
            // Playing from the very end would start the recording over.
            if (!resume || element.currentTime >= element.duration) return false;
            element.play().catch(onRefused);
            return true;
        },
    };
}
