import type {
    HappyAgentOnboardingComputerJoinHost,
    HappyAgentOnboardingComputerJoinProgress,
    HappyAgentOnboardingComputerJoinResult,
} from "happy-desktop-state";
import type { DesktopHappyCloud } from "../shared/desktopContract";

/** The old host broadcasts progress without the connection ID. Only one adapter may listen. */
const legacyJoining = new WeakSet<DesktopHappyCloud>();

/**
 * "Connect this Mac" for one Happy Cloud server, through the shell, which
 * runs the installer itself; `undefined` where it doesn't offer to (anywhere
 * but macOS and Linux), and the press copies the command instead.
 */
export function desktopComputerJoinHostCreate(
    cloud: DesktopHappyCloud,
    connectionId: string,
): HappyAgentOnboardingComputerJoinHost | undefined {
    const { computeJoin, computeJoinCancel, computeJoinSubscribe } = cloud;
    if (!computeJoin || !computeJoinCancel || !computeJoinSubscribe) return undefined;
    const listeners = new Set<(state: HappyAgentOnboardingComputerJoinProgress) => void>();
    let joining = false;
    return {
        async join(token) {
            if (joining || (!cloud.computeJoinScoped && legacyJoining.has(cloud)))
                return { kind: "failed", reason: "busy" };
            joining = true;
            if (!cloud.computeJoinScoped) legacyJoining.add(cloud);
            let legacyResult: HappyAgentOnboardingComputerJoinResult | undefined;
            const unsubscribe = computeJoinSubscribe((state, origin) => {
                if (cloud.computeJoinScoped && origin !== connectionId) return;
                if (state.kind === "failed" || state.kind === "exited") legacyResult = state;
                else for (const listener of listeners) listener(state);
            });
            try {
                return (
                    (await computeJoin(connectionId, token)) ??
                    legacyResult ?? {
                        kind: "failed",
                        reason: "launch",
                    }
                );
            } finally {
                unsubscribe();
                joining = false;
                if (!cloud.computeJoinScoped) legacyJoining.delete(cloud);
            }
        },
        cancel: () => (joining ? computeJoinCancel(connectionId) : Promise.resolve()),
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}
