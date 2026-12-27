import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { DEFAULT_VAULT_RETENTION, HappyAgentApiError } from "happy-desktop-client";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSurfacesCreate, type HappyAgentSurfacesDeps } from "../surfaces/surfaces.js";
import type { HappyAgentSurfaceId } from "../surfaces/surfaceTypes.js";
import type { HappyAgentVaultItemId } from "./vaultTypes.js";

/*
 * A Happy Cloud server says nothing to someone who has just lost a vault: it
 * stops sending the vault's events. So the list is read again whenever access
 * may have changed, and what it no longer names is let go of.
 */

const STUDIO = "vlt_studio" as HappyAgentSurfaceId;
const FILES = "vlt_files" as HappyAgentSurfaceId;
const REPORTS = "itm_reports" as HappyAgentVaultItemId;
const PLAN = "itm_plan" as HappyAgentVaultItemId;

const actor = { userId: null, agentId: null };
const folder = (id: string, name: string, version = "1") => ({
    id,
    vaultId: STUDIO,
    parentId: null,
    name,
    kind: "folder",
    createdAt: 1,
    createdBy: actor,
    updatedAt: 1,
    updatedBy: actor,
    deletedAt: null,
    version,
});
const forbidden = () => new HappyAgentApiError(403, "Forbidden.", "forbidden", null);

afterEach(() => vi.useRealTimers());

function open() {
    const readable = new Set<string>([FILES, STUDIO]);
    /** Sends fail as they do without a network until this is set. */
    const network = { up: true };
    const guard = (id: string) => {
        if (!network.up) throw new TypeError("offline");
        if (!readable.has(id)) throw forbidden();
    };
    const listVaults = vi.fn(async () => ({
        cursor: "1",
        vaults: [FILES, STUDIO]
            .filter((id) => readable.has(id))
            .map((id) => ({
                id,
                name: id === FILES ? "Files" : "Studio",
                image: null,
                members: [],
                creatorUserId: null,
                access: "write",
                updatedAt: 1,
                version: "1",
            })),
    }));
    const listVaultTree = vi.fn(async (id: string) => {
        if (!readable.has(id)) throw forbidden();
        return {
            items: id === STUDIO ? [folder(REPORTS, "Reports"), folder(PLAN, "Plans")] : [],
            nextPageCursor: null,
        };
    });
    const updateVaultFolder = vi.fn(
        async (id: string, itemId: string, request: { name: string }) => {
            guard(id);
            return { folder: folder(itemId, request.name, "2") };
        },
    );
    const updateVaultSettings = vi.fn(async (id: string, request: { retention: unknown }) => {
        guard(id);
        return { settings: { retention: request.retention, defaultVault: false, version: "2" } };
    });
    // An upload goes on until it is cancelled.
    const createVaultUpload = vi.fn(
        (_request: unknown, { signal }: { signal: AbortSignal }) =>
            new Promise((_resolve, reject) => {
                signal.addEventListener("abort", () => reject(signal.reason as Error));
            }),
    );
    const client = {
        endpoint: "http://cloud.test/",
        listVaults,
        listVaultTree,
        updateVaultFolder,
        updateVaultSettings,
        createVaultUpload,
        getProfile: async () => ({ profile: { name: "Ann", userId: "u_ann", photo: null } }),
        getUsers: async () => ({ users: [] }),
        getVaultSettings: async (id: string) => {
            if (!readable.has(id)) throw forbidden();
            return {
                settings: {
                    retention: DEFAULT_VAULT_RETENTION,
                    defaultVault: false,
                    version: "1",
                },
            };
        },
    } as unknown as HappyAgentSurfacesDeps["client"];
    const { source, writer } = happyAgentSyncCreate();
    writer.healthReceived({ capabilities: { vaultsApi: true } } as never);
    writer.bootstrapReceived({} as never);
    const vaults = happyAgentSurfacesCreate({ client, sync: source, happyCloud: true });
    onTestFinished(() => {
        vaults[Symbol.dispose]();
        writer.close();
    });
    const catalog = vaults.catalog();
    const files = vaults.files();
    catalog.subscribe(() => undefined);
    files.subscribe(() => undefined);
    return {
        readable,
        network,
        listVaults,
        listVaultTree,
        updateVaultFolder,
        vaults,
        event: (type: string) =>
            writer.updateReceived({
                kind: "event",
                cursor: "2",
                event: { type, cursor: "2", occurredAt: 1, payload: {} },
            } as never),
        update: (kind: "connected" | "disconnected") =>
            writer.updateReceived({ kind, cursor: "2" } as never),
        listed: () => catalog.get().surfaces.map((vault) => vault.id),
        filesListed: () => files.get().vaults.map((entry) => entry.surface.id),
    };
}

