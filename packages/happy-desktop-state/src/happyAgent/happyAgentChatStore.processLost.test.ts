import { afterEach, expect, it, vi } from "vitest";
import type { BackgroundProcess } from "happy-desktop-client";
import { connectHappyAgent } from "../happyAgentConnection/connectHappyAgent.js";
import type { HappyAgentConnection } from "../happyAgentConnection/types.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";
import { happyAgentChatStoreCreate } from "./happyAgentChatStore.js";
import { happyAgentModelCatalogProject } from "./happyAgentProject.js";
import type { HappyAgentSessionId } from "./happyAgentTypes.js";

/* A background command whose computer lost its connection has a result nobody
 * knows, from what is read and from what the event stream says. */

const openConnections: HappyAgentConnection[] = [];

afterEach(() => {
    for (const connection of openConnections.splice(0)) connection.close();
});

const EXITED = {
    id: "process-a",
    agentId: "agent-a",
    command: "pnpm build",
    status: "exited",
    exitCode: null,
    startedAt: 10,
    endedAt: 20,
} as const;

async function chatOpen(seed: Partial<BackgroundProcess>) {
    const daemon = fakeHappyAgentDaemonCreate();
    const project = daemon.projectSeed({ id: "project-a" });
    daemon.agentSeed(project.id, { id: "agent-a" });
    let process: BackgroundProcess = { ...EXITED, version: daemon.versionNext(), ...seed };
    daemon.activitySet("agent-a", { subagents: [], processes: [process] });
    const connection = connectHappyAgent({
        endpoint: "http://happy-agent.test/",
        token: "token",
        client: daemon.client,
        wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
        now: () => 1_000,
    });
    openConnections.push(connection);
    connection.connectGroups({ onChange: () => undefined, onError: () => undefined });
    const store = happyAgentChatStoreCreate("agent-a" as HappyAgentSessionId, {
        catalog: happyAgentModelCatalogProject(daemon.configGet()),
        transcriptConnect: (options) => {
            const session = connection.connectSession({
                sessionId: options.sessionId,
                onChange: (elements, state) => options.onChange(elements, state, []),
                onError: options.onError,
            });
            return { close: () => session.close(), loadMore: (token) => session.loadMore(token) };
        },
        connectActions: connection,
        connectMutationSubscribe: () => () => undefined,
        output: () => undefined,
    });
    store.subscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().backgroundProcesses).toHaveLength(1));
    return {
        process: () => store.get().backgroundProcesses[0]!,
        /** Changes it as the event stream does, saying only what changed. */
        update: (
            type: "process.updated" | "process.exited",
            changes: Partial<BackgroundProcess>,
        ) => {
            const previousVersion = process.version;
            process = { ...process, ...changes, version: daemon.versionNext() };
            daemon.eventEmit(type, {
                processId: process.id,
                previousVersion,
                version: process.version,
                changes,
            });
        },
    };
}

it("a lost command says so, and one the server says nothing of doesn't", async () => {
    expect((await chatOpen({ lost: true })).process()).toMatchObject({
        status: "exited",
        lost: true,
    });
    for (const seed of [{}, { lost: false }])
        expect((await chatOpen(seed)).process()).not.toHaveProperty("lost");
});

it("a lost command that is running after all is running, and ends as any other", async () => {
    // Whether or not the server takes the word back in so many words.
    for (const back of [{ lost: false }, {}]) {
        const chat = await chatOpen({ status: "running", endedAt: null });
        chat.update("process.exited", { status: "exited", endedAt: 20, lost: true });
        await vi.waitFor(() => expect(chat.process().lost).toBe(true));
        chat.update("process.updated", { status: "running", endedAt: null, ...back });
        await vi.waitFor(() => expect(chat.process().status).toBe("running"));
        expect(chat.process()).not.toHaveProperty("lost");
        chat.update("process.exited", { status: "exited", endedAt: 30, exitCode: 0 });
        await vi.waitFor(() => expect(chat.process().exitCode).toBe(0));
        expect(chat.process()).not.toHaveProperty("lost");
    }
});
