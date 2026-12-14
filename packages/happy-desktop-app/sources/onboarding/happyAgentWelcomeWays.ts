/**
 * The words of the welcome's toggle, as the phones' first screen has it: where
 * Happy runs, and what the action under it says for each. The presses are the
 * window's own, so the host adds what each does.
 */
export const happyAgentWelcomeWaysLabel = "Where Happy runs";

/** Happy on this computer: the toggle's first half, chosen when the welcome opens. */
export const happyAgentWelcomeWayLocal = {
    actionLabel: "Self host on this computer",
    id: "local",
    label: "Self Hosted",
} as const;

/** Happy Cloud, signed in to from here; this computer is never set up for it. */
export const happyAgentWelcomeWayCloud = {
    actionLabel: "Setup Happy Cloud",
    actionMark: "happy-cloud",
    id: "cloud",
    label: "Cloud",
    tag: "Beta",
} as const;

/**
 * Under either way after "or": a Happy Cloud setup begun on a phone, which
 * signs this computer in from that phone. The phone already did the setup's
 * other steps.
 */
export const happyAgentWelcomeResume = {
    label: "Resume mobile onboarding",
    mark: "happy-cloud",
} as const;

/** Local, once this computer already runs Happy: the way into it instead of its setup. */
export const happyAgentWelcomeWayLocalReady = {
    actionLabel: "Open local Happy",
    note: "You already have local Happy set up.",
} as const;

/** The Happy Cloud half's tag while one of this app's servers waits its turn. */
export const happyAgentWelcomeWayCloudWaitlistedTag = "Beta · Waitlist";
