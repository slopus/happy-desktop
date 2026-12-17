import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import {
    happyAgentTaskPinGlyphRead,
    happyAgentTaskPinGlyphWire,
} from "../happyAgent/happyAgentTaskPins.js";
import type {
    HappyAgentFolder,
    HappyAgentFolderAudience,
    HappyAgentFolderGlyph,
    HappyAgentFolderIcon,
    HappyAgentFolderId,
    HappyAgentFolderItemKind,
    HappyAgentFolderItemRef,
} from "./folderTypes.js";

/*
 * Happy Cloud's folders (docs/sidebar-folders-mentions-presence.md, 1) are
 * not in the protocol package, so they are read whole here, at the boundary,
 * and carried typed from here on. A folder that is not the documented shape
 * is left out rather than guessed at.
 */

/** A folder as the server last stated it: what the reader sees, and what to read it again by. */
export interface HappyAgentFolderHeld extends Omit<HappyAgentFolder, "ownedByReader"> {
    /** Opaque; moves with every change to the folder or its items. */
    readonly version: string;
    /** Its tree's structure version, a decimal counter as `version` is (1.11). */
    readonly treeVersion: string;
    /** The listing cut its items short; the folder's own read carries them all. */
    readonly truncated: boolean;
}

const ITEM_KINDS: ReadonlySet<string> = new Set<HappyAgentFolderItemKind>([
    "task",
    "bot",
    "automaton",
    "channel",
    "space",
]);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function iconRead(
    endpoint: string,
    folderId: string,
    value: unknown,
): HappyAgentFolderIcon | null | undefined {
    if (value === null || value === undefined) return null;
    const icon = recordOf(value);
    if (icon?.kind === "emoji" && typeof icon.value === "string" && icon.value !== "")
        return { kind: "emoji", value: icon.value };
    if (icon?.kind === "glyph" && typeof icon.name === "string") {
        const glyph = happyAgentTaskPinGlyphRead(icon.name);
        // A glyph no client could resolve is no mark; the app draws its own.
        return glyph === undefined ? null : { kind: "glyph", glyph };
    }
    if (
        icon?.kind === "image" &&
        typeof icon.digest === "string" &&
        typeof icon.thumbhash === "string"
    )
        return {
            kind: "image",
            url: `${endpoint}/v0/folders/${encodeURIComponent(folderId)}/image?v=${encodeURIComponent(icon.digest)}`,
            thumbhash: icon.thumbhash,
        };
    return undefined;
}

function audienceRead(value: unknown): HappyAgentFolderAudience | undefined {
    const audience = recordOf(value);
    if (audience?.kind === "private" || audience?.kind === "everyone")
        return { kind: audience.kind };
    if (
        audience?.kind === "users" &&
        Array.isArray(audience.userIds) &&
        audience.userIds.every((id) => typeof id === "string")
    )
        return { kind: "users", userIds: audience.userIds as string[] };
    return undefined;
}

function itemRead(value: unknown): HappyAgentFolderItemRef | undefined {
    const item = recordOf(value);
    return typeof item?.kind === "string" &&
        ITEM_KINDS.has(item.kind) &&
        typeof item.id === "string"
        ? { kind: item.kind as HappyAgentFolderItemKind, id: item.id }
        : undefined;
}

/** One folder from the wire, or undefined for anything that is not one. */
export function happyAgentFolderRead(
    endpoint: string,
    value: unknown,
): HappyAgentFolderHeld | undefined {
    const folder = recordOf(value);
    if (
        folder === undefined ||
        typeof folder.id !== "string" ||
        typeof folder.name !== "string" ||
        typeof folder.collapsed !== "boolean" ||
        typeof folder.canManage !== "boolean" ||
        typeof folder.version !== "string" ||
        !(folder.ownerUserId === null || typeof folder.ownerUserId === "string") ||
        !(
            folder.parentId === undefined ||
            folder.parentId === null ||
            typeof folder.parentId === "string"
        ) ||
        !Array.isArray(folder.items)
    )
        return undefined;
    const icon = iconRead(endpoint, folder.id, folder.icon);
    const audience = audienceRead(folder.audience);
    if (icon === undefined || audience === undefined) return undefined;
    // An item of a kind this window does not know is left out, not the folder.
    const items = folder.items.flatMap((entry) => itemRead(entry) ?? []);
    return {
        id: folder.id as HappyAgentFolderId,
        name: folder.name,
        icon,
        // A server without subfolders (1.11) says nothing: every folder is at the top.
        parentId:
            typeof folder.parentId === "string" ? (folder.parentId as HappyAgentFolderId) : null,
        ownerUserId: folder.ownerUserId,
        audience,
        collapsed: folder.collapsed,
        canManage: folder.canManage,
        // Before subfolders, everyone a folder is listed to changed its items.
        canEdit: folder.canEdit !== false,
        items,
        version: folder.version,
        treeVersion: typeof folder.treeVersion === "string" ? folder.treeVersion : "0",
        truncated: folder.truncated === true,
    };
}

