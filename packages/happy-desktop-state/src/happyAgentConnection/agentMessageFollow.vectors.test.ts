import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
    messageStreamRereadDue,
    type Agent,
    type Message,
    type MessageDeltaPayload,
    type MessageStream,
    type MessageStreamEvent,
} from "@slopus/happy-agent-client";
import {
    agentMessageFollow,
    agentMessageSettle,
    agentMessageStreamsAfterRead,
    type AgentMessageFollowed,
} from "./agentMessageFollow.js";
import { agentScopeNewest, repositoryShownFold, type RepositoryShown } from "./agentScope.js";
import { versionNewer } from "./agentSubtasks.js";
import { fakeAgentMessage } from "../testing/fakeHappyAgentDaemon.js";

// Written by `lake exe vectors` in `proofs/`; see `proofs/README.md`.
const vectors = (name: string): unknown =>
    JSON.parse(
        readFileSync(new URL(`../../../../proofs/vectors/${name}`, import.meta.url), "utf8"),
    );

type Content = readonly string[];

interface DeltaVector {
    readonly kind: "delta";
    readonly blockIndex: number;
    readonly offset: number;
    readonly append: string;
    readonly seq: number | null;
    readonly firstSeq: number | null;
}

type EventVector =
    | { readonly kind: "created"; readonly content: Content }
    | { readonly kind: "updated"; readonly seq: number | null; readonly content: Content }
    | { readonly kind: "partial"; readonly seq: number; readonly content: Content }
    | DeltaVector
    | { readonly kind: "deleted" }
    | { readonly kind: "finished" }
    | { readonly kind: "reread"; readonly content: Content | null; readonly runFinished: boolean };

interface TraceVector {
    readonly name: string;
    readonly events: readonly EventVector[];
    readonly expected: readonly unknown[];
}

const MESSAGE_ID = "a1";
const RUN_ID = "r1";
const AGENT_ID = "agent-a";

const messageOf = (content: Content): Message =>
    fakeAgentMessage({ id: MESSAGE_ID, content: content.map((text) => ({ type: "text", text })) });

const contentOf = (message: Message | undefined): Content | null =>
    message === undefined
        ? null
        : message.content.map((block) => (block.type === "text" ? block.text : "?"));

const deltaPayloadOf = (delta: DeltaVector): MessageDeltaPayload => ({
    agentId: AGENT_ID,
    runId: RUN_ID,
    messageId: MESSAGE_ID,
    blockIndex: delta.blockIndex,
    offset: delta.offset,
    append: delta.append,
    ...(delta.seq === null ? {} : { seq: delta.seq }),
    ...(delta.firstSeq === null ? {} : { firstSeq: delta.firstSeq }),
});

const deltaVectorOf = (delta: MessageDeltaPayload): DeltaVector => ({
    kind: "delta",
    blockIndex: delta.blockIndex,
    offset: delta.offset,
    append: delta.append,
    seq: delta.seq ?? null,
    firstSeq: delta.firstSeq ?? null,
});

/** The model's buffer: every held delta while few, else how many and the first and last. */
const bufferedOf = (buffered: readonly MessageDeltaPayload[]) =>
    buffered.length <= 16
        ? { count: buffered.length, deltas: buffered.map(deltaVectorOf) }
        : {
              count: buffered.length,
              first: deltaVectorOf(buffered[0]!),
              last: deltaVectorOf(buffered[buffered.length - 1]!),
          };

const streamOf = (stream: MessageStream | undefined) => {
    if (stream === undefined) return { status: null };
    if (stream.status === "deleted") return { status: "deleted" };
    if (stream.status === "settled")
        return { status: "settled", content: contentOf(stream.message), dirty: stream.dirty };
    return {
        status: "live",
        content: contentOf(stream.message),
        applied: stream.applied,
        dirty: stream.dirtySince !== null,
        buffered: bufferedOf(stream.buffered),
    };
};

