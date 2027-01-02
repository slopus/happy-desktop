import { formatList, t } from "happy-desktop-i18n";
import {
    happyAgentNewTabStoreCreate,
    happyMessagingChannelNameNormalize,
    happyMessagingChannelTitle,
    type HappyAgentNewTabDocument,
    type HappyAgentNewTabSnapshot,
    type HappyAgentNewTabStore,
    type HappyAgentTaskContentMadeKind,
    type HappyMessagingChannelId,
    type HappyMessagingChannelStore,
    type HappyMessagingSnapshot,
    type HappyMessagingStore,
} from "happy-desktop-state";
import type { NewTabFinderProps, NewTabFinderRow, NewTabCreate } from "happy-desktop-ui";
import type { CommandPalettePlace } from "./commandPaletteResults";

const NEW_TAB_KEY = "happy.newTab.v1";

/**
 * The window's New Tab: which of Thread, Channel or DM it opens on, kept on
 * this device and nowhere else, and what its finders hold. One per window, as
 * the page is the same wherever a New Tab opens.
 */
export const newTabStore: HappyAgentNewTabStore = happyAgentNewTabStoreCreate({
    read() {
        try {
            const value = globalThis.localStorage?.getItem(NEW_TAB_KEY);
            return value ? (JSON.parse(value) as HappyAgentNewTabDocument) : undefined;
        } catch {
            return undefined;
        }
    },
    write(document) {
        try {
            globalThis.localStorage?.setItem(NEW_TAB_KEY, JSON.stringify(document));
        } catch {
            // A storage-denied window still keeps the choice while it is open.
        }
    },
});

/** One thing a New Tab makes: a task that holds content of a kind. */
export interface NewTabHostCreate extends Omit<NewTabCreate, "onCreate" | "id"> {
    readonly id: HappyAgentTaskContentMadeKind;
}

/** What a New Tab needs from the window around it to send and to go somewhere. */
export interface NewTabHost {
    readonly messaging: HappyMessagingStore;
    readonly messagingChannel: (
        channelId: HappyMessagingChannelId,
    ) => HappyMessagingChannelStore | undefined;
    readonly onChannelOpen: (channelId: HappyMessagingChannelId) => void;
    /**
     * The places Go to opens, each where this window can open it. One absent,
     * such as a server that keeps no handbook, has its card dimmed.
     */
    readonly places: Partial<Record<CommandPalettePlace, () => void>>;
    /** What it offers to make besides a conversation, with Thread, Channel and DM. */
    readonly create?: readonly NewTabHostCreate[];
    /** Why the last of those was not made, and the draft it was asked from. */
    readonly createFailure?: { readonly scope: string; readonly message: string };
    /** Which of them is being made, and is opened once it is, for the draft it was asked from. */
    readonly createWaiting?: {
        readonly scope: string;
        readonly id: HappyAgentTaskContentMadeKind;
    };
    readonly createFailureDismiss?: () => void;
}

/** How many recent conversations a finder lists before anything is typed. */
const RECENT_LIMIT = 20;

function initials(name: string): string {
    const words = name.trim().split(/\s+/u).filter(Boolean);
    return (
        words.length > 1 ? `${words[0]![0]}${words[1]![0]}` : (words[0] ?? "?").slice(0, 2)
    ).toUpperCase();
}

function recentFirst<T extends { readonly channel: { readonly lastMessageAt: number | null } }>(
    entries: readonly T[],
): T[] {
    return [...entries].sort(
        (left, right) => (right.channel.lastMessageAt ?? 0) - (left.channel.lastMessageAt ?? 0),
    );
}

/** The channel finder's rows, action and pick, from the reader's own channels. */
export function newTabChannelFinder(
    tab: HappyAgentNewTabSnapshot,
    messaging: HappyMessagingSnapshot,
    store: HappyAgentNewTabStore,
): NewTabFinderProps {
    const typed = happyMessagingChannelNameNormalize(tab.channelQuery.trim());
    const joined = recentFirst(messaging.channels);
    const rows: NewTabFinderRow[] = (
        typed === ""
            ? joined.slice(0, RECENT_LIMIT)
            : joined.filter(({ channel }) => (channel.name ?? "").includes(typed))
    ).map(({ channel, read }) => ({
        id: channel.id,
        label: `#${channel.name ?? ""}`,
        ...(channel.topic ? { detail: channel.topic } : {}),
        icon: "hash" as const,
        ...(read.unread > 0 ? { unread: read.unread } : {}),
        ...(read.mentions > 0 ? { mentioned: true } : {}),
    }));
    const exact = joined.some(({ channel }) => channel.name === typed);
    const target = tab.channelTarget;
    return {
        query: tab.channelQuery,
        onQueryChange: (query) => store.channelQueryUpdate(query),
        placeholder: t().app.newTabFlow.channelPlaceholder,
        ...(messaging.channelCreate && !exact
            ? {
                  action:
                      typed === ""
                          ? {
                                label: t().app.newTabFlow.newChannel,
                                icon: "plus" as const,
                                // A name is what a channel is made with: the
                                // field asks for it.
                                onSelect: () => store.channelQueryUpdate(""),
                            }
                          : {
                                label: t().app.newTabFlow.createChannel({ name: typed }),
                                icon: "plus" as const,
                                onSelect: () =>
                                    store.channelTargetUpdate({ kind: "new", name: typed }),
                            },
              }
            : {}),
        ...(typed === "" ? { heading: t().app.newTabFlow.recent } : {}),
        rows,
        ...(target?.kind === "existing" ? { selectedId: target.channelId } : {}),
        onRowSelect: (id) =>
            store.channelTargetUpdate({
                kind: "existing",
                channelId: id as HappyMessagingChannelId,
            }),
        empty:
            messaging.status === "loading"
                ? t().app.newTabFlow.loadingChannels
                : typed === ""
                  ? t().app.newTabFlow.noChannelsYet
                  : t().app.newTabFlow.noChannelMatches,
    };
}

