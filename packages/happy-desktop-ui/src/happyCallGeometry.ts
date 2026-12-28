import type { ConversationCallEntry } from "happy-desktop-state";

/**
 * A call card's head: a 40px slot 11px inside its 1px hairline on every side,
 * as a chat file card stands (`FileAttachment` `variant="chat"`).
 */
export const HAPPY_CALL_CARD_HEAD_HEIGHT = 64;
/** A band under the head: its hairline, then 28px of content 11px from every edge. */
export const HAPPY_CALL_CARD_SECTION_HEIGHT = 51;

/** A call card's whole height, from how many bands it has under its head. */
export function happyCallCardHeight(sections: number): number {
    return HAPPY_CALL_CARD_HEAD_HEIGHT + sections * HAPPY_CALL_CARD_SECTION_HEIGHT;
}

/**
 * What a call's card holds under its head: joining while the call goes on,
 * its recording once it has ended, or nothing for a call that never connected
 * or was never recorded.
 */
export function happyCallEntryBand(entry: ConversationCallEntry): "join" | "recording" | undefined {
    const call = entry.call;
    // A call not read yet, or gone, is its head alone.
    if (call.status === "loading" || call.status === "unavailable") return undefined;
    if (call.status !== "ended") return "join";
    return call.outcome === "connected" && call.recording.status !== "none"
        ? "recording"
        : undefined;
}

/** A call's card's whole height in the transcript, fixed by its state. */
export function happyCallEntryCardHeight(entry: ConversationCallEntry): number {
    return happyCallCardHeight(happyCallEntryBand(entry) === undefined ? 0 : 1);
}
