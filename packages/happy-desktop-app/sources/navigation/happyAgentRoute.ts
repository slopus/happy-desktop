import { happyAgentSpaceIdValid, type HappyAgentFileTabKind } from "happy-desktop-state";

/** What the quest window shows over a page: a node with one of its posts, or the team's view settings. */
export type HappyAgentQuestPlace =
    | {
          readonly kind: "node";
          readonly questId: string;
          readonly nodeId: string;
          readonly postId?: string;
      }
    | { readonly kind: "view" };

/** The pages a project has beside its conversations. */
const HAPPY_AGENT_PROJECT_PAGES = ["tasks"] as const;
export type HappyAgentProjectPageId = (typeof HAPPY_AGENT_PROJECT_PAGES)[number];

/** A project's page written into an address, or nothing for one this build lacks. */
export function happyAgentProjectPageIdParse(
    value: string | undefined,
): HappyAgentProjectPageId | undefined {
    return HAPPY_AGENT_PROJECT_PAGES.find((page) => page === value);
}

/** Carried by the pages the quest window opens over, so a reload or a link reopens it. */
interface HappyAgentQuestOver {
    readonly quest?: HappyAgentQuestPlace;
}

/**
 * Every place this window can be, as a value. Paths and stored records are only
 * how a place is rendered for the router and written down; both parse back into
 * this union, which is where a place is defined.
 *
 * That is what lets a place be reasoned about instead of pattern-matched: asking
 * whether an address is inside a group compares two fields, rather than re-running
 * a path through the router's matcher and hoping it decodes the same way.
 *
 * A place is its identifiers and nothing else — no query, no fragment. Anything a
 * route must carry becomes a field here.
 */
