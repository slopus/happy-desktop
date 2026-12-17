import { afterEach, expect, it, vi } from "vitest";
import { HappyAgentApiError } from "@slopus/happy-agent-client";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";
import type {
    CloudIdentity,
    CloudJournal,
    CloudNetworkEvent,
    CloudOutgoing,
} from "./cloudOutbox.js";
import { connectHappyAgent } from "./connectHappyAgent.js";
import type { HappyAgentConnection } from "./types.js";

const opened: HappyAgentConnection[] = [];
afterEach(() => {
    for (const connection of opened.splice(0)) connection.close();
    vi.useRealTimers();
});

function journalCreate() {
    const items = new Map<string, CloudOutgoing>();
    const listeners = new Set<(agentId: string) => void>();
    const locks = new Map<string, Promise<void>>();
    const journal: CloudJournal = {
        read: async (agentId) =>
            [...items.values()].filter((item) => !agentId || item.agentId === agentId),
        async append(item, first) {
            items.set(item.id, structuredClone(item));
            if (first) items.set(first.id, structuredClone(first));
            for (const listener of listeners) listener(item.agentId);
        },
        async update(item) {
            if (!items.has(item.id)) return false;
            items.set(item.id, structuredClone(item));
            for (const listener of listeners) listener(item.agentId);
            return true;
        },
        async remove(id) {
            const item = items.get(id);
            if (!item) return false;
            items.delete(id);
            for (const listener of listeners) listener(item.agentId);
            return true;
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        exclusive(agentId, signal, work) {
            const done = (locks.get(agentId) ?? Promise.resolve()).then(() => {
                if (!signal.aborted) return work();
            });
            locks.set(agentId, done);
            return done;
        },
    };
    return { journal, items };
}

function fixture(upload?: typeof fetch) {
    const daemon = fakeHappyAgentDaemonCreate();
    const first = daemon.taskSeed({ id: "task_cloud", name: "One", joinedKey: "5" }).agent.id;
    const second = daemon.taskSeed({ id: "task_other", name: "Two", joinedKey: "6" }).agent.id;
    const bootstrap = daemon.client.getDesktopBootstrap;
    const identity = { instanceId: "cloud-one", userId: "member-one" };
    daemon.client.getDesktopBootstrap = async (...args) => {
        const source = await bootstrap(...args);
        return {
            ...source,
            projects: [],
            workspaces: [],
            health: { ...source.health!, instanceId: identity.instanceId },
            profile: { ...source.profile, userId: identity.userId },
        };
    };
    const events: CloudNetworkEvent[] = [];
    const open = async (journal?: (identity: CloudIdentity) => CloudJournal) => {
        const connection = connectHappyAgent({
            endpoint: "http://cloud.test/",
            now: () => Date.now(),
            token: "fixture",
            client: daemon.client,
            happyCloud: true,
            ...(upload ? { fetch: upload } : {}),
            cloudNetworkEvent: (event) => events.push(event),
            ...(journal ? { cloudJournal: journal } : {}),
        });
        opened.push(connection);
        const changes: string[] = [];
        const groups = connection.connectGroups({
            onChange: (_, state) => {
                if (changes.at(-1) !== state.connection) changes.push(state.connection);
            },
        });
        await vi.waitFor(() => expect(groups.state().connection).toBe("live"));
        const chat = connection.connectSession({ sessionId: first, onChange: () => undefined });
        await vi.waitFor(() => expect(chat.session().historyLoading).not.toBe(true));
        return { connection, groups, chat, changes };
    };
    return { daemon, identity, events, open, first, second };
}

it("preserves an unsaved revision across a chat switch and retries only the newest draft", async () => {
    const { daemon, open, first } = fixture();
    const { chat, connection } = await open();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    daemon.failOnce("saveAgentDraft", new TypeError("offline"));
    connection.setDraft(first, "keep me");
    await vi.advanceTimersByTimeAsync(320);
    expect(daemon.callCount("saveAgentDraft")).toBe(1);
    chat.close();
    const back = connection.connectSession({ sessionId: first, onChange: () => undefined });
    expect(back.session().draft).toBe("keep me");
    connection.setDraft(first, "newer revision");
    daemon.failOnce("saveAgentDraft", new TypeError("offline"));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(back.session().draft).toBe("newer revision");
    const saves = daemon.calls.filter((call) => call.method === "saveAgentDraft");
    expect(saves).toHaveLength(3);
    expect(saves[1]!.args[1]).toEqual(saves[2]!.args[1]);
});

it("bounds a stuck send, keeps FIFO within a chat and makes progress elsewhere", async () => {
    const { daemon, open, first, second, events } = fixture();
    const { connection, chat } = await open();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    const send = daemon.client.sendMessage;
    const attempted: string[] = [];
    daemon.client.sendMessage = async (...args) => {
        attempted.push(args[1].id!);
        if (attempted.length === 1) return new Promise(() => undefined);
        return send(...args);
    };
    const one = connection.sendMessage(first, "first");
    const two = connection.sendMessage(first, "second");
    const other = connection.sendMessage(second, "independent");
    const accepted = Promise.all([one, two, other].map((id) => connection.sendAcceptanceWait(id)));
    await vi.advanceTimersByTimeAsync(15_001);
    expect(attempted).toEqual([one, other]);
    expect(chat.session().delivery).toMatchObject({ id: one, status: "pending" });
    await vi.advanceTimersByTimeAsync(550);
    await accepted;
    expect(attempted).toEqual([one, other, one, two]);
    expect(chat.session().delivery).toBeUndefined();
    expect(
        events.filter((event) => event.type === "deliveryChanged").map((event) => event.outcome),
    ).toEqual(["confirmed", "pending", "confirmed", "confirmed"]);
});

it("keeps the next draft separate from a refused send and retries using the same ID", async () => {
    const { daemon, open, first, events } = fixture();
    const { connection, chat } = await open();
    daemon.failOnce(
        "sendMessage",
        new HappyAgentApiError(400, "bad request", "invalid_request", null),
    );
    const id = connection.sendMessage(first, "original");
    const accepted = connection.sendAcceptanceWait(id);
    connection.setDraft(first, "the next draft");
    await vi.waitFor(() => expect(chat.session().delivery?.status).toBe("failed"));
    expect(chat.session().draft).toBe("the next draft");
    connection.deliveryAction?.(first, id, "retry");
    await accepted;
    expect(chat.session().draft).toBe("the next draft");
    expect(daemon.historyGet(first).pending.map((message) => message.id)).toEqual([id]);
    expect(events).toMatchObject([{ outcome: "failed" }, { outcome: "confirmed" }]);
});

it("accepts a late event after transport failure and stops retrying", async () => {
    const { daemon, open, first } = fixture();
    const { connection, chat } = await open();
    const send = daemon.client.sendMessage;
    daemon.client.sendMessage = async () => {
        throw new TypeError("answer lost");
    };
    const id = connection.sendMessage(first, "delayed");
    const accepted = connection.sendAcceptanceWait(id);
    await vi.waitFor(() => expect(chat.session().delivery?.status).toBe("pending"));
    await send(first, {
        id,
        text: "delayed",
        mode: {
            providerId: "test-provider",
            modelId: "test-model",
            permissionMode: "auto",
            serviceTier: null,
            effort: "medium",
        },
    });
    await accepted;
    expect(chat.session().delivery).toBeUndefined();
    expect(chat.session().draft).toBeUndefined();
    expect(daemon.historyGet(first).pending).toHaveLength(1);
});

it("restores a new task and its first message after restart only for the original account and instance", async () => {
    const { daemon, open, identity } = fixture();
    const { items, journal } = journalCreate();
    const owner = { ...identity };
    const storage = (key: CloudIdentity) =>
        key.userId === owner.userId && key.instanceId === owner.instanceId
            ? journal
            : journalCreate().journal;
    const { connection } = await open(storage);
    const create = daemon.client.createTask;
    daemon.client.createTask = () => new Promise(() => undefined);
    const creating = connection.createTask("New task");
    void creating.task.catch(() => undefined);
    const id = connection.sendMessage(creating.agentId, "the first message");
    await connection.sendQueuedWait?.(id);
    expect([...items.keys()]).toEqual([creating.taskId, id]);
    connection.close();
    daemon.client.createTask = create;
    identity.userId = "other";
    (await open(storage)).connection.close();
    identity.userId = owner.userId;
    identity.instanceId = "other";
    (await open(storage)).connection.close();
    expect(daemon.callCount("createTask")).toBe(0);
    expect(daemon.callCount("sendMessage")).toBe(0);
    identity.instanceId = owner.instanceId;
    await open(storage);
    await vi.waitFor(() => expect(items.size).toBe(0));
    expect(daemon.calls.find((call) => call.method === "createTask")?.args[0]).toMatchObject({
        id: creating.taskId,
        agentId: creating.agentId,
        mutationId: creating.taskId,
    });
    expect(daemon.historyGet(creating.agentId).pending.map((message) => message.id)).toEqual([id]);
});

it("keeps cached chats visible but withholds Online during a failed gap refresh", async () => {
    const { daemon, open, events } = fixture();
    const { chat, groups, changes } = await open();
    const hold = daemon.pause("getMessages");
    daemon.failOnce("getMessages", new TypeError("offline"));
    daemon.journalRestart();
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBeGreaterThan(1));
    expect(groups.state().connection).toBe("reconnecting");
    expect(chat.session().historyLoading).not.toBe(true);
    hold();
    await vi.waitFor(() => expect(events).toContainEqual({ type: "syncFailed", surface: "chat" }));
    await vi.waitFor(() => expect(groups.state().connection).toBe("live"));
    expect(changes.slice(-3)).toEqual(["live", "reconnecting", "live"]);
    expect(events.filter((event) => event.type === "recoveryCompleted")).toHaveLength(1);
});