/** A window with Studio open on screen and its tree read. */
async function openStudio() {
    const window = open();
    await vi.waitFor(() => expect(window.listed()).toEqual([FILES, STUDIO]));
    const vault = window.vaults.vault(STUDIO);
    const hide = vault.subscribe(() => undefined);
    await vi.waitFor(() => expect(vault.get().status).toBe("ready"));
    await vi.waitFor(() => expect(vault.get().settings.status).toBe("ready"));
    return { ...window, vault, hide };
}

it.each(["policies.changed", "member.updated", "team.created", "team.updated", "team.removed"])(
    "drops a vault lost on %s with what was read of it, and shows it again when it comes back",
    async (type) => {
        const window = await openStudio();
        expect(window.vault.get().items.size).toBe(2);

        window.readable.delete(STUDIO);
        window.event(type);
        await vi.waitFor(() => expect(window.listed()).toEqual([FILES]));
        expect(window.filesListed()).toEqual([FILES]);
        expect(window.vault.get()).toMatchObject({ status: "missing" });
        expect(window.vault.get().items.size).toBe(0);
        expect(window.vault.get().rows).toEqual([]);
        // Nothing of the reader's was waiting, so nothing is said to have failed.
        expect(window.vault.get().failure).toBeUndefined();

        window.readable.add(STUDIO);
        window.event(type);
        await vi.waitFor(() => expect(window.listed()).toEqual([FILES, STUDIO]));
        await vi.waitFor(() => expect(window.vault.get().status).toBe("ready"));
        expect(window.vault.get().items.size).toBe(2);
        expect(window.filesListed()).toHaveLength(2);
    },
);

it("lists a vault the reader is given while the window is open", async () => {
    const window = open();
    window.readable.delete(STUDIO);
    await vi.waitFor(() => expect(window.listed()).toEqual([FILES]));
    window.readable.add(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.listed()).toEqual([FILES, STUDIO]));
});

it("reads the list again after the event stream comes back", async () => {
    const window = await openStudio();
    window.update("disconnected");
    window.readable.delete(STUDIO);
    window.update("connected");
    await vi.waitFor(() => expect(window.listed()).toEqual([FILES]));
    expect(window.vault.get().status).toBe("missing");
});

