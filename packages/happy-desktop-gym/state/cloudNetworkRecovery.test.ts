import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer, type ServerResponse } from "node:http";
import type { CreateTaskRequest, SendMessageRequest } from "@slopus/happy-agent-client";
import { connectHappyAgent, type CloudNetworkEvent } from "happy-desktop-state";
import { fakeHappyAgentDaemonCreate } from "happy-desktop-state/testing";
import { afterEach, expect, it, vi } from "vitest";

const close: Array<() => void> = [];
afterEach(() => {
    for (const dispose of close.splice(0).reverse()) dispose();
});

// Use real sockets on both sides of the SDK. A broken request can commit on the
// server even though the client only sees a reset, and a TCP connection can
// stay open indefinitely without the event stream ever returning its headers.
async function cloudOpen() {
    const daemon = fakeHappyAgentDaemonCreate();
    const task = daemon.taskSeed({ name: "Recovery", joinedKey: "5" });
    const other = daemon.taskSeed({ name: "Independent", joinedKey: "6" });
    const agentId = task.agent.id;
    const agentPath = `/v0/agents/${agentId}`;
    const sends: SendMessageRequest[] = [];
    const creations: CreateTaskRequest[] = [];
    const mutations: string[] = [];
    const uploads: { name: string | null; bytes: string }[] = [];
    let createdAgentId: string | undefined;
    const metrics: CloudNetworkEvent[] = [];
    const liveTitles: string[] = [];
    let stream: ServerResponse | undefined;
    const network = {
        streams: 0,
        stallNextStream: false,
        stalledStreamClosed: false,
        dropReplies: 0,
        holdReply: false,
        release: undefined as (() => void) | undefined,
        gapNextStream: false,
        homeUnavailable: false,
        failedReads: 0,
        taskName: task.name,
        disconnect: () => stream?.destroy(),
        rename: () => {
            const event = {
                type: "task.updated",
                cursor: "cursor-000000000002",
                occurredAt: 2,
                payload: {
                    taskId: task.id,
                    previousVersion: task.version,
                    version: "version-000000000099",
                    changes: { name: "Caught up" },
                },
            };
            stream?.write(
                `id: ${event.cursor}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
            );
        },
    };
    const server = createServer(async (request, response) => {
        const url = new URL(request.url ?? "/", "http://127.0.0.1");
        const json = (data: unknown, status = 200) => {
            response.writeHead(status, { "content-type": "application/json" });
            response.end(JSON.stringify(data));
        };
        if (request.headers.authorization !== "Bearer fixture") return json({}, 401);
        if (request.method === "POST") mutations.push(url.pathname);
        const requestBody = async () => {
            let body = "";
            request.setEncoding("utf8");
            for await (const chunk of request) body += chunk;
            return body;
        };
        switch (url.pathname) {
            case `/v0/agents/${createdAgentId}/attachments`: {
                if (request.method !== "PUT") return json({}, 405);
                const bytes = await requestBody();
                const name = url.searchParams.get("name");
                uploads.push({ name, bytes });
                const id = createHash("sha256").update(bytes).digest("hex");
                // The server keys a file by conversation and digest. The
                // first response disappears after Cloud has stored the file.
                if (uploads.length === 1) return response.destroy();
                return json({ attachment: { id, name, size: Buffer.byteLength(bytes) } }, 201);
            }
            case "/v0/tasks": {
                const create: CreateTaskRequest = JSON.parse(await requestBody());
                creations.push(create);
                const saved = await daemon.client.createTask(create);
                createdAgentId = saved.task.agent.id;
                // The original request reached Cloud. Only its response was lost.
                if (creations.length === 1) return response.destroy();
                const { task, membership } = saved;
                return json(
                    {
                        task: {
                            ...task,
                            workspaceId: undefined,
                            agent: {
                                ...task.agent,
                                workspaceId: undefined,
                                rootAgentId: createdAgentId,
                            },
                        },
                        membership,
                    },
                    201,
                );
            }
            case "/v0/bootstrap/desktop": {
                if (network.homeUnavailable) {
                    network.failedReads++;
                    response.destroy();
                    return;
                }
                const snapshot = await daemon.client.getDesktopBootstrap();
                return json({
                    ...snapshot,
                    projects: [],
                    workspaces: undefined,
                    tasks: [{ ...task, name: network.taskName }, other].map((row) => ({
                        ...row,
                        workspaceId: undefined,
                        agent: { ...row.agent, workspaceId: undefined, rootAgentId: row.agent.id },
                    })),
                });
            }
            case "/v0/health":
                return json(await daemon.client.getHealth());
            case "/v0/events/stream": {
                network.streams++;
                if (network.stallNextStream) {
                    network.stallNextStream = false;
                    response.once("close", () => {
                        network.stalledStreamClosed = true;
                    });
                    return;
                }
                stream = response;
                const { cursor } = await daemon.client.getDesktopBootstrap();
                const gap = network.gapNextStream;
                network.gapNextStream = false;
                const hello = { cursor, resumed: !gap && url.searchParams.has("after"), gap };
                response.writeHead(200, { "content-type": "text/event-stream" });
                response.write(`event: hello\ndata: ${JSON.stringify(hello)}\n\n`);
                return;
            }
            case `${agentPath}/bootstrap`:
                return json(await daemon.client.getAgentBootstrap(agentId));
            case `${agentPath}/messages`:
                return json(await daemon.client.getMessages(agentId));
            case `/v0/agents/${other.agent.id}/send`:
            case `/v0/agents/${createdAgentId}/send`:
            case `${agentPath}/send`: {
                const message: SendMessageRequest = JSON.parse(await requestBody());
                sends.push(message);
                const target = url.pathname.split("/")[3]!;
                const accepted = await daemon.client.sendMessage(target, message);
                if (network.holdReply && target === agentId) {
                    network.holdReply = false;
                    network.release = () => json(accepted);
                    return;
                }
                if (network.dropReplies > 0) {
                    network.dropReplies--;
                    response.destroy();
                    return;
                }
                return json(accepted);
            }
            default:
                return json({}, 404);
        }
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    close.push(() => {
        server.close();
        server.closeAllConnections();
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Expected loopback TCP");
    const connection = connectHappyAgent({
        endpoint: `http://127.0.0.1:${address.port}/`,
        token: "fixture",
        happyCloud: true,
        cloudNetworkEvent: (event) => metrics.push(event),
    });
    close.push(() => connection.close());
    let live = false;
    let title: string | undefined;
    connection.connectGroups({
        onChange(_projects, state, _bots, tasks) {
            title = tasks.find((row) => row.id === task.id)?.name;
            live = state.connection === "live" && title !== undefined;
            if (live && title !== undefined) liveTitles.push(title);
        },
        onError: () => undefined,
    });
    await vi.waitFor(() => expect(live && network.streams > 0).toBe(true), { timeout: 5_000 });
    return {
        connection,
        agentId,
        otherId: other.agent.id,
        network,
        sends,
        creations,
        mutations,
        uploads,
        metrics,
        liveTitles,
        live: () => live,
        title: () => title,
        stored: (id = agentId) => daemon.historyGet(id).pending,
    };
}

it("retains a first attachment across lost task, upload and message replies", async () => {
    const { connection, network, uploads, sends, metrics, stored } = await cloudOpen();
    network.dropReplies = 1;
    const bytes = "Original file contents\n";
    const file = new Blob([bytes], { type: "text/plain" });
    const name = "Trip notes.txt";
    const created = connection.createTask("With a file", undefined, false, {
        text: "Read the notes",
        images: [],
        uploads: [{ name, file, size: file.size, mediaType: file.type }],
    });
    await created.queued;
    await created.task;
    await vi.waitFor(
        () =>
            expect(metrics).toContainEqual(
                expect.objectContaining({ type: "deliveryChanged", outcome: "confirmed" }),
            ),
        { timeout: 10_000 },
    );
    expect(uploads).toEqual([
        { name, bytes },
        { name, bytes },
    ]);
    const attachment = createHash("sha256").update(bytes).digest("hex");
    expect(sends).toHaveLength(2);
    expect(sends[0]).toMatchObject({
        text: "Read the notes",
        content: [{ type: "file", attachment, name }],
    });
    expect(sends[1]).toEqual(sends[0]);
    expect(stored(created.agentId).map((message) => message.id)).toEqual([sends[0]?.id]);
}, 18_000);

it("replays a task with the same identities before delivering its first message", async () => {
    const { connection, creations, sends, stored, mutations } = await cloudOpen();
    const created = connection.createTask("New", undefined, true);
    const first = connection.sendMessage(created.agentId, "Start here");
    await Promise.all([created.task, connection.sendAcceptanceWait(first)]);
    expect(creations).toHaveLength(2);
    expect(creations[0]).toMatchObject({
        id: created.taskId,
        agentId: created.agentId,
        draft: true,
    });
    expect(creations[1]).toEqual(creations[0]);
    expect(mutations).toEqual(["/v0/tasks", "/v0/tasks", `/v0/agents/${created.agentId}/send`]);
    expect(sends.map((message) => message.id)).toEqual([first]);
    expect(stored(created.agentId).map((message) => message.id)).toEqual([first]);
}, 8_000);

it("delivers in another chat while one Cloud send is still waiting for a response", async () => {
    const { network, connection, agentId, otherId, sends } = await cloudOpen();
    network.holdReply = true;
    const first = connection.sendMessage(agentId, "Waiting for confirmation");
    const waiting = connection.sendAcceptanceWait(first);
    await vi.waitFor(() => expect(network.release).toBeDefined());
    const second = connection.sendMessage(agentId, "Same chat");
    const queued = connection.sendAcceptanceWait(second);
    const independent = connection.sendMessage(otherId, "Independent chat");
    await connection.sendAcceptanceWait(independent);
    expect(sends.map((message) => message.id)).toEqual([first, independent]);
    network.release?.();
    await Promise.all([waiting, queued]);
    expect(sends.map((message) => message.id)).toEqual([first, independent, second]);
}, 8_000);

it("reuses the original Cloud send after three lost receipts and keeps the next message behind it", async () => {
    const { connection, agentId, network, sends, stored, metrics } = await cloudOpen();
    network.dropReplies = 3;
    const first = connection.sendMessage(agentId, "First");
    const firstReceipt = connection.sendAcceptanceWait(first);
    const second = connection.sendMessage(agentId, "Second");
    await Promise.all([firstReceipt, connection.sendAcceptanceWait(second)]);
    expect(sends.map((message) => message.id)).toEqual([first, first, first, first, second]);
    for (const retry of sends.slice(1, 4)) expect(retry).toEqual(sends[0]);
    expect(stored().map((message) => message.id)).toEqual([first, second]);
    expect(
        metrics.filter((event) => event.type === "deliveryChanged").map((event) => event.outcome),
    ).toEqual(["pending", "confirmed", "confirmed"]);
}, 20_000);

it("keeps cached Cloud tasks offline through repeated snapshot failures, then recovers once", async () => {
    const { network, live, title, liveTitles, metrics } = await cloudOpen();
    network.taskName = "Changed while offline";
    network.gapNextStream = true;
    network.homeUnavailable = true;
    network.disconnect();
    await vi.waitFor(() => expect(live()).toBe(false));
    liveTitles.length = 0;
    await vi.waitFor(() => expect(network.failedReads).toBeGreaterThanOrEqual(2), {
        timeout: 6_000,
    });
    expect(title()).toBe("Recovery");
    expect(metrics).toEqual([{ type: "syncFailed", surface: "home" }]);
    network.homeUnavailable = false;
    await vi.waitFor(() => expect(live()).toBe(true), { timeout: 8_000 });
    expect(network.gapNextStream).toBe(false);
    expect(new Set(liveTitles)).toEqual(new Set([network.taskName]));
    expect(metrics.map((event) => event.type)).toEqual(["syncFailed", "recoveryCompleted"]);
}, 16_000);

it.each([false, true])(
    "resumes Cloud updates after a disconnect (stall before headers: %s)",
    async (stall) => {
        const { network, live, title } = await cloudOpen();
        network.stallNextStream = stall;
        network.disconnect();
        if (stall) {
            await vi.waitFor(() => expect(network.streams).toBe(2), { timeout: 5_000 });
            expect(live()).toBe(false);
        }
        await vi.waitFor(
            () => {
                expect(network.streams).toBe(stall ? 3 : 2);
                expect(network.stalledStreamClosed).toBe(stall);
                expect(live()).toBe(true);
            },
            { timeout: 22_000 },
        );
        network.rename();
        await vi.waitFor(() => expect(title()).toBe("Caught up"));
    },
    30_000,
);
