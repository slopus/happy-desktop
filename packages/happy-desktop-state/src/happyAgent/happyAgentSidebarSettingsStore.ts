import type { UserError } from "../types.js";
import {
    happyAgentAutoJoinSettingsCreate,
    type HappyAgentAutoJoinSettingsSnapshot,
} from "./happyAgentAutoJoinSettings.js";
import type { HappyAgentUserSettingsSource } from "./happyAgentUserSettings.js";

export type HappyAgentSidebarSettingsSnapshot =
    | { readonly status: "loading"; readonly error?: UserError }
    | { readonly status: "unsupported" }
    | {
          readonly status: "ready";
          /** Subtasks are left out of the sidebar, its folders and Recent; on unless turned off. */
          readonly subtasksHidden: boolean;
          readonly online: boolean;
          readonly saving: boolean;
          readonly error?: UserError;
          readonly saveError?: UserError;
      };

/**
 * One person's sidebar preferences on one server, kept with their account so
 * every device draws the same sidebar (`sidebar.hideSubtasks`).
 */
export interface HappyAgentSidebarSettingsStore {
    get(): HappyAgentSidebarSettingsSnapshot;
    subscribe(listener: () => void): () => void;
    subtasksHiddenUpdate(hidden: boolean): void;
    [Symbol.dispose](): void;
}

export function happyAgentSidebarSettingsStoreCreate(
    source: HappyAgentUserSettingsSource,
): HappyAgentSidebarSettingsStore {
    const store = happyAgentAutoJoinSettingsCreate(source, "sidebar.hideSubtasks");
    let seen: HappyAgentAutoJoinSettingsSnapshot | undefined;
    let snapshot: HappyAgentSidebarSettingsSnapshot = { status: "loading" };
    return {
        get() {
            const current = store.get();
            if (current === seen) return snapshot;
            seen = current;
            if (current.status !== "ready") snapshot = current;
            else {
                const { autoJoinEnabled, ...rest } = current;
                snapshot = { ...rest, subtasksHidden: autoJoinEnabled };
            }
            return snapshot;
        },
        subscribe: store.subscribe,
        subtasksHiddenUpdate: store.autoJoinUpdate,
        [Symbol.dispose]: store[Symbol.dispose],
    };
}
