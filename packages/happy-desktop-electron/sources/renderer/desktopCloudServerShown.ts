import type { DesktopHappyCloud } from "../shared/desktopContract";
import { happyCloudServerNameOf } from "../shared/happyCloud";
import type { DesktopCloudConnectStore } from "./desktopCloudConnectStore";
import {
    LOCAL_HAPPY_AGENT_ID,
    type HappyAgentDirectorySnapshot,
    type HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";

type DirectoryEntry = HappyAgentDirectorySnapshot["happyAgents"][number];

/**
 * Whether a server is something to work in, shown as itself: one that lets
 * its member in, or one whose own sign-in is wanted, where the window offers
 * the way back in, which comes before its waitlist or its ban. One whose
 * access is not known yet counts, so nothing offers the welcome for a moment
 * on launch; only a waitlist or a ban, signed in to, takes a server out.
 */
export function desktopRemoteShownAsItself(entry: DirectoryEntry): boolean {
    return entry.access === undefined || entry.signIn !== undefined;
}

/** Whether a server other than this computer is something to work in. */
export function desktopRemoteUsable(directory: HappyAgentDirectorySnapshot): boolean {
    return directory.happyAgents.some(
        (entry) => entry.id !== LOCAL_HAPPY_AGENT_ID && desktopRemoteShownAsItself(entry),
    );
}

/**
 * Whether a server is shown as its reservation rather than itself: it waits
 * its turn, and its sign-in has not ended. One whose sign-in ended is shown
 * as any such server, where the person signs in to it again.
 */
export function desktopReservationShown(entry: DirectoryEntry | undefined): boolean {
    return entry?.access?.state === "waitlisted" && entry.signIn === undefined;
}

/**
 * A server's own sign-in, signed in to again from its "Sign in again". A
 * Happy Cloud server waiting its turn, as the window knows it or as this
 * computer remembers it, is back on its reservation, which asks it at once
 * and opens it once it lets its member in: the window never leaves the
 * person on whatever stood in for it while it waits.
 */
export function desktopCloudSignedInAgain(
    directory: HappyAgentDirectorySnapshot,
    happyAgentId: string,
    to: {
        /** Whether this computer remembers the server, by connection ID, waiting its turn. */
        readonly remembered?: (connectionId: string) => boolean;
        /** The connect flow's reservation of a kept server, by its handle. */
        readonly waitlistShow: (name: string) => void;
    },
): void {
    // Signed in to from behind another server, it is not brought over the one on show.
    if (directory.activeHappyAgentId !== happyAgentId) return;
    const entry = directory.happyAgents.find((candidate) => candidate.id === happyAgentId);
    const connectionId = entry?.remoteId;
    if (!entry || connectionId === undefined) return;
    const name = happyCloudServerNameOf(connectionId);
    if (name === undefined) return;
    const waiting =
        entry.access?.state === "waitlisted" ||
        (entry.access === undefined && to.remembered?.(connectionId) === true);
    if (waiting) to.waitlistShow(name);
}

/**
 * How this window opens a Happy Cloud server already in it, by connection ID.
 *
 * - `open` selects it, as the rail does. One opened from the start page's
 *   way to Happy Cloud leaves the start page (`startLeave`), as does one shown
 *   for its sign-in to be made again.
 * - `show` is the way in from outside the rail (a server's link, the
 *   waitlist's news): one waiting its turn shows its reservation, which asks
 *   it again at once, and any other is selected, over whatever the connect
 *   flow had on screen. One not in this app shows the account's servers,
 *   where it can be joined.
 */
export function desktopCloudServerOpenerCreate(input: {
    readonly directory: Pick<HappyAgentDirectoryStore, "get" | "happyAgentActivate">;
    /** The connect flow, once there is one. */
    readonly connect: () =>
        | Pick<
              DesktopCloudConnectStore,
              "connectCancel" | "waitlistShow" | "serversShow" | "connectionAdopt"
          >
        | undefined;
    /** Leaves the start page for a server that is something to work in. */
    readonly startLeave?: () => void;
}): { open(connectionId: string): void; show(connectionId: string): void } {
    const { directory } = input;
    const entryOf = (connectionId: string) =>
        directory.get().happyAgents.find((candidate) => candidate.remoteId === connectionId);
    const open = (connectionId: string): void => {
        const entry = entryOf(connectionId);
        if (!entry) return;
        if (desktopRemoteShownAsItself(entry)) input.startLeave?.();
        directory.happyAgentActivate(entry.id);
    };
    return {
        open,
        show(connectionId) {
            const connect = input.connect();
            const entry = entryOf(connectionId);
            const name = happyCloudServerNameOf(connectionId);
            if (!entry) {
                connect?.serversShow();
                return;
            }
            // The server shown is the person's before the flow goes: nothing
            // the flow saved to ask it is removed as the flow is dismissed.
            connect?.connectionAdopt(connectionId);
            if (desktopReservationShown(entry) && name !== undefined && connect) {
                connect.connectCancel();
                connect.waitlistShow(name);
                return;
            }
            connect?.connectCancel();
            open(connectionId);
        },
    };
}

/**
 * The rail's Remove from Happy on a Happy Cloud server: the shell revokes its
 * sign-in and takes it off this app's list, and the window stops listing it.
 * Whatever the connect flow saved to ask it is no longer the flow's to
 * remove (`adopt`): a later sign-in to it is someone else's.
 */
export function desktopCloudServerRemove(
    cloud: Pick<DesktopHappyCloud, "serverRemove">,
    directory: Pick<HappyAgentDirectoryStore, "happyAgentCloudForget">,
    connectionId: string,
    adopt?: (connectionId: string) => void,
): void {
    const name = happyCloudServerNameOf(connectionId);
    if (name === undefined) return;
    adopt?.(connectionId);
    void cloud.serverRemove(name).then(
        () => directory.happyAgentCloudForget?.(connectionId),
        () => undefined,
    );
}
