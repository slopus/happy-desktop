import { afterEach, expect, it, vi } from "vitest";
import type { MessageMode } from "@slopus/happy-agent-client";
import { connectHappyAgent } from "./connectHappyAgent.js";
import type { HappyAgentConnection, SessionState } from "./types.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";

/* An older daemon may still hold a session on a retired access level. It reads
 * as Auto, and only Auto or Full access is ever sent back. */

const openConnections: HappyAgentConnection[] = [];

afterEach(() => {
    for (const connection of openConnections.splice(0)) connection.close();
});

it.each(["read_only", "workspace_write"] as const)(
    "reads a session held on %s as Auto and never sends it back",
    async (retired) => {
        const daemon = fakeHappyAgentDaemonCreate();
        const task = daemon.taskSeed({ id: "task_legacy", name: "Legacy", joinedKey: "5" });
        const agentId = task.agent.id;
        const saved: MessageMode = {
            effort: "medium",
            modelId: "test-model",
            permissionMode: retired,
            providerId: "test-provider",
            serviceTier: null,
        };
        daemon.modeSeed(agentId, saved);
        daemon.draftSeed(agentId, { value: { ...saved, text: "" }, updatedAt: 100 });
        const connection = connectHappyAgent({
            endpoint: "http://happy-agent.test/",
            token: "token",
            client: daemon.client,
            wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
            now: () => 1_000,
        });
        openConnections.push(connection);
        connection.connectGroups({ onChange: () => undefined, onError: () => undefined });
        const state: { current: SessionState | undefined } = { current: undefined };
        const subscription = connection.connectSession({
            sessionId: agentId,
            onChange(_elements, session) {
                state.current = session;
            },
        });
        const session = () => state.current ?? subscription.session();
        await vi.waitFor(() =>
            expect(session()).toMatchObject({ modelId: "test-model", selectionKnown: true }),
        );
        expect(session()?.permissionMode).toBe("auto");

        connection.setEffort(agentId, "high");
        await vi.waitFor(() => expect(daemon.callCount("saveAgentDraft")).toBe(1));
        connection.sendMessage(agentId, "Hello");
        await vi.waitFor(() => expect(daemon.callCount("sendMessage")).toBe(1));

        const sent = daemon.calls.filter(
            (call) => call.method === "saveAgentDraft" || call.method === "sendMessage",
        );
        expect(JSON.stringify(sent.map((call) => call.args))).not.toContain(retired);
        expect(
            daemon.calls.find((call) => call.method === "saveAgentDraft")?.args[1],
        ).toMatchObject({ draft: { effort: "high", permissionMode: "auto" } });
        expect(daemon.calls.find((call) => call.method === "sendMessage")?.args[1]).toMatchObject({
            mode: { permissionMode: "auto" },
        });
    },
);
