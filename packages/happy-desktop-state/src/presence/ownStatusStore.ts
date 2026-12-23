import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import {
    HAPPY_USER_STATUS_TEXT_LIMIT,
    happyUserStatusRead,
    type HappyUserStatus,
} from "./userPresence.js";

export interface HappyOwnStatusSnapshot {
    /** True until the first answer, so an empty status is not claimed early. */
    readonly loading: boolean;
    /** What the server has; `null` for none. */
    readonly status: HappyUserStatus | null;
    /** What the editor holds, which is what the server has until it is edited. */
    readonly emoji: string | null;
    readonly text: string;
    /** The editor holds something else than the server does. */
    readonly dirty: boolean;
    readonly saving: boolean;
    readonly clearing: boolean;
    /** Why the last change was refused or failed. */
    readonly error?: string;
}

export interface HappyOwnStatusStore {
    get(): HappyOwnStatusSnapshot;
    subscribe(listener: () => void): () => void;
    emojiUpdate(emoji: string | null): void;
    /** Kept to one line and the length a status takes. */
    textUpdate(text: string): void;
    /** Stores what the editor holds; an empty editor clears the status. */
    statusSave(): void;
    statusClear(): void;
    [Symbol.dispose](): void;
}

interface Draft {
    readonly emoji: string | null;
    readonly text: string;
}

const EVENTS = ["profile.updated"] as const;
const PATH = "v0/profile/status";
const noop = () => undefined;

/** At most what a status takes, never cutting a character in half. */
function textLimited(text: string): string {
    const line = text.replace(/[\r\n]+/gu, " ");
    const characters = [...line];
    return characters.length <= HAPPY_USER_STATUS_TEXT_LIMIT
        ? line
        : characters.slice(0, HAPPY_USER_STATUS_TEXT_LIMIT).join("");
}

/**
 * The reader's own status and its editor.
 *
 * The constructor opens nothing. The first subscriber reads the reader's
 * profile and reads it again on `profile.updated` and a reconnect, so a status
 * set from a phone or by an agent shows here. What the reader is editing is
 * theirs until it is saved or cleared: such an update never replaces it.
 */
export function happyOwnStatusStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): HappyOwnStatusStore {
    const { request, sync } = deps;
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let loading = true;
    let status: HappyUserStatus | null = null;
    let draft: Draft | undefined;
    let writing: "saving" | "clearing" | undefined;
    let error: string | undefined;
    /** The last save that got no answer: the same words sent again are the same mutation. */
    let attempt: (Draft & { readonly mutationId: string }) | undefined;
    let following: AbortController | undefined;
    let reading = false;
    let readAgain = false;
    /** Counts the writes answered, so an older read never undoes one. */
    let written = 0;

    const project = (): HappyOwnStatusSnapshot => {
        const stored: Draft = { emoji: status?.emoji ?? null, text: status?.text ?? "" };
        const shown = draft ?? stored;
        return {
            loading,
            status,
            emoji: shown.emoji,
            text: shown.text,
            dirty: shown.emoji !== stored.emoji || shown.text.trim() !== stored.text,
            saving: writing === "saving",
            clearing: writing === "clearing",
            ...(error === undefined ? {} : { error }),
        };
    };
    let snapshot = project();
    const publish = (): void => {
        const next = project();
        if (deepEqual(snapshot, next)) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const read = (signal: AbortSignal): void => {
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        void (async () => {
            try {
                do {
                    readAgain = false;
                    let before = written;
                    const answer = await happyAgentSyncRead(
                        signal,
                        () => {
                            before = written;
                            return request("GET", "v0/profile", undefined, undefined, signal);
                        },
                        noop,
                    );
                    if (signal.aborted) return;
                    if (written !== before) {
                        readAgain = true;
                        continue;
                    }
                    const { profile } = answer as {
                        readonly profile?: { readonly status?: unknown };
                    };
                    status = happyUserStatusRead(profile?.status);
                    loading = false;
                    publish();
                } while (readAgain);
            } catch {
                // Only an ended follow gives up; the next one reads afresh.
            } finally {
                reading = false;
                if (signal.aborted && following !== undefined && !life.signal.aborted)
                    read(following.signal);
            }
        })();
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (signal.aborted) return;
            if (input.kind === "bootstrap" || input.kind === "reconcile") read(signal);
            else if (
                input.kind === "update" &&
                (input.update.kind === "connected" ||
                    input.update.kind === "state_lost" ||
                    input.update.kind === "event")
            )
                read(signal);
        }
    };

    const write = (kind: "saving" | "clearing", send: () => Promise<HappyUserStatus | null>) => {
        if (writing !== undefined || life.signal.aborted) return;
        const sent = draft;
        writing = kind;
        error = undefined;
        publish();
        void send().then(
            (stored) => {
                if (life.signal.aborted) return;
                written += 1;
                attempt = undefined;
                writing = undefined;
                status = stored;
                loading = false;
                // Words typed while it was on its way are kept.
                if (draft === sent) draft = undefined;
                publish();
            },
            (failure: unknown) => {
                if (life.signal.aborted) return;
                writing = undefined;
                error = happyAgentUserError(failure).message;
                publish();
            },
        );
    };

    const clear = (): void =>
        write("clearing", async () => {
            await request("DELETE", PATH);
            return null;
        });

    const update = (next: Partial<Draft>): void => {
        draft = { emoji: snapshot.emoji, text: snapshot.text, ...next };
        error = undefined;
        publish();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (following === undefined) {
                following = new AbortController();
                const { signal } = following;
                void followLoop(signal).catch(noop);
                read(signal);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
            };
        },
        emojiUpdate: (emoji) => update({ emoji }),
        textUpdate: (text) => update({ text: textLimited(text) }),
        statusSave() {
            const { emoji } = snapshot;
            const text = snapshot.text.trim();
            if (!snapshot.dirty) return;
            if (emoji === null && text === "") {
                clear();
                return;
            }
            if (attempt?.emoji !== emoji || attempt.text !== text)
                attempt = { emoji, text, mutationId: globalThis.crypto.randomUUID() };
            const body = attempt;
            write("saving", async () => {
                const answer = await request("PUT", PATH, body);
                return happyUserStatusRead(
                    (answer as { readonly status?: unknown } | null)?.status,
                );
            });
        },
        statusClear: clear,
        [Symbol.dispose]() {
            life.abort();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
