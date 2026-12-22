import { escapeMarkdownText } from "happy-desktop-client";
import type { HappyShareLinkRole } from "../happyLinks/happyShareLink.js";
import { messagingJoinedRead } from "../messaging/messagingRead.js";
import { happyMessagingChannelPath } from "../messaging/messagingStore.js";
import { UserError } from "../types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/** What can be shared with people on the server, by the server's own key for it. */
export type HappyAgentShareItem = `space:${string}` | `automaton:${string}`;

/** The most people one share names, and the longest note it carries (`POST /v0/shares`). */
export const HAPPY_AGENT_SHARE_LIMITS = { people: 64, message: 500 } as const;

/**
 * What is being shared, for the sheet's icon and words: an agent (a task, a
 * bot, a subtask, a subagent, or a session), an automaton, a Space, a channel
 * or direct message, any other shared Surface, a person, an artifact, one
 * message (or an attachment in it), a file, a settings page, or a page of the
 * app that is none of these.
 */
export type HappyAgentShareKind =
    | "agent"
    | "automaton"
    | "space"
    | "channel"
    | "surface"
    | "user"
    | "artifact"
    | "message"
    | "file"
    | "settings"
    | "page";

/** One thing the Share sheet opens for. */
export interface HappyAgentShareTarget {
    readonly kind: HappyAgentShareKind;
    /** What it is called, for the sheet's title and the label of the link sent. */
    readonly title: string;
    /** Its link inside the app, `happy://…`, without an instance. */
    readonly url: string;
    /** What an agent is; the share link says it. */
    readonly as?: HappyShareLinkRole;
    /**
     * The server's own key for a Space or an automaton the reader may share,
     * which sending also shares through `POST /v0/shares`: it raises the item
     * in each person's recents and lets them in where it was private.
     */
    readonly item?: HappyAgentShareItem;
}

/** The Share sheet while it is open: its link, who is picked, the note, and how sending went. */
export interface HappyAgentShareDialogSnapshot {
    readonly target: HappyAgentShareTarget;
    /** The link Copy link copies and each message carries: a share link where the server has one. */
    readonly link: string;
    /** Whether the link was copied since the sheet opened. */
    readonly copied: boolean;
    /** Whether this server can send it to people: it has members and direct messages. */
    readonly sendable: boolean;
    readonly query: string;
    readonly selected: readonly string[];
    readonly message: string;
    /** `sent` once every send was answered: `sentTo` and `failed` then say how. */
    readonly phase: "editing" | "sending" | "sent";
    /** The people a direct message carrying the link reached, in the order picked. */
    readonly sentTo: readonly string[];
    /** The people it could not be sent to. */
    readonly failed: readonly string[];
    /** The people it gave access to because the item was private to them. */
    readonly granted: readonly string[];
    /** Why nothing was sent, in words to show. */
    readonly error: UserError | null;
}

export interface HappyAgentSharesSnapshot {
    readonly dialog: HappyAgentShareDialogSnapshot | null;
}

/**
 * The one Share sheet of a connection: copy the link to anything a person can
 * open, or send it to people on the server, each in their direct message with
 * the reader, with a note if wanted. A Space or an automaton is also shared
 * through `POST /v0/shares`. One sheet at a time; nothing is read until it is
 * sent.
 */
