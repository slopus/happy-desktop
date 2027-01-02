import {
    happyAgentBotSubtasks,
    happyAgentSidebarSplitIdOf,
    type HappyAgentSidebarItemKey,
    type HappyAgentSidebarVisitKey,
} from "happy-desktop-state";
import type { AppHappyAgentEntry } from "../AppHappyAgentView";
import { taskOpens } from "../teamProjects";
import type { HappyAgentRoute } from "./happyAgentRoute";

/** The bot or task whose row an address inside its workspace, or a subtask's, belongs to. */
function groupItem(
    happyAgent: Pick<AppHappyAgentEntry, "bots" | "tasks">,
    groupId: string,
    chatId: string | undefined,
): HappyAgentSidebarItemKey | undefined {
    const roots = [
        ...happyAgent.bots.map((root) => ({ key: `bot:${root.id}` as const, root })),
        ...(happyAgent.tasks ?? []).map((root) => ({ key: `task:${root.id}` as const, root })),
    ];
    const subtasksOf = (index: number) => happyAgentBotSubtasks([roots[index]!.root]);
    // A subtask is addressed by its conversation, whichever workspace it shares.
    const subtask = roots.findIndex((_, index) =>
        subtasksOf(index).some((task) => task.conversation.id === chatId),
    );
    if (subtask >= 0) return roots[subtask]!.key;
    const own = roots.find(({ root }) => root.workspaceId === groupId);
    if (own) return own.key;
    const around = roots.findIndex((_, index) =>
        subtasksOf(index).some((task) => task.workspaceId === groupId),
    );
    return around >= 0 ? roots[around]!.key : undefined;
}

/**
 * The entry of the new sidebar a place belongs to: the bot or task whose
 * conversation or file it is, the channel, or the page and everything opened
 * inside it. Undefined for a place no entry stands for, such as a project's
 * conversation, a profile, or Settings.
 */
export function happyAgentRouteItem(
    route: HappyAgentRoute,
    happyAgent: Pick<AppHappyAgentEntry, "id" | "bots" | "tasks">,
): HappyAgentSidebarItemKey | undefined {
    if (!("happyAgentId" in route) || route.happyAgentId !== happyAgent.id) return undefined;
    switch (route.kind) {
        case "chat":
        case "file":
            return groupItem(happyAgent, route.groupId, route.chatId);
        case "group":
            return groupItem(happyAgent, route.groupId, undefined);
        case "messagingChannel":
            return `channel:${route.channelId}`;
        case "vault":
            return `vault:${route.vaultId}`;
        case "inbox":
            return "nav:inbox";
        case "quests":
            return "nav:quests";
        case "automaton":
            return `automaton:${route.automatonId}`;
        case "space":
            return `space:${route.spaceId}`;
        case "widgets":
            return route.widgetId === undefined ? "nav:widgets" : `widget:${route.widgetId}`;
        case "feed":
            return "nav:activity";
        case "artifacts":
        case "artifact":
            return "nav:artifacts";
        case "spaces":
            return "nav:spaces";
        case "automations":
            return "nav:automations";
        case "files":
            return "nav:files";
        case "handbook":
            return "nav:handbook";
        case "memory":
            return "nav:memory";
        case "pipelines":
        case "pipeline":
        case "pipelineRun":
            return "nav:pipelines";
        default:
            return undefined;
    }
}

