import { t } from "happy-desktop-i18n";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { questPartConcerns } from "./questFeedStore.js";
import { questFollowCreate, questSubscribers } from "./questFollow.js";
import { questSpendRead } from "./questNodeRead.js";
import type { QuestSpend } from "./questNodeTypes.js";

export interface QuestSpendSnapshot {
    readonly spend: QuestSpend | null;
    readonly error: UserError | null;
}

/** What a quest spent, by mission, by agent task and by day in the reader's time zone. */
export interface QuestSpendStore {
    get(): QuestSpendSnapshot;
    subscribe(listener: () => void): () => void;
    spendRetry(): void;
    [Symbol.dispose](): void;
}

export function questSpendStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly questId: () => string;
    readonly timeZone: () => string;
}): QuestSpendStore {
    let snapshot: QuestSpendSnapshot = { spend: null, error: null };
    const publish = (next: QuestSpendSnapshot): void => {
        if (next.spend === snapshot.spend && next.error === snapshot.error) return;
        snapshot = next;
        subscribers.notify();
    };
    const follow = questFollowCreate({
        sync: deps.sync,
        concerns: questPartConcerns("spend", deps.questId),
        async read(signal) {
            try {
                const spend = questSpendRead(
                    await deps.request(
                        "GET",
                        `v0/quests/${encodeURIComponent(deps.questId())}/spend?tz=${encodeURIComponent(deps.timeZone())}`,
                        undefined,
                        undefined,
                        signal,
                    ),
                );
                if (signal.aborted) return "done";
                if (!spend) throw new UserError(t().quests.unreadable);
                publish({
                    spend:
                        snapshot.spend && deepEqual(snapshot.spend, spend) ? snapshot.spend : spend,
                    error: null,
                });
                return "done";
            } catch (error) {
                if (signal.aborted) return "done";
                publish({ ...snapshot, error: happyAgentUserError(error) });
                return "retry";
            }
        },
    });
    const subscribers = questSubscribers(follow);
    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        spendRetry() {
            publish({ ...snapshot, error: null });
            follow.readNow();
        },
        [Symbol.dispose]: () => subscribers.dispose(),
    };
}
