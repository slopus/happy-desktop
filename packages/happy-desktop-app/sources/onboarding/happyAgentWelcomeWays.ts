import { t } from "happy-desktop-i18n";
/**
 * The words of the welcome's toggle, as the phones' first screen has it: where
 * Happy runs, and what the action under it says for each. The presses are the
 * window's own, so the host adds what each does. The words are read when they
 * are drawn, in the window's language.
 */
export function happyAgentWelcomeWaysLabel(): string {
    return t().app.welcome.waysLabel;
}

/** Happy on this computer: the toggle's first half, chosen when the welcome opens. */
export const happyAgentWelcomeWayLocal = {
    get actionLabel() {
        return t().app.welcome.localAction;
    },
    id: "local",
    get label() {
        return t().app.welcome.local;
    },
} as const;

/** Happy Cloud, signed in to from here; this computer is never set up for it. */
export const happyAgentWelcomeWayCloud = {
    get actionLabel() {
        return t().common.action.continue;
    },
    id: "cloud",
    get label() {
        return t().app.welcome.cloud;
    },
    get tag() {
        return t().app.welcome.beta;
    },
} as const;

/** Local, once this computer already runs Happy: the way into it instead of its setup. */
export const happyAgentWelcomeWayLocalReady = {
    get actionLabel() {
        return t().app.welcome.localReadyAction;
    },
    get note() {
        return t().app.welcome.localReadyNote;
    },
} as const;

/** The Happy Cloud half's tag while one of this app's servers waits its turn. */
export function happyAgentWelcomeWayCloudWaitlistedTag(): string {
    return t().app.welcome.betaWaitlist;
}
