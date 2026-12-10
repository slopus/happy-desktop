import {
    UserError,
    type HappyAgentThisComputerHost,
    type HappyAgentThisComputerHostSnapshot,
} from "happy-desktop-state";
import type { DesktopSupervisor, DesktopSupervisorSnapshot } from "../shared/desktopContract";

const NONE: HappyAgentThisComputerHostSnapshot = {
    state: { kind: "none" },
    credentialDiscovery: undefined,
};

/** This server's part of the runner's word: its link, read with the process it runs in. */
function snapshotOf(
    supervisor: DesktopSupervisorSnapshot,
    connectionId: string,
): HappyAgentThisComputerHostSnapshot {
    const link = supervisor.links.find((entry) => entry.connectionId === connectionId);
    if (!link) return NONE;
    const { process } = supervisor;
    const credentialDiscovery = link.state === "joining" ? undefined : link.credentialDiscovery;
    if (link.state === "joining") {
        if (process.kind === "installing")
            return {
                state: {
                    kind: "installing",
                    progress:
                        process.totalBytes === null
                            ? null
                            : Math.min(1, process.receivedBytes / process.totalBytes),
                },
                credentialDiscovery,
            };
        if (process.kind === "stopped" || process.kind === "starting")
            return { state: { kind: "starting" }, credentialDiscovery };
        return { state: { kind: "joining" }, credentialDiscovery };
    }
    // A runner that stopped is started again by the shell; until then its links are down.
    if (process.kind === "failed" || process.kind === "unsupported")
        return { state: { kind: "failed", error: process.message }, credentialDiscovery };
    const computerId = link.computerId ?? "";
    if (process.kind !== "running")
        return { state: { kind: "connecting", computerId }, credentialDiscovery };
    switch (link.state) {
        case "connected":
            return { state: { kind: "connected", computerId }, credentialDiscovery };
        case "connecting":
            return {
                state: {
                    kind: "connecting",
                    computerId,
                    ...(link.message ? { detail: link.message } : {}),
                },
                credentialDiscovery,
            };
        case "revoked":
            return { state: { kind: "revoked", computerId }, credentialDiscovery };
        case "error":
            return {
                state: {
                    kind: "failed",
                    error: link.message ?? "This computer's link to the server broke.",
                },
                credentialDiscovery,
            };
    }
}

function sameSnapshot(
    left: HappyAgentThisComputerHostSnapshot,
    right: HappyAgentThisComputerHostSnapshot,
): boolean {
    return (
        left.credentialDiscovery === right.credentialDiscovery &&
        JSON.stringify(left.state) === JSON.stringify(right.state)
    );
}

/**
 * This computer for one Happy Cloud server, through the shell's runner. The
 * shell holds the sign-in, mints the join token and joins; this window sees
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
        const mine = snapshotOf(next, connectionId);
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
        async connect(options) {
            answer(await supervisor.linkAdd(connectionId, options));
        },
        async credentialDiscoveryUpdate(value) {
            answer(await supervisor.linkUpdate(connectionId, { credentialDiscovery: value }));
        },
    };
}
