import type { WelcomeSlide } from "happy-desktop-ui";

/**
 * The same welcome deck for the main app and each connection's onboarding,
 * and the deck the phones' first screen shows: the titles are theirs, with
 * "harness" reading "app".
 */
export const happyAgentWelcomeSlides: readonly WelcomeSlide[] = [
    {
        art: { kind: "logo" },
        copy: "Happy integrates models, teams, and compute into one open-source app.",
        id: "happy",
        title: "Any model. Your team. One app.",
    },
    {
        art: { kind: "scene", name: "alien-monster" },
        copy: "Bring your team into one session with every agent. Anyone can share context, steer the conversation, approve decisions, and take over in real time.",
        id: "team",
        title: "Natively multiplayer",
    },
    {
        art: { kind: "scene", name: "llama" },
        copy: "Let Claude plan, Codex build, and Grok review—or run them side by side and compare. The context stays together across every handoff.",
        id: "mix",
        title: "One app. Every agent.",
    },
    {
        art: { kind: "scene", name: "wand" },
        copy: "Happy is open source and built to be changed. Run it on your hardware, in your cloud, or in ours—then change Happy to fit your team’s needs.",
        id: "open",
        title: "Yours to run. Yours to change.",
    },
];
