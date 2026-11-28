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
            copy: ["Shared tasks, live documents"],
            id: "together",
            title: "Build together",
        },
        {
            copy: ["Some maintain, all benefit", "Configure for your team's needs"],
            id: "processes",
            title: "Your team's processes in one place",
        },
        {
            copy: ["All keys in one place", "Secure yet not annoying"],
            id: "secrets",
            title: "Share secrets securely",
        },
    ],
    subtitle: "Your team and its agents, in one workspace",
    tag: "Beta",
    title: "Happy Cloud",
};

export const happyAgentWelcomePartyStory: WelcomePartyStory = {
    hint: "drag me over →",
    party: "Your team",
    thought: ["they don't know", "i shipped 5 features", "today"],
};
