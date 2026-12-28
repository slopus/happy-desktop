import { t } from "happy-desktop-i18n";
import { HAPPY_MESSAGING_MESSAGE_TEXT_LIMIT } from "../messaging/messagingText.js";
import type { HappyMessagingChannelStore } from "../messaging/messagingChannelStore.js";
import type { HappyMessagingStore } from "../messaging/messagingStore.js";
import {
    HAPPY_MESSAGING_ATTACHMENTS_LIMIT,
    happyMessagingChannelNameFinish,
    type HappyMessagingChannelId,
} from "../messaging/messagingTypes.js";
import type { ComposerAttachment } from "../modules/composer/composerState.js";
import { UserError } from "../types.js";
import { happyAgentMessageTextOf } from "./happyAgentComposerAttachment.js";

/**
 * What a New Tab starts: a thread with an agent, a message in a channel, or a
 * direct message. The page opens on the kind the reader picked last.
 */
export type HappyAgentNewTabKind = "thread" | "channel" | "dm";

const KINDS: readonly HappyAgentNewTabKind[] = ["thread", "channel", "dm"];

/** Where a channel message goes: a channel the reader is in, or one made on send. */
export type HappyAgentNewTabChannelTarget =
    | { readonly kind: "existing"; readonly channelId: HappyMessagingChannelId }
    | { readonly kind: "new"; readonly name: string };

/** Who a direct message goes to: a conversation the reader has, or the people for one. */
export type HappyAgentNewTabDmTarget =
    | { readonly kind: "existing"; readonly channelId: HappyMessagingChannelId }
    | { readonly kind: "people"; readonly userIds: readonly string[] };

/** The one thing a New Tab remembers between windows: the kind picked last. */
export interface HappyAgentNewTabDocument {
    readonly kind: HappyAgentNewTabKind;
}

/**
 * Where that record is kept. The state package never names a storage medium:
 * the host supplies one, and omitting it keeps the choice for this window's
 * lifetime only.
 */
export interface HappyAgentNewTabPersistence {
    read(): HappyAgentNewTabDocument | undefined;
    write(document: HappyAgentNewTabDocument): void;
}

export interface HappyAgentNewTabSnapshot {
    /** The kind shown; `thread` until the reader picks another one. */
    readonly kind: HappyAgentNewTabKind;
    /** What the channel finder is filtered by. */
    readonly channelQuery: string;
    /** The channel picked for the message, while one is. */
    readonly channelTarget?: HappyAgentNewTabChannelTarget;
    /** What the direct-message finder is filtered by. */
    readonly dmQuery: string;
    /** Who the direct message is for, while someone is picked. */
    readonly dmTarget?: HappyAgentNewTabDmTarget;
    /** True from Send until the message is posted or refused. */
    readonly sending: boolean;
    /** Why the last send failed, until the next one. */
    readonly failure?: UserError;
}

/**
 * The window's New Tab page: which kind it is on, and the channel or person a
 * message is being written to. Only the kind is written down; the finders and
 * their picks last as long as the window.
 */
export interface HappyAgentNewTabStore {
    get(): HappyAgentNewTabSnapshot;
    subscribe(listener: () => void): () => void;
    kindUpdate(kind: HappyAgentNewTabKind): void;
    channelQueryUpdate(query: string): void;
    /** Picks where the channel message goes, or clears it for `undefined`. */
    channelTargetUpdate(target: HappyAgentNewTabChannelTarget | undefined): void;
    dmQueryUpdate(query: string): void;
    /** Picks who the direct message is for, or clears it for `undefined`. */
    dmTargetUpdate(target: HappyAgentNewTabDmTarget | undefined): void;
    /**
     * Posts a draft, its files and quotes included, where the shown kind's target says: into the channel or
     * direct message picked, making it first when it is new. Resolves with
     * the conversation it went to once it is posted; on a refusal, the reason
     * stays in `failure` and the promise rejects with it. The finders and
     * picks are cleared on success, so the next New Tab starts empty.
     */
    messageSend(
        draft: HappyAgentNewTabDraft,
        deps: HappyAgentNewTabSendDeps,
    ): Promise<HappyMessagingChannelId>;
    failureDismiss(): void;
}

/** What a New Tab's composer holds when it is sent. */
export interface HappyAgentNewTabDraft {
    readonly text: string;
    readonly attachments: readonly ComposerAttachment[];
}

/** The stores a message is posted through, given at send time by the owner. */
export interface HappyAgentNewTabSendDeps {
    readonly messaging: HappyMessagingStore;
    readonly channel: (
        channelId: HappyMessagingChannelId,
    ) => HappyMessagingChannelStore | undefined;
}

const EMPTY: HappyAgentNewTabSnapshot = {
    kind: "thread",
    channelQuery: "",
    dmQuery: "",
    sending: false,
};

/** How long a send waits for the conversation it goes to to be read. */
const CHANNEL_READY_TIMEOUT_MS = 20_000;

function documentParse(value: unknown): HappyAgentNewTabDocument | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const kind = (value as { kind?: unknown }).kind;
    return (KINDS as readonly unknown[]).includes(kind)
        ? { kind: kind as HappyAgentNewTabKind }
        : undefined;
}

