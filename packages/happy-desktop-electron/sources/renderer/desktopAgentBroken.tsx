import type { ReactNode } from "react";
import type {
    AppHappyAgentDaemonInstall,
    AppHappyAgentDaemonStore,
    AppHappyAgentOutageSnapshot,
    AppHappyAgentOutageStore,
} from "happy-desktop-app";
import { SetupPage, SetupPrompt, SetupRestartContext } from "happy-desktop-ui";
import { drainKeyOf, PLANNED_RESTART_GRACE_MS } from "./desktopAgentUpdateStore";
import { LOCAL_HAPPY_AGENT_ID, type HappyAgentDirectoryStore } from "./happyAgentDirectoryStore";
import type { DesktopRuntimeStore } from "./runtimeStore";
import { t } from "happy-desktop-i18n";

/**
 * How long the local Happy Agent must stay failed before it takes the window.
 * Long enough that a reconnect blip never flashes a full-window screen, short
 * enough that a dead agent is said plainly almost at once.
 */
const BROKEN_HOLD_MS = 3_000;

/**
 * A planned update or restart leaves the agent out of reach for a while: the
 * host can finish before this window has reconnected, and a restart the daemon
 * announced itself is out of reach from its exit until its replacement admits
 * work. The current surface is kept for the same minute the update card
 * waits; ordinary disconnects still use the short hold above.
 */
const RECONNECT_WAIT_MS = PLANNED_RESTART_GRACE_MS;

const HAPPY_URL = "https://happy.engineering";
const HAPPY_AGENT_REPOSITORY_URL = "https://github.com/slopus/happy-agent";

export interface DesktopAgentBrokenSnapshot {
    /** The local Happy Agent is broken. */
    readonly visible: boolean;
    /**
     * Before the first local connection, recovery fills the local surface
     * when a Cloud server is available, or the window on a local-only start.
     * After that first connection the workspace stays mounted with a notice.
     */
    readonly presentation: "window" | "local" | "notice";
    /** What the local connection last reported, verbatim. */
    readonly message?: string;
    /** The local Happy Agent's version, when it has ever been known. */
    readonly version?: string;
    /** This Happy can restart the agent itself: it installed and manages it. */
    readonly restartable: boolean;
    /** The restart's own progress, from the host's report. */
    readonly install: AppHappyAgentDaemonInstall;
    /**
     * A restart asked for here has finished on the host, and this window is
     * still waiting to reach the agent again. The restart is not over for the
     * person looking at it until it does.
     */
    readonly reconnecting: boolean;
}

export interface DesktopAgentBrokenStore {
    get(): DesktopAgentBrokenSnapshot;
    subscribe(listener: () => void): () => void;
    /** Restarts the local Happy Agent through the host's managed restart. */
    restart(): void;
    /** Stops waiting for a drain that will not finish and takes the agent down now. */
    kill(): void;
}

const hidden: DesktopAgentBrokenSnapshot = {
    visible: false,
    presentation: "window",
    restartable: false,
    install: { phase: "idle" },
    reconnecting: false,
};

/**
 * Whether the local Happy Agent is broken badly enough to own the window.
 *
 * Only the local host counts: the machines it is peered with reach this window
 * through it, while a remote that fails is one machine of several and stays a
 * notice beside itself. Even so, once the window has reached the local host, its
 * loss is a notice too: Happy Cloud servers do not go through it, and what was
 * already on screen stays readable (master plan 05). The startup
 * screens keep the window while the runtime still owns it, a protocol gap has a
 * screen of its own, and a restart someone started elsewhere keeps its update
 * card — unless it fails, which is a broken agent again.
 *
 * A restart asked for from this screen keeps the screen, and keeps saying it
 * is restarting, until the agent is connected again: the host reports the
 * restart done as soon as the agent is running, which is seconds before this
 * window is talking to it, and a button offered again in that gap reads as a
 * restart that did nothing.
 */
