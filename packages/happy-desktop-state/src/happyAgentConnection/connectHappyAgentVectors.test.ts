import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import type { Message } from "@slopus/happy-agent-client";
import { connectHappyAgent } from "./connectHappyAgent.js";
import type { ChatElement, HappyAgentConnection } from "./types.js";
import {
    fakeAgentMessage,
    fakeHappyAgentDaemonCreate,
    fakeRun,
} from "../testing/fakeHappyAgentDaemon.js";

// Written by `lake exe vectors` in `proofs/`; see `proofs/README.md`.
const { traces } = JSON.parse(
    readFileSync(
        new URL("../../../../proofs/vectors/message_stream.json", import.meta.url),
        "utf8",
    ),
) as { traces: readonly JournalTrace[] };

type Content = readonly string[];

type JournalEvent =
    | { readonly kind: "created"; readonly content: Content }
    | { readonly kind: "updated"; readonly seq: number | null; readonly content: Content }
    | { readonly kind: "partial"; readonly seq: number; readonly content: Content }
    | {
          readonly kind: "delta";
          readonly blockIndex: number;
          readonly offset: number;
          readonly append: string;
          readonly seq: number | null;
          readonly firstSeq: number | null;
      }
    | { readonly kind: "finished" };

interface JournalTrace {
    readonly name: string;
    readonly events: readonly JournalEvent[];
    /** Every state the daemon's message had, oldest first. */
    readonly daemon: readonly Content[];
}

const openConnections: HappyAgentConnection[] = [];

afterEach(() => {
    for (const connection of openConnections.splice(0)) connection.close();
});

const messageOf = (content: Content): Message =>
    fakeAgentMessage({ id: "a1", content: content.map((text) => ({ type: "text", text })) });

const agentTexts = (elements: readonly ChatElement[]): readonly string[] =>
    elements.flatMap((element) => (element.kind === "agent_text" ? [element.text] : []));

// The journal's traces end to end: each event the transport let through reaches the connection
// from the fake daemon, whose history holds the newest state the daemon had sent, for every read
// the connection makes on its own. What the session shows is always a state the daemon's
// message had, and in the end its last.
it.each(
    traces
        .filter((trace) => trace.name.startsWith("journal-"))
        .map((trace) => [trace.name, trace] as const),
)("%s shows only the daemon's states, and its last", async (_name, trace) => {
    const daemon = fakeHappyAgentDaemonCreate();
    const connection = connectHappyAgent({
        endpoint: "http://happy-agent.test/",
        token: "token",
        client: daemon.client,
        wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
        now: () => 1_000,
    });
    openConnections.push(connection);
    const project = daemon.projectSeed({ id: "project-a" });
    const sessionId = daemon.agentSeed(project.id, { id: "agent-a" }).id;
    connection.connectGroups({ onChange() {}, onError() {} });
    const shown: (readonly string[])[] = [];
    let live = false;
    connection.connectSession({
        sessionId,
        onChange(elements, session) {
            live = session?.connection === "live";
            shown.push(agentTexts(elements));
        },
        onDelta() {},
        onError() {},
    });
    await vi.waitFor(() => expect(live).toBe(true));

    const run = fakeRun({ id: "r1", status: "running" });
    daemon.historySet(sessionId, [run]);
    daemon.eventEmit("run.started", { agentId: sessionId, run, acceptedMessageIds: [] });
    const last = trace.daemon.length - 1;
    let reached = 0;
    let finished = false;
    for (const event of trace.events) {
        // The daemon is at least as far as everything the transport delivered.
        reached = Math.max(
            reached,
            event.kind === "delta" || event.kind === "partial"
                ? (event.seq ?? 0)
                : event.kind === "created"
                  ? 0
                  : last,
        );
        finished ||= event.kind === "finished";
        daemon.historySet(sessionId, [
            fakeRun({
                id: "r1",
                status: finished ? "completed" : "running",
                endedAt: finished ? 2 : null,
                messages: [messageOf(trace.daemon[reached]!)],
            }),
        ]);
        switch (event.kind) {
            case "created":
                daemon.eventEmit("message.created", {
                    agentId: sessionId,
                    runId: "r1",
                    message: messageOf(event.content),
                });
                break;
            case "updated":
                daemon.eventEmit("message.updated", {
                    agentId: sessionId,
                    runId: "r1",
                    message: messageOf(event.content),
                    ...(event.seq === null ? {} : { seq: event.seq }),
                });
                break;
            case "partial":
                daemon.eventEmit("message.partial", {
                    agentId: sessionId,
                    runId: "r1",
                    message: messageOf(event.content),
                    seq: event.seq,
                });
                break;
            case "delta":
                daemon.eventEmit("message.delta", {
                    agentId: sessionId,
                    runId: "r1",
                    messageId: "a1",
                    blockIndex: event.blockIndex,
                    offset: event.offset,
                    append: event.append,
                    ...(event.seq === null ? {} : { seq: event.seq }),
                    ...(event.firstSeq === null ? {} : { firstSeq: event.firstSeq }),
                });
                break;
            case "finished":
                daemon.eventEmit("run.finished", {
                    agentId: sessionId,
                    run: fakeRun({ id: "r1", status: "completed", endedAt: 2 }),
                });
                break;
        }
        // Let the connection take the event before the daemon moves on.
        await new Promise((resolve) => setTimeout(resolve, 0));
    }

    const states = trace.daemon.map((content) => JSON.stringify(content));
    await vi.waitFor(() => expect(shown.at(-1)).toEqual(trace.daemon[last]));
    for (const texts of shown)
        if (texts.length > 0) expect(states).toContain(JSON.stringify(texts));
});