/** Keep the channel open through delivery, without ever borrowing its composer. */
function channelPost(
    store: HappyMessagingChannelStore,
    text: string,
    files: readonly File[],
): Promise<void> {
    return new Promise((resolve, reject) => {
        let started = false;
        let queued = false;
        const timer = setTimeout(
            () => fail(new UserError(t().desktop.newTabSend.openFailed)),
            CHANNEL_READY_TIMEOUT_MS,
        );
        const fail = (error: unknown) => {
            clearTimeout(timer);
            release();
            reject(error);
        };
        const check = () => {
            const snapshot = store.get();
            if (started) return;
            if (snapshot.status === "missing")
                return fail(new UserError(t().desktop.newTabSend.gone));
            if (snapshot.status !== "ready" || snapshot.membership === null) return;
            started = true;
            clearTimeout(timer);
            void store.messagePost(text, files).then(() => {
                queued = true;
                if (!store.get().sending.length) release();
                resolve();
            }, fail);
        };
        const release = store.subscribe(() => {
            if (!started) check();
            else if (!store.get().sending.length && queued) release();
        });
        check();
    });
}

export function happyAgentNewTabStoreCreate(
    persistence?: HappyAgentNewTabPersistence,
): HappyAgentNewTabStore {
    let snapshot: HappyAgentNewTabSnapshot = (() => {
        try {
            const document = documentParse(persistence?.read());
            return document ? { ...EMPTY, kind: document.kind } : EMPTY;
        } catch {
            return EMPTY;
        }
    })();
    const listeners = new Set<() => void>();
    const set = (next: HappyAgentNewTabSnapshot) => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const without = <K extends keyof HappyAgentNewTabSnapshot>(
        key: K,
    ): HappyAgentNewTabSnapshot => {
        const { [key]: _removed, ...rest } = snapshot;
        return rest as HappyAgentNewTabSnapshot;
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        kindUpdate(kind) {
            if (snapshot.kind === kind) return;
            set({ ...without("failure"), kind });
            try {
                persistence?.write({ kind });
            } catch {
                // Storage the host refused still keeps the choice for as long
                // as this window stays open.
            }
        },
        channelQueryUpdate(query) {
            if (snapshot.channelQuery === query) return;
            set({ ...snapshot, channelQuery: query });
        },
        channelTargetUpdate(target) {
            set(
                target === undefined
                    ? without("channelTarget")
                    : { ...snapshot, channelTarget: target },
            );
        },
        dmQueryUpdate(query) {
            if (snapshot.dmQuery === query) return;
            set({ ...snapshot, dmQuery: query });
        },
        dmTargetUpdate(target) {
            set(target === undefined ? without("dmTarget") : { ...snapshot, dmTarget: target });
        },
        async messageSend(draft, deps) {
            const kind = snapshot.kind;
            const channelTarget = snapshot.channelTarget;
            const dmTarget = snapshot.dmTarget;
            if (snapshot.sending || kind === "thread")
                throw new UserError(t().desktop.newTabSend.nothingToSend);
            const target = kind === "channel" ? channelTarget : dmTarget;
            if (target === undefined)
                throw new UserError(
                    kind === "channel"
                        ? t().desktop.newTabSend.pickChannel
                        : t().desktop.newTabSend.pickSomeone,
                );
            set({ ...without("failure"), sending: true });
            try {
                // Checked before a channel is made for a message it cannot hold.
                const text = happyAgentMessageTextOf(draft.text, draft.attachments);
                if (text.length > HAPPY_MESSAGING_MESSAGE_TEXT_LIMIT)
                    throw new UserError(
                        t().desktop.newTabSend.tooLong({
                            max: String(HAPPY_MESSAGING_MESSAGE_TEXT_LIMIT),
                        }),
                    );
                const files = draft.attachments.flatMap((attachment) =>
                    attachment.kind === "inlineImage" || attachment.kind === "workspaceFile"
                        ? [attachment.file]
                        : [],
                );
                if (files.length > HAPPY_MESSAGING_ATTACHMENTS_LIMIT)
                    throw new UserError(t().desktop.messaging.attachmentsMax);
                let channelId: HappyMessagingChannelId;
                if (target.kind === "existing") channelId = target.channelId;
                else if (target.kind === "new")
                    channelId = await deps.messaging.channelCreate({
                        name: happyMessagingChannelNameFinish(target.name),
                        topic: "",
                        visibility: "public",
                        userIds: [],
                    });
                else channelId = await deps.messaging.dmOpen(target.userIds);
                // Made once: a send that fails after this is sent there again.
                if (target.kind === "new" && snapshot.channelTarget === target)
                    set({ ...snapshot, channelTarget: { kind: "existing", channelId } });
                const channel = deps.channel(channelId);
                if (!channel) throw new UserError(t().desktop.newTabSend.messagingUnavailable);
                await channelPost(channel, text, files);
                set({ kind: snapshot.kind, channelQuery: "", dmQuery: "", sending: false });
                return channelId;
            } catch (error) {
                const failure =
                    error instanceof UserError
                        ? error
                        : new UserError(t().desktop.newTabSend.notSent, undefined, error);
                set({ ...snapshot, sending: false, failure });
                throw failure;
            }
        },
        failureDismiss() {
            if (snapshot.failure === undefined) return;
            set(without("failure"));
        },
    };
}
