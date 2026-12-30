import type { DaemonConfig } from "happy-desktop-client";
import { createStore } from "zustand/vanilla";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { entitiesSettle } from "../happyAgentConnection/projection.js";
import { UserError } from "../types.js";
import {
    happyAgentQuestsFlagRead,
    questDetailRead,
    questPath,
    questsPageRead,
    type HappyAgentQuest,
} from "./questRead.js";
import { t } from "happy-desktop-i18n";

export interface HappyAgentQuestsSnapshot {
    /**
     * Whether the server has quests turned on (`quests` among its config's
     * feature flags). False until it says so, and whenever it stops: then
     * nothing about quests is shown.
     */
    readonly enabled: boolean;
    /** True until the first answer. */
    readonly loading: boolean;
    /** Every quest, newest first, as the server lists them. */
    readonly quests: readonly HappyAgentQuest[];
    /** Why the last read failed, until one succeeds. */
    readonly error?: UserError;
}

/**
 * A Happy Cloud server's quests, which agents make. Subscribing follows
 * them. Follow the list only while the connection says quests are enabled.
 */
export interface HappyAgentQuestsStore {
    get(): HappyAgentQuestsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads the list again after a failed read. */
    questsRetry(): void;
    /**
     * Renames a quest (`PATCH /v0/quests/:id`), which only its owner may.
     * Its row and page take the server's answer; rejects with the refusal.
     */
    questRename(questId: string, name: string): Promise<void>;
    [Symbol.dispose](): void;
}

const QUESTS_NONE: readonly HappyAgentQuest[] = [];

export function happyAgentQuestsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly configFollow: (listener: (config: DaemonConfig) => void) => () => void;
    /** Where the server serves quest avatars from. */
    readonly endpoint: string;
}): HappyAgentQuestsStore {
    const state = createStore<HappyAgentQuestsSnapshot>()(() => ({
        enabled: false,
        loading: true,
        quests: QUESTS_NONE,
    }));
    let disposed = false;
    let follow: AbortController | undefined;
    let reading: AbortController | undefined;
    /** A hint arrived during a read, which may have been answered before it. */
    let again = false;
    let unsubscribeConfig: (() => void) | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const off = (): void => {
        const current = state.getState();
        if (!current.enabled && !current.loading && current.quests.length === 0 && !current.error)
            return;
        state.setState({
            enabled: false,
            loading: false,
            quests: QUESTS_NONE,
            error: undefined,
        });
    };
    const read = async (signal: AbortSignal): Promise<void> => {
        let answer: unknown;
        try {
            answer = await deps.request("GET", "v0/quests", undefined, undefined, signal);
        } catch (error) {
            // Turned off since the config said otherwise.
            if (error instanceof HappyCloudRequestRefusal && error.status === 404) return off();
            throw error;
        }
        if (signal.aborted) return;
        const quests = questsPageRead(deps.endpoint, answer);
        if (quests === undefined) throw new UserError(t().app.quests.unreadable);
        state.setState({
            enabled: true,
            loading: false,
            quests: entitiesSettle(state.getState().quests, quests),
            error: undefined,
        });
    };
    const load = (): void => {
        if (disposed || !follow) return;
        if (reading) {
            again = true;
            return;
        }
        const own = new AbortController();
        reading = own;
        again = false;
        void read(own.signal)
            .catch((error: unknown) => {
                if (own.signal.aborted) return;
                state.setState({ loading: false, error: happyAgentUserError(error) });
            })
            .finally(() => {
                if (reading !== own) return;
                reading = undefined;
                if (again) load();
            });
    };
    const start = (): void => {
        if (disposed || follow) return;
        const active = new AbortController();
        follow = active;
        // The config says so, before the first list is in or when it fails.
        if (!state.getState().enabled)
            state.setState({ enabled: true, loading: true, error: undefined });
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: ["quests.changed"],
            })) {
                if (active.signal.aborted) return;
                if (input.kind === "error") continue;
                if (input.kind === "update") {
                    const update = input.update;
                    if (
                        update.kind !== "event" &&
                        update.kind !== "connected" &&
                        update.kind !== "state_lost"
                    )
                        continue;
                }
                load();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follow === active) follow = undefined;
                if (!active.signal.aborted && !disposed) retry = setTimeout(start, 1_000);
            });
    };
    const stop = (): void => {
        reading?.abort();
        reading = undefined;
        again = false;
        follow?.abort();
        follow = undefined;
        if (retry) clearTimeout(retry);
        retry = undefined;
    };
    let count = 0;
    return {
        get: state.getState,
        subscribe(listener) {
            const unsubscribe = state.subscribe(listener);
            if (++count === 1 && !disposed) {
                unsubscribeConfig = deps.configFollow((config) => {
                    if (happyAgentQuestsFlagRead({ config })) start();
                    else {
                        stop();
                        off();
                    }
                });
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--count === 0) {
                    unsubscribeConfig?.();
                    stop();
                }
            };
        },
        questsRetry() {
            const current = state.getState();
            if (!follow || current.error === undefined) return;
            // A list already read stays as it is until the answer.
            if (current.quests.length === 0) state.setState({ loading: true, error: undefined });
            load();
        },
        async questRename(questId, name) {
            const answer = await deps.request("PATCH", questPath(questId), {
                name: name.trim(),
            });
            const renamed = questDetailRead(deps.endpoint, answer, questId);
            if (renamed === undefined) throw new UserError(t().app.quests.unreadable);
            const current = state.getState();
            if (disposed || !current.enabled) return;
            const quests = entitiesSettle(
                current.quests,
                current.quests.map((quest) => (quest.id === questId ? renamed : quest)),
            );
            state.setState({ quests });
        },
        [Symbol.dispose]() {
            disposed = true;
            unsubscribeConfig?.();
            stop();
        },
    };
}
