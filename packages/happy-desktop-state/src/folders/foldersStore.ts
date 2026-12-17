import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import type {
    HappyAgentFolderHeld,
    HappyAgentFolderPatch,
    HappyAgentFoldersApi,
} from "./folderRead.js";
import { happyAgentFolderTreeMoveAllowed } from "./folderTree.js";
import { HAPPY_AGENT_FOLDER_NAME_MAX } from "./folderTypes.js";
import type {
    HappyAgentFolder,
    HappyAgentFolderAudience,
    HappyAgentFolderEditor,
    HappyAgentFolderIcon,
    HappyAgentFolderId,
    HappyAgentFolderItemRef,
    HappyAgentFoldersSnapshot,
    HappyAgentFoldersStore,
    HappyAgentFolderTreeMove,
} from "./folderTypes.js";

/*
 * The reader's folders on one server (docs/sidebar-folders-mentions-presence.md, 1).
 *
 * What the server last said is held with each folder's version, which is a
 * decimal counter that only grows: an answer or a read older than what is
 * held is ignored, so reads and answers may land in any order. Personal
 * place and fold do not move a folder's version; they come only from the
 * serialized list reads and the place route's whole answer.
 *
 * A folder the server hid from the reader stays hidden from any read that
 * started before it was hidden, so a slow read cannot bring it back.
 *
 * Every change this window asks for is laid over the server's state until
 * the answers that include it are adopted; every change names its place
 * absolutely, so laying one over a state that already holds it moves nothing.
 */

const EVENTS = [
    "folder.updated",
    "folder.hidden",
    "folders.place.updated",
    "folders.tree.updated",
    "task.left",
    "automaton.shown",
    "automaton.hidden",
    "policies.changed",
    "bot.access.changed",
    "messaging.member.updated",
] as const;

const ATTEMPTS = 4;
const FOLDERS_NONE: readonly HappyAgentFolder[] = [];
const noop = () => undefined;

type Change =
    | {
          readonly kind: "created";
          readonly folder: HappyAgentFolder;
          readonly afterFolderId: HappyAgentFolderId | null;
      }
    | {
          readonly kind: "treeMoved";
          readonly folderId: HappyAgentFolderId;
          readonly parentId: HappyAgentFolderId | null;
          readonly afterFolderId: HappyAgentFolderId | null;
      }
    | {
          readonly kind: "updated";
          readonly folderId: HappyAgentFolderId;
          readonly name?: string;
          readonly icon?: HappyAgentFolderIcon | null;
          readonly audience?: HappyAgentFolderAudience;
      }
    | { readonly kind: "deleted"; readonly folderId: HappyAgentFolderId }
    | {
          readonly kind: "placed";
          readonly folderId: HappyAgentFolderId;
          readonly collapsed?: boolean;
          readonly afterFolderId?: HappyAgentFolderId | null;
      }
    | {
          readonly kind: "itemPut";
          readonly folderId: HappyAgentFolderId;
          readonly item: HappyAgentFolderItemRef;
          readonly afterItem: HappyAgentFolderItemRef | null;
          readonly fromFolderId?: HappyAgentFolderId;
      }
    | {
          readonly kind: "itemRemoved";
          readonly folderId: HappyAgentFolderId;
          readonly item: HappyAgentFolderItemRef;
      };

/** A change that waited on another and is dropped because that one was refused. */
class FolderChangeSkipped extends Error {}

function versionNewer(left: string, right: string): boolean {
    try {
        return BigInt(left) > BigInt(right);
    } catch {
        return left !== right;
    }
}

function itemSame(left: HappyAgentFolderItemRef, right: HappyAgentFolderItemRef): boolean {
    return left.kind === right.kind && left.id === right.id;
}

/** A folder as the tree order needs it: itself and the folder it is in. */
interface FolderNode {
    readonly id: HappyAgentFolderId;
    readonly parentId: HappyAgentFolderId | null;
}

/** Where the folder at `index` and everything under it end, in tree order. */
function subtreeEnd(folders: readonly FolderNode[], index: number): number {
    const inside = new Set<string>([folders[index]!.id]);
    let end = index + 1;
    while (end < folders.length && inside.has(folders[end]!.parentId ?? "")) {
        inside.add(folders[end]!.id);
        end += 1;
    }
    return end;
}

/**
 * The folders in tree order (1.11): each top-level folder where it stands,
 * followed by its subfolders depth-first, siblings in the order they stand.
 * A folder whose parent is not there stands at the top level.
 */
function treeOrder<Folder extends FolderNode>(folders: readonly Folder[]): readonly Folder[] {
    const ids = new Set(folders.map((folder) => folder.id));
    const children = new Map<string | null, Folder[]>();
    for (const folder of folders) {
        const parent =
            folder.parentId !== null && ids.has(folder.parentId) ? folder.parentId : null;
        const siblings = children.get(parent);
        if (siblings) siblings.push(folder);
        else children.set(parent, [folder]);
    }
    const ordered: Folder[] = [];
    const seen = new Set<string>();
    const walk = (parent: string | null): void => {
        for (const folder of children.get(parent) ?? []) {
            // A cycle is no tree; what is left of it is dropped, not looped on.
            if (seen.has(folder.id)) continue;
            seen.add(folder.id);
            ordered.push(folder);
            walk(folder.id);
        }
    };
    walk(null);
    return ordered.length === folders.length &&
        ordered.every((folder, index) => folder === folders[index])
        ? folders
        : ordered;
}

/**
 * The folders with `folderId` and everything under it moved into `parentId`
 * after its child `afterFolderId`, or first for null; at the top level for a
 * null parent. Unchanged when a folder named is not there, `afterFolderId` is
 * not in that parent, or the move would put a folder inside itself.
 */
