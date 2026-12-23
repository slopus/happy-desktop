/**
 * A recording's playback, carried between the tile it plays in and the full
 * viewer it opens in, so it goes on from the same moment in both directions.
 *
 * The two are separate elements in separate trees, and the open travels through
 * the conversation's store, which knows which recording is open but not where it
 * had got to. The tile leaves its playback here as it opens the viewer; the
 * viewer picks it up by address, and gives it back to that tile as it goes.
 * One viewer is open at a time, so one handoff is held.
 */
export type VideoPlayback = {
    readonly time: number;
    readonly playing: boolean;
    readonly volume: number;
    readonly muted: boolean;
    readonly rate: number;
};

type Handoff = {
    readonly url: string;
    readonly playback: VideoPlayback;
    readonly back: (playback: VideoPlayback) => void;
};

let held: Handoff | undefined;

/** What an element is doing now. A recording that has ended goes on from its start. */
export function videoPlaybackRead(element: HTMLVideoElement): VideoPlayback {
    return {
        time: element.ended ? 0 : element.currentTime,
        playing: !element.paused && !element.ended,
        volume: element.volume,
        muted: element.muted,
        rate: element.playbackRate,
    };
}

/** Everything but playing, which each player starts through its own command. */
export function videoPlaybackApply(element: HTMLVideoElement, playback: VideoPlayback): void {
    element.volume = playback.volume;
    element.muted = playback.muted;
    element.playbackRate = playback.rate;
    element.currentTime = playback.time;
}

/** The tile opens its recording; `back` receives the playback when the viewer leaves it. */
export function mediaVideoHandOver(handoff: Handoff): void {
    held = handoff;
}

/** Where the viewer should start `url`, if a tile handed it over. */
export function mediaVideoHandedOver(url: string): VideoPlayback | undefined {
    return held?.url === url ? held.playback : undefined;
}

/** The viewer leaves `url`: the tile that opened it takes the playback back. */
export function mediaVideoHandBack(url: string, playback: VideoPlayback): void {
    if (held?.url !== url) return;
    held = { ...held, playback };
    held.back(playback);
}
