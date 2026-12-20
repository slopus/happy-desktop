import type { ConnectionListResponse, HappyAgentClient } from "happy-desktop-client";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { t } from "happy-desktop-i18n";

export interface HappyAgentConnectionItem {
    readonly id: string;
    readonly name: string;
    readonly remoteId?: string;
    /**
     * How the host signs in to it: a paired Happy Agent's token (`bearer`), or
     * a team server's sign-in (`workos`, `oauth`). Absent for this computer's
     * own Happy Agent and Happy Cloud's servers, which the host does not list,
     * and for a connection kept from before the host said.
     */
    readonly authentication?: "bearer" | "workos" | "oauth";
    /** The WorkOS organization a team connection authenticates to, as the daemon reports it. */
    readonly organizationId?: string;
    /** The remote's own health `instanceId`, once the main daemon has seen it. */
    readonly instanceId?: string;
    /** A server connection by URL: its normalized address, ending in `/`. */
    readonly url?: string;
}

export interface HappyAgentConnectionsSnapshot {
    readonly items: readonly HappyAgentConnectionItem[];
    readonly selectedId: string;
    readonly error?: string;
    readonly reordering: boolean;
    readonly reorderError?: string;
}

/**
 * Where the host keeps the last membership this daemon confirmed, so the next start can open
 * the connections it lists before the daemon has been asked again.
 */
export interface HappyAgentConnectionsPersistence {
    read(): readonly HappyAgentConnectionItem[] | undefined;
    write(items: readonly HappyAgentConnectionItem[]): void;
}

export interface HappyAgentConnectionsStore {
    get(): HappyAgentConnectionsSnapshot;
    subscribe(listener: () => void): () => void;
    connectionSelect(id: string): void;
    connectionReorder(id: string, afterId: string | null): void;
    /**
     * Connections this app reaches itself, not through the host, listed after
     * the host's in the given order: Happy Cloud's servers. Their owner says
     * which there are and keeps their order.
     */
    connectionsDirectSet(items: readonly HappyAgentConnectionItem[]): void;
    [Symbol.dispose](): void;
}

/**
 * The main daemon owns membership; connectivity never removes a known UI. Until the daemon
 * has answered, the membership it last confirmed stands in for it, so its connections start
 * at once rather than one bootstrap and one read later; the first answer replaces it.
 */
