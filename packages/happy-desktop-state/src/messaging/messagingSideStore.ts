import { parseHappyLinks } from "@slopus/happy-agent-client";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import { happyCloudInviteLinkRedact } from "../happyLinks/happyCloudInviteLink.js";
import type {
    HappyMessagingFile,
    HappyMessagingMessage,
    HappyMessagingMessageId,
} from "./messagingTypes.js";

declare const sideTabIdBrand: unique symbol;

/** One tab of a channel's side pane, minted by its store. */
export type HappyMessagingSideTabId = string & { readonly [sideTabIdBrand]: true };

/**
 * What one tab of a channel's side pane shows: a web page in the person's own
 * profile, an artifact, a picture or recording someone sent, or someone's
 * profile.
 */
export type HappyMessagingSideTab =
    | {
          readonly kind: "page";
          readonly id: HappyMessagingSideTabId;
          /** The page's title once it said one, else its host. */
          readonly label: string;
          /** Last committed main-frame location, restored if the page remounts. */
          readonly url: string;
          /** A page here is never closed and opened again; its guest is the tab's. */
          readonly reopenings: 0;
      }
    | {
          readonly kind: "space";
          readonly id: HappyMessagingSideTabId;
          readonly spaceId: string;
          readonly preview: boolean;
      }
    | {
          readonly kind: "artifact";
          readonly id: HappyMessagingSideTabId;
          readonly artifactId: HappyAgentArtifactId;
      }
    | {
          readonly kind: "media";
          readonly id: HappyMessagingSideTabId;
          /** The item of the channel's list it shows; see `HappyMessagingChannelItem`. */
          readonly itemId: string;
          readonly file: HappyMessagingFile & { readonly kind: "photo" | "video" };
      }
    | {
          readonly kind: "person";
          readonly id: HappyMessagingSideTabId;
          /** Whose profile it shows, by user ID. */
          readonly userId: string;
      };

/**
 * A channel's side pane: Activity, its pinned first tab listing what the
 * channel sent, then what the reader opened from the channel beside it.
 */
export interface HappyMessagingSideSnapshot {
    readonly open: boolean;
    readonly tabs: readonly HappyMessagingSideTab[];
    readonly activeId: "activity" | HappyMessagingSideTabId;
    /** The item Activity's list marks as the one open, by its `id`. */
    readonly itemSelectedId?: string;
    /** The pages this pane keeps live, for the browser that draws them. */
    readonly browserTabs: readonly Extract<HappyMessagingSideTab, { kind: "page" }>[];
}

export interface HappyMessagingSideStore {
    get(): HappyMessagingSideSnapshot;
    subscribe(listener: () => void): () => void;
    /** Shows or folds the pane away. Folded, its tabs stay as they are. */
    openToggle(): void;
    /** Brings Activity to the front of a shown pane. */
    activitySelect(): void;
    /**
     * Opens a web link the channel offered in a tab of its own, in the
     * person's own profile, at the front of a shown pane. Anything but an
     * http or https address opens nothing.
     */
    pageOpen(url: string): void;
    /** Reconciles the location and title the page's browser reported. */
    pageUpdate(tabId: HappyMessagingSideTabId, update: HappyMessagingSidePageUpdate): void;
    /**
     * Shows an artifact in a tab of its own at the front of a shown pane,
     * selecting the tab already showing it rather than adding another.
     */
    artifactOpen(artifactId: HappyAgentArtifactId): void;
    /** Reuse the same tab when switching between a Space and its preview. */
    spaceOpen(spaceId: string, preview: boolean): void;
    /** Shows a picture or recording of the channel's list the same way. */
    mediaOpen(item: Extract<HappyMessagingChannelItem, { kind: "file" }>): void;
    /**
     * Shows someone's profile the same way: a name, a face, or a mention
     * clicked in the channel, or a row of its members.
     */
    personOpen(userId: string): void;
    tabSelect(tabId: HappyMessagingSideTabId): void;
    /** Closes one tab; Activity takes the front where it had it. */
    tabClose(tabId: HappyMessagingSideTabId): void;
    /**
     * Marks one item of the channel's list as the one open. It opens nothing
     * and brings nothing to the front.
     */
    itemSelect(id: string): void;
    [Symbol.dispose](): void;
}

