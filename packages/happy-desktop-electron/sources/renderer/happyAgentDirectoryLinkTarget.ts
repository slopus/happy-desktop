import { happyCloudWebOrigin, type HappyLinkTarget } from "happy-desktop-state";
import type { HappyAgentDirectorySnapshot } from "./happyAgentDirectoryStore";

/**
 * Where an instance link stands in this window: on the connection whose own
 * health named that instance, live or not yet. A connection that has not said
 * which instance it is leaves the answer open; only once every one has said is
 * an instance no connection names unknown.
 */
export function happyAgentDirectoryLinkTarget(
    snapshot: HappyAgentDirectorySnapshot,
    instanceId: string,
): HappyLinkTarget {
    const matches = snapshot.happyAgents.filter((candidate) => candidate.instanceId === instanceId);
    const entry =
        matches.find((candidate) => candidate.id === snapshot.activeHappyAgentId) ??
        (matches.length === 1 ? matches[0] : undefined);
    if (entry)
        return entry.status === "connected" && entry.session
            ? { kind: "live", happyAgentId: entry.id }
            : { kind: "waiting", label: entry.label };
    return snapshot.happyAgents.some((candidate) => candidate.instanceId === undefined)
        ? { kind: "undetermined" }
        : { kind: "unknown" };
}

/**
 * Where a Happy Cloud server's web link stands in this window: on the
 * connection whose web origin is that server's, live or not yet; unknown when
 * this window holds no such server.
 */
export function happyAgentDirectoryCloudLinkTarget(
    snapshot: HappyAgentDirectorySnapshot,
    serverName: string,
): HappyLinkTarget {
    const webOrigin = happyCloudWebOrigin(serverName);
    const matches = snapshot.happyAgents.filter((candidate) => candidate.webOrigin === webOrigin);
    const entry =
        matches.find((candidate) => candidate.id === snapshot.activeHappyAgentId) ??
        (matches.length === 1 ? matches[0] : undefined);
    if (entry === undefined) return { kind: "unknown" };
    return entry.status === "connected" && entry.session
        ? { kind: "live", happyAgentId: entry.id }
        : { kind: "waiting", label: entry.label };
}
