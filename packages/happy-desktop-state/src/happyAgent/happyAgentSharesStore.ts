import { escapeMarkdownText } from "happy-desktop-client";
import type { HappyShareLinkRole } from "../happyLinks/happyShareLink.js";
import type { HappyAgentAutomaton } from "../automata/automatonTypes.js";
import {
    happyMessagingChatsOrder,
    type HappyMessagingChatsOrdered,
    type HappyMessagingChatDestination,
    type HappyMessagingSnapshot,
} from "../messaging/messagingStore.js";
import type {
    HappyMessagingChannelId,
    HappyMessagingForwarding,
} from "../messaging/messagingTypes.js";
import { happyAgentBotSubtasks } from "./happyAgentBotSubtasks.js";
import type {
    HappyAgentSidebarFolderKey,
    HappyAgentSidebarItemKey,
} from "./happyAgentSidebarLayout.js";
import type { HappyAgentSidebarLayoutSnapshot } from "./happyAgentSidebarLayoutStore.js";
import type { HappyAgentBot, HappyAgentTask } from "./happyAgentTypes.js";
import { UserError } from "../types.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/**
 * What is being shared, for the sheet's icon and words: an agent (a task, a
 * bot, a subtask, a subagent, or a session), an automaton, a Space, a channel
 * or direct message, any other shared Surface, a person, an artifact, one
 * message (or an attachment in it), a file, a settings page, a folder of the
 * sidebar, or a page of the app that is none of these.
 */
export type HappyAgentShareKind =
    | "agent"
    | "automaton"
    | "space"
    | "channel"
    | "surface"
    | "vault"
    | "user"
    | "artifact"
    | "message"
    | "file"
    | "settings"
    | "folder"
    | "page";

/** One thing the Share sheet opens for. */
export interface HappyAgentShareTarget {
    readonly kind: HappyAgentShareKind;
    /** What it is called, for the sheet's title and the label of the link written. */
    readonly title: string;
    /** Its link inside the app, `happy://…`, without an instance. */
    readonly url: string;
    /** What an agent is; the share link says it. */
    readonly as?: HappyShareLinkRole;
    /**
     * Shared with the person it is sent to through the server first, which
     * puts it in their sidebar, for what nobody else can open from a link
     * alone. Such a sheet lists people only.
     */
    readonly grant?: HappyAgentSidebarFolderKey;
}

/** What the reader's chats are read from when Share opens, each part absent until it is held. */
export interface HappyAgentShareChatsSource {
    readonly messaging?: Pick<HappyMessagingSnapshot, "channels" | "dms" | "hidden">;
    readonly layout?: Pick<HappyAgentSidebarLayoutSnapshot, "space">;
    readonly bots: readonly HappyAgentBot[];
    readonly tasks: readonly HappyAgentTask[];
    readonly automata: readonly HappyAgentAutomaton[];
}

/**
 * The reader's chats as Share lists them, the same wherever it is opened:
 * the sidebar's pinned entries, then its recents, then every channel, direct
 * message, bot, task, subtask, and automaton, the latest first.
 */
export function happyAgentShareChats(
    source: HappyAgentShareChatsSource,
): HappyMessagingChatsOrdered {
    const roots = [...source.bots, ...source.tasks.filter((task) => task.draft !== true)];
    const automata = source.automata.filter((automaton) => automaton.archivedAt === null);
    const agents = [
        ...[...roots, ...happyAgentBotSubtasks(roots)].map((group) => ({
            agentId: group.conversation.id as string,
            at: group.conversation.lastActivityAt ?? 0,
        })),
        ...automata.map((automaton) => ({ agentId: automaton.agentId, at: automaton.updatedAt })),
    ];
    const space = source.layout?.space;
    const chatOf = (key: HappyAgentSidebarItemKey): readonly HappyMessagingChatDestination[] => {
        const at = key.indexOf(":");
        const kind = key.slice(0, at);
        const id = key.slice(at + 1);
        const agent = (agentId: string | undefined) =>
            agentId === undefined ? [] : [{ kind: "agent", agentId } as const];
        switch (kind) {
            case "channel":
                return [{ kind: "channel", channelId: id as HappyMessagingChannelId }];
            case "bot":
                return agent(source.bots.find((bot) => bot.id === id)?.conversation.id);
            case "task":
                return agent(source.tasks.find((task) => task.id === id)?.conversation.id);
            case "automaton":
                return agent(automata.find((automaton) => automaton.id === id)?.agentId);
            case "split":
                return (space?.splits.find((split) => split.id === id)?.items ?? []).flatMap(
                    chatOf,
                );
            default:
                return [];
        }
    };
    return happyMessagingChatsOrder(source.messaging ?? { channels: [], dms: [], hidden: [] }, {
        ...(space
            ? {
                  sidebar: {
                      pinned: space.widgets.flatMap((widget) => widget.items).flatMap(chatOf),
                      recent: space.recents.flatMap(chatOf),
                  },
              }
            : {}),
        agents,
    });
}

