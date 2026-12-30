import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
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
    readonly access: QuestAccess;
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
        concerns: questPartConcerns(["spend", "access"], deps.questId),
        async read(signal) {
            const mark = deps.access.mark();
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
                if (!deps.access.adopts(deps.questId(), mark)) return "done";
                publish({
                    spend:
                        snapshot.spend && deepEqual(snapshot.spend, spend) ? snapshot.spend : spend,
                    error: null,
                });
                return "done";
            } catch (error) {
                if (signal.aborted) return "done";
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    publish({ spend: null, error: null });
                    deps.access.check(deps.questId());
                    return "done";
                }
                publish({ ...snapshot, error: happyAgentUserError(error) });
                return "retry";
            }
        },
    });
    const subscribers = questSubscribers(follow, deps.access);
    const holdStop = deps.access.hold({
        questId: deps.questId,
        followed: subscribers.active,
        forget: () => publish({ spend: null, error: null }),
    });
    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        spendRetry() {
            publish({ ...snapshot, error: null });
            follow.readNow();
        },
        [Symbol.dispose]() {
            holdStop();
            subscribers.dispose();
        },
    };
}