function treeArrange<Folder extends FolderNode>(
    folders: readonly Folder[],
    folderId: HappyAgentFolderId,
    parentId: HappyAgentFolderId | null,
    afterFolderId: HappyAgentFolderId | null,
): readonly Folder[] {
    const at = folders.findIndex((folder) => folder.id === folderId);
    if (at < 0) return folders;
    const end = subtreeEnd(folders, at);
    const block = folders.slice(at, end);
    if (parentId !== null && block.some((folder) => folder.id === parentId)) return folders;
    const rest = [...folders.slice(0, at), ...folders.slice(end)];
    let insert: number;
    if (afterFolderId !== null) {
        const after = rest.findIndex((folder) => folder.id === afterFolderId);
        if (after < 0 || rest[after]!.parentId !== parentId) return folders;
        insert = subtreeEnd(rest, after);
    } else if (parentId === null) insert = 0;
    else {
        const parent = rest.findIndex((folder) => folder.id === parentId);
        if (parent < 0) return folders;
        insert = parent + 1;
    }
    const head = block[0]!.parentId === parentId ? block[0]! : { ...block[0]!, parentId };
    return [...rest.slice(0, insert), head, ...block.slice(1), ...rest.slice(insert)];
}

/** The folders without `folderId` and everything under it. */
function treeRemove<Folder extends FolderNode>(
    folders: readonly Folder[],
    folderId: HappyAgentFolderId,
): readonly Folder[] {
    const at = folders.findIndex((folder) => folder.id === folderId);
    return at < 0 ? folders : [...folders.slice(0, at), ...folders.slice(subtreeEnd(folders, at))];
}

/** Every folder under `folderId`, at any depth. */
function happyAgentFolderDescendants(
    folders: readonly FolderNode[],
    folderId: HappyAgentFolderId,
): readonly HappyAgentFolderId[] {
    const at = folders.findIndex((folder) => folder.id === folderId);
    return at < 0 ? [] : folders.slice(at + 1, subtreeEnd(folders, at)).map((folder) => folder.id);
}

function itemsWith(
    items: readonly HappyAgentFolderItemRef[],
    item: HappyAgentFolderItemRef,
    afterItem: HappyAgentFolderItemRef | null,
): readonly HappyAgentFolderItemRef[] {
    const rest = items.filter((entry) => !itemSame(entry, item));
    const at = afterItem === null ? 0 : rest.findIndex((entry) => itemSame(entry, afterItem)) + 1;
    // After an item the reader does not see here: last, where the server's own
    // answer will put it right.
    const place = afterItem !== null && at === 0 ? rest.length : at;
    return [...rest.slice(0, place), item, ...rest.slice(place)];
}

/** The folders with one change laid over them. */
function changeApply(
    folders: readonly HappyAgentFolder[],
    change: Change,
): readonly HappyAgentFolder[] {
    const edit = (id: string, next: (folder: HappyAgentFolder) => HappyAgentFolder) =>
        folders.map((folder) => (folder.id === id ? next(folder) : folder));
    switch (change.kind) {
        case "created":
            return folders.some((folder) => folder.id === change.folder.id)
                ? folders
                : treeArrange(
                      [...folders, change.folder],
                      change.folder.id,
                      change.folder.parentId,
                      change.afterFolderId,
                  );
        case "treeMoved":
            return treeArrange(folders, change.folderId, change.parentId, change.afterFolderId);
        case "updated":
            return edit(change.folderId, (folder) => ({
                ...folder,
                ...(change.name === undefined ? {} : { name: change.name }),
                ...(change.icon === undefined ? {} : { icon: change.icon }),
                ...(change.audience === undefined ? {} : { audience: change.audience }),
            }));
        case "deleted":
            return treeRemove(folders, change.folderId);
        case "placed": {
            const folder = folders.find((entry) => entry.id === change.folderId);
            if (folder === undefined) return folders;
            const folded =
                change.collapsed === undefined
                    ? folder
                    : { ...folder, collapsed: change.collapsed };
            const placed = edit(change.folderId, () => folded);
            return change.afterFolderId === undefined || folder.parentId !== null
                ? placed
                : treeArrange(placed, change.folderId, null, change.afterFolderId);
        }
        case "itemPut":
            return folders.map((folder) => {
                if (folder.id === change.folderId)
                    return {
                        ...folder,
                        items: itemsWith(folder.items, change.item, change.afterItem),
                    };
                if (folder.id === change.fromFolderId)
                    return {
                        ...folder,
                        items: folder.items.filter((entry) => !itemSame(entry, change.item)),
                    };
                return folder;
            });
        case "itemRemoved":
            return edit(change.folderId, (folder) => ({
                ...folder,
                items: folder.items.filter((entry) => !itemSame(entry, change.item)),
            }));
    }
}

function iconSame(left: HappyAgentFolderIcon | null, right: HappyAgentFolderIcon | null): boolean {
    if (left === null || right === null) return left === right;
    if (left.kind === "glyph" && right.kind === "glyph")
        return left.glyph.family === right.glyph.family && left.glyph.name === right.glyph.name;
    if (left.kind === "image" && right.kind === "image") return left.url === right.url;
    if (left.kind === "emoji" && right.kind === "emoji") return left.value === right.value;
    return false;
}

function audienceSame(left: HappyAgentFolderAudience, right: HappyAgentFolderAudience): boolean {
    if (left.kind !== right.kind) return false;
    if (left.kind !== "users" || right.kind !== "users") return true;
    return (
        left.userIds.length === right.userIds.length &&
        left.userIds.every((id, index) => id === right.userIds[index])
    );
}