/** What choosing a chat gives that chat's draft. */
export type HappyAgentShareGives =
    /** The link to the thing, written after the draft's own words. */
    | { readonly kind: "link"; readonly text: string }
    /** The message itself, attached over the composer. */
    | { readonly kind: "forward"; readonly forwarding: HappyMessagingForwarding };

/**
 * Send to… while it is open: the one chat the thing is being sent to, found
 * by name. Choosing a chat gives its draft the link, or the message being
 * forwarded; nothing is posted.
 */
export interface HappyAgentShareDialogSnapshot {
    /** What Copy link copies the link to; absent for a message that has none. */
    readonly target?: HappyAgentShareTarget;
    /** What choosing a chat does. */
    readonly gives: HappyAgentShareGives;
    /** When it was opened, which the times in it are told against. */
    readonly openedAt: number;
    /** The chats to choose from as they stood when it opened, so none moves while it is open. */
    readonly chats: HappyMessagingChatsOrdered;
    readonly query: string;
    /** Which row Enter would choose, as an index into the owner's flat list. */
    readonly activeIndex: number;
    /** The person whose direct message is being opened, or could not be. */
    readonly person?: { readonly userId: string; readonly error?: UserError };
}

export interface HappyAgentSharesSnapshot {
    readonly dialog: HappyAgentShareDialogSnapshot | null;
    /** A link was just copied: true for a moment, while the window says so. */
    readonly copied: boolean;
}

/**
 * Sharing on a connection, as every Share menu offers it: copy the link to
 * anything a person can open, or send it to one chat (a person's direct
 * message, a channel, a task, a bot, or an automaton) by writing it into that
 * chat's draft. Forwarding a message is the same sheet, which attaches the
 * message to the draft instead. One Send to… at a time; nothing is read or
 * posted from here, but a folder is shared with the person it is sent to.
 */
export interface HappyAgentSharesStore {
    get(): HappyAgentSharesSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * The link that leaves the app for an internal one, `happy://…`: a link
     * into a Happy Cloud server's web app, else a link.happy.page share link
     * where the server has an instance, else the internal link itself.
     */
    link(url: string, as?: HappyShareLinkRole): string;
    /** Opens Share for one thing, over the reader's chats as they stand now. */
    shareOpen(target: HappyAgentShareTarget): void;
    /**
     * Opens the same sheet to forward a message, which has a link of its own
     * where `target` is given. The agents are left out on a server whose
     * agents take no forwarded message.
     */
    forwardOpen(forwarding: HappyMessagingForwarding, target?: HappyAgentShareTarget): void;
    shareClose(): void;
    /**
     * The link Copy link puts on the clipboard, which the window owns; the
     * snapshot says it was copied for a moment.
     */
    linkCopy(target: HappyAgentShareTarget): string;
    queryUpdate(value: string): void;
    activeIndexUpdate(index: number): void;
    /**
     * Opens or makes the direct message with one person, then closes the
     * sheet, sharing what the sheet grants with them first. Resolves with that
     * conversation, or undefined where it could not be shared or opened (the
     * reason stays in `person.error`) or the sheet moved on.
     */
    personChoose(userId: string): Promise<HappyMessagingChannelId | undefined>;
    [Symbol.dispose](): void;
}

const EMPTY: HappyAgentSharesSnapshot = { dialog: null, copied: false };
/** How long the window says a link was copied. */
const COPIED_MS = 1600;

/**
 * The link as it is written into a chat's draft: under the thing's title,
 * which readers show over it anyway.
 */
export function happyAgentShareMarkdown(title: string, link: string): string {
    return `[${escapeMarkdownText(title.trim())}](${link})`;
}

/** Those of the chats that are people's: channels and direct messages. */
function chatsOfPeople(chats: HappyMessagingChatsOrdered): HappyMessagingChatsOrdered {
    const people = (listed: readonly HappyMessagingChatDestination[]) =>
        listed.filter((chat) => chat.kind === "channel");
    return {
        pinned: people(chats.pinned),
        recent: people(chats.recent),
        every: people(chats.every),
    };
}

