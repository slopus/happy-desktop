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
    handbookComparisonRead,
    handbookFolderPath,
    handbookFolderRead,
    handbookItemRead,
    handbookPath,
    handbookRefusalCode,
    handbookRevisionRead,
    handbookSessionRead,
    handbookStatus,
    listOf,
    recordOf,
} from "./handbookRead.js";
import {
    HAPPY_AGENT_HANDBOOK_FOLDER_DEPTH_MAX,
    HAPPY_AGENT_HANDBOOK_SECURITY_BYTES_MAX,
    type HappyAgentHandbookAccess,
    type HappyAgentHandbookDraftStore,
    type HappyAgentHandbookFolder,
    type HappyAgentHandbookFolderEdit,
    type HappyAgentHandbookFolderId,
    type HappyAgentHandbookMove,
    type HappyAgentHandbookHistoryStore,
    type HappyAgentHandbookItem,
    type HappyAgentHandbookItemId,
    type HappyAgentHandbookMetadataChange,
    type HappyAgentHandbookMetadataEdit,
    type HappyAgentHandbookReview,
    type HappyAgentHandbookReviewItem,
    type HappyAgentHandbookSnapshot,
    type HappyAgentHandbookStore,
    happyAgentHandbookAccessOf,
    happyAgentHandbookApplicable,
    happyAgentHandbookPrivateRoot,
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
/**
 * How often an open review asks who is still writing in its drafts. Typing
 * reaches no journal event, so the sheet polls while it is open.
 */
const REVIEW_POLL_MS = 4_000;
/** A session that ended this recently is someone still writing. */
const EDITING_RECENT_MS = 5 * 60 * 1_000;

const EDITS_NONE: ReadonlyMap<HappyAgentHandbookItemId, HappyAgentHandbookMetadataEdit> = new Map();

export interface HappyAgentHandbookStoreDeps {
    readonly request: HappyCloudRequest;
    /** Where `handbook.*` events and live draft frames arrive. */
    readonly sync: HappyAgentSync;
    /** The reader's own user ID, so their own writing is not "someone still editing". */
    readonly selfUserId?: () => Promise<string | null>;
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

const SECURITY_OWNER = (action: "apply" | "remove", error?: unknown): UserError =>
    new UserError(t().desktop.handbook.securityOwner({ action }), "forbidden", error);

/** What a metadata change's refusal means, in words the editor can show. */
function metadataRefusal(error: unknown, fields: MetadataFields): UserError {
    if (handbookRefusalCode(error) === "private_security") return PRIVATE_SECURITY(error);
    if (handbookStatus(error) === 403 && fields.security !== undefined)
        return new UserError(t().desktop.handbook.securityToggleOwner, "forbidden", error);
    return happyAgentUserError(error);
}

const CROSSES_PRIVACY = (error?: unknown): UserError =>
    new UserError(t().desktop.handbook.crossesPrivacy, "crosses_privacy", error);

const PRIVATE_ROOT = (error?: unknown): UserError =>
    new UserError(t().desktop.handbook.privateRoot, "private_root", error);

/**
 * What an apply refusal means, in words the review can show. With `security`
 * the review holds a security page, which only an owner applies.
 */
function applyRefusal(
    error: unknown,
    titleOf: (itemId: string) => string,
    security: boolean,
): UserError {
    const body =
        error instanceof UserError ? recordOf((error as { body?: unknown }).body) : undefined;
    const itemId = typeof body?.itemId === "string" ? body.itemId : undefined;
    const title = itemId === undefined ? undefined : titleOf(itemId);
    switch (handbookRefusalCode(error)) {
        case "stale":
            return new UserError(
                title === undefined
                    ? t().desktop.handbook.staleItem
                    : t().desktop.handbook.staleNamed({ title }),
                "stale",
                error,
            );
        case "removed":
            return new UserError(
                title === undefined
                    ? t().desktop.handbook.removedItem
                    : t().desktop.handbook.removedNamed({ title }),
                "removed",
                error,
            );
        case "crosses_privacy":
            return new UserError(
                t().desktop.handbook.privateApplySeparately,
                "crosses_privacy",
                error,
            );
        case "handbook_budget": {
            const bytes = typeof body?.bytes === "number" ? body.bytes : undefined;
            const limit = typeof body?.limit === "number" ? body.limit : 262_144;
            const kilobytes = (value: number): string =>
                t().desktop.handbook.kilobytes({ size: String(Math.ceil(value / 1024)) });
            return new UserError(
                bytes === undefined
                    ? t().desktop.handbook.alwaysBudgetUnknown({ limit: kilobytes(limit) })
                    : t().desktop.handbook.alwaysBudget({
                          size: kilobytes(bytes),
                          limit: kilobytes(limit),
                      }),
                "handbook_budget",
                error,
            );
        }
        case "security_budget": {
            const bytes = typeof body?.bytes === "number" ? body.bytes : undefined;
            const limit =
                typeof body?.limit === "number"
                    ? body.limit
                    : HAPPY_AGENT_HANDBOOK_SECURITY_BYTES_MAX;
            const kilobytes = (value: number): string =>
                t().desktop.handbook.kilobytes({ size: String(Math.ceil(value / 1024)) });
            return new UserError(
                bytes === undefined
                    ? t().desktop.handbook.securityBudgetUnknown({ limit: kilobytes(limit) })
                    : t().desktop.handbook.securityBudget({
                          size: kilobytes(bytes),
                          limit: kilobytes(limit),
                      }),
                "security_budget",
                error,
            );
        }
        default:
            if (security && handbookStatus(error) === 403) return SECURITY_OWNER("apply", error);
            return happyAgentUserError(error);
    }
}

/**
 * The team's handbook on one Happy Cloud server.
 *
 * The first subscriber reads the list and what the reader may do; every
 * `handbook.*` event, and every reconnect, reads the list again. Titles,
 * descriptions and "always in context" are draft state: what the reader
 * types shows at once as an edit, is sent once typing rests, and is repeated
 * under its mutation ID until the server has it.
 *
 * The review sheet holds each item at the draft change it showed when it
 * opened. Applying publishes the drafts as of those changes, so what someone
 * writes after the sheet opened stays unapplied, and the sheet says who is
 * still writing.
 */
/** The text of a Markdown document's first level-1 heading. */
function markdownHeadingOf(markdown: string): string | undefined {
    const heading = /^#[ \t]+(.+?)[ \t#]*$/mu.exec(markdown)?.[1]?.trim();
    return heading === undefined || heading === "" ? undefined : heading;
}

export function happyAgentHandbookStoreCreate(
    deps: HappyAgentHandbookStoreDeps,
): HappyAgentHandbookStore {
    const now = deps.now ?? Date.now;
    const idCreate = cuid2Create(now);
    const store = createStore<HappyAgentHandbookSnapshot>()(() => ({
        status: "loading",
        folders: [],
        items: [],
        search: "",
        agentDraftsOnly: false,
        access: { edit: false, apply: false, security: false },
        securityPages: deps.securityPages?.() ?? false,
        viewerId: null,
        edits: EDITS_NONE,
        historyOpen: false,
    }));
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let follow: AbortController | undefined;
    let viewerRead: Promise<string | null> | undefined;
    const drafts = new Map<HappyAgentHandbookItemId, HappyAgentHandbookDraftStore>();
    const histories = new Map<HappyAgentHandbookItemId, HappyAgentHandbookHistoryStore>();
    const metadataTimers = new Map<HappyAgentHandbookItemId, ReturnType<typeof setTimeout>>();
    const metadataSending = new Map<HappyAgentHandbookItemId, MetadataSending>();

    /** Each opened review is its own generation; an answer for an older one is dropped. */
    let reviewGeneration = 0;
    let reviewTimer: ReturnType<typeof setTimeout> | undefined;
    /** The apply being tried, kept so a retry after no answer repeats its mutation ID. */
    let applyMutationId: string | undefined;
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
                apply: rights?.apply === true,
                security: rights?.security === true,
            },
        };
    };

    const read = async (): Promise<void> => {
        viewerRead ??= (deps.selfUserId?.() ?? Promise.resolve(null)).catch(() => null);
        const [{ folders, items, access: read }, viewerId] = await Promise.all([
            listRead(),
            viewerRead,
        ]);
        if (disposed) return;
        const current = store.getState();
        const access =
            current.access.edit === read.edit &&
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
                viewerId,
            },
            true,
        );
        editsSettle();
        reviewFollow();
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
        if (reviewTimer) clearTimeout(reviewTimer);
        reviewTimer = undefined;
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
        if (disposed || !item || !itemAccess(item).edit) return;
        const edit = state.edits.get(itemId);
        const { error: _cleared, ...rest } = edit ?? { saving: false };
        editSet(itemId, { ...rest, ...change });
        metadataSchedule(itemId, delay);
    };

    // ---- Review ----------------------------------------------------------

    const reviewSet = (review: HappyAgentHandbookReview | undefined): void => {
        const state = store.getState();
        if (review === undefined) {
            const { review: _closed, ...rest } = state;
            store.setState(rest, true);
        } else store.setState({ review }, false);
    };

    const reviewItemUpdate = (
        generation: number,
        itemId: HappyAgentHandbookItemId,
        change: (item: HappyAgentHandbookReviewItem) => HappyAgentHandbookReviewItem,
    ): void => {
        const review = store.getState().review;
        if (!review || generation !== reviewGeneration || disposed) return;
        reviewSet({
            ...review,
            items: review.items.map((entry) => (entry.itemId === itemId ? change(entry) : entry)),
        });
    };

    /**
     * The draft change the review holds, then the applied text and the draft as
     * of it, which the sheet compares. Typing reaches no journal event, so the
     * list's `draftSeq` lags the draft while people write; the review asks the
     * server where the draft stands as it opens, and applies exactly what the
     * sheet then shows.
     */
    const comparisonRead = (generation: number, opened: HappyAgentHandbookReviewItem): void => {
        void (async () => {
            const read = handbookItemRead(
                recordOf(await deps.request("GET", handbookPath(opened.itemId)))?.item,
            );
            if (read && !read.removed && !disposed) itemReplace(read.item);
            const entry: HappyAgentHandbookReviewItem = read
                ? { ...opened, baseSeq: read.item.draftSeq, applied: read.item.applied }
                : opened;
            reviewItemUpdate(generation, entry.itemId, (item) => ({
                ...item,
                baseSeq: entry.baseSeq,
                applied: entry.applied,
            }));
            return handbookComparisonRead(
                deps.request,
                entry.itemId,
                entry.applied === null ? { seq: 0 } : { revision: entry.applied.revision },
                { seq: entry.baseSeq },
            );
        })().then(
            (comparison) =>
                reviewItemUpdate(generation, opened.itemId, (item) => ({
                    ...item,
                    comparison: { type: "ready", value: comparison },
                })),
            (error: unknown) =>
                reviewItemUpdate(generation, opened.itemId, (item) => ({
                    ...item,
                    comparison: { type: "error", error: happyAgentUserError(error) },
                })),
        );
    };

    /** The metadata an apply publishes with new values, against the revision agents follow. */
    const metadataRead = (generation: number, entry: HappyAgentHandbookReviewItem): void => {
        const applied = entry.applied;
        if (applied === null) return;
        void deps
            .request("GET", handbookPath(entry.itemId, `/revisions/${String(applied.revision)}`))
            .then((answer) => {
                const revision = handbookRevisionRead(answer);
                const item = itemOf(entry.itemId);
                if (!revision || !item) throw new Error(t().desktop.handbook.revisionUnreadable);
                const changes: HappyAgentHandbookMetadataChange[] = [];
                if (revision.title !== item.title)
                    changes.push({ field: "title", from: revision.title, to: item.title });
                if (revision.description !== item.description)
                    changes.push({
                        field: "description",
                        from: revision.description,
                        to: item.description,
                    });
                if (revision.alwaysInContext !== item.alwaysInContext)
                    changes.push({
                        field: "alwaysInContext",
                        from: revision.alwaysInContext,
                        to: item.alwaysInContext,
                    });
                if (revision.security !== item.security)
                    changes.push({ field: "security", from: revision.security, to: item.security });
                reviewItemUpdate(generation, entry.itemId, (current) => ({
                    ...current,
                    metadata: { type: "ready", value: changes },
                }));
            })
            .catch((error: unknown) =>
                reviewItemUpdate(generation, entry.itemId, (current) => ({
                    ...current,
                    metadata: { type: "error", error: happyAgentUserError(error) },
                })),
            );
    };

    /** Who is still writing in a reviewed draft, from its newest edit session. */
    const editingRead = (generation: number, entry: HappyAgentHandbookReviewItem): void => {
        void deps
            .request("GET", handbookPath(entry.itemId, "/sessions?limit=1"))
            .then((answer) => {
                const session = handbookSessionRead(listOf(recordOf(answer)?.sessions)[0]);
                const viewerId = store.getState().viewerId;
                reviewItemUpdate(generation, entry.itemId, (item) => {
                    const userId = session?.actor.userId ?? null;
                    const past = session !== undefined && session.toSeq > item.baseSeq;
                    const recent =
                        session !== undefined &&
                        userId !== viewerId &&
                        now() - session.endedAt < EDITING_RECENT_MS;
                    const editing = userId !== null && (past || recent) ? [userId] : ([] as const);
                    const changed = item.changedSinceOpened || past;
                    if (
                        changed === item.changedSinceOpened &&
                        editing.length === item.editingUserIds.length &&
                        editing.every((id, index) => item.editingUserIds[index] === id)
                    )
                        return item;
                    return { ...item, editingUserIds: editing, changedSinceOpened: changed };
                });
            })
            .catch(() => undefined);
    };

    const reviewPoll = (generation: number): void => {
        if (reviewTimer) clearTimeout(reviewTimer);
        reviewTimer = undefined;
        if (disposed || listeners.size === 0 || generation !== reviewGeneration) return;
        const review = store.getState().review;
        if (!review) return;
        for (const entry of review.items) editingRead(generation, entry);
        reviewTimer = setTimeout(() => reviewPoll(generation), REVIEW_POLL_MS);
    };

    /** The list moved on: a reviewed draft past its `baseSeq` has changed since the sheet opened. */
    const reviewFollow = (): void => {
        const review = store.getState().review;
        if (!review) return;
        let changed = false;
        const items = review.items.map((entry) => {
            const item = itemOf(entry.itemId);
            if (!item || entry.changedSinceOpened || item.draftSeq <= entry.baseSeq) return entry;
            changed = true;
            return { ...entry, changedSinceOpened: true };
        });
        if (changed) reviewSet({ ...review, items });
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
                if (store.getState().review) reviewPoll(reviewGeneration);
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
                        : happyAgentUserError(error),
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
        itemDiscard(itemId) {
            if (disposed) return;
            if (!itemAccess(itemOf(itemId)).edit) {
                failureSet(new UserError(t().desktop.handbook.cantChange, "forbidden"));
                return;
            }
            failureSet(undefined);
            void deps
                .request("POST", handbookPath(itemId, "/discard"), { mutationId: idCreate() })
                .then(
                    () => load(),
                    (error: unknown) => {
                        failureSet(happyAgentUserError(error));
                    },
                );
        },
        async itemRemove(itemId) {
            if (disposed) return false;
            const item = itemOf(itemId);
            if (!itemAccess(item).apply) {
                failureSet(new UserError(t().desktop.handbook.removeNeedsApply, "forbidden"));
                return false;
            }
            const security = item !== undefined && happyAgentHandbookSecurityHeld(item);
            if (item && !happyAgentHandbookApplicable(store.getState().access, item)) {
                failureSet(SECURITY_OWNER("remove"));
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
                        ? SECURITY_OWNER("remove", error)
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
        agentDraftsOnlyUpdate(value) {
            if (!disposed && store.getState().agentDraftsOnly !== value)
                store.setState({ agentDraftsOnly: value }, false);
        },
        folderCreateOpen(parentId) {
            const state = store.getState();
            if (disposed || !folderAccess(parentId).edit || state.folderEdit?.saving) return;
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
                !folderAccess(folderId).edit ||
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
            if (!folderAccess(folderId).edit) {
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
                if (!itemAccess(itemOf(target.itemId)).edit) return;
            } else {
                const folder = folderOf(target.folderId);
                if (!folder || happyAgentHandbookPrivateRoot(folder)) return;
                if (!happyAgentHandbookAccessOf(state.access, folder).edit) return;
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
        reviewOpen(itemIds) {
            const state = store.getState();
            if (disposed || state.review?.applying) return;
            const asked = itemIds.flatMap((itemId) => {
                const item = itemOf(itemId);
                return item && itemAccess(item).apply ? [item] : [];
            });
            // Security pages only an owner applies stay out, and the sheet says so.
            const applicable = asked.filter((item) =>
                happyAgentHandbookApplicable(state.access, item),
            );
            const withheld = asked
                .filter((item) => !happyAgentHandbookApplicable(state.access, item))
                .map((item) => item.id);
            // One apply holds one tree; items of the other tree than the first stay out.
            const realm = applicable[0]?.private;
            const items = applicable.flatMap((item): HappyAgentHandbookReviewItem[] => {
                if (item.private !== realm) return [];
                return [
                    {
                        itemId: item.id,
                        title: state.edits.get(item.id)?.title ?? item.title,
                        baseSeq: item.draftSeq,
                        applied: item.applied,
                        contributorIds: item.pendingUserIds,
                        contributorAgentIds: item.pendingAgentIds,
                        comparison: { type: "loading" },
                        metadata:
                            item.applied === null
                                ? { type: "ready", value: [] }
                                : { type: "loading" },
                        editingUserIds: [],
                        changedSinceOpened: false,
                    },
                ];
            });
            if (items.length === 0) return;
            reviewGeneration += 1;
            applyMutationId = undefined;
            const generation = reviewGeneration;
            reviewSet({ items, withheld, note: "", applying: false });
            for (const entry of items) {
                comparisonRead(generation, entry);
                metadataRead(generation, entry);
            }
            reviewPoll(generation);
        },
        reviewNoteUpdate(value) {
            const review = store.getState().review;
            if (!review || review.applying || review.note === value) return;
            reviewSet({ ...review, note: value });
        },
        reviewSubmit() {
            const review = store.getState().review;
            if (disposed || !review || review.applying) return;
            const access = store.getState().access;
            const reviewed = review.items.map((entry) => itemOf(entry.itemId));
            if (!reviewed.every((item) => item && happyAgentHandbookApplicable(access, item)))
                return;
            const security = reviewed.some(
                (item) => item !== undefined && happyAgentHandbookSecurityHeld(item),
            );
            // Until each draft's place is read, there is no change to apply as of.
            if (review.items.some((entry) => entry.comparison.type === "loading")) return;
            const generation = reviewGeneration;
            applyMutationId ??= idCreate();
            const mutationId = applyMutationId;
            const { error: _cleared, ...rest } = review;
            reviewSet({ ...rest, applying: true });
            const note = review.note.trim();
            // The saved title is the first heading of exactly the text being
            // applied, written by the applier just before it applies; no
            // editor sends one, so an older title can never land after it.
            const titles = review.items.flatMap((entry) => {
                const heading =
                    entry.comparison.type === "ready"
                        ? markdownHeadingOf(entry.comparison.value.after)
                        : undefined;
                const item = itemOf(entry.itemId);
                return heading !== undefined && item !== undefined && heading !== item.title
                    ? [{ itemId: entry.itemId, title: heading }]
                    : [];
            });
            void (async () => {
                for (const { itemId, title } of titles)
                    await deps.request("PATCH", handbookPath(itemId), {
                        title,
                        mutationId: idCreate(),
                    });
                return deps.request("POST", "v0/handbook/apply", {
                    mutationId,
                    ...(note.length === 0 ? {} : { note }),
                    items: review.items.map((entry) => ({
                        id: entry.itemId,
                        baseSeq: entry.baseSeq,
                    })),
                });
            })().then(
                () => {
                    if (disposed || generation !== reviewGeneration) return;
                    applyMutationId = undefined;
                    reviewGeneration += 1;
                    if (reviewTimer) clearTimeout(reviewTimer);
                    reviewTimer = undefined;
                    reviewSet(undefined);
                    load();
                },
                (error: unknown) => {
                    if (disposed || generation !== reviewGeneration) return;
                    // A refusal was an answer; applying again is a new apply.
                    if (handbookStatus(error) !== undefined) applyMutationId = undefined;
                    const current = store.getState().review;
                    if (!current) return;
                    reviewSet({
                        ...current,
                        applying: false,
                        error: applyRefusal(
                            error,
                            (itemId) =>
                                current.items.find((entry) => entry.itemId === itemId)?.title ??
                                t().desktop.handbook.thisItem,
                            security,
                        ),
                    });
                },
            );
        },
        reviewClose() {
            const review = store.getState().review;
            if (!review || review.applying) return;
            reviewGeneration += 1;
            applyMutationId = undefined;
            if (reviewTimer) clearTimeout(reviewTimer);
            reviewTimer = undefined;
            reviewSet(undefined);
        },
        draft(itemId) {
            let draft = drafts.get(itemId);
            if (draft === undefined) {
                draft = happyAgentHandbookDraftStoreCreate({
                    request: deps.request,
                    sync: deps.sync,
                    itemId,
                    ...(deps.now === undefined ? {} : { now: deps.now }),
                    item: () => itemOf(itemId),
                    itemSubscribe: (listener) => {
                        let previous = itemOf(itemId);
                        return store.subscribe(() => {
                            const next = itemOf(itemId);
                            if (next === previous) return;
                            previous = next;
                            listener();
                        });
                    },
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
