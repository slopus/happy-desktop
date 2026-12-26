import type { Surface, UpdateSurfaceRequest } from "happy-desktop-client";
import { expect, it, vi } from "vitest";
import { happyAgentSurfaceProject } from "../surfaces/surfaceProject.js";
import type { HappyAgentSurfaceId } from "../surfaces/surfaceTypes.js";
import { happyAgentEntityAvatarsStoreCreate } from "./happyAgentEntityAvatarsStore.js";

/* A vault has a name and a picture, but wears none of the server's icons. */

const VAULT = "v".repeat(24) as HappyAgentSurfaceId;

function open(refusal?: Error) {
    const sent: { id: string; request: UpdateSurfaceRequest }[] = [];
    const store = happyAgentEntityAvatarsStoreCreate({
        request: async () => {
            throw new Error("A vault's picker reads no icons.");
        },
        endpoint: "https://cloud.test",
        iconsOffered: () => true,
        picturesOffered: () => true,
        artOffered: () => true,
        emojiOffered: () => true,
        everywhereOffered: () => true,
        client: {
            updateSurface: async (id: string, request: UpdateSurfaceRequest) => {
                sent.push({ id, request });
                if (refusal) throw refusal;
                return {} as never;
            },
        } as never,
        connectActions: {} as never,
    });
    return { store, sent };
}

const target = { kind: "vault", surfaceId: VAULT, name: "Files" } as const;

it("opens a vault's picker with its name and picture alone", () => {
    const { store } = open();
    store.pickerOpen(target, { x: 1, y: 2 }, true);
    expect(store.get().picker).toMatchObject({ target, tabs: [], pictured: true });
});

it("renames a vault, puts a picture on it, and takes it away", async () => {
    const { store, sent } = open();
    store.vaultRename(VAULT, "  Design\tspecs ");
    store.vaultRename(VAULT, "   ");
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ id: VAULT, request: { name: "Design specs" } });
    expect(sent[0]!.request.mutationId).toBeTruthy();

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    store.avatarChoose(target, new Blob([png], { type: "image/png" }));
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]!.request.image).toEqual({ data: "iVBORw0KGgo=" });
    store.avatarRemove(target);
    await vi.waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]!.request.image).toBeNull();
});

it("keeps the server's refusal to say", async () => {
    const { store } = open(new Error("You can't manage this vault."));
    store.vaultRename(VAULT, "Mine");
    await vi.waitFor(() => expect(store.get().failure?.name).toBe("Mine"));
});

it("reads what the reader may do in a vault, and which one is the Policy vault", () => {
    const wire = {
        id: VAULT,
        type: "vault",
        name: "Policy",
        image: null,
        members: [],
        updatedAt: 1,
        version: "1",
    } satisfies Surface;
    expect(
        happyAgentSurfaceProject("https://cloud.test", {
            ...wire,
            access: "read",
            policyVault: true,
        }),
    ).toMatchObject({ access: "read", policyVault: true });
    const plain = happyAgentSurfaceProject("https://cloud.test", wire);
    expect(plain.access).toBeUndefined();
    expect(plain.policyVault).toBeUndefined();
});
