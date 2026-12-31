import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { happyAgentAgentTitlesStoreCreate } from "../happyAgent/happyAgentAgentTitlesStore.js";
import {
    fakeQuestClusterCreate,
    type FakeQuestCluster,
    type FakeQuestSeed,
} from "../testing/fakeQuestCluster.js";
import { QUEST_UPDATE_CUT, QUEST_UPDATE_OVERTAKEN } from "./questFeedStore.js";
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
    cluster.taskArtifacts[Symbol.dispose]();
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
    while (feed.get().hasMore) {
        feed.olderLoad();
        await pass(10);
    }
    expect(new Set(feed.get().items.map((item) => item.id)).size).toBe(173);
});

/* ---- Artifacts of tasks ----------------------------------------------------- */

const ROADMAP = { kind: "task", artifactId: "road", title: "Secret roadmap" } as const;
const BUDGET = { kind: "task", artifactId: "money", title: "Open budget" } as const;
const TASKS = { road: ROADMAP.title, money: BUDGET.title };
/** An artifact as an entry of the seed names it. */
const linked = ({ artifactId, title }: typeof ROADMAP | typeof BUDGET, nodeId = "design") => ({
    artifactId,
    title,
    type: "html",
    by: ANN,
    at: 1,
    nodeId,
    taskArtifact: { agentId: artifactId, taskId: `task-of-${artifactId}` },
    node: { id: nodeId, kind: "mission", title: "Design" },
});
/** All that is held anywhere, and everything any listener is shown from now on. */
const watched = () => {
    const { missions } = cluster;
    const now = (): string => {
        const held: unknown[] = [];
        for (const store of [
            missions.artifacts("design"),
            missions.artifacts("launch"),
            missions.feed("design"),
            missions.feed("launch"),
        ])
            held.push(store.get());
        return JSON.stringify(held);
    };
    const seen: string[] = [];
    for (const store of [missions.artifacts("design"), missions.feed("design")])
        stops.push(store.subscribe(() => void seen.push(now())));
    return { now, seen };
};
const UPDATE = "POST v0/quest-nodes/design/updates";
const asked = (start: string): number =>
    cluster.calls.filter((call) => call.startsWith(start)).length;

it("shows nothing of a task's artifact it linked once the task is private", async () => {
    const { missions } = await start({ taskArtifacts: TASKS });
    const artifacts = missions.artifacts("design");
    const all = watched();
    await pass();
    // Its row takes the place of the one being linked, with no moment without either.
    const gaps: string[] = [];
    stops.push(
        artifacts.subscribe(() => {
            const { items, linking } = artifacts.get();
            const names = [...items, ...linking].map((one) => one.title);
            if (names.filter((name) => name === ROADMAP.title).length !== 1)
                gaps.push(names.join());
        }),
    );
    const release = cluster.answerHold("PUT v0/quest-nodes/design/task-artifacts/road");
    artifacts.artifactLink(ROADMAP);
    artifacts.artifactLink(BUDGET);
    await pass();
    release();
    await pass();
    expect(artifacts.get().linking).toEqual([]);
    expect(
        artifacts
            .get()
            .items.map((item) => item.title)
            .sort(),
    ).toEqual([BUDGET.title, ROADMAP.title]);
    expect(gaps).toEqual([]);
    expect(missions.feed("design").get().items).toHaveLength(3);

    all.seen.length = 0;
    cluster.taskReadable("road", false);
    await pass();
    expect(all.now()).not.toContain(ROADMAP.title);
    expect(all.now()).toContain(BUDGET.title);
    expect(artifacts.get()).toMatchObject({ linking: [], failure: null });
    // It never comes back, whatever is read, closed and opened after that.
    all.seen.length = 0;
    cluster.feedAdd({ nodeId: "design", kind: "update", text: "News" });
    await pass(20_000);
    for (const stop of stops.splice(0)) stop();
    watched();
    await pass(20_000);
    expect(all.seen.join()).not.toContain(ROADMAP.title);
    expect(all.now()).not.toContain(ROADMAP.title);

    // One refused because it went is not named either.
    missions.artifacts("design").artifactLink(ROADMAP);
    await pass();
    expect(artifacts.get()).toMatchObject({ linking: [], failure: null });
});

