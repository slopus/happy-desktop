import { expect, it, vi } from "vitest";
import type { HappyAgentHealth } from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentWorkspaceClientCreate,
    type HappyAgentWorkspaceClientDeps,
} from "./happyAgentClient.js";

/*
 * A Happy Agent on this computer keeps the sidebar's layout as a Happy Cloud
 * server does, and serves none of Happy Cloud's other routes: the layout is
 * read through a request of its own, and only where the health offers it.
 */

const LAYOUT = {
    cursor: "1",
    revision: 1,
    spaces: [
        {
            id: "home",
            name: "Home",
            orderKey: "5",
            widgets: [{ id: "pins", kind: "list", orderKey: "5" }],
        },
    ],
    entries: [
        { spaceId: "home", item: "nav:activity", widgetId: "pins", orderKey: "5" },
        { spaceId: "home", item: "bot:b", widgetId: null, orderKey: "5" },
        { spaceId: "home", item: "task:t", widgetId: null, orderKey: "6" },
    ],
    splits: [],
    folders: [],
    hidden: [],
};

function clientOf(options: {
    readonly health?: Record<string, boolean>;
    readonly cloud?: boolean;
    readonly local?: boolean;
}) {
    const health =
        options.health && ({ capabilities: options.health } as never as HappyAgentHealth);
    const requestOf = () =>
        vi.fn(async (_method: string, _path: string) => structuredClone(LAYOUT));
    const cloudRequest = requestOf();
    const sidebarLayoutRequest = requestOf();
    const client = happyAgentWorkspaceClientCreate({
        client: { endpoint: "http://happy.test" },
        connection: {
            happyCloud: options.cloud === true,
            sync: {
                health: () => health,
                // One reconcile as the follower starts, as a real connection sends.
                async *follow() {
                    yield { kind: "reconcile" };
                },
            },
        },
        ...(options.cloud ? { cloudRequest } : {}),
        ...(options.local ? { sidebarLayoutRequest } : {}),
    } as unknown as HappyAgentWorkspaceClientDeps);
    return { client, cloudRequest, sidebarLayoutRequest };
}

it("reads a local Happy Agent's layout, and asks nothing else of Happy Cloud there", async () => {
    const { client, sidebarLayoutRequest } = clientOf({
        health: { sidebarLayout: true, sidebarFolders: true, sidebarSplits: true },
        local: true,
    });
    expect(client.sidebarLayoutOffered()).toBe(true);
    const store = client.sidebarLayout()!;
    expect(client.sidebarLayout()).toBe(store);
    store.subscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().status).toBe("ready"));
    expect(store.get()).toMatchObject({
        space: {
            widgets: [{ id: "pins", kind: "list", items: ["nav:activity"] }],
            recents: ["bot:b", "task:t"],
        },
        foldersOffered: true,
        splitsOffered: true,
        folderSharesOffered: false,
        folderAvatarsOffered: false,
    });
    expect(sidebarLayoutRequest.mock.calls.every(([, path]) => path.startsWith("v0/sidebar"))).toBe(
        true,
    );
});

it("keeps the old sidebar for a Happy Agent from before it, and waits for one not heard from", () => {
    const older = clientOf({ health: {}, local: true }).client;
    expect(older.sidebarLayoutOffered()).toBe(false);
    expect(older.sidebarLayout()).toBeUndefined();
    const silent = clientOf({ local: true }).client;
    expect(silent.sidebarLayoutOffered()).toBeUndefined();
    expect(silent.sidebarLayout()).toBeUndefined();
});

it("reads a Happy Cloud server's layout through Happy Cloud's own request", async () => {
    const { client, cloudRequest, sidebarLayoutRequest } = clientOf({
        health: { sidebarLayout: true },
        cloud: true,
        local: true,
    });
    const store = client.sidebarLayout()!;
    store.subscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().status).toBe("ready"));
    expect(cloudRequest).toHaveBeenCalled();
    expect(sidebarLayoutRequest).not.toHaveBeenCalled();
});