/**
 * The DM finder: the reader's direct messages, most recent first, and, once
 * something is typed, the people on the server without one yet.
 */
export function newTabDmFinder(
    tab: HappyAgentNewTabSnapshot,
    messaging: HappyMessagingSnapshot,
    store: HappyAgentNewTabStore,
): NewTabFinderProps {
    const typed = tab.dmQuery.trim().toLowerCase();
    const viewerId = messaging.viewerId;
    // People only: a conversation with a bot or an agent is reached through
    // Thread, so one with anyone who does not sign in is left out.
    const withPeople = messaging.dms.filter(({ channel }) => {
        const others = (channel.dmUserIds ?? []).filter((id) => id !== viewerId);
        return others.length > 0 && others.every((id) => messaging.people.has(id));
    });
    const titled = recentFirst(withPeople).map((entry) => ({
        entry,
        title: happyMessagingChannelTitle(entry.channel, messaging.people, viewerId),
    }));
    const dmRows: NewTabFinderRow[] = (
        typed === ""
            ? titled.slice(0, RECENT_LIMIT)
            : titled.filter(({ title }) => title.toLowerCase().includes(typed))
    ).map(({ entry, title }) => {
        const others = (entry.channel.dmUserIds ?? []).filter((id) => id !== viewerId);
        const face = others.length === 1 ? messaging.people.get(others[0]!) : undefined;
        return {
            id: entry.channel.id,
            label: title,
            avatar: {
                initials: initials(title),
                seed: entry.channel.id,
                ...(face?.imageUrl ? { imageUrl: face.imageUrl } : {}),
            },
            ...(entry.read.unread > 0 ? { unread: entry.read.unread } : {}),
            ...(entry.read.mentions > 0 ? { mentioned: true } : {}),
        };
    });
    // Someone typed for who has no one-to-one conversation with the reader yet.
    const withDm = new Set(
        withPeople.flatMap(({ channel }) => {
            const others = (channel.dmUserIds ?? []).filter((id) => id !== viewerId);
            return others.length === 1 ? others : [];
        }),
    );
    const peopleRows: NewTabFinderRow[] =
        typed === ""
            ? []
            : [...messaging.people.values()]
                  .filter(
                      (person) =>
                          person.id !== viewerId &&
                          !withDm.has(person.id) &&
                          person.name.toLowerCase().includes(typed),
                  )
                  .map((person) => ({
                      id: `person:${person.id}`,
                      label: person.name,
                      avatar: {
                          initials: initials(person.name),
                          seed: person.id,
                          ...(person.imageUrl ? { imageUrl: person.imageUrl } : {}),
                      },
                  }));
    const target = tab.dmTarget;
    return {
        query: tab.dmQuery,
        onQueryChange: (query) => store.dmQueryUpdate(query),
        placeholder: t().app.newTabFlow.personPlaceholder,
        ...(typed === "" ? { heading: t().app.newTabFlow.recent } : {}),
        rows: [...dmRows, ...peopleRows],
        ...(target === undefined
            ? {}
            : {
                  selectedId:
                      target.kind === "existing"
                          ? target.channelId
                          : `person:${target.userIds.join(",")}`,
              }),
        onRowSelect: (id) =>
            store.dmTargetUpdate(
                id.startsWith("person:")
                    ? { kind: "people", userIds: [id.slice("person:".length)] }
                    : { kind: "existing", channelId: id as HappyMessagingChannelId },
            ),
        empty:
            messaging.status === "loading"
                ? t().app.newTabFlow.loadingMessages
                : typed === ""
                  ? t().app.newTabFlow.noDmsYet
                  : t().app.newTabFlow.noOneMatches,
    };
}

/** What the composer's footer names as the destination, and whether sending makes it. */
export function newTabTargetLabel(
    tab: HappyAgentNewTabSnapshot,
    messaging: HappyMessagingSnapshot,
): { readonly value?: string; readonly isNew?: true } {
    if (tab.kind === "channel") {
        const target = tab.channelTarget;
        if (target === undefined) return {};
        if (target.kind === "new") return { value: `#${target.name}`, isNew: true };
        const entry = [...messaging.channels, ...messaging.hidden].find(
            ({ channel }) => channel.id === target.channelId,
        );
        return entry ? { value: `#${entry.channel.name ?? ""}` } : {};
    }
    if (tab.kind === "dm") {
        const target = tab.dmTarget;
        if (target === undefined) return {};
        if (target.kind === "people")
            return {
                value: formatList(
                    target.userIds.map(
                        (id) => messaging.people.get(id)?.name ?? t().app.who.someone,
                    ),
                ),
            };
        const entry = [...messaging.dms, ...messaging.hidden].find(
            ({ channel }) => channel.id === target.channelId,
        );
        return entry
            ? {
                  value: happyMessagingChannelTitle(
                      entry.channel,
                      messaging.people,
                      messaging.viewerId,
                  ),
              }
            : {};
    }
    return {};
}
