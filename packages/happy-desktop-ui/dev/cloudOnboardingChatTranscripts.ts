/*
 * Real onboarding chats (Fable 5.2, the plain final prompt), verbatim, for
 * the Blueprint: questions and setup steps interleaved by the agent. An agent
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
    /** On the code step: the code host the agent puts first. */
    readonly focus?: "github" | "gitlab";
}

export interface ChatTranscript {
    readonly persona: string;
    /** The server the chat made, as its rail tile names it. */
    readonly server: string;
    readonly items: readonly ChatItem[];
}

export const CHAT_V5_LEAD: ChatTranscript = {
    persona: "lead",
    server: "tallyhq",
    items: [
        {
            role: "agent",
            text: "Hi Priya, welcome to Happy. I'll help you get set up, and it only takes a few minutes.\n\nWhat brought you to Happy?",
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
            text: "Understood, this is for your team's work.\n\nHow many of you are there?",
            kind: "reply",
            options: ["Me and a few others", "My team or company", "Just me for now"],
        },
        {
            role: "user",
            text: "There are 6 of us, I'm the tech lead. Our PR backlog is the problem. Code is on GitLab.",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Happy connects to GitLab, so agents can work on merge requests there: review them, fix what's failing, and your six can see and steer that work from one shared place. They don't replace your team's own review; you approve what gets merged.\n\nHappy works best paired with your computer: agents work in your real projects with your real tools and keep going while you're away.",
            kind: "step",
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
            text: "Your MacBook Pro is paired.\n\nNext is the AI account agents run on. This step looks for a Claude or ChatGPT (Codex) login already on your Mac, so you can bring one in instead of setting up something new. It's required, since agents can't run without it.",
            kind: "step",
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
            text: "Your Claude Max login is imported, so agents can run now.\n\nOne optional step: the phone app lets you approve a change, answer an agent's question or review a diff when you're away from your desk.",
            kind: "step",
            step: "mobileApp",
        },
        {
            role: "user",
            text: "Before the phone: what's the per-seat price? I'd want all 6 of us on it.",
            kind: "typed",
        },
        {
            role: "agent",
            text: "There's no per-seat price. Happy has no seat plans or tiers: it's pay-as-you-go credits, topped up by card ($5 to $1,000), with a monthly spending cap you set. Agents running on your own Claude account, like the Max login you just imported, don't make Happy another model subscription.\n\nHow each of the other five would cover their own AI usage isn't something I can answer precisely here; they can each bring a Claude or ChatGPT login, API keys, or use Happy credits.\n\nBack to the phone app, which is optional.",
            kind: "step",
            step: "mobileApp",
        },
        {
            role: "user",
            text: "Happy is on Priya's iPhone",
            kind: "step",
            step: "mobileApp",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Happy is on your iPhone.\n\nLast one: how did you hear about Happy?",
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
            text: "Thanks, noted. You're all set: your Mac is paired, your Claude login is in, and Happy is on your iPhone. Your Chief of Staff takes it from here, including connecting GitLab and inviting the other five by link.",
            kind: "complete",
        },
    ],
};

