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
    id: "cloud",
    label: "Cloud",
    tag: "Beta",
} as const;

/** Local, once this computer already runs Happy: the way into it instead of its setup. */
export const happyAgentWelcomeWayLocalReady = {
    actionLabel: "Open local Happy",
    note: "You already have local Happy set up.",
} as const;

/** The Happy Cloud half's tag while one of this app's servers waits its turn. */
export const happyAgentWelcomeWayCloudWaitlistedTag = "Beta · Waitlist";

/** The first launch's card for a setup begun on a phone, with its live code. */
export const happyAgentWelcomeEntryHandoff = {
    caption: "Scan in Happy on your phone",
    copy: "Finish the setup you began on your phone.",
    title: "I started from mobile",
} as const;

/** The first launch's card for Happy on this computer. */
export const happyAgentWelcomeEntrySelfHost = {
    actionLabel: "Self host on this computer",
    copy: "Runs on this computer. No cloud account, your data stays here.",
    title: "Self-host Happy",
} as const;

/** The first launch's card for a new Happy Cloud server. */
export const happyAgentWelcomeEntryCloud = {
    actionLabel: "Setup Happy Cloud",
    copy: "Managed by Happy Cloud. Agents keep working with your laptop closed.",
    tag: "Beta",
    title: "Start a new cloud server",
} as const;
