import type { HappyAgentClient, HappyAgentEvent, Profile, Vault } from "happy-desktop-client";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import {
    happyAgentSurfacePeopleReaderCreate,
    happyAgentSurfacePersonOf,
} from "../people/namedPeople.js";
import {
    happyAgentSurfaceCatalogStoreNoop,
    type HappyAgentSurfaceCatalogSnapshot,
    type HappyAgentSurfaceCatalogStore,
} from "../surfaces/surfaceCatalogStore.js";
import type { HappyAgentSurface, HappyAgentSurfaceId } from "../surfaces/surfaceTypes.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import { stringCompare } from "../utils/orderKeyDecimal.js";

/**
 * The events about a vault itself. Each only says the list is read again: `vault.created` leaves
 * out what the reader may do in it, and only the list says which vaults they may still read.
 */
const VAULT_CATALOG_EVENT_TYPES = [
    "vault.created",
    "vault.updated",
    "vault.removed",
] as const satisfies readonly HappyAgentEvent["type"][];

/** How long changes arriving together wait before the one read they ask for. */
const RELOAD_MS = 100;

export interface HappyAgentVaultCatalogDeps {
    readonly client: Pick<HappyAgentClient, "endpoint" | "listVaults" | "getProfile" | "getUsers">;
    readonly sync: HappyAgentSync;
}

function vaultProject(endpoint: string, vault: Vault): HappyAgentSurface {
    return {
        id: vault.id as HappyAgentSurfaceId,
        type: { kind: "vault" },
        name: vault.name,
        image:
            vault.image === null
                ? null
                : {
                      url: happyAgentImageUrl(
                          endpoint.replace(/\/$/u, ""),
                          `/v0/vaults/${encodeURIComponent(vault.id)}/image`,
                          vault.image.thumbhash,
                      ),
                      thumbhash: vault.image.thumbhash,
                  },
        // Nobody joins a vault: whoever may read it has it, and the sidebar keeps its own places.
        members: [],
        creatorUserId: vault.creatorUserId ?? null,
        ...(vault.access === undefined ? {} : { access: vault.access }),
        ...(vault.policyVault === true ? { policyVault: true as const } : {}),
        ...(vault.defaultVault === true ? { defaultVault: true as const } : {}),
        chatAgentId: null,
        version: vault.version,
        updatedAt: vault.updatedAt,
    };
}

/**
 * The vaults of a Happy Cloud server, `GET /v0/vaults`, kept live. It reads as the catalog a Happy
 * Agent's Surfaces make, holding vaults alone, so everything that shows a vault reads one shape on
 * either connection; here it asks for no `/v0/surfaces` route and hears no `surface.*` event. A
 * vault is not joined, made here, or given a chat, so those actions do nothing.
 *
 * The constructor opens nothing. While something subscribes, the list is read whenever the
 * connection starts afresh and again after a change to a vault, and each read replaces the last.
 * A server that does not say `capabilities.vaultsApi` has no vaults to show. The reader's own
 * profile is read either way, since a shared document signs their caret with it.
 */