export interface HappyMessagingSidePageUpdate {
    readonly url?: string;
    readonly title?: string;
}

/**
 * One thing a channel sent that opens again: an artifact a message linked, or
 * a file someone attached. `id` is stable while the message stands.
 */
export type HappyMessagingChannelItem =
    | {
          readonly kind: "artifact";
          readonly id: string;
          readonly artifactId: HappyAgentArtifactId;
          readonly at: number;
      }
    | {
          readonly kind: "file";
          readonly id: string;
          readonly messageId: HappyMessagingMessageId;
          readonly file: HappyMessagingFile;
          readonly at: number;
      };

/**
 * Everything a channel's messages sent that opens again, newest first, flat.
 * An artifact is listed once, where it was last linked; a file once, where
 * it was attached.
 */
export function happyMessagingChannelItems(
    messages: readonly HappyMessagingMessage[],
): readonly HappyMessagingChannelItem[] {
    const items: HappyMessagingChannelItem[] = [];
    const seen = new Set<string>();
    for (let position = messages.length - 1; position >= 0; position -= 1) {
        const message = messages[position]!;
        if (message.status === "deleted") continue;
        for (let index = message.attachments.length - 1; index >= 0; index -= 1)
            items.push({
                kind: "file",
                id: `file:${message.id}:${String(index)}`,
                messageId: message.id,
                file: message.attachments[index]!,
                at: message.createdAt,
            });
        if (!message.text.includes("happy")) continue;
        const linked: HappyAgentArtifactId[] = [];
        for (const segment of parseHappyLinks(message.text))
            if (
                segment.type === "link" &&
                segment.link?.type === "reference" &&
                segment.link.reference.kind === "artifact"
            )
                linked.push(segment.link.reference.id as HappyAgentArtifactId);
        for (let index = linked.length - 1; index >= 0; index -= 1) {
            const id = `artifact:${linked[index]!}`;
            if (seen.has(id)) continue;
            seen.add(id);
            items.push({ kind: "artifact", id, artifactId: linked[index]!, at: message.createdAt });
        }
    }
    return items;
}

const NO_TABS: readonly HappyMessagingSideTab[] = [];

/** Accepts only ordinary web locations, held without an invite link's token. */
function pageUrl(candidate: string): string | undefined {
    try {
        const parsed = new URL(candidate);
        return parsed.protocol === "http:" || parsed.protocol === "https:"
            ? happyCloudInviteLinkRedact(parsed.href)
            : undefined;
    } catch {
        return undefined;
    }
}

function pageLabel(url: string): string {
    try {
        return new URL(url).hostname.replace(/^www\./u, "") || "Browser";
    } catch {
        return "Browser";
    }
}

/**
 * A channel's side pane, in memory for as long as the window keeps the
 * channel. It opens nothing on its own: what the reader opens from the
 * channel lands in it, and it shows itself to show that.
 */
