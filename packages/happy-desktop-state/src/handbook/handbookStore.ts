import { createStore } from "zustand/vanilla";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { requestRetriable } from "../utils/requestRetriable.js";
import { happyAgentHandbookDraftStoreCreate } from "./handbookDraftStore.js";
import { happyAgentHandbookHistoryStoreCreate } from "./handbookHistoryStore.js";
import {
    handbookBudgetText,
    handbookFolderPath,
    handbookFolderRead,
    handbookItemRead,
    handbookPath,
    handbookRefusalCode,
    handbookStatus,
    handbookWriteError,
    listOf,
    recordOf,
} from "./handbookRead.js";
import {
    HAPPY_AGENT_HANDBOOK_FOLDER_DEPTH_MAX,
    type HappyAgentHandbookAccess,
    type HappyAgentHandbookDraftStore,
    type HappyAgentHandbookFolder,
    type HappyAgentHandbookFolderEdit,
    type HappyAgentHandbookFolderId,
    type HappyAgentHandbookMove,
    type HappyAgentHandbookHistoryStore,
    type HappyAgentHandbookItem,
    type HappyAgentHandbookItemId,
    type HappyAgentHandbookMetadataEdit,
    type HappyAgentHandbookSnapshot,
    type HappyAgentHandbookStore,
    happyAgentHandbookAccessOf,
    happyAgentHandbookEditable,
    happyAgentHandbookPrivateRoot,
    happyAgentHandbookRemovable,
    happyAgentHandbookSecurityHeld,
    happyAgentHandbookSecurityLocked,
} from "./handbookTypes.js";
import { t } from "happy-desktop-i18n";

const HANDBOOK_EVENTS = [
    "handbook.created",
    "handbook.updated",
    "handbook.applied",
    "handbook.removed",
    "handbook.folder.created",
    "handbook.folder.updated",
    "handbook.folder.deleted",
] as const;

/** How long typing in a title or description rests before it is sent. */
const METADATA_SETTLE_MS = 600;
const EDITS_NONE: ReadonlyMap<HappyAgentHandbookItemId, HappyAgentHandbookMetadataEdit> = new Map();

export interface HappyAgentHandbookStoreDeps {
    readonly request: HappyCloudRequest;
    /** Where `handbook.*` events and live draft frames arrive. */
    readonly sync: HappyAgentSync;
    /** Whether the server's health says `capabilities.handbookSecurity`; asked on every read. */
    readonly securityPages?: () => boolean;
    readonly now?: () => number;
}

/** The metadata fields a PATCH sends, each only when it differs from the item. */
type MetadataFields = {
    title?: string;
    description?: string;
    alwaysInContext?: boolean;
    security?: boolean;
};

/** One PATCH being sent, kept whole so a retry repeats it under the same mutation ID. */
interface MetadataSending {
    readonly mutationId: string;
    readonly fields: MetadataFields;
}

function itemOrder(
    left: HappyAgentHandbookItem | HappyAgentHandbookFolder,
    right: HappyAgentHandbookItem | HappyAgentHandbookFolder,
): number {
    // The server compares `order` bytewise; so does this, not by locale.
    if (left.order !== right.order) return left.order < right.order ? -1 : 1;
    return left.createdAt - right.createdAt;
}