it("commits an inline first turn atomically and reconciles a lost create returning conflict by both IDs", async () => {
    const { daemon, open } = fixture();
    const { items, journal } = journalCreate();
    const { connection } = await open(() => journal);
    const create = daemon.client.createTask;
    daemon.client.createTask = async (...args) => {
        expect([...items.values()].map((item) => item.kind)).toEqual(["task", "message"]);
        await create(...args);
        throw new HappyAgentApiError(409, "exists", "conflict", null);
    };
    const creating = connection.createTask(undefined, undefined, false, {
        text: "",
        images: [{ mediaType: "image/png", data: "YWI=" }],
    });
    await creating.queued;
    const queued = [...items.values()][1]!;
    expect(queued).toMatchObject({
        kind: "message",
        request: {
            text: "[image:image/png]",
            content: [{ type: "image", mimeType: "image/png", data: "YWI=" }],
        },
    });
    await creating.task;
    await vi.waitFor(() => expect(items.size).toBe(0));
    const reads = daemon.calls.filter((call) => call.method === "getTask");
    expect(reads.length).toBeGreaterThan(0);
    expect(reads.every((call) => call.args[0] === creating.taskId)).toBe(true);
    expect(daemon.historyGet(creating.agentId).pending.map((message) => message.id)).toEqual([
        queued.id,
    ]);
});

