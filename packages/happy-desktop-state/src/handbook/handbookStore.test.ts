import { afterEach, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { fakeHandbookClusterCreate } from "../testing/fakeHandbookCluster.js";
import { happyAgentHandbookStoreCreate } from "./handbookStore.js";
import type { HappyAgentHandbookItemId, HappyAgentHandbookStore } from "./handbookTypes.js";

/**
 * The handbook against a cluster held in memory: the list and what the reader
 * may do, a review that applies the drafts as the reader saw them, live drafts
 * that take only their own item's frames, and a history read as it is opened.
 */

const DEPLOYS = "hb_deploys" as HappyAgentHandbookItemId;
const STYLE = "hb_style" as HappyAgentHandbookItemId;

const opened: { [Symbol.dispose](): void }[] = [];
afterEach(() => {
    for (const store of opened.splice(0)) store[Symbol.dispose]();
    vi.useRealTimers();
});

function setup(options: { readonly securityPages?: boolean } = {}) {
    const cluster = fakeHandbookClusterCreate();
    const sync = happyAgentSyncCreate();
    const handbook = happyAgentHandbookStoreCreate({
        request: cluster.request,
        sync: sync.source,
        selfUserId: async () => "u_viewer",
        securityPages: () => options.securityPages ?? true,
        now: cluster.now,
    });
    opened.push(handbook);
    return { cluster, sync, handbook };
}

async function settled(store: HappyAgentHandbookStore, check: () => boolean): Promise<void> {
    await vi.waitFor(() => {
        if (!check()) throw new Error(JSON.stringify(store.get().review ?? store.get().status));
    });
}

it("lists the items in order, and what the reader may do", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", text: "Ship on Fridays." });
    cluster.itemAdd({ id: STYLE, title: "Code style", text: "Tabs.", alwaysInContext: true });
    cluster.applyNow(STYLE);
    cluster.granted = ["handbook.edit"];
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().status === "ready");
    const snapshot = handbook.get();
    expect(
        snapshot.items.map((item) => [item.title, item.pending, item.applied?.revision]),
    ).toEqual([
        ["Deploys", true, undefined],
        ["Code style", false, 1],
    ]);
    expect(snapshot.access).toEqual({ edit: true, apply: false, security: false });
    expect(snapshot.viewerId).toBe("u_viewer");
});

it("reads the list again on a handbook event", async () => {
    const { cluster, sync, handbook } = setup();
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().status === "ready");
    expect(handbook.get().items).toEqual([]);
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", by: "u_kirill" });
    sync.writer.updateReceived({
        kind: "event",
        cursor: "c1",
        event: { type: "handbook.created", payload: { id: DEPLOYS } } as never,
    });
    await settled(handbook, () => handbook.get().items.length === 1);
});

it("applies each draft as the reviewer saw it, and leaves later edits pending", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", text: "Deploy after CI." });
    cluster.applyNow(DEPLOYS);
    cluster.draftWrite(DEPLOYS, "Deploy to staging first.");
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items[0]?.pending === true);
    // Typing reaches no journal event, so the list still holds the draft at 2.
    cluster.draftWrite(DEPLOYS, "Deploy to staging first.\n\nRoll back from the thread.");

    handbook.reviewOpen([DEPLOYS]);
    await settled(handbook, () => handbook.get().review?.items[0]?.comparison.type === "ready");
    const reviewed = handbook.get().review!.items[0]!;
    // The review asked where the draft stands, rather than trusting the list.
    expect(reviewed.baseSeq).toBe(3);
    expect(reviewed.comparison).toEqual({
        type: "ready",
        value: {
            before: "Deploy after CI.",
            after: "Deploy to staging first.\n\nRoll back from the thread.",
        },
    });

    // Kirill keeps typing while the sheet is open.
    cluster.draftWrite(DEPLOYS, "Deploy to staging first, then smoke test.", "u_kirill");
    handbook.reviewNoteUpdate("Staging first");
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().review === undefined);

    const apply = cluster.calls.find((call) => call.path === "v0/handbook/apply");
    expect(apply?.body).toMatchObject({
        note: "Staging first",
        items: [{ id: DEPLOYS, baseSeq: 3 }],
    });
    await settled(handbook, () => handbook.get().items[0]?.applied?.revision === 2);
    expect(handbook.get().items[0]).toMatchObject({ pending: true, pendingUserIds: ["u_kirill"] });
});