it("takes a task made private out of what the reader has not sent, and keeps their words", async () => {
    const { missions } = await start({ taskArtifacts: TASKS });
    const feed = missions.feed("design");
    const offers = missions.artifactOffers();
    const all = watched();
    shown(missions.node("design"));
    await pass();
    const node = missions.node("design").get().detail?.node;
    if (!node) throw new Error("The mission was not read.");
    // Nothing on screen that no news tells of: nothing is asked.
    await pass(30_000);
    expect(asked("GET v0/task-artifacts")).toBe(0);

    cluster.fail("POST v0/quest-nodes/design/updates", 500, "Not now.", { always: true });
    feed.draftTextUpdate("Sent words");
    feed.draftArtifactAdd(ROADMAP);
    feed.draftSubmit(node);
    feed.draftArtifactAdd(ROADMAP);
    feed.draftSubmit(node);
    feed.draftTextUpdate("Draft words");
    feed.draftArtifactAdd(ROADMAP);
    feed.draftArtifactAdd(BUDGET);
    stops.push(offers.subscribe(() => undefined));
    await pass(20_000);
    expect(feed.get().sending).toHaveLength(2);
    expect(feed.get().draft.artifacts).toEqual([ROADMAP, BUDGET]);

    // No quest names it, so nobody is told. An answer that failed is no answer.
    cluster.fail("GET v0/task-artifacts", 503, "Not now.", { always: true });
    cluster.taskReadable("road", false);
    await pass(12_000);
    expect(feed.get().draft.artifacts).toEqual([ROADMAP, BUDGET]);
    cluster.fail("GET v0/task-artifacts", 503, "Not now.");
    await pass(12_000);
    expect(all.now()).not.toContain(ROADMAP.title);
    expect(feed.get().draft).toMatchObject({ text: "Draft words", artifacts: [BUDGET] });
    expect(feed.get().sending.map(({ draft }) => [draft.text, draft.artifacts])).toEqual([
        ["Sent words", []],
    ]);
    expect([...offers.get()]).toEqual(["road"]);

    // One request for all of them, every few seconds.
    const before = asked("GET v0/task-artifacts");
    await pass(20_000);
    expect(asked("GET v0/task-artifacts") - before).toBe(4);

    // One that went between two of those is found before the update is sent.
    cluster.fail("POST v0/quest-nodes/design/updates", 500, "Not now.");
    feed.sendingDiscard(feed.get().sending[0]?.id ?? "");
    cluster.taskReadable("money", false);
    const posts = asked(UPDATE);
    feed.draftSubmit(node);
    await pass(60_000);
    expect(all.now()).not.toContain(BUDGET.title);
    // The rest is not what they sent, so they say whether it goes.
    expect(asked(UPDATE)).toBe(posts);
    expect(feed.get()).toMatchObject({
        draft: { text: "", artifacts: [] },
        sending: [
            { draft: { text: "Draft words", artifacts: [] }, error: { code: QUEST_UPDATE_CUT } },
        ],
    });
    expect(feed.get().sending[0]?.waiting).toBeUndefined();
    feed.sendingRetry(feed.get().sending[0]?.id ?? "");
    await pass();
    expect(feed.get().sending).toEqual([]);
    expect(feed.get().items[0]).toMatchObject({ text: "Draft words", artifacts: [] });
});

