import { applyMessageDelta } from "./applyMessageDelta.js";
import type { Timestamp } from "./protocol/common.js";
import type {
    MessageCreatedPayload,
    MessageDeletedPayload,
    MessageDeltaPayload,
    MessagePartialPayload,
    MessageUpdatedPayload,
    RunFinishedPayload,
} from "./protocol/events.js";
import type { Message } from "./protocol/messages.js";

/**
 * How long a dirty message waits for a whole copy before the client reads history instead. The
 * daemon sends a `message.partial` at most every 5 seconds while text streams.
 */
export const MESSAGE_PARTIAL_GRACE_MS = 7_000;

/** At most this many deltas wait for the whole copy that lets them apply; older ones drop. */
export const MESSAGE_STREAM_BUFFER_LIMIT = 512;

/**
 * What a client knows about one message against its stream.
 *
 * `applied` is the `seq` of the last delta the copy holds: `0` for a message just created, and
 * `null` when the copy came without one (history, a `message.updated` without `seq`, or a daemon
 * that does not number its deltas). With `null`, deltas apply by offset alone until a whole copy
 * with a `seq` arrives.
 */
export type MessageStream =
    | {
          readonly status: "live";
          readonly message: Message | undefined;
          readonly applied: number | null;
          /** When a delta first failed to apply; `null` while the copy is clean. */
          readonly dirtySince: Timestamp | null;
          /** Deltas that arrived while dirty, oldest first, waiting for a whole copy. */
          readonly buffered: readonly MessageDeltaPayload[];
      }
    /** Its run finished: deltas and partials are older than the final copy and change nothing. */
    | { readonly status: "settled"; readonly message: Message | undefined; readonly dirty: boolean }
    /** `message.deleted` removed it; only its next `message.created` brings it back. */
    | { readonly status: "deleted" };

/** One event, as the stream delivers it, that a message's stream state follows. */
export type MessageStreamEvent =
    | { readonly type: "message.created"; readonly payload: MessageCreatedPayload }
    /** Also how to apply a message read from history: a whole copy without `seq`. */
    | { readonly type: "message.updated"; readonly payload: MessageUpdatedPayload }
    | { readonly type: "message.partial"; readonly payload: MessagePartialPayload }
    | { readonly type: "message.delta"; readonly payload: MessageDeltaPayload }
    | { readonly type: "message.deleted"; readonly payload: MessageDeletedPayload }
    /** Feed it to every message of the finished run, and for a terminal run read from history. */
    | { readonly type: "run.finished"; readonly payload?: RunFinishedPayload };

const UNKNOWN: MessageStream = {
    applied: null,
    buffered: [],
    dirtySince: null,
    message: undefined,
    status: "live",
};

/**
 * Follows one message through its stream: deltas, periodic partials, and whole copies.
 *
 * Deltas arrive in order among themselves, but a partial may arrive before, between, or after
 * the deltas it holds. Each delta names the `seq` range it carries and each whole copy the `seq`
 * of the last delta it holds, so acceptance never guesses from text: a delta past the next `seq`
 * is a gap, which keeps the text, holds the delta, and waits for a whole copy; that copy then
 * releases every held delta after it. `now` dates a gap for `messageStreamRereadDue`.
 */
export function reduceMessageStream(
    stream: MessageStream | undefined,
    event: MessageStreamEvent,
    now: Timestamp,
): MessageStream {
    const current = stream ?? UNKNOWN;
    switch (event.type) {
        case "message.created":
            // A replayed creation never wipes a copy that has grown since.
            if (stream !== undefined && stream.status !== "deleted") return stream;
            return {
                applied: 0,
                buffered: [],
                dirtySince: null,
                message: event.payload.message,
                status: "live",
            };
        case "message.deleted":
            return { status: "deleted" };
        case "run.finished":
            if (current.status !== "live") return current;
            return {
                dirty: current.dirtySince !== null,
                message: current.message,
                status: "settled",
            };
        case "message.updated":
            if (current.status === "deleted") return current;
            if (current.status === "settled") {
                return { dirty: false, message: event.payload.message, status: "settled" };
            }
            return withWholeCopy(current, event.payload.message, event.payload.seq ?? null, now);
        case "message.partial": {
            if (current.status !== "live") return current;
            const { seq } = event.payload;
            const accepted =
                current.applied === null ||
                seq > current.applied ||
                (current.dirtySince !== null && seq >= current.applied);
            return accepted ? withWholeCopy(current, event.payload.message, seq, now) : current;
        }
        case "message.delta":
            if (current.status !== "live") return current;
            return withDelta(current, event.payload, now);
    }
}

/** Whether a message has waited out `graceMs` for a whole copy and must be read from history. */
export function messageStreamRereadDue(
    stream: MessageStream | undefined,
    now: Timestamp,
    graceMs: number = MESSAGE_PARTIAL_GRACE_MS,
): boolean {
    if (stream?.status === "settled") return stream.dirty;
    return (
        stream?.status === "live" &&
        stream.dirtySince !== null &&
        now - stream.dirtySince >= graceMs
    );
}

type LiveStream = Extract<MessageStream, { status: "live" }>;

function withWholeCopy(
    stream: LiveStream,
    message: Message,
    seq: number | null,
    now: Timestamp,
): MessageStream {
    let next: LiveStream = {
        applied: seq,
        buffered: [],
        dirtySince: null,
        message,
        status: "live",
    };
    for (const delta of stream.buffered) next = withDelta(next, delta, now);
    return next;
}

function withDelta(stream: LiveStream, delta: MessageDeltaPayload, now: Timestamp): LiveStream {
    const { applied } = stream;
    const last = delta.seq;
    if (applied !== null && last !== undefined) {
        // A duplicate holds nothing the copy lacks.
        if (last <= applied) return stream;
        // Only a delta starting at or before the next seq continues the copy.
        if ((delta.firstSeq ?? last) > applied + 1) return withGap(stream, delta, now);
    }
    // An exact continuation appends at its offset; an overlapping range appends its suffix past
    // the copy's end, when that is what its offset and text say.
    const result = applyMessageDelta(stream.message, delta);
    if (result.kind === "reconcile") return withGap(stream, delta, now);
    const next: LiveStream = {
        applied: last ?? null,
        buffered: [],
        dirtySince: null,
        message: result.message,
        status: "live",
    };
    // A copy that had stopped fitting mends here; what waited behind it may now apply too.
    let released = next;
    for (const held of stream.buffered) released = withDelta(released, held, now);
    return released;
}

function withGap(stream: LiveStream, delta: MessageDeltaPayload, now: Timestamp): LiveStream {
    const buffered = [...stream.buffered, delta].slice(-MESSAGE_STREAM_BUFFER_LIMIT);
    return { ...stream, buffered, dirtySince: stream.dirtySince ?? now };
}
