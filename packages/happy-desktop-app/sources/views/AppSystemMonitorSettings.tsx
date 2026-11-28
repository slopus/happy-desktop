import { useCallback, useSyncExternalStore } from "react";
import type { HappyAgentSystemMonitorStore } from "happy-desktop-state";
import { HappyAgentSystemMonitorSurfacePage } from "happy-desktop-ui";

/**
 * Settings › System monitor: the live telemetry of the machine the Happy
 * Agent runs on, read only while the window is visible.
 */
export function AppSystemMonitorSettings(props: { readonly store: HappyAgentSystemMonitorStore }) {
    const store = props.store;
    // Subscription identity must survive samples: changing it would abort and
    // restart polling on every render. Hidden windows release the subscription.
    const subscribe = useCallback(
        (listener: () => void) => {
            let release: (() => void) | undefined;
            const visibilityChange = () => {
                if (document.visibilityState === "visible") {
                    release ??= store.subscribe(listener);
                    listener();
                } else {
                    release?.();
                    release = undefined;
                }
            };
            document.addEventListener("visibilitychange", visibilityChange);
            visibilityChange();
            return () => {
                document.removeEventListener("visibilitychange", visibilityChange);
                release?.();
            };
        },
        [store],
    );
    const monitor = useSyncExternalStore(subscribe, store.get, store.get);
    return (
        <HappyAgentSystemMonitorSurfacePage
            monitor={monitor}
            onProcessFilterChange={store.processFilterUpdate}
            onProcessSortChange={store.processSortUpdate}
        />
    );
}