export type HappyAgentRoute =
    /** One machine's published artifacts, newest first. */
    | { readonly kind: "artifacts"; readonly happyAgentId: string }
    /** One artifact on one machine, open in the viewer. */
    | { readonly kind: "artifact"; readonly happyAgentId: string; readonly artifactId: string }
    | { readonly kind: "spaces"; readonly happyAgentId: string }
    | {
          readonly kind: "space";
          readonly happyAgentId: string;
          readonly spaceId: string;
          readonly preview: boolean;
      }
    | { readonly kind: "blueprint" }
    /**
     * Where a new bot is named. The machine is in the address because the bot
     * will live on that machine, so the window's back and forward move between
     * machines' naming surfaces rather than between two views of one ambiguous
     * form.
     */
    | { readonly kind: "botCreate"; readonly happyAgentId: string }
    | ({
          readonly kind: "chat";
          readonly happyAgentId: string;
          readonly groupId: string;
          readonly chatId: string;
      } & HappyAgentQuestOver)
    | { readonly kind: "chats" }
    /**
     * Where a bug report is made: a task on the addressed machine, with a
     * draft of its own beside the ordinary new task's.
     */
    | { readonly kind: "bugReportCreate"; readonly happyAgentId: string }
    /** One machine's feed for the reader: what happened there, newest change first. */
    | { readonly kind: "feed"; readonly happyAgentId: string }
    | ({
          readonly kind: "file";
          readonly happyAgentId: string;
          readonly groupId: string;
          /** The session visible behind the file, absent in an empty workspace. */
          readonly chatId?: string;
          readonly fileKind: HappyAgentFileTabKind;
          readonly path: string;
      } & HappyAgentQuestOver)
    | { readonly kind: "group"; readonly happyAgentId: string; readonly groupId: string }
    /** One of a project's own pages, which everyone in it shares, such as its task list. */
    | {
          readonly kind: "projectPage";
          readonly happyAgentId: string;
          readonly groupId: string;
          readonly pageId: HappyAgentProjectPageId;
      }
    | { readonly kind: "home" }
    | { readonly kind: "inbox"; readonly happyAgentId: string }
    /** The plugins one machine offers and its team installed. */
    | { readonly kind: "plugins"; readonly happyAgentId: string }
    /** One plugin on one machine, with its installations. */
    | { readonly kind: "plugin"; readonly happyAgentId: string; readonly pluginId: string }
    /** The pipelines a Happy Cloud server runs. */
    | { readonly kind: "pipelines"; readonly happyAgentId: string }
    /** A Happy Cloud server's handbook, with one item open when `itemId` names it. */
    | { readonly kind: "handbook"; readonly happyAgentId: string; readonly itemId?: string }
    /** What a Happy Cloud server's memory holds, with one entity selected when `entityId` names it. */
    | { readonly kind: "memory"; readonly happyAgentId: string; readonly entityId?: string }
    /**
     * Every vault on a Happy Cloud server, with one open when `surfaceId` names
     * it, on the folder or file `itemId` names in it.
     */
    | {
          readonly kind: "files";
          readonly happyAgentId: string;
          readonly surfaceId?: string;
          readonly itemId?: string;
      }
    /** One vault on a Happy Cloud server as its own tab, on the folder or file `itemId` names in it. */
    | {
          readonly kind: "vault";
          readonly happyAgentId: string;
          readonly vaultId: string;
          readonly itemId?: string;
      }
    /** One pipeline on one server: its graph and history. */
    | { readonly kind: "pipeline"; readonly happyAgentId: string; readonly pipelineId: string }
    /** One run of a pipeline on one server, live. A run is addressed alone, as a child run's parent links to it. */
    | { readonly kind: "pipelineRun"; readonly happyAgentId: string; readonly runId: string }
    /** Every automation on a Happy Cloud server. */
    | { readonly kind: "automations"; readonly happyAgentId: string }
    /** Every widget on a Happy Cloud server, with one brought into view when `widgetId` names it. */
    | { readonly kind: "widgets"; readonly happyAgentId: string; readonly widgetId?: string }
    /** One automaton on a Happy Cloud server: its canvas and its chat. */
    | {
          readonly kind: "automaton";
          readonly happyAgentId: string;
          readonly automatonId: string;
      }
    | { readonly kind: "happyAgent"; readonly happyAgentId: string }
    | { readonly kind: "settings" }
    | { readonly kind: "settingsSection"; readonly section: string }
    /**
     * One plugin of this window's Happy Agent, open inside Settings › Plugins;
     * with an installation, that one's setup open over it.
     */
    | {
          readonly kind: "settingsPlugin";
          readonly pluginId: string;
          readonly installationId?: string;
      }
    /** Where one handbook page used to be addressed; it opens in the handbook now. */
    | { readonly kind: "settingsHandbookItem"; readonly itemId: string }
    /** One Happy Cloud computer's system monitor, open inside Settings › Compute. */
    | { readonly kind: "settingsComputerMonitor"; readonly computerId: string }
    /** One Happy Cloud secret, open inside Settings › Secrets. */
    | { readonly kind: "settingsClusterSecret"; readonly secretId: string }
    /**
     * One shared Surface on one machine, such as a todo list — with its shared
     * chat open beside it when `chat` names the conversation the chat is. A Happy
     * Cloud server has none: there it is an older address, which leaves for the
     * vault, channel or artifact its ID names.
     */
    | {
          readonly kind: "surface";
          readonly happyAgentId: string;
          readonly surfaceId: string;
          readonly chat?: { readonly groupId: string; readonly chatId: string };
      }
    /** Where a new task is made, on the machine it will live on, as a bot is. */
    | { readonly kind: "taskCreate"; readonly happyAgentId: string }
    /** A channel or direct conversation on a Happy Cloud server. */
    | ({
          readonly kind: "messagingChannel";
          readonly happyAgentId: string;
          readonly channelId: string;
      } & HappyAgentQuestOver)
    /** One person's profile on a Happy Cloud server. */
    | { readonly kind: "userProfile"; readonly happyAgentId: string; readonly userId: string }
    /** Every quest agents made on a Happy Cloud server. */
    | ({ readonly kind: "quests"; readonly happyAgentId: string } & HappyAgentQuestOver)
    /**
     * A link's page on one of a Happy Cloud server's computers. Being here
     * loads nothing: the page opens only once the reader has clicked the link.
     */
    | {
          readonly kind: "computerLink";
          readonly happyAgentId: string;
          readonly computerId: string;
          readonly address: string;
      };

/** A page the quest window opens over. */
export type HappyAgentQuestBase = Extract<
    HappyAgentRoute,
    { kind: "quests" | "chat" | "file" | "messagingChannel" }
>;

function questBaseIs(route: HappyAgentRoute): route is HappyAgentQuestBase {
    return (
        route.kind === "quests" ||
        route.kind === "chat" ||
        route.kind === "file" ||
        route.kind === "messagingChannel"
    );
}

/** What the quest window shows at a place, or undefined while it is closed. */
export function happyAgentRouteQuest(
    route: HappyAgentRoute | undefined,
): HappyAgentQuestPlace | undefined {
    return route !== undefined && questBaseIs(route) ? route.quest : undefined;
}

/** The page itself, with no quest window over it. */
export function happyAgentRoutePage(route: HappyAgentRoute): HappyAgentRoute {
    if (!questBaseIs(route) || route.quest === undefined) return route;
    const { quest: _quest, ...page } = route;
    return page;
}

