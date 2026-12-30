import { happyAgentFileLinkParse, happyMessageLinkParse, parseHappyUrl } from "happy-desktop-state";
import { happyAgentHistoryCreate, type HappyAgentRouterHistory } from "./happyAgentHistory";
import { happyAgentRoutePathParse, type HappyAgentRoute } from "./happyAgentRoute";

/** What a window showing one conversation does with everything that is not it. */
export interface HappyAgentChatWindow {
    /**
     * Offered every Happy link followed in the window. `true` means it leads
     * away from the conversation and was opened elsewhere.
     */
    linkTake(url: string): boolean;
    /** Whether a Happy link opens in this window, on its conversation or beside it. */
    linkHere(url: string): boolean;
    /** The conversation shown, when it is an agent's rather than one among people. */
    readonly agentId?: string;
    /** Closes the window. */
    close(): void;
}

/** A place that is not the window's conversation: a route path, or the link that names it. */
export type HappyAgentChatWindowTarget =
    | { readonly kind: "route"; readonly path: string }
    | { readonly kind: "link"; readonly url: string };

/**
 * The navigation of a window that shows one conversation and nothing else. The
 * conversation and the files opened over it are its whole stack: any other
 * place is handed to `elsewhereOpen` and the window stays where it is. Once
 * the conversation is no longer the reader's, there is nothing left to show,
 * and the window closes. Undefined for a path that is no conversation.
 */
export function happyAgentChatWindowCreate(input: {
    readonly path: string;
    readonly elsewhereOpen: (target: HappyAgentChatWindowTarget) => void;
    readonly close: () => void;
}):
    | {
          readonly happyAgentId: string;
          /** The conversation's own place. */
          readonly route: Extract<HappyAgentRoute, { kind: "chat" | "messagingChannel" }>;
          readonly history: HappyAgentRouterHistory;
          readonly chatWindow: HappyAgentChatWindow;
          /** Whether a session is the conversation this window shows. */
          readonly sessionHere: (sessionId: string) => boolean;
      }
    | undefined {
    const subject = happyAgentRoutePathParse(input.path);
    if (subject?.kind !== "chat" && subject?.kind !== "messagingChannel") return undefined;
    const sessionHere = (sessionId: string): boolean =>
        subject.kind === "chat" && subject.chatId === sessionId;
    const routeHere = (route: HappyAgentRoute | undefined): boolean => {
        if (route?.kind === "messagingChannel")
            return (
                subject.kind === "messagingChannel" &&
                route.happyAgentId === subject.happyAgentId &&
                route.channelId === subject.channelId
            );
        if (route?.kind !== "chat" && route?.kind !== "file") return false;
        if (subject.kind !== "chat" || route.happyAgentId !== subject.happyAgentId) return false;
        // A file opened with no chat behind it is still over this one.
        return route.chatId === undefined
            ? route.groupId === subject.groupId
            : sessionHere(route.chatId);
    };
    const history = happyAgentHistoryCreate({ browser: false, initialEntries: [subject] });
    history.block({
        blockerFn: ({ nextLocation }) => {
            const path = nextLocation.pathname;
            if (routeHere(happyAgentRoutePathParse(path))) return false;
            input.elsewhereOpen({ kind: "route", path });
            return true;
        },
    });
    const linkHere = (url: string): boolean => {
        // A file and an artifact open beside the conversation.
        if (happyAgentFileLinkParse(url) !== undefined) return true;
        const link = parseHappyUrl(url);
        if (link?.type === "settings" && link.page === "notifications") return true;
        // A quest, mission or task opens over the conversation.
        if (link?.type === "questNode") return true;
        if (link?.type === "reference") {
            if (link.reference.kind === "artifact") return true;
            if (link.reference.kind === "agent" && sessionHere(link.reference.id)) return true;
        }
        const message = happyMessageLinkParse(url);
        if (message?.kind === "agent") return sessionHere(message.agentId);
        return (
            message?.kind === "channel" &&
            subject.kind === "messagingChannel" &&
            subject.channelId === message.channelId
        );
    };
    // A step is only refused before it is taken; a conversation that stopped
    // being the reader's is taken out of the stack, which lands off it.
    let closed = false;
    history.subscribe(() => {
        if (closed || routeHere(happyAgentRoutePathParse(history.location.pathname))) return;
        closed = true;
        input.close();
    });
    return {
        happyAgentId: subject.happyAgentId,
        route: subject,
        history,
        sessionHere,
        chatWindow: {
            linkTake(url) {
                if (linkHere(url)) return false;
                input.elsewhereOpen({ kind: "link", url });
                return true;
            },
            linkHere,
            ...(subject.kind === "chat" ? { agentId: subject.chatId } : {}),
            close: input.close,
        },
    };
}
