import {
    reduceMessageStream,
    type Message,
    type MessageStream,
    type MessageStreamEvent,
} from "@slopus/happy-agent-client";

/**
 * One agent message as a session holds it: the copy shown, and its stream as
 * `reduceMessageStream` follows it. The copy is the stream's own whenever the stream holds one.
 *
 * `proofs/HappyDesktop/MessageStream.lean` models this, and `agentMessageFollow.vectors.test.ts`
 * replays the vectors it generates against it.
 */
export interface AgentMessageFollowed {
    readonly shown: Message | undefined;
    readonly stream: MessageStream | undefined;
}

/**
 * A message's stream, begun from the copy shown when this connection followed none of it: a
 * copy whose `seq` is unknown, settled already when its run has finished.
 */
export function agentMessageStream(
    followed: AgentMessageFollowed,
    runFinished: boolean,
    now: number,
): MessageStream | undefined {
    const { shown, stream } = followed;
    if (stream !== undefined) {
        // A reply beside the stream replaced the copy shown; the stream counts on from it.
        if (stream.status === "deleted" || shown === undefined || stream.message === shown)
            return stream;
        return { ...stream, message: shown };
    }
    if (shown === undefined) return undefined;
    const copy = reduceMessageStream(
        undefined,
        { type: "message.updated", payload: { agentId: "", runId: "", message: shown } },
        now,
    );
    return runFinished ? reduceMessageStream(copy, { type: "run.finished" }, now) : copy;
}

/**
 * Follows one event of an agent message's stream. Whole copies replace the copy shown, deltas
 * continue it by `seq`, and `message.deleted` hides it until its next `message.created`. The
 * result is `followed` itself when the event changes nothing.
 */
export function agentMessageFollow(
    followed: AgentMessageFollowed,
    runFinished: boolean,
    event: MessageStreamEvent,
    now: number,
): AgentMessageFollowed {
    // A replayed creation never replaces a copy already shown.
    if (event.type === "message.created" && followed.shown !== undefined) return followed;
    const stream = agentMessageStream(followed, runFinished, now);
    const next = reduceMessageStream(stream, event, now);
    if (next === stream) {
        // A creation over deltas that came first shows its copy; the stream they left counts on.
        if (event.type === "message.created") return { shown: event.payload.message, stream };
        return followed;
    }
    if (next.status === "deleted") return { shown: undefined, stream: next };
    return { shown: next.message ?? followed.shown, stream: next };
}

/**
 * A message whose run finished: its stream takes no more deltas or partials. Only a stream this
 * connection follows settles here; one begun later from the copy shown starts settled.
 */
export function agentMessageSettle(
    followed: AgentMessageFollowed,
    now: number,
): AgentMessageFollowed {
    const { shown, stream } = followed;
    if (shown === undefined || stream?.status !== "live") return followed;
    return { shown, stream: reduceMessageStream(stream, { type: "run.finished" }, now) };
}

/**
 * The streams a history read keeps: only the deletions of messages it does not hold, so a stale
 * delta or partial that arrives after the read cannot bring a deleted message back. Every other
 * message starts again from the copy the read shows.
 */
export function agentMessageStreamsAfterRead(
    streams: ReadonlyMap<string, MessageStream>,
    read: ReadonlySet<string>,
): Map<string, MessageStream> {
    const kept = new Map<string, MessageStream>();
    for (const [id, stream] of streams)
        if (stream.status === "deleted" && !read.has(id)) kept.set(id, stream);
    return kept;
}