/** What a folder write's refusal means, in words its dialog or the page can show. */
function folderRefusal(error: unknown, name?: string): UserError {
    switch (handbookRefusalCode(error)) {
        case "conflict":
            return new UserError(
                name === undefined
                    ? t().desktop.handbook.folderExistsUnnamed
                    : t().desktop.handbook.folderExists({ name }),
                "conflict",
                error,
            );
        case "not_empty":
            return new UserError(
                "Only an empty folder can be deleted. Move its pages and folders out first; removed pages still count.",
                "not_empty",
                error,
            );
        case "crosses_privacy":
            return CROSSES_PRIVACY(error);
        case "private_root":
            return PRIVATE_ROOT(error);
        case "private_security":
            return PRIVATE_SECURITY(error);
    }
    switch (handbookStatus(error)) {
        case 400:
            if (name?.includes("/"))
                return new UserError(t().desktop.handbook.folderNameSlash, "invalid", error);
            return new UserError(
                t().desktop.handbook.folderDepth({
                    depth: String(HAPPY_AGENT_HANDBOOK_FOLDER_DEPTH_MAX),
                }),
                "invalid",
                error,
            );
        case 404:
            return new UserError(t().desktop.handbook.folderGone, "not_found", error);
    }
    return happyAgentUserError(error);
}

const PRIVATE_SECURITY = (error?: unknown): UserError =>
    new UserError(t().desktop.handbook.privateSecurity, "private_security", error);

const SECURITY_REMOVE_OWNER = (error?: unknown): UserError =>
    new UserError(t().desktop.handbook.securityRemoveOwner, "forbidden", error);

/** What a metadata change's refusal means, in words the editor can show. */
function metadataRefusal(error: unknown, fields: MetadataFields): UserError {
    if (handbookRefusalCode(error) === "private_security") return PRIVATE_SECURITY(error);
    if (handbookStatus(error) === 403 && fields.security !== undefined)
        return new UserError(t().desktop.handbook.securityToggleOwner, "forbidden", error);
    return handbookWriteError(error);
}

const CROSSES_PRIVACY = (error?: unknown): UserError =>
    new UserError(t().desktop.handbook.crossesPrivacy, "crosses_privacy", error);

const PRIVATE_ROOT = (error?: unknown): UserError =>
    new UserError(t().desktop.handbook.privateRoot, "private_root", error);

/**
 * Why agents do not follow the item's latest text yet, in words the page can
 * show; undefined when nothing stopped it or the reason has none here.
 */
export function happyAgentHandbookPublishErrorText(
    item: HappyAgentHandbookItem,
): string | undefined {
    return item.publishError === null ? undefined : handbookBudgetText(item.publishError);
}

/**
 * The team's handbook on one Happy Cloud server.
 *
 * The first subscriber reads the list and what the reader may do; every
 * `handbook.*` event, and every reconnect, reads the list again. A title,
 * description or flag the reader changes shows at once as an edit, is sent
 * once typing rests, and is repeated under its mutation ID until the server
 * has it. Every write takes effect on its own: the server publishes it.
 */
