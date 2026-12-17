import { afterEach, it, expect, vi } from "vitest";
import { desktopCloudNetworkWatch, desktopCloudStreamWatch } from "./desktopCloudNetwork";
import { desktopCloudOutgoingRead } from "./desktopCloudJournal";

afterEach(() => vi.useRealTimers());

it("counts comment heartbeats with jitter but cancels a silent stream", async () => {
    vi.useFakeTimers();
    const cancel = vi.fn();
    let source!: ReadableStreamDefaultController<Uint8Array>;
    const response = desktopCloudStreamWatch(
        new Response(
            new ReadableStream<Uint8Array>({
                start(controller) {
                    source = controller;
                },
                cancel,
            }),
            { headers: { "Content-Type": "text/event-stream; charset=utf-8" } },
        ),
    );
    const reader = response.body!.getReader();
    for (const delay of [15_000, 18_000, 31_000]) {
        const read = reader.read();
        await vi.advanceTimersByTimeAsync(delay);
        source.enqueue(new TextEncoder().encode(": pulse\n\n"));
        expect((await read).done).toBe(false);
    }
    const silent = expect(reader.read()).rejects.toMatchObject({ name: "TimeoutError" });
    await vi.advanceTimersByTimeAsync(40_001);
    await silent;
    expect(cancel).toHaveBeenCalledOnce();
});

it("hands off after wake, foreground and online without cycling a healthy feed on every focus", () => {
    vi.useFakeTimers();
    const host = Object.assign(new EventTarget(), {
        document: Object.assign(new EventTarget(), { hidden: false }),
    });
    const reconnect = vi.fn();
    const stop = desktopCloudNetworkWatch(host as unknown as Window, () => true, reconnect);
    host.dispatchEvent(new Event("focus"));
    expect(reconnect).not.toHaveBeenCalled();
    vi.setSystemTime(Date.now() + 30_000);
    vi.advanceTimersByTime(5_000);
    host.dispatchEvent(new Event("online"));
    expect(reconnect).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1_200);
    host.dispatchEvent(new Event("online"));
    host.document.hidden = true;
    host.document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(35_000);
    host.document.hidden = false;
    host.document.dispatchEvent(new Event("visibilitychange"));
    expect(reconnect).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(10_000);
    host.dispatchEvent(new Event("online"));
    expect(reconnect).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(0);
});

it("only restores ordinary messages with their original ID and a typed Cloud payload", () => {
    const request = {
        id: "message-1",
        text: "question",
        mode: { providerId: "test", modelId: "test", permissionMode: "auto" },
        delivery: "steer",
        content: [{ type: "file", attachment: "file-1", name: "example" }],
    };
    const item = { kind: "message", id: request.id, agentId: "agent-1", createdAt: 1, request };
    expect(desktopCloudOutgoingRead(item)).toEqual(item);
    expect(desktopCloudOutgoingRead({ ...item, id: "message-2" })).toBeUndefined();
    expect(
        desktopCloudOutgoingRead({
            ...item,
            request: { ...request, content: [{ type: "tool_call_request", name: "tool" }] },
        }),
    ).toBeUndefined();
    expect(desktopCloudOutgoingRead({ ...item, agentId: "../other" })).toBeUndefined();
});

it("restores only exact owned file bytes and valid Cloud file checkpoints", () => {
    const file = new Blob(["hello"]);
    const upload = { size: 5, file, mediaType: "text/plain", name: "example.txt" };
    const request = {
        id: "message-1",
        text: "read",
        mode: { providerId: "test", modelId: "test", permissionMode: "auto" },
        delivery: "steer",
    };
    const item = {
        id: request.id,
        kind: "message",
        agentId: "agent-1",
        createdAt: 1,
        request,
        uploads: [upload],
    };
    expect(desktopCloudOutgoingRead(item)).toEqual(item);
    expect(
        desktopCloudOutgoingRead({ ...item, uploads: [{ ...upload, file: { size: 5 } }] }),
    ).toBeUndefined();
    expect(
        desktopCloudOutgoingRead({ ...item, uploads: [{ ...upload, size: 6 }] }),
    ).toBeUndefined();
    expect(
        desktopCloudOutgoingRead({ ...item, uploads: [{ ...upload, sourcePath: "/file" }] }),
    ).toBeUndefined();
    const uploaded = {
        at: 2,
        block: { type: "file", attachment: "a".repeat(64), name: "example.txt" },
    };
    const checkpoint = { ...item, uploads: [{ ...upload, uploaded }] };
    expect(desktopCloudOutgoingRead(checkpoint)).toEqual(checkpoint);
    expect(
        desktopCloudOutgoingRead({
            ...item,
            uploads: [
                {
                    ...upload,
                    uploaded: { at: 2, block: { type: "tool_call_request", name: "tool" } },
                },
            ],
        }),
    ).toBeUndefined();
});
