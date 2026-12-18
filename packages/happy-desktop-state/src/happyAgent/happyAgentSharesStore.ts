import { UserError } from "../types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/** What can be shared with people on the server, by the server's own key for it. */
export type HappyAgentShareItem = `space:${string}` | `automaton:${string}`;

/** The most people one share names, and the longest note it carries (`POST /v0/shares`). */
export const HAPPY_AGENT_SHARE_LIMITS = { people: 64, message: 500 } as const;

/** The Share dialog while it is open: who is picked, the note, and how sending went. */
export interface HappyAgentShareDialogSnapshot {
    readonly item: HappyAgentShareItem;
    /** What the item is called, for the dialog's title. */
    readonly title: string;
    readonly query: string;
    readonly selected: readonly string[];
    readonly message: string;
    /** `sent` once the server answered: `sharedWith` is then who it went to. */
    readonly phase: "editing" | "sending" | "sent";
    /** The people the server says it was shared with, in its order. */
    readonly sharedWith: readonly string[];
    /** The people it gave access to because the item was private to them. */
    readonly granted: readonly string[];
    /** Why the last send did not go, in words to show. */
    readonly error: UserError | null;
}

export interface HappyAgentSharesSnapshot {
    readonly dialog: HappyAgentShareDialogSnapshot | null;
}

/**
 * Sharing a Happy Space or an automaton with people on the server: it raises
 * the item in each one's sidebar recents, marked as new, and lets them in if
 * it was private. One dialog at a time; nothing is read until it is sent.
 */
export interface HappyAgentSharesStore {
    get(): HappyAgentSharesSnapshot;
    subscribe(listener: () => void): () => void;
    shareOpen(item: HappyAgentShareItem, title: string): void;
    shareClose(): void;
    queryUpdate(value: string): void;
    messageUpdate(value: string): void;
    personToggle(userId: string): void;
    /** Sends the share once, retried under one mutation ID; the answer or the refusal lands in the dialog. */
    shareSubmit(): void;
    errorDismiss(): void;
    [Symbol.dispose](): void;
}

const RETRIES = 3;
const EMPTY: HappyAgentSharesSnapshot = { dialog: null };

function userIdsRead(value: unknown): string[] {
    return Array.isArray(value)
        ? value.flatMap((entry) => (typeof entry === "string" ? [entry] : []))
        : [];
}

/** What a refusal means to the person sharing, by the status the contract gives it. */
function refusalError(error: unknown): UserError {
    if (error instanceof HappyCloudRequestRefusal) {
        if (error.status === 403) return new UserError("You can't share this.", "forbidden", error);
        if (error.status === 404)
            return new UserError("It's no longer there, or you can't see it.", "notFound", error);
        if (error.status === 409)
            return new UserError(
                "It has been shared with too many people already.",
                "tooMany",
                error,
            );
    }
    return happyAgentUserError(error);
}

function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(finish, milliseconds);
        signal.addEventListener("abort", finish, { once: true });
        function finish(): void {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        }
    });
}

/** The constructor opens nothing; only `shareSubmit` reaches the server. */
export function happyAgentSharesStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly idCreate: () => string;
}): HappyAgentSharesStore {
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let snapshot = EMPTY;
    /** The send in flight, which a closed or reopened dialog abandons. */
    let sending: AbortController | undefined;

    const set = (dialog: HappyAgentShareDialogSnapshot | null): void => {
        snapshot = { dialog };
        for (const listener of listeners) listener();
    };
    const edit = (
        change: (dialog: HappyAgentShareDialogSnapshot) => HappyAgentShareDialogSnapshot,
    ) => {
        const dialog = snapshot.dialog;
        if (!dialog || dialog.phase !== "editing") return;
        set(change(dialog));
    };

    const send = async (dialog: HappyAgentShareDialogSnapshot, abort: AbortController) => {
        const mutationId = deps.idCreate();
        const message = dialog.message.trim();
        const body = {
            item: dialog.item,
            userIds: dialog.selected,
            ...(message ? { message } : {}),
            mutationId,
        };
        let answer: unknown;
        let failure: unknown;
        for (let attempt = 0; ; attempt += 1) {
            try {
                answer = await deps.request("POST", "v0/shares", body, undefined, abort.signal);
                failure = undefined;
                break;
            } catch (error) {
                failure = error;
                if (error instanceof HappyCloudRequestRefusal || attempt + 1 >= RETRIES) break;
                await pause(500 * 2 ** attempt, abort.signal);
            }
            if (abort.signal.aborted) return;
        }
        if (abort.signal.aborted || sending !== abort) return;
        sending = undefined;
        const current = snapshot.dialog;
        if (!current || current.item !== dialog.item) return;
        if (failure !== undefined) {
            set({ ...current, phase: "editing", error: refusalError(failure) });
            return;
        }
        const record = answer as { shared?: unknown; granted?: unknown } | null;
        const sharedWith = Array.isArray(record?.shared)
            ? record.shared.flatMap((entry) => {
                  const userId = (entry as { userId?: unknown } | null)?.userId;
                  return typeof userId === "string" ? [userId] : [];
              })
            : [];
        set({
            ...current,
            phase: "sent",
            sharedWith,
            granted: userIdsRead(record?.granted),
            error: null,
        });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        shareOpen(item, title) {
            if (life.signal.aborted) return;
            sending?.abort();
            sending = undefined;
            set({
                item,
                title,
                query: "",
                selected: [],
                message: "",
                phase: "editing",
                sharedWith: [],
                granted: [],
                error: null,
            });
        },
        shareClose() {
            if (!snapshot.dialog || snapshot.dialog.phase === "sending") return;
            set(null);
        },
        queryUpdate(value) {
            edit((dialog) => ({ ...dialog, query: value }));
        },
        messageUpdate(value) {
            edit((dialog) => ({
                ...dialog,
                message: value.slice(0, HAPPY_AGENT_SHARE_LIMITS.message),
            }));
        },
        personToggle(userId) {
            edit((dialog) =>
                dialog.selected.includes(userId)
                    ? { ...dialog, selected: dialog.selected.filter((id) => id !== userId) }
                    : dialog.selected.length >= HAPPY_AGENT_SHARE_LIMITS.people
                      ? dialog
                      : { ...dialog, selected: [...dialog.selected, userId] },
            );
        },
        shareSubmit() {
            const dialog = snapshot.dialog;
            if (!dialog || dialog.phase !== "editing" || dialog.selected.length === 0) return;
            if (life.signal.aborted) return;
            const abort = new AbortController();
            life.signal.addEventListener("abort", () => abort.abort(), { once: true });
            sending = abort;
            const next = { ...dialog, phase: "sending" as const, error: null };
            set(next);
            void send(next, abort);
        },
        errorDismiss() {
            edit((dialog) => (dialog.error ? { ...dialog, error: null } : dialog));
        },
        [Symbol.dispose]() {
            if (life.signal.aborted) return;
            life.abort();
            sending = undefined;
            snapshot = EMPTY;
            listeners.clear();
        },
    };
}

/** The item key of a Happy Space. */
export function happyAgentShareSpaceItem(spaceId: string): HappyAgentShareItem {
    return `space:${spaceId}`;
}

/** The item key of an automaton. */
export function happyAgentShareAutomatonItem(automatonId: string): HappyAgentShareItem {
    return `automaton:${automatonId}`;
}