it("shows an artifact somebody else unlinked no more, whatever page it was on", async () => {
    const many = Array.from({ length: 330 }, (_, index) => ({
        ...linked(ROADMAP),
        artifactId: `doc-${String(index)}`,
        title: `Document ${String(index)}`,
        taskArtifact: undefined,
    }));
    const { missions } = await start({
        taskArtifacts: TASKS,
        artifacts: [...many, linked(BUDGET)],
    });
    const artifacts = missions.artifacts("design");
    shown(artifacts);
    await pass();
    artifacts.artifactLink(ROADMAP);
    await pass();
    while (artifacts.get().hasMore) {
        artifacts.olderLoad();
        await pass(10);
    }
    expect(artifacts.get().items).toHaveLength(332);
    const kept = artifacts.get().items.at(-2);
    const reads = asked("GET v0/quest-nodes/design/artifacts");
    cluster.taskArtifactUnlink("design", "road");
    cluster.taskArtifactUnlink("design", "money");
    await pass();
    expect(artifacts.get().items).toHaveLength(330);
    expect(JSON.stringify(artifacts.get())).not.toMatch(/Secret roadmap|Open budget/u);
    expect(artifacts.get().items.at(-1)).toBe(kept);
    // The whole list, in as few requests as the server answers it in.
    expect(asked("GET v0/quest-nodes/design/artifacts") - reads).toBe(2);
    // It can be linked again.
    artifacts.artifactLink(ROADMAP);
    await pass();
    expect(artifacts.get().items[0]?.title).toBe(ROADMAP.title);
});

it("takes it out of entries far behind the newest ones, and leaves the rest in place", async () => {
    const entries = history(700).map((item, index) =>
        index === 600
            ? { ...item, kind: "artifact", text: "", artifacts: [linked(ROADMAP)] }
            : index === 650
              ? { ...item, artifacts: [linked(ROADMAP), linked(BUDGET)] }
              : item,
    );
    const { missions } = await start({ taskArtifacts: TASKS, feed: entries });
    const feed = missions.feed("design");
    shown(feed);
    await pass();
    while (feed.get().hasMore) {
        feed.olderLoad();
        await pass(10);
    }
    const before = feed.get().items;
    expect(before).toHaveLength(700);
    const calls = cluster.calls.length;
    // News of the feed alone asks for its first page and nothing about artifacts.
    cluster.feedAdd({ nodeId: "design", kind: "update", text: "News" });
    await pass();
    expect(cluster.calls.length - calls).toBeLessThanOrEqual(2);
    expect(asked("GET v0/task-artifacts")).toBe(0);

    const least = { count: Infinity };
    stops.push(
        feed.subscribe(() => (least.count = Math.min(least.count, feed.get().items.length))),
    );
    const then = cluster.calls.length;
    cluster.taskReadable("road", false);
    await pass(20_000);
    const { items } = feed.get();
    expect(JSON.stringify(items)).not.toContain(ROADMAP.title);
    // The entry that only named it is gone; the one with words says them still.
    expect(items.some((item) => item.id === "h600")).toBe(false);
    expect(items.find((item) => item.id === "h650")).toMatchObject({
        text: "Update 650",
        artifacts: [{ title: BUDGET.title }],
    });
    // Every other entry is the very same one, all at once, for a request or two.
    expect(items).toHaveLength(700);
    expect(least.count).toBe(700);
    const same = new Set(before);
    expect(items.filter((item) => !same.has(item)).map((item) => item.id)).toEqual([
        items[0]?.id,
        "h650",
    ]);
    expect(cluster.calls.length - then).toBeLessThanOrEqual(3);
});

it("shows it where it was once the reader may read it again", async () => {
    const entries = history(230).map((item, index) =>
        index === 220 ? { ...item, text: "", artifacts: [linked(ROADMAP)] } : item,
    );
    const { missions } = await start({
        taskArtifacts: TASKS,
        feed: entries,
        artifacts: [linked(BUDGET), linked(ROADMAP)],
    });
    const feed = missions.feed("design");
    const artifacts = missions.artifacts("design");
    shown(feed);
    shown(artifacts);
    await pass();
    while (feed.get().hasMore) {
        feed.olderLoad();
        await pass(10);
    }
    const ids = feed.get().items.map((item) => item.id);
    const first = feed.get().items[0];
    // An answer written before it went and here after it does not bring it back.
    const release = cluster.answerHold("GET v0/quest-nodes/design/artifacts");
    cluster.emit({ questId: "launch", nodeIds: ["design"], parts: ["feed"] });
    await pass(500);
    cluster.taskReadable("road", false);
    await pass();
    release();
    await pass(300);
    expect(JSON.stringify([feed.get(), artifacts.get()])).not.toContain(ROADMAP.title);
    expect(feed.get().items).toHaveLength(229);

    cluster.taskReadable("road", true);
    await pass(3_000);
    expect(feed.get().items.map((item) => item.id)).toEqual(ids);
    expect(feed.get().items[0]).toBe(first);
    expect(feed.get().items[220]?.artifacts[0]?.title).toBe(ROADMAP.title);
    expect(artifacts.get().items.map((item) => item.title)).toEqual([BUDGET.title, ROADMAP.title]);
});