const eventOf = (
    event: Exclude<EventVector, { kind: "finished" | "reread" }>,
): MessageStreamEvent => {
    switch (event.kind) {
        case "created":
            return {
                type: "message.created",
                payload: { agentId: AGENT_ID, runId: RUN_ID, message: messageOf(event.content) },
            };
        case "updated":
            return {
                type: "message.updated",
                payload: {
                    agentId: AGENT_ID,
                    runId: RUN_ID,
                    message: messageOf(event.content),
                    ...(event.seq === null ? {} : { seq: event.seq }),
                },
            };
        case "partial":
            return {
                type: "message.partial",
                payload: {
                    agentId: AGENT_ID,
                    runId: RUN_ID,
                    message: messageOf(event.content),
                    seq: event.seq,
                },
            };
        case "delta":
            return { type: "message.delta", payload: deltaPayloadOf(event) };
        case "deleted":
            return {
                type: "message.deleted",
                payload: { agentId: AGENT_ID, runId: RUN_ID, messageId: MESSAGE_ID },
            };
    }
};

describe("the message stream model's vectors", () => {
    const { traces } = vectors("message_stream.json") as { traces: readonly TraceVector[] };

    it("cover every kind of trace", () => {
        expect(traces.length).toBeGreaterThan(300);
    });

    // The connection's per-message steps, as `MessageStream.step` models them: a run's end
    // settles, a history read shows its copy and keeps only a deletion it does not contradict,
    // and every other event is followed.
    it.each(traces.map((trace) => [trace.name, trace] as const))("%s", (_name, trace) => {
        let followed: AgentMessageFollowed = { shown: undefined, stream: undefined };
        let runFinished = false;
        trace.events.forEach((event, at) => {
            const now = 1_000 + at;
            if (event.kind === "finished") {
                followed = agentMessageSettle(followed, now);
                runFinished = true;
            } else if (event.kind === "reread") {
                const shown = event.content === null ? undefined : messageOf(event.content);
                const streams = new Map<string, MessageStream>();
                if (followed.stream !== undefined) streams.set(MESSAGE_ID, followed.stream);
                const kept = agentMessageStreamsAfterRead(
                    streams,
                    new Set(shown === undefined ? [] : [MESSAGE_ID]),
                );
                followed = { shown, stream: kept.get(MESSAGE_ID) };
                runFinished = event.runFinished;
            } else {
                followed = agentMessageFollow(followed, runFinished, eventOf(event), now);
            }
            expect({
                at,
                shown: contentOf(followed.shown),
                stream: streamOf(followed.stream),
                runFinished,
                // Once the grace has passed.
                rereadDue: messageStreamRereadDue(followed.stream, Number.MAX_SAFE_INTEGER),
            }).toEqual({ at, ...(trace.expected[at] as object) });
        });
    });
});

describe("the agent store model's vectors", () => {
    const { agents, scopes } = vectors("agent_store.json") as {
        agents: readonly { copies: readonly (number | null)[]; kept: number | null }[];
        scopes: readonly { read: number; events: readonly number[]; shown: number }[];
    };
    // UUIDv7-shaped, so the greater number is the greater version.
    const versionOf = (version: number): string =>
        `01900000-0000-7000-8000-${version.toString(16).padStart(12, "0")}`;

    it.each(agents.map((agent, at) => [at, agent] as const))(
        "keeps the newest of an agent's copies, %i",
        (_at, { copies, kept }) => {
            const id = "agent-a";
            // A copy made here before the server named one carries its ID as its version.
            const copyOf = (version: number | null) => ({
                id,
                version: version === null ? id : versionOf(version),
            });
            let held = copyOf(null);
            for (const copy of copies.map(copyOf)) if (versionNewer(copy, held)) held = copy;
            expect(held.version).toBe(copyOf(kept).version);
        },
    );

    it.each(scopes.map((scope, at) => [at, scope] as const))(
        "names a scope by the newest of its read and its repository's events, %i",
        (_at, { read, events, shown }) => {
            const repositories = new Map<string, RepositoryShown>();
            for (const version of events) {
                const next = repositoryShownFold(repositories, {
                    repositoryId: "repository-a",
                    previousVersion: versionOf(0),
                    version: versionOf(version),
                    changes: { name: `name-${version}`, updatedAt: 0 },
                });
                repositories.set(next!.repositoryId, next!.shown);
            }
            const agent = {
                id: "agent-a",
                scope: {
                    repositoryId: "repository-a",
                    repositoryVersion: versionOf(read),
                    name: `name-${read}`,
                },
            } as unknown as Agent;
            const scoped = agentScopeNewest(agent, repositories) as unknown as {
                scope: { name: string };
            };
            expect(scoped.scope.name).toBe(`name-${shown}`);
        },
    );
});
