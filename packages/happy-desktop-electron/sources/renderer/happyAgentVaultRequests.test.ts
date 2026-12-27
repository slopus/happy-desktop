// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HappyAgentSurfaceId } from "happy-desktop-state";
import { fakeHappyAgentDaemonCreate } from "happy-desktop-state/testing";
import { happyAgentConnectionOpen, type HappyAgentConnectionHandle } from "./happyAgentConnection";

/*
 * A Happy Cloud server has vaults and no Surfaces: the renderer asks it for
 * `/v0/vaults` alone and lets every `surface.*` event pass. A Happy Agent on a
 * computer keeps its Surfaces, asked for and followed as before. The real
 * client is used, so what is checked is each request as it would be sent.
 */

vi.mock("happy-desktop-app", () => ({ terminalDriverCreate: () => undefined }));

const STUDIO = "studio0000000000000000000" as HappyAgentSurfaceId;
const NOTES = "notes00000000000000000000" as HappyAgentSurfaceId;

const handles: HappyAgentConnectionHandle[] = [];
const releases: (() => void)[] = [];

beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        get length() {
            return values.size;
        },
        clear: () => values.clear(),
        getItem: (key: string) => values.get(key) ?? null,
        key: (index: number) => [...values.keys()][index] ?? null,
        removeItem: (key: string) => void values.delete(key),
        setItem: (key: string, value: string) => void values.set(key, value),
    });
});

afterEach(() => {
    for (const release of releases.splice(0)) release();
    for (const handle of handles.splice(0)) handle.dispose();
    vi.unstubAllGlobals();
});

function answer(status: number, body: unknown): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });
}

const vault = (name: string, version: string) => ({
    id: STUDIO,
    name,
    image: null,
    members: [],
    creatorUserId: null,
    updatedAt: 1,
    version,
});

/** A server that answers over HTTP from a fake daemon, and lists what it was asked. */
function serverCreate() {
    const daemon = fakeHappyAgentDaemonCreate();
    const requests: string[] = [];
    /** What was sent to change the vault itself. */
    const patches: { readonly name?: string }[] = [];
    let name = "Studio";
    let version = "1";
    const events = (after: string | null): Response => {
        const life = new AbortController();
        const text = new TextEncoder();
        return new Response(
            new ReadableStream<Uint8Array>({
                async start(controller) {
                    const frames = daemon.client.streamEvents({
                        ...(after === null ? {} : { after }),
                        signal: life.signal,
                    });
                    for await (const frame of frames) {
                        if (frame.kind === "hello")
                            controller.enqueue(
                                text.encode(
                                    `event: hello\ndata: ${JSON.stringify(frame.hello)}\n\n`,
                                ),
                            );
                        else if (frame.kind === "event")
                            controller.enqueue(
                                text.encode(
                                    `id: ${frame.cursor}\nevent: ${frame.event.type}\ndata: ${JSON.stringify(frame.event)}\n\n`,
                                ),
                            );
                    }
                },
                cancel: () => life.abort(),
            }),
            { headers: { "content-type": "text/event-stream" } },
        );
    };
    const apiFetch: typeof fetch = async (target, init) => {
        const request = new Request(target, init);
        const url = new URL(request.url);
        requests.push(`${request.method} ${url.pathname}`);
        const capabilities = {
            vaultsApi: true,
            vaults: true,
            chatSurfaces: true,
            entityAvatars: true,
        };
        if (request.method === "PATCH" && url.pathname === `/v0/vaults/${STUDIO}`) {
            const change = (await request.json()) as { name: string };
            patches.push(change);
            name = change.name;
            version = "2";
            daemon.eventEmit("vault.updated", {
                vaultId: STUDIO,
                version: "2",
                previousVersion: "1",
                changes: { name, updatedAt: 2 },
            });
            return answer(200, { vault: vault(name, version) });
        }
        switch (url.pathname) {
            case "/v0/bootstrap/desktop": {
                const bootstrap = await daemon.client.getDesktopBootstrap();
                return answer(200, {
                    ...bootstrap,
                    health: { ...bootstrap.health, capabilities },
                });
            }
            case "/v0/health":
                return answer(200, { ...(await daemon.client.getHealth()), capabilities });
            case "/v0/profile":
                return answer(200, await daemon.client.getProfile());
            case "/v0/events/stream":
                return events(url.searchParams.get("after"));
            case "/v0/vaults":
                return answer(200, {
                    cursor: daemon.cursorLatest(),
                    vaults: [{ ...vault(name, version), access: "write", defaultVault: true }],
                });
            case "/v0/surfaces":
                return answer(200, {
                    cursor: daemon.cursorLatest(),
                    surfaces: [
                        { ...vault(name, version), type: "vault", chatAgentId: null },
                        {
                            ...vault("Notes", "1"),
                            id: NOTES,
                            type: "chat",
                            chatAgentId: null,
                        },
                    ],
                });
            default:
                return answer(404, { error: { code: "not_found", message: "Not found." } });
        }
    };
    return {
        daemon,
        requests,
        patches,
        apiFetch,
        rename(next: string, nextVersion: string) {
            name = next;
            version = nextVersion;
        },
    };
}