export const CHAT_V5_BAKERY: ChatTranscript = {
    persona: "bakery",
    server: "lima-bakery",
    items: [
        {
            role: "agent",
            text: "Hi Rosa, welcome to Happy. What brought you here?",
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
            text: "Build something",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Understood, you want to build something. Is it just you, or a team?",
            kind: "reply",
            options: ["Just me", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "just me. i own a small bakery, want customers to preorder croissants for weekend pickup. does this cost anything? i cant code btw",
            kind: "typed",
        },
        {
            role: "agent",
            text: "You don't need to code: you describe the preorder page in plain words and an agent builds it as a shareable web app. On cost, Happy is pay-as-you-go credits topped up by card, with a monthly cap you set; if you already have a ChatGPT or Claude account, agents can run on that instead.\n\nHappy works best paired with your computer, so agents work in your own files and keep going while you're away.",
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
            text: "Your MacBook Pro is paired. Next, agents need an AI account to run on: this step looks for a Claude or ChatGPT login already on your Mac, and offers other ways if there isn't one.",
            kind: "reply",
            step: "inference",
        },
        {
            role: "user",
            text: "Imported ChatGPT Plus (Codex)",
            kind: "step",
            step: "inference",
            outcome: "done",
        },
        {
            role: "agent",
            text: "Your ChatGPT Plus login is imported, so agents run on that account. Happy also has a phone app, where you can follow the work and answer an agent's questions away from your Mac.",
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
            text: "Happy is on your iPhone. Last one: how did you hear about Happy?",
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
            text: "Search",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Thanks, Rosa. You're all set: your Chief of Staff takes it from here, and you can start by describing the croissant preorder page to it.",
            kind: "complete",
        },
    ],
};

export const CHAT_V5_CLAUDE: ChatTranscript = {
    persona: "claude",
    server: "dan",
    items: [
        {
            role: "agent",
            text: "Hi Dan, welcome to Happy. I'll help you get set up, it takes a few minutes.\n\nWhat brought you to Happy?",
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
            text: "That's what Happy is for: your agents run on your machine, and you follow and steer them from your phone or any other device.\n\nJust you, or a team?",
            kind: "reply",
            options: ["Just me", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "So it's just another remote for Claude Code. Does my code leave my machine?",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Partly, yes. The remote is the core of it. On top of that, agents can split work into parallel subtasks, schedule their own follow-ups, and work with Codex or API keys as well as Claude.\n\nOn your code: with your computer paired, agents work in your projects on your machine, so the repo isn't copied to Happy. The conversation is hosted, though. What an agent reads and writes in chat, such as diffs, goes through Happy so you can see it on your phone, and to the AI account you use. Each team's data is isolated. Exactly what is stored and for how long isn't covered here. The apps and the agent are MIT on [GitHub](https://github.com/slopus/happy) if you want to check what they send.\n\nIs it just you, or a team?",
            kind: "reply",
            options: [
                "Just me",
                "Me and a few others",
                "My team or company",
                "I'd rather look around first",
            ],
        },
        {
            role: "user",
            text: "Just me",
            kind: "tap",
        },
        {
            role: "agent",
            text: "For one person, Happy is your agents running in your own projects, and you can approve changes, answer their questions and review diffs from your phone.\n\nIt works best paired with this Mac: agents use your real projects and tools, and keep going while you're away.",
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
            text: "Your MacBook Pro is paired.\n\nNext is the AI account your agents run on. This step looks for Claude or ChatGPT (Codex) logins already on this Mac, so you can import one instead of paying for another model subscription.",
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
            text: "Your Claude Max login is imported, so agents on this Mac run on it.\n\nSince you want to reach them from anywhere, the phone app is the remaining piece. It's available for iOS and Android.",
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
            text: "Thanks, Dan. You're all set: your MacBook Pro is paired and agents run on your Claude Max login. The phone app is in Settings when you want it. Your Chief of Staff takes it from here.",
            kind: "complete",
        },
    ],
};

export const CHAT_V5_OSS: ChatTranscript = {
    persona: "oss",
    server: "lena",
    items: [
        {
            role: "agent",
            text: "Hi Lena, welcome to Happy. What brought you here?",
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
            text: "Before anything: is this open source? And what exactly can you see of my data?",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Partly. The Happy app, Happy Desktop and Happy Agent are MIT-licensed at github.com/slopus/happy; the cloud backend is not open source.\n\nOn data: each team's data is isolated, secrets are never shown to AI models or in chat, cards are entered only on Stripe, and git credentials stay on Happy's servers. What Happy staff can see of your data isn't covered in what I have, so I won't guess.\n\nWhat brought you here?",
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
            text: "That is what Happy is built around: agents work on your computer in your real projects, and you follow and steer them from your phone, approving changes, answering questions, reviewing diffs.\n\nIs it just you, or a team?",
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
            text: "Then the setup is short. Happy works best paired with your computer: agents work in your real projects with your real tools, and keep going while you're away.",
            kind: "reply",
            step: "computer",
        },
        {
            role: "user",
            text: "Does pairing send my repos to your servers, or do agents just run locally?",
            kind: "typed",
        },
        {
            role: "agent",
            text: "Agents run on your computer, in your project folders, with your tools. Pairing is what lets them do that.\n\nHappy is a hosted workspace though, so the chat you follow from your phone, including the diffs you review there, goes through Happy Cloud. Exactly what else leaves your machine isn't covered in what I have, so I won't guess. Happy Desktop and Happy Agent, the parts that run on your computer, are open source at github.com/slopus/happy if you want to check.\n\nPairing is optional, and you can also do it later from Settings.",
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
            text: "Your MacBook Pro is paired. Next, agents need an AI account to run on. This step looks for a Claude or ChatGPT (Codex) login already on your Mac, so you can use the account you have. It is required, since agents can't run without one.",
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
            text: "Your Claude Max login is imported, so agents run on the account you already pay for. Since you want to reach your agents from anywhere, the phone app is the piece that does that.",
            kind: "reply",
            step: "mobileApp",
        },
        {
            role: "user",
            text: "Skipped phone",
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
            text: "GitHub",
            kind: "tap",
        },
        {
            role: "agent",
            text: "Thanks. You're all set: your MacBook Pro is paired and agents run on your Claude Max account. The phone app is in Settings whenever you want it. Your Chief of Staff takes it from here.",
            kind: "complete",
        },
    ],
};

export const CHAT_V5: readonly ChatTranscript[] = [
    CHAT_V5_LEAD,
    CHAT_V5_BAKERY,
    CHAT_V5_CLAUDE,
    CHAT_V5_OSS,
];
