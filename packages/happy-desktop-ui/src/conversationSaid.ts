import { noticeInformational, type ConversationEntry } from "happy-desktop-state";

/** Tool calls that only report progress: nothing in them was put in front of the reader. */
const PROGRESS_PRESENTATIONS: ReadonlySet<string> = new Set([
    "checkout",
    "agentSpawn",
    "compaction",
    "exploration",
    "fileDiff",
    "execCommand",
    "backgroundTerminalInteraction",
    "search",
]);

/**
 * What was said in a conversation, for a surface that shows no work: messages,
 * what the agent showed, what it asks, and what went wrong. Its steps, its
 * status lines and ordinary service rows are left out.
 */
export function conversationEntriesSaid(
    entries: readonly ConversationEntry[],
): readonly ConversationEntry[] {
    return entries.filter(entrySaid);
}

function entrySaid(entry: ConversationEntry): boolean {
    switch (entry.kind) {
        case "message":
            return (
                entry.message.deleted === true ||
                entry.message.text.trim().length > 0 ||
                entry.message.attachments.length > 0
            );
        case "agentActivity": {
            if (entry.shownAlone || entry.own) return true;
            if (entry.activity.kind !== "tool") return false;
            const { presentation, status } = entry.activity.tool;
            return (
                status === "awaitingApproval" ||
                (presentation !== undefined && !PROGRESS_PRESENTATIONS.has(presentation.type))
            );
        }
        case "notice":
            return !noticeInformational(entry) && entry.variant !== "configuration";
        case "turnStatus":
        case "delegation":
        case "summary":
        case "historyGap":
        case "unreadDivider":
            return false;
        default:
            return true;
    }
}

/**
 * Whether the reader waits on words that have not started: the agent works,
 * and the newest thing in the conversation is not a reply of its own. A reply
 * just finished waits on nothing until the agent's next step says it goes on,
 * so its end never shows the dots for a moment.
 */
export function conversationReplyAwaited(
    transcript: readonly ConversationEntry[],
    running: boolean,
): boolean {
    const newest = transcript.at(-1);
    return (
        running &&
        !(
            newest?.kind === "message" &&
            newest.message.sender?.kind === "agent" &&
            newest.message.text.trim().length > 0
        )
    );
}