it("asks for one read however many changes arrive together", async () => {
    const window = await openStudio();
    const before = window.listVaults.mock.calls.length;
    window.update("disconnected");
    window.update("connected");
    for (let index = 0; index < 20; index += 1) {
        window.event("policies.changed");
        window.event("member.updated");
        window.event("team.updated");
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(window.listVaults).toHaveBeenCalledTimes(before + 1);
});

it("reads once more when access changes while the list is being read", async () => {
    const window = await openStudio();
    let answer!: () => void;
    const stale = await window.listVaults();
    window.listVaults.mockImplementationOnce(async () => {
        await new Promise<void>((resolve) => {
            answer = resolve;
        });
        return stale;
    });
    window.event("policies.changed");
    await vi.waitFor(() => expect(answer).toBeDefined());
    window.readable.delete(STUDIO);
    window.event("policies.changed");
    await new Promise((resolve) => setTimeout(resolve, 200));
    answer();
    await vi.waitFor(() => expect(window.listed()).toEqual([FILES]));
});

it("keeps a change made offline to a lost vault, says so, and sends it once the vault is back", async () => {
    const window = await openStudio();
    window.network.up = false;
    window.vault.itemRename(REPORTS, "Quarterly");
    await vi.waitFor(() => expect(window.updateVaultFolder).toHaveBeenCalledTimes(1));

    window.readable.delete(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.vault.get().status).toBe("missing"));
    expect(window.vault.get().failure?.message).toMatch(/weren’t saved/u);
    window.network.up = true;
    // The wait before the next try passes, and nothing is sent to a lost vault.
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(window.updateVaultFolder).toHaveBeenCalledTimes(1);
    expect(window.vault.get().failure).toBeDefined();

    window.readable.add(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.updateVaultFolder).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(window.vault.get().items.get(REPORTS)?.version).toBe("2"));
    expect(window.vault.get().items.get(REPORTS)?.name).toBe("Quarterly");
    expect(window.vault.get().failure).toBeUndefined();
    // The same change, not a second one.
    const [first, second] = window.updateVaultFolder.mock.calls as unknown as [
        [string, string, { mutationId: string }],
        [string, string, { mutationId: string }],
    ];
    expect(second[2].mutationId).toBe(first[2].mutationId);
});

it("keeps a change the server refused just before the list said the vault was lost", async () => {
    const window = await openStudio();
    window.readable.delete(STUDIO);
    window.vault.itemRename(REPORTS, "Quarterly");
    await vi.waitFor(() => expect(window.vault.get().failure).toBeDefined());
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.vault.get().status).toBe("missing"));

    window.readable.add(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() =>
        expect(window.vault.get().items.get(REPORTS)).toMatchObject({
            name: "Quarterly",
            version: "2",
        }),
    );
});

it("keeps a retention the server had not taken and sends it once the vault is back", async () => {
    const window = await openStudio();
    const settings = window.vault.get().settings;
    if (settings.status !== "ready") throw new Error("The settings were not read.");
    window.network.up = false;
    window.vault.retentionUpdate({ ...settings.retention, trashDays: 7 });
    window.readable.delete(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.vault.get().status).toBe("missing"));
    expect(window.vault.get().failure).toBeDefined();
    window.network.up = true;
    window.readable.add(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() =>
        expect(window.vault.get().settings).toMatchObject({ retention: { trashDays: 7 } }),
    );
    expect(window.vault.get().failure).toBeUndefined();
});

it("keeps an upload to a lost vault as a failed one to send again", async () => {
    const window = await openStudio();
    window.vault.filesUpload(null, [{ file: new File(["one"], "one.txt") }]);
    await vi.waitFor(() => expect(window.vault.get().uploads[0]?.phase).toBe("sending"));
    window.readable.delete(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.vault.get().status).toBe("missing"));
    expect(window.vault.get().uploads).toMatchObject([
        { name: "one.txt", phase: "failed", retryable: true },
    ]);

    window.readable.add(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.vault.get().status).toBe("ready"));
    window.vault.uploadRetry(window.vault.get().uploads[0]!.id);
    await vi.waitFor(() => expect(window.vault.get().uploads[0]?.phase).toBe("sending"));
});

it("reads a vault that came back while nothing showed it once something does", async () => {
    const window = await openStudio();
    window.hide();
    window.readable.delete(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.vault.get().status).toBe("missing"));
    window.readable.add(STUDIO);
    window.event("policies.changed");
    await vi.waitFor(() => expect(window.listed()).toEqual([FILES, STUDIO]));
    window.vault.subscribe(() => undefined);
    await vi.waitFor(() => expect(window.vault.get().status).toBe("ready"));
    expect(window.vault.get().items.size).toBe(2);
});
