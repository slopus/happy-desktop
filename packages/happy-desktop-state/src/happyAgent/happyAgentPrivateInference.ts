import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { happyAgentCloudProvidersApiCreate } from "./happyAgentCloudProviders.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";

export type HappyAgentPrivateProvider = "codex" | "openai";
export interface HappyAgentPrivateRoute {
    readonly providerId: string;
    readonly modelId: string;
}

export interface HappyAgentPrivateInferenceSnapshot {
    readonly checking: boolean;
    readonly providers: readonly HappyAgentPrivateProvider[];
    readonly selected: HappyAgentPrivateProvider | undefined;
    readonly showAccounts: boolean;
    readonly offline: boolean;
    readonly error?: string;
}

export interface HappyAgentPrivateInferenceStore {
    get(): HappyAgentPrivateInferenceSnapshot;
    subscribe(listener: () => void): () => void;
    providerSelect(provider: HappyAgentPrivateProvider): void;
    accountsShow(shown: boolean): void;
    connectionEnable(signal: AbortSignal): Promise<HappyAgentPrivateRoute>;
}

function record(value: unknown): Record<string, unknown> | undefined {
    return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}

// A capability says what the computer can do. It says nothing about the
// presence or validity of a sign-in. Only the user's click enables a route.
function capabilities(value: unknown, computerId: string) {
    const body = record(value);
    if (body?.computerId !== computerId || !Array.isArray(body.providers))
        throw new UserError("Happy couldn’t check this computer.");
    const providers = new Map<HappyAgentPrivateProvider, string | undefined>();
    if (body.permitted === true) {
        for (const row of body.providers) {
            const entry = record(row);
            if (
                entry?.supported !== true ||
                (entry.provider !== "codex" && entry.provider !== "openai")
            )
                continue;
            providers.set(
                entry.provider,
                entry.enabled === true &&
                    typeof entry.connectionId === "string" &&
                    entry.connectionId
                    ? entry.connectionId
                    : undefined,
            );
        }
    }
    return { online: body.online === true, providers };
}

export function happyAgentPrivateInferenceCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
    readonly accountsRequested: () => void;
}): HappyAgentPrivateInferenceStore & {
    computerUpdate(id: string | undefined, online: boolean): void;
    [Symbol.dispose](): void;
} {
    const initial = (): HappyAgentPrivateInferenceSnapshot => ({
        checking: true,
        providers: [],
        selected: undefined,
        showAccounts: false,
        offline: false,
    });
    let snapshot = initial();
    let computer: string | undefined;
    let connected = false;
    let following: AbortController | undefined;
    let reading: AbortController | undefined;
    let lifetime = new AbortController();
    let chosenAccounts = false;
    const listeners = new Set<() => void>();
    const path = (id: string) => `v0/computers/${encodeURIComponent(id)}/private-inference`;
    function publish(next: HappyAgentPrivateInferenceSnapshot) {
        snapshot = next;
        for (const listener of listeners) listener();
    }
    function refresh() {
        const id = computer;
        if (!id || !following || chosenAccounts) return;
        reading?.abort();
        const read = new AbortController();
        reading = read;
        void deps
            .request("GET", path(id), undefined, undefined, read.signal)
            .then((answer) => {
                if (read.signal.aborted) return;
                const result = capabilities(answer, id);
                const providers = [...result.providers.keys()];
                const selected =
                    snapshot.selected && result.providers.has(snapshot.selected)
                        ? snapshot.selected
                        : providers[0];
                const offline = !connected || !result.online;
                const showAccounts = !selected && !offline;
                publish({ checking: false, providers, selected, showAccounts, offline });
                if (showAccounts) deps.accountsRequested();
            })
            .catch((error: unknown) => {
                if (read.signal.aborted) return;
                if (
                    error instanceof HappyCloudRequestRefusal &&
                    (error.status === 404 || error.status === 403)
                ) {
                    publish({ ...initial(), checking: false, showAccounts: true });
                    if (error.status === 404) deps.accountsRequested();
                } else
                    publish({
                        ...snapshot,
                        checking: false,
                        offline: true,
                        error: "Happy couldn’t check this computer. You can still connect an account.",
                    });
            });
    }
    function stop() {
        reading?.abort();
        following?.abort();
        following = undefined;
    }
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (!following) {
                const active = new AbortController();
                following = active;
                refresh();
                if (deps.sync) {
                    const sync = deps.sync;
                    void (async () => {
                        for await (const input of sync.follow({
                            signal: active.signal,
                            events: [
                                "computers.private_inference.updated",
                                "compute.nodes.updated",
                                "policies.changed",
                            ],
                        })) {
                            if (active.signal.aborted) return;
                            if (
                                input.kind === "reconcile" ||
                                (input.kind === "update" &&
                                    (input.update.kind === "event" ||
                                        input.update.kind === "connected"))
                            )
                                refresh();
                        }
                    })().catch(() => undefined);
                }
            }
            return () => {
                listeners.delete(listener);
                if (!listeners.size) stop();
            };
        },
        computerUpdate(id, online) {
            if (computer === id && connected === online) return;
            reading?.abort();
            lifetime.abort();
            lifetime = new AbortController();
            const changed = computer !== id;
            computer = id;
            connected = online;
            if (changed) {
                chosenAccounts = false;
                publish(initial());
            } else if (!online) publish({ ...snapshot, offline: true });
            refresh();
        },
        providerSelect(provider) {
            if (snapshot.providers.includes(provider)) publish({ ...snapshot, selected: provider });
        },
        accountsShow(shown) {
            chosenAccounts = shown;
            reading?.abort();
            publish({ ...snapshot, showAccounts: shown });
            if (shown) deps.accountsRequested();
            else refresh();
        },
        async connectionEnable(signal) {
            const id = computer;
            const provider = snapshot.selected;
            if (!id || !provider || !connected || snapshot.offline || snapshot.showAccounts)
                throw new UserError("Reconnect this computer to use it.");
            const owner = lifetime;
            const active = AbortSignal.any([signal, owner.signal]);
            try {
                const answer = await deps.request(
                    "POST",
                    path(id),
                    { provider, enabled: true },
                    undefined,
                    active,
                );
                const result = capabilities(answer, id);
                const providerId = result.providers.get(provider);
                if (!result.online || !providerId || active.aborted)
                    throw new UserError("Happy couldn’t enable this computer.");
                const list = await happyAgentCloudProvidersApiCreate(
                    deps.request,
                ).connectionsRead();
                const connection = list.find(
                    (entry) =>
                        entry.id === providerId &&
                        entry.source === "computer" &&
                        entry.scope === "private" &&
                        entry.enabled,
                );
                const modelId = connection?.models[0];
                if (
                    active.aborted ||
                    snapshot.showAccounts ||
                    snapshot.selected !== provider ||
                    snapshot.offline
                )
                    throw new UserError("This computer is no longer available.");
                if (!modelId)
                    throw new UserError(
                        "This computer has no available model. Choose another way to connect.",
                    );
                return { providerId, modelId };
            } catch (error) {
                if (owner === lifetime) refresh();
                if (error instanceof HappyCloudRequestRefusal) {
                    if (error.status === 409)
                        throw new UserError(
                            "This computer is offline or needs a Supervisor update.",
                        );
                    if (error.status === 403 || error.status === 404)
                        throw new UserError("You can’t use this computer for private chats.");
                }
                if (error instanceof UserError) throw error;
                throw new UserError(
                    "Couldn’t connect through this computer. Check its connection and try again.",
                );
            }
        },
        [Symbol.dispose]() {
            stop();
            lifetime.abort();
            listeners.clear();
        },
    };
}
