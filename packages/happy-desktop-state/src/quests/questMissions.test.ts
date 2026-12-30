import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
    fakeQuestClusterCreate,
    type FakeQuestCluster,
    type FakeQuestSeed,
} from "../testing/fakeQuestCluster.js";
import { questOptionValue, questValuesEdited, questValueToggle } from "./questFieldEdits.js";
import type { QuestTreeSnapshot } from "./questTreeStore.js";

/* What the quests of one server do under the reader's hands: nothing of a
 * quest is kept once it is not theirs to see, nothing they wrote is lost, one
 * act shows once, and news leaves what they read where it was. */

const ANN = { kind: "user", id: "ann" };

const seed: FakeQuestSeed = {
    viewerId: "bob",
    users: [
        { id: "ann", name: "Ann" },
        { id: "bob", name: "Bob" },
    ],
    nodes: [
        { id: "launch", kind: "quest", title: "Original quest" },
        { id: "design", kind: "mission", questId: "launch", title: "Design" },
        {
            id: "logo",
            kind: "task",
            questId: "launch",
            missionId: "design",
            title: "Draw the logo",
        },
        { id: "other", kind: "quest", title: "Another quest" },
    ],
    feed: [{ id: "f1", nodeId: "design", kind: "update", at: 1, by: ANN, text: "A private word" }],
    posts: [{ id: "p1", nodeId: "design", title: "Which color?", text: "Blue or green" }],
    comments: [
        { id: "c1", postId: "p1", text: "Comment 1", by: { kind: "user", id: "bob" } },
        { id: "c2", postId: "p1", text: "Comment 2", by: { kind: "user", id: "bob" } },
    ],
};

let cluster: FakeQuestCluster;
const stops: (() => void)[] = [];
const shown = (store: { subscribe(listener: () => void): () => void }): (() => void) => {
    const stop = store.subscribe(() => undefined);
    stops.push(stop);
    return stop;
};
/** Lets every read, hint and retry that is due by then happen. */
const pass = (ms = 2_000) => vi.advanceTimersByTimeAsync(ms);
const start = async (more: Partial<FakeQuestSeed> = {}): Promise<FakeQuestCluster> => {
    cluster = fakeQuestClusterCreate({ ...seed, ...more });
    return cluster;
};
const titles = (tree: QuestTreeSnapshot): readonly string[] =>
    tree.rows.flatMap((row) => (row.type === "node" ? [row.node.title] : []));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    cluster.missions[Symbol.dispose]();
    vi.useRealTimers();
});

/* ---- Access lost ----------------------------------------------------------- */

const SERVER_TEXT =
    /Original quest|Design|Draw the logo|private word|Which color|Blue or green|Comment/u;

/** Everything the stores hold of the quest, as text. */
function heldText({ missions }: FakeQuestCluster): string {
    const flat = (value: unknown): unknown =>
        value instanceof Map
            ? [...value].map(([key, one]) => [key, flat(one)])
            : value instanceof Set
              ? [...value]
              : value;
    return JSON.stringify(
        [
            missions.tree().get(),
            missions.children({ questId: "launch" }).get(),
            missions.node("launch").get(),
            missions.node("design").get(),
            missions.feed("design").get(),
            missions.board("design").get(),
            missions.post("p1").get(),
            missions.artifacts("design").get(),
            missions.spend("launch").get(),
            missions.media().get(),
        ],
        (_key, value: unknown) => flat(value),
    );
}

async function read(cluster: FakeQuestCluster) {
    const { missions } = cluster;
    const tree = shown(missions.tree());
    const stops = [
        tree,
        shown(missions.children({ questId: "launch" })),
        shown(missions.node("launch")),
        shown(missions.node("design")),
        shown(missions.feed("design")),
        shown(missions.board("design")),
        shown(missions.post("p1")),
        shown(missions.spend("launch")),
    ];
    await pass();
    expect(missions.node("design").get().detail?.node.title).toBe("Design");
    return () => {
        for (const stop of stops) stop();
    };
}