it("does not post a first turn to an agent with a conflicting identity", async () => {
    const { daemon, open } = fixture();
    const { items, journal } = journalCreate();
    const { connection } = await open(() => journal);
    daemon.client.createTask = async () => {
        throw new HappyAgentApiError(409, "exists", "conflict", null);
    };
    const get = daemon.client.getTask;
    daemon.client.getTask = async (...args) => get("task_cloud", args[1]);
    const creating = connection.createTask("Wrong agent", undefined, false, {
        text: "first",
        images: [],
    });
    void creating.task.catch(() => undefined);
    await vi.waitFor(() => expect(items.get(creating.taskId)?.failed).toBe(true));
    expect(daemon.callCount("sendMessage")).toBe(0);
    expect(items.size).toBe(2);
});

it("keeps the original composer and starts no POST when storage rejects a send or a whole first turn", async () => {
    const { daemon, open, first } = fixture();
    const { journal } = journalCreate();
    const { connection, chat } = await open(() => ({
        ...journal,
        append: async () => {
            throw new DOMException("full", "QuotaExceededError");
        },
    }));
    connection.setDraft(first, "keep this");
    const id = connection.sendMessage(first, "keep this");
    await expect(connection.sendQueuedWait?.(id)).rejects.toThrow(/storage/);
    expect(chat.session().draft).toBe("keep this");
    expect(chat.session().delivery).toBeUndefined();
    const creating = connection.createTask("Cloud", undefined, false, {
        text: "first",
        images: [],
    });
    await expect(creating.task).rejects.toThrow(/storage/);
    expect(daemon.callCount("createTask")).toBe(0);
    expect(daemon.callCount("sendMessage")).toBe(0);
});

