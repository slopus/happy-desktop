import { expect, it } from "vitest";
import type { FeedItem } from "@slopus/happy-agent-client";
import type { HappyAgentArtifactTitlesStore } from "../artifacts/artifactTitlesStore.js";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";
import { happyAgentFeedCreate, type HappyAgentFeedFilter } from "./feed.js";

/** One entry about an artifact at `cursor`, a highlight or not; entries sort newest first. */
function item(index: number, highlight: boolean, seenAt: number | null = null): FeedItem {
    const cursor = String(index).padStart(6, "0");
    return {
        id: `item-${String(index)}`,
        version: `v-${cursor}`,
        cursor,
        subject: { type: "artifact", id: `artifact-${String(index)}` },
        cluster: "task:t1",
        created: true,
        updates: 0,
        actors: [],
        actorCount: 0,
        firstAt: index,
        lastAt: index,
        seenAt,
        preview: highlight,
        highlight,
    } as FeedItem;
}

/** Every artifact is read at once, so artifact entries settle as soon as they arrive. */
const artifactTitles = {
    get: () => ({ has: () => true }),
    subscribe: () => () => undefined,
    request: () => undefined,
    [Symbol.dispose]: () => undefined,
} as unknown as HappyAgentArtifactTitlesStore;

async function open(options: {
    readonly items: readonly FeedItem[];
    readonly highlights: boolean;
    readonly kept?: HappyAgentFeedFilter;
}) {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.feedSeed(options.items);
    daemon.feedHighlightsSet(options.highlights);
    const kept: HappyAgentFeedFilter[] = [];
    const sync = happyAgentSyncCreate();
    const feed = happyAgentFeedCreate({
        client: daemon.client,
        sync: sync.source,
        artifactTitles: () => artifactTitles,
        filterPersistence: {
            read: () => options.kept,
            write: (filter) => kept.push(filter),
        },
    });
    const page = feed.page();
    const count = feed.unread();
    count.subscribe(() => undefined);
    page.subscribe(() => undefined);
    sync.writer.healthReceived(await daemon.client.getHealth());
    sync.writer.bootstrapReceived({ cursor: daemon.cursorLatest() } as never);
    /** A changed entry the daemon keeps and announces, as the connection delivers it. */
    const deliver = (changed: FeedItem): void => {
        daemon.feedSeed([...daemon.feedItems().filter((each) => each.id !== changed.id), changed]);
        const event = daemon.eventEmit("feed.item.updated", { item: changed });
        sync.writer.updateReceived({ kind: "event", event, cursor: event.cursor });
    };
    return { daemon, page, count, kept, deliver };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
async function until(check: () => boolean): Promise<void> {
    for (let attempt = 0; attempt < 200 && !check(); attempt += 1) await settle();
    expect(check()).toBe(true);
}

/** What the page's reads asked for; the count's one-entry read is left out. */
const highlightsAsked = (daemon: ReturnType<typeof fakeHappyAgentDaemonCreate>) =>
    daemon.calls
        .filter((call) => call.method === "getFeed")
        .map((call) => call.args[0] as { highlights?: boolean; limit?: number })
        .filter((query) => query.limit !== 1)
        .map((query) => query.highlights);

it("asks the daemon for the highlights, which leave when they stop being one", async () => {
    const items = [item(4, true), item(3, false), item(2, true), item(1, false)];
    const feed = await open({ items, highlights: true, kept: "all" });
    await until(() => !feed.page.get().loading);
    expect(feed.page.get().highlightsAvailable).toBe(true);
    expect(feed.page.get().items).toHaveLength(4);

    feed.page.filterUpdate("highlights");

    expect(feed.kept).toEqual(["highlights"]);
    // The highlights already held show at once while the daemon is asked.
    expect(feed.page.get().items.map((entry) => entry.id)).toEqual(["item-4", "item-2"]);
    await until(() => highlightsAsked(feed.daemon).includes(true));

    feed.deliver({ ...item(4, false, 9), version: "v-000099" });
    await until(() => feed.page.get().items.length === 1);
    expect(feed.page.get().items[0]!.id).toBe("item-2");

    // All again: the highlights are a part of it with gaps, so it is read over.
    feed.page.filterUpdate("all");
    expect(feed.page.get().loading).toBe(true);
    await until(() => !feed.page.get().loading);
    expect(feed.page.get().items).toHaveLength(4);
});

it("counts only open highlights, which the visit reads", async () => {
    const feed = await open({
        items: [item(3, true), item(2, false), item(1, true, 5)],
        highlights: true,
        kept: "all",
    });
    await until(() => feed.daemon.callCount("markFeedReadAll") === 1);
    await until(() => feed.count.get().unread === 0);
    expect([...feed.page.get().newIds].sort()).toEqual(["item-2", "item-3"]);
});

it("offers no Highlights and counts nothing where the daemon keeps none", async () => {
    const feed = await open({
        items: [item(2, true), item(1, false)],
        highlights: false,
        kept: "highlights",
    });
    await until(() => !feed.page.get().loading);
    expect(feed.page.get().highlightsAvailable).toBe(false);
    expect(feed.page.get().filter).toBe("all");
    expect(feed.page.get().items).toHaveLength(2);
    expect(highlightsAsked(feed.daemon).every((asked) => asked === undefined)).toBe(true);
    expect(feed.count.get().unread).toBe(0);
});

it("opens on the filter the reader kept", async () => {
    const feed = await open({
        items: [item(3, false), item(2, true), item(1, false)],
        highlights: true,
        kept: "highlights",
    });
    expect(feed.page.get().filter).toBe("all");
    await until(() => !feed.page.get().loading);
    expect(feed.page.get().filter).toBe("highlights");
    expect(feed.page.get().items.map((entry) => entry.id)).toEqual(["item-2"]);
    expect(feed.kept).toEqual([]);
});

it("opens on Highlights when the reader kept no choice, and never shows another entry there", async () => {
    const feed = await open({
        items: [item(3, false), item(2, true), item(1, false)],
        highlights: true,
    });
    await until(() => !feed.page.get().loading);
    expect(feed.page.get().filter).toBe("highlights");
    expect(feed.page.get().items.map((entry) => entry.id)).toEqual(["item-2"]);
    expect(highlightsAsked(feed.daemon)).toEqual([true]);

    // A live entry that is no highlight never shows under Highlights.
    feed.deliver({ ...item(4, false), version: "v-000099" });
    await settle();
    expect(feed.page.get().items.map((entry) => entry.id)).toEqual(["item-2"]);
});

it("falls back to All where the daemon keeps no highlights", async () => {
    const feed = await open({ items: [item(2, true), item(1, false)], highlights: false });
    await until(() => !feed.page.get().loading);
    expect(feed.page.get().filter).toBe("all");
    expect(feed.page.get().items).toHaveLength(2);
});
