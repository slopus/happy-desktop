import type { HappyAgentOnboardingState } from "happy-desktop-state";

const ONBOARDING_STATE_KEY = "happy.onboarding.state.v1";

/** Where one server's onboarding is kept; it is erased with the server's sign-in. */
export const desktopOnboardingStateKey = (id: string): string => `${ONBOARDING_STATE_KEY}:${id}`;

/**
 * The onboarding this server last answered, as the window kept it, so the
 * first frame already shows the reader's step, or the workspace once finished.
 */
export function desktopOnboardingState(id: string): HappyAgentOnboardingState | undefined {
    try {
        const value = localStorage.getItem(desktopOnboardingStateKey(id));
        return value ? (JSON.parse(value) as HappyAgentOnboardingState) : undefined;
    } catch {
        return undefined;
    }
}

/** Keeps the onboarding the server answered for the next start of the window. */
export function desktopOnboardingStateUpdate(id: string, state: HappyAgentOnboardingState): void {
    try {
        localStorage.setItem(desktopOnboardingStateKey(id), JSON.stringify(state));
    } catch {
        // A storage-denied window reads the server's answer on every start.
    }
}