it("restores the last unsaved draft with its original timestamp and retires it after a successful save", async () => {
    const { open, daemon, first } = fixture();
    const { journal } = journalCreate();
    let edits: Awaited<ReturnType<NonNullable<CloudJournal["drafts"]>["read"]>> = [];
    const storage: CloudJournal = {
        ...journal,
        drafts: {
            read: async () => edits,
            write: async (edit) => {
                edits = [edit];
            },
            clear: async (id, stamp) => {
                edits = edits.filter((edit) => edit.agentId !== id || edit.updatedAt > stamp);
            },
        },
    };
    const { connection } = await open(() => storage);
    connection.setDraft(first, "older");
    connection.setDraft(first, "newest");
    const latest = edits[0]!;
    connection.close();
    const { chat } = await open(() => storage);
    await vi.waitFor(() => expect(edits).toHaveLength(0));
    expect(chat.session().draft).toBe("newest");
    expect(daemon.calls.find((call) => call.method === "saveAgentDraft")?.args[1]).toMatchObject({
        mutationId: latest.mutationId,
        updatedAt: latest.updatedAt,
        draft: { text: "newest" },
    });
});

it("continues a second chat while the first chat's history retry waits", async () => {
    const { daemon, open, first, second } = fixture();
    const { connection, groups } = await open();
    const messages = daemon.client.getMessages;
    daemon.client.getMessages = async (...args) => {
        if (args[0] === first) throw new TypeError("still offline");
        return messages(...args);
    };
    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.streamOpens.length).toBeGreaterThan(1));
    const id = connection.sendMessage(second, "independent");
    await connection.sendAcceptanceWait(id);
    expect(groups.state().connection).toBe("reconnecting");
    expect(daemon.historyGet(second).pending).toHaveLength(1);
});

it("never replays a non-idempotent tool request", async () => {
    const { daemon, open, first } = fixture();
    const { connection } = await open();
    daemon.failOnce("sendMessage", new TypeError("offline"));
    const id = connection.sendMessage(first, {
        text: "/skill",
        content: [{ type: "tool_call_request", name: "read_skill", arguments: { name: "skill" } }],
    });
    await expect(connection.sendAcceptanceWait(id)).rejects.toThrow();
    expect(daemon.callCount("sendMessage")).toBe(1);
});