/** A feed with a linked artifact and an update the reader has not sent that names it too. */
const written = async () => {
    const { missions } = await start({
        taskArtifacts: TASKS,
        feed: [
            {
                id: "f1",
                nodeId: "design",
                kind: "update",
                at: 1,
                by: ANN,
                text: "Words",
                artifacts: [linked(ROADMAP)],
            },
        ],
    });
    const feed = missions.feed("design");
    const all = watched();
    shown(missions.node("design"));
    await pass();
    feed.draftTextUpdate("My words");
    feed.draftArtifactAdd(ROADMAP);
    await pass();
    expect(feed.get().items[0]?.artifacts).toMatchObject([ROADMAP]);
    return { missions, feed, all };
};
const CHECK = "GET v0/task-artifacts";
const NAMELESS = { kind: "task", artifactId: "road", title: "Artifact" };

/** What the reader wrote, sent while nobody can say whether they may link the artifact in it. */
const waited = async (ms = 70_000) => {
    const { missions, feed, all } = await written();
    const node = missions.node("design").get().detail?.node;
    if (!node) throw new Error("The mission was not read.");
    cluster.fail(CHECK, 503, "Not now.", { always: true });
    cluster.emit({ questId: "launch", parts: ["access"] });
    await pass(ms);
    feed.draftSubmit(node);
    await pass();
    const waits = (): void => {
        expect(asked(UPDATE)).toBe(0);
        expect(feed.get().sending).toMatchObject([
            { waiting: true, draft: { text: "My words", artifacts: [NAMELESS] } },
        ]);
        expect(feed.get().sending[0]?.error?.message).not.toContain(ROADMAP.title);
        expect(all.now()).not.toContain(ROADMAP.title);
    };
    /** Lets the check answer again. */
    const answers = (): void => cluster.fail(CHECK, 503, "Not now.");
    return { missions, feed, all, node, waits, answers };
};

it("sends a waiting update as it was written or not at all, whether artifacts are off or on", async () => {
    const { feed, waits, answers } = await waited();
    waits();
    cluster.taskArtifactsTurn(false);
    answers();
    await pass(1_000);
    waits();
    // Asking for it again changes nothing while they are off.
    feed.sendingRetry(feed.get().sending[0]?.id ?? "");
    await pass(120_000);
    waits();
    cluster.taskArtifactsTurn(true);
    await pass(10_000);
    expect(asked(UPDATE)).toBe(1);
    expect(feed.get().sending).toEqual([]);
    expect(feed.get().items[0]).toMatchObject({ text: "My words", artifacts: [ROADMAP] });
    await pass(120_000);
    expect(asked(UPDATE)).toBe(1);
});

it("sends nothing when artifacts go off while the check before it is on its way", async () => {
    const { missions, feed, all } = await written();
    const node = missions.node("design").get().detail?.node;
    if (!node) throw new Error("The mission was not read.");
    // Nothing else may be asking, so what is held is the check of the update itself.
    await pass(1_000);
    const release = cluster.answerHold(CHECK);
    feed.draftSubmit(node);
    await pass(100);
    cluster.taskArtifactsTurn(false);
    await pass(100);
    release();
    await pass(60_000);
    expect(asked(UPDATE)).toBe(0);
    expect(all.now()).not.toContain(ROADMAP.title);
    expect(feed.get().sending).toMatchObject([
        { waiting: true, draft: { text: "My words", artifacts: [NAMELESS] } },
    ]);
    cluster.taskArtifactsTurn(true);
    await pass(10_000);
    expect(asked(UPDATE)).toBe(1);
    expect(feed.get().items[0]).toMatchObject({ text: "My words", artifacts: [ROADMAP] });
});