it("drops all it held of a quest made private while it is on screen", async () => {
    const { missions } = await start();
    await read(cluster);
    missions
        .media()
        .mediaOpen(
            { id: "a1", name: "Blue or green.png", mimeType: "image/png", size: 1, kind: "image" },
            [],
            "launch",
        );
    for (const text of ["Original quest", "Draw the logo", "private word", "Comment 2"])
        expect(heldText(cluster)).toContain(text);

    cluster.readable("launch", false);
    await pass();

    expect(missions.node("design").get()).toMatchObject({ phase: "gone", detail: null });
    expect(missions.post("p1").get()).toMatchObject({ phase: "gone", post: null, comments: [] });
    expect(missions.media().get().shown).toBeNull();
    expect(titles(missions.tree().get())).toEqual(["Another quest"]);
    expect(heldText(cluster)).not.toMatch(SERVER_TEXT);
});

it("shows nothing of it when it is opened again after it was closed", async () => {
    const { missions } = await start();
    const close = await read(cluster);
    const tree = shown(missions.tree());
    close();
    cluster.readable("launch", false);
    await pass();
    tree();

    // Before anything is asked, as the dialog first draws.
    expect(missions.node("design").get().detail).toBeNull();
    expect(missions.post("p1").get().post).toBeNull();
    const seen: unknown[] = [];
    stops.push(
        missions.node("design").subscribe(() => seen.push(missions.node("design").get().detail)),
    );
    await pass();
    expect(missions.node("design").get().phase).toBe("gone");
    expect(seen.every((detail) => detail === null)).toBe(true);
    expect(heldText(cluster)).not.toMatch(SERVER_TEXT);
});

it("ignores an answer that was on its way when access went", async () => {
    const { missions } = await start();
    await read(cluster);
    const release = [
        cluster.answerHold("GET v0/quest-nodes/design/feed"),
        cluster.answerHold("GET v0/quest-posts/p1"),
        cluster.answerHold("GET v0/quests/tree?questId=launch"),
    ];
    cluster.nodeChange("design", { title: "Design, second round" });
    cluster.feedAdd({ nodeId: "design", kind: "update", text: "Another private word" });
    cluster.emit({ questId: "launch", nodeIds: ["design"], parts: ["board"] });
    await pass(1_500);
    cluster.readable("launch", false);
    await pass();
    for (const one of release) one();
    await pass();
    expect(heldText(cluster)).not.toMatch(SERVER_TEXT);
});

it("drops what the reader was writing in it with the quest, and not before", async () => {
    const { missions } = await start();
    const close = await read(cluster);
    missions.feed("design").draftTextUpdate("Mine: an update");
    missions.board("design").composeOpen();
    missions.board("design").draftTitleUpdate("Mine: a question");
    const post = missions.post("p1");
    post.replyTextUpdate(null, "Mine: a comment");
    post.editOpen("c2");
    post.editTextUpdate("c2", "Mine: better words");
    post.replyOpen("c2");
    post.replyTextUpdate("c2", "Mine: a refused reply");
    cluster.fail("POST v0/quest-posts/p1/comments", 422, "No.");
    post.replySubmit("c2");
    cluster.fail("PATCH v0/quest-nodes/design", 422, "No.");
    missions.node("design").nodeChange({ title: "Mine: a title" });
    await pass();
    close();
    await read(cluster);
    const mine = () => new Set(heldText(cluster).match(/Mine: [a-z ]+/gu));
    expect(mine()).toEqual(
        new Set([
            "Mine: an update",
            "Mine: a question",
            "Mine: a comment",
            "Mine: better words",
            "Mine: a refused reply",
        ]),
    );
    expect(missions.node("design").get().failures).toHaveLength(1);

    cluster.readable("launch", false);
    await pass();
    expect(mine()).toEqual(new Set());
    expect(missions.node("design").get().failures).toEqual([]);

    // Nor do they come back with it.
    cluster.readable("launch", true);
    await pass();
    expect(missions.post("p1").get().phase).toBe("ready");
    expect(mine()).toEqual(new Set());
});

it("drops what was written in a mission that went while its quest is still there", async () => {
    const { missions } = await start();
    await read(cluster);
    missions.feed("design").draftTextUpdate("Mine: of the mission");
    missions.feed("launch").draftTextUpdate("Mine: of the quest");
    cluster.nodeRemove("design");
    await pass();
    expect(missions.node("design").get()).toMatchObject({ phase: "gone", detail: null });
    expect(missions.feed("design").get().draft.text).toBe("");
    expect(missions.feed("launch").get().draft.text).toBe("Mine: of the quest");
    expect(missions.node("launch").get().phase).toBe("ready");
});