it("says who is still writing in a reviewed draft", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", text: "One.", by: "u_kirill" });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items.length === 1);
    handbook.reviewOpen([DEPLOYS]);
    await settled(
        handbook,
        () => handbook.get().review?.items[0]?.editingUserIds.includes("u_kirill") === true,
    );
    expect(handbook.get().review!.items[0]!.changedSinceOpened).toBe(false);
});

it("explains a refused apply in the review and lets it be tried again", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", text: "One." });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items.length === 1);
    handbook.reviewOpen([DEPLOYS]);
    // Nothing applies until the review has read where the draft stands.
    handbook.reviewSubmit();
    expect(handbook.get().review?.applying).toBe(false);
    await settled(handbook, () => handbook.get().review?.items[0]?.comparison.type === "ready");
    cluster.refuseNext("POST", "v0/handbook/apply", 409, {
        error: { code: "handbook_budget", message: "Too big." },
        bytes: 300_000,
        limit: 262_144,
    });
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().review?.error !== undefined);
    expect(handbook.get().review).toMatchObject({ applying: false });
    expect(handbook.get().review!.error!.message).toContain("293 KB");

    // Never answered, then answered: one mutation ID across both attempts.
    cluster.failNext("POST", "v0/handbook/apply");
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().review?.applying === false);
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().review === undefined);
    const ids = cluster.calls
        .filter((call) => call.path === "v0/handbook/apply")
        .map((call) => (call.body as { mutationId: string }).mutationId);
    expect(ids).toHaveLength(3);
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids[1]).toBe(ids[2]);
});

it("sends a typed title once typing rests, and shows it meanwhile", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys" });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items.length === 1);
    handbook.titleUpdate(DEPLOYS, "Deploy");
    handbook.titleUpdate(DEPLOYS, "Deploys and rollbacks");
    expect(handbook.get().edits.get(DEPLOYS)?.title).toBe("Deploys and rollbacks");
    await settled(handbook, () => handbook.get().items[0]?.title === "Deploys and rollbacks");
    await settled(handbook, () => handbook.get().edits.size === 0);
    expect(cluster.calls.filter((call) => call.method === "PATCH")).toHaveLength(1);
});

