import type { AppHappyAgentDaemonSnapshot, AppHappyAgentDaemonStore } from "happy-desktop-app";
import type { DesktopDaemonSnapshot, HappyDesktopBridge } from "../shared/desktopContract";

const initial: AppHappyAgentDaemonSnapshot = {
    install: { phase: "idle" },
    managed: true,
    operation: "checking",
    runtime: "stopped",
    updateAvailable: false,
    versions: [],
};

/** Adapts the narrow native daemon bridge into the settings surface store. */
export function desktopDaemonStoreCreate(bridge: HappyDesktopBridge): AppHappyAgentDaemonStore {
    const listeners = new Set<() => void>();
    let snapshot = initial;
    let unsubscribe: (() => void) | undefined;
    let eventReceived = false;
    /**
     * The restart asked for here that the main process has not begun: it may
     * wait behind a check, whose own reports still say no install is running.
     */
    let asked: AppHappyAgentDaemonSnapshot["install"] | undefined;

    const publish = (next: AppHappyAgentDaemonSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const set = (next: DesktopDaemonSnapshot): void => {
        if (next.install.phase !== "idle") asked = undefined;
        const projected = daemonProject(next);
        publish(asked === undefined ? projected : { ...projected, install: asked });
    };

    const fail = (error: unknown): void =>
        publish({ ...snapshot, error: displayError(error), operation: "idle" });
    /** Shows a restart as begun, until the main process says how it goes or it ends. */
    const installAsk = (
        reason: "install" | "restart",
        version: string,
        run: () => Promise<void>,
    ): void => {
        const install = {
            killable: false,
            phase: "draining",
            reason,
            version,
            waitingFor: [],
            waitingPeak: 0,
        } as const;
        asked = install;
        publish({ ...snapshot, error: undefined, install });
        /** Ended without ever being reported, so nothing else takes it down. */
        const settle = (): void => {
            if (asked !== install) return;
            asked = undefined;
            publish({ ...snapshot, install: { phase: "idle" } });
        };
        void run().then(settle, (error: unknown) => {
            settle();
            fail(error);
        });
    };
    const busy = (): boolean =>
        snapshot.operation === "upgrading" || snapshot.operation === "downloading";

    return {
        daemonCheck() {
            if (busy() || snapshot.operation === "checking") return;
            publish({ ...snapshot, error: undefined, operation: "checking" });
            void bridge.daemonCheck().catch(fail);
        },
        daemonInstall() {
            // A failed update may be run again straight from its failure.
            if (busy() || !installSettled(snapshot) || !snapshot.readyVersion) return;
            installAsk("install", snapshot.readyVersion, () => bridge.daemonInstall());
        },
        daemonInstallDismiss() {
            if (snapshot.install.phase === "idle") return;
            asked = undefined;
            const { error: _error, ...current } = snapshot;
            publish({ ...current, install: { phase: "idle" } });
            void bridge.daemonInstallDismiss().catch(fail);
        },
        daemonInstallKill() {
            if (snapshot.install.phase !== "draining") return;
            void bridge.daemonInstallKill().catch(fail);
        },
        daemonRestart() {
            if (busy() || !installSettled(snapshot) || !snapshot.installedVersion) return;
            installAsk("restart", snapshot.installedVersion, () => bridge.daemonRestart());
        },
        daemonUpgrade() {
            if (busy()) return;
            publish({ ...snapshot, error: undefined, operation: "upgrading" });
            void bridge.daemonUpgrade().catch(fail);
        },
        daemonVersionSelect(version) {
            if (busy() || version === snapshot.installedVersion) return;
            publish({ ...snapshot, error: undefined, operation: "upgrading" });
            void bridge.daemonVersionSelect(version).catch(fail);
        },
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                eventReceived = false;
                unsubscribe = bridge.daemonSubscribe((next) => {
                    eventReceived = true;
                    set(next);
                });
                void bridge.daemonGet().then(
                    (next) => {
                        if (!eventReceived) set(next);
                    },
                    (error: unknown) =>
                        publish({
                            ...snapshot,
                            error: displayError(error),
                            operation: "idle",
                        }),
                );
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                unsubscribe?.();
                unsubscribe = undefined;
            };
        },
    };
}

function daemonProject(snapshot: DesktopDaemonSnapshot): AppHappyAgentDaemonSnapshot {
    return {
        ...(snapshot.availableVersion ? { availableVersion: snapshot.availableVersion } : {}),
        ...(snapshot.error ? { error: snapshot.error } : {}),
        ...(snapshot.installedVersion ? { installedVersion: snapshot.installedVersion } : {}),
        ...(snapshot.message ? { message: snapshot.message } : {}),
        managed: snapshot.managed,
        ...(snapshot.readyVersion ? { readyVersion: snapshot.readyVersion } : {}),
        install: snapshot.install,
        // The settings surface has no first install to describe — it exists only
        // once there is a working agent to open settings against — so the one
        // operation it cannot be looking at is reported as what it is from that
        // surface's point of view: bytes arriving.
        operation: snapshot.operation === "installing" ? "downloading" : snapshot.operation,
        runtime: snapshot.runtime,
        updateAvailable: snapshot.updateAvailable,
        versions: snapshot.versions,
    };
}

/** No update is running: none has started, or the last one failed. */
function installSettled(snapshot: AppHappyAgentDaemonSnapshot): boolean {
    return snapshot.install.phase === "idle" || snapshot.install.phase === "error";
}

function displayError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}