it("posts the words alone once the reader takes the artifact it waits for out", async () => {
    const { feed, waits, answers } = await waited();
    cluster.taskArtifactsTurn(false);
    await pass(5_000);
    waits();
    feed.sendingArtifactsRemove(feed.get().sending[0]?.id ?? "");
    await pass();
    expect(asked(UPDATE)).toBe(1);
    expect(feed.get().sending).toEqual([]);
    expect(feed.get().items[0]).toMatchObject({ text: "My words", artifacts: [] });
    answers();
    cluster.taskArtifactsTurn(true);
    await pass(60_000);
    expect(asked(UPDATE)).toBe(1);
});

it("lets the reader decide about an update whose artifact turned out to be gone while it waited", async () => {
    const { feed, all, waits, answers } = await waited();
    waits();
    cluster.taskReadable("road", false);
    answers();
    await pass(60_000);
    expect(asked(UPDATE)).toBe(0);
    expect(all.now()).not.toContain(ROADMAP.title);
    expect(feed.get().sending).toMatchObject([
        { draft: { text: "My words", artifacts: [] }, error: { code: QUEST_UPDATE_CUT } },
    ]);
    // Even one that comes back stays out, as its name went for good.
    cluster.taskReadable("road", true);
    await pass(60_000);
    expect(asked(UPDATE)).toBe(0);
    feed.sendingRestore(feed.get().sending[0]?.id ?? "");
    expect(feed.get()).toMatchObject({ sending: [], draft: { text: "My words", artifacts: [] } });
});

it("drops a waiting update with the quest", async () => {
    const { feed, waits, answers } = await waited();
    waits();
    cluster.readable("launch", false);
    await pass();
    expect(feed.get()).toMatchObject({ sending: [], draft: { text: "", artifacts: [] } });
    answers();
    await pass(60_000);
    expect(asked(UPDATE)).toBe(0);
});

/* ---- The order of updates --------------------------------------------------- */

/** The words of each entry made since, in the order the server took them. */
const posted = (nodeId = "design"): readonly string[] =>
    cluster.missions
        .feed(nodeId)
        .get()
        .items.filter((item) => item.kind === "update" && item.id.startsWith("feed-"))
        .map((item) => item.text)
        .reverse();
/** An update with an artifact that waits for its check, which answers from now on. */
const first = async () => {
    const { missions } = await start({ taskArtifacts: TASKS });
    const feed = missions.feed("design");
    shown(feed);
    shown(missions.node("design"));
    shown(missions.node("logo"));
    await pass();
    const submit = (text: string, title: string, artifact = true): void => {
        const node = missions.node("design").get().detail?.node;
        if (!node) throw new Error("The mission was not read.");
        feed.draftTextUpdate(text);
        feed.draftChangeUpdate({ title });
        if (artifact) feed.draftArtifactAdd(ROADMAP);
        feed.draftSubmit(node);
    };
    cluster.fail(CHECK, 503, "Not now.", { always: true });
    submit("A", "Title A");
    await pass(12_000);
    expect(asked(UPDATE)).toBe(0);
    expect(feed.get().sending).toMatchObject([{ waiting: true, draft: { text: "A" } }]);
    const answers = (): void => cluster.fail(CHECK, 503, "Not now.");
    return { missions, feed, submit, answers };
};

