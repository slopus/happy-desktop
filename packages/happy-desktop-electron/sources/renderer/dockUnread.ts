import type {
    DesktopNotificationsStore,
    HappyAgentArchivedAgentsSnapshot,
    HappyAgentArchivedAgentsStore,
    HappyAgentAttentionSnapshot,
    HappyAgentAttentionStore,
    ProjectsVisibilitySnapshot,
    ProjectsVisibilityStore,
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
 * and their subtasks only while subtask dots are shown. Archived rows are quiet.
 */
export function happyAgentEntryUnreadCount(
    entry: HappyAgentDirectoryEntry,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    archived: HappyAgentArchivedAgentsSnapshot,
    subtaskUnreadShown: boolean,
): number {
    let count = 0;
    for (const conversation of happyAgentNotifyingConversations(
        entry,
        visibility,
        attention,
        archived,
        subtaskUnreadShown,
    ))
        if (conversation.unread) count += 1;
    return count;
}

export function happyAgentDirectoryUnreadCount(
    snapshot: HappyAgentDirectorySnapshot,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    archived: HappyAgentArchivedAgentsSnapshot,
    subtaskUnreadShown: boolean,
): number {
    let count = 0;
    for (const entry of snapshot.happyAgents)
        count += happyAgentEntryUnreadCount(
            entry,
            visibility,
            attention,
            archived,
            subtaskUnreadShown,
        );
    return count;
}

/**
 * Reconciles the Dock when the directory, listing visibility, attention
 * choices, archived conversations, or notification switches change. With the badge switched off
 * the Dock is told nothing is waiting, so no number is left on the icon.
 */
export function dockUnreadPublish(
    directory: HappyAgentDirectoryStore,
    projectsVisibility: ProjectsVisibilityStore,
    attention: HappyAgentAttentionStore,
    archivedAgents: HappyAgentArchivedAgentsStore,
    notifications: DesktopNotificationsStore,
    report: (count: number) => void,
): () => void {
    let published: number | undefined;
    const publish = (): void => {
        const { dockBadgeShown, subtaskUnreadShown } = notifications.get();
        const count = dockBadgeShown
            ? happyAgentDirectoryUnreadCount(
                  directory.get(),
                  projectsVisibility.get(),
                  attention.get(),
                  archivedAgents.get(),
                  subtaskUnreadShown,
              )
            : 0;
        if (count === published) return;
        published = count;
        report(count);
    };
    const directoryUnsubscribe = directory.subscribe(publish);
    const visibilityUnsubscribe = projectsVisibility.subscribe(publish);
    const attentionUnsubscribe = attention.subscribe(publish);
    const archivedUnsubscribe = archivedAgents.subscribe(publish);
    const notificationsUnsubscribe = notifications.subscribe(publish);
    publish();
    return () => {
        directoryUnsubscribe();
        visibilityUnsubscribe();
        attentionUnsubscribe();
        archivedUnsubscribe();
        notificationsUnsubscribe();
    };
}