export function happyAgentHandbookStoreCreate(
    deps: HappyAgentHandbookStoreDeps,
): HappyAgentHandbookStore {
    const idCreate = cuid2Create(deps.now ?? Date.now);
    const store = createStore<HappyAgentHandbookSnapshot>()(() => ({
        status: "loading",
        folders: [],
        items: [],
        search: "",
        access: { edit: false, organize: false, apply: false, security: false },
        securityPages: deps.securityPages?.() ?? false,
        edits: EDITS_NONE,
        historyOpen: false,
    }));
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let follow: AbortController | undefined;
    const drafts = new Map<HappyAgentHandbookItemId, HappyAgentHandbookDraftStore>();
    const histories = new Map<HappyAgentHandbookItemId, HappyAgentHandbookHistoryStore>();
    const metadataTimers = new Map<HappyAgentHandbookItemId, ReturnType<typeof setTimeout>>();
    const metadataSending = new Map<HappyAgentHandbookItemId, MetadataSending>();

    /** The last create that failed without an answer, for the same one asked for again. */
    let createUnanswered:
        | {
              readonly title: string;
              readonly folderId: HappyAgentHandbookFolderId | null;
              readonly id: HappyAgentHandbookItemId;
              readonly mutationId: string;
          }
        | undefined;
    /** The folder write and the move being tried, kept the same way. */
    let folderMutationId: string | undefined;
    let folderCreateId: HappyAgentHandbookFolderId | undefined;
    let moveMutationId: string | undefined;
    /**
     * Where each removed item lives. The page never shows them, but a folder
     * holding one is not empty, so deleting the folder moves them to the root.
     */
    let removedFolders: ReadonlyMap<HappyAgentHandbookItemId, HappyAgentHandbookFolderId> =
        new Map();

    const itemOf = (itemId: string): HappyAgentHandbookItem | undefined =>
        store.getState().items.find((item) => item.id === itemId);

    /** What the reader may do with one item: everything when it is private, and theirs. */
    const itemAccess = (item: HappyAgentHandbookItem | undefined) =>
        happyAgentHandbookAccessOf(store.getState().access, item);

    const itemReplace = (item: HappyAgentHandbookItem): void => {
        const current = store.getState().items;
        const next = current.some((entry) => entry.id === item.id)
            ? current.map((entry) => (entry.id === item.id ? item : entry))
            : [...current, item];
        store.setState({ items: referencesPreserve(current, [...next].sort(itemOrder)) }, false);
    };

    // ---- Reading ---------------------------------------------------------

    const listRead = async (): Promise<{
        folders: HappyAgentHandbookFolder[];
        items: HappyAgentHandbookItem[];
        access: HappyAgentHandbookAccess;
    }> => {
        // One answer holds the whole handbook. Its `cursor` is the journal position the
        // list was read at, not a next page.
        const answer = recordOf(await deps.request("GET", "v0/handbook"));
        const folders: HappyAgentHandbookFolder[] = [];
        const items: HappyAgentHandbookItem[] = [];
        const removed = new Map<HappyAgentHandbookItemId, HappyAgentHandbookFolderId>();
        for (const entry of listOf(answer?.folders)) {
            const folder = handbookFolderRead(entry);
            if (folder) folders.push(folder);
        }
        for (const entry of listOf(answer?.items)) {
            const read = handbookItemRead(entry);
            // A removed item is history only; the page lists what agents can be given.
            if (read && !read.removed) items.push(read.item);
            else if (read && read.item.folderId !== null)
                removed.set(read.item.id, read.item.folderId);
        }
        removedFolders = removed;
        // What the handbook's policies let the reader do in the team's tree.
        const rights = recordOf(answer?.access);
        return {
            folders: folders.sort(itemOrder),
            items: items.sort(itemOrder),
            access: {
                edit: rights?.edit === true,
                organize: rights?.organize === true,
                apply: rights?.apply === true,
                security: rights?.security === true,
            },
        };
    };

    const read = async (): Promise<void> => {
        const { folders, items, access: read } = await listRead();
        if (disposed) return;
        const current = store.getState();
        const access =
            current.access.edit === read.edit &&
            current.access.organize === read.organize &&
            current.access.apply === read.apply &&
            current.access.security === read.security
                ? current.access
                : read;
        const { error: _cleared, ...rest } = current;
        store.setState(
            {
                ...rest,
                status: "ready",
                folders: referencesPreserve(current.folders, folders),
                items: referencesPreserve(current.items, items),
                access,
                securityPages: deps.securityPages?.() ?? false,
            },
            true,
        );
        editsSettle();
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        // A change heard during a read may have landed after the server answered it.
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        void read()
            .catch((error: unknown) => {
                if (!disposed)
                    store.setState({ status: "ready", error: happyAgentUserError(error) }, false);
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    }

    const followStart = (): void => {
        if (follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: [...HANDBOOK_EVENTS],
            })) {
                if (input.kind === "error") continue;
                load();
            }
        })().catch(() => undefined);
    };

    const followStop = (): void => {
        follow?.abort();
        follow = undefined;
    };

    // ---- Metadata --------------------------------------------------------

    const editSet = (
        itemId: HappyAgentHandbookItemId,
        edit: HappyAgentHandbookMetadataEdit | undefined,
    ): void => {
        const edits = new Map(store.getState().edits);
        if (edit === undefined) edits.delete(itemId);
        else edits.set(itemId, edit);
        store.setState({ edits: edits.size === 0 ? EDITS_NONE : edits }, false);
    };

    /** The typed fields that still differ from what the server holds. */
    const fieldsOf = (itemId: HappyAgentHandbookItemId): MetadataFields => {
        const edit = store.getState().edits.get(itemId);
        const item = itemOf(itemId);
        if (!edit || !item) return {};
        const fields: MetadataFields = {};
        if (edit.title !== undefined && edit.title !== item.title) fields.title = edit.title;
        if (edit.description !== undefined && edit.description !== item.description)
            fields.description = edit.description;
        if (edit.alwaysInContext !== undefined && edit.alwaysInContext !== item.alwaysInContext)
            fields.alwaysInContext = edit.alwaysInContext;
        if (edit.security !== undefined && edit.security !== item.security)
            fields.security = edit.security;
        return fields;
    };

    /** Drops typed values the server now holds, once nothing is on its way for them. */
    const editsSettle = (): void => {
        for (const [itemId, edit] of store.getState().edits) {
            if (edit.saving || edit.error || metadataTimers.has(itemId)) continue;
            if (Object.keys(fieldsOf(itemId)).length === 0) editSet(itemId, undefined);
        }
    };

    const metadataSchedule = (itemId: HappyAgentHandbookItemId, delay: number): void => {
        const timer = metadataTimers.get(itemId);
        if (timer) clearTimeout(timer);
        metadataTimers.set(
            itemId,
            setTimeout(() => {
                metadataTimers.delete(itemId);
                void metadataSend(itemId);
            }, delay),
        );
    };

    const metadataSend = async (itemId: HappyAgentHandbookItemId): Promise<void> => {
        if (disposed || metadataSending.has(itemId)) return;
        const fields = fieldsOf(itemId);
        if (Object.keys(fields).length === 0) {
            const edit = store.getState().edits.get(itemId);
            if (edit && !edit.error) editSet(itemId, undefined);
            return;
        }
        const sending: MetadataSending = { mutationId: idCreate(), fields };
        metadataSending.set(itemId, sending);
        const markSaving = (saving: boolean, error?: UserError): void => {
            const edit = store.getState().edits.get(itemId);
            if (!edit) return;
            const { error: _cleared, ...rest } = edit;
            editSet(itemId, { ...rest, saving, ...(error === undefined ? {} : { error }) });
        };
        markSaving(true);
        let delay = 1_000;
        try {
            while (!disposed) {
                try {
                    const answer = await deps.request("PATCH", handbookPath(itemId), {
                        ...sending.fields,
                        mutationId: sending.mutationId,
                    });
                    const item = handbookItemRead(recordOf(answer)?.item);
                    if (disposed) return;
                    if (item && !item.removed) itemReplace(item.item);
                    // What was sent is held now; anything typed since is not.
                    const edit = store.getState().edits.get(itemId);
                    if (edit) {
                        const rest: HappyAgentHandbookMetadataEdit = {
                            saving: false,
                            ...(edit.title !== undefined && edit.title !== sending.fields.title
                                ? { title: edit.title }
                                : {}),
                            ...(edit.description !== undefined &&
                            edit.description !== sending.fields.description
                                ? { description: edit.description }
                                : {}),
                            ...(edit.alwaysInContext !== undefined &&
                            edit.alwaysInContext !== sending.fields.alwaysInContext
                                ? { alwaysInContext: edit.alwaysInContext }
                                : {}),
                            ...(edit.security !== undefined &&
                            edit.security !== sending.fields.security
                                ? { security: edit.security }
                                : {}),
                        };
                        editSet(itemId, rest);
                    }
                    return;
                } catch (error) {
                    if (disposed) return;
                    if (handbookStatus(error) !== undefined) {
                        markSaving(false, metadataRefusal(error, sending.fields));
                        return;
                    }
                    // Never answered: the same change, under the same mutation ID.
                    await new Promise<void>((resolve) => setTimeout(resolve, delay));
                    delay = Math.min(delay * 2, 10_000);
                }
            }
        } finally {
            metadataSending.delete(itemId);
            if (!disposed) {
                const edit = store.getState().edits.get(itemId);
                if (edit && !edit.error && Object.keys(fieldsOf(itemId)).length > 0)
                    metadataSchedule(itemId, 0);
                else editsSettle();
            }
        }
    };

    const metadataUpdate = (
        itemId: HappyAgentHandbookItemId,
        change: MetadataFields,
        delay: number,
    ): void => {
        const state = store.getState();
        const item = itemOf(itemId);
        if (disposed || !item || !happyAgentHandbookEditable(state.access, item)) return;
        const edit = state.edits.get(itemId);
        const { error: _cleared, ...rest } = edit ?? { saving: false };
        editSet(itemId, { ...rest, ...change });
        metadataSchedule(itemId, delay);
    };

    // ---- Folders and failures --------------------------------------------

    /** Sets or clears one optional field of the snapshot, leaving no `undefined` key behind. */
    const optionalSet = <Key extends "failure" | "folderEdit" | "move">(
        key: Key,
        value: HappyAgentHandbookSnapshot[Key],
    ): void => {
        if (disposed) return;
        const state = store.getState();
        if (value === undefined) {
            if (state[key] === undefined) return;
            const rest = { ...state };
            delete rest[key];
            store.setState(rest, true);
        } else store.setState({ [key]: value }, false);
    };

    /** Records why a page or folder action did not happen, and hands the error back. */
    const failureSet = (failure: UserError | undefined): UserError | undefined => {
        optionalSet("failure", failure);
        return failure;
    };
    const folderEditSet = (edit: HappyAgentHandbookFolderEdit | undefined): void =>
        optionalSet("folderEdit", edit);
    const moveSet = (move: HappyAgentHandbookMove | undefined): void => optionalSet("move", move);

    const folderOf = (folderId: string): HappyAgentHandbookFolder | undefined =>
        store.getState().folders.find((folder) => folder.id === folderId);

    /** What the reader may do inside a folder, or in the root (`null`), which is the team's. */
    const folderAccess = (folderId: HappyAgentHandbookFolderId | null) =>
        happyAgentHandbookAccessOf(
            store.getState().access,
            folderId === null ? null : folderOf(folderId),
        );

    /** Whether moving into a folder, or the root (`null`), lands in the private tree. */
    const folderAccessPrivate = (folderId: HappyAgentHandbookFolderId | null): boolean =>
        folderId !== null && folderOf(folderId)?.private === true;

    /** Whether a folder or item is in the reader's private tree. */
    const targetPrivate = (target: HappyAgentHandbookMove["target"]): boolean | undefined =>
        target.kind === "item"
            ? itemOf(target.itemId)?.private
            : folderOf(target.folderId)?.private;

    /** How deep a folder sits: a top-level folder is 1. */
    const folderDepth = (folderId: HappyAgentHandbookFolderId): number => {
        let depth = 0;
        let current = folderOf(folderId);
        while (current && depth <= HAPPY_AGENT_HANDBOOK_FOLDER_DEPTH_MAX) {
            depth += 1;
            current = current.parentId === null ? undefined : folderOf(current.parentId);
        }
        return depth;
    };

    const folderReplace = (folder: HappyAgentHandbookFolder): void => {
        const current = store.getState().folders;
        const next = current.some((entry) => entry.id === folder.id)
            ? current.map((entry) => (entry.id === folder.id ? folder : entry))
            : [...current, folder];
        store.setState({ folders: referencesPreserve(current, [...next].sort(itemOrder)) }, false);
    };

    // ---- Public ----------------------------------------------------------

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                followStart();
                load();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) followStop();
            };
        },
        async itemCreate(title, folderId) {
            if (disposed) throw new UserError(t().desktop.handbook.closed);
            if (!folderAccess(folderId).edit)
                return Promise.reject(
                    failureSet(new UserError(t().desktop.handbook.cantAdd, "forbidden")),
                );
            failureSet(undefined);
            // The same page asked for again after a create nobody answered is that
            // one, which the server may have made already.
            const create =
                createUnanswered?.title === title && createUnanswered.folderId === folderId
                    ? createUnanswered
                    : {
                          title,
                          folderId,
                          id: idCreate() as HappyAgentHandbookItemId,
                          mutationId: idCreate(),
                      };
            createUnanswered = undefined;
            const id = create.id;
            let answer: unknown;
            try {
                answer = await deps.request("POST", "v0/handbook", {
                    id,
                    title,
                    ...(folderId === null ? {} : { folderId }),
                    mutationId: create.mutationId,
                });
            } catch (error) {
                if (requestRetriable(handbookStatus(error))) createUnanswered = create;
                throw failureSet(
                    handbookStatus(error) === 404
                        ? folderRefusal(error)
                        : handbookWriteError(error),
                );
            }
            const created = handbookItemRead(recordOf(answer)?.item);
            if (created && !disposed) itemReplace(created.item);
            load();
            return created?.item.id ?? id;
        },
        titleUpdate(itemId, value) {
            metadataUpdate(itemId, { title: value }, METADATA_SETTLE_MS);
        },
        descriptionUpdate(itemId, value) {
            metadataUpdate(itemId, { description: value }, METADATA_SETTLE_MS);
        },
        alwaysInContextUpdate(itemId, value) {
            metadataUpdate(itemId, { alwaysInContext: value }, 0);
        },
        securityUpdate(itemId, value) {
            const item = itemOf(itemId);
            const state = store.getState();
            if (
                !item ||
                !state.securityPages ||
                happyAgentHandbookSecurityLocked(state.access, item) !== undefined
            )
                return;
            metadataUpdate(itemId, { security: value }, 0);
        },
        async itemRemove(itemId) {
            if (disposed) return false;
            const item = itemOf(itemId);
            if (!itemAccess(item).apply) {
                failureSet(new UserError(t().desktop.handbook.cantRemove, "forbidden"));
                return false;
            }
            const security = item !== undefined && happyAgentHandbookSecurityHeld(item);
            if (item && !happyAgentHandbookRemovable(store.getState().access, item)) {
                failureSet(SECURITY_REMOVE_OWNER());
                return false;
            }
            failureSet(undefined);
            try {
                await deps.request("POST", handbookPath(itemId, "/remove"), {
                    mutationId: idCreate(),
                });
            } catch (error) {
                failureSet(
                    security && handbookStatus(error) === 403
                        ? SECURITY_REMOVE_OWNER(error)
                        : happyAgentUserError(error),
                );
                return false;
            }
            if (disposed) return true;
            const current = store.getState().items;
            store.setState({ items: current.filter((item) => item.id !== itemId) }, false);
            load();
            return true;
        },
        failureDismiss() {
            failureSet(undefined);
        },
        searchUpdate(value) {
            if (!disposed && store.getState().search !== value)
                store.setState({ search: value }, false);
        },
        folderCreateOpen(parentId) {
            const state = store.getState();
            if (disposed || !folderAccess(parentId).organize || state.folderEdit?.saving) return;
            if (parentId !== null && folderDepth(parentId) >= HAPPY_AGENT_HANDBOOK_FOLDER_DEPTH_MAX)
                return;
            folderMutationId = undefined;
            folderCreateId = undefined;
            folderEditSet({
                target: { kind: "create", parentId },
                name: "",
                icon: null,
                saving: false,
            });
        },
        folderEditOpen(folderId) {
            const state = store.getState();
            const folder = folderOf(folderId);
            if (
                disposed ||
                !folder ||
                happyAgentHandbookPrivateRoot(folder) ||
                !folderAccess(folderId).organize ||
                state.folderEdit?.saving
            )
                return;
            folderMutationId = undefined;
            folderEditSet({
                target: { kind: "edit", folderId },
                name: folder.name,
                icon: folder.icon,
                saving: false,
            });
        },
        folderNameUpdate(value) {
            const edit = store.getState().folderEdit;
            if (!edit || edit.saving || edit.name === value) return;
            const { error: _cleared, ...rest } = edit;
            folderEditSet({ ...rest, name: value });
        },
        folderIconUpdate(value) {
            const edit = store.getState().folderEdit;
            if (!edit || edit.saving || edit.icon === value) return;
            const { error: _cleared, ...rest } = edit;
            folderEditSet({ ...rest, icon: value });
        },
        folderSubmit() {
            const edit = store.getState().folderEdit;
            if (disposed || !edit || edit.saving) return;
            const name = edit.name.trim();
            if (name.length === 0) return;
            // A path names a page by its folders, separated by "/".
            if (name.includes("/")) {
                folderEditSet({
                    ...edit,
                    error: new UserError(t().desktop.handbook.folderNameSlash, "invalid"),
                });
                return;
            }
            folderMutationId ??= idCreate();
            const mutationId = folderMutationId;
            const target = edit.target;
            const topLevel =
                target.kind === "create"
                    ? target.parentId === null
                    : folderOf(target.folderId)?.parentId === null;
            const { error: _cleared, ...rest } = edit;
            folderEditSet({ ...rest, saving: true });
            let request: Promise<unknown>;
            if (target.kind === "create") {
                folderCreateId ??= idCreate() as HappyAgentHandbookFolderId;
                request = deps.request("POST", handbookFolderPath(), {
                    id: folderCreateId,
                    ...(target.parentId === null ? {} : { parentId: target.parentId }),
                    name,
                    ...(topLevel && edit.icon !== null ? { icon: edit.icon } : {}),
                    mutationId,
                });
            } else {
                const folder = folderOf(target.folderId);
                request = deps.request("PATCH", handbookFolderPath(target.folderId), {
                    ...(folder?.name === name ? {} : { name }),
                    ...(topLevel && folder?.icon !== edit.icon ? { icon: edit.icon } : {}),
                    mutationId,
                });
            }
            void request.then(
                (answer) => {
                    if (disposed || store.getState().folderEdit?.target !== target) return;
                    folderMutationId = undefined;
                    folderCreateId = undefined;
                    const folder = handbookFolderRead(recordOf(answer)?.folder);
                    if (folder) folderReplace(folder);
                    folderEditSet(undefined);
                    load();
                },
                (error: unknown) => {
                    if (disposed) return;
                    if (handbookStatus(error) !== undefined) {
                        folderMutationId = undefined;
                        folderCreateId = undefined;
                    }
                    const current = store.getState().folderEdit;
                    if (current?.target !== target) return;
                    folderEditSet({ ...current, saving: false, error: folderRefusal(error, name) });
                },
            );
        },
        folderEditClose() {
            const edit = store.getState().folderEdit;
            if (!edit || edit.saving) return;
            folderMutationId = undefined;
            folderCreateId = undefined;
            folderEditSet(undefined);
        },
        folderDelete(folderId) {
            if (disposed) return;
            const folder = folderOf(folderId);
            if (folder && happyAgentHandbookPrivateRoot(folder)) {
                failureSet(PRIVATE_ROOT());
                return;
            }
            if (!folderAccess(folderId).organize) {
                failureSet(new UserError(t().desktop.handbook.cantChange, "forbidden"));
                return;
            }
            failureSet(undefined);
            const removed = [...removedFolders].filter(([, inside]) => inside === folderId);
            void (async () => {
                for (const [itemId] of removed)
                    await deps.request("PATCH", handbookPath(itemId), {
                        folderId: null,
                        mutationId: idCreate(),
                    });
                return deps.request(
                    "DELETE",
                    `${handbookFolderPath(folderId)}?mutationId=${encodeURIComponent(idCreate())}`,
                );
            })().then(
                () => {
                    if (disposed) return;
                    const current = store.getState().folders;
                    store.setState(
                        { folders: current.filter((folder) => folder.id !== folderId) },
                        false,
                    );
                    load();
                },
                (error: unknown) => {
                    failureSet(folderRefusal(error));
                },
            );
        },
        moveOpen(target) {
            const state = store.getState();
            if (disposed || state.move?.moving !== undefined) return;
            if (target.kind === "item") {
                if (!itemAccess(itemOf(target.itemId)).organize) return;
            } else {
                const folder = folderOf(target.folderId);
                if (!folder || happyAgentHandbookPrivateRoot(folder)) return;
                if (!happyAgentHandbookAccessOf(state.access, folder).organize) return;
            }
            moveMutationId = undefined;
            moveSet({ target });
        },
        moveSubmit(folderId) {
            const move = store.getState().move;
            if (disposed || !move || move.moving !== undefined) return;
            const target = move.target;
            // Pages and folders never cross between the private tree and the team's.
            if (targetPrivate(target) !== folderAccessPrivate(folderId)) {
                moveSet({ target, error: CROSSES_PRIVACY() });
                return;
            }
            moveMutationId ??= idCreate();
            const mutationId = moveMutationId;
            moveSet({ target, moving: folderId });
            const request =
                target.kind === "item"
                    ? deps.request("PATCH", handbookPath(target.itemId), { folderId, mutationId })
                    : deps.request("PATCH", handbookFolderPath(target.folderId), {
                          parentId: folderId,
                          mutationId,
                      });
            void request.then(
                (answer) => {
                    if (disposed || store.getState().move?.target !== target) return;
                    moveMutationId = undefined;
                    const record = recordOf(answer);
                    const item = handbookItemRead(record?.item);
                    if (item && !item.removed) itemReplace(item.item);
                    const folder = handbookFolderRead(record?.folder);
                    if (folder) folderReplace(folder);
                    moveSet(undefined);
                    load();
                },
                (error: unknown) => {
                    if (disposed || store.getState().move?.target !== target) return;
                    if (handbookStatus(error) !== undefined) moveMutationId = undefined;
                    moveSet({ target, error: folderRefusal(error) });
                },
            );
        },
        moveClose() {
            const move = store.getState().move;
            if (!move || move.moving !== undefined) return;
            moveMutationId = undefined;
            moveSet(undefined);
        },
        historyToggle() {
            if (!disposed) store.setState({ historyOpen: !store.getState().historyOpen }, false);
        },
        draft(itemId) {
            let draft = drafts.get(itemId);
            if (draft === undefined) {
                draft = happyAgentHandbookDraftStoreCreate({
                    request: deps.request,
                    sync: deps.sync,
                    itemId,
                    ...(deps.now === undefined ? {} : { now: deps.now }),
                });
                if (!disposed) drafts.set(itemId, draft);
            }
            return draft;
        },
        history(itemId) {
            let history = histories.get(itemId);
            if (history === undefined) {
                history = happyAgentHandbookHistoryStoreCreate({
                    request: deps.request,
                    sync: deps.sync,
                    itemId,
                    ...(deps.now === undefined ? {} : { now: deps.now }),
                });
                if (!disposed) histories.set(itemId, history);
            }
            return history;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            followStop();
            for (const timer of metadataTimers.values()) clearTimeout(timer);
            metadataTimers.clear();
            for (const draft of drafts.values()) draft[Symbol.dispose]();
            drafts.clear();
            for (const history of histories.values()) history[Symbol.dispose]();
            histories.clear();
            listeners.clear();
        },
    };
}
