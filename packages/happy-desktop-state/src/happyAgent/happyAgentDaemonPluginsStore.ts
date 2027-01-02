import {
    HappyAgentApiError,
    type AvailablePlugin,
    type HappyAgentClient,
    type PluginInstallation,
    type PluginInstallationStatus,
} from "happy-desktop-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type {
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginInstallationStatus,
    HappyAgentPluginsSnapshot,
    HappyAgentPluginsStore,
} from "./happyAgentPluginsStore.js";
import { happyAgentPluginCurrentStoreNone } from "./happyAgentPluginCurrentStore.js";
import { happyAgentPluginEndpointsStoreNone } from "./happyAgentPluginEndpointsStore.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

export interface HappyAgentDaemonPluginsStoreDeps {
    readonly client: Pick<
        HappyAgentClient,
        "listAvailablePlugins" | "listPlugins" | "installPlugin" | "uninstallPlugin"
    >;
    readonly sync: HappyAgentSync;
}

/** One catalog entry the store installs from: the version it offers for a plugin. */
type CatalogEntry = Pick<AvailablePlugin, "source" | "pluginId" | "version">;

const EMPTY: HappyAgentPluginsSnapshot = {
    loading: true,
    plugins: [],
    installations: [],
    customPlugins: [],
    manage: true,
};
/** How long a failed read waits before it is tried again while the list is watched. */
const RETRY_MS = 4_000;
const PLUGIN_EVENTS = ["plugins.updated"] as const;

const STATUS: Record<PluginInstallationStatus, HappyAgentPluginInstallationStatus> = {
    installing: "installing",
    installed: "active",
    failed: "failed",
};

/*
 * The two catalogs are never merged: a plugin ID may name a different plugin
 * in each, so the store keys every plugin by its catalog too. The key is only
 * ever looked up, never taken apart.
 */
function keyOf(entry: { readonly source: string; readonly pluginId: string }): string {
    return `${entry.source}:${entry.pluginId}`;
}

/* Numeric parts compare as numbers; a release sorts after its prereleases. */
function versionCompare(left: string, right: string): number {
    const [leftCore = "", leftPre] = left.split("-", 2);
    const [rightCore = "", rightPre] = right.split("-", 2);
    const leftParts = leftCore.split(".");
    const rightParts = rightCore.split(".");
    for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
        const difference = Number(leftParts[index] ?? 0) - Number(rightParts[index] ?? 0);
        if (Number.isFinite(difference) && difference !== 0) return difference;
    }
    if (leftPre === undefined) return rightPre === undefined ? 0 : 1;
    if (rightPre === undefined) return -1;
    return leftPre.localeCompare(rightPre, undefined, { numeric: true });
}

/** Per plugin, the newest version this machine can install, or else the newest. */
function offered(available: readonly AvailablePlugin[]): Map<string, AvailablePlugin> {
    const chosen = new Map<string, AvailablePlugin>();
    for (const entry of available) {
        const key = keyOf(entry);
        const current = chosen.get(key);
        if (
            current === undefined ||
            (entry.installable && !current.installable) ||
            (entry.installable === current.installable &&
                versionCompare(entry.version, current.version) > 0)
        )
            chosen.set(key, entry);
    }
    return chosen;
}

function pluginProject(entry: AvailablePlugin): HappyAgentPlugin {
    return {
        id: keyOf(entry),
        kind: "integration",
        name: entry.name || entry.pluginId,
        description: entry.description,
        version: entry.version,
        image: null,
        tools: [],
        authRequired: false,
        authMethods: [],
        multiInstance: entry.multiInstance,
        // The machine's, with nobody to choose between.
        sharing: null,
        installRefusal: entry.installable
            ? null
            : (entry.reason ?? t().desktop.machinePlugins.cantInstallVersion),
        catalog: entry.source,
        // The machine's installations set it once both are read.
        install: { state: "notInstalled", installationId: null },
        store: null,
    };
}

function installationsProject(
    installed: readonly PluginInstallation[],
): HappyAgentPluginInstallation[] {
    const counts = new Map<string, number>();
    return [...installed]
        .sort((left, right) => left.createdAt - right.createdAt)
        .map((entry) => {
            const key = keyOf(entry);
            const ordinal = (counts.get(key) ?? 0) + 1;
            counts.set(key, ordinal);
            return {
                id: entry.id,
                pluginId: key,
                kind: "integration",
                // On the machine, never one member's own.
                owner: "team",
                name: entry.name || entry.pluginId,
                ordinal,
                label: null,
                status: STATUS[entry.status],
                error: entry.status === "failed" ? entry.error : null,
                authMethod: null,
                toolPrefix: null,
                image: null,
                presentation: null,
                available: true,
                // A machine's plugins have no server-wide switch or tool defaults.
                enabled: true,
                defaultTools: null,
                defaultToolGroups: [],
            };
        });
}

/**
 * A Happy Agent's plugins: what its public and cluster catalogs offer, and
 * what it installed. Live while watched: the connection's bootstrap,
 * reconciles and `plugins.updated` are delivery hints, each answered by one
 * read of both lists. Installing is answered at once and finishes in the
 * background, which `plugins.updated` reports.
 */
