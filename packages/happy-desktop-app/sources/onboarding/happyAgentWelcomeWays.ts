/**
 * The words of the welcome's toggle, as the phones' first screen has it: where
 * Happy runs, and what the action under it says for each. The presses are the
 * window's own, so the host adds what each does.
 */
export const happyAgentWelcomeWaysLabel = "Where Happy runs";

/** Happy on this computer: the toggle's first half, chosen when the welcome opens. */
export const happyAgentWelcomeWayLocal = {
    actionLabel: "Set up Happy on this computer",
    id: "local",
    label: "Local",
} as const;

/** Happy Cloud, signed in to from here; this computer is never set up for it. */
export const happyAgentWelcomeWayCloud = {
    actionLabel: "Sign in to Happy Cloud",
    id: "cloud",
    label: "Happy Cloud",
    tag: "Beta",
} as const;