export function happyAgentConnectionsStoreCreate(
    client: HappyAgentClient,
    sync: HappyAgentSync,
    persistence?: HappyAgentConnectionsPersistence,
): HappyAgentConnectionsStore {
    const remembered = (persistence?.read() ?? []).filter(
        (item) => item.remoteId !== undefined && item.id === `connection:${item.remoteId}`,
    );
    let snapshot: HappyAgentConnectionsSnapshot = {
        items: [{ id: "local", name: "This Mac" }, ...remembered],
        selectedId: "local",
        reordering: false,
    };
    const listeners = new Set<() => void>();
    let controller: AbortController | undefined;
    // The read in flight, if any. A fresh trigger replaces it rather than
    // queueing behind it: a read that failed while the daemon was down is
    // backing off, and the connection coming back must not wait that out.
    let pending: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let version: string | undefined;
    let confirmedItems = snapshot.items;
    let optimisticOrder: readonly string[] | undefined;
    let direct: readonly HappyAgentConnectionItem[] = [];
    const directIs = (id: string): boolean => direct.some((item) => item.id === id);
    /** The host's membership with the direct connections after it. */
    const withDirect = (
        items: readonly HappyAgentConnectionItem[],
    ): readonly HappyAgentConnectionItem[] => [
        ...items.filter((item) => !directIs(item.id)),
        ...direct,
    ];
    let reorderController: AbortController | undefined;
    const publish = (next: HappyAgentConnectionsSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const adopt = (result: ConnectionListResponse): void => {
        // A list read started before a reorder must not restore the old order.
        if (version && (!result.version || result.version < version)) return;
        version = result.version;
        let items: HappyAgentConnectionItem[] = [snapshot.items[0]!];
        for (const connection of result.connections) {
            const id = `connection:${connection.id}`;
            const previous = snapshot.items.find((item) => item.id === id);
            const organizationId =
                connection.authentication === "workos" ? connection.organizationId : undefined;
            const instanceId = connection.instanceId;
            const url = connection.authentication === "oauth" ? connection.url : undefined;
            items.push(
                previous?.name === connection.name &&
                    previous.authentication === connection.authentication &&
                    previous.organizationId === organizationId &&
                    previous.instanceId === instanceId &&
                    previous.url === url
                    ? previous
                    : {
                          id,
                          remoteId: connection.id,
                          name: connection.name,
                          authentication: connection.authentication,
                          ...(organizationId === undefined ? {} : { organizationId }),
                          ...(instanceId === undefined ? {} : { instanceId }),
                          ...(url === undefined ? {} : { url }),
                      },
            );
        }
        persistence?.write(items.filter((item) => item.remoteId !== undefined));
        items = [...withDirect(items)];
        confirmedItems = items;
        if (optimisticOrder) {
            const byId = new Map(items.map((item) => [item.id, item]));
            const order = new Set(optimisticOrder);
            items = [
                ...optimisticOrder.flatMap((id) => {
                    const item = byId.get(id);
                    return item ? [item] : [];
                }),
                ...items.filter((item) => !order.has(item.id)),
            ];
        }
        if (
            !snapshot.error &&
            items.length === snapshot.items.length &&
            items.every((item, index) => item === snapshot.items[index])
        )
            return;
        publish({
            ...snapshot,
            error: undefined,
            items,
            selectedId: items.some((item) => item.id === snapshot.selectedId)
                ? snapshot.selectedId
                : "local",
        });
    };
    const reconcile = async (signal: AbortSignal): Promise<void> => {
        const result = await happyAgentSyncRead(
            signal,
            () => client.listConnections({ signal }),
            (error) =>
                publish({
                    ...snapshot,
                    error: error instanceof Error ? error.message : String(error),
                }),
        );
        if (!signal.aborted) adopt(result);
    };
    const reconcileRequest = (parent: AbortSignal): void => {
        pending?.abort();
        const own = new AbortController();
        pending = own;
        const signal = AbortSignal.any([parent, own.signal]);
        void reconcile(signal)
            .catch((error: unknown) => {
                if (!signal.aborted)
                    publish({
                        ...snapshot,
                        error: error instanceof Error ? error.message : String(error),
                    });
            })
            .finally(() => {
                if (pending === own) pending = undefined;
            });
    };
    const start = (): void => {
        if (disposed || controller || listeners.size === 0) return;
        const active = new AbortController();
        controller = active;
        void (async () => {
            // The shared subscription is installed before reading membership;
            // changes during that read remain queued for reconciliation.
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["connections.updated"],
            })) {
                try {
                    if (input.kind === "error") throw input.error;
                    if (input.kind === "bootstrap" || input.kind === "reconcile")
                        reconcileRequest(active.signal);
                    else if (
                        (input.update.kind === "connected" && snapshot.error) ||
                        (input.update.kind === "event" &&
                            input.update.event.type === "connections.updated")
                    )
                        reconcileRequest(active.signal);
                } catch (error) {
                    if (!active.signal.aborted)
                        publish({
                            ...snapshot,
                            error: error instanceof Error ? error.message : String(error),
                        });
                }
            }
        })()
            .catch((error: unknown) => {
                if (!active.signal.aborted)
                    publish({
                        ...snapshot,
                        error: error instanceof Error ? error.message : String(error),
                    });
            })
            .finally(() => {
                if (controller === active) controller = undefined;
                if (!active.signal.aborted && !disposed && listeners.size > 0)
                    retry = setTimeout(start, 1_000);
            });
    };
    const stop = (): void => {
        pending?.abort();
        pending = undefined;
        controller?.abort();
        controller = undefined;
        if (retry) clearTimeout(retry);
        retry = undefined;
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            start();
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        connectionsDirectSet(items) {
            if (
                items.length === direct.length &&
                items.every(
                    (item, index) =>
                        item.id === direct[index]!.id && item.name === direct[index]!.name,
                )
            )
                return;
            const previous = direct;
            const host = (list: readonly HappyAgentConnectionItem[]) =>
                list.filter((entry) => !previous.some((item) => item.id === entry.id));
            direct = items;
            confirmedItems = withDirect(host(confirmedItems));
            const next = withDirect(host(snapshot.items));
            publish({
                ...snapshot,
                items: next,
                selectedId: next.some((entry) => entry.id === snapshot.selectedId)
                    ? snapshot.selectedId
                    : "local",
            });
        },
        connectionSelect(id) {
            if (id !== snapshot.selectedId && snapshot.items.some((item) => item.id === id))
                publish({ ...snapshot, selectedId: id });
        },
        connectionReorder(id, afterId) {
            if (disposed || snapshot.reordering || !version || !controller) return;
            const item = snapshot.items.find((entry) => entry.id === id);
            const after = snapshot.items.find((entry) => entry.id === afterId);
            // Home is outside the server roster and can never be moved.
            if (!item?.remoteId || id === afterId || (afterId !== null && !after?.remoteId)) return;
            // The host does not know the direct connection, so it keeps its place.
            if (directIs(id) || (afterId !== null && directIs(afterId))) return;
            const index = snapshot.items.indexOf(item);
            if ((snapshot.items[index - 1]?.remoteId ?? null) === (after?.remoteId ?? null)) return;
            const request = new AbortController();
            reorderController = request;
            const signal = AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]);
            const ifMatch = version;
            const mutationId = crypto.randomUUID();
            const items = snapshot.items.filter((entry) => entry.id !== id);
            const destination = after ? items.indexOf(after) + 1 : 1;
            items.splice(destination, 0, item);
            optimisticOrder = items.map((entry) => entry.id);
            publish({ ...snapshot, items, reordering: true, reorderError: undefined });
            void client
                .reorderConnection(
                    item.remoteId,
                    { afterId: after?.remoteId ?? null, mutationId },
                    { ifMatch, signal },
                )
                .then((result) => {
                    if (!request.signal.aborted) adopt(result);
                })
                .catch((error: unknown) => {
                    if (!request.signal.aborted)
                        publish({
                            ...snapshot,
                            reorderError: t().desktop.connections.reorderFailed({
                                error: error instanceof Error ? error.message : String(error),
                            }),
                        });
                })
                .finally(() => {
                    if (reorderController !== request) return;
                    reorderController = undefined;
                    if (disposed) return;
                    optimisticOrder = undefined;
                    publish({ ...snapshot, items: confirmedItems, reordering: false });
                    // Reconcile conflicts and uncertain outcomes through an authoritative read.
                    if (controller) reconcileRequest(controller.signal);
                });
        },
        [Symbol.dispose]() {
            disposed = true;
            reorderController?.abort();
            stop();
            listeners.clear();
        },
    };
}

