import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import type { HappyAgentSidebarFolderKey } from "./happyAgentSidebarLayout.js";
import { happyAgentUserError } from "./happyAgentSupport.js";
import type { HappyAgentTask } from "./happyAgentTypes.js";
import { happyAgentTeamProjectIs } from "../teamProjects/teamProject.js";

/** How many people one share names at most, and one private document is shared with. */
export const HAPPY_AGENT_PEOPLE_SHARE_LIMIT = 64;

/** What is shared with people themselves, rather than sent to a chat as a link. */
export interface HappyAgentPeopleShareTarget {
    readonly item: HappyAgentSidebarFolderKey | `task:${string}`;
    /** What it is, for the sheet's words. */
    readonly kind: "folder" | "document" | "project";
    readonly title: string;
}

/** Share folder, Share document or Share project while it is open. */
export interface HappyAgentPeopleShareDialogSnapshot {
    readonly target: HappyAgentPeopleShareTarget;
    /**
     * Whether who has it already is known: `loading` until it was read once,
     * `unlisted` on a server that cannot say (no `capabilities.sharePeople`),
     * `failed` while it could not be read, which is tried again by itself.
     */
    readonly status: "loading" | "ready" | "failed" | "unlisted";
    /** Whose it is; `null` where nobody's or not known. */
    readonly ownerUserId: string | null;
    /** Who has it, but its owner. */
    readonly people: readonly string[];
    /** Those who had it when it was first read, listed first so that no row moves after. */
    readonly leading: readonly string[];
    readonly canShare: boolean;
    readonly canRemove: boolean;
    readonly query: string;
    readonly selected: readonly string[];
    /** Whether no more people may be picked. */
    readonly full: boolean;
    readonly saving: boolean;
    /** The people being taken out. */
    readonly removing: readonly string[];
    /** Why the last share, removal or read did not go through. */
    readonly error?: UserError;
}

export interface HappyAgentPeopleShareSnapshot {
    readonly dialog: HappyAgentPeopleShareDialogSnapshot | null;
}

/**
 * Sharing a folder of the sidebar, or a private document, with people: they
 * get it in their own sidebar. Nothing is written to a chat, no direct message
 * is opened and no link is handed out. One sheet at a time.
 */
export interface HappyAgentPeopleShareStore {
    get(): HappyAgentPeopleShareSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens the sheet, and keeps who has it current until it closes. */
    shareOpen(target: HappyAgentPeopleShareTarget): void;
    shareClose(): void;
    queryUpdate(value: string): void;
    /** Picks a person, or takes them out of the pick. */
    personToggle(userId: string): void;
    /** Shares it with everyone picked, then closes; a refusal keeps the sheet and the pick. */
    peopleShare(): void;
    /** Takes it back from one person at once. */
    personRemove(userId: string): void;
    /**
     * What the sheet opens for a private document or project
     * (`happyAgentTaskSharedPrivately`) the reader may share: their own,
     * published and not archived, where the server shares them. Undefined
     * otherwise.
     */
    taskTarget(task: HappyAgentTask): HappyAgentPeopleShareTarget | undefined;
    [Symbol.dispose](): void;
}

const peopleAnswerSchema = Type.Object({
    ownerUserId: Type.Union([Type.String(), Type.Null()]),
    people: Type.Array(Type.Object({ userId: Type.String() })),
    canShare: Type.Boolean(),
    canRemove: Type.Boolean(),
});

const EMPTY: HappyAgentPeopleShareSnapshot = { dialog: null };
const NOBODY: readonly string[] = [];
const EVENTS = ["sidebar.updated", "task.updated"] as const;
/** How often a change is sent before it is given up. */
const ATTEMPTS = 3;
const RESPONSE_MS = 30_000;
/** How often who has a folder is read again: the server tells only the people added to one. */
const POLL_MS = 5_000;
const noop = () => undefined;