it("serializes two windows and never treats an external discard as a confirmation", async () => {
    const { daemon, open, first, events } = fixture();
    const { journal, items } = journalCreate();
    const origin = await open(() => journal);
    const peer = await open(() => journal);
    daemon.failOnce("sendMessage", new HappyAgentApiError(400, "refused", "invalid_request", null));
    const id = origin.connection.sendMessage(first, "only once");
    const done = origin.connection.sendAcceptanceWait(id);
    await vi.waitFor(() => expect(peer.chat.session().delivery?.status).toBe("failed"));
    peer.connection.deliveryAction?.(first, id, "discard");
    await expect(done).rejects.toThrow(/removed|discarded/i);
    expect(items.size).toBe(0);
    expect(events.filter((event) => event.type === "deliveryChanged")).toMatchObject([
        { outcome: "failed" },
    ]);
    expect(daemon.callCount("sendMessage")).toBe(1);
});

it("bounds a Cloud feed that returns no hello, even when it ignores cancellation", async () => {
    const { daemon, open } = fixture();
    const { connection, groups } = await open();
    const updates = daemon.client.updates.bind(daemon.client);
    let calls = 0;
    daemon.client.updates = (...args) => {
        calls++;
        if (calls > 1) return updates(...args);
        return (async function* () {
            await new Promise(() => undefined);
            yield* updates(...args);
        })();
    };
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    connection.retry();
    await vi.advanceTimersByTimeAsync(14_999);
    expect(calls).toBe(1);
    expect(groups.state().connection).toBe("reconnecting");
    await vi.advanceTimersByTimeAsync(1_500);
    expect(calls).toBe(2);
    expect(groups.state().connection).toBe("live");
});

it("retries a missed home refresh without another event and reports one stale episode", async () => {
    const { daemon, open, first, events } = fixture();
    const { groups } = await open();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    daemon.failOnce("getAgent", new TypeError("offline"));
    daemon.failOnce("getAgent", new TypeError("offline"));
    const version = daemon.versionNext();
    daemon.eventEmit("agent.updated", {
        agentId: first,
        previousVersion: "missing",
        version,
        changes: { title: "new title", updatedAt: 200 },
    });
    await vi.advanceTimersByTimeAsync(1_400);
    expect(groups.state().connection).toBe("reconnecting");
    expect(events).toEqual([{ type: "syncFailed", surface: "home" }]);
    await vi.advanceTimersByTimeAsync(200);
    expect(groups.state().connection).toBe("live");
    expect(daemon.callCount("getAgent")).toBe(3);
    expect(events).toMatchObject([
        { type: "syncFailed", surface: "home" },
        { type: "recoveryCompleted" },
    ]);
});

function uploadFile(name: string, bytes: string) {
    const file = new Blob([bytes]);
    return { name, file, mediaType: "text/plain", size: file.size };
}

it("keeps a task's first upload through shutdown, checkpoints IDs before POST and reuses them after another restart", async () => {
    const uploads: { name: string; body: string }[] = [];
    const { items, journal } = journalCreate();
    const { daemon, open } = fixture(async (url, init) => {
        const name = new URL(String(url)).searchParams.get("name")!;
        const body = await (init!.body as Blob).text();
        uploads.push({ name, body });
        if (uploads.length === 1) return new Promise(() => undefined);
        return Response.json(
            { attachment: { id: (name === "one.txt" ? "a" : "b").repeat(64), name } },
            { status: 201 },
        );
    });
    const { connection } = await open(() => journal);
    const send = daemon.client.sendMessage;
    daemon.client.sendMessage = () => new Promise(() => undefined);
    const task = connection.createTask("With files", undefined, false, {
        text: "read",
        images: [],
        uploads: [uploadFile("one.txt", "first"), uploadFile("empty.txt", "")],
    });
    await task.queued;
    await task.task;
    await vi.waitFor(() => expect(uploads.length).toBe(1));
    const message = [...items.values()].find((item) => item.kind === "message")!;
    expect(message.agentId).toBe(task.agentId);
    expect(await message.uploads![0]!.file.text()).toBe("first");
    expect(daemon.callCount("sendMessage")).toBe(0);
    connection.close();
    const started = vi.fn();
    daemon.client.sendMessage = async (...args) => {
        started(structuredClone(items.get(message.id)), args[1]);
        return new Promise(() => undefined);
    };
    const second = await open(() => journal);
    await vi.waitFor(() => expect(started).toHaveBeenCalledOnce());
    const content = [
        { type: "file", name: "one.txt", attachment: "a".repeat(64) },
        { type: "file", name: "empty.txt", attachment: "b".repeat(64) },
    ];
    expect(started).toHaveBeenCalledWith(
        expect.objectContaining({
            uploads: content.map((block) =>
                expect.objectContaining({ uploaded: expect.objectContaining({ block }) }),
            ),
        }),
        expect.objectContaining({ id: message.id, text: "read", content }),
    );
    second.connection.close();
    daemon.client.sendMessage = send;
    await open(() => journal);
    await vi.waitFor(() => expect(items.size).toBe(0));
    expect(uploads).toEqual([
        { name: "one.txt", body: "first" },
        { name: "one.txt", body: "first" },
        { name: "empty.txt", body: "" },
    ]);
    expect(daemon.callCount("createTask")).toBe(1);
    expect(daemon.historyGet(task.agentId).pending).toMatchObject([
        { id: message.id, content: [{ type: "text", text: "read" }, ...content] },
    ]);
});

