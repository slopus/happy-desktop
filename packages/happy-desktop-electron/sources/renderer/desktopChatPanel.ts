import { happyAgentRoutePath } from "happy-desktop-app";
import type { HappyAgentWindowShown } from "happy-desktop-state";
import { windowShortcutBlocked } from "happy-desktop-ui";
import type { DesktopChatPanelBridge } from "../shared/desktopContract";
import {
    LOCAL_HAPPY_AGENT_ID,
    type HappyAgentDirectorySnapshot,
    type HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";

/** The Chief of Staff's conversation on the server on screen, by its route path. */
function chatPanelTarget(directory: HappyAgentDirectorySnapshot): string | undefined {
    const active = directory.activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID;
    const entry = directory.happyAgents.find((candidate) => candidate.id === active);
    const list = entry?.session?.workspace.get().list;
    // The server says which bot is this person's Chief of Staff.
    const chief = list?.bots.find((bot) => bot.id === list.chiefOfStaff?.botId);
    if (!entry || !chief) return undefined;
    return happyAgentRoutePath({
        kind: "chat",
        happyAgentId: entry.id,
        groupId: chief.workspaceId,
        chatId: chief.conversation.id,
    });
}

/** Keeps the shell told which conversation the chat panel shows, until stopped. */
export function chatPanelTargetPublish(
    happyAgents: Pick<HappyAgentDirectoryStore, "get" | "subscribe">,
    panel: DesktopChatPanelBridge,
): () => void {
    let published: string | undefined;
    const publish = () => {
        const target = chatPanelTarget(happyAgents.get());
        if (target === published) return;
        published = target;
        panel.targetSet(target);
    };
    const unsubscribe = happyAgents.subscribe(publish);
    // A page that starts afresh knows of none yet, whatever the one before it said.
    panel.targetSet(undefined);
    publish();
    return unsubscribe;
}

/** The chat panel, from inside its own window. */
export interface DesktopChatPanelWindow {
    readonly shown: HappyAgentWindowShown;
    hide(): void;
    heightSet(height: number): void;
    dispose(): void;
}

export function desktopChatPanelWindowCreate(
    panel: DesktopChatPanelBridge,
): DesktopChatPanelWindow {
    let shown = false;
    const listeners = new Set<() => void>();
    const shownUnsubscribe = panel.shownSubscribe((next) => {
        if (next) messageFocus();
        if (next === shown) return;
        shown = next;
        for (const listener of listeners) listener();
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
        shown: {
            get: () => shown,
            subscribe(listener) {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
        },
        hide: () => panel.hide(),
        heightSet: (height) => panel.heightSet(height),
        dispose() {
            shownUnsubscribe();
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