/** The very same folder when nothing the reader sees in it changed. */
function folderKept(held: HappyAgentFolder | undefined, next: HappyAgentFolder): HappyAgentFolder {
    if (
        held !== undefined &&
        held.name === next.name &&
        held.parentId === next.parentId &&
        held.collapsed === next.collapsed &&
        held.canManage === next.canManage &&
        held.canEdit === next.canEdit &&
        held.ownedByReader === next.ownedByReader &&
        held.ownerUserId === next.ownerUserId &&
        iconSame(held.icon, next.icon) &&
        audienceSame(held.audience, next.audience) &&
        held.items.length === next.items.length &&
        held.items.every((item, index) => itemSame(item, next.items[index]!))
    )
        return held;
    return next;
}

function folderShown(folder: HappyAgentFolderHeld, viewerId: string | undefined): HappyAgentFolder {
    const {
        version: _version,
        truncated: _truncated,
        treeVersion: _treeVersion,
        ...shown
    } = folder;
    return {
        ...shown,
        ownedByReader: viewerId !== undefined && folder.ownerUserId === viewerId,
    };
}

export function foldersStoreCreate(deps: {
    readonly api: HappyAgentFoldersApi;
    readonly sync: HappyAgentSync;
    /** The reader's own user ID, once the connection knows it. */
    readonly viewerId: () => string | undefined;
}): HappyAgentFoldersStore & { [Symbol.dispose](): void } {
    const { api, sync } = deps;
    const listeners = new Set<() => void>();
    const idCreate = cuid2Create(Date.now);
    let snapshot: HappyAgentFoldersSnapshot = {
        availability: "unknown",
        nesting: false,
        folders: FOLDERS_NONE,
        failure: undefined,
        editor: undefined,
        treeMoveConfirm: undefined,
    };
    /** What the server last said, in the reader's order. */
    let server: readonly HappyAgentFolderHeld[] = [];
    /** Moves at every read's start and every hiding, so each can be ordered against the others. */
    let tick = 0;
    const hiddenAt = new Map<HappyAgentFolderId, number>();
    const adoptedAt = new Map<HappyAgentFolderId, number>();
    /** When the reader's own order and folds last came from the server. */
    let placedAt = -1;
    /** Changes laid over `server`, oldest first, with what each still waits for. */
    const pending: { readonly change: Change; waiting: number }[] = [];
    let following: AbortController | undefined;
    let disposed = false;
    let sending: Promise<void> = Promise.resolve();

    const publish = (next: Partial<HappyAgentFoldersSnapshot> = {}): void => {
        const shown = pending.reduce(
            (folders, entry) => changeApply(folders, entry.change),
            server.map((folder) =>
                folderShown(folder, deps.viewerId()),
            ) as readonly HappyAgentFolder[],
        );
        const byId = new Map(snapshot.folders.map((folder) => [folder.id, folder]));
        const kept = shown.map((folder) => folderKept(byId.get(folder.id), folder));
        const folders =
            kept.length === snapshot.folders.length &&
            kept.every((folder, index) => folder === snapshot.folders[index])
                ? snapshot.folders
                : kept;
        const merged = {
            ...snapshot,
            folders,
            nesting: happyAgentHealthCapability(sync.health(), "folderTree"),
            ...next,
        };
        if (
            merged.folders === snapshot.folders &&
            merged.nesting === snapshot.nesting &&
            merged.availability === snapshot.availability &&
            merged.failure === snapshot.failure &&
            merged.editor === snapshot.editor &&
            merged.treeMoveConfirm === snapshot.treeMoveConfirm
        )
            return;
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    /** One folder as a read or answer that started at `started` says it is. */
    const adoptOne = (folder: HappyAgentFolderHeld, started: number): boolean => {
        if ((hiddenAt.get(folder.id) ?? -1) > started) return false;
        const index = server.findIndex((entry) => entry.id === folder.id);
        const held = server[index];
        // At the same version, only a complete folder replaces a cut-short one.
        if (
            held !== undefined &&
            !versionNewer(folder.version, held.version) &&
            !(folder.version === held.version && held.truncated && !folder.truncated)
        )
            return false;
        adoptedAt.set(folder.id, started);
        // The fold is the reader's own and moves no version, and where the
        // folder stands comes from the listings: the held ones stand.
        const next =
            held === undefined
                ? folder
                : {
                      ...folder,
                      parentId: held.parentId,
                      treeVersion: held.treeVersion,
                      collapsed: held.collapsed,
                      canManage: held.canManage,
                      canEdit: held.canEdit,
                  };
        server =
            index < 0
                ? treeOrder([...server, next])
                : server.map((entry, at) => (at === index ? next : entry));
        return true;
    };

    /**
     * Whether a listing says less about the trees than what is held: a
     * top-level folder in it with a lower structure version than the one held
     * (1.11). Such a listing is not adopted.
     */
    const treeStale = (folders: readonly HappyAgentFolderHeld[]): boolean => {
        const roots = new Map(
            server
                .filter((folder) => folder.parentId === null)
                .map((folder) => [folder.id, folder]),
        );
        return folders.some((folder) => {
            const held = folder.parentId === null ? roots.get(folder.id) : undefined;
            return held !== undefined && versionNewer(held.treeVersion, folder.treeVersion);
        });
    };

    /**
     * Every folder as a list read or a structural answer that started at
     * `started` says it is; false, adopting nothing, when it is older than the
     * trees held (`treeStale`) and `force` is not set. Its contents count where
     * they are newer than what is held. Its structure (which folder each
     * stands in, in what order, and the rights that follow) is as new as the
     * trees held, so it counts. The order of the top-level folders and the
     * folds are the reader's own and move no structure version: they count
     * only when no later placement has been adopted. A folder held but not
     * listed is gone as of `started`, so no older read or answer brings it back.
     */
    const adoptList = (
        folders: readonly HappyAgentFolderHeld[],
        started: number,
        force = false,
    ): boolean => {
        if (!force && treeStale(folders)) return false;
        const heldById = new Map(server.map((folder) => [folder.id, folder]));
        const listed = new Set(folders.map((folder) => folder.id));
        const placing = started >= placedAt;
        const merged: HappyAgentFolderHeld[] = [];
        for (const folder of folders) {
            if ((hiddenAt.get(folder.id) ?? -1) > started) continue;
            const held = heldById.get(folder.id);
            const keep =
                held !== undefined &&
                (versionNewer(held.version, folder.version) ||
                    (held.version === folder.version && !held.truncated && folder.truncated));
            const contents = keep ? held : folder;
            merged.push({
                ...contents,
                parentId: folder.parentId,
                treeVersion: folder.treeVersion,
                canManage: folder.canManage,
                canEdit: folder.canEdit,
                collapsed: placing || held === undefined ? folder.collapsed : held.collapsed,
            });
            if (!keep) adoptedAt.set(folder.id, started);
        }
        for (const held of server) {
            if (listed.has(held.id)) continue;
            // One a later read brought in is newer news than this list.
            if ((adoptedAt.get(held.id) ?? -1) > started) merged.push(held);
            else if ((hiddenAt.get(held.id) ?? -1) < started) hiddenAt.set(held.id, started);
        }
        if (placing) {
            placedAt = started;
            server = treeOrder(merged);
            return true;
        }
        // An older list keeps the order the reader's later placement gave the
        // top-level folders; subfolders stand in the listing's order.
        const rank = new Map(server.map((folder, index) => [folder.id, index]));
        const roots = merged
            .map((folder, index) => ({ folder, index }))
            .filter(({ folder }) => folder.parentId === null)
            .sort(
                (left, right) =>
                    (rank.get(left.folder.id) ?? server.length + left.index) -
                    (rank.get(right.folder.id) ?? server.length + right.index),
            )
            .map(({ folder }) => folder);
        server = treeOrder([...roots, ...merged.filter((folder) => folder.parentId !== null)]);
        return true;
    };

    /**
     * A listing a write answered: adopted unless older than the trees held,
     * in which case the listing is read again instead.
     */
    const adoptAnswerList = (folders: readonly HappyAgentFolderHeld[], started: number): void => {
        if (adoptList(folders, started)) truncatedRead(folders, following?.signal);
        else if (following) void listRead(following.signal);
    };

    /** A structural write's answer: its listing as `adoptAnswerList`, then its folder. */
    const adoptTree = (
        answer: {
            readonly folder: HappyAgentFolderHeld | null;
            readonly folders?: readonly HappyAgentFolderHeld[];
        },
        started: number,
    ): void => {
        if (answer.folders !== undefined) adoptAnswerList(answer.folders, started);
        // A folder the listing did not take is only an update to one held.
        if (answer.folder !== null && server.some((entry) => entry.id === answer.folder!.id))
            adoptOne(answer.folder, started);
    };

    /** A folder gone from the reader, and everything under it with it. */
    const hide = (folderId: HappyAgentFolderId): void => {
        tick += 1;
        for (const id of [folderId, ...happyAgentFolderDescendants(server, folderId)])
            hiddenAt.set(id, tick);
        server = treeRemove(server, folderId);
    };

    const supported = (): boolean => happyAgentHealthCapability(sync.health(), "folders");

    /**
     * Reads by id on their way, each in the subscription that asked; a read
     * asked for meanwhile in the same one follows, and its waiters wait for it.
     */
    const oneReads = new Map<
        HappyAgentFolderId,
        { again: boolean; done: Promise<boolean>; readonly signal: AbortSignal }
    >();
    /** Reads one folder; resolves whether the read (and any that followed it) landed. */
    const readOne = (folderId: HappyAgentFolderId, signal: AbortSignal): Promise<boolean> => {
        const held = oneReads.get(folderId);
        if (held?.signal === signal) {
            held.again = true;
            return held.done;
        }
        const entry = { again: false, done: Promise.resolve(true), signal };
        oneReads.set(folderId, entry);
        tick += 1;
        const started = tick;
        entry.done = api
            .one(folderId, signal)
            .then(
                (folder) => {
                    if (signal.aborted) return false;
                    if (folder === null) {
                        if ((adoptedAt.get(folderId) ?? -1) <= started) hide(folderId);
                    } else adoptOne(folder, started);
                    publish();
                    return true;
                },
                (error: unknown) => {
                    if (!signal.aborted) publish({ failure: happyAgentUserError(error) });
                    return false;
                },
            )
            .then((landed) => {
                if (oneReads.get(folderId) === entry) oneReads.delete(folderId);
                if (entry.again && !signal.aborted) return readOne(folderId, signal);
                return landed;
            });
        return entry.done;
    };

    /**
     * The list read on its way, in the subscription that asked; one asked for
     * meanwhile in the same one follows it, and its waiters wait for both.
     */
    let listReading:
        | { again: boolean; done: Promise<void>; readonly signal: AbortSignal }
        | undefined;
    /** How many listings in a row were older than the trees held; past a few, one is taken. */
    let staleReads = 0;
    const listRead = (signal: AbortSignal): Promise<void> => {
        if (listReading?.signal === signal) {
            listReading.again = true;
            return listReading.done;
        }
        if (!supported()) {
            publish({ availability: sync.health() === undefined ? "unknown" : "unsupported" });
            return Promise.resolve();
        }
        const entry = { again: false, done: Promise.resolve(), signal };
        listReading = entry;
        entry.done = (async () => {
            try {
                tick += 1;
                const started = tick;
                const folders = await happyAgentSyncRead(signal, () => api.list(signal), noop);
                if (signal.aborted) return;
                if (folders === null) {
                    server = [];
                    publish({ availability: "unsupported" });
                    return;
                }
                // A listing served before a change this window already
                // adopted is read again, a few times at most.
                if (!adoptList(folders, started, staleReads >= 3)) {
                    staleReads += 1;
                    entry.again = true;
                    return;
                }
                staleReads = 0;
                publish({ availability: "available" });
                truncatedRead(folders, signal);
            } finally {
                if (listReading === entry) listReading = undefined;
            }
            if (entry.again && !signal.aborted) await listRead(signal);
        })().catch(noop);
        return entry.done;
    };

    /** A listing cut short carries the rest in each folder's own read. */
    const truncatedRead = (
        folders: readonly HappyAgentFolderHeld[],
        signal: AbortSignal | undefined,
    ): void => {
        if (signal === undefined) return;
        for (const folder of folders) if (folder.truncated) void readOne(folder.id, signal);
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        const types = new Set<string>(EVENTS);
        for await (const input of sync.follow({ signal, events: EVENTS })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                void listRead(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) void listRead(signal);
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                if (!types.has(event.type) || snapshot.availability === "unsupported") continue;
                // Anything heard while the first list is on its way is read again after it.
                if (snapshot.availability !== "available") {
                    void listRead(signal);
                    continue;
                }
                const payload = event.payload as Record<string, unknown> | null;
                const folderId =
                    typeof payload?.folderId === "string"
                        ? (payload.folderId as HappyAgentFolderId)
                        : undefined;
                if (event.type === "folder.updated" && folderId !== undefined) {
                    const held = server.find((folder) => folder.id === folderId);
                    // A folder newly shared with the reader takes its place from the list.
                    if (held === undefined) void listRead(signal);
                    else if (
                        typeof payload?.version !== "string" ||
                        versionNewer(payload.version, held.version)
                    )
                        void readOne(folderId, signal);
                    continue;
                }
                // The reader's own order, a tree's shape, or what they may see
                // changed. A folder hidden from them is read from the listing
                // too (1.11): a hidden event that arrives after the folder was
                // shared again removes nothing.
                void listRead(signal);
            }
        }
    };

    /**
     * Sends one change after every earlier one, retrying under one mutation
     * ID; a refusal is not retried, but for a change to a tree's shape that
     * met another one first (`409 conflict`, 1.11), which nothing saved.
     * Changes go in the order asked for, so a folder made by one exists before
     * the next names it.
     */
    const send = <T>(
        attempt: (mutationId: string) => Promise<T>,
        conflictRetry = false,
    ): Promise<T> => {
        const mutationId = crypto.randomUUID();
        const run = async (): Promise<T> => {
            let delay = 500;
            for (let count = 1; ; count += 1) {
                try {
                    return await attempt(mutationId);
                } catch (error) {
                    const retryable =
                        !(error instanceof FolderChangeSkipped) &&
                        (!(error instanceof HappyCloudRequestRefusal) ||
                            error.status === 408 ||
                            error.status === 429 ||
                            error.status >= 500 ||
                            (conflictRetry && error.status === 409 && error.code === "conflict"));
                    if (disposed || !retryable || count >= ATTEMPTS) throw error;
                    await new Promise((resolve) => setTimeout(resolve, delay));
                    delay *= 2;
                }
            }
        };
        const sent = sending.then(run);
        sending = sent.then(noop, noop);
        return sent;
    };

    /**
     * Lays a change over the list at once and sends it. `settle` adopts what
     * the answer says, and any read that must follow it, before the change is
     * lifted, so nothing it moved moves back in between.
     */
    const change = <T>(
        laid: Change,
        attempt: (mutationId: string) => Promise<T>,
        settle: (answer: T, started: number) => Promise<void> | void,
        done?: (taken: boolean) => void,
        conflictRetry = false,
    ): void => {
        if (disposed || snapshot.availability !== "available") {
            done?.(false);
            return;
        }
        const entry = { change: laid, waiting: 1 };
        pending.push(entry);
        publish({ failure: undefined });
        const lift = () => {
            const at = pending.indexOf(entry);
            if (at >= 0) pending.splice(at, 1);
        };
        // Ordered from when the request is actually sent, after those before it.
        let started = -1;
        void send((mutationId) => {
            if (started < 0) {
                tick += 1;
                started = tick;
            }
            return attempt(mutationId);
        }, conflictRetry)
            .then(async (answer) => {
                if (disposed) return;
                await settle(answer, started);
                lift();
                done?.(true);
                publish();
            })
            .catch((error: unknown) => {
                if (disposed) return;
                lift();
                done?.(false);
                // A change whose condition failed was never asked for.
                if (error instanceof FolderChangeSkipped) {
                    publish();
                    return;
                }
                publish({ failure: happyAgentUserError(error) });
                // What was refused may be what someone else changed: read it all again.
                if (following) void listRead(following.signal);
            });
    };

    const adoptAnswer = (folder: HappyAgentFolderHeld, started: number): void => {
        adoptOne(folder, started);
    };

    const folderOf = (folderId: HappyAgentFolderId) =>
        snapshot.folders.find((folder) => folder.id === folderId);

    /**
     * Whether the reader may rename and re-mark a folder: a top-level one's
     * manager, and for a subfolder anyone who may change its tree (1.11).
     */
    const markChangeable = (folder: HappyAgentFolder | undefined): boolean =>
        folder !== undefined && (folder.parentId === null ? folder.canManage : folder.canEdit);

    const markUpdate = (
        folderId: HappyAgentFolderId,
        mark: NonNullable<HappyAgentFolderPatch["mark"]> | null,
    ): void => {
        if (!markChangeable(folderOf(folderId))) return;
        change(
            {
                kind: "updated",
                folderId,
                icon:
                    mark === null
                        ? null
                        : mark.kind === "emoji"
                          ? { kind: "emoji", value: mark.value }
                          : { kind: "glyph", glyph: mark.glyph },
            },
            (mutationId) => api.update(folderId, { mark }, mutationId),
            adoptAnswer,
        );
    };

    const itemPut = (
        folderId: HappyAgentFolderId,
        item: HappyAgentFolderItemRef,
        afterItem: HappyAgentFolderItemRef | null,
        fromFolderId?: HappyAgentFolderId,
    ): void => {
        if (folderOf(folderId) === undefined) return;
        const from = fromFolderId === folderId ? undefined : fromFolderId;
        change(
            {
                kind: "itemPut",
                folderId,
                item,
                afterItem,
                ...(from === undefined ? {} : { fromFolderId: from }),
            },
            (mutationId) => api.itemPut(folderId, item, afterItem, from, mutationId),
            async (folder, started) => {
                adoptAnswer(folder, started);
                // The answer names only where it went; the folder it left is
                // read before the move is lifted, so it does not come back there.
                if (from !== undefined && following) {
                    const signal = following.signal;
                    if (!(await readOne(from, signal))) await listRead(signal);
                }
            },
        );
    };

    const imageUpload = (folderId: HappyAgentFolderId, image: Blob): void => {
        if (disposed) return;
        let started = -1;
        void send(() => {
            if (started < 0) {
                tick += 1;
                started = tick;
            }
            return api.imageSet(folderId, image);
        }).then(
            (folder) => {
                if (disposed) return;
                adoptAnswer(folder, started);
                publish();
            },
            (error: unknown) => {
                if (!disposed) publish({ failure: happyAgentUserError(error) });
            },
        );
    };

    const create = (
        folder: Parameters<HappyAgentFoldersStore["folderCreate"]>[0],
        done?: (taken: boolean) => void,
    ): HappyAgentFolderId => {
        const id = idCreate() as HappyAgentFolderId;
        const name = folder.name.trim();
        if (name === "") return id;
        const items = folder.items ?? [];
        // A subfolder is the tree's: it reads with its parent's audience and rights.
        const parent = folder.parentId === undefined ? undefined : folderOf(folder.parentId);
        if (folder.parentId !== undefined && parent?.canEdit !== true) {
            done?.(false);
            return id;
        }
        change(
            {
                kind: "created",
                folder: {
                    id,
                    name,
                    icon:
                        folder.emoji !== undefined
                            ? { kind: "emoji", value: folder.emoji }
                            : folder.glyph === null
                              ? null
                              : { kind: "glyph", glyph: folder.glyph },
                    parentId: parent?.id ?? null,
                    ownerUserId: parent?.ownerUserId ?? null,
                    audience: parent?.audience ?? folder.audience ?? { kind: "private" },
                    collapsed: false,
                    canManage: parent?.canManage ?? true,
                    canEdit: true,
                    ownedByReader: parent?.ownedByReader ?? true,
                    items,
                },
                afterFolderId: folder.afterFolderId,
            },
            (mutationId) =>
                api.create(
                    {
                        id,
                        name,
                        glyph: folder.glyph,
                        ...(folder.emoji === undefined ? {} : { emoji: folder.emoji }),
                        ...(parent !== undefined
                            ? { parentId: parent.id }
                            : folder.audience === undefined
                              ? {}
                              : { audience: folder.audience }),
                        afterFolderId: folder.afterFolderId,
                        items,
                    },
                    mutationId,
                ),
            (made, started) => {
                if (made.folders !== undefined) {
                    adoptTree({ folder: made.folder, folders: made.folders }, started);
                    return;
                }
                const fresh = !server.some((entry) => entry.id === made.folder.id);
                if (!adoptOne(made.folder, started) || !fresh) return;
                // The answer carries no place; it stands where it was asked
                // for until the list says otherwise.
                server = treeArrange(server, made.folder.id, null, folder.afterFolderId);
            },
            done,
            parent !== undefined,
        );
        if (folder.image !== undefined) imageUpload(id, folder.image);
        return id;
    };

    /** Sets the dialog, letting go of a picture it no longer shows. */
    const editorSet = (next: HappyAgentFolderEditor | undefined): void => {
        const before = snapshot.editor?.mark;
        if (
            before?.kind === "image" &&
            before.blob !== undefined &&
            (next?.mark.kind !== "image" || next.mark.url !== before.url)
        )
            URL.revokeObjectURL(before.url);
        publish({ editor: next });
    };

    const itemRemove = (
        folderId: HappyAgentFolderId,
        item: HappyAgentFolderItemRef,
        /** Sent only once this resolves true; dropped without a word otherwise. */
        when?: Promise<boolean>,
    ): void => {
        const holds = (
            folder: { readonly items: readonly HappyAgentFolderItemRef[] } | undefined,
        ) => folder?.items.some((entry) => itemSame(entry, item)) === true;
        if (!holds(folderOf(folderId)) && !holds(server.find((folder) => folder.id === folderId)))
            return;
        change(
            { kind: "itemRemoved", folderId, item },
            async (mutationId) => {
                if (when !== undefined && !(await when)) throw new FolderChangeSkipped();
                return api.itemRemove(folderId, item, mutationId);
            },
            adoptAnswer,
        );
    };

    const treeMove = (move: HappyAgentFolderTreeMove, confirmed: boolean): void => {
        const { folderId, parentId, afterFolderId } = move;
        const folder = folderOf(folderId);
        if (folder === undefined || folderId === afterFolderId || folderId === parentId) return;
        // Among the top-level folders, where one stands is the reader's own.
        if (parentId === null && folder.parentId === null) {
            store.folderMove(folderId, afterFolderId);
            return;
        }
        // Rights, depth and size as 1.11 has them, so a move is not laid
        // over the list only to be refused.
        if (
            !happyAgentFolderTreeMoveAllowed(snapshot.folders, snapshot.nesting, folderId, parentId)
        )
            return;
        // A top-level folder joining another tree gives up its audience and
        // its manager to it: the reader agrees to that first.
        if (folder.parentId === null && !confirmed) {
            publish({ treeMoveConfirm: { folderId, parentId, afterFolderId } });
            return;
        }
        // Already standing there: nothing to send.
        const siblings = snapshot.folders.filter(
            (entry) => entry.parentId === parentId && entry.id !== folderId,
        );
        const before = snapshot.folders
            .filter((entry) => entry.parentId === folder.parentId)
            .findIndex((entry) => entry.id === folderId);
        const previous =
            before <= 0
                ? null
                : snapshot.folders.filter((entry) => entry.parentId === folder.parentId)[
                      before - 1
                  ]!.id;
        if (folder.parentId === parentId && previous === afterFolderId) return;
        if (afterFolderId !== null && !siblings.some((entry) => entry.id === afterFolderId)) return;
        change(
            { kind: "treeMoved", folderId, parentId, afterFolderId },
            (mutationId) => api.move(folderId, parentId, afterFolderId, mutationId),
            adoptTree,
            undefined,
            true,
        );
    };

    const store: HappyAgentFoldersStore & { [Symbol.dispose](): void } = {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
                oneReads.clear();
            };
        },
        folderCreate: (folder) => create(folder),
        folderRename(folderId, name) {
            const trimmed = name.trim();
            if (trimmed === "" || !markChangeable(folderOf(folderId))) return;
            change(
                { kind: "updated", folderId, name: trimmed },
                (mutationId) => api.update(folderId, { name: trimmed }, mutationId),
                adoptAnswer,
            );
        },
        folderGlyphUpdate(folderId, glyph) {
            markUpdate(folderId, glyph === null ? null : { kind: "glyph", glyph });
        },
        folderEmojiUpdate(folderId, emoji) {
            if (emoji === "" || !snapshot.nesting) return;
            markUpdate(folderId, { kind: "emoji", value: emoji });
        },
        folderImageUpload: imageUpload,
        folderAudienceUpdate(folderId, audience) {
            // A subfolder reads with its tree's audience (1.11).
            const folder = folderOf(folderId);
            if (folder?.canManage !== true || folder.parentId !== null) return;
            change(
                { kind: "updated", folderId, audience },
                (mutationId) => api.update(folderId, { audience }, mutationId),
                adoptAnswer,
            );
        },
        folderDelete(folderId) {
            const folder = folderOf(folderId);
            if (folder === undefined) return;
            // An empty subfolder is anyone's who may change the tree; one that
            // holds anything, and a top-level folder, its manager's (1.11).
            const empty =
                folder.items.length === 0 &&
                !snapshot.folders.some((entry) => entry.parentId === folderId);
            if (!(folder.canManage || (folder.parentId !== null && folder.canEdit && empty)))
                return;
            change(
                { kind: "deleted", folderId },
                () => api.delete(folderId),
                (folders, started) => {
                    hide(folderId);
                    if (folders !== undefined) adoptTree({ folder: null, folders }, started);
                },
            );
        },
        folderCollapsedUpdate(folderId, collapsed) {
            if (folderOf(folderId)?.collapsed === collapsed) return;
            change(
                { kind: "placed", folderId, collapsed },
                (mutationId) => api.place(folderId, { collapsed }, mutationId),
                adoptAnswerList,
            );
        },
        folderMove(folderId, afterFolderId) {
            if (folderId === afterFolderId || folderOf(folderId)?.parentId !== null) return;
            change(
                { kind: "placed", folderId, afterFolderId },
                (mutationId) => api.place(folderId, { afterFolderId }, mutationId),
                adoptAnswerList,
            );
        },
        folderTreeMove(folderId, parentId, afterFolderId) {
            treeMove({ folderId, parentId, afterFolderId }, false);
        },
        treeMoveConfirmAccept() {
            const move = snapshot.treeMoveConfirm;
            if (move === undefined) return;
            publish({ treeMoveConfirm: undefined });
            treeMove(move, true);
        },
        treeMoveConfirmDismiss() {
            if (snapshot.treeMoveConfirm !== undefined) publish({ treeMoveConfirm: undefined });
        },
        folderItemPut: itemPut,
        folderItemRemove: itemRemove,
        folderItemRemoveAll(item) {
            for (const folder of snapshot.folders)
                if (folder.items.some((entry) => itemSame(entry, item)))
                    itemRemove(folder.id, item);
        },
        failureDismiss() {
            if (snapshot.failure !== undefined) publish({ failure: undefined });
        },
        editorOpen(target) {
            if (disposed || snapshot.availability !== "available") return;
            if (target.kind === "create") {
                const parent =
                    target.parentId === undefined ? undefined : folderOf(target.parentId);
                if (
                    target.parentId !== undefined &&
                    (parent?.canEdit !== true || !snapshot.nesting)
                )
                    return;
                editorSet({
                    target,
                    name: "",
                    mark: { kind: "none" },
                    // A subfolder is shown with its tree's audience, which it takes.
                    audience: parent?.audience ?? { kind: "private" },
                });
                return;
            }
            const folder = folderOf(target.folderId);
            if (!markChangeable(folder) || folder === undefined) return;
            editorSet({
                target,
                name: folder.name,
                mark:
                    folder.icon === null
                        ? { kind: "none" }
                        : folder.icon.kind === "glyph"
                          ? { kind: "glyph", glyph: folder.icon.glyph }
                          : folder.icon.kind === "emoji"
                            ? { kind: "emoji", value: folder.icon.value }
                            : { kind: "image", url: folder.icon.url },
                audience: folder.audience,
            });
        },
        editorNameUpdate(name) {
            const editor = snapshot.editor;
            if (editor === undefined || editor.name === name) return;
            editorSet({ ...editor, name });
        },
        editorGlyphUpdate(glyph) {
            const editor = snapshot.editor;
            if (editor === undefined) return;
            const { imageError: _cleared, ...rest } = editor;
            editorSet({
                ...rest,
                mark: glyph === null ? { kind: "none" } : { kind: "glyph", glyph },
            });
        },
        editorEmojiUpdate(emoji) {
            const editor = snapshot.editor;
            if (editor === undefined || emoji === "" || !snapshot.nesting) return;
            const { imageError: _cleared, ...rest } = editor;
            editorSet({ ...rest, mark: { kind: "emoji", value: emoji } });
        },
        editorImageUpdate(image) {
            const editor = snapshot.editor;
            if (editor === undefined) return;
            if (image.size === 0 || image.size > 8 * 1024 * 1024) {
                editorSet({ ...editor, imageError: "Choose a picture no larger than 8 MB." });
                return;
            }
            if (image.type !== "" && !/^image\/(png|jpeg|webp|gif)$/u.test(image.type)) {
                editorSet({ ...editor, imageError: "Choose a PNG, JPEG, WebP or GIF picture." });
                return;
            }
            const { imageError: _cleared, ...rest } = editor;
            editorSet({
                ...rest,
                mark: { kind: "image", url: URL.createObjectURL(image), blob: image },
            });
        },
        editorAudienceUpdate(audience) {
            const editor = snapshot.editor;
            if (editor === undefined) return;
            editorSet({ ...editor, audience });
        },
        editorSave() {
            const editor = snapshot.editor;
            if (editor === undefined || editor.imageError !== undefined) return;
            const name = editor.name.trim();
            if (name === "" || [...name].length > HAPPY_AGENT_FOLDER_NAME_MAX) return;
            // A chosen-members audience needs someone in it besides nobody.
            if (editor.audience.kind === "users" && editor.audience.userIds.length === 0) return;
            const { mark, target } = editor;
            // The picture's URL is the dialog's; the upload sends the file itself.
            editorSet(undefined);
            if (target.kind === "create") {
                const { item, fromFolderId, parentId } = target;
                let made: (taken: boolean) => void = noop;
                const making = new Promise<boolean>((resolve) => (made = resolve));
                // Last among the top-level folders, or among the parent's subfolders.
                const siblings = snapshot.folders.filter(
                    (folder) => folder.parentId === (parentId ?? null),
                );
                create(
                    {
                        name,
                        glyph: mark.kind === "glyph" ? mark.glyph : null,
                        ...(mark.kind === "emoji" ? { emoji: mark.value } : {}),
                        ...(parentId === undefined ? { audience: editor.audience } : { parentId }),
                        afterFolderId: siblings.at(-1)?.id ?? null,
                        ...(item === undefined ? {} : { items: [item] }),
                        ...(mark.kind === "image" && mark.blob ? { image: mark.blob } : {}),
                    },
                    made,
                );
                // A move into a new folder leaves the old one in its place in
                // line, right after the making, so a later move the reader
                // makes lands after it; but only once the new folder is made:
                // refused, the item comes back where it was.
                if (item !== undefined && fromFolderId !== undefined)
                    itemRemove(fromFolderId, item, making);
                return;
            }
            const folder = folderOf(target.folderId);
            if (folder === undefined) return;
            if (folder.name !== name) store.folderRename(folder.id, name);
            if (mark.kind === "image") {
                if (mark.blob) imageUpload(folder.id, mark.blob);
            } else if (mark.kind === "glyph") {
                const held = folder.icon?.kind === "glyph" ? folder.icon.glyph : undefined;
                if (held?.family !== mark.glyph.family || held.name !== mark.glyph.name)
                    store.folderGlyphUpdate(folder.id, mark.glyph);
            } else if (mark.kind === "emoji") {
                if (folder.icon?.kind !== "emoji" || folder.icon.value !== mark.value)
                    store.folderEmojiUpdate(folder.id, mark.value);
            } else if (folder.icon !== null) store.folderGlyphUpdate(folder.id, null);
            if (folder.parentId === null && !audienceSame(folder.audience, editor.audience))
                store.folderAudienceUpdate(folder.id, editor.audience);
        },
        editorClose() {
            if (snapshot.editor !== undefined) editorSet(undefined);
        },
        [Symbol.dispose]() {
            disposed = true;
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
    return store;
}