it("carries a draft live, taking only its own item's frames", async () => {
    const { cluster, sync, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", text: "Ship." });
    const draft = handbook.draft(DEPLOYS);
    draft.subscribe(() => undefined);
    sync.writer.bootstrapReceived({} as never);
    sync.writer.updateReceived({ kind: "connected", cursor: "c0", streamId: "stream_1" as never });
    await vi.waitFor(() => {
        if (draft.get().status !== "live") throw new Error(draft.get().status);
    });
    const snapshot = draft.get();
    if (snapshot.status !== "live") throw new Error("not live");
    expect(snapshot.ydoc.getText("markdown").toString()).toBe("Ship.");
    expect(cluster.calls.some((call) => call.path === "v0/handbook/hb_deploys/subscribe")).toBe(
        true,
    );

    // A frame for another item, or for a Surface, changes nothing here.
    const other = new Y.Doc();
    other.getText("markdown").insert(0, "elsewhere ");
    const elsewhere = btoa(String.fromCharCode(...Y.encodeStateAsUpdate(other)));
    sync.writer.updateReceived({
        kind: "document",
        frame: { type: "document.update", data: { itemId: STYLE, seq: 9, update: elsewhere } },
    } as never);
    sync.writer.updateReceived({
        kind: "document",
        frame: { type: "document.update", data: { surfaceId: DEPLOYS, seq: 9, update: elsewhere } },
    } as never);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(snapshot.ydoc.getText("markdown").toString()).toBe("Ship.");

    // The reader types: the change reaches the draft on the cluster.
    snapshot.ydoc.getText("markdown").insert(5, " Today.");
    await vi.waitFor(() => {
        if (cluster.draftText(DEPLOYS) !== "Ship. Today.")
            throw new Error(cluster.draftText(DEPLOYS));
    });
});

it("builds the history from revisions and sessions, and reads a change only when opened", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", text: "One." });
    cluster.applyNow(DEPLOYS);
    cluster.advance(10 * 60 * 1_000);
    cluster.draftWrite(DEPLOYS, "Two.", "u_kirill");
    const history = handbook.history(DEPLOYS);
    history.subscribe(() => undefined);
    await vi.waitFor(() => {
        if (history.get().status !== "ready") throw new Error("loading");
    });
    expect(history.get().entries.map((entry) => entry.key)).toEqual(["s:2-2", "r:1", "s:1-1"]);
    expect(cluster.calls.some((call) => call.path.includes("?seq="))).toBe(false);

    history.entryToggle("s:2-2");
    await vi.waitFor(() => {
        if (history.get().expanded.get("s:2-2")?.type !== "ready") throw new Error("loading");
    });
    expect(history.get().expanded.get("s:2-2")).toEqual({
        type: "ready",
        value: { before: "One.", after: "Two." },
    });

    history.entryRestore("r:1");
    await vi.waitFor(() => {
        if (cluster.draftText(DEPLOYS) !== "One.") throw new Error(cluster.draftText(DEPLOYS));
    });
});

it("lists folders, and makes, renames and refuses them in their dialog", async () => {
    const { cluster, handbook } = setup();
    cluster.folderAdd({ id: "hf_sales", name: "Sales", icon: "trending-up-outline" });
    cluster.folderAdd({ id: "hf_enable", name: "Enablement", parentId: "hf_sales" });
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", folderId: "hf_enable" });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().status === "ready");
    expect(handbook.get().folders.map((folder) => [folder.name, folder.parentId])).toEqual([
        // Every member's first list read makes their private root.
        ["Private", null],
        ["Sales", null],
        ["Enablement", "hf_sales"],
    ]);
    expect(handbook.get().items[0]?.folderId).toBe("hf_enable");

    handbook.folderCreateOpen("hf_sales" as never);
    handbook.folderNameUpdate("enablement");
    handbook.folderSubmit();
    await settled(handbook, () => handbook.get().folderEdit?.error !== undefined);
    expect(handbook.get().folderEdit?.error?.message).toBe(
        "There's already a folder named “enablement” here.",
    );
    handbook.folderNameUpdate("Forecast");
    handbook.folderSubmit();
    await settled(handbook, () => handbook.get().folderEdit === undefined);
    expect(handbook.get().folders.map((folder) => folder.name)).toContain("Forecast");

    handbook.folderEditOpen("hf_sales" as never);
    handbook.folderIconUpdate("megaphone-outline");
    handbook.folderNameUpdate("Revenue");
    handbook.folderSubmit();
    await settled(handbook, () => handbook.get().folderEdit === undefined);
    expect(cluster.folder("hf_sales")?.name).toBe("Revenue");
    expect(handbook.get().folders.find((folder) => folder.id === "hf_sales")?.icon).toBe(
        "megaphone-outline",
    );
});

