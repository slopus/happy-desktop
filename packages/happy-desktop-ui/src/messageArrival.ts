import { useCallback } from "react";

import { reducedMotionGet } from "./reducedMotion";

/**
 * A message drawn this long after it arrived came in while the reader watched.
 * Anything older (a chat kept out of sight and shown again, a row scrolled
 * back into view) is simply there.
 */
const ARRIVAL_FRESH_MS = 1_000;

/**
 * The reader's own message grows out from its top corner and settles at full
 * size, so its top edge is where the send placed it from the first frame
 * (30% down the viewport, `09-chat-surface.md`); anyone else's, a person's or
 * an agent's, eases up into its place.
 * Opacity and transform only, so the animation runs on the compositor and
 * the row's box is where it ends from the first frame: nothing around it is
 * laid out again, and only the new message moves.
 */
const ARRIVAL_SENT: Keyframe[] = [
    { opacity: 0, transform: "scale(0.94)" },
    { opacity: 1, transform: "none" },
];
const ARRIVAL_RECEIVED: Keyframe[] = [
    { opacity: 0, transform: "translateY(8px)" },
    { opacity: 1, transform: "none" },
];
const ARRIVAL_SENT_TIMING: KeyframeAnimationOptions = {
    duration: 320,
    easing: "cubic-bezier(0.2, 0.9, 0.25, 1.15)",
};
const ARRIVAL_RECEIVED_TIMING: KeyframeAnimationOptions = {
    duration: 260,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
};

/** When a message came in, as its store stamped it: one object per arrival. */
export interface MessageArrival {
    /** On the monotonic clock (`performance.now()`). */
    readonly at: number;
}

/**
 * Arrivals that have played. An arrival is one object for its message, so a
 * row attached again under a new node, as a chat shown again remounts it, or
 * replaced by the server's copy of a send, keeps its arrival rather than
 * starting it over.
 */
const played = new WeakSet<MessageArrival>();

/**
 * The ref a message's root takes to come in when it arrived a moment ago.
 * `arrival` is the store's stamp for a message that came in live or was sent
 * here; history has none. The
 * clock is read when the row is attached, which is when the reader first sees
 * it: a chat kept out of sight attaches its rows as it is shown, by when they
 * are old.
 *
 * The callback keeps one identity for the message's arrival and side. A new one
 * on every render would detach and attach the ref again, and a reply
 * streaming in would start its arrival over on every delta.
 */
export function useMessageArrival(
    arrival: MessageArrival | undefined,
    own: boolean,
): (element: HTMLElement | null) => void {
    return useCallback(
        (element: HTMLElement | null) => {
            if (!element || arrival === undefined || played.has(arrival)) return;
            played.add(arrival);
            if (typeof element.animate !== "function") return;
            if (performance.now() - arrival.at > ARRIVAL_FRESH_MS || reducedMotionGet()) return;
            element.animate(
                own ? ARRIVAL_SENT : ARRIVAL_RECEIVED,
                own ? ARRIVAL_SENT_TIMING : ARRIVAL_RECEIVED_TIMING,
            );
        },
        [arrival, own],
    );
}
