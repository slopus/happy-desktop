import type { AppSidebarAnnouncement, AppSidebarAnnouncementStore } from "happy-desktop-app";
import { happyCloudServerNameOf } from "../shared/happyCloud";
import type { HappyAgentDirectoryWaitlist } from "./happyAgentDirectoryStore";

/**
 * Happy Cloud's waitlist as this computer remembers it, by connection ID: the
 * servers last heard waiting their turn, and those since let in whose news
 * the sidebar still has to tell. It outlives a restart, so a server let in
 * while Happy was closed is told as one, and so does putting the news away.
 * The news goes once its server's setup is on screen.
 */
export interface DesktopCloudWaitlistStore
    extends AppSidebarAnnouncementStore, HappyAgentDirectoryWaitlist {
    /**
     * What the window holds now: the Happy Cloud servers it lists, and the one
     * on screen with its member let in, whose news is then told.
     */
    directoryUpdate(listed: ReadonlySet<string>, opened: string | undefined): void;
}

type WaitlistState = "waitlisted" | "admitted";

const KEY = "happy.cloud.waitlist.v1";

const BODY = "You're off the waitlist. Click to finish setting it up.";

/**
 * What the sidebar's waitlist news did, by the server's connection ID, for
 * whoever counts how it is used: shown once per server per showing, then
 * opened or dismissed.
 */
export interface DesktopCloudWaitlistReport {
    readonly kind: "shown" | "opened" | "dismissed";
    readonly connectionId: string;
}

export function desktopCloudWaitlistStoreCreate(input: {
    readonly storage: Storage;
    /** Opens a server already in this app, by its connection ID. */
    readonly open: (connectionId: string) => void;
    /** Told what the news did; nothing waits on it. */
    readonly report?: (report: DesktopCloudWaitlistReport) => void;
}): DesktopCloudWaitlistStore {
    const { storage } = input;
    const read = (): Map<string, WaitlistState> => {
        try {
            const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? "{}");
            if (typeof parsed !== "object" || parsed === null) return new Map();
            return new Map(
                Object.entries(parsed).filter(
                    (entry): entry is [string, WaitlistState] =>
                        happyCloudServerNameOf(entry[0]) !== undefined &&
                        (entry[1] === "waitlisted" || entry[1] === "admitted"),
                ),
            );
        } catch {
            return new Map();
        }
    };
    const servers = read();
    // Whether the last write was stored, so what is held now outlives a restart.
    let stored = true;
    const listeners = new Set<() => void>();
    let listed: ReadonlySet<string> = new Set();
    let opened: string | undefined;
    let announcement: AppSidebarAnnouncement | undefined;

    /** The first server let in that is still listed, kept as the same object while it stands. */
    const announcementRead = (): AppSidebarAnnouncement | undefined => {
        for (const [connectionId, state] of servers) {
            if (state !== "admitted" || !listed.has(connectionId)) continue;
            if (announcement?.id === connectionId) return announcement;
            const name = happyCloudServerNameOf(connectionId);
            if (name === undefined) continue;
            return {
                id: connectionId,
                kind: "cloudServerReady",
                title: `@${name} Happy Cloud server is ready for you!`,
                body: BODY,
            };
        }
        return undefined;
    };
    const changed = (): void => {
        try {
            storage.setItem(KEY, JSON.stringify(Object.fromEntries(servers)));
            stored = true;
        } catch {
            // Storage full or refused: the waitlist is remembered for this window only.
            stored = false;
        }
        publish();
    };
    const publish = (): void => {
        const next = announcementRead();
        if (next === announcement) return;
        announcement = next;
        if (next) input.report?.({ kind: "shown", connectionId: next.id });
        for (const listener of listeners) listener();
    };

    return {
        get: () => announcement,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        announcementOpen(id) {
            if (servers.get(id) !== "admitted") return;
            input.report?.({ kind: "opened", connectionId: id });
            input.open(id);
        },
        announcementDismiss(id) {
            if (!servers.delete(id)) return;
            input.report?.({ kind: "dismissed", connectionId: id });
            changed();
        },
        remembered: (connectionId) => servers.get(connectionId) === "waitlisted",
        waitlisted(connectionId) {
            if (servers.get(connectionId) === "waitlisted" && stored) return true;
            servers.set(connectionId, "waitlisted");
            changed();
            return stored;
        },
        admitted(connectionId) {
            if (!servers.has(connectionId)) return;
            // Let in while its setup is already on screen, there is nothing to tell.
            if (connectionId === opened) servers.delete(connectionId);
            else servers.set(connectionId, "admitted");
            changed();
        },
        directoryUpdate(nextListed, nextOpened) {
            listed = nextListed;
            opened = nextOpened;
            if (nextOpened !== undefined && servers.get(nextOpened) === "admitted") {
                servers.delete(nextOpened);
                changed();
                return;
            }
            publish();
        },
    };
}