it("moves items and folders, and says why a move was refused", async () => {
    const { cluster, handbook } = setup();
    cluster.folderAdd({ id: "hf_a", name: "A" });
    cluster.folderAdd({ id: "hf_b", name: "B", parentId: "hf_a" });
    cluster.folderAdd({ id: "hf_c", name: "C", parentId: "hf_b" });
    cluster.folderAdd({ id: "hf_d", name: "D", parentId: "hf_c" });
    cluster.folderAdd({ id: "hf_x", name: "X" });
    cluster.folderAdd({ id: "hf_y", name: "Y", parentId: "hf_x" });
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys" });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().status === "ready");

    handbook.moveOpen({ kind: "item", itemId: DEPLOYS });
    cluster.failNext("PATCH", `v0/handbook/${DEPLOYS}`);
    handbook.moveSubmit("hf_d" as never);
    await settled(handbook, () => handbook.get().move?.error !== undefined);
    handbook.moveSubmit("hf_d" as never);
    await settled(handbook, () => handbook.get().move === undefined);
    expect(cluster.folderOf(DEPLOYS)).toBe("hf_d");
    // Tried again after no answer, the move kept its mutation ID.
    const moves = cluster.calls.filter((call) => call.path === `v0/handbook/${DEPLOYS}`);
    expect(
        new Set(moves.map((call) => (call.body as { mutationId: string }).mutationId)).size,
    ).toBe(1);
    expect(handbook.get().items[0]?.folderId).toBe("hf_d");

    // X holds Y, so X under D would be five levels deep.
    handbook.moveOpen({ kind: "folder", folderId: "hf_x" as never });
    handbook.moveSubmit("hf_c" as never);
    await settled(handbook, () => handbook.get().move?.error !== undefined);
    expect(handbook.get().move?.error?.code).toBe("invalid");
    handbook.moveSubmit(null);
    await settled(handbook, () => handbook.get().move === undefined);
});

it("shows why a page or folder action did not happen", async () => {
    const { cluster, handbook } = setup();
    cluster.folderAdd({ id: "hf_a", name: "A" });
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", folderId: "hf_a" });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().status === "ready");

    handbook.folderDelete("hf_a" as never);
    await settled(handbook, () => handbook.get().failure !== undefined);
    expect(handbook.get().failure?.code).toBe("not_empty");
    // A removed page is not shown, but its folder holds it until deleting moves it out.
    cluster.folderAdd({ id: "hf_old", name: "Old" });
    cluster.itemAdd({ id: STYLE, title: "Style", folderId: "hf_old" });
    handbook.failureDismiss();
    expect(handbook.get().failure).toBeUndefined();

    cluster.refuseNext("POST", "v0/handbook", 403, { error: { code: "forbidden" } });
    await expect(handbook.itemCreate("Untitled", null)).rejects.toThrow();
    expect(handbook.get().failure).toBeDefined();

    cluster.failNext("POST", `v0/handbook/${DEPLOYS}/discard`);
    handbook.itemDiscard(DEPLOYS);
    await settled(handbook, () => handbook.get().failure?.message !== undefined);

    cluster.refuseNext("POST", `v0/handbook/${DEPLOYS}/remove`, 409, {
        error: { code: "removed" },
    });
    expect(await handbook.itemRemove(DEPLOYS)).toBe(false);
    expect(handbook.get().failure).toBeDefined();
    expect(await handbook.itemRemove(DEPLOYS)).toBe(true);
    expect(handbook.get().failure).toBeUndefined();

    const id = await handbook.itemCreate("Forecast", "hf_a" as never);
    expect(cluster.folderOf(id)).toBe("hf_a");

    expect(await handbook.itemRemove(STYLE)).toBe(true);
    await settled(handbook, () => !handbook.get().items.some((item) => item.id === STYLE));
    handbook.folderDelete("hf_old" as never);
    await settled(handbook, () => !handbook.get().folders.some((folder) => folder.id === "hf_old"));
    expect(cluster.folder("hf_old")).toBeUndefined();
    expect(cluster.folderOf(STYLE)).toBeNull();

    handbook.folderCreateOpen(null);
    handbook.folderNameUpdate("Sales/Ops");
    handbook.folderSubmit();
    expect(handbook.get().folderEdit?.error?.message).toBe("A folder name can't contain “/”.");
});

