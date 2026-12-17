import { useCallback } from "react";

import { reducedMotionGet } from "./reducedMotion";

/**
 * A message drawn this long after it was written arrived while the reader
 * watched. Anything older (history, a chat opened again, a row scrolled back
 * into view) is simply there.
 */
const ARRIVAL_FRESH_MS = 1_000;
/**
 * How far ahead of this machine's clock a message's time may be and still
 * count as just written: the server's clock writes others' messages.
 */
const ARRIVAL_SKEW_MS = 10_000;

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

/**
 * Rows that have already come in. A row whose time is restated (a local echo
 * taking the server's time) or that is attached again as its chat is shown
 * keeps its arrival rather than starting it over.
 */
const arrived = new WeakSet<Element>();

/**
 * The ref a message's root takes to come in when it was written a moment
 * ago. It reads the clock when the row is attached, which is when the reader
 * first sees it: a chat kept out of sight attaches its rows again as it is
 * shown, by when they are old.
 *
 * The callback keeps one identity for the message's time and side. A new one
 * on every render would detach and attach the ref again, and a reply
 * streaming in would start its arrival over on every delta.
 */
export function useMessageArrival(
    arrivedAt: number | undefined,
    own: boolean,
): (element: HTMLElement | null) => void {
    return useCallback(
        (element: HTMLElement | null) => {
            if (!element || arrived.has(element)) return;
            arrived.add(element);
            if (arrivedAt === undefined || typeof element.animate !== "function") return;
            const age = Date.now() - arrivedAt;
            if (!(age <= ARRIVAL_FRESH_MS && age >= -ARRIVAL_SKEW_MS) || reducedMotionGet()) return;
            element.animate(
                own ? ARRIVAL_SENT : ARRIVAL_RECEIVED,
                own ? ARRIVAL_SENT_TIMING : ARRIVAL_RECEIVED_TIMING,
            );
        },
        [arrivedAt, own],
    );
}
