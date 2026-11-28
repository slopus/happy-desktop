import type { WelcomePartySide, WelcomePartyStory } from "happy-desktop-ui";

/**
 * The words of the hidden party welcome. The two exits are the window's own,
 * so each half is its words only and the host adds what its button does.
 */
type WelcomePartyWords = Omit<WelcomePartySide, "actionDisabled" | "onAction">;

/** Happy on this computer, by yourself. */
export const happyAgentWelcomePartyLocal: WelcomePartyWords = {
    actionLabel: "Setup Local Happy",
    slides: [
        {
            copy: ["Sign in to Claude, ChatGPT or Grok and get going. No Happy account needed."],
            id: "models",
            title: "The models you already pay for",
        },
        {
            copy: ["Happy runs on your own computer, with your own subscriptions."],
            id: "open",
            title: "Free and open source",
        },
        {
            copy: ["Follow and steer your agents from your phone, end-to-end encrypted."],
            id: "phone",
            title: "Take it with you",
        },
    ],
    subtitle: "Your agents, on your own computer",
    title: "Local Happy",
};

/** Happy Cloud, with a team. */
export const happyAgentWelcomePartyCloud: WelcomePartyWords = {
    actionLabel: "Connect to Happy Cloud",
    slides: [
        {
            copy: [
                "Agents stop being something each person runs alone. The work happens in the open, where a teammate can add context, redirect it, or pick it up where you left off.",
            ],
            id: "together",
            title: "Your team and AI working together",
        },
        {
            copy: [
                "Write down how your team does things once, and agents take the repeated work off your hands. The same rules make sure the right people sign off on decisions.",
            ],
            id: "processes",
            title: "Shared processes",
        },
        {
            copy: [
                "Connect the tools your team works in, and decide which agents can reach each one. Keys live in one place instead of in everyone's config files.",
            ],
            id: "permissions",
            title: "Programmable permissions",
        },
    ],
    subtitle: "Your team and its agents, in one workspace",
    tag: "Beta",
    title: "Happy Cloud",
};

export const happyAgentWelcomePartyStory: WelcomePartyStory = {
    greeting: "hi y'all",
    hint: "drag me over →",
    thought: ["they don't know", "i shipped 5 features", "today"],
    welcome: ["welcome to", "the party!"],
};