it("sends updates of a node in the order they were submitted, whichever is confirmed first", async () => {
    const { feed, submit, answers } = await first();
    // The next check that is asked for works, and it is the one of the second.
    answers();
    submit("B", "Title B");
    submit("C", "Title C", false);
    await pass(100);
    expect(asked(UPDATE)).toBe(0);
    expect(feed.get().sending.map((one) => one.behind ?? false)).toEqual([false, true, true]);
    await pass(60_000);
    expect(feed.get().sending).toEqual([]);
    expect(posted()).toEqual(["A", "B", "C"]);
    expect(asked(UPDATE)).toBe(3);
    expect(cluster.node("design")?.title).toBe("Title C");
});

it("keeps their order when the first is still being checked as the second is submitted", async () => {
    const { feed, submit, answers } = await first();
    answers();
    const release = cluster.answerHold(CHECK);
    feed.sendingRetry(feed.get().sending[0]?.id ?? "");
    submit("B", "Title B");
    await pass(100);
    cluster.taskArtifactsTurn(false);
    release();
    await pass(1_000);
    expect(feed.get().sending).toMatchObject([
        { waiting: true, draft: { text: "A" } },
        { behind: true, draft: { text: "B" } },
    ]);
    cluster.taskArtifactsTurn(true);
    await pass(60_000);
    expect(posted()).toEqual(["A", "B"]);
    expect(cluster.node("design")?.title).toBe("Title B");
});

it.each(["discarded", "taken back", "refused"] as const)(
    "sends the next one once the first is %s",
    async (how) => {
        const { feed, submit, answers } = await first();
        submit("B", "Title B", false);
        await pass(1_000);
        expect(asked(UPDATE)).toBe(0);
        const id = feed.get().sending[0]?.id ?? "";
        if (how === "discarded") feed.sendingDiscard(id);
        else if (how === "taken back") feed.sendingRestore(id);
        else {
            cluster.fail(UPDATE, 422, "No.");
            answers();
        }
        await pass(60_000);
        expect(posted()).toEqual(["B"]);
        expect(cluster.node("design")?.title).toBe("Title B");
        if (how === "taken back")
            expect(feed.get().draft).toMatchObject({ text: "A", change: { title: "Title A" } });
        if (how !== "refused") {
            expect(feed.get().sending).toEqual([]);
            return;
        }
        // Tried again, it would put its older title over the newer one.
        expect(feed.get().sending).toMatchObject([{ draft: { text: "A" } }]);
        feed.sendingRetry(id);
        await pass();
        expect(feed.get().sending).toMatchObject([{ error: { code: QUEST_UPDATE_OVERTAKEN } }]);
        expect(cluster.node("design")?.title).toBe("Title B");
    },
);

it("holds back no update of another node", async () => {
    const { missions, feed } = await first();
    const other = missions.feed("logo");
    const node = missions.node("logo").get().detail?.node;
    if (!node) throw new Error("The task was not read.");
    other.draftChangeUpdate({ title: "Logo B" });
    other.draftSubmit(node);
    await pass(1_000);
    expect(other.get().sending).toEqual([]);
    expect(cluster.node("logo")?.title).toBe("Logo B");
    expect(feed.get().sending).toMatchObject([{ waiting: true, draft: { text: "A" } }]);
});

it("lets an edit of the node go ahead of a waiting update, which then never undoes it", async () => {
    const { missions, feed, answers } = await first();
    missions.node("design").nodeChange({ title: "Mine, later" });
    await pass(1_000);
    expect(cluster.node("design")?.title).toBe("Mine, later");
    expect(feed.get().sending).toMatchObject([
        {
            error: { code: QUEST_UPDATE_OVERTAKEN },
            draft: { text: "A", change: { title: "Title A" }, artifacts: [{ artifactId: "road" }] },
        },
    ]);
    expect(feed.get().sending[0]?.waiting).toBeUndefined();
    answers();
    await pass(60_000);
    const id = feed.get().sending[0]?.id ?? "";
    feed.sendingRetry(id);
    await pass();
    expect(asked(UPDATE)).toBe(0);
    // The rest of it goes once its writer says so.
    feed.sendingChangesRemove(id);
    await pass(10_000);
    expect(feed.get().sending).toEqual([]);
    expect(feed.get().items[0]).toMatchObject({ text: "A", artifacts: [ROADMAP] });
    expect(cluster.node("design")?.title).toBe("Mine, later");
});

