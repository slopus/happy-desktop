import {
    happyAgentBotSubtasks,
    happyAgentTeamProjectAgentOf,
    happyAgentTeamProjectIs,
    happyAgentTeamProjectOpens,
    type HappyAgentTask,
    type HappyAgentTeamProject,
    type HappyAgentTeamProjects,
    type HappyMessagingPerson,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { IconName, MenuItem, TabItem } from "happy-desktop-ui";
import { ownerInitials } from "./agentFaces";
import type { HappyAgentProjectPageId } from "./navigation/happyAgentRoute";

/*
 * A Happy Cloud project in the window: a task several people work in, each
 * through a main agent of their own. It is unrelated to a local Happy Agent's
 * projects, which are folders on a computer.
 */

/**
 * The mark a project wears until it has a picture of its own. Never people,
 * which read as "shared": a project is that by default, and nothing says so.
 */
export const TEAM_PROJECT_FACE = { initials: "", icon: "project", tint: "indigo" } as const;

/** The reader's own tab, the same one before and after their agent there is made. */
export const TEAM_PROJECT_OWN_TAB = "team-project-own";

/** The people a server's rows name, by user ID. */
export type TeamProjectPeople = ReadonlyMap<string, HappyMessagingPerson>;

/** What of one connection says who its reader is. */
export interface TeamProjectHost {
    readonly session?: {
        readonly teamProjects?: () => HappyAgentTeamProjects | undefined;
    };
}

/** The reader of a server with projects; undefined elsewhere and until it has said. */
export function teamProjectViewer(host: TeamProjectHost): string | undefined {
    return host.session?.teamProjects?.()?.viewerId();
}

/**
 * The conversation opening a task goes to: its own, but for a project the
 * reader's own agent there, undefined until they have one. Its group then
 * takes them to it.
 */
export function taskOpens(host: TeamProjectHost, task: HappyAgentTask): string | undefined {
    return happyAgentTeamProjectIs(task)
        ? happyAgentTeamProjectOpens(task, teamProjectViewer(host))
        : task.conversation.id;
}

/** Whether the reader may leave a task they are in: anyone may, but a project's owner. */
export function taskLeavable(host: TeamProjectHost, task: HappyAgentTask): boolean {
    return !(
        happyAgentTeamProjectIs(task) &&
        task.owner?.userId !== undefined &&
        task.owner.userId === teamProjectViewer(host)
    );
}

/** One person as a project's tabs, threads and menu draw them. */
export interface TeamProjectFace {
    readonly name: string;
    readonly initials: string;
    readonly seed: string;
    readonly imageUrl?: string;
}

/** Who a user is: as the server's roster has them, else by the name their agent carries. */
export function teamProjectFaceOf(
    userId: string,
    people: TeamProjectPeople,
    task: Pick<HappyAgentTask, "subtasks">,
): TeamProjectFace {
    const person = people.get(userId);
    const name =
        person?.name ?? happyAgentTeamProjectAgentOf(task, userId)?.conversation.title ?? "";
    return {
        name,
        initials: ownerInitials(name),
        seed: userId,
        ...(person?.imageUrl === undefined ? {} : { imageUrl: person.imageUrl }),
    };
}

/** One of a project's own pages, as its tab: everyone in the project has the same ones. */
export interface TeamProjectPage {
    readonly id: HappyAgentProjectPageId;
    readonly label: string;
    readonly icon: IconName;
    readonly unread?: boolean;
    /** How often the reader is mentioned in what they have not read there. */
    readonly mentions?: number;
}

const PAGE_TAB = "team-project-page:";

/** The tab of a page, whose ID never reads as an agent's. */
export function teamProjectPageTab(page: HappyAgentProjectPageId): string {
    return `${PAGE_TAB}${page}`;
}

/** The page a tab is, or undefined for a person's. */
export function teamProjectTabPage(
    view: TeamProjectView,
    tabId: string,
): HappyAgentProjectPageId | undefined {
    return view.pages?.find(({ id }) => teamProjectPageTab(id) === tabId)?.id;
}

/** A project as the window over it reads it. */
export interface TeamProjectView {
    readonly task: HappyAgentTask;
    /** What its server says of its members; absent until it was read. */
    readonly project?: HappyAgentTeamProject;
    readonly people: TeamProjectPeople;
    readonly viewerId: string | undefined;
    /** Its pages, in the order their tabs stand. */
    readonly pages?: readonly TeamProjectPage[];
    /** The conversations open as tabs after the people's (`teamProjectThreadTabs`). */
    readonly threadTabs: readonly string[];
    /** The open conversation and what it is called once read, for a thread its tree no longer lists. */
    readonly open?: { readonly id: string; readonly title: string | undefined };
}

/** Whether the reader is one of its members; until it was read, whether it is in their list. */
function viewerIn({ project, task }: TeamProjectView): boolean {
    return project === undefined ? task.membership !== undefined : project.me !== null;
}

/** The reader's own agent there, once it is made. */
export function teamProjectOwnAgent({
    task,
    project,
    viewerId,
}: TeamProjectView): string | undefined {
    return (
        happyAgentTeamProjectOpens(task, viewerId) ??
        project?.members.find((member) => member.userId === viewerId)?.agentId ??
        undefined
    );
}

/**
 * The strip over main, in groups: what everyone in the project shares, its
 * pages, comes before what is the reader's own: their own agent, always, then
 * everyone whose agent has something in it, by joining, then what the reader
 * opened. Each tab of an agent says how that one stands; the project itself is
 * named once, in front of them all.
 */
export function teamProjectTabs(view: TeamProjectView, titleShimmerEnabled: boolean): TabItem[] {
    const { task, project, people, viewerId } = view;
    const tabOf = (userId: string, agentId: string | undefined): TabItem => {
        const face = teamProjectFaceOf(userId, people, task);
        const held = task.subtasks.find((entry) => entry.conversation.id === agentId)?.conversation;
        return {
            id: agentId === undefined || userId === viewerId ? TEAM_PROJECT_OWN_TAB : agentId,
            label:
                userId === viewerId ? t().shell.teamProject.tabYou({ name: face.name }) : face.name,
            labelShimmer: titleShimmerEnabled,
            labelTooltip: true,
            person: face,
            pinned: true,
            closable: false,
            busy: held?.activity === "running",
            waiting: held?.activity === "waiting",
            awaitingInput: held?.activity === "awaitingInput",
            unread: held?.unread === true,
        };
    };
    const pages = (view.pages ?? []).map(
        (page): TabItem => ({
            id: teamProjectPageTab(page.id),
            label: page.label,
            icon: page.icon,
            pinned: true,
            closable: false,
            unread: page.unread === true,
            ...(page.mentions === undefined || page.mentions === 0 ? {} : { badge: page.mentions }),
        }),
    );
    const own =
        viewerId !== undefined && viewerIn(view)
            ? [tabOf(viewerId, teamProjectOwnAgent(view))]
            : [];
    const others = (project?.members ?? []).flatMap((member) =>
        member.userId !== viewerId && member.hasMessages && member.agentId !== null
            ? [tabOf(member.userId, member.agentId)]
            : [],
    );
    return [pages, own, others, teamProjectThreadTabs(view, titleShimmerEnabled)].flat();
}

/**
 * The strip's last group: the conversations opened from the project's lists,
 * links and search, its threads and its coordinator, each by its own title.
 * One that left the project, such as an archived thread, keeps a tab only
 * while it is on screen.
 */
function teamProjectThreadTabs(
    { task, threadTabs, open }: TeamProjectView,
    titleShimmerEnabled: boolean,
): TabItem[] {
    const entries = new Map(
        happyAgentBotSubtasks([task]).map((entry) => [entry.conversation.id as string, entry]),
    );
    return threadTabs.flatMap((id): TabItem[] => {
        const coordinator = id === task.conversation.id;
        const entry = entries.get(id);
        if (entry?.member === true) return [];
        const held = coordinator ? task.conversation : entry?.conversation;
        if (held === undefined && open?.id !== id) return [];
        const title = held === undefined ? open?.title : held.title;
        const label = coordinator
            ? t().shell.teamProject.coordinator
            : title || t().app.references.untitled;
        return [
            {
                id,
                label,
                labelShimmer: titleShimmerEnabled,
                labelTooltip: true,
                pinned: true,
                busy: held?.activity === "running",
                waiting: held?.activity === "waiting",
                awaitingInput: held?.activity === "awaitingInput",
                unread: held?.unread === true,
            },
        ];
    });
}

/** Whose agent a conversation of a project is, for what its composer and its empty page say. */
export type TeamProjectChat =
    | { readonly kind: "own" }
    | { readonly kind: "other"; readonly name: string }
    | { readonly kind: "coordinator" }
    | { readonly kind: "thread" };

export function teamProjectChatOf(
    { task, people, viewerId, project }: TeamProjectView,
    /** The open conversation; none while the reader's own agent is being made. */
    chatId: string | undefined,
): TeamProjectChat {
    if (chatId === undefined) return { kind: "own" };
    if (chatId === task.conversation.id) return { kind: "coordinator" };
    const userId =
        task.subtasks.find((entry) => entry.member === true && entry.conversation.id === chatId)
            ?.actsForUserId ?? project?.members.find((member) => member.agentId === chatId)?.userId;
    if (userId === undefined) return { kind: "thread" };
    return userId === viewerId
        ? { kind: "own" }
        : { kind: "other", name: teamProjectFaceOf(userId, people, task).name };
}

/**
 * The composer's prompt and the empty page's line; nothing for a thread, which
 * reads as any does. The reader's own agent has no line: before the first
 * message its page is empty but for the composer.
 */
export function teamProjectChatWords(
    chat: TeamProjectChat,
): { readonly placeholder: string; readonly empty?: string } | undefined {
    const words = t().shell.teamProject;
    switch (chat.kind) {
        case "own":
            return { placeholder: words.messageOwn };
        case "other":
            return {
                placeholder: words.messageOther({ name: chat.name }),
                empty: words.otherEmpty({ name: chat.name }),
            };
        case "coordinator":
            return { placeholder: words.messageCoordinator, empty: words.coordinatorEmpty };
        case "thread":
            return undefined;
    }
}

const MENU_PERSON = "person:";
const MENU_SHARE = "share";
const MENU_SETTINGS = "settings";
const MENU_LEAVE = "leave";

/** What the `…` of a project does. */
export type TeamProjectMenuAction =
    | { readonly kind: "person"; readonly userId: string }
    | { readonly kind: "share" | "settings" | "leave" };

/**
 * A project's `…`: the people who have no tab, each opening their agent, then
 * sharing it, its name and picture, and leaving it, each where it is offered.
 */
export function teamProjectMenuItems(
    view: TeamProjectView,
    offered: { readonly share: boolean; readonly settings: boolean; readonly leave: boolean },
): MenuItem[] {
    const { task, project, people, viewerId } = view;
    const words = t().shell.teamProject;
    const others = (project?.members ?? []).filter(
        (member) => member.userId !== viewerId && !(member.hasMessages && member.agentId !== null),
    );
    const acts: MenuItem[] = [
        ...(offered.share
            ? ([
                  {
                      kind: "item",
                      id: MENU_SHARE,
                      label: t().content.shares.shareProject,
                      icon: "share",
                  },
              ] as const)
            : []),
        ...(offered.settings
            ? ([
                  {
                      kind: "item",
                      id: MENU_SETTINGS,
                      label: t().app.menu.settings,
                      icon: "settings",
                  },
              ] as const)
            : []),
        ...(offered.leave
            ? ([{ kind: "item", id: MENU_LEAVE, label: words.leave, icon: "close" }] as const)
            : []),
    ];
    return [
        ...(others.length === 0
            ? []
            : ([
                  { kind: "label", label: words.otherPeople },
                  ...others.map(({ userId }) => {
                      const { name, ...face } = teamProjectFaceOf(userId, people, task);
                      return {
                          kind: "item" as const,
                          id: `${MENU_PERSON}${userId}`,
                          label: name,
                          person: face,
                      };
                  }),
              ] as const)),
        ...(others.length > 0 && acts.length > 0 ? ([{ kind: "separator" }] as const) : []),
        ...acts,
    ];
}

/** Which of a project's `…` rows was chosen. */
export function teamProjectMenuAction(id: string): TeamProjectMenuAction | undefined {
    if (id.startsWith(MENU_PERSON)) return { kind: "person", userId: id.slice(MENU_PERSON.length) };
    return id === MENU_SHARE || id === MENU_SETTINGS || id === MENU_LEAVE
        ? { kind: id }
        : undefined;
}