it("credits an agent's draft edits apart from its person's typing", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({
        id: DEPLOYS,
        title: "Deploys",
        text: "Deploy after CI.",
        by: "u_kirill",
        agentId: "a_joy",
    });
    cluster.applyNow(DEPLOYS);
    cluster.draftWrite(DEPLOYS, "Deploy to staging first.", "u_kirill");
    cluster.draftWrite(DEPLOYS, "Deploy to staging first, then smoke test.", "u_kirill", "a_joy");
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items[0]?.pending === true);
    expect(handbook.get().items[0]).toMatchObject({
        createdBy: "u_kirill",
        createdByAgentId: "a_joy",
        pendingUserIds: ["u_kirill"],
        pendingAgentIds: ["a_joy"],
    });

    const history = handbook.history(DEPLOYS);
    opened.push(history);
    history.subscribe(() => undefined);
    await vi.waitFor(() => expect(history.get().status).toBe("ready"));
    const actors = history
        .get()
        .entries.flatMap((entry) => (entry.kind === "session" ? [entry.session.actor] : []));
    // Kirill's typing and Joy's edit for him are two sessions, newest first.
    expect(actors.slice(0, 2)).toEqual([
        { userId: "u_kirill", agentId: "a_joy" },
        { userId: "u_kirill", agentId: null },
    ]);

    handbook.reviewOpen([DEPLOYS]);
    await settled(handbook, () => handbook.get().review?.items[0]?.comparison.type === "ready");
    expect(handbook.get().review!.items[0]!.contributorAgentIds).toEqual(["a_joy"]);
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().items[0]?.pending === false);
    const { handbookRevisionRead } = await import("./handbookRead.js");
    const revision = handbookRevisionRead(
        await cluster.request("GET", `v0/handbook/${DEPLOYS}/revisions/2`),
    );
    expect(revision).toMatchObject({ contributors: ["u_kirill"], contributorAgentIds: ["a_joy"] });
});

it("reads an older server's items, which name no agents, as having none", async () => {
    const { handbookItemRead } = await import("./handbookRead.js");
    const read = handbookItemRead({
        id: "hb_old",
        title: "Old",
        alwaysInContext: false,
        order: "a",
        createdBy: "u_viewer",
        createdAt: 1,
        updatedAt: 1,
        draftSeq: 0,
        pending: false,
        pendingUserIds: [],
        applied: null,
    });
    expect(read?.item).toMatchObject({
        createdByAgentId: null,
        pendingAgentIds: [],
        folderId: null,
    });
    // An agent working for nobody made this one.
    expect(
        handbookItemRead({
            id: "hb_new",
            title: "New",
            alwaysInContext: false,
            order: "b",
            createdBy: null,
            createdByAgentId: "a_ops",
            createdAt: 1,
            updatedAt: 1,
            draftSeq: 1,
            pending: true,
            pendingUserIds: [],
            pendingAgentIds: ["a_ops"],
            applied: null,
        })?.item,
    ).toMatchObject({ createdBy: null, createdByAgentId: "a_ops", pendingAgentIds: ["a_ops"] });
});