export interface HappyAgentSharesStore {
    get(): HappyAgentSharesSnapshot;
    subscribe(listener: () => void): () => void;
    /** Whether a Space or an automaton can be shared into people's recents here. */
    itemShareable(): boolean;
    /**
     * The link that leaves the app for an internal one, `happy://…`: a
     * link.happy.page share link where the server has an instance, else the
     * internal link itself, as Copy link copies it.
     */
    link(url: string, as?: HappyShareLinkRole): string;
    shareOpen(target: HappyAgentShareTarget): void;
    shareClose(): void;
    /** The link was put on the clipboard by the window, which owns it. */
    linkCopied(): void;
    queryUpdate(value: string): void;
    messageUpdate(value: string): void;
    personToggle(userId: string): void;
    /** Sends to everyone picked, each send retried under one mutation ID; the outcome lands in the sheet. */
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
        if (error.status === 403)
            return new UserError(t().desktop.shares.cantShare, "forbidden", error);
        if (error.status === 404) return new UserError(t().desktop.shares.gone, "notFound", error);
        if (error.status === 409)
            return new UserError(t().desktop.shares.tooMany, "tooMany", error);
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

/**
 * The message each person is sent: the note, if any, then the link under the
 * thing's title. Readers show the item's live title over the label anyway.
 */
export function happyAgentShareMessageText(note: string, title: string, link: string): string {
    const label = escapeMarkdownText(title.trim());
    const line = `[${label}](${link})`;
    const words = note.trim();
    return words === "" ? line : `${words}\n\n${line}`;
}

/** The constructor opens nothing; only `shareSubmit` reaches the server. */
export function happyAgentSharesStoreCreate(deps: {
    /** The server's own routes; absent on a server with no people to send to. */
    readonly request?: HappyCloudRequest;
    /** Whether the server shares Spaces and automata (`capabilities.shares`). */
    readonly itemShareable: () => boolean;
    /** The link that leaves the app for an internal one, or undefined where the server has none. */
    readonly linkFormat: (url: string, as?: HappyShareLinkRole) => string | undefined;
    readonly idCreate: () => string;
    /** A new message's ID, as the server takes one. */
    readonly messageIdCreate: () => string;
    /** Where the server serves channel icons from, to read the direct message it answers. */
    readonly endpoint: string;
}): HappyAgentSharesStore {
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let snapshot = EMPTY;
    /** The send in flight, which a closed or reopened sheet abandons. */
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

    /** One request, retried under one mutation ID until the server answers or refuses. */
    const attempt = async (
        request: HappyCloudRequest,
        method: "POST",
        path: string,
        body: Record<string, unknown>,
        signal: AbortSignal,
    ): Promise<unknown> => {
        for (let tries = 0; ; tries += 1) {
            try {
                return await request(method, path, body, undefined, signal);
            } catch (error) {
                if (
                    error instanceof HappyCloudRequestRefusal ||
                    tries + 1 >= RETRIES ||
                    signal.aborted
                )
                    throw error;
                await pause(500 * 2 ** tries, signal);
            }
        }
    };

    /** Finds or makes the direct message with one person, and posts the link in it. */
    const sendTo = async (
        request: HappyCloudRequest,
        userId: string,
        text: string,
        signal: AbortSignal,
    ): Promise<void> => {
        const answer = await attempt(
            request,
            "POST",
            "v0/messaging/dms",
            { userIds: [userId] },
            signal,
        );
        const channelId = messagingJoinedRead(answer, deps.endpoint)?.channel.id;
        if (channelId === undefined) throw new UserError(t().desktop.messaging.noChannel);
        await attempt(
            request,
            "POST",
            `${happyMessagingChannelPath(channelId)}/messages`,
            { id: deps.messageIdCreate(), text, mentions: [], mutationId: deps.idCreate() },
            signal,
        );
    };

    const send = async (
        request: HappyCloudRequest,
        dialog: HappyAgentShareDialogSnapshot,
        abort: AbortController,
    ) => {
        const note = dialog.message.trim();
        const item = deps.itemShareable() ? dialog.target.item : undefined;
        let granted: string[] = [];
        let itemFailure: unknown;
        if (item !== undefined) {
            try {
                const answer = await attempt(
                    request,
                    "POST",
                    "v0/shares",
                    {
                        item,
                        userIds: dialog.selected,
                        ...(note ? { message: note } : {}),
                        mutationId: deps.idCreate(),
                    },
                    abort.signal,
                );
                granted = userIdsRead((answer as { granted?: unknown } | null)?.granted);
            } catch (error) {
                itemFailure = error;
            }
        }
        if (abort.signal.aborted || sending !== abort) return;
        // A Space or an automaton the server refused to share would reach
        // nobody who could open it, so nothing is sent.
        if (itemFailure !== undefined) {
            sending = undefined;
            const current = snapshot.dialog;
            if (current?.target === dialog.target)
                set({ ...current, phase: "editing", error: refusalError(itemFailure) });
            return;
        }
        const text = happyAgentShareMessageText(note, dialog.target.title, dialog.link);
        const outcomes = await Promise.all(
            dialog.selected.map((userId) =>
                sendTo(request, userId, text, abort.signal).then(
                    () => ({ userId, sent: true, error: undefined }),
                    (error: unknown) => ({ userId, sent: false, error }),
                ),
            ),
        );
        if (abort.signal.aborted || sending !== abort) return;
        sending = undefined;
        const current = snapshot.dialog;
        if (current?.target !== dialog.target) return;
        const sentTo = outcomes.filter((outcome) => outcome.sent).map((outcome) => outcome.userId);
        const failed = outcomes.filter((outcome) => !outcome.sent).map((outcome) => outcome.userId);
        const firstError = outcomes.find((outcome) => !outcome.sent)?.error;
        if (sentTo.length === 0 && item === undefined) {
            set({ ...current, phase: "editing", error: refusalError(firstError) });
            return;
        }
        set({ ...current, phase: "sent", sentTo, failed, granted, error: null });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        itemShareable: () => deps.request !== undefined && deps.itemShareable(),
        link: (url, as) => deps.linkFormat(url, as) ?? url,
        shareOpen(target) {
            if (life.signal.aborted) return;
            sending?.abort();
            sending = undefined;
            set({
                target,
                // A settings page is the reader's own, so its link names the page alone.
                link:
                    target.kind === "settings"
                        ? target.url
                        : (deps.linkFormat(target.url, target.as) ?? target.url),
                copied: false,
                sendable: deps.request !== undefined,
                query: "",
                selected: [],
                message: "",
                phase: "editing",
                sentTo: [],
                failed: [],
                granted: [],
                error: null,
            });
        },
        shareClose() {
            if (!snapshot.dialog || snapshot.dialog.phase === "sending") return;
            set(null);
        },
        linkCopied() {
            const dialog = snapshot.dialog;
            if (!dialog || dialog.copied) return;
            set({ ...dialog, copied: true });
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
            const request = deps.request;
            if (!dialog || dialog.phase !== "editing" || dialog.selected.length === 0) return;
            if (life.signal.aborted || request === undefined) return;
            const abort = new AbortController();
            life.signal.addEventListener("abort", () => abort.abort(), { once: true });
            sending = abort;
            const next = { ...dialog, phase: "sending" as const, error: null };
            set(next);
            void send(request, next, abort);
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

/** The Share sheet's target for a Space; `canShare` also shares it into people's recents. */
export function happyAgentShareSpaceTarget(
    spaceId: string,
    title: string,
    canShare: boolean,
): HappyAgentShareTarget {
    return {
        kind: "space",
        title,
        url: `happy://spaces/${spaceId}`,
        ...(canShare ? { item: happyAgentShareSpaceItem(spaceId) } : {}),
    };
}

/**
 * The Share sheet's target for an automaton: its conversation's link, and
 * where the reader may share it, the automaton itself into people's recents.
 */
export function happyAgentShareAutomatonTarget(automaton: {
    readonly id: string;
    readonly name: string;
    readonly agentId: string;
    readonly canShare: boolean;
}): HappyAgentShareTarget {
    return {
        kind: "automaton",
        title: automaton.name,
        url: `happy://agents/${automaton.agentId}`,
        ...(automaton.canShare ? { item: happyAgentShareAutomatonItem(automaton.id) } : {}),
    };
}
