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
    /** Newest first, as the server lists them; what the sidebar's tabs draw. */
    readonly quests: readonly HappyAgentQuest[];
    /**
     * The same quests in the order the person arranged the Quests section
     * on this device: one not arranged yet on top, newest first.
     */
    readonly ordered: readonly HappyAgentQuest[];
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
    /**
     * Moves a quest in the Quests section to just after `afterId`, or to
     * the top for `null`, and keeps the order on this device.
     */
    questMove(questId: string, afterId: string | null): void;
    /**
     * Renames a quest (`PATCH /v0/quests/:id`), which only its owner may.
     * Its row and page take the server's answer; rejects with the refusal.
     */
    questRename(questId: string, name: string): Promise<void>;
    [Symbol.dispose](): void;
}

const QUESTS_NONE: readonly HappyAgentQuest[] = [];

/**
 * Where the Quests section's order is kept on this device, as quest IDs
 * top first. The state package never names a storage medium; omitting it
 * keeps the order for this window's lifetime only.
 */
export interface HappyAgentQuestsOrderPersistence {
    read(): readonly string[] | undefined;
    write(order: readonly string[]): void;
}

/** A stored order, parsed: it comes from an older build, or from a hand edit. */
function orderParse(value: unknown): readonly string[] {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((id): id is string => typeof id === "string" && id !== ""))];
}

/** `order` with every quest it lacks on top, newest first, and every one gone dropped. */
function orderReconcile(
    order: readonly string[],
    quests: readonly HappyAgentQuest[],
): readonly string[] {
    const ids = new Set(quests.map((quest) => quest.id));
    const arranged = new Set(order);
    return [
        ...quests.filter((quest) => !arranged.has(quest.id)).map((quest) => quest.id),
        ...order.filter((id) => ids.has(id)),
    ];
}

/** The quests in `order`, keeping `previous` when nothing moved. */
function orderedOf(
    order: readonly string[],
    quests: readonly HappyAgentQuest[],
    previous: readonly HappyAgentQuest[],
): readonly HappyAgentQuest[] {
    const byId = new Map(quests.map((quest) => [quest.id, quest]));
    const next = order.flatMap((id) => {
        const quest = byId.get(id);
        return quest ? [quest] : [];
    });
    return next.length === previous.length && next.every((quest, at) => quest === previous[at])
        ? previous
        : next;
}

function sameOrder(left: readonly string[], right: readonly string[]): boolean {
    return left.length === right.length && left.every((id, at) => id === right[at]);
}

export function happyAgentQuestsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly configFollow: (listener: (config: DaemonConfig) => void) => () => void;
    /** Where the server serves quest avatars from. */
    readonly endpoint: string;
    readonly orderPersistence?: HappyAgentQuestsOrderPersistence;
}): HappyAgentQuestsStore {
    const state = createStore<HappyAgentQuestsSnapshot>()(() => ({
        enabled: false,
        loading: true,
        quests: QUESTS_NONE,
        ordered: QUESTS_NONE,
    }));
    let order: readonly string[] = orderParse(deps.orderPersistence?.read());
    /** Keeps `order` as the section draws it, written down when it changed. */
    const orderAdopt = (next: readonly string[]): void => {
        if (sameOrder(order, next)) return;
        order = next;
        deps.orderPersistence?.write(order);
    };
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
            ordered: QUESTS_NONE,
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
        const settled = entitiesSettle(state.getState().quests, quests);
        // Only a whole answer prunes the order: one gone from it is gone.
        orderAdopt(orderReconcile(order, settled));
        state.setState({
            enabled: true,
            loading: false,
            quests: settled,
            ordered: orderedOf(order, settled, state.getState().ordered),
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
        questMove(questId, afterId) {
            if (disposed || !order.includes(questId) || afterId === questId) return;
            const rest = order.filter((id) => id !== questId);
            const at = afterId === null ? 0 : rest.indexOf(afterId) + 1;
            if (afterId !== null && at === 0) return;
            orderAdopt([...rest.slice(0, at), questId, ...rest.slice(at)]);
            const current = state.getState();
            state.setState({ ordered: orderedOf(order, current.quests, current.ordered) });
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
            state.setState({ quests, ordered: orderedOf(order, quests, current.ordered) });
        },
        [Symbol.dispose]() {
            disposed = true;
            unsubscribeConfig?.();
            stop();
        },
    };
}
