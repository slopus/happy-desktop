import { expect, it, vi } from "vitest";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentCloudAccountNoticeRead,
    happyAgentCloudChatAccountStoreCreate,
} from "./happyAgentCloudChatAccount.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";

/* A cloud chat's account, as `/v0/agents/:agentId/account` reads and moves it:
 * a cluster without the route leaves nothing to pick; a request shows at once
 * and is taken back if refused; the chat's own turns read it again. */

const PATH = "v0/agents/agent-1/account";

const KIRILL = {
    vendor: "claude-code",
    credentialId: "c-kirill",
    label: "Kirill Primary",
    private: false,
    ownerUserId: null,
};

const ON_KIRILL = {
    agentId: "agent-1",
    current: { connectionId: "claude-code", modelId: "opus", account: KIRILL },
    requested: null,
};

const STEVE = { connectionId: "claude-code", vendor: "claude-code", credentialId: "c-steve" };

/** A connection whose events the test sends one by one. */
function connection() {
    const queue: HappyAgentSyncInput[] = [];
    let wake: (() => void) | undefined;
    const sync: HappyAgentSync = {
        async *follow({ signal }) {
            while (!signal.aborted) {
                const next = queue.shift();
                if (next) {
                    yield next;
                    continue;
                }
                await new Promise<void>((resume) => {
                    wake = resume;
                    signal.addEventListener("abort", () => resume(), { once: true });
                });
            }
        },
        health: () => undefined,
    };
    return {
        sync,
        event(type: string, payload: unknown): void {
            queue.push({
                kind: "update",
                update: { kind: "event", event: { type, payload } } as never,
            });
            wake?.();
        },
    };
}

function open(answer: (method: string, body: unknown) => Promise<unknown>) {
    const request = vi.fn((method: string, path: string, body?: unknown) => {
        expect(path).toBe(PATH);
        return answer(method, body);
    });
    const live = connection();
    const store = happyAgentCloudChatAccountStoreCreate({
        agentId: "agent-1",
        request,
        sync: live.sync,
    });
    store.subscribe(() => undefined);
    return { store, request, live };
}

it("reads nothing to pick from a cluster without account pinning", async () => {
    const { store } = open(() =>
        Promise.reject(new HappyCloudRequestRefusal("Not found", undefined, 404, undefined)),
    );
    await vi.waitFor(() => expect(store.get().status).toBe("unsupported"));
    // A request there sends nothing.
    store.accountRequest(STEVE);
    expect(store.get().requested).toBeNull();
});

it("shows a request at once, adopts the answer, and takes back a refused one", async () => {
    let refuse = false;
    const { store, request } = open((method, body) => {
        if (method === "GET") return Promise.resolve(ON_KIRILL);
        if (refuse)
            return Promise.reject(
                new HappyCloudRequestRefusal("Not yours", undefined, 404, undefined),
            );
        return Promise.resolve(
            method === "PUT"
                ? { ...ON_KIRILL, requested: { ...(body as object), requestedBy: "u1" } }
                : ON_KIRILL,
        );
    });
    await vi.waitFor(() => expect(store.get().status).toBe("ready"));
    expect(store.get().current?.account).toEqual(KIRILL);

    store.accountRequest(STEVE);
    expect(store.get().requested).toEqual(STEVE);
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith("PUT", PATH, STEVE));
    await vi.waitFor(() => expect(store.get().requested).toEqual(STEVE));

    store.accountRequestWithdraw();
    expect(store.get().requested).toBeNull();
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith("DELETE", PATH));

    refuse = true;
    store.accountRequest(STEVE);
    await vi.waitFor(() => expect(store.get().error?.message).toBe("Not yours"));
    expect(store.get().requested).toBeNull();
});

it("reads again when this chat's turn starts, not another's", async () => {
    let answer: unknown = ON_KIRILL;
    const { store, request, live } = open(() => Promise.resolve(answer));
    await vi.waitFor(() => expect(store.get().status).toBe("ready"));
    const reads = () => request.mock.calls.filter(([method]) => method === "GET").length;
    const before = reads();

    live.event("run.started", { agentId: "agent-2" });
    answer = {
        ...ON_KIRILL,
        current: { ...ON_KIRILL.current, account: { ...KIRILL, credentialId: "c-steve" } },
    };
    live.event("run.started", { agentId: "agent-1" });
    await vi.waitFor(() =>
        expect(store.get().current?.account?.credentialId).toBe("c-steve"),
    );
    expect(reads()).toBe(before + 1);
});

it("reads an account notice, and no other", () => {
    const steve = { ...KIRILL, credentialId: "c-steve", label: "Steve" };
    expect(
        happyAgentCloudAccountNoticeRead({
            kind: "account_switched",
            from: KIRILL,
            to: steve,
            reason: "usage_limit",
            window: "weekly",
            until: 2_000,
            at: 1_000,
        }),
    ).toEqual({
        kind: "account_switched",
        from: KIRILL,
        to: steve,
        reason: "usage_limit",
        window: "weekly",
        until: 2_000,
        at: 1_000,
    });
    expect(
        happyAgentCloudAccountNoticeRead({
            kind: "account_unavailable",
            account: steve,
            current: KIRILL,
            reason: "disabled",
            window: null,
            until: null,
            at: 1_000,
        }),
    ).toMatchObject({ kind: "account_unavailable", reason: "disabled", window: null });
    expect(happyAgentCloudAccountNoticeRead({ kind: "owner_request" })).toBeUndefined();
    // A reason this build does not know is not read as one it does.
    expect(
        happyAgentCloudAccountNoticeRead({
            kind: "account_switched",
            from: KIRILL,
            to: steve,
            reason: "weather",
            window: null,
            until: null,
            at: 1_000,
        }),
    ).toBeUndefined();
});