export function foldersRead(endpoint: string, value: unknown): readonly HappyAgentFolderHeld[] {
    const folders = recordOf(value)?.folders;
    if (!Array.isArray(folders)) throw new Error("Happy Cloud answered without its folders.");
    return folders.flatMap((entry) => happyAgentFolderRead(endpoint, entry) ?? []);
}

/** What a folder's `PATCH` changes; a field left out stays. */
export interface HappyAgentFolderPatch {
    readonly name?: string;
    /** A glyph or an emoji for its mark, or null to clear it. */
    readonly mark?:
        | { readonly kind: "glyph"; readonly glyph: HappyAgentFolderGlyph }
        | { readonly kind: "emoji"; readonly value: string }
        | null;
    readonly audience?: HappyAgentFolderAudience;
}

/**
 * What a change to a tree's structure answers (1.11): the folder as the
 * reader then sees it (null once deleted), and their whole listing.
 */
export interface HappyAgentFolderTreeAnswer {
    readonly folder: HappyAgentFolderHeld | null;
    readonly folders: readonly HappyAgentFolderHeld[];
}

/** The folder routes, each sent with the mutation ID every attempt of one change shares. */
export interface HappyAgentFoldersApi {
    /** `GET /v0/folders`, in the reader's order; `null` on a server without folders. */
    list(signal: AbortSignal): Promise<readonly HappyAgentFolderHeld[] | null>;
    /** `GET /v0/folders/{id}`; `null` once it is not listed to the reader. */
    one(id: HappyAgentFolderId, signal: AbortSignal): Promise<HappyAgentFolderHeld | null>;
    /** Answers the folder, and the whole listing for one made under a parent. */
    create(
        folder: {
            readonly id: HappyAgentFolderId;
            readonly name: string;
            readonly glyph: HappyAgentFolderGlyph | null;
            readonly emoji?: string;
            readonly audience?: HappyAgentFolderAudience;
            readonly parentId?: HappyAgentFolderId;
            readonly afterFolderId: HappyAgentFolderId | null;
            readonly items: readonly HappyAgentFolderItemRef[];
        },
        mutationId: string,
    ): Promise<{
        readonly folder: HappyAgentFolderHeld;
        readonly folders?: readonly HappyAgentFolderHeld[];
    }>;
    /** `POST /v0/folders/{id}/move` (1.11). */
    move(
        id: HappyAgentFolderId,
        parentId: HappyAgentFolderId | null,
        afterFolderId: HappyAgentFolderId | null,
        mutationId: string,
    ): Promise<HappyAgentFolderTreeAnswer>;
    update(
        id: HappyAgentFolderId,
        patch: HappyAgentFolderPatch,
        mutationId: string,
    ): Promise<HappyAgentFolderHeld>;
    /** The reader's own fold and place; answers all their folders. */
    place(
        id: HappyAgentFolderId,
        place: { readonly collapsed?: boolean; readonly afterFolderId?: HappyAgentFolderId | null },
        mutationId: string,
    ): Promise<readonly HappyAgentFolderHeld[]>;
    imageSet(id: HappyAgentFolderId, image: Blob): Promise<HappyAgentFolderHeld>;
    /** A subfolder's deletion answers the listing after it; a top-level one's nothing. */
    delete(id: HappyAgentFolderId): Promise<readonly HappyAgentFolderHeld[] | undefined>;
    itemPut(
        id: HappyAgentFolderId,
        item: HappyAgentFolderItemRef,
        afterItem: HappyAgentFolderItemRef | null,
        fromFolderId: HappyAgentFolderId | undefined,
        mutationId: string,
    ): Promise<HappyAgentFolderHeld>;
    itemRemove(
        id: HappyAgentFolderId,
        item: HappyAgentFolderItemRef,
        mutationId: string,
    ): Promise<HappyAgentFolderHeld>;
}

/** Whether a refusal says the folder is not listed to the reader. */
export function happyAgentFolderMissing(error: unknown): boolean {
    return error instanceof HappyCloudRequestRefusal && error.status === 404;
}

