import {
    happyMessagingUnread,
    type DesktopNotificationsStore,
    type HappyAgentAttentionSnapshot,
    type HappyAgentAttentionStore,
    type HappyMessagingJoinedChannel,
    type HappyMessagingSnapshot,
    type HappyMessagingStore,
    type ProjectsVisibilitySnapshot,
    type ProjectsVisibilityStore,
} from "happy-desktop-state";
import type {
    HappyAgentDirectoryEntry,
    HappyAgentDirectorySnapshot,
    HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";
import { happyAgentNotifyingConversations } from "./happyAgentListed";

/**
 * The rail and Dock count the same conversations: the reader's bots that are
 * neither muted nor hidden, their joined tasks, and their projects' sessions,
 * and their subtasks only while subtask dots are shown. Unread channels and
 * direct messages are counted beside them, by `messagingUnreadStoreCreate`.
 */
export function happyAgentEntryUnreadCount(
    entry: HappyAgentDirectoryEntry,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    subtaskUnreadShown: boolean,
): number {
    let count = 0;
    for (const conversation of happyAgentNotifyingConversations(
        entry,
        visibility,
        attention,
        subtaskUnreadShown,
    ))
        if (conversation.unread) count += 1;
    return count;
}

export function happyAgentDirectoryUnreadCount(
    snapshot: HappyAgentDirectorySnapshot,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    subtaskUnreadShown: boolean,
): number {
    let count = 0;
    for (const entry of snapshot.happyAgents)
        count += happyAgentEntryUnreadCount(entry, visibility, attention, subtaskUnreadShown);
    return count;
}

/**
 * Whether one channel or direct message speaks for the window: unread, and
 * not muted. Where only mentions notify, it speaks for a mention, or when the
 * reader marked it to come back to.
 */
function happyMessagingNotifyingUnread({ membership, read }: HappyMessagingJoinedChannel): boolean {
    switch (membership.notify) {
        case "none":
            return false;
        case "mentions":
            return read.mentions > 0 || read.markedUnread;
        case "all":
            return happyMessagingUnread(read);
    }
}

/** The channels and direct messages listed in the sidebar that are waiting for the reader. */
export function happyMessagingUnreadCount(snapshot: HappyMessagingSnapshot): number {
    if (snapshot.status !== "ready") return 0;
    let count = 0;
    for (const joined of [...snapshot.channels, ...snapshot.dms])
        if (happyMessagingNotifyingUnread(joined)) count += 1;
    return count;
}

/** Each connection's waiting channels and direct messages, by connection ID. */
export type MessagingUnreadSnapshot = ReadonlyMap<string, number>;

export interface MessagingUnreadStore {
    get(): MessagingUnreadSnapshot;
    subscribe(listener: () => void): () => void;
    dispose(): void;
}

/**
 * Follows every connected server's channel list, which the connection already
 * keeps warm, so the rail and the Dock can count unread channels and direct
 * messages beside conversations. The followed stores change with the
 * directory: a connection that signs in is followed, one that goes is let go.
 */
export function messagingUnreadStoreCreate(
    directory: HappyAgentDirectoryStore,
): MessagingUnreadStore {
    const listeners = new Set<() => void>();
    const followed = new Map<
        string,
        { readonly store: HappyMessagingStore; readonly unsubscribe: () => void }
    >();
    let snapshot: MessagingUnreadSnapshot = new Map();
    const recount = (): void => {
        const next = new Map<string, number>();
        for (const [id, { store }] of followed) {
            const count = happyMessagingUnreadCount(store.get());
            if (count > 0) next.set(id, count);
        }
        if (next.size === snapshot.size && [...next].every(([id, n]) => snapshot.get(id) === n))
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const messagingOf = (entry: HappyAgentDirectoryEntry): HappyMessagingStore | undefined => {
        try {
            return entry.session?.messaging();
        } catch {
            // A session closing under the directory has no channels left to count.
            return undefined;
        }
    };
    const follow = (): void => {
        const wanted = new Map<string, HappyMessagingStore>();
        for (const entry of directory.get().happyAgents) {
            const store = messagingOf(entry);
            if (store) wanted.set(entry.id, store);
        }
        for (const [id, current] of followed)
            if (wanted.get(id) !== current.store) {
                current.unsubscribe();
                followed.delete(id);
            }
        for (const [id, store] of wanted)
            if (!followed.has(id))
                followed.set(id, { store, unsubscribe: store.subscribe(recount) });
        recount();
    };
    const directoryUnsubscribe = directory.subscribe(follow);
    follow();
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        dispose() {
            directoryUnsubscribe();
            for (const { unsubscribe } of followed.values()) unsubscribe();
            followed.clear();
            listeners.clear();
        },
    };
}

/**
 * Reconciles the Dock when the directory, listing visibility, attention
 * choices, unread channels and direct messages, or the notification switches
 * change. With the badge switched off
 * the Dock is told nothing is waiting, so no number is left on the icon.
 */
export function dockUnreadPublish(
    directory: HappyAgentDirectoryStore,
    projectsVisibility: ProjectsVisibilityStore,
    attention: HappyAgentAttentionStore,
    messagingUnread: MessagingUnreadStore,
    notifications: DesktopNotificationsStore,
    report: (count: number) => void,
): () => void {
    let published: number | undefined;
    const publish = (): void => {
        const { dockBadgeShown, subtaskUnreadShown } = notifications.get();
        let messaging = 0;
        for (const count of messagingUnread.get().values()) messaging += count;
        const count = dockBadgeShown
            ? happyAgentDirectoryUnreadCount(
                  directory.get(),
                  projectsVisibility.get(),
                  attention.get(),
                  subtaskUnreadShown,
              ) + messaging
            : 0;
        if (count === published) return;
        published = count;
        report(count);
    };
    const directoryUnsubscribe = directory.subscribe(publish);
    const visibilityUnsubscribe = projectsVisibility.subscribe(publish);
    const attentionUnsubscribe = attention.subscribe(publish);
    const messagingUnsubscribe = messagingUnread.subscribe(publish);
    const notificationsUnsubscribe = notifications.subscribe(publish);
    publish();
    return () => {
        directoryUnsubscribe();
        visibilityUnsubscribe();
        attentionUnsubscribe();
        messagingUnsubscribe();
        notificationsUnsubscribe();
    };
}