it("retries only unfinished files and keeps file-only sends ordered across an interrupted upload", async () => {
    const requests: string[] = [];
    const { daemon, open, first } = fixture(async (url) => {
        const name = new URL(String(url)).searchParams.get("name")!;
        requests.push(name);
        if (requests.length === 2) throw new TypeError("interrupted");
        return Response.json({ attachment: { id: name.repeat(64), name } });
    });
    const { journal, items } = journalCreate();
    const { connection } = await open(() => journal);
    const id = connection.sendMessage(first, {
        text: "",
        uploads: [uploadFile("a", "one"), uploadFile("b", "two")],
    });
    const next = connection.sendMessage(first, "second");
    const accepted = Promise.all([id, next].map((id) => connection.sendAcceptanceWait(id)));
    await vi.waitFor(() => expect(items.get(id)?.pending).toBe(true));
    expect(daemon.callCount("sendMessage")).toBe(0);
    await accepted;
    expect(requests).toEqual(["a", "b", "b"]);
    expect(daemon.historyGet(first).pending.map((message) => message.id)).toEqual([id, next]);
    expect(daemon.calls.find((call) => call.method === "sendMessage")?.args[1]).toMatchObject({
        id,
        text: "[file:a][file:b]",
    });
    expect(items.size).toBe(0);
});

it("refreshes an expired file ID from staged bytes without changing the outgoing message", async () => {
    let puts = 0;
    const { daemon, open, first } = fixture(async () =>
        Response.json({ attachment: { id: String(++puts).repeat(64), name: "f" } }),
    );
    const { journal, items } = journalCreate();
    const { connection } = await open(() => journal);
    daemon.failOnce("sendMessage", new TypeError("interrupted"));
    const id = connection.sendMessage(first, {
        text: "read",
        uploads: [uploadFile("f", "content")],
    });
    await vi.waitFor(() => expect(items.get(id)?.pending).toBe(true));
    connection.close();
    const held = items.get(id)!;
    if (held.kind !== "message") throw new Error("Expected a message");
    const upload = held.uploads![0]!;
    items.set(id, {
        ...held,
        uploads: [
            { ...upload, uploaded: { ...upload.uploaded!, at: Date.now() - 24 * 60 * 60 * 1_000 } },
        ],
    });
    await open(() => journal);
    await vi.waitFor(() => expect(items.size).toBe(0));
    expect(puts).toBe(2);
    expect(daemon.historyGet(first).pending).toMatchObject([
        { id, content: [{ type: "text" }, { type: "file", attachment: "2".repeat(64) }] },
    ]);
});
