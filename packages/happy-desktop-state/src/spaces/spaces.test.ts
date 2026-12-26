import { afterEach, expect, it, vi } from "vitest";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSpacesCreate, type HappyAgentSpaces } from "./spaces.js";

/* A Space placed in the sidebar is drawn without having been opened here, so
 * its name, icon and permissions are read for it, and a rename shows wherever
 * it is drawn. */

const ID = "a".repeat(24);
const OTHER = "b".repeat(24);
const VERSION = "00000000-0000-4000-8000-00000000000";

const open: HappyAgentSpaces[] = [];
afterEach(() => {
    for (const spaces of open.splice(0)) spaces[Symbol.dispose]();
});

function cluster() {
    const held = new Map<string, Record<string, unknown>>();
    const calls: { method: string; path: string; body?: unknown; headers?: unknown }[] = [];
    const seed = (id: string, extra: Record<string, unknown> = {}) =>
        held.set(id, {
            id,
            type: "html",
            title: "Budget",
            ownerUserId: "usrme",
            version: `${VERSION}1`,
            publishedVersion: 1,
            draftVersion: null,
            createdAt: 1,
            updatedAt: 1,
            forkedFrom: null,
            ...extra,
        });
    let conflicts = 0;
    const sync = happyAgentSyncCreate();
    const spaces = happyAgentSpacesCreate(
        {
            request: async (method, path, body, headers) => {
                calls.push({ method, path, body, headers });
                const id = path.split("/").at(-1)!;
                const space = held.get(id);
                if (!space) throw new HappyCloudRequestRefusal("Gone", "not_found", 404, null);
                if (method === "PATCH") {
                    if (conflicts > 0) {
                        conflicts -= 1;
                        throw new HappyCloudRequestRefusal("Moved", "conflict", 409, null);
                    }
                    held.set(id, { ...space, ...(body as object), version: `${VERSION}2` });
                }
                return { space: held.get(id) };
            },
            response: async () => {
                throw new Error("No app is opened here.");
            },
        },
        sync.source,
        "https://cloud.test",
    );
    open.push(spaces);
    const changed = () =>
        sync.writer.updateReceived({
            kind: "event",
            event: { type: "spaces.changed", payload: {} },
        } as never);
    return {
        spaces,
        calls,
        seed,
        held,
        changed,
        conflictOnce: () => (conflicts += 1),
        start: () => {
            spaces.subscribe(() => undefined);
            sync.writer.bootstrapReceived({ cursor: "0001" } as never);
        },
    };
}

it("reads the name, icon and permissions of a Space that is only placed here", async () => {
    const { spaces, seed, held, changed, start } = cluster();
    seed(ID, { canEdit: false, avatar: { kind: "emoji", emoji: "🚀" } });
    // Asked for while drawing, before anything listens.
    spaces.detailsRequest([ID]);
    start();
    await vi.waitFor(() => expect(spaces.get().titles.get(ID)).toBe("Budget"));
    expect(spaces.get().opened).toEqual([]);
    expect(spaces.get().locked.has(ID)).toBe(true);
    expect(spaces.get().icons.get(ID)).toMatchObject({ kind: "emoji", emoji: "🚀" });

    // A rename made elsewhere, or by an agent, arrives with the server's hint.
    seed(ID, { title: "Budget 2027", canEdit: true });
    changed();
    await vi.waitFor(() => expect(spaces.get().titles.get(ID)).toBe("Budget 2027"));
    expect(spaces.get().locked.has(ID)).toBe(false);
    expect(spaces.get().icons.has(ID)).toBe(false);

    // One the reader cannot see any more is forgotten.
    held.delete(ID);
    changed();
    await vi.waitFor(() => expect(spaces.get().titles.has(ID)).toBe(false));
});

it("reads one asked for later once, and nothing for an id that is not a Space's", async () => {
    const { spaces, calls, seed, start } = cluster();
    seed(OTHER);
    start();
    spaces.detailsRequest([OTHER, "../node"]);
    spaces.detailsRequest([OTHER]);
    await vi.waitFor(() => expect(spaces.get().titles.get(OTHER)).toBe("Budget"));
    expect(calls.every((call) => call.path === `v0/spaces/${OTHER}`)).toBe(true);
});

it("renames a placed Space at its version, once more if it moved, and shows the new name", async () => {
    const { spaces, calls, seed, start, conflictOnce } = cluster();
    seed(ID);
    start();
    spaces.detailsRequest([ID]);
    await vi.waitFor(() => expect(spaces.get().titles.get(ID)).toBe("Budget"));
    conflictOnce();
    await spaces.titleUpdate(ID, "Forecast");
    const patches = calls.filter((call) => call.method === "PATCH");
    expect(patches).toHaveLength(2);
    expect(patches[1]).toMatchObject({
        body: { title: "Forecast" },
        headers: { "If-Match": `${VERSION}1` },
    });
    expect(spaces.get().titles.get(ID)).toBe("Forecast");
});

it("keeps the name of a Space still placed when its opened shortcut goes", async () => {
    const { spaces, seed, start } = cluster();
    seed(ID, { canEdit: false });
    seed(OTHER, { canEdit: false });
    spaces.shortcutOpen(ID, false);
    spaces.shortcutOpen(OTHER, false);
    spaces.detailsRequest([ID]);
    start();
    await vi.waitFor(() => expect(spaces.get().titles.size).toBe(2));
    spaces.shortcutRemove(ID);
    spaces.shortcutRemove(OTHER);
    expect(spaces.get().opened).toEqual([]);
    expect([...spaces.get().titles.keys()]).toEqual([ID]);
    expect([...spaces.get().locked]).toEqual([ID]);
});
