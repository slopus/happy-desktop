import { happyCloudServerNameOf } from "../shared/happyCloud";
import { LOCAL_HAPPY_AGENT_ID, type HappyAgentDirectorySnapshot } from "./happyAgentDirectoryStore";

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