export function desktopAgentBrokenStoreCreate(input: {
    readonly daemon: AppHappyAgentDaemonStore;
    readonly happyAgents: HappyAgentDirectoryStore;
    readonly runtime: DesktopRuntimeStore;
}): DesktopAgentBrokenStore {
    const listeners = new Set<() => void>();
    let snapshot = hidden;
    let snapshotKey = "";
    let brokenSince: number | undefined;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    let requested = false;
    let returnExpected = false;
    let recoveryVisible = false;
    // Whether this window has reached the local Happy Agent at all. Kept for
    // the window's life: it decides only where an outage is told.
    let everConnected = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    // The daemon-announced restart being waited on, and the last one whose
    // wait ran out, both by process and drain start. A drain is reported again
    // on every reconnect attempt; the one already waited out is never waited on again.
    let drainFollowed: string | undefined;
    let drainSpent: string | undefined;
    let unsubscribes: (() => void)[] = [];

    const holdClear = (): void => {
        if (holdTimer !== undefined) clearTimeout(holdTimer);
        holdTimer = undefined;
    };

    const reconnectClear = (): void => {
        if (reconnectTimer !== undefined) clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
    };

    const read = (): DesktopAgentBrokenSnapshot => {
        const directory = input.happyAgents.get();
        const local = directory.happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID);
        const daemon = input.daemon.get();
        const runtime = input.runtime.get();
        const install = daemon.install;
        if (local?.status === "connected") everConnected = true;
        const restarting = install.phase !== "idle" && install.phase !== "error";
        // The daemon's own word that a replacement follows, whoever restarted it.
        const drain = local?.drain?.intent === "restart" ? drainKeyOf(local.drain) : undefined;
        // Draining can leave the old agent connected for a long time. Only a
        // connection to a daemon that admits work again counts as a return.
        if (restarting) {
            returnExpected = true;
            reconnectClear();
        } else if (drain !== undefined && drain !== drainSpent) {
            if (drainFollowed !== drain) reconnectClear();
            drainFollowed = drain;
            returnExpected = true;
        } else if (
            (local?.status === "connected" && local.drain === undefined) ||
            install.phase === "error"
        ) {
            requested = false;
            returnExpected = false;
            drainFollowed = undefined;
            reconnectClear();
        }
        if ((!restarting && local?.status === "connected") || local?.protocolMismatch !== undefined)
            recoveryVisible = false;
        const reconnecting = (requested || returnExpected) && install.phase === "idle";
        // This timer starts once, when the agent is first out of reach after
        // the restart: a drain still answering is not waited against.
        // Directory notifications cannot extend the deadline indefinitely.
        if (reconnecting && local?.status !== "connected" && reconnectTimer === undefined)
            reconnectTimer = setTimeout(() => {
                reconnectTimer = undefined;
                requested = false;
                returnExpected = false;
                drainSpent = drainFollowed;
                drainFollowed = undefined;
                reconcile();
            }, RECONNECT_WAIT_MS);
        const mounted =
            runtime?.phase === "ready" ||
            directory.happyAgents.some((entry) => entry.session !== undefined);
        // A computer that runs no Happy Agent has none to be broken. The web
        // app's own server is a Happy Cloud server, not an agent to restart:
        // its refusals, such as a profile still to save, are its own screens.
        const broken =
            mounted &&
            runtime?.phase !== "off" &&
            local !== undefined &&
            local.happyCloud !== true &&
            local.protocolMismatch === undefined &&
            (local.status === "error" || local.status === "disconnected");
        if (!broken || restarting || reconnecting) {
            brokenSince = undefined;
            holdClear();
        } else if (brokenSince === undefined) {
            brokenSince = Date.now();
            holdTimer = setTimeout(() => {
                holdTimer = undefined;
                reconcile();
            }, BROKEN_HOLD_MS);
        }
        const held = brokenSince !== undefined && Date.now() - brokenSince >= BROKEN_HOLD_MS;
        const settled = install.phase === "idle" || install.phase === "error";
        const visible =
            local !== undefined &&
            local.protocolMismatch === undefined &&
            (recoveryVisible || (held && settled) || (requested && local.status !== "connected"));
        if (!visible) return hidden;
        // Retrying from recovery never swaps back to the workspace between
        // timeout and failure, or while the host is stopping/starting the agent.
        recoveryVisible = true;
        const version = local?.version ?? daemon.installedVersion;
        // Cloud reaches the window independently of the local agent. Keep
        // its surface and the rail alive even while it is reconnecting.
        const cloud = directory.happyAgents.some(
            (entry) => entry.id !== LOCAL_HAPPY_AGENT_ID && entry.happyCloud === true,
        );
        return {
            visible,
            presentation: everConnected ? "notice" : cloud ? "local" : "window",
            ...(local?.message ? { message: local.message } : {}),
            ...(version ? { version } : {}),
            restartable: daemon.managed && daemon.installedVersion !== undefined,
            install: daemon.install,
            reconnecting,
        };
    };

    const reconcile = (): void => {
        const next = read();
        const key = JSON.stringify(next);
        if (key === snapshotKey) return;
        snapshotKey = key;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                unsubscribes = [
                    input.happyAgents.subscribe(reconcile),
                    input.daemon.subscribe(reconcile),
                    input.runtime.subscribe(reconcile),
                ];
                reconcile();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                for (const unsubscribe of unsubscribes) unsubscribe();
                unsubscribes = [];
                holdClear();
                reconnectClear();
                brokenSince = undefined;
                requested = false;
                returnExpected = false;
                drainFollowed = undefined;
                recoveryVisible = false;
            };
        },
        restart() {
            reconnectClear();
            input.daemon.daemonRestart();
            // Only a restart the daemon store actually started is waited on;
            // one it turned away leaves nothing to wait for.
            requested = input.daemon.get().install.phase !== "idle";
            reconcile();
        },
        kill() {
            input.daemon.daemonInstallKill();
        },
    };
}

/**
 * The prompt someone can hand to any other assistant when Happy itself cannot
 * help: what they are using, what the app actually saw, and where the agent's
 * own documentation lives. It names the repository rather than a path on this
 * machine, so it reads the same on every platform.
 */