it("stops an update whose check failed after the node was edited meanwhile", async () => {
    const { missions, feed, answers } = await first();
    answers();
    const release = cluster.answerHold(CHECK);
    feed.sendingRetry(feed.get().sending[0]?.id ?? "");
    await pass(100);
    missions.node("design").nodeChange({ title: "Mine, later" });
    cluster.taskArtifactsTurn(false);
    release();
    await pass(1_000);
    cluster.taskArtifactsTurn(true);
    await pass(60_000);
    expect(asked(UPDATE)).toBe(0);
    expect(cluster.node("design")?.title).toBe("Mine, later");
    expect(feed.get().sending).toMatchObject([{ error: { code: QUEST_UPDATE_OVERTAKEN } }]);
});

it("keeps a waiting update waiting when something else of the node is edited", async () => {
    const { missions, feed, answers } = await first();
    missions.node("design").nodeChange({ fields: { "quest/priority": "high" } });
    await pass(1_000);
    expect(feed.get().sending).toMatchObject([{ waiting: true }]);
    answers();
    await pass(60_000);
    // The edit has an entry of its own, without words.
    expect(posted()).toEqual(["", "A"]);
    expect(cluster.node("design")).toMatchObject({
        title: "Title A",
        fields: { "quest/priority": "high" },
    });
});

it("asks again after the check was refused once, and takes away what went since", async () => {
    const { feed, all } = await written();
    for (const status of [404, 405, 501]) {
        cluster.fail(CHECK, status, "There is nothing here.");
        await pass(12_000);
        // Nothing is hidden for one refusal, and it was asked again.
        expect(feed.get().draft.artifacts).toEqual([ROADMAP]);
        expect(feed.get().items[0]?.artifacts).toMatchObject([ROADMAP]);
    }
    cluster.fail(CHECK, 404, "There is nothing here.");
    cluster.emit({ questId: "launch", parts: ["access"] });
    await pass(300);
    cluster.taskReadable("road", false);
    await pass(3_000);
    expect(all.now()).not.toContain(ROADMAP.title);
    expect(feed.get()).toMatchObject({ draft: { text: "My words", artifacts: [] } });
    // It comes back in what the server names, once the reader may read it again.
    cluster.taskReadable("road", true);
    await pass(5_000);
    expect(feed.get().items[0]?.artifacts).toMatchObject([ROADMAP]);
});

it("hides what no answer confirms for a minute, and shows it again once one does", async () => {
    const { missions, feed, all } = await written();
    const node = missions.node("design").get().detail?.node;
    if (!node) throw new Error("The mission was not read.");
    // Its updates cannot be read either, so nothing at all says that it is still theirs.
    cluster.fail(CHECK, 404, "There is nothing here.", { always: true });
    cluster.fail("GET v0/quest-nodes/design/feed", 503, "Not now.", { always: true });
    cluster.emit({ questId: "launch", parts: ["access"] });
    await pass(50_000);
    expect(all.now()).toContain(ROADMAP.title);
    await pass(20_000);
    expect(all.now()).not.toContain(ROADMAP.title);
    // Their words stay, and that something was chosen, by its ID alone.
    expect(feed.get().items[0]).toMatchObject({ text: "Words", artifacts: [] });
    expect(feed.get().draft).toMatchObject({
        text: "My words",
        artifacts: [{ kind: "task", artifactId: "road", title: "Artifact" }],
    });
    // It is not sent while nobody can say whether it may be, and is asked about ever less often.
    feed.draftSubmit(node);
    await pass(60_000);
    expect(asked(UPDATE)).toBe(0);
    expect(feed.get().sending).toMatchObject([{ waiting: true, draft: { text: "My words" } }]);
    const before = asked(CHECK);
    await pass(300_000);
    expect(asked(CHECK) - before).toBeLessThan(30);
    expect(all.now()).not.toContain(ROADMAP.title);

    cluster.fail(CHECK, 404, "There is nothing here.");
    cluster.fail("GET v0/quest-nodes/design/feed", 503, "Not now.");
    await pass(70_000);
    // It goes by itself, once, as it was written.
    expect(asked(UPDATE)).toBe(1);
    expect(feed.get().sending).toEqual([]);
    expect(feed.get().items[1]?.artifacts).toMatchObject([ROADMAP]);
    expect(feed.get().items[0]).toMatchObject({ text: "My words", artifacts: [ROADMAP] });
});