it("lets a plain member do everything in their private tree, and nothing crosses it", async () => {
    const { cluster, handbook } = setup();
    cluster.granted = [];
    const root = cluster.privateRoot();
    cluster.folderAdd({ id: "hf_notes", name: "Notes", parentId: root });
    cluster.folderAdd({ id: "hf_team", name: "Team" });
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", folderId: "hf_team", text: "Team." });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().status === "ready");
    const notes = handbook.get().folders.find((folder) => folder.id === "hf_notes");
    expect(notes).toMatchObject({ private: true, ownerUserId: "u_viewer" });
    expect(handbook.get().items[0]).toMatchObject({ private: false, ownerUserId: null });
    expect(handbook.get().access).toEqual({ edit: false, apply: false, security: false });

    // No team permission is needed inside the private tree.
    const mine = await handbook.itemCreate("Journal", "hf_notes" as never);
    expect(handbook.get().items.find((item) => item.id === mine)?.private).toBe(true);
    cluster.draftWrite(mine, "Mine.");
    handbook.titleUpdate(mine, "My journal");
    await settled(handbook, () =>
        handbook.get().items.some((item) => item.id === mine && item.title === "My journal"),
    );
    handbook.reviewOpen([mine, DEPLOYS]);
    // One apply holds one tree, and the team page is not the reader's to apply.
    expect(handbook.get().review?.items.map((entry) => entry.itemId)).toEqual([mine]);
    await settled(handbook, () => handbook.get().review?.items[0]?.comparison.type === "ready");
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().review === undefined);
    await settled(
        handbook,
        () => handbook.get().items.find((item) => item.id === mine)?.applied?.revision === 1,
    );

    // The team tree still refuses a plain member.
    await expect(handbook.itemCreate("Nope", "hf_team" as never)).rejects.toThrow();
    handbook.failureDismiss();

    // Moving across is refused here, before the server is asked.
    handbook.moveOpen({ kind: "item", itemId: mine });
    const asked = cluster.calls.length;
    handbook.moveSubmit(null);
    expect(handbook.get().move?.error?.code).toBe("crosses_privacy");
    expect(cluster.calls.length).toBe(asked);
    handbook.moveSubmit(root as never);
    await settled(handbook, () => handbook.get().move === undefined);
    expect(cluster.folderOf(mine)).toBe(root);

    // And by the server, when the list was behind.
    cluster.refuseNext("PATCH", `v0/handbook/${mine}`, 409, {
        error: { code: "crosses_privacy", message: "No." },
    });
    handbook.moveOpen({ kind: "item", itemId: mine });
    handbook.moveSubmit("hf_notes" as never);
    await settled(handbook, () => handbook.get().move?.error !== undefined);
    expect(handbook.get().move?.error?.message).toContain("Private pages stay private");
    handbook.moveClose();

    // The private root itself stays where and what it is.
    handbook.folderEditOpen(root as never);
    expect(handbook.get().folderEdit).toBeUndefined();
    handbook.moveOpen({ kind: "folder", folderId: root as never });
    expect(handbook.get().move).toBeUndefined();
    handbook.folderDelete(root as never);
    expect(handbook.get().failure?.code).toBe("private_root");
    await expect(
        cluster.request("DELETE", `v0/handbook/folders/${root}?mutationId=m1`, undefined),
    ).rejects.toMatchObject({ status: 409 });
});

it("reads security pages, and an older server's items as none", async () => {
    const { cluster, handbook } = setup();
    cluster.granted = ["handbook.edit", "handbook.apply", "policy.edit"];
    cluster.itemAdd({ id: DEPLOYS, title: "Security policy", text: "No prod.", security: true });
    cluster.applyNow(DEPLOYS);
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().status === "ready");
    expect(handbook.get().access).toEqual({ edit: true, apply: true, security: true });
    expect(handbook.get().securityPages).toBe(true);
    expect(handbook.get().items[0]).toMatchObject({
        security: true,
        pending: false,
        applied: { revision: 1, security: true },
    });

    const { handbookItemRead, handbookRevisionRead } = await import("./handbookRead.js");
    expect(
        handbookItemRead({
            id: "hb_old",
            title: "Old",
            alwaysInContext: false,
            order: "a",
            createdBy: "u_viewer",
            createdAt: 1,
            updatedAt: 1,
            draftSeq: 1,
            pending: false,
            applied: { revision: 1, seq: 1, appliedBy: "u_viewer", appliedAt: 1 },
        })?.item,
    ).toMatchObject({ security: false, applied: { security: false } });
    expect(
        handbookRevisionRead({
            revision: 1,
            seq: 1,
            title: "Old",
            alwaysInContext: false,
            appliedBy: "u_viewer",
            appliedAt: 1,
            changesetId: "cs_1",
        })?.security,
    ).toBe(false);
});