export function happyAgentVaultCatalogStoreCreate(
    deps: HappyAgentVaultCatalogDeps,
): HappyAgentSurfaceCatalogStore {
    const { client, sync } = deps;
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let snapshot: HappyAgentSurfaceCatalogSnapshot = {
        ...happyAgentSurfaceCatalogStoreNoop.get(),
        availability: "checking",
        vaultsOnly: true,
    };
    let following: AbortController | undefined;
    let reading: AbortController | undefined;
    let reloadTimer: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let failed = false;
    let disposed = false;

    const publish = (next: HappyAgentSurfaceCatalogSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const people = happyAgentSurfacePeopleReaderCreate({
        client,
        signal: life.signal,
        read(found) {
            if (!disposed) publish({ ...snapshot, users: new Map([...snapshot.users, ...found]) });
        },
    });
    const profileOf = (
        profile: Profile,
    ): Pick<HappyAgentSurfaceCatalogSnapshot, "viewer" | "profile"> => ({
        viewer: { userId: profile.userId ?? null },
        profile: happyAgentSurfacePersonOf(
            client.endpoint,
            profile.name,
            profile.photo,
            "/v0/profile/photo",
        ),
    });

    const reload = (): void => {
        if (following === undefined) return;
        if (reloadTimer !== undefined) clearTimeout(reloadTimer);
        reloadTimer = undefined;
        reading?.abort();
        const own = new AbortController();
        reading = own;
        const signal = AbortSignal.any([following.signal, own.signal]);
        const offered = happyAgentHealthCapability(sync.health(), "vaultsApi");
        void happyAgentSyncRead(
            signal,
            async () => {
                const [list, profile] = await Promise.all([
                    offered ? client.listVaults({ signal }) : undefined,
                    client.getProfile({ signal }),
                ]);
                return { vaults: list?.vaults ?? [], profile: profile.profile };
            },
            (error) => {
                if (signal.aborted) return;
                failed = true;
                publish({ ...snapshot, error: happyAgentUserError(error) });
            },
        )
            .then((read) => {
                if (signal.aborted) return;
                failed = false;
                // A vault that has not changed keeps its identity, so its rows are not redrawn.
                const held = new Map(snapshot.surfaces.map((vault) => [vault.id, vault]));
                const vaults = read.vaults
                    .map((wire) => {
                        const vault = vaultProject(client.endpoint, wire);
                        const before = held.get(vault.id);
                        return before?.version === vault.version &&
                            before.access === vault.access &&
                            before.policyVault === vault.policyVault &&
                            before.defaultVault === vault.defaultVault
                            ? before
                            : vault;
                    })
                    .sort((left, right) => stringCompare(left.id, right.id));
                const same =
                    vaults.length === snapshot.surfaces.length &&
                    vaults.every((vault, index) => vault === snapshot.surfaces[index]);
                const surfaces = same ? snapshot.surfaces : vaults;
                const { error: _error, ...rest } = snapshot;
                publish({
                    ...rest,
                    ...profileOf(read.profile),
                    availability: offered ? "available" : "unsupported",
                    vaultLinkHost: happyAgentHealthCapability(sync.health(), "vaultLinks")
                        ? "vaults"
                        : "surfaces",
                    surfaces,
                    joined: surfaces,
                });
                people.request([
                    read.profile.userId ?? null,
                    ...vaults.map((vault) => vault.creatorUserId),
                ]);
            })
            .catch(() => undefined);
    };

    const start = (): void => {
        if (disposed || following || listeners.size === 0) return;
        const active = new AbortController();
        following = active;
        void (async () => {
            for await (const input of sync.follow({
                signal: active.signal,
                events: [...VAULT_CATALOG_EVENT_TYPES, "profile.updated"],
            })) {
                if (input.kind === "error") {
                    failed = true;
                    continue;
                }
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    (input.kind === "update" && input.update.kind === "connected" && failed)
                ) {
                    reload();
                    continue;
                }
                if (input.kind !== "update" || input.update.kind !== "event") continue;
                const event = input.update.event;
                if (event.type === "profile.updated") {
                    if (event.payload.profile !== undefined)
                        publish({ ...snapshot, ...profileOf(event.payload.profile) });
                    else if (event.payload.userId !== undefined)
                        people.request([], event.payload.userId);
                    continue;
                }
                reloadTimer ??= setTimeout(reload, RELOAD_MS);
            }
        })()
            .catch(() => {
                failed = true;
            })
            .finally(() => {
                if (following === active) following = undefined;
                if (!active.signal.aborted && !disposed && listeners.size > 0)
                    retry = setTimeout(start, 1_000);
            });
    };

    const stop = (): void => {
        following?.abort();
        following = undefined;
        reading = undefined;
        if (reloadTimer !== undefined) clearTimeout(reloadTimer);
        reloadTimer = undefined;
        if (retry !== undefined) clearTimeout(retry);
        retry = undefined;
    };

    return {
        ...happyAgentSurfaceCatalogStoreNoop,
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            stop();
            life.abort();
            listeners.clear();
        },
    };
}
