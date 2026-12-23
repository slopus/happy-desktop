import type { HappyAgentRoute } from "happy-desktop-app";
import type {
    HappyAgentGroupId,
    HappyAgentWorkspaceMemoryDocument,
    HappyAgentWorkspaceMemoryPersistence,
} from "happy-desktop-state";

/** Where chat windows on one connection keep what each remembers. */
export function desktopChatWindowMemoryKey(happyAgentId: string): string {
    return `happy.happy-agent.chat-window-memory.v1:${happyAgentId}`;
}

type Kept = { readonly [conversationId: string]: HappyAgentWorkspaceMemoryDocument | undefined };

/**
 * Where a chat window keeps how its one conversation was left: what is open
 * beside it, and the quotes and the message carried in its unsent draft. The main window writes its own
 * record whole, so this one is apart from it, and holds nothing of any other
 * conversation. A conversation first given a window opens as the main window
 * has it.
 */
export function desktopChatWindowMemoryPersistence(
    route: Extract<HappyAgentRoute, { kind: "chat" | "messagingChannel" }>,
    main: Pick<HappyAgentWorkspaceMemoryPersistence, "read">,
): HappyAgentWorkspaceMemoryPersistence {
    const key = desktopChatWindowMemoryKey(route.happyAgentId);
    const conversationId = route.kind === "chat" ? route.chatId : route.channelId;
    const groupId = route.kind === "chat" ? (route.groupId as HappyAgentGroupId) : undefined;
    const kept = (): Kept => {
        try {
            const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
            return typeof value === "object" && value !== null ? (value as Kept) : {};
        } catch {
            return {};
        }
    };
    const own = (document: HappyAgentWorkspaceMemoryDocument) => {
        const group = groupId === undefined ? undefined : document.groups[groupId];
        return {
            groups: groupId === undefined || group === undefined ? {} : { [groupId]: group },
            taskLayouts: (document.taskLayouts ?? []).filter(
                (layout) => layout.agentId === conversationId,
            ),
            quoteDrafts: (document.quoteDrafts ?? []).filter(
                (draft) => draft.draftId === conversationId || draft.draftId === groupId,
            ),
            carriedDrafts: (document.carriedDrafts ?? []).filter(
                (draft) => draft.draftId === conversationId,
            ),
        } satisfies HappyAgentWorkspaceMemoryDocument;
    };
    return {
        read() {
            const remembered = kept()[conversationId];
            if (remembered) return remembered;
            const document = main.read();
            return document ? own(document) : undefined;
        },
        write(document) {
            try {
                // Read again each time: every chat window writes this record.
                localStorage.setItem(
                    key,
                    JSON.stringify({ ...kept(), [conversationId]: own(document) }),
                );
            } catch {
                // A storage-denied window remembers for as long as it stays open.
            }
        },
    };
}
