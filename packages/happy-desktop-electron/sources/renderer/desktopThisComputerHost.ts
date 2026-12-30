import {
    UserError,
    type HappyAgentThisComputerHost,
    type HappyAgentThisComputerHostSnapshot,
} from "happy-desktop-state";
import type { DesktopSupervisor, DesktopSupervisorSnapshot } from "../shared/desktopContract";
import { t } from "happy-desktop-i18n";
import { desktopOs } from "./desktopOs";

const NONE: HappyAgentThisComputerHostSnapshot = { state: { kind: "none" } };

/** This server's runner: its own process, and its link. */
function snapshotOf(
    supervisor: DesktopSupervisorSnapshot,
    connectionId: string,
): HappyAgentThisComputerHostSnapshot {
    const link = supervisor.links.find((entry) => entry.connectionId === connectionId);
    if (!link) return NONE;
    const { process } = link;
    // A runner that stopped is started again by the shell; until then its link is down.
    if (process.kind === "failed" || process.kind === "unsupported")
        return { state: { kind: "failed", error: process.message } };
    if (link.state === "joining")
        return { state: { kind: process.kind === "running" ? "joining" : "starting" } };
    // Connecting it failed before the server named a computer; the shell tries again.
    if (link.state === "error" && link.computerId === null)
        return {
            state: { kind: "failed", error: link.message ?? t().desktop.thisComputer.linkBroke },
        };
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
                    error: link.message ?? t().desktop.thisComputer.linkBroke,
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

/** Whether agents can work on this computer: on Windows, where this shell's runner is new enough. */
export function desktopThisComputerWorks(supervisor: DesktopSupervisor): boolean {
    return desktopOs() !== "win" || supervisor.windowsWork === true;
}

/** The first build of Windows 11 24H2: no Windows before it has the sandbox agents run in. */
const WINDOWS_SANDBOX_BUILD = 26_100;

/**
 * Whether this version of Windows certainly has no sandbox. A later one that misses an update
 * may have none either: the build says nothing of updates, so the server says it once connected.
 */
export function desktopWithoutSandbox(): boolean {
    if (desktopOs() !== "win") return false;
    const build = Number(window.happyDesktop?.system?.osVersion?.split(".")[2]);
    return build > 0 && build < WINDOWS_SANDBOX_BUILD;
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
        ...(supervisor.gitAccess === true ? { gitAccess: true as const } : {}),
        works: desktopThisComputerWorks(supervisor),
        ...(desktopWithoutSandbox() ? { withoutSandbox: true as const } : {}),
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