/** The constructor opens nothing; only `personChoose` reaches the server, and `linkCopy` starts its one timer. */
export function happyAgentSharesStoreCreate(deps: {
    /** The link that leaves the app for an internal one, or undefined where the server has none. */
    readonly linkFormat: (url: string, as?: HappyShareLinkRole) => string | undefined;
    /** The reader's chats, in the order Share lists them; the one place they are decided. */
    readonly chatsRead: () => HappyMessagingChatsOrdered;
    /** Whether an agent's conversation takes a forwarded message. */
    readonly agentsForward: () => boolean;
    /** Opens or makes a direct message; absent on a server with no people to write to. */
    readonly dmOpen?: (userIds: readonly string[]) => Promise<HappyMessagingChannelId>;
    /** Shares what a sheet grants with people; absent where nothing can be. */
    readonly itemShare?: (
        item: HappyAgentSidebarFolderKey,
        userIds: readonly string[],
    ) => Promise<void>;
}): HappyAgentSharesStore {
    const listeners = new Set<() => void>();
    let disposed = false;
    let snapshot = EMPTY;
    let copiedTimer: ReturnType<typeof setTimeout> | undefined;

    const publish = (next: HappyAgentSharesSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const set = (dialog: HappyAgentShareDialogSnapshot | null): void =>
        publish({ ...snapshot, dialog });
    const linkOf = (target: HappyAgentShareTarget): string =>
        // A settings page is the reader's own, so its link names the page alone.
        target.kind === "settings"
            ? target.url
            : (deps.linkFormat(target.url, target.as) ?? target.url);

    const open = (
        gives: HappyAgentShareGives,
        chats: HappyMessagingChatsOrdered,
        target: HappyAgentShareTarget | undefined,
    ): void => {
        if (disposed) return;
        set({
            ...(target === undefined ? {} : { target }),
            gives,
            openedAt: Date.now(),
            chats,
            query: "",
            activeIndex: 0,
        });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        link: (url, as) => deps.linkFormat(url, as) ?? url,
        shareOpen: (target) =>
            open(
                {
                    kind: "link",
                    text: happyAgentShareMarkdown(target.title, linkOf(target)),
                },
                deps.chatsRead(),
                target,
            ),
        forwardOpen: (forwarding, target) =>
            open(
                { kind: "forward", forwarding },
                deps.agentsForward() ? deps.chatsRead() : chatsOfPeople(deps.chatsRead()),
                target,
            ),
        shareClose() {
            if (disposed || !snapshot.dialog) return;
            set(null);
        },
        linkCopy(target) {
            const link = linkOf(target);
            if (disposed) return link;
            clearTimeout(copiedTimer);
            copiedTimer = setTimeout(() => {
                if (!disposed) publish({ ...snapshot, copied: false });
            }, COPIED_MS);
            if (!snapshot.copied) publish({ ...snapshot, copied: true });
            return link;
        },
        queryUpdate(value) {
            const dialog = snapshot.dialog;
            if (!dialog || dialog.query === value) return;
            set({ ...dialog, query: value, activeIndex: 0 });
        },
        activeIndexUpdate(index) {
            const dialog = snapshot.dialog;
            if (!dialog || dialog.activeIndex === index) return;
            set({ ...dialog, activeIndex: index });
        },
        async personChoose(userId) {
            const dialog = snapshot.dialog;
            const dmOpen = deps.dmOpen;
            if (disposed || !dialog || dmOpen === undefined) return undefined;
            // One at a time: the first asked for is the one it opens.
            if (dialog.person !== undefined && dialog.person.error === undefined) return undefined;
            const { gives, target } = dialog;
            /** This sheet, while it is still the one open. */
            const current = () => (snapshot.dialog?.gives === gives ? snapshot.dialog : undefined);
            set({ ...dialog, person: { userId } });
            try {
                if (target?.grant !== undefined) {
                    if (deps.itemShare === undefined) return undefined;
                    await deps.itemShare(target.grant, [userId]);
                    if (disposed || current() === undefined) return undefined;
                }
                const channelId = await dmOpen([userId]);
                if (disposed || current() === undefined) return undefined;
                set(null);
                return channelId;
            } catch (error) {
                const open = current();
                if (!disposed && open)
                    set({ ...open, person: { userId, error: happyAgentUserError(error) } });
                return undefined;
            }
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            clearTimeout(copiedTimer);
            snapshot = EMPTY;
            listeners.clear();
        },
    };
}

/** The Share sheet's target for a Space. */
export function happyAgentShareSpaceTarget(spaceId: string, title: string): HappyAgentShareTarget {
    return { kind: "space", title, url: `happy://spaces/${spaceId}` };
}

/** The Share sheet's target for a folder of the sidebar, which is shared with whoever it is sent to. */
export function happyAgentShareFolderTarget(folderId: string, name: string): HappyAgentShareTarget {
    return {
        kind: "folder",
        title: name,
        url: `happy://folders/${folderId}`,
        grant: `folder:${folderId}`,
    };
}

/** The Share sheet's target for an automaton: its conversation's link. */
export function happyAgentShareAutomatonTarget(automaton: {
    readonly name: string;
    readonly agentId: string;
}): HappyAgentShareTarget {
    return { kind: "automaton", title: automaton.name, url: `happy://agents/${automaton.agentId}` };
}