/** The quest window over the page shown, or over the Quests page where that one carries none. */
export function happyAgentRouteWithQuest(
    route: HappyAgentRoute | undefined,
    happyAgentId: string,
    quest: HappyAgentQuestPlace,
): HappyAgentQuestBase {
    const page = route && happyAgentRoutePage(route);
    return page && questBaseIs(page) && page.happyAgentId === happyAgentId
        ? { ...page, quest }
        : { kind: "quests", happyAgentId, quest };
}

/** The place a window opens on before it has been anywhere. */
export const HAPPY_AGENT_ROUTE_HOME: HappyAgentRoute = { kind: "home" };

/**
 * The path the router addresses this place by. Identifiers are encoded because
 * they are values, not path syntax: one containing a slash names one thing, and
 * must not read as two segments.
 */
export function happyAgentRoutePath(route: HappyAgentRoute): string {
    const page = happyAgentRoutePagePath(route);
    const quest = happyAgentRouteQuest(route);
    if (quest === undefined) return page;
    if (quest.kind === "view") return `${page}/quest/view`;
    const part = encodeURIComponent;
    const post = quest.postId === undefined ? "" : `/${part(quest.postId)}`;
    return `${page}/quest/${part(quest.questId)}/${part(quest.nodeId)}${post}`;
}

function happyAgentRoutePagePath(route: HappyAgentRoute): string {
    const part = encodeURIComponent;
    switch (route.kind) {
        case "spaces":
            return `/spaces/${part(route.happyAgentId)}`;
        case "space":
            return `/spaces/${part(route.happyAgentId)}/${part(route.spaceId)}${route.preview ? "/preview" : ""}`;
        case "artifacts":
            return `/artifacts/${part(route.happyAgentId)}`;
        case "artifact":
            return `/artifacts/${part(route.happyAgentId)}/${part(route.artifactId)}`;
        case "blueprint":
            return "/blueprint";
        case "botCreate":
            return `/bots/new/${part(route.happyAgentId)}`;
        case "chat":
            return `/chats/${part(route.happyAgentId)}/${part(route.groupId)}/${part(route.chatId)}`;
        case "chats":
            return "/chats";
        case "bugReportCreate":
            return `/bug-reports/new/${part(route.happyAgentId)}`;
        case "feed":
            return `/feed/${part(route.happyAgentId)}`;
        case "file": {
            const parent = route.chatId ? `/${part(route.chatId)}` : "";
            return `/chats/${part(route.happyAgentId)}/${part(route.groupId)}${parent}/file/${part(route.fileKind)}/${part(route.path)}`;
        }
        case "group":
            return `/chats/${part(route.happyAgentId)}/${part(route.groupId)}`;
        case "projectPage":
            return `/chats/${part(route.happyAgentId)}/${part(route.groupId)}/page/${part(route.pageId)}`;
        case "home":
            return "/";
        case "inbox":
            return `/inbox/${part(route.happyAgentId)}`;
        case "plugins":
            return `/plugins/${part(route.happyAgentId)}`;
        case "plugin":
            return `/plugins/${part(route.happyAgentId)}/${part(route.pluginId)}`;
        case "pipelines":
            return `/pipelines/${part(route.happyAgentId)}`;
        case "handbook":
            return route.itemId === undefined
                ? `/handbook/${part(route.happyAgentId)}`
                : `/handbook/${part(route.happyAgentId)}/${part(route.itemId)}`;
        case "memory":
            return route.entityId === undefined
                ? `/memory/${part(route.happyAgentId)}`
                : `/memory/${part(route.happyAgentId)}/${part(route.entityId)}`;
        case "files":
            return route.surfaceId === undefined
                ? `/files/${part(route.happyAgentId)}`
                : route.itemId === undefined
                  ? `/files/${part(route.happyAgentId)}/${part(route.surfaceId)}`
                  : `/files/${part(route.happyAgentId)}/${part(route.surfaceId)}/${part(route.itemId)}`;
        case "vault":
            return route.itemId === undefined
                ? `/vaults/${part(route.happyAgentId)}/${part(route.vaultId)}`
                : `/vaults/${part(route.happyAgentId)}/${part(route.vaultId)}/${part(route.itemId)}`;
        case "pipeline":
            return `/pipelines/${part(route.happyAgentId)}/${part(route.pipelineId)}`;
        case "pipelineRun":
            return `/pipeline-runs/${part(route.happyAgentId)}/${part(route.runId)}`;
        case "automations":
            return `/automata/${part(route.happyAgentId)}`;
        case "widgets":
            return route.widgetId === undefined
                ? `/widgets/${part(route.happyAgentId)}`
                : `/widgets/${part(route.happyAgentId)}/${part(route.widgetId)}`;
        case "automaton":
            return `/automata/${part(route.happyAgentId)}/${part(route.automatonId)}`;
        case "happyAgent":
            return `/chats/${part(route.happyAgentId)}`;
        case "settings":
            return "/settings";
        case "settingsSection":
            return `/settings/${part(route.section)}`;
        case "settingsPlugin":
            return route.installationId === undefined
                ? `/settings/plugins/${part(route.pluginId)}`
                : `/settings/plugins/${part(route.pluginId)}/${part(route.installationId)}`;
        case "settingsHandbookItem":
            return `/settings/handbook/${part(route.itemId)}`;
        case "settingsComputerMonitor":
            return `/settings/compute/${part(route.computerId)}/monitor`;
        case "messagingChannel":
            return `/messaging/${part(route.happyAgentId)}/${part(route.channelId)}`;
        case "settingsClusterSecret":
            return `/settings/secrets/${part(route.secretId)}`;
        case "surface": {
            const chat = route.chat
                ? `/chat/${part(route.chat.groupId)}/${part(route.chat.chatId)}`
                : "";
            return `/surfaces/${part(route.happyAgentId)}/${part(route.surfaceId)}${chat}`;
        }
        case "taskCreate":
            return `/tasks/new/${part(route.happyAgentId)}`;
        case "userProfile":
            return `/people/${part(route.happyAgentId)}/${part(route.userId)}`;
        case "quests":
            return `/quests/${part(route.happyAgentId)}`;
        case "computerLink":
            return `/computer-links/${part(route.happyAgentId)}/${part(route.computerId)}/${part(route.address)}`;
    }
}