/** The constructor opens nothing; opening the sheet starts its reads and closing it ends them. */
export function happyAgentPeopleShareStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    /** Whether the server says who has something (`capabilities.sharePeople`). */
    readonly peopleOffered: () => boolean;
    /** Whether the server shares private documents (`capabilities.privateDocumentShares`). */
    readonly documentsOffered: () => boolean;
    /** The reader; undefined until the server has said. */
    readonly viewerId: () => string | undefined;
}): HappyAgentPeopleShareStore {
    const { request, sync, idCreate } = deps;
    const listeners = new Set<() => void>();
    let disposed = false;
    let snapshot = EMPTY;
    /** The open sheet's own life: its reads and its changes end with it. */
    let life: AbortController | undefined;
    /** The share last asked for: pressed again for the same people, it is the same change. */
    let asked: { readonly people: string; readonly mutationId: string } | undefined;

    const publish = (dialog: HappyAgentPeopleShareDialogSnapshot | null): void => {
        snapshot = { dialog };
        for (const listener of listeners) listener();
    };
    /** Changes the open sheet, where `of` is still the one open. */
    const change = (
        of: AbortController,
        next: (dialog: HappyAgentPeopleShareDialogSnapshot) => HappyAgentPeopleShareDialogSnapshot,
    ): void => {
        const dialog = snapshot.dialog;
        if (of !== life || of.signal.aborted || dialog === null) return;
        const { full: _full, ...rest } = next(dialog);
        publish({
            ...rest,
            // A document or project is with so many people at most; a folder goes to so many at once.
            full:
                rest.selected.length + (rest.target.kind === "folder" ? 0 : rest.people.length) >=
                HAPPY_AGENT_PEOPLE_SHARE_LIMIT,
        });
    };
    const failed = (
        dialog: HappyAgentPeopleShareDialogSnapshot,
        caught: unknown,
    ): HappyAgentPeopleShareDialogSnapshot => ({ ...dialog, error: happyAgentUserError(caught) });
    const errorCleared = (
        dialog: HappyAgentPeopleShareDialogSnapshot,
    ): HappyAgentPeopleShareDialogSnapshot => {
        const { error: _error, ...rest } = dialog;
        return rest;
    };

    /** Sends one change, the same body each time; a refusal is final. */
    const send = async (
        method: "POST" | "DELETE",
        path: string,
        body: { readonly mutationId: string; readonly [field: string]: unknown },
        signal: AbortSignal,
    ): Promise<void> => {
        for (let attempt = 1; ; attempt += 1) {
            try {
                await request(
                    method,
                    path,
                    body,
                    undefined,
                    AbortSignal.any([signal, AbortSignal.timeout(RESPONSE_MS)]),
                );
                return;
            } catch (caught) {
                if (
                    caught instanceof HappyCloudRequestRefusal ||
                    attempt >= ATTEMPTS ||
                    signal.aborted
                )
                    throw caught;
                await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1)));
                signal.throwIfAborted();
            }
        }
    };

    /** Keeps who has it current while the sheet is open; returns what reads it again. */
    const peopleFollow = (sheet: AbortController, target: HappyAgentPeopleShareTarget) => {
        const { signal } = sheet;
        let reading = false;
        let again = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const read = async (): Promise<void> => {
            if (signal.aborted) return;
            if (reading) {
                again = true;
                return;
            }
            clearTimeout(timer);
            reading = true;
            let lost = false;
            try {
                const answer = await request(
                    "GET",
                    `v0/shares/people?item=${encodeURIComponent(target.item)}`,
                    undefined,
                    undefined,
                    AbortSignal.any([signal, AbortSignal.timeout(RESPONSE_MS)]),
                );
                if (!Value.Check(peopleAnswerSchema, answer))
                    throw new Error("The server did not say who this is shared with.");
                // One asked for since says more.
                if (!again)
                    change(sheet, (dialog) => {
                        const people = answer.people.map(({ userId }) => userId);
                        const held = new Set([...people, answer.ownerUserId]);
                        return {
                            ...(dialog.status === "failed" ? errorCleared(dialog) : dialog),
                            status: "ready",
                            ownerUserId: answer.ownerUserId,
                            people,
                            leading:
                                dialog.status === "loading"
                                    ? [
                                          ...(answer.ownerUserId === null
                                              ? []
                                              : [answer.ownerUserId]),
                                          ...people,
                                      ]
                                    : dialog.leading,
                            canShare: answer.canShare,
                            canRemove: answer.canRemove,
                            selected: dialog.saving
                                ? dialog.selected
                                : dialog.selected.filter((userId) => !held.has(userId)),
                        };
                    });
            } catch (caught) {
                lost = true;
                change(sheet, (dialog) =>
                    dialog.status === "ready"
                        ? dialog
                        : { ...failed(dialog, caught), status: "failed" },
                );
            } finally {
                reading = false;
            }
            if (signal.aborted) return;
            if (again) {
                again = false;
                void read();
            } else if (lost || target.kind === "folder")
                timer = setTimeout(() => void read(), POLL_MS);
        };
        signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
        const follow = async (): Promise<void> => {
            let dropped = false;
            for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
                if (input.kind !== "update") continue;
                const { update } = input;
                if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
                else if (update.kind === "connected") {
                    if (dropped) void read();
                    dropped = false;
                } else if (update.kind === "event") {
                    const event = update.event as {
                        readonly type: string;
                        readonly payload: { readonly taskId?: unknown } | null;
                    };
                    if (
                        event.type === "sidebar.updated"
                            ? target.kind === "folder"
                            : target.item === `task:${String(event.payload?.taskId)}`
                    )
                        void read();
                }
            }
        };
        void read();
        void follow().catch(noop);
        return () => void read();
    };
    let peopleReread: () => void = noop;

    const close = (): void => {
        life?.abort();
        life = undefined;
        asked = undefined;
        peopleReread = noop;
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        shareOpen(target) {
            if (disposed) return;
            close();
            const sheet = new AbortController();
            life = sheet;
            const listed = deps.peopleOffered();
            publish({
                target,
                status: listed ? "loading" : "unlisted",
                ownerUserId: null,
                people: NOBODY,
                leading: NOBODY,
                canShare: true,
                canRemove: false,
                query: "",
                selected: NOBODY,
                full: false,
                saving: false,
                removing: NOBODY,
            });
            if (listed) peopleReread = peopleFollow(sheet, target);
        },
        shareClose() {
            if (snapshot.dialog === null) return;
            close();
            publish(null);
        },
        queryUpdate(value) {
            if (life) change(life, (dialog) => ({ ...dialog, query: value }));
        },
        personToggle(userId) {
            const dialog = snapshot.dialog;
            if (!life || !dialog || dialog.saving) return;
            const picked = dialog.selected.includes(userId);
            if (
                !picked &&
                (dialog.full || dialog.people.includes(userId) || dialog.ownerUserId === userId)
            )
                return;
            change(life, () => ({
                ...dialog,
                selected: picked
                    ? dialog.selected.filter((id) => id !== userId)
                    : [...dialog.selected, userId],
            }));
        },
        peopleShare() {
            const sheet = life;
            const dialog = snapshot.dialog;
            if (!sheet || !dialog || dialog.saving || dialog.selected.length === 0) return;
            const userIds = [...dialog.selected].sort();
            const people = userIds.join(" ");
            asked = asked?.people === people ? asked : { people, mutationId: idCreate() };
            change(sheet, (open) => ({ ...errorCleared(open), saving: true }));
            void send(
                "POST",
                "v0/shares",
                { item: dialog.target.item, userIds, mutationId: asked.mutationId },
                sheet.signal,
            ).then(
                () => {
                    if (sheet !== life) return;
                    close();
                    publish(null);
                },
                (caught: unknown) => {
                    // Refused, it is over: asking again is a change of its own.
                    if (sheet === life && caught instanceof HappyCloudRequestRefusal)
                        asked = undefined;
                    change(sheet, (open) => ({ ...failed(open, caught), saving: false }));
                },
            );
        },
        personRemove(userId) {
            const sheet = life;
            const dialog = snapshot.dialog;
            if (
                !sheet ||
                !dialog?.canRemove ||
                !dialog.people.includes(userId) ||
                dialog.removing.includes(userId)
            )
                return;
            change(sheet, (open) => ({
                ...errorCleared(open),
                removing: [...open.removing, userId],
            }));
            const settled = (open: HappyAgentPeopleShareDialogSnapshot) => ({
                ...open,
                removing: open.removing.filter((id) => id !== userId),
            });
            void send(
                "DELETE",
                "v0/shares/people",
                { item: dialog.target.item, userId, mutationId: idCreate() },
                sheet.signal,
            ).then(
                () => {
                    change(sheet, (open) => ({
                        ...settled(open),
                        people: open.people.filter((id) => id !== userId),
                    }));
                    if (sheet === life) peopleReread();
                },
                (caught: unknown) => change(sheet, (open) => failed(settled(open), caught)),
            );
        },
        taskTarget(task) {
            const viewerId = deps.viewerId();
            // A server with projects shares a private one; documents say so themselves.
            const kind = happyAgentTeamProjectIs(task) ? "project" : "document";
            if (
                (kind === "document" && !deps.documentsOffered()) ||
                !happyAgentTaskSharedPrivately(task) ||
                task.draft === true ||
                task.archived ||
                viewerId === undefined ||
                task.owner?.userId !== viewerId
            )
                return undefined;
            return { item: `task:${task.id}`, kind, title: task.name };
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            close();
            snapshot = EMPTY;
            listeners.clear();
        },
    };
}

/** The people sheet's target for a folder of the sidebar the server has named. */
export function happyAgentPeopleShareFolderTarget(
    folderId: string,
    name: string,
): HappyAgentPeopleShareTarget {
    return { item: `folder:${folderId}`, kind: "folder", title: name };
}

/**
 * Whether a task is a private document or project, which is shared with people
 * one by one: no link to it opens for anyone else.
 */
export function happyAgentTaskSharedPrivately(
    task: Pick<HappyAgentTask, "private" | "about">,
): boolean {
    return (
        task.private === true && (task.about?.kind === "document" || happyAgentTeamProjectIs(task))
    );
}
