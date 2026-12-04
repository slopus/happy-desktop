import { expect, it, vi } from "vitest";
import type { FeedItem } from "@slopus/happy-agent-client";
import type { HappyAgentArtifactTitlesStore } from "../artifacts/artifactTitlesStore.js";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentFeedCreate } from "./feed.js";

function item(id: string, cursor: string, seenAt: number | null = null): FeedItem {
    return {
        id,
        version: `${cursor}-v`,
        cursor,
        subject: { type: "task", id: `task-${id}` },
        cluster: `task:task-${id}`,
        created: true,
        updates: 0,
        actors: [],
        actorCount: 0,
        firstAt: 1,
        lastAt: 1,
        seenAt,
    } as FeedItem;
}

const artifactTitles = {
    get: () => new Map(),
    subscribe: () => () => undefined,
    request: () => undefined,
    [Symbol.dispose]: () => undefined,
} as unknown as HappyAgentArtifactTitlesStore;

/**
 * A feed whose first page is `items`, whose daemon counts `unread` open
 * entries, and whose read-all answers when the test says. The page is not
 * visited until `visit` subscribes to it.
 */
function open(items: FeedItem[], unread: number) {
    let readAll: { resolve: (highlights: number) => void; reject: (error: Error) => void };
    /** What the daemon counts now, and the event it is as of. */
    let counted = { unread, cursor: "0001" };
    const client = {
        getFeed: vi.fn(async () => ({
            items,
            hasMore: false,
            unread: counted.unread,
            highlightsUnread: counted.unread,
            cursor: counted.cursor,
        })),
        markFeedReadAll: vi.fn(
            (_request: { through?: string }) =>
                new Promise<{ unread: number; highlightsUnread: number }>((resolve, reject) => {
                    readAll = {
                        resolve: (count) => {
                            counted = { unread: count, cursor: "0002" };
                            resolve({ unread: count, highlightsUnread: count });
                        },
                        reject,
                    };
                }),
        ),
        markFeedSeen: vi.fn(),
        endpoint: "https://daemon",
    };
    const sync = happyAgentSyncCreate();
    const feed = happyAgentFeedCreate({
        client: client as never,
        sync: sync.source,
        artifactTitles: () => artifactTitles,
        // These read every entry; Highlights is the default otherwise.
        filterPersistence: { read: () => "all", write: () => undefined },
    });
    const page = feed.page();
    const count = feed.unread();
    count.subscribe(() => undefined);
    sync.writer.healthReceived({ capabilities: { feed: true, feedHighlights: true } } as never);
    sync.writer.bootstrapReceived({ cursor: "0001", feedUnread: unread } as never);
    return {
        client,
        page,
        count,
        visit: () => page.subscribe(() => undefined),
        answer: (count: number) => readAll.resolve(count),
        fail: (error: Error) => readAll.reject(error),
    };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
async function until(check: () => boolean): Promise<void> {
    for (let attempt = 0; attempt < 200 && !check(); attempt += 1) await settle();
    expect(check()).toBe(true);
}

it("reads every entry when the reader comes to the page, keeping the open ones new", async () => {
    const feed = open([item("b", "0003"), item("a", "0002", 5)], 1);
    await until(() => feed.count.get().unread === 1);

    feed.visit();

    await until(() => feed.page.get().items.length === 2);
    expect(feed.client.markFeedReadAll).toHaveBeenCalledTimes(1);
    expect(feed.client.markFeedReadAll.mock.calls[0]![0].through).toBe("0003");
    expect([...feed.page.get().newIds]).toEqual(["b"]);
    feed.answer(0);
    await until(() => feed.count.get().unread === 0);
    expect([...feed.page.get().newIds]).toEqual(["b"]);
});

it("asks nothing while nothing is open", async () => {
    const feed = open([item("a", "0002", 5)], 0);
    feed.visit();
    await until(() => feed.page.get().items.length === 1);

    expect(feed.client.markFeedReadAll).not.toHaveBeenCalled();
    expect(feed.page.get().newIds.size).toBe(0);
});

it("says why when the daemon refuses, and reads again on the next visit", async () => {
    const feed = open([item("a", "0002")], 1);
    const leave = feed.visit();
    await until(() => feed.client.markFeedReadAll.mock.calls.length === 1);

    feed.fail(new Error("offline"));
    await until(() => feed.page.get().error !== null);
    expect(feed.count.get().unread).toBe(1);

    leave();
    feed.visit();
    expect(feed.client.markFeedReadAll).toHaveBeenCalledTimes(2);
});

it("keeps where the reader left the list, and starts another list at its top", async () => {
    const feed = open([item("b", "0003", 5), item("a", "0002", 5)], 0);
    feed.visit();
    await until(() => feed.page.get().items.length === 2);
    expect(feed.page.get().scrollPosition).toBeNull();
    let notified = 0;
    feed.page.subscribe(() => (notified += 1));

    feed.page.scrollPositionUpdate({ rowId: "a", offset: 12 });
    const left = feed.page.get();
    expect(left.scrollPosition).toEqual({ rowId: "a", offset: 12 });
    expect(notified).toBe(1);
    // The same place again is not a change, and nothing else moved with it.
    feed.page.scrollPositionUpdate({ rowId: "a", offset: 12 });
    expect(notified).toBe(1);
    expect(feed.page.get().items).toBe(left.items);
    expect(feed.client.getFeed).toHaveBeenCalledTimes(2);

    feed.page.filterUpdate("highlights");
    expect(feed.page.get().scrollPosition).toBeNull();
});