/** The segments of a path, decoded, with any query or fragment dropped. */
function segmentsOf(pathname: string): string[] | undefined {
    const cut = pathname.search(/[?#]/);
    const path = cut === -1 ? pathname : pathname.slice(0, cut);
    if (!path.startsWith("/")) return undefined;
    const parts = path.slice(1).split("/").filter(Boolean);
    try {
        return parts.map(decodeURIComponent);
    } catch {
        // A path holding a broken escape names nothing this router can address.
        return undefined;
    }
}

/** The segments a quest window adds to its page's, read off the end of a path. */
function questPlaceSplit(
    segments: readonly string[],
): { readonly page: readonly string[]; readonly quest: HappyAgentQuestPlace } | undefined {
    // The page comes first, and a page is never addressed by one word.
    const at = segments.lastIndexOf("quest");
    if (at < 2) return undefined;
    const page = segments.slice(0, at);
    const [questId, nodeId, postId, ...more] = segments.slice(at + 1);
    if (questId === "view" && nodeId === undefined) return { page, quest: { kind: "view" } };
    if (questId === undefined || nodeId === undefined || more.length > 0) return undefined;
    return {
        page,
        quest: { kind: "node", questId, nodeId, ...(postId === undefined ? {} : { postId }) },
    };
}

/** A file presentation written into an address, or nothing for an unknown value. */
function fileKindOf(value: string | undefined): HappyAgentFileTabKind | undefined {
    return value === "file" || value === "diff" || value === "media" || value === "document"
        ? value
        : undefined;
}

/**
 * The place a path addresses, or nothing. This is where an address stops being
 * text and becomes one of the places above; a path matching no route is refused
 * here rather than carried around as a string that might be one.
 */
export function happyAgentRoutePathParse(pathname: string): HappyAgentRoute | undefined {
    const segments = segmentsOf(pathname);
    if (segments === undefined) return undefined;
    const split = questPlaceSplit(segments);
    if (split) {
        const page = segmentsParse(split.page);
        if (page && questBaseIs(page)) return { ...page, quest: split.quest };
    }
    return segmentsParse(segments);
}

function segmentsParse(segments: readonly string[]): HappyAgentRoute | undefined {
    const [head, first, second, third, fourth, fifth, sixth] = segments;
    if (head === undefined) return HAPPY_AGENT_ROUTE_HOME;
    switch (head) {
        case "spaces":
            if (!first || segments.length > 4 || (third !== undefined && third !== "preview"))
                return undefined;
            if (!second) return { kind: "spaces", happyAgentId: first };
            return happyAgentSpaceIdValid(second)
                ? {
                      kind: "space",
                      happyAgentId: first,
                      spaceId: second,
                      preview: third === "preview",
                  }
                : undefined;
        case "artifacts":
            if (first === undefined || segments.length > 3) return undefined;
            return second === undefined
                ? { kind: "artifacts", happyAgentId: first }
                : { artifactId: second, kind: "artifact", happyAgentId: first };
        case "blueprint":
            return segments.length === 1 ? { kind: "blueprint" } : undefined;
        case "bug-reports":
            return first === "new" && second !== undefined && segments.length === 3
                ? { kind: "bugReportCreate", happyAgentId: second }
                : undefined;
        case "bots":
            return first === "new" && second !== undefined && segments.length === 3
                ? { kind: "botCreate", happyAgentId: second }
                : undefined;
        case "chats":
            if (first === undefined) return { kind: "chats" };
            if (second === undefined) return { kind: "happyAgent", happyAgentId: first };
            if (third === undefined) return { kind: "group", groupId: second, happyAgentId: first };
            if (third === "file" && segments.length === 6) {
                const fileKind = fileKindOf(fourth);
                return fileKind && fifth
                    ? {
                          fileKind,
                          groupId: second,
                          kind: "file",
                          happyAgentId: first,
                          path: fifth,
                      }
                    : undefined;
            }
            if (fourth === undefined)
                return { chatId: third, groupId: second, kind: "chat", happyAgentId: first };
            if (third === "page" && segments.length === 5) {
                const pageId = happyAgentProjectPageIdParse(fourth);
                return (
                    pageId && { groupId: second, kind: "projectPage", happyAgentId: first, pageId }
                );
            }
            if (fourth === "file" && segments.length === 7) {
                const fileKind = fileKindOf(fifth);
                return fileKind && sixth
                    ? {
                          chatId: third,
                          fileKind,
                          groupId: second,
                          kind: "file",
                          happyAgentId: first,
                          path: sixth,
                      }
                    : undefined;
            }
            return undefined;
        case "feed":
            return first !== undefined && segments.length === 2
                ? { kind: "feed", happyAgentId: first }
                : undefined;
        case "inbox":
            return first !== undefined && segments.length === 2
                ? { kind: "inbox", happyAgentId: first }
                : undefined;
        case "plugins":
            if (first === undefined || segments.length > 3) return undefined;
            return second === undefined
                ? { kind: "plugins", happyAgentId: first }
                : { kind: "plugin", happyAgentId: first, pluginId: second };
        case "pipelines":
            if (first === undefined || segments.length > 3) return undefined;
            return second === undefined
                ? { kind: "pipelines", happyAgentId: first }
                : { kind: "pipeline", happyAgentId: first, pipelineId: second };
        case "handbook":
            if (first === undefined || segments.length > 3) return undefined;
            return second === undefined
                ? { kind: "handbook", happyAgentId: first }
                : { kind: "handbook", happyAgentId: first, itemId: second };
        case "memory":
            if (first === undefined || segments.length > 3) return undefined;
            return second === undefined
                ? { kind: "memory", happyAgentId: first }
                : { kind: "memory", happyAgentId: first, entityId: second };
        case "files":
            if (first === undefined || segments.length > 4) return undefined;
            return second === undefined
                ? { kind: "files", happyAgentId: first }
                : third === undefined
                  ? { kind: "files", happyAgentId: first, surfaceId: second }
                  : { kind: "files", happyAgentId: first, surfaceId: second, itemId: third };
        case "vaults":
            if (first === undefined || second === undefined || segments.length > 4)
                return undefined;
            return third === undefined
                ? { kind: "vault", happyAgentId: first, vaultId: second }
                : { kind: "vault", happyAgentId: first, vaultId: second, itemId: third };
        case "automata":
            if (first === undefined || segments.length > 3) return undefined;
            return second === undefined
                ? { kind: "automations", happyAgentId: first }
                : { kind: "automaton", happyAgentId: first, automatonId: second };
        case "widgets":
            if (first === undefined || segments.length > 3) return undefined;
            return second === undefined
                ? { kind: "widgets", happyAgentId: first }
                : { kind: "widgets", happyAgentId: first, widgetId: second };
        case "pipeline-runs":
            return first !== undefined && second !== undefined && segments.length === 3
                ? { kind: "pipelineRun", happyAgentId: first, runId: second }
                : undefined;
        case "people":
            return first !== undefined && second !== undefined && segments.length === 3
                ? { kind: "userProfile", happyAgentId: first, userId: second }
                : undefined;
        case "quests":
            return first !== undefined && segments.length === 2
                ? { kind: "quests", happyAgentId: first }
                : undefined;
        case "computer-links":
            return first && second && third && segments.length === 4
                ? { kind: "computerLink", happyAgentId: first, computerId: second, address: third }
                : undefined;
        case "settings":
            if (first === undefined) return { kind: "settings" };
            if (first === "plugins" && second !== undefined && segments.length === 3)
                return { kind: "settingsPlugin", pluginId: second };
            if (first === "plugins" && second !== undefined && third && segments.length === 4)
                return { kind: "settingsPlugin", pluginId: second, installationId: third };
            if (first === "handbook" && second !== undefined && segments.length === 3)
                return { kind: "settingsHandbookItem", itemId: second };
            if (first === "secrets" && second !== undefined && segments.length === 3)
                return { kind: "settingsClusterSecret", secretId: second };
            if (
                first === "compute" &&
                second !== undefined &&
                third === "monitor" &&
                segments.length === 4
            )
                return { kind: "settingsComputerMonitor", computerId: second };
            return segments.length === 2 ? { kind: "settingsSection", section: first } : undefined;
        case "messaging":
            return first !== undefined && second !== undefined && segments.length === 3
                ? { kind: "messagingChannel", happyAgentId: first, channelId: second }
                : undefined;
        case "surfaces":
            if (first === undefined || second === undefined) return undefined;
            if (segments.length === 3)
                return { kind: "surface", happyAgentId: first, surfaceId: second };
            return third === "chat" && fourth && fifth && segments.length === 6
                ? {
                      chat: { chatId: fifth, groupId: fourth },
                      kind: "surface",
                      happyAgentId: first,
                      surfaceId: second,
                  }
                : undefined;
        case "tasks":
            return first === "new" && second !== undefined && segments.length === 3
                ? { kind: "taskCreate", happyAgentId: second }
                : undefined;
        default:
            return undefined;
    }
}

/** A required string field of a stored record, absent when it is not one. */
function fieldOf(record: Record<string, unknown>, name: string): string | undefined {
    const value = record[name];
    return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** What the quest window showed over a stored page, dropped when it cannot be read. */
function questParse(value: unknown): HappyAgentQuestPlace | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as Record<string, unknown>;
    if (record["kind"] === "view") return { kind: "view" };
    const questId = fieldOf(record, "questId");
    const nodeId = fieldOf(record, "nodeId");
    const postId = fieldOf(record, "postId");
    return record["kind"] === "node" && questId && nodeId
        ? { kind: "node", questId, nodeId, ...(postId ? { postId } : {}) }
        : undefined;
}

/**
 * The place a stored record describes, or nothing. Storage holds what an older
 * build wrote, or what somebody edited by hand, so it is parsed rather than
 * asserted: a record naming a place this build lacks is no longer a place.
 */
export function happyAgentRouteParse(value: unknown): HappyAgentRoute | undefined {
    const route = pageParse(value);
    if (route === undefined || !questBaseIs(route)) return route;
    const quest = questParse((value as { readonly quest?: unknown }).quest);
    return quest === undefined ? route : { ...route, quest };
}

function pageParse(value: unknown): HappyAgentRoute | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as Record<string, unknown>;
    switch (record["kind"]) {
        case "spaces": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "spaces", happyAgentId } : undefined;
        }
        case "space": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const spaceId = fieldOf(record, "spaceId");
            return happyAgentId &&
                spaceId &&
                happyAgentSpaceIdValid(spaceId) &&
                typeof record.preview === "boolean"
                ? { kind: "space", happyAgentId, spaceId, preview: record.preview }
                : undefined;
        }
        case "artifacts": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "artifacts", happyAgentId } : undefined;
        }
        case "artifact": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const artifactId = fieldOf(record, "artifactId");
            return happyAgentId && artifactId
                ? { artifactId, kind: "artifact", happyAgentId }
                : undefined;
        }
        case "blueprint":
            return { kind: "blueprint" };
        case "botCreate": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "botCreate", happyAgentId } : undefined;
        }
        case "chat": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const groupId = fieldOf(record, "groupId");
            const chatId = fieldOf(record, "chatId");
            return happyAgentId && groupId && chatId
                ? { chatId, groupId, kind: "chat", happyAgentId }
                : undefined;
        }
        case "chats":
            return { kind: "chats" };
        case "bugReportCreate": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "bugReportCreate", happyAgentId } : undefined;
        }
        case "feed": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "feed", happyAgentId } : undefined;
        }
        case "plugins": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "plugins", happyAgentId } : undefined;
        }
        case "plugin": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const pluginId = fieldOf(record, "pluginId");
            return happyAgentId && pluginId
                ? { kind: "plugin", happyAgentId, pluginId }
                : undefined;
        }
        case "pipelines": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "pipelines", happyAgentId } : undefined;
        }
        case "handbook": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const itemId = fieldOf(record, "itemId");
            if (!happyAgentId) return undefined;
            return itemId
                ? { kind: "handbook", happyAgentId, itemId }
                : { kind: "handbook", happyAgentId };
        }
        case "memory": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const entityId = fieldOf(record, "entityId");
            if (!happyAgentId) return undefined;
            return entityId
                ? { kind: "memory", happyAgentId, entityId }
                : { kind: "memory", happyAgentId };
        }
        case "files": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const surfaceId = fieldOf(record, "surfaceId");
            const itemId = fieldOf(record, "itemId");
            if (!happyAgentId) return undefined;
            return surfaceId
                ? { kind: "files", happyAgentId, surfaceId, ...(itemId ? { itemId } : {}) }
                : { kind: "files", happyAgentId };
        }
        case "vault": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const vaultId = fieldOf(record, "vaultId");
            const itemId = fieldOf(record, "itemId");
            return happyAgentId && vaultId
                ? { kind: "vault", happyAgentId, vaultId, ...(itemId ? { itemId } : {}) }
                : undefined;
        }
        case "automations": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "automations", happyAgentId } : undefined;
        }
        case "widgets": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const widgetId = fieldOf(record, "widgetId");
            if (!happyAgentId) return undefined;
            return widgetId
                ? { kind: "widgets", happyAgentId, widgetId }
                : { kind: "widgets", happyAgentId };
        }
        case "automaton": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const automatonId = fieldOf(record, "automatonId");
            return happyAgentId && automatonId
                ? { kind: "automaton", happyAgentId, automatonId }
                : undefined;
        }
        case "pipelineRun": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const runId = fieldOf(record, "runId");
            return happyAgentId && runId ? { kind: "pipelineRun", happyAgentId, runId } : undefined;
        }
        case "pipeline": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const pipelineId = fieldOf(record, "pipelineId");
            return happyAgentId && pipelineId
                ? { kind: "pipeline", happyAgentId, pipelineId }
                : undefined;
        }
        case "file": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const groupId = fieldOf(record, "groupId");
            const chatId = fieldOf(record, "chatId");
            const fileKind = fileKindOf(fieldOf(record, "fileKind"));
            const path = fieldOf(record, "path");
            return happyAgentId && groupId && fileKind && path
                ? {
                      ...(chatId ? { chatId } : {}),
                      fileKind,
                      groupId,
                      kind: "file",
                      happyAgentId,
                      path,
                  }
                : undefined;
        }
        case "group": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const groupId = fieldOf(record, "groupId");
            return happyAgentId && groupId ? { groupId, kind: "group", happyAgentId } : undefined;
        }
        case "projectPage": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const groupId = fieldOf(record, "groupId");
            const pageId = happyAgentProjectPageIdParse(fieldOf(record, "pageId"));
            return happyAgentId && groupId && pageId
                ? { groupId, kind: "projectPage", happyAgentId, pageId }
                : undefined;
        }
        case "home":
            return HAPPY_AGENT_ROUTE_HOME;
        case "inbox": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "inbox", happyAgentId } : undefined;
        }
        case "happyAgent": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "happyAgent", happyAgentId } : undefined;
        }
        case "settings":
            return { kind: "settings" };
        case "settingsSection": {
            const section = fieldOf(record, "section");
            return section ? { kind: "settingsSection", section } : undefined;
        }
        case "settingsPlugin": {
            const pluginId = fieldOf(record, "pluginId");
            const installationId = fieldOf(record, "installationId");
            return pluginId
                ? {
                      kind: "settingsPlugin",
                      pluginId,
                      ...(installationId ? { installationId } : {}),
                  }
                : undefined;
        }
        case "settingsHandbookItem": {
            const itemId = fieldOf(record, "itemId");
            return itemId ? { kind: "settingsHandbookItem", itemId } : undefined;
        }
        case "settingsComputerMonitor": {
            const computerId = fieldOf(record, "computerId");
            return computerId ? { kind: "settingsComputerMonitor", computerId } : undefined;
        }
        case "messagingChannel": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const channelId = fieldOf(record, "channelId");
            return happyAgentId && channelId
                ? { kind: "messagingChannel", happyAgentId, channelId }
                : undefined;
        }
        case "settingsClusterSecret": {
            const secretId = fieldOf(record, "secretId");
            return secretId ? { kind: "settingsClusterSecret", secretId } : undefined;
        }
        case "surface": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const surfaceId = fieldOf(record, "surfaceId");
            const stored = record["chat"];
            const chatRecord =
                typeof stored === "object" && stored !== null
                    ? (stored as Record<string, unknown>)
                    : undefined;
            const groupId = chatRecord ? fieldOf(chatRecord, "groupId") : undefined;
            const chatId = chatRecord ? fieldOf(chatRecord, "chatId") : undefined;
            return happyAgentId && surfaceId
                ? {
                      ...(groupId && chatId ? { chat: { chatId, groupId } } : {}),
                      kind: "surface",
                      happyAgentId,
                      surfaceId,
                  }
                : undefined;
        }
        case "taskCreate": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "taskCreate", happyAgentId } : undefined;
        }
        case "userProfile": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const userId = fieldOf(record, "userId");
            return happyAgentId && userId
                ? { kind: "userProfile", happyAgentId, userId }
                : undefined;
        }
        case "quests": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            return happyAgentId ? { kind: "quests", happyAgentId } : undefined;
        }
        case "computerLink": {
            const happyAgentId = fieldOf(record, "happyAgentId");
            const computerId = fieldOf(record, "computerId");
            const address = fieldOf(record, "address");
            return happyAgentId && computerId && address
                ? { kind: "computerLink", happyAgentId, computerId, address }
                : undefined;
        }
        default:
            return undefined;
    }
}

