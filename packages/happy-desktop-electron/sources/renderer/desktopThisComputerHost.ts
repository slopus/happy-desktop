import {
    UserError,
    type HappyAgentThisComputerHost,
    type HappyAgentThisComputerHostSnapshot,
} from "happy-desktop-state";
import type { DesktopSupervisor, DesktopSupervisorSnapshot } from "../shared/desktopContract";

const NONE: HappyAgentThisComputerHostSnapshot = { state: { kind: "none" } };

/** This server's runner: its own process, and its link. */
function snapshotOf(
    supervisor: DesktopSupervisorSnapshot,
    connectionId: string,
): HappyAgentThisComputerHostSnapshot {
    const link = supervisor.links.find((entry) => entry.connectionId === connectionId);
    if (!link) return NONE;
    const { process } = link;
    if (process.kind === "installing")
        return {
            state: {
                kind: "installing",
                progress:
                    process.totalBytes === null
                        ? null
                        : Math.min(1, process.receivedBytes / process.totalBytes),
            },
        };
    // A runner that stopped is started again by the shell; until then its link is down.
    if (process.kind === "failed" || process.kind === "unsupported")
        return { state: { kind: "failed", error: process.message } };
    if (link.state === "joining")
        return { state: { kind: process.kind === "running" ? "joining" : "starting" } };
    if (link.state === "starting" || link.computerId === null)
        return { state: { kind: "starting" } };
    const computerId = link.computerId;
    if (process.kind !== "running") return { state: { kind: "connecting", computerId } };
    switch (link.state) {
        case "connected":
            return { state: { kind: "connected", computerId } };
        case "connecting":
            return {
                state: {
                    kind: "connecting",
                    computerId,
                    ...(link.message ? { detail: link.message } : {}),
                },
            };
        case "revoked":
            return { state: { kind: "revoked", computerId } };
        case "error":
            return {
                state: {
                    kind: "failed",
                    error: link.message ?? "This computer's link to the server broke.",
                },
            };
    }
}

function sameSnapshot(
    left: HappyAgentThisComputerHostSnapshot,
    right: HappyAgentThisComputerHostSnapshot,
): boolean {
    return left.user === right.user && JSON.stringify(left.state) === JSON.stringify(right.state);
}

/**
 * This computer for one Happy Cloud server, through the shell's runner. The
 * shell holds the sign-in and the connect tokens, and connects; this window sees
 * only states and the computer's ID.
 */
export function desktopThisComputerHostCreate(
    supervisor: DesktopSupervisor,
    connectionId: string,
): HappyAgentThisComputerHost {
    let snapshot = NONE;
    const listeners = new Set<() => void>();
    let unsubscribe: (() => void) | undefined;
    const receive = (next: DesktopSupervisorSnapshot): void => {
        const found = snapshotOf(next, connectionId);
        const mine = next.user && found !== NONE ? { ...found, user: next.user } : found;
        if (sameSnapshot(mine, snapshot)) return;
        snapshot = mine;
        for (const listener of listeners) listener();
    };
    const answer = (result: Awaited<ReturnType<DesktopSupervisor["linkAdd"]>>): void => {
        if (!result.ok) throw new UserError(result.message, result.code);
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (!unsubscribe) {
                unsubscribe = supervisor.subscribe(receive);
                void supervisor.get().then(receive, () => undefined);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) {
                    unsubscribe?.();
                    unsubscribe = undefined;
                }
            };
        },
        async connect() {
            answer(await supervisor.linkAdd(connectionId));
        },
    };
}