it("lets an owner make a page a security document, published by the next apply", async () => {
    const { cluster, handbook } = setup();
    cluster.granted = ["handbook.edit", "handbook.apply", "policy.edit"];
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys", text: "Never touch prod." });
    cluster.applyNow(DEPLOYS);
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().status === "ready");

    handbook.securityUpdate(DEPLOYS, true);
    expect(handbook.get().edits.get(DEPLOYS)?.security).toBe(true);
    await settled(handbook, () => handbook.get().items[0]?.security === true);
    await settled(handbook, () => handbook.get().edits.size === 0);
    const patch = cluster.calls.find((call) => call.method === "PATCH");
    expect(patch?.body).toMatchObject({ security: true });
    // The flag is draft metadata: the reviewer does not follow it yet.
    expect(handbook.get().items[0]).toMatchObject({
        pending: true,
        applied: { security: false },
    });

    handbook.reviewOpen([DEPLOYS]);
    await settled(handbook, () => handbook.get().review?.items[0]?.metadata.type === "ready");
    expect(handbook.get().review?.items[0]?.metadata).toEqual({
        type: "ready",
        value: [{ field: "security", from: false, to: true }],
    });
    await settled(handbook, () => handbook.get().review?.items[0]?.comparison.type === "ready");
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().items[0]?.applied?.security === true);

    // The history says the flag came on with revision 2.
    const history = handbook.history(DEPLOYS);
    history.subscribe(() => undefined);
    await vi.waitFor(() => {
        if (history.get().status !== "ready") throw new Error("loading");
    });
    const revisions = history
        .get()
        .entries.flatMap((entry) =>
            entry.kind === "revision"
                ? [[entry.revision.revision, entry.revision.security, entry.securityBefore]]
                : [],
        );
    expect(revisions).toEqual([
        [2, true, false],
        [1, false, null],
    ]);
});

it("keeps security pages an owner's to flag, apply and remove", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Security policy", text: "No prod.", security: true });
    cluster.applyNow(DEPLOYS);
    cluster.draftWrite(DEPLOYS, "No prod, ever.");
    cluster.itemAdd({ id: STYLE, title: "Code style", text: "Tabs." });
    cluster.granted = ["handbook.edit", "handbook.apply"];
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items.length === 2);

    // Not an owner: the flag stays as it is, and nothing is sent.
    handbook.securityUpdate(STYLE, true);
    expect(handbook.get().edits.size).toBe(0);

    // Apply all leaves the security page out, and says so.
    handbook.reviewOpen([DEPLOYS, STYLE]);
    expect(handbook.get().review?.items.map((entry) => entry.itemId)).toEqual([STYLE]);
    expect(handbook.get().review?.withheld).toEqual([DEPLOYS]);
    handbook.reviewClose();
    handbook.reviewOpen([DEPLOYS]);
    expect(handbook.get().review).toBeUndefined();

    expect(await handbook.itemRemove(DEPLOYS)).toBe(false);
    expect(handbook.get().failure?.message).toBe("Only an owner can remove a security document.");
    expect(cluster.calls.some((call) => call.path.endsWith("/remove"))).toBe(false);
});

it("never flags a private page, and explains the security budget", async () => {
    const { cluster, handbook } = setup();
    cluster.granted = ["handbook.edit", "handbook.apply", "policy.edit"];
    const root = cluster.privateRoot();
    cluster.itemAdd({ id: STYLE, title: "Mine", folderId: root, text: "Mine." });
    cluster.itemAdd({ id: DEPLOYS, title: "Security policy", text: "x".repeat(40_000) });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items.length === 2);

    handbook.securityUpdate(STYLE, true);
    expect(handbook.get().edits.size).toBe(0);
    // Refusals the list was too old to foresee, in words the editor shows.
    cluster.refuseNext("PATCH", `v0/handbook/${DEPLOYS}`, 409, {
        error: { code: "private_security", message: "No." },
    });
    handbook.securityUpdate(DEPLOYS, true);
    await settled(handbook, () => handbook.get().edits.get(DEPLOYS)?.error !== undefined);
    expect(handbook.get().edits.get(DEPLOYS)?.error?.code).toBe("private_security");
    cluster.refuseNext("PATCH", `v0/handbook/${DEPLOYS}`, 403, {
        error: { code: "forbidden", message: "This needs the policy.edit permission." },
    });
    handbook.securityUpdate(DEPLOYS, true);
    await settled(handbook, () => handbook.get().edits.get(DEPLOYS)?.error?.code === "forbidden");
    expect(handbook.get().edits.get(DEPLOYS)?.error?.message).toBe(
        "Only an owner can make a page a security document or stop it being one.",
    );

    handbook.securityUpdate(DEPLOYS, true);
    await settled(handbook, () => handbook.get().items[1]?.security === true);
    handbook.reviewOpen([DEPLOYS]);
    await settled(handbook, () => handbook.get().review?.items[0]?.comparison.type === "ready");
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().review?.error !== undefined);
    expect(handbook.get().review?.error?.code).toBe("security_budget");
    expect(handbook.get().review?.error?.message).toContain("40 KB, more than the 32 KB");
});