/** Whether the quest window shows the same thing at both. */
export function happyAgentQuestPlaceSame(
    one: HappyAgentQuestPlace | undefined,
    other: HappyAgentQuestPlace | undefined,
): boolean {
    if (one?.kind !== "node" || other?.kind !== "node") return one?.kind === other?.kind;
    return (
        one.questId === other.questId && one.nodeId === other.nodeId && one.postId === other.postId
    );
}

/** Whether two places are the same page, whatever the quest window shows over either. */
export function happyAgentRoutePageSame(one: HappyAgentRoute, other: HappyAgentRoute): boolean {
    return happyAgentRouteSame(happyAgentRoutePage(one), happyAgentRoutePage(other));
}

/** Whether two places are the same place. */
export function happyAgentRouteSame(one: HappyAgentRoute, other: HappyAgentRoute): boolean {
    // A file tab is one destination per checkout and path. Its presentation and
    // the session visible behind it may change on a revisit; keeping either in
    // identity would leave duplicate Back entries for the same tab.
    if (one.kind === "file" && other.kind === "file")
        return (
            one.happyAgentId === other.happyAgentId &&
            one.groupId === other.groupId &&
            one.path === other.path &&
            happyAgentQuestPlaceSame(one.quest, other.quest)
        );
    return happyAgentRoutePath(one) === happyAgentRoutePath(other);
}