/** Where opening an entry of the new sidebar goes; undefined for one this window does not hold. */
export function happyAgentItemRoute(
    item: HappyAgentSidebarItemKey,
    happyAgent: Pick<AppHappyAgentEntry, "id" | "bots" | "tasks" | "session">,
): HappyAgentRoute | undefined {
    const happyAgentId = happyAgent.id;
    const at = item.indexOf(":");
    const id = item.slice(at + 1);
    switch (item.slice(0, at)) {
        case "bot":
        case "task": {
            const root = [
                ...(item.startsWith("bot:") ? happyAgent.bots : (happyAgent.tasks ?? [])),
            ].find((entry) => entry.id === id);
            if (!root) return undefined;
            // A project opens on its reader's own agent, which it is taken to
            // once it is made.
            const chatId = "about" in root ? taskOpens(happyAgent, root) : root.conversation.id;
            const groupId = root.workspaceId;
            return chatId === undefined
                ? { kind: "group", happyAgentId, groupId }
                : { kind: "chat", happyAgentId, groupId, chatId };
        }
        case "channel":
            return { kind: "messagingChannel", happyAgentId, channelId: id };
        case "artifact":
            return { kind: "artifact", happyAgentId, artifactId: id };
        case "vault":
            return { kind: "vault", happyAgentId, vaultId: id };
        case "agent": {
            const subtask = happyAgentBotSubtasks([
                ...happyAgent.bots,
                ...(happyAgent.tasks ?? []),
            ]).find((task) => task.conversation.id === id);
            return subtask
                ? { kind: "chat", happyAgentId, groupId: subtask.workspaceId, chatId: id }
                : undefined;
        }
        case "automaton":
            return { kind: "automaton", happyAgentId, automatonId: id };
        case "space":
            return { kind: "space", happyAgentId, spaceId: id, preview: false };
        case "widget":
            return { kind: "widgets", happyAgentId, widgetId: id };
        case "nav":
            switch (id) {
                case "activity":
                    return { kind: "feed", happyAgentId };
                case "inbox":
                case "spaces":
                    return { kind: id, happyAgentId };
                case "artifacts":
                case "automations":
                case "files":
                case "handbook":
                case "memory":
                case "pipelines":
                case "quests":
                case "widgets":
                    return { kind: id, happyAgentId };
                default:
                    return undefined;
            }
        default:
            return undefined;
    }
}

/**
 * What a visit to a place names (happy-cluster `docs/sidebar-layout.md`):
 * the entry it stands as, the artifact, vault or subtask's conversation
 * included. Undefined for a place nothing stands for, such as a profile,
 * Settings but its Plugins, or a Happy Agent's own project.
 */
export function happyAgentRouteVisit(
    route: HappyAgentRoute,
    happyAgent: Pick<AppHappyAgentEntry, "id" | "bots" | "tasks" | "taskVisiting">,
): HappyAgentSidebarVisitKey | undefined {
    // Plugins are a page of Settings, the shown server's.
    if (
        (route.kind === "settingsSection" && route.section === "plugins") ||
        route.kind === "settingsPlugin"
    )
        return "nav:plugins";
    if (!("happyAgentId" in route) || route.happyAgentId !== happyAgent.id) return undefined;
    switch (route.kind) {
        case "artifact":
            return `artifact:${route.artifactId}`;
        case "files":
            return route.surfaceId === undefined ? "nav:files" : `vault:${route.surfaceId}`;
        case "chat":
        case "file": {
            if (route.chatId === undefined) break;
            // A conversation is its bot's or task's, a task opened from a link
            // included; any other is its own, which the server makes its
            // entry's when it has one.
            const root = [
                ...happyAgent.bots.map((bot) => ({ key: `bot:${bot.id}` as const, bot })),
                ...[
                    ...(happyAgent.tasks ?? []),
                    ...(happyAgent.taskVisiting ? [happyAgent.taskVisiting] : []),
                ].map((task) => ({ key: `task:${task.id}` as const, bot: task })),
            ].find(
                ({ bot }) =>
                    bot.conversation.id === route.chatId ||
                    // A project's main agents are the project.
                    bot.subtasks.some(
                        (entry) => entry.member === true && entry.conversation.id === route.chatId,
                    ),
            );
            return root?.key ?? `agent:${route.chatId}`;
        }
        default:
            break;
    }
    const item = happyAgentRouteItem(route, happyAgent);
    return item === undefined || happyAgentSidebarSplitIdOf(item) !== undefined
        ? undefined
        : (item as HappyAgentSidebarVisitKey);
}