it("shows the quest again once the reader may see it", async () => {
    const { missions } = await start();
    await read(cluster);
    cluster.readable("launch", false);
    await pass();
    cluster.readable("launch", true);
    await pass();
    expect(missions.node("design").get()).toMatchObject({ phase: "ready" });
    expect(titles(missions.tree().get())).toContain("Original quest");
});

it("keeps an archived quest that a tree without archived ones leaves out", async () => {
    const { missions } = await start();
    await read(cluster);
    cluster.nodeChange("launch", { archived: true });
    cluster.emit({});
    await pass();
    expect(titles(missions.tree().get())).toEqual(["Another quest"]);
    expect(missions.node("design").get().phase).toBe("ready");
});

/* ---- Rewriting comments ---------------------------------------------------- */

it("keeps one draft for each comment being rewritten, a refused one included", async () => {
    const { missions } = await start();
    const post = missions.post("p1");
    shown(post);
    await pass();
    post.editOpen("c1");
    post.editTextUpdate("c1", "Unsaved edit");
    post.editOpen("c2");
    post.editTextUpdate("c2", "Another edit");
    post.editOpen("c1");
    expect(post.get().editing.get("c1")?.text).toBe("Unsaved edit");
    expect(post.get().editing.get("c2")?.text).toBe("Another edit");

    cluster.fail("PATCH v0/quest-comments/c1", 422, "No.");
    post.editSubmit("c1");
    expect(post.get().editing.has("c1")).toBe(false);
    await pass();
    expect(post.get().editing.get("c1")?.text).toBe("Unsaved edit");
    expect(post.get().editing.get("c2")?.text).toBe("Another edit");
    expect(post.get().failure).not.toBeNull();

    post.editSubmit("c1");
    await pass();
    expect(post.get().comments.map((comment) => comment.text)).toEqual([
        "Unsaved edit",
        "Comment 2",
    ]);
    expect([...post.get().editing.keys()]).toEqual(["c2"]);
});

/* ---- Fields of several values ---------------------------------------------- */

it("changes one of several values and sends the rest as they were", async () => {
    const day = 86_400_000;
    const { missions } = await start();
    cluster.nodeChange("logo", {
        fields: { "team/reviews": [day, 2 * day], "team/checks": [true, false], "team/sizes": [1] },
    });
    const store = missions.node("logo");
    shown(store);
    await pass();
    const held = (name: string) => {
        const value = store.get().detail?.node.fields[name];
        return Array.isArray(value) ? value : [];
    };
    // The first date is moved while somebody else adds one the editor has not seen.
    const before = held("team/reviews")[0];
    cluster.nodeChange("logo", {
        fields: { ...cluster.node("logo")?.fields, "team/reviews": [day, 2 * day, 9 * day] },
    });
    await pass();
    const dates = questValuesEdited(held("team/reviews"), [{ before, value: 5 * day }]);
    store.nodeChange({ fields: { "team/reviews": dates ?? null } });
    store.nodeChange({
        fields: { "team/checks": questValueToggle(true, held("team/checks"), false) },
    });
    store.nodeChange({
        fields: {
            "team/sizes": questValueToggle(
                true,
                held("team/sizes"),
                questOptionValue({ valueType: "number" }, { value: "2", label: "Two" }),
            ),
        },
    });
    await pass();
    expect(cluster.node("logo")?.fields).toMatchObject({
        "team/reviews": [5 * day, 2 * day, 9 * day],
        "team/checks": [true],
        "team/sizes": [1, 2],
    });
});

it("adds, removes and leaves values, and says when nothing changed", () => {
    expect(questValuesEdited(["a", "b"], [{ before: "a", value: null }, { value: "c" }])).toEqual([
        "b",
        "c",
    ]);
    expect(questValuesEdited(["a"], [{ before: "a", value: null }])).toEqual([]);
    expect(questValuesEdited([1, 2], [{ before: 1, value: undefined }])).toBeUndefined();
    expect(questValuesEdited(["a"], [{ before: "a", value: "a" }, { value: "a" }])).toBeUndefined();
    expect(questValueToggle(false, [true], true)).toBeNull();
    expect(questValueToggle(false, [true], false)).toBe(false);
});

/* ---- Making something ------------------------------------------------------ */

const make = async (kind: "quest" | "mission" | "task", parentId: string | null, text: string) => {
    const tree = cluster.missions.tree();
    tree.createOpen(kind, parentId);
    tree.createTextUpdate(text);
    tree.createSubmit();
};