/**
 * What a place is one page of, for the places that have pages inside them: the
 * Handbook, Memory, Files, the Artifacts catalog and Pipelines each stand in
 * the sidebar once, whichever of their pages is open.
 */
function happyAgentRouteEntryOf(route: HappyAgentRoute): string | undefined {
    switch (route.kind) {
        case "handbook":
        case "memory":
        case "files":
            return route.kind;
        case "artifacts":
        case "artifact":
        case "spaces":
            return "artifacts";
        case "space":
            return `space:${route.spaceId}`;
        case "pipelines":
        case "pipeline":
        case "pipelineRun":
            return "pipelines";
        default:
            return undefined;
    }
}

/**
 * Whether two places are the same page, or pages of the same sidebar entry. The
 * quest window over a page is part of that page.
 */
export function happyAgentRouteEntrySame(one: HappyAgentRoute, other: HappyAgentRoute): boolean {
    const entry = happyAgentRouteEntryOf(one);
    return entry !== undefined &&
        "happyAgentId" in one &&
        happyAgentRouteInConnection(other, one.happyAgentId)
        ? entry === happyAgentRouteEntryOf(other)
        : happyAgentRoutePageSame(one, other);
}

/** Whether a place belongs to one connection: anything addressed by its id. */
export function happyAgentRouteInConnection(route: HappyAgentRoute, happyAgentId: string): boolean {
    return "happyAgentId" in route && route.happyAgentId === happyAgentId;
}

/**
 * Whether a place sits inside one machine's group — the group itself, a
 * conversation, a page or a file in it. Everything else exists in its own right and
 * outlives the group going away.
 */
export function happyAgentRouteInGroup(
    route: HappyAgentRoute,
    happyAgentId: string,
    groupId: string,
): boolean {
    return (
        (route.kind === "group" ||
            route.kind === "projectPage" ||
            route.kind === "chat" ||
            route.kind === "file") &&
        route.happyAgentId === happyAgentId &&
        route.groupId === groupId
    );
}