it("offers no security flag on a server without security pages", async () => {
    const { cluster, handbook } = setup({ securityPages: false });
    cluster.granted = ["handbook.edit", "handbook.apply", "policy.edit"];
    cluster.itemAdd({ id: DEPLOYS, title: "Deploys" });
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items.length === 1);
    expect(handbook.get().securityPages).toBe(false);
    handbook.securityUpdate(DEPLOYS, true);
    expect(handbook.get().edits.size).toBe(0);
});

it("treats a page flagged only in its draft as a security page to apply and remove", async () => {
    const { cluster, handbook } = setup();
    cluster.itemAdd({ id: DEPLOYS, title: "Secrets", text: "Ask first." });
    cluster.applyNow(DEPLOYS);
    cluster.granted = ["handbook.edit", "handbook.apply", "policy.edit"];
    await cluster.request("PATCH", `v0/handbook/${DEPLOYS}`, { security: true, mutationId: "m1" });
    cluster.itemAdd({ id: STYLE, title: "Code style", text: "Tabs." });
    cluster.granted = ["handbook.edit", "handbook.apply"];
    handbook.subscribe(() => undefined);
    await settled(handbook, () => handbook.get().items.length === 2);
    expect(handbook.get().items[0]).toMatchObject({ security: true, applied: { security: false } });

    // Not an owner: the draft's flag alone keeps the page an owner's to apply and remove.
    handbook.reviewOpen([DEPLOYS, STYLE]);
    expect(handbook.get().review?.items.map((entry) => entry.itemId)).toEqual([STYLE]);
    expect(handbook.get().review?.withheld).toEqual([DEPLOYS]);
    handbook.reviewClose();
    expect(await handbook.itemRemove(DEPLOYS)).toBe(false);
    expect(handbook.get().failure?.message).toBe("Only an owner can remove a security document.");
    handbook.failureDismiss();
    // The server refuses the same apply, in the same words.
    await expect(
        cluster.request("POST", "v0/handbook/apply", {
            mutationId: "m2",
            items: [{ id: DEPLOYS, baseSeq: 1 }],
        }),
    ).rejects.toMatchObject({ status: 403 });

    // An owner whose rights the server took away since the list was read.
    cluster.granted = ["handbook.edit", "handbook.apply", "policy.edit"];
    // Making a page reads the list, and what the reader may do, again.
    await handbook.itemCreate("Note", null);
    await settled(handbook, () => handbook.get().access.security);
    handbook.reviewOpen([DEPLOYS]);
    expect(handbook.get().review?.items.map((entry) => entry.itemId)).toEqual([DEPLOYS]);
    expect(handbook.get().review?.withheld).toEqual([]);
    await settled(handbook, () => handbook.get().review?.items[0]?.comparison.type === "ready");
    cluster.granted = ["handbook.edit", "handbook.apply"];
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().review?.error !== undefined);
    expect(handbook.get().review?.error?.message).toBe(
        "Only an owner can apply a security document.",
    );

    // With the right back, it applies, and the reviewer follows it.
    cluster.granted = ["handbook.edit", "handbook.apply", "policy.edit"];
    handbook.reviewSubmit();
    await settled(handbook, () => handbook.get().items[0]?.applied?.security === true);
});
