import type { UserError } from "../types.js";
import type {
    HappyAgentSurfaceCatalogSnapshot,
    HappyAgentSurfaceCatalogStore,
} from "../surfaces/surfaceCatalogStore.js";
import {
    happyAgentSurfaceShown,
    type HappyAgentSurface,
    type HappyAgentSurfaceId,
    type HappyAgentSurfacesAvailability,
} from "../surfaces/surfaceTypes.js";
import type { HappyAgentVaultStore } from "./vaultStore.js";
import type { HappyAgentVaultSnapshot } from "./vaultTypes.js";

/** What one vault holds, as the Files page counts it once its tree has been read. */
export type HappyAgentFilesVaultContents =
    /** Its tree has not been read: it is being read, or nothing has opened it yet. */
    | { readonly status: "loading" }
    /** The Happy Agent has no such vault any more. */
    | { readonly status: "missing" }
    | {
          readonly status: "ready";
          /** Live files and apps, wherever they are. */
          readonly files: number;
          readonly folders: number;
          /** The newest versions of those files and apps together, in bytes. */
          readonly size: number;
      };

/** One vault the reader can see, in the Files page's list. */
export interface HappyAgentFilesVault {
    /** The vault as the catalog holds it: its name, picture, and members. */
    readonly surface: HappyAgentSurface;
    readonly contents: HappyAgentFilesVaultContents;
    /** The organization's default vault, once its settings have been read. */
    readonly defaultVault: boolean;
}

export interface HappyAgentFilesSnapshot {
    /** Whether this Happy Agent has Surfaces, and so vaults, at all. */
    readonly availability: HappyAgentSurfacesAvailability;
    /** Every vault the reader can see, in `happyAgentFilesVaultsOrder`. */
    readonly vaults: readonly HappyAgentFilesVault[];
    /** The catalog's last read failed; the vaults it held stay listed and it is read again. */
    readonly error?: UserError;
}

/**
 * The Files page: every vault the reader can see, each with what it holds.
 * Its own content is each vault's store, which the page shows directly.
 */
