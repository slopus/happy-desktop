import type { WelcomeChoiceWay } from "happy-desktop-ui";

/**
 * The words of the first screen where there are two ways in. The exits are the
 * window's own, so each way is its words only and the host adds what its
 * button does.
 */
type WelcomeChoiceWords = Omit<WelcomeChoiceWay, "actionDisabled" | "onAction">;

export const happyAgentWelcomeChoiceTitle = "Welcome to Happy";
export const happyAgentWelcomeChoiceCopy = "Choose how you want to start.";
/** Said once the welcome's hidden presses have turned Happy Cloud on for this computer. */
export const happyAgentWelcomeChoiceRevealed = "Happy Cloud is on for this computer.";

/** Happy on this computer, by yourself. */
export const happyAgentWelcomeChoiceLocal: WelcomeChoiceWords = {
    actionLabel: "Setup Local Happy",
    points: [
        {
            copy: "Sign in to Claude, ChatGPT or Grok and get going. No Happy account needed.",
            id: "models",
            title: "The models you already pay for",
        },
        {
            copy: "Happy runs on your own computer, with your own subscriptions.",
            id: "open",
            title: "Free and open source",
        },
        {
            copy: "Follow and steer your agents from your phone, end-to-end encrypted.",
            id: "phone",
            title: "Take it with you",
        },
    ],
    subtitle: "Your agents, on your own computer",
    title: "Local Happy",
};

/** Happy Cloud, with a team. */
export const happyAgentWelcomeChoiceCloud: WelcomeChoiceWords = {
    actionLabel: "Connect to Happy Cloud",
    points: [
        {
            copy: "Agents stop being something each person runs alone. The work happens in the open, where a teammate can add context, redirect it, or pick it up where you left off.",
            id: "together",
            title: "Your team and AI working together",
        },
        {
            copy: "Write down how your team does things once, and agents take the repeated work off your hands. The same rules make sure the right people sign off on decisions.",
            id: "processes",
            title: "Shared processes",
        },
        {
            copy: "Connect the tools your team works in, and decide which agents can reach each one. Keys live in one place instead of in everyone's config files.",
            id: "permissions",
            title: "Programmable permissions",
        },
    ],
    subtitle: "Your team and its agents, in one workspace",
    tag: "Beta",
    title: "Happy Cloud",
};