it("shows no task's artifact while the server has them turned off", async () => {
    const { missions, feed, all } = await written();
    const offers = missions.artifactOffers();
    stops.push(offers.subscribe(() => undefined));
    await pass();
    cluster.taskArtifactsTurn(false);
    expect(all.now()).not.toContain(ROADMAP.title);
    // That something was chosen stays in what they write, without its name.
    expect(feed.get().draft).toMatchObject({ text: "My words", artifacts: [NAMELESS] });
    expect([...offers.get()].sort()).toEqual(["money", "road"]);
    const before = asked(CHECK);
    all.seen.length = 0;
    cluster.feedAdd({ nodeId: "design", kind: "update", text: "News" });
    cluster.emit({});
    await pass(120_000);
    expect(asked(CHECK)).toBe(before);
    expect(all.seen.join()).not.toContain(ROADMAP.title);

    cluster.taskReadable("money", false);
    cluster.taskArtifactsTurn(true);
    await pass(5_000);
    expect(feed.get().draft).toMatchObject({ text: "My words", artifacts: [ROADMAP] });
    expect(feed.get().items.at(-1)?.artifacts).toMatchObject([ROADMAP]);
    expect([...offers.get()]).toEqual(["money"]);
});

it("brings nothing back from an answer older than more losses than it remembers", async () => {
    const { feed, all } = await written();
    feed.draftArtifactRemove(ROADMAP);
    const release = cluster.answerHold("GET v0/quest-nodes/design/feed");
    cluster.feedAdd({ nodeId: "design", kind: "update", text: "News" });
    await pass();
    cluster.taskReadable("road", false);
    await pass();
    expect(all.now()).not.toContain(ROADMAP.title);
    // Many more go, so that it is among those forgotten.
    cluster.taskArtifacts.lost(Array.from({ length: 300 }, (_, at) => `gone${String(at)}`));
    all.seen.length = 0;
    release();
    await pass(20_000);
    expect(feed.get().items).toHaveLength(2);
    expect(all.seen.join()).not.toContain(ROADMAP.title);
    expect(all.now()).not.toContain(ROADMAP.title);
    // Given back, it is shown again though it was forgotten.
    cluster.taskReadable("road", true);
    await pass(5_000);
    expect(feed.get().items.at(-1)?.artifacts).toMatchObject([ROADMAP]);
});

it("reads a name again that was answered before more losses than it remembers", async () => {
    await start();
    let answer: () => void = () => undefined;
    let asks = 0;
    const titles = happyAgentAgentTitlesStoreCreate({
        client: {
            async getAgent(id) {
                if (id !== "road") return new Promise(() => undefined);
                asks += 1;
                if (asks > 1) throw new Error("It is not yours to read.");
                await new Promise<void>((resolve) => {
                    answer = resolve;
                });
                return { agent: { title: ROADMAP.title }, taskId: "t" } as never;
            },
        },
    });
    const seen: string[] = [];
    titles.subscribe(() => void seen.push(JSON.stringify([...titles.get()])));
    const others = Array.from({ length: 300 }, (_, at) => `gone${String(at)}`);
    titles.request(["road", ...others]);
    // They went one after another, while the first of the answers was on its way.
    for (const id of ["road", ...others]) titles.taskArtifacts.judged(new Map([[id, null]]));
    answer();
    await pass();
    expect(asks).toBe(2);
    expect(seen.join()).not.toContain(ROADMAP.title);
    titles[Symbol.dispose]();
});