/** Opens a connection of either kind and everything in it that shows vaults or Surfaces. */
async function open(server: ReturnType<typeof serverCreate>, happyCloud: boolean) {
    const handle = happyAgentConnectionOpen({
        apiFetch: server.apiFetch,
        ...(happyCloud
            ? { happyCloud: true, cloudServer: { name: "fixture", forget: async () => undefined } }
            : {}),
        cloudHost: {
            cloudAuthCallbackSubscribe: () => () => undefined,
            cloudAuthCallbackTake: async () => undefined,
            cloudAuthConfigurationGet: () => new Promise(() => undefined),
            cloudAuthOpen: async () => undefined,
        },
        deps: {
            changed: () => undefined,
            conversationOpen: () => undefined,
            groupForget: () => undefined,
            subtasksForget: () => undefined,
            groupOpen: () => undefined,
        },
        happyAgentHttpUrl: "http://happy-agent.test",
        happyAgentId: happyCloud ? "cloud" : "local",
        host: { applicationMenuOpen: () => undefined, directoryPick: async () => undefined },
        memberProfileRequired: false,
        modelPreferencePersistence: { read: () => undefined, write: () => undefined },
        terminalColorScheme: () => "light",
    });
    handles.push(handle);
    await vi.waitFor(() => expect(handle.get()).toBeDefined());
    const { surfaces, viewers, feed, entityAvatars } = handle.get()!;
    const catalog = surfaces.catalog();
    const files = surfaces.files();
    for (const store of [catalog, files, surfaces.support(), surfaces.machineMonitor()])
        releases.push(store.subscribe(() => undefined));
    releases.push(surfaces.vault(STUDIO).subscribe(() => undefined));
    await vi.waitFor(() => expect(catalog.get().availability).toBe("available"));
    return { catalog, files, surfaces, viewers, feed, entityAvatars };
}

const askedUnder = (requests: readonly string[], path: string): readonly string[] =>
    requests.filter((request) => {
        const asked = request.slice(request.indexOf(" ") + 1);
        return asked === path || asked.startsWith(`${path}/`);
    });

it("asks a Happy Cloud server for vaults and never for Surfaces, whose events it lets pass", async () => {
    const server = serverCreate();
    const { catalog, files } = await open(server, true);

    expect(catalog.get().vaultsOnly).toBe(true);
    expect(files.get().vaults).toMatchObject([
        { surface: { id: STUDIO, name: "Studio" }, defaultVault: true },
    ]);
    // The vault itself is read under its own address too.
    await vi.waitFor(() =>
        expect(askedUnder(server.requests, `/v0/vaults/${STUDIO}`).length).toBeGreaterThan(0),
    );

    // A change said the old way is not heard; the same one said as a vault's is.
    const before = askedUnder(server.requests, "/v0/vaults").filter((request) =>
        request.endsWith("/v0/vaults"),
    ).length;
    const held = catalog.get();
    server.rename("Atelier", "2");
    server.daemon.eventEmit("surface.updated", {
        surfaceId: STUDIO,
        version: "2",
        previousVersion: "1",
        changes: { name: "Atelier", members: [], updatedAt: 2 },
    });
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(catalog.get()).toBe(held);
    expect(server.requests.filter((request) => request === "GET /v0/vaults")).toHaveLength(before);
    server.daemon.eventEmit("vault.updated", {
        vaultId: STUDIO,
        version: "2",
        previousVersion: "1",
        changes: { name: "Atelier", updatedAt: 2 },
    });
    await vi.waitFor(() => expect(catalog.get().surfaces[0]?.name).toBe("Atelier"));

    // What a Surface offered does nothing here.
    catalog.surfaceJoin(NOTES);
    catalog.surfaceLeave(STUDIO);
    await catalog.chatOpen(STUDIO).catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(askedUnder(server.requests, "/v0/surfaces")).toEqual([]);
});

it("renames a Happy Cloud vault through its own route, and shows the new name", async () => {
    const server = serverCreate();
    const { catalog, files, entityAvatars } = await open(server, true);
    entityAvatars()!.vaultRename(STUDIO, "  Atelier ");
    await vi.waitFor(() => expect(catalog.get().surfaces[0]?.name).toBe("Atelier"));
    expect(files.get().vaults[0]?.surface.name).toBe("Atelier");
    expect(server.patches).toEqual([{ name: "Atelier", mutationId: expect.any(String) }]);
    expect(server.requests).toContain(`PATCH /v0/vaults/${STUDIO}`);
    expect(askedUnder(server.requests, "/v0/surfaces")).toEqual([]);
});

it("keeps a computer's Happy Agent on its Surfaces, joined, left and followed as before", async () => {
    const server = serverCreate();
    const { catalog } = await open(server, false);

    expect(catalog.get().vaultsOnly).toBeUndefined();
    expect(new Set(catalog.get().surfaces.map((surface) => surface.id))).toEqual(
        new Set([STUDIO, NOTES]),
    );
    await vi.waitFor(() =>
        expect(askedUnder(server.requests, `/v0/surfaces/vault/${STUDIO}`).length).toBeGreaterThan(
            0,
        ),
    );

    server.daemon.eventEmit("surface.updated", {
        surfaceId: STUDIO,
        version: "2",
        previousVersion: "1",
        changes: { name: "Atelier", members: [], updatedAt: 2 },
    });
    await vi.waitFor(() =>
        expect(catalog.get().surfaces.find((surface) => surface.id === STUDIO)?.name).toBe(
            "Atelier",
        ),
    );

    catalog.surfaceJoin(NOTES);
    await vi.waitFor(() => expect(server.requests).toContain(`POST /v0/surfaces/${NOTES}/join`));
    expect(askedUnder(server.requests, "/v0/vaults")).toEqual([]);
});
