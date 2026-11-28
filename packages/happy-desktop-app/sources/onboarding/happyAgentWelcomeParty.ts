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
            copy: "Happy runs on your own computer, with your own subscriptions.",
            id: "open",
            title: "Free and open source",
        },
        {
            copy: "Sign in to Claude, ChatGPT or Grok and get going. No Happy account needed.",
            id: "models",
            title: "The models you already pay for",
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
export const happyAgentWelcomePartyCloud: WelcomePartyWords = {
    actionLabel: "Connect to Happy Cloud",
    slides: [
        {
            copy: "One workspace for your team and its agents. Everyone sees what every agent is working on, and anyone can jump in.",
            id: "team",
            title: "AI is a team sport",
        },
        {
            copy: "Tasks, bots, todos and documents live in one place, so the next person, or the next agent, starts from what the team already has.",
            id: "shared",
            title: "Nobody starts from zero",
        },
        {
            copy: "Bring your team's own Claude and ChatGPT subscriptions, or start on Happy's free model. Happy runs the server.",
            id: "hosted",
            title: "Any model, hosted for you",
        },
    ],
    subtitle: "Your team and its agents, in one workspace",
    tag: "Beta",
    title: "Happy Cloud",
};

export const happyAgentWelcomePartyStory: WelcomePartyStory = {
    done: "aaaand done!",
    greeting: "hi y'all",
    hint: "drag me over →",
    pitch: ["@steve check out the redesign", "i made with Fable"],
    reply: ["i am into it, but what if we", "... add a meme to it"],
    thought: ["they don't know", "my agents shipped", "three things today"],
    welcome: "hey welcome!",
};