export function desktopAgentBrokenPrompt(snapshot: DesktopAgentBrokenSnapshot): string {
    const restartFailure =
        snapshot.install.phase === "error"
            ? ` Restarting it from the app failed: "${snapshot.install.message}".`
            : "";
    return (
        `I'm using Happy (${HAPPY_URL}), and the local Happy Agent on this computer is broken.` +
        ` The Happy desktop app reports: "${snapshot.message ?? "The local Happy Agent is not responding."}"` +
        (snapshot.version ? ` Happy Agent version: ${snapshot.version}.` : "") +
        restartFailure +
        ` Help me diagnose and recover it. Happy Agent's source code and documentation are at` +
        ` ${HAPPY_AGENT_REPOSITORY_URL}; its CLI is \`happy-agent\` with the subcommands` +
        ` start, stop, kill, reload, and status.`
    );
}

function restartStatus(
    install: AppHappyAgentDaemonInstall,
): { readonly label: string; readonly busy: boolean } | undefined {
    switch (install.phase) {
        case "idle":
            return undefined;
        case "draining":
            return { label: t().desktop.agentBroken.askingToStop, busy: true };
        case "stopping":
            return { label: t().desktop.agentBroken.stopping, busy: true };
        case "starting":
            return { label: t().desktop.agentBroken.starting, busy: true };
        case "reconnecting":
            return { label: t().desktop.agentBroken.reconnecting, busy: true };
        case "error":
            return { label: t().desktop.agentBroken.restartFailed, busy: false };
    }
}

/**
 * The local outage as the app tells it beside the local machine's work, once the
 * window has reached that machine: the same restart and its progress, while the
 * window stays as it is.
 */
export function desktopAgentOutageStoreCreate(
    broken: DesktopAgentBrokenStore,
): AppHappyAgentOutageStore {
    let from: DesktopAgentBrokenSnapshot | undefined;
    let outage: AppHappyAgentOutageSnapshot | undefined;
    const get = (): AppHappyAgentOutageSnapshot | undefined => {
        const snapshot = broken.get();
        if (snapshot === from) return outage;
        from = snapshot;
        if (!snapshot.visible || snapshot.presentation !== "notice") outage = undefined;
        else {
            const install = snapshot.install;
            const restart: AppHappyAgentOutageSnapshot["restart"] =
                install.phase === "error"
                    ? { kind: "failed", message: install.message }
                    : install.phase === "draining"
                      ? { kind: "draining", killable: install.killable }
                      : snapshot.reconnecting || install.phase !== "idle"
                        ? { kind: "restarting" }
                        : undefined;
            outage = {
                ...(snapshot.message ? { message: snapshot.message } : {}),
                restartable: snapshot.restartable,
                ...(restart ? { restart } : {}),
            };
        }
        return outage;
    };
    return {
        get,
        subscribe: broken.subscribe,
        restart: () => broken.restart(),
        restartNow: () => broken.kill(),
    };
}

/**
 * Startup recovery in exactly one place, leaving any Cloud surfaces mounted.
 */
export function DesktopAgentBrokenGate(props: {
    readonly children: ReactNode;
    readonly store: DesktopAgentBrokenStore;
    readonly snapshot: DesktopAgentBrokenSnapshot;
    readonly scope: "window" | "local";
}) {
    const { snapshot } = props;
    if (!snapshot.visible || snapshot.presentation !== props.scope) return <>{props.children}</>;
    const status = snapshot.reconnecting
        ? { label: t().desktop.agentBroken.starting, busy: true }
        : restartStatus(snapshot.install);
    const restarting = status?.busy === true;
    return (
        <SetupRestartContext value={undefined}>
            <SetupPage
                {...(snapshot.restartable
                    ? {
                          action: {
                              busy: restarting,
                              label: t().desktop.agentBroken.restart,
                              onSelect: props.store.restart,
                          },
                      }
                    : {})}
                {...(snapshot.install.phase === "draining" && snapshot.install.killable
                    ? {
                          secondary: {
                              label: t().desktop.agentBroken.stopNow,
                              onSelect: props.store.kill,
                          },
                      }
                    : {})}
                copy={
                    snapshot.restartable
                        ? t().desktop.agentBroken.reconnectWhenBack
                        : t().desktop.agentBroken.restartExternal
                }
                data-testid="desktop-agent-broken-screen"
                scene="owl"
                status={status ?? { label: t().desktop.agentBroken.notResponding }}
                statusReserved
                title={
                    props.scope === "local"
                        ? t().desktop.agentBroken.localNotRespondingTitle
                        : t().desktop.agentBroken.brokenTitle
                }
            >
                <SetupPrompt
                    label={t().desktop.agentBroken.diagnosticDetails}
                    preview={
                        snapshot.install.phase === "error"
                            ? snapshot.install.message
                            : (snapshot.message ?? t().desktop.agentBroken.notResponding)
                    }
                    prompt={desktopAgentBrokenPrompt(snapshot)}
                />
            </SetupPage>
        </SetupRestartContext>
    );
}