export function happyAgentDaemonPluginsStoreCreate(
    deps: HappyAgentDaemonPluginsStoreDeps,
): HappyAgentPluginsStore {
    const store = createStore<HappyAgentPluginsSnapshot>()(() => EMPTY);
    const listeners = new Set<() => void>();
    let disposed = false;
    let follower: AbortController | undefined;
    let reading: AbortController | undefined;
    let readAgain = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    /** What each plugin key installs, as last read. */
    let catalog = new Map<string, CatalogEntry>();

    const retryCancel = (): void => {
        if (retry === undefined) return;
        clearTimeout(retry);
        retry = undefined;
    };

    const read = async (signal: AbortSignal): Promise<void> => {
        const [available, installed] = await Promise.all([
            deps.client.listAvailablePlugins({ signal }),
            deps.client.listPlugins({ signal }),
        ]);
        if (disposed || signal.aborted) return;
        const chosen = offered(available.plugins);
        catalog = new Map(
            [...chosen].map(([key, entry]) => [
                key,
                { source: entry.source, pluginId: entry.pluginId, version: entry.version },
            ]),
        );
        const current = store.getState();
        const installations = installationsProject(installed.plugins);
        store.setState(
            {
                loading: false,
                manage: true,
                plugins: referencesPreserve(
                    current.plugins,
                    [...chosen.values()]
                        .map((entry) => {
                            const plugin = pluginProject(entry);
                            // A machine's plugin has nothing to set up: installed is ready.
                            const installed = installations.find(
                                (installation) => installation.pluginId === plugin.id,
                            );
                            return installed
                                ? {
                                      ...plugin,
                                      install: {
                                          state: "ready" as const,
                                          installationId: installed.id,
                                      },
                                  }
                                : plugin;
                        })
                        .sort((left, right) => left.name.localeCompare(right.name)),
                ),
                installations: referencesPreserve(current.installations, installations),
                // Custom plugins belong to a Happy Cloud team; a machine has none.
                customPlugins: current.customPlugins,
            },
            true,
        );
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading !== undefined) {
            readAgain = true;
            return;
        }
        retryCancel();
        const controller = new AbortController();
        reading = controller;
        readAgain = false;
        void read(controller.signal)
            .catch((error: unknown) => {
                if (disposed || controller.signal.aborted) return;
                // A failure keeps what was read, and the read is tried again.
                if (store.getState().loading)
                    store.setState({ loading: false, error: happyAgentUserError(error) });
                if (retry === undefined)
                    retry = setTimeout(() => {
                        retry = undefined;
                        load();
                    }, RETRY_MS);
            })
            .finally(() => {
                if (reading !== controller) return;
                reading = undefined;
                if (readAgain) load();
            });
    }

    const follow = (): void => {
        if (disposed || follower !== undefined) return;
        const active = new AbortController();
        follower = active;
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: PLUGIN_EVENTS,
            })) {
                if (input.kind === "error") continue;
                // Every new connection may be a different daemon.
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    input.update.kind === "event" ||
                    input.update.kind === "connected"
                )
                    load();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follower === active) follower = undefined;
            });
    };

    const stop = (): void => {
        follower?.abort();
        follower = undefined;
        retryCancel();
        reading?.abort();
        reading = undefined;
        readAgain = false;
    };

    /** Runs one write, then reads both lists again whether it succeeded or not. */
    const write = async <T>(send: () => Promise<T>): Promise<T> => {
        if (disposed) throw new UserError(t().desktop.connection.closed);
        try {
            return await send();
        } catch (error) {
            throw happyAgentUserError(error);
        } finally {
            load();
        }
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                follow();
                // Subscribing during React's commit never publishes synchronously.
                queueMicrotask(load);
            }
            return () => {
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        pluginInstall: (pluginId) =>
            write(async () => {
                const entry = catalog.get(pluginId);
                if (!entry) throw new UserError(t().desktop.machinePlugins.noLongerOffered);
                const answer = await deps.client.installPlugin({
                    ...entry,
                    mutationId: globalThis.crypto.randomUUID(),
                });
                return answer.plugin.id;
            }),
        installationRemove: (installationId) =>
            write(async () => {
                try {
                    await deps.client.uninstallPlugin(installationId, {
                        mutationId: globalThis.crypto.randomUUID(),
                    });
                } catch (error) {
                    if (error instanceof HappyAgentApiError && error.status === 404) return;
                    throw error;
                }
            }),
        installationConfigure: () =>
            Promise.reject(new UserError(t().desktop.machinePlugins.noSignIn)),
        installationConnect: () =>
            Promise.reject(new UserError(t().desktop.machinePlugins.noSignIn)),
        installationDisconnect: () =>
            Promise.reject(new UserError(t().desktop.machinePlugins.noSignIn)),
        installationEnabledUpdate: () =>
            Promise.reject(new UserError(t().desktop.machinePlugins.noServerSwitch)),
        installationLabelUpdate: () =>
            Promise.reject(new UserError(t().desktop.machinePlugins.noLabel)),
        installationDefaultToolsUpdate: () =>
            Promise.reject(new UserError(t().desktop.machinePlugins.noDefaultTools)),
        installationDefaultToolGroupsUpdate: () =>
            Promise.reject(new UserError(t().desktop.machinePlugins.noDefaultTools)),
        // A machine's plugins have no forms.
        pluginEndpoints: () => happyAgentPluginEndpointsStoreNone,
        installationCurrent: () => happyAgentPluginCurrentStoreNone,
        [Symbol.dispose]() {
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}