export interface HappyAgentFilesStore {
    get(): HappyAgentFilesSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

export interface HappyAgentFilesDeps {
    readonly catalog: HappyAgentSurfaceCatalogStore;
    readonly vault: (surfaceId: HappyAgentSurfaceId) => HappyAgentVaultStore;
}

/**
 * The vaults of a catalog in the order the Files page lists them: by name,
 * then by ID, so a vault never changes place as what it holds is learned.
 */
export function happyAgentFilesVaultsOrder(
    surfaces: readonly HappyAgentSurface[],
): readonly HappyAgentSurface[] {
    return surfaces
        .filter((surface) => surface.type.kind === "vault" && happyAgentSurfaceShown(surface.type))
        .sort(
            (left, right) =>
                left.name.localeCompare(right.name, undefined, { sensitivity: "base" }) ||
                (left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
        );
}

/** The vault the Files page shows when its address names none: the first it lists. */
export function happyAgentFilesVaultDefault(
    catalog: HappyAgentSurfaceCatalogSnapshot,
): HappyAgentSurfaceId | undefined {
    return happyAgentFilesVaultsOrder(catalog.surfaces)[0]?.id;
}

const LOADING: HappyAgentFilesVaultContents = { status: "loading" };
const MISSING: HappyAgentFilesVaultContents = { status: "missing" };

/** Counts a vault's live tree. */
function contentsOf(vault: HappyAgentVaultSnapshot): HappyAgentFilesVaultContents {
    if (vault.status === "loading") return LOADING;
    if (vault.status === "missing") return MISSING;
    let files = 0;
    let folders = 0;
    let size = 0;
    for (const item of vault.items.values()) {
        if (item.kind === "folder") folders += 1;
        else {
            files += 1;
            size += item.size;
        }
    }
    return { status: "ready", files, folders, size };
}

/**
 * The Files page's list. The constructor opens nothing. While something
 * subscribes, it follows the catalog and observes every vault in it through
 * that vault's own store, without following the vault: reading every vault's
 * whole tree to count it made the page wait on all of them. A vault is counted
 * once something that shows it has read its tree, and the counts change as
 * its files come and go while it is followed. A vault that leaves the catalog
 * is let go. Counting is redone only when a vault's tree changes, and an entry
 * whose vault and counts are the same keeps its identity.
 */
export function happyAgentFilesStoreCreate(deps: HappyAgentFilesDeps): HappyAgentFilesStore {
    const listeners = new Set<() => void>();
    /** Each followed vault's release. */
    const followed = new Map<HappyAgentSurfaceId, () => void>();
    /** Each vault's counts and the tree they were counted from. */
    const counted = new Map<
        HappyAgentSurfaceId,
        { readonly vault: HappyAgentVaultSnapshot; readonly contents: HappyAgentFilesVaultContents }
    >();
    let catalogRelease: (() => void) | undefined;
    let ordered: {
        readonly from: readonly HappyAgentSurface[];
        readonly vaults: readonly HappyAgentSurface[];
    } = { from: [], vaults: [] };
    let snapshot: HappyAgentFilesSnapshot = { availability: "checking", vaults: [] };
    let disposed = false;

    const contentsFor = (surfaceId: HappyAgentSurfaceId): HappyAgentFilesVaultContents => {
        const vault = deps.vault(surfaceId).get();
        const known = counted.get(surfaceId);
        if (
            known !== undefined &&
            known.vault.status === vault.status &&
            known.vault.items === vault.items
        )
            return known.contents;
        const contents = contentsOf(vault);
        const same =
            known !== undefined &&
            known.contents.status === contents.status &&
            (contents.status !== "ready" ||
                (known.contents.status === "ready" &&
                    known.contents.files === contents.files &&
                    known.contents.folders === contents.folders &&
                    known.contents.size === contents.size));
        const kept = same ? known.contents : contents;
        counted.set(surfaceId, { vault, contents: kept });
        return kept;
    };

    /** The list from the catalog and the vaults as they are now, reusing what has not changed. */
    const project = (): HappyAgentFilesSnapshot => {
        const catalog = deps.catalog.get();
        if (ordered.from !== catalog.surfaces)
            ordered = {
                from: catalog.surfaces,
                vaults: happyAgentFilesVaultsOrder(catalog.surfaces),
            };
        const previous = new Map(snapshot.vaults.map((entry) => [entry.surface.id, entry]));
        let changed =
            snapshot.availability !== catalog.availability ||
            snapshot.error !== catalog.error ||
            snapshot.vaults.length !== ordered.vaults.length;
        const vaults = ordered.vaults.map((surface, index) => {
            const contents = contentsFor(surface.id);
            const settings = deps.vault(surface.id).get().settings;
            // A Happy Cloud list says it itself; elsewhere the vault's settings do, once read.
            const defaultVault =
                surface.defaultVault === true ||
                (settings.status === "ready" && settings.defaultVault);
            const before = previous.get(surface.id);
            const entry =
                before !== undefined &&
                before.surface === surface &&
                before.contents === contents &&
                before.defaultVault === defaultVault
                    ? before
                    : { surface, contents, defaultVault };
            if (snapshot.vaults[index] !== entry) changed = true;
            return entry;
        });
        if (!changed) return snapshot;
        return {
            availability: catalog.availability,
            vaults,
            ...(catalog.error === undefined ? {} : { error: catalog.error }),
        };
    };

    const publish = (): void => {
        const next = project();
        if (next === snapshot) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    /** Follows the vaults the catalog lists now, and lets go of the ones it no longer does. */
    const follow = (): void => {
        const listed = new Set(ordered.vaults.map((surface) => surface.id));
        for (const [surfaceId, release] of followed)
            if (!listed.has(surfaceId)) {
                followed.delete(surfaceId);
                counted.delete(surfaceId);
                release();
            }
        for (const surfaceId of listed)
            if (!followed.has(surfaceId))
                followed.set(surfaceId, deps.vault(surfaceId).observe(publish));
    };

    const start = (): void => {
        if (catalogRelease !== undefined) return;
        catalogRelease = deps.catalog.subscribe(() => {
            publish();
            follow();
        });
        snapshot = project();
        follow();
    };

    const stop = (): void => {
        catalogRelease?.();
        catalogRelease = undefined;
        for (const release of followed.values()) release();
        followed.clear();
    };

    return {
        get() {
            // Unfollowed, the list is drawn afresh from whatever the stores hold.
            if (catalogRelease === undefined && !disposed) snapshot = project();
            return snapshot;
        },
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
            listeners.clear();
            stop();
        },
    };
}
