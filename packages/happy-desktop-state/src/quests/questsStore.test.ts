import type { DaemonConfig } from "happy-desktop-client";
import { afterEach, expect, it, vi } from "vitest";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentQuestsStoreCreate, type HappyAgentQuestsStore } from "./questsStore.js";

/* Every quest of the server, in the server's order: known to be on from the
 * config, read again on every `quests.changed`, and a read that failed says so
 * without dropping what was read before. */

const quest = (id: string, name: string) => ({
    id,
    name,
    avatar: null,
    ownerUserId: "usr1",
    creatorAgentId: null,
    createdAt: 1,
    updatedAt: 1,
    version: 1,
});
const config = (...featureFlags: string[]) => ({ featureFlags }) as unknown as DaemonConfig;

let store: HappyAgentQuestsStore | undefined;
afterEach(() => store?.[Symbol.dispose]());

function server(answers: (readonly object[] | Error)[]) {
    let wake: (() => void) | undefined;
    const queue: HappyAgentSyncInput[] = [
        { kind: "update", update: { kind: "connected" } } as unknown as HappyAgentSyncInput,
    ];
    let configured!: (config: DaemonConfig) => void;
    const request = vi.fn(async () => {
        const answer = answers.length > 1 ? answers.shift()! : answers[0]!;
        if (answer instanceof Error) throw answer;
        return { quests: answer };
    });
    const made = happyAgentQuestsStoreCreate({
        request: request as never,
        endpoint: "http://cloud.test",
        configFollow: (listener) => {
            configured = listener;
            return () => undefined;
        },
        sync: {
            async *follow({ signal }: { signal: AbortSignal }) {
                signal.addEventListener("abort", () => wake?.());
                while (!signal.aborted) {
                    const next = queue.shift();
                    if (next) yield next;
                    else await new Promise<void>((resolve) => (wake = resolve));
                }
            },
        } as unknown as HappyAgentSync,
    });
    store = made;
    made.subscribe(() => undefined);
    return {
        store: made,
        request,
        config: (next: DaemonConfig) => configured(next),
        changed: (payload: { readonly questId?: string } = { questId: "a" }) => {
            queue.push({
                kind: "update",
                update: { kind: "event", event: { type: "quests.changed", payload } },
            } as unknown as HappyAgentSyncInput);
            wake?.();
        },
    };
}
const names = (from: HappyAgentQuestsStore) => from.get().quests.map((entry) => entry.name);

it("lists every quest in the server's order, and follows its changes", async () => {
    const {
        store,
        config: configure,
        changed,
    } = server([
        [quest("b", "Newer"), quest("a", "Older")],
        [quest("c", "Newest"), quest("b", "Newer"), quest("a", "Older")],
    ]);
    configure(config("quests"));
    // On as soon as the config says so, before the list is in.
    expect(store.get()).toMatchObject({ enabled: true, loading: true, quests: [] });
    await vi.waitFor(() => expect(names(store)).toEqual(["Newer", "Older"]));
    const kept = store.get().quests[1];
    changed();
    await vi.waitFor(() => expect(names(store)).toEqual(["Newest", "Newer", "Older"]));
    expect(store.get().quests[2]).toBe(kept);
});

it("says why the first read failed and reads again when asked", async () => {
    const { store, config: configure, request } = server([new Error("down"), [quest("a", "One")]]);
    configure(config("quests"));
    await vi.waitFor(() => expect(store.get().error).toBeDefined());
    expect(store.get()).toMatchObject({ enabled: true, loading: false, quests: [] });
    store.questsRetry();
    expect(store.get().loading).toBe(true);
    expect(store.get().error).toBeUndefined();
    await vi.waitFor(() => expect(names(store)).toEqual(["One"]));
    // Nothing to retry once it is current.
    store.questsRetry();
    expect(request).toHaveBeenCalledTimes(2);
});

it("keeps what it read while a later read fails, and shows nothing once turned off", async () => {
    const { store, config: configure, changed } = server([[quest("a", "One")], new Error("down")]);
    configure(config("quests"));
    await vi.waitFor(() => expect(names(store)).toEqual(["One"]));
    changed();
    await vi.waitFor(() => expect(store.get().error).toBeDefined());
    expect(names(store)).toEqual(["One"]);
    configure(config());
    expect(store.get()).toEqual({ enabled: false, loading: false, quests: [], error: undefined });
});

it("reads the list again when a change names no quest, and drops one no longer listed", async () => {
    const {
        store,
        config: configure,
        changed,
        request,
    } = server([[quest("b", "Newer"), quest("a", "Older")], [quest("a", "Older")]]);
    configure(config("quests"));
    await vi.waitFor(() => expect(names(store)).toEqual(["Newer", "Older"]));
    changed({});
    await vi.waitFor(() => expect(names(store)).toEqual(["Older"]));
    expect(request).toHaveBeenCalledTimes(2);
    expect(store.get().error).toBeUndefined();
});

it("reads a quest without an owner, and fields it does not know, beside today's shape", async () => {
    const { ownerUserId: _owner, ...unowned } = quest("c", "Unsaid");
    const { store, config: configure } = server([
        [
            {
                ...quest("a", "Shared"),
                ownerUserId: null,
                taskId: "t1",
                agentId: "a",
                avatar: { kind: "image", thumbhash: "h1" },
                private: false,
                taskVersion: "12",
            },
            quest("b", "Owned"),
            unowned,
        ],
    ]);
    configure(config("quests"));
    await vi.waitFor(() => expect(names(store)).toEqual(["Shared", "Owned", "Unsaid"]));
    expect(store.get().quests.map((entry) => entry.ownerUserId)).toEqual([null, "usr1", null]);
    // Its picture is its task's; one from a server without its task has neither.
    expect(store.get().quests.map((entry) => entry.taskId)).toEqual(["t1", undefined, undefined]);
    expect(store.get().quests[0]!.avatar?.url).toMatch(
        /^http:\/\/cloud\.test\/v0\/tasks\/t1\/avatar/,
    );
    expect(store.get().error).toBeUndefined();
});