it.each([
    ["quest", null, "POST v0/quests"],
    ["mission", "launch", "POST v0/quests/launch/missions"],
    ["task", "design", "POST v0/quest-nodes/design/tasks"],
] as const)("shows a new %s once while its answer is late", async (kind, parentId, request) => {
    const { missions } = await start();
    const tree = missions.tree();
    shown(tree);
    await pass();
    tree.nodeFoldUpdate("design", true);
    const answer = cluster.answerHold(request);
    await make(kind, parentId, "One new");
    const counts = new Set([1]);
    const keys = new Set<string>();
    stops.push(
        tree.subscribe(() => {
            const rows = tree
                .get()
                .rows.filter((row) => row.type === "node" && row.node.title === "One new");
            counts.add(rows.length);
            for (const row of rows) keys.add(row.key);
        }),
    );
    // The event and a whole read come before the answer.
    await pass();
    cluster.emit({});
    await pass();
    answer();
    await pass();
    expect([...counts]).toEqual([1]);
    expect(keys.size).toBe(1);
    expect(titles(tree.get()).filter((title) => title === "One new")).toHaveLength(1);
});

it("asks again under the same key when an answer is lost, and makes it once", async () => {
    const { missions } = await start();
    const tree = missions.tree();
    shown(tree);
    await pass();
    cluster.answerHold("POST v0/quests/launch/missions", "lost")();
    await make("mission", "launch", "One new");
    await pass(5_000);
    expect(cluster.calls.filter((call) => call === "POST v0/quests/launch/missions")).toHaveLength(
        2,
    );
    expect(tree.get().failures).toEqual([]);
    expect(titles(tree.get()).filter((title) => title === "One new")).toHaveLength(1);
});

it("shows what somebody else makes beside one being made here", async () => {
    const { missions } = await start();
    const tree = missions.tree();
    shown(tree);
    await pass();
    const answer = cluster.answerHold("POST v0/quests/launch/missions");
    await make("mission", "launch", "One new");
    await pass();
    cluster.nodeAdd({ id: "theirs", kind: "mission", questId: "launch", title: "Theirs" });
    await pass();
    expect(titles(tree.get())).toEqual(expect.arrayContaining(["One new", "Theirs"]));
    answer();
    await pass();
    expect(titles(tree.get()).filter((title) => title === "One new")).toHaveLength(1);
});

/* ---- History --------------------------------------------------------------- */

const history = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
        id: `h${String(index)}`,
        nodeId: "design",
        kind: "update",
        at: 1_000_000 - index,
        by: ANN,
        text: `Update ${String(index)}`,
    }));

it("keeps the history the reader loaded when something new arrives", async () => {
    const { missions } = await start({ feed: history(1_500) });
    const feed = missions.feed("design");
    shown(feed);
    await pass();
    while (feed.get().hasMore) {
        feed.olderLoad();
        await pass(10);
    }
    expect(feed.get().items).toHaveLength(1_500);
    const last = feed.get().items.at(-1);
    const least = { count: Infinity };
    stops.push(
        feed.subscribe(() => (least.count = Math.min(least.count, feed.get().items.length))),
    );
    cluster.feedAdd({ nodeId: "design", kind: "update", text: "News" });
    await pass();
    expect(feed.get().items).toHaveLength(1_501);
    expect(feed.get().items[0]?.text).toBe("News");
    // The very same entries, so nothing the reader sees is drawn again.
    expect(feed.get().items.at(-1)).toBe(last);
    expect(least.count).toBeGreaterThanOrEqual(1_500);
});

it("keeps the last entry in place when news pushes it past the page it was read with", async () => {
    const { missions } = await start({ feed: history(170) });
    const feed = missions.feed("design");
    shown(feed);
    await pass();
    feed.olderLoad();
    await pass(10);
    expect(feed.get().items).toHaveLength(100);
    for (let index = 0; index < 3; index += 1)
        cluster.feedAdd({ nodeId: "design", kind: "update", text: `News ${String(index)}` });
    await pass();
    const ids = feed.get().items.map((item) => item.id);
    expect(ids).toContain("h99");
    expect(ids.slice(3, 103)).toEqual(history(100).map((item) => item.id));
    expect(feed.get().hasMore).toBe(true);
    feed.olderLoad();
    await pass(10);
    expect(new Set(feed.get().items.map((item) => item.id)).size).toBe(173);
});
