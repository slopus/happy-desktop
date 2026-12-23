import { happyAgentRoutePath } from "happy-desktop-app";
import type { HappyAgentWindowShown } from "happy-desktop-state";
import { windowShortcutBlocked } from "happy-desktop-ui";
import type { DesktopChatPanelBridge, DesktopChatPanelView } from "../shared/desktopContract";
import {
    LOCAL_HAPPY_AGENT_ID,
    type HappyAgentDirectorySnapshot,
    type HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";

interface ChatPanelTarget {
    readonly happyAgentId: string;
    readonly chatId: string;
    readonly path: string;
    /** The server's own word, as the sidebar shows it. */
    readonly unread: boolean;
}

/** The Chief of Staff's conversation on the server on screen. */
function chatPanelTarget(directory: HappyAgentDirectorySnapshot): ChatPanelTarget | undefined {
    const active = directory.activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID;
    const entry = directory.happyAgents.find((candidate) => candidate.id === active);
    const list = entry?.session?.workspace.get().list;
    // The server says which bot is this person's Chief of Staff.
    const chief = list?.bots.find((bot) => bot.id === list.chiefOfStaff?.botId);
    if (!entry || !chief) return undefined;
    const { id, unread } = chief.conversation;
    return {
        happyAgentId: entry.id,
        chatId: id,
        path: happyAgentRoutePath({
            kind: "chat",
            happyAgentId: entry.id,
            groupId: chief.workspaceId,
            chatId: id,
        }),
        unread: unread === true,
    };
}

export interface ChatPanelTargetPublisher {
    /** The agent of a conversation just ended its turn, or asked something. */
    said(happyAgentId: string, chatId: string): void;
    dispose(): void;
}

/**
 * Keeps the shell told which conversation the chat panel shows and whether it
 * is unread, until stopped, and asks for a preview when the agent ends a turn
 * or asks something there, never for what was already so. `previewWanted` says
 * whether the person may be shown one of that bot's conversation now.
 */
export function chatPanelTargetPublish(
    happyAgents: Pick<HappyAgentDirectoryStore, "get" | "subscribe">,
    panel: DesktopChatPanelBridge,
    previewWanted: (happyAgentId: string, chatId: string) => boolean,
): ChatPanelTargetPublisher {
    let published: ChatPanelTarget | undefined;
    const publish = () => {
        const target = chatPanelTarget(happyAgents.get());
        const before = published;
        published = target;
        if (target?.path !== before?.path || target?.unread !== before?.unread)
            panel.targetSet(target?.path, target?.unread === true);
    };
    const dispose = happyAgents.subscribe(publish);
    // A page that starts afresh knows of none yet, whatever the one before it said.
    panel.targetSet(undefined, false);
    publish();
    return {
        said(happyAgentId, chatId) {
            if (published?.happyAgentId !== happyAgentId || published.chatId !== chatId) return;
            if (previewWanted(happyAgentId, chatId)) panel.previewAsk();
        },
        dispose,
    };
}

/** The chat panel, from inside its own window. */
export interface DesktopChatPanelWindow {
    /** It is open; a preview does not count, so it leaves what it shows unread. */
    readonly shown: HappyAgentWindowShown;
    readonly previewAsked: HappyAgentWindowShown;
    hide(): void;
    previewOpen(): void;
    previewSet(height: number | undefined): void;
    heightSet(height: number): void;
    dispose(): void;
}

export function desktopChatPanelWindowCreate(
    panel: DesktopChatPanelBridge,
): DesktopChatPanelWindow {
    let view: DesktopChatPanelView = "away";
    const listeners = new Set<() => void>();
    const viewUnsubscribe = panel.viewSubscribe((next) => {
        if (next === "open") messageFocus();
        if (next === view) return;
        view = next;
        for (const listener of listeners) listener();
    });
    const viewIs = (wanted: DesktopChatPanelView): HappyAgentWindowShown => ({
        get: () => view === wanted,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    });
    // Escape belongs first to whatever is open in the chat, and to a turn that
    // is running, which it stops. What was open is seen before any of them
    // answers, since answering closes it; the panel is put away only by a press
    // that nothing took.
    let open = false;
    const escapeSeen = (event: KeyboardEvent): void => {
        if (event.key !== "Escape") return;
        const owned =
            event.target instanceof Element && event.target.closest("[data-escape-own]") !== null;
        open = owned || windowShortcutBlocked();
    };
    const escapeLeft = (event: KeyboardEvent): void => {
        if (event.key !== "Escape" || event.defaultPrevented || open) return;
        if (event.isComposing || event.keyCode === 229 || event.repeat) return;
        event.preventDefault();
        panel.hide();
    };
    window.addEventListener("keydown", escapeSeen, true);
    window.addEventListener("keydown", escapeLeft);
    return {
        shown: viewIs("open"),
        previewAsked: viewIs("preview"),
        hide: () => panel.hide(),
        previewOpen: () => panel.previewOpen(),
        previewSet: (height) => panel.previewSet(height),
        heightSet: (height) => panel.heightSet(height),
        dispose() {
            viewUnsubscribe();
            window.removeEventListener("keydown", escapeSeen, true);
            window.removeEventListener("keydown", escapeLeft);
        },
    };
}

/** Puts the cursor in the message field, unless something is open over it. */
function messageFocus(): void {
    if (windowShortcutBlocked()) return;
    document
        .querySelector<HTMLInputElement>('[data-happy-desktop-ui="chat-panel-input"]')
        ?.focus({ preventScroll: true });
}
