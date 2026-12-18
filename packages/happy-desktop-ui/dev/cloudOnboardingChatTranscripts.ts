/*
 * Real onboarding chats (Fable 5.2, the final prompt), verbatim, for the
 * Blueprint: questions and setup steps interleaved by the agent. An agent
 * item with `step` ends with that step's card; a user item of kind `step` is
 * the card's result, which the server writes when the gate changes.
 */

export interface ChatItem {
    readonly role: "agent" | "user";
    readonly text: string;
    readonly kind: "reply" | "tap" | "typed" | "step" | "complete";
    readonly options?: readonly string[];
    /** The onboarding gate the item asks for, or reports on. */
    readonly step?: string;
    readonly outcome?: "done" | "skipped";
}

export interface ChatTranscript {
    readonly persona: string;
    /** The server the chat made, as its rail tile names it. */
    readonly server: string;
    readonly items: readonly ChatItem[];
}

export const CHAT_V4_LEAD: ChatTranscript = {
    persona: "lead",
    server: "tallyhq",
    items: [
        {
            role: "agent",
            text: "Hi Priya, welcome to Happy! I'm here to get you set up in a couple of minutes.\n\nWhat brought you to Happy?",
            kind: "reply",
            options: [
                "Build something",
                "My coding agents, from anywhere",
                "Help my team ship",
                "Hand off busywork",
                "Just curious",
            ],
        },
        {
            role: "user",
            text: "Help my team ship",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Love it, that's exactly what Happy is built for.\n\nHow big is the crew: just you for now, or a team?",
            kind: "reply",
            options: ["Just me for now", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "There's 6 of us, startup. Our PR backlog is killing us, I'm the tech lead",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Six people and a PR backlog: picture agents picking up those PRs in parallel this week, while you approve diffs from your phone between meetings.\n\nHappy works best paired with your computer: agents work in your real projects, with your real tools, and keep going while you're away.",
            kind: "reply",
            step: "computer",
        },
        {
            role: "user",
            text: "Paired Priya's MacBook Pro",
            kind: "step",
            step: "computer",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Your MacBook Pro is paired, nice.\n\nNext, agents need an AI account to run on. This step looks for the Claude or ChatGPT (Codex) logins already on your Mac, so you can bring one in with a click.",
            kind: "reply",
            step: "inference",
        },
        {
            role: "user",
            text: "Imported Claude Max (Claude Code)",
            kind: "step",
            step: "inference",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Claude Max is in, so your agents are ready to work.\n\nOne more that fits a PR backlog well: get Happy on your phone, so you can review diffs and approve changes from anywhere.",
            kind: "reply",
            step: "mobileApp",
        },
        {
            role: "user",
            text: "Before the phone: our code is on GitLab, and I want the whole team on this. What's the per-seat price?",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Good news on both: GitLab is a built-in integration, and there's no per-seat price. Happy is pay-as-you-go credits with a monthly spending cap you set, and since agents run on your own Claude account, it isn't another model subscription.\n\nYou invite the other five by link, and each of them gets their own Chief of Staff agent. Ready for the phone?",
            kind: "reply",
            options: ["Set up my phone", "Skip the phone for now", "I have another question"],
        },
        {
            role: "user",
            text: "Skip the phone for now",
            kind: "tap",
        },
        {
            role: "agent",
            text: "No problem, the phone is in Settings anytime.\n\nLast one: how did you hear about Happy?",
            kind: "reply",
            options: [
                "Friend or colleague",
                "X / Twitter",
                "GitHub",
                "Hacker News or Reddit",
                "YouTube or a podcast",
                "Search",
                "Other",
            ],
        },
        {
            role: "user",
            text: "Hacker News or Reddit",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Thanks, Priya. You're all set: your Mac is paired and Claude Max is in, and your Chief of Staff takes it from here. A good first ask is connecting GitLab and inviting the other five, and the phone app is in Settings whenever you want it.",
            kind: "complete",
        },
    ],
};

export const CHAT_V4_BAKERY: ChatTranscript = {
    persona: "bakery",
    server: "lima-bakery",
    items: [
        {
            role: "agent",
            text: "Hi Rosa, welcome to Happy! I'm here to get you set up, and it only takes a couple of minutes.\n\nWhat brought you to Happy?",
            kind: "reply",
            options: [
                "Build something",
                "My coding agents, from anywhere",
                "Help my team ship",
                "Hand off busywork",
                "Just curious",
            ],
        },
        {
            role: "user",
            text: "i own a small bakery, want customers to be able to preorder croissants for weekend pickup. cant code tho",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Love it, and no coding needed: you describe the preorder page in plain words, and an agent builds a shareable web app your customers can order from.\n\nIs it just you, or do others at the bakery pitch in?",
            kind: "reply",
            options: ["Just me", "Me and a few others", "My whole bakery team"],
        },
        {
            role: "user",
            text: "Me and a few others",
            kind: "tap",
        },
        {
            role: "agent",
            text: 'Nice. Picture this week: you tell your agent "croissant preorders for Saturday pickup", it builds the page, and you and the others check orders from your phones.\n\nHappy works best paired with your computer: agents work right on your Mac and keep going while you\'re away at the ovens.',
            kind: "reply",
            step: "computer",
        },
        {
            role: "user",
            text: "Paired Rosa's MacBook Pro",
            kind: "step",
            step: "computer",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Your MacBook Pro is paired, great.\n\nNext, your agents need an AI account to run on. This step checks your Mac for a Claude or ChatGPT login you already have, and if there isn't one, you can sign in with ChatGPT or use Happy credits instead.",
            kind: "reply",
            step: "inference",
        },
        {
            role: "user",
            text: "wait does this cost anything?",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Fair question. Happy is pay-as-you-go: no seat plans or tiers, and if you use a ChatGPT or Claude account you already have, Happy isn't another AI subscription on top.\n\nIf you don't have one, you can use Happy credits instead, topped up by card from $5, with a monthly spending cap you set. Agents need one of these to run, so let's pick yours.",
            kind: "reply",
            step: "inference",
        },
        {
            role: "user",
            text: "Imported Claude Max (Claude Code)",
            kind: "step",
            step: "inference",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Your Claude Max login is in, so your agents are ready to work.\n\nOne more that fits a bakery well: put Happy on your phone, so you can check on the preorder page and answer your agent between batches.",
            kind: "reply",
            step: "mobileApp",
        },
        {
            role: "user",
            text: "Happy is on Rosa's iPhone",
            kind: "step",
            step: "mobileApp",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Happy is on your iPhone, so you're covered at the ovens too.\n\nLast one: how did you hear about Happy?",
            kind: "reply",
            options: [
                "Friend or colleague",
                "X / Twitter",
                "GitHub",
                "Hacker News or Reddit",
                "YouTube or a podcast",
                "Search",
                "Other",
            ],
        },
        {
            role: "user",
            text: "Friend or colleague",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Good friend to have! You're all set, Rosa: your Chief of Staff takes it from here, so just tell it about your croissant preorders for weekend pickup.",
            kind: "complete",
        },
    ],
};

export const CHAT_V4_CLAUDE: ChatTranscript = {
    persona: "claude",
    server: "dan",
    items: [
        {
            role: "agent",
            text: "Hey Dan, welcome to Happy! I'm here to get you set up in a couple of minutes.\n\nWhat brought you to Happy?",
            kind: "reply",
            options: [
                "Build something",
                "My coding agents, from anywhere",
                "Help my team ship",
                "Hand off busywork",
                "Just curious",
            ],
        },
        {
            role: "user",
            text: "My coding agents, from anywhere",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Love it, that's exactly what Happy is built for: kick off a coding agent, then approve changes and review diffs from your phone.\n\nQuick one: just you, or a team?",
            kind: "reply",
            options: ["Just me", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "just me. so is this just another remote for claude code? and does my code leave my machine",
            kind: "typed",
        },
        {
            role: "agent",
            text: "More than a remote: agents run on your Mac in your real projects, split work into parallel subtasks, schedule their own follow-ups, and keep going while you're away. You steer from your phone.\n\nOn code: your repo stays on your Mac and the agents work on it there. The conversation (what agents say and show you, like diffs) lives in your hosted workspace, isolated to you, and the agent runs on your own Claude or ChatGPT account, so that provider sees what it reads, as it does today. Exactly what gets synced isn't covered here, but the desktop app and agent are MIT on GitHub if you want to check.\n\nPairing this Mac is one click:",
            kind: "reply",
            step: "computer",
        },
        {
            role: "user",
            text: "Paired Dan's MacBook Pro",
            kind: "step",
            step: "computer",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Paired, your MacBook Pro is in.\n\nNow the AI: Happy can pick up the Claude or ChatGPT/Codex login already on this Mac, so agents run on the account you already have. This one's required, since agents need a model to run on.",
            kind: "reply",
            step: "inference",
        },
        {
            role: "user",
            text: "Imported Claude Max (Claude Code)",
            kind: "step",
            step: "inference",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Claude Max is in, so your agents are ready to run.\n\nSince you want them from anywhere: get Happy on your phone to approve changes and review diffs on the go.",
            kind: "reply",
            step: "mobileApp",
        },
        {
            role: "user",
            text: "Skipped",
            kind: "step",
            step: "mobileApp",
            outcome: "skipped",
        },
        {
            role: "agent",
            text: "No problem, it's in Settings anytime.\n\nLast one: how did you hear about Happy?",
            kind: "reply",
            options: [
                "Friend or colleague",
                "X / Twitter",
                "GitHub",
                "Hacker News or Reddit",
                "YouTube or a podcast",
                "Search",
                "Other",
            ],
        },
        {
            role: "user",
            text: "Hacker News or Reddit",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Good to know, thanks! You're all set, Dan: your MacBook Pro is paired and your agents run on Claude Max. Your Chief of Staff takes it from here, and the phone app is in Settings whenever you want it.",
            kind: "complete",
        },
    ],
};

export const CHAT_V4_OSS: ChatTranscript = {
    persona: "oss",
    server: "lena",
    items: [
        {
            role: "agent",
            text: "Hey Lena, welcome to Happy! I'm here to get you set up in a couple of minutes.\n\nWhat brought you to Happy?",
            kind: "reply",
            options: [
                "Build something",
                "My coding agents, from anywhere",
                "Help my team ship",
                "Hand off busywork",
                "Just curious",
            ],
        },
        {
            role: "user",
            text: "is this open source? and what exactly can you see of my data",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Partly: the Happy app, Happy Desktop and Happy Agent are MIT on [GitHub](https://github.com/slopus/happy), but the cloud backend is not open source.\n\nOn data: each team's data is isolated, secrets are never shown to AI models or in chat, and cards are entered only on Stripe. What Happy staff can see of your data isn't covered in what I have here, so I won't guess.\n\nSo, what brought you to Happy?",
            kind: "reply",
            options: [
                "Build something",
                "My coding agents, from anywhere",
                "Help my team ship",
                "Hand off busywork",
                "Just looking around first",
            ],
        },
        {
            role: "user",
            text: "My coding agents, from anywhere",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Good, that's what Happy is best at. Is it just you, or a team?",
            kind: "reply",
            options: ["Just me", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "Just me",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Picture this week: you kick off a coding agent on your Mac, walk away, and approve its diff from your phone.\n\nHappy works best paired with your computer: agents work in your real projects with your real tools and keep going while you're away.",
            kind: "reply",
            step: "computer",
        },
        {
            role: "user",
            text: "Paired Lena's MacBook Pro",
            kind: "step",
            step: "computer",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Your MacBook Pro is paired. Next, agents need an AI account to run on: this step finds the Claude or ChatGPT (Codex) logins already on your Mac, so you can bring one in.",
            kind: "reply",
            step: "inference",
        },
        {
            role: "user",
            text: "wait, when I import my Claude login, does the token leave my machine? where does it go",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Fair question, and I don't have the exact answer: where an imported login is stored isn't covered in what I have here, so I won't guess. What I do know is that secrets are never shown to AI models or in chat.\n\nHappy Desktop and Happy Agent are MIT on [GitHub](https://github.com/slopus/happy), so you can read how they handle it. Importing isn't the only route either: you can use an API key, or Happy Inference with no account of your own.",
            kind: "reply",
            options: [
                "Show me the AI options",
                "I'd rather use an API key",
                "Use Happy Inference instead",
            ],
        },
        {
            role: "user",
            text: "Show me the AI options",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Here they are. Pick whichever you're comfortable with; agents need one of them to run.",
            kind: "reply",
            step: "inference",
        },
        {
            role: "user",
            text: "Imported Claude Max (Claude Code)",
            kind: "step",
            step: "inference",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Claude Max is in, so your agents can run on your Mac now. Since you want them from anywhere, add your phone: that's where you approve a change or review a diff while you're away.",
            kind: "reply",
            step: "mobileApp",
        },
        {
            role: "user",
            text: "Skipped",
            kind: "step",
            step: "mobileApp",
            outcome: "skipped",
        },
        {
            role: "agent",
            text: "No problem, it's in Settings anytime.\n\nLast one: how did you hear about Happy?",
            kind: "reply",
            options: [
                "Friend or colleague",
                "X / Twitter",
                "GitHub",
                "Hacker News or Reddit",
                "YouTube or a podcast",
                "Search",
                "Other",
            ],
        },
        {
            role: "user",
            text: "Hacker News or Reddit",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Thanks, Lena. You're all set: your MacBook Pro is paired and Claude Max is connected, and the phone app is in Settings whenever you want it. Your Chief of Staff takes it from here.",
            kind: "complete",
        },
    ],
};

export const CHAT_V4: readonly ChatTranscript[] = [
    CHAT_V4_LEAD,
    CHAT_V4_BAKERY,
    CHAT_V4_CLAUDE,
    CHAT_V4_OSS,
];