export function happyMessagingSideStoreCreate(): HappyMessagingSideStore {
    const listeners = new Set<() => void>();
    let nextTabNumber = 1;
    let disposed = false;
    let snapshot: HappyMessagingSideSnapshot = {
        open: false,
        tabs: NO_TABS,
        activeId: "activity",
        browserTabs: [],
    };
    const set = (next: Omit<HappyMessagingSideSnapshot, "browserTabs">): void => {
        if (disposed) return;
        const browserTabs =
            next.tabs === snapshot.tabs
                ? snapshot.browserTabs
                : next.tabs.filter(
                      (tab): tab is Extract<HappyMessagingSideTab, { kind: "page" }> =>
                          tab.kind === "page",
                  );
        snapshot = { ...next, browserTabs };
        for (const listener of listeners) listener();
    };
    const tabId = (): HappyMessagingSideTabId => {
        const id = `side_${String(nextTabNumber)}` as HappyMessagingSideTabId;
        nextTabNumber += 1;
        return id;
    };
    /** Brings the tab `matches` finds to the front of a shown pane, or adds the one `create` makes. */
    const tabShow = (
        matches: (tab: HappyMessagingSideTab) => boolean,
        create: (id: HappyMessagingSideTabId) => HappyMessagingSideTab,
    ): void => {
        const found = snapshot.tabs.find(matches);
        if (found) {
            set({ ...snapshot, open: true, activeId: found.id });
            return;
        }
        const tab = create(tabId());
        set({ ...snapshot, open: true, tabs: [...snapshot.tabs, tab], activeId: tab.id });
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        openToggle() {
            set({ ...snapshot, open: !snapshot.open });
        },
        activitySelect() {
            if (snapshot.open && snapshot.activeId === "activity") return;
            set({ ...snapshot, open: true, activeId: "activity" });
        },
        pageOpen(candidate) {
            const url = pageUrl(candidate);
            if (url === undefined) return;
            const tab: HappyMessagingSideTab = {
                kind: "page",
                id: tabId(),
                label: pageLabel(url),
                url,
                reopenings: 0,
            };
            set({ ...snapshot, open: true, tabs: [...snapshot.tabs, tab], activeId: tab.id });
        },
        pageUpdate(id, update) {
            const index = snapshot.tabs.findIndex((tab) => tab.id === id);
            const tab = snapshot.tabs[index];
            if (tab?.kind !== "page") return;
            const url = (update.url === undefined ? undefined : pageUrl(update.url)) ?? tab.url;
            const title = update.title?.trim();
            const label =
                title !== undefined && title.length > 0
                    ? title.slice(0, 80)
                    : url !== tab.url
                      ? pageLabel(url)
                      : tab.label;
            if (url === tab.url && label === tab.label) return;
            const tabs = [...snapshot.tabs];
            tabs[index] = { ...tab, url, label };
            set({ ...snapshot, tabs });
        },
        spaceOpen(spaceId, preview) {
            const found = snapshot.tabs.find(
                (tab) => tab.kind === "space" && tab.spaceId === spaceId,
            );
            if (found?.kind === "space" && found.preview !== preview) {
                set({
                    ...snapshot,
                    open: true,
                    activeId: found.id,
                    tabs: snapshot.tabs.map((tab) => (tab === found ? { ...found, preview } : tab)),
                });
            } else
                tabShow(
                    (tab) => tab === found,
                    (id) => ({ kind: "space", id, spaceId, preview }),
                );
        },
        artifactOpen(artifactId) {
            tabShow(
                (tab) => tab.kind === "artifact" && tab.artifactId === artifactId,
                (id) => ({ kind: "artifact", id, artifactId }),
            );
        },
        mediaOpen(item) {
            const file = item.file;
            if (file.kind !== "photo" && file.kind !== "video") return;
            tabShow(
                (tab) => tab.kind === "media" && tab.itemId === item.id,
                (id) => ({ kind: "media", id, itemId: item.id, file }),
            );
        },
        personOpen(userId) {
            if (userId.length === 0) return;
            tabShow(
                (tab) => tab.kind === "person" && tab.userId === userId,
                (id) => ({ kind: "person", id, userId }),
            );
        },
        tabSelect(id) {
            if (!snapshot.tabs.some((tab) => tab.id === id)) return;
            if (snapshot.open && snapshot.activeId === id) return;
            set({ ...snapshot, open: true, activeId: id });
        },
        tabClose(id) {
            const index = snapshot.tabs.findIndex((tab) => tab.id === id);
            if (index < 0) return;
            const tabs = snapshot.tabs.filter((tab) => tab.id !== id);
            // The neighbour takes the front, as a closed tab's does anywhere;
            // with none left, Activity does.
            const activeId =
                snapshot.activeId !== id
                    ? snapshot.activeId
                    : (tabs[Math.min(index, tabs.length - 1)]?.id ?? "activity");
            set({ ...snapshot, tabs: tabs.length === 0 ? NO_TABS : tabs, activeId });
        },
        itemSelect(id) {
            if (snapshot.itemSelectedId === id) return;
            set({ ...snapshot, itemSelectedId: id });
        },
        [Symbol.dispose]() {
            disposed = true;
            listeners.clear();
        },
    };
}