/**
 * The connections of a computer that runs no Happy Agent: only the direct
 * ones, Happy Cloud's servers, after the place this computer's own would take.
 * Nothing is read, because no host keeps a roster; their owner orders them.
 * Until the person picks one, the first direct connection is shown, since this
 * computer has no work of its own to show.
 */
export function happyAgentConnectionsDirectStoreCreate(): HappyAgentConnectionsStore {
    const local: HappyAgentConnectionItem = { id: "local", name: "This Mac" };
    let snapshot: HappyAgentConnectionsSnapshot = {
        items: [local],
        selectedId: "local",
        reordering: false,
    };
    let chosen = false;
    const listeners = new Set<() => void>();
    const publish = (next: HappyAgentConnectionsSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        connectionsDirectSet(items) {
            const direct = snapshot.items.slice(1);
            if (
                items.length === direct.length &&
                items.every(
                    (item, index) =>
                        item.id === direct[index]!.id && item.name === direct[index]!.name,
                )
            )
                return;
            const next = [local, ...items];
            const kept = next.some((entry) => entry.id === snapshot.selectedId);
            publish({
                ...snapshot,
                items: next,
                selectedId:
                    kept && (chosen || snapshot.selectedId !== "local")
                        ? snapshot.selectedId
                        : (items[0]?.id ?? "local"),
            });
        },
        connectionSelect(id) {
            if (!snapshot.items.some((item) => item.id === id)) return;
            chosen = true;
            if (id !== snapshot.selectedId) publish({ ...snapshot, selectedId: id });
        },
        connectionReorder() {},
        [Symbol.dispose]() {
            listeners.clear();
        },
    };
}
