import type { UserError } from "../types.js";
import {
    happyAgentAutoJoinSettingsCreate,
    type HappyAgentAutoJoinSettingsSnapshot,
} from "./happyAgentAutoJoinSettings.js";
import type { HappyAgentUserSettingsSource } from "./happyAgentUserSettings.js";

export type HappyAgentReceiptsSettingsSnapshot =
    | { readonly status: "loading"; readonly error?: UserError }
    | { readonly status: "unsupported" }
    | {
          readonly status: "ready";
          /** Others see what the reader read; on unless turned off. */
          readonly sendReceipts: boolean;
          readonly online: boolean;
          readonly saving: boolean;
          readonly error?: UserError;
          readonly saveError?: UserError;
      };

/**
 * Whether one person shares their read receipts on one server, kept with their
 * account (`receipts.send`, docs/sidebar-folders-mentions-presence.md, 5.4).
 * Turned off, their reads still clear their own unread, but nobody sees them.
 */
export interface HappyAgentReceiptsSettingsStore {
    get(): HappyAgentReceiptsSettingsSnapshot;
    subscribe(listener: () => void): () => void;
    sendReceiptsUpdate(send: boolean): void;
    [Symbol.dispose](): void;
}

export function happyAgentReceiptsSettingsStoreCreate(
    source: HappyAgentUserSettingsSource,
): HappyAgentReceiptsSettingsStore {
    const store = happyAgentAutoJoinSettingsCreate(source, "receipts.send");
    let seen: HappyAgentAutoJoinSettingsSnapshot | undefined;
    let snapshot: HappyAgentReceiptsSettingsSnapshot = { status: "loading" };
    return {
        get() {
            const current = store.get();
            if (current === seen) return snapshot;
            seen = current;
            if (current.status !== "ready") snapshot = current;
            else {
                const { autoJoinEnabled, ...rest } = current;
                snapshot = { ...rest, sendReceipts: autoJoinEnabled };
            }
            return snapshot;
        },
        subscribe: store.subscribe,
        sendReceiptsUpdate: store.autoJoinUpdate,
        [Symbol.dispose]: store[Symbol.dispose],
    };
}