export function happyAgentFoldersApiCreate(
    request: HappyCloudRequest,
    endpoint: string,
): HappyAgentFoldersApi {
    const path = (id: HappyAgentFolderId) => `v0/folders/${encodeURIComponent(id)}`;
    const folderOf = (answer: unknown): HappyAgentFolderHeld => {
        const folder = happyAgentFolderRead(endpoint, recordOf(answer)?.folder);
        if (folder === undefined) throw new Error("Happy Cloud answered without the folder.");
        return folder;
    };
    const wireItem = (item: HappyAgentFolderItemRef) => ({ kind: item.kind, id: item.id });
    return {
        async list(signal) {
            try {
                return foldersRead(
                    endpoint,
                    await request("GET", "v0/folders", undefined, undefined, signal),
                );
            } catch (error) {
                if (happyAgentFolderMissing(error)) return null;
                throw error;
            }
        },
        async one(id, signal) {
            try {
                return folderOf(await request("GET", path(id), undefined, undefined, signal));
            } catch (error) {
                if (happyAgentFolderMissing(error)) return null;
                throw error;
            }
        },
        async create(folder, mutationId) {
            const answer = await request("POST", "v0/folders", {
                id: folder.id,
                name: folder.name,
                ...(folder.emoji !== undefined
                    ? { icon: { kind: "emoji", value: folder.emoji } }
                    : folder.glyph === null
                      ? {}
                      : {
                            icon: {
                                kind: "glyph",
                                name: happyAgentTaskPinGlyphWire(folder.glyph),
                            },
                        }),
                ...(folder.audience === undefined ? {} : { audience: folder.audience }),
                ...(folder.parentId === undefined ? {} : { parentId: folder.parentId }),
                afterFolderId: folder.afterFolderId,
                items: folder.items.map(wireItem),
                mutationId,
            });
            return {
                folder: folderOf(answer),
                ...(Array.isArray(recordOf(answer)?.folders)
                    ? { folders: foldersRead(endpoint, answer) }
                    : {}),
            };
        },
        async move(id, parentId, afterFolderId, mutationId) {
            const answer = await request("POST", `${path(id)}/move`, {
                parentId,
                afterFolderId,
                mutationId,
            });
            const folder = recordOf(answer)?.folder;
            return {
                folder: folder === null ? null : folderOf(answer),
                folders: foldersRead(endpoint, answer),
            };
        },
        async update(id, patch, mutationId) {
            return folderOf(
                await request("PATCH", path(id), {
                    ...(patch.name === undefined ? {} : { name: patch.name }),
                    ...(patch.mark === undefined
                        ? {}
                        : {
                              icon:
                                  patch.mark === null
                                      ? null
                                      : patch.mark.kind === "emoji"
                                        ? { kind: "emoji", value: patch.mark.value }
                                        : {
                                              kind: "glyph",
                                              name: happyAgentTaskPinGlyphWire(patch.mark.glyph),
                                          },
                          }),
                    ...(patch.audience === undefined ? {} : { audience: patch.audience }),
                    mutationId,
                }),
            );
        },
        async place(id, place, mutationId) {
            return foldersRead(
                endpoint,
                await request("PATCH", `${path(id)}/place`, {
                    ...(place.collapsed === undefined ? {} : { collapsed: place.collapsed }),
                    ...(place.afterFolderId === undefined
                        ? {}
                        : { afterFolderId: place.afterFolderId }),
                    mutationId,
                }),
            );
        },
        async imageSet(id, image) {
            return folderOf(await request("PUT", `${path(id)}/image`, image));
        },
        async delete(id) {
            const answer = await request("DELETE", path(id));
            return Array.isArray(recordOf(answer)?.folders)
                ? foldersRead(endpoint, answer)
                : undefined;
        },
        async itemPut(id, item, afterItem, fromFolderId, mutationId) {
            return folderOf(
                await request("POST", `${path(id)}/items`, {
                    item: wireItem(item),
                    afterItem: afterItem === null ? null : wireItem(afterItem),
                    ...(fromFolderId === undefined ? {} : { fromFolderId }),
                    mutationId,
                }),
            );
        },
        async itemRemove(id, item, mutationId) {
            return folderOf(
                await request(
                    "DELETE",
                    `${path(id)}/items/${encodeURIComponent(item.kind)}/${encodeURIComponent(item.id)}`,
                    { mutationId },
                ),
            );
        },
    };
}
