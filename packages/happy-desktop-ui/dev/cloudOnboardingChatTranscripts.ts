/**
 * Real onboarding conversations (Fable 5.2, the final prompt), verbatim: the
 * agent's messages with the options it offered, and the person's answers.
 * Tool calls that name the server are not messages and are left out.
 */
export interface ChatTranscriptItem {
    readonly role: "agent" | "user";
    readonly text: string;
    readonly options?: readonly string[];
    /** The agent's last message, with Complete under it. */
    readonly complete?: true;
}

export interface ChatTranscript {
    readonly persona: string;
    readonly server: string;
    readonly items: readonly ChatTranscriptItem[];
}

export const CHAT_V3_LEAD: ChatTranscript = {
    persona: "lead",
    server: "tallyhq",
    items: [
        {
            role: "agent",
            text: "Hey Priya, welcome to Happy! What brought you here?",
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
        },
        {
            role: "agent",
            text: "Love it, that's exactly what Happy is built for. Is it you and a few others, or a whole team or company?",
            options: ["Me and a few others", "My team or company", "Just me for now"],
        },
        {
            role: "user",
            text: "Me and a few others",
        },
        {
            role: "agent",
            text: "Nice, a small crew is the sweet spot: one shared server where everyone sees the same agents, work and memory. What would you hand to agents first to help you ship?",
            options: [
                "PR backlog and reviews",
                "Bugs and small fixes",
                "Building new features",
                "Releases and ops",
                "Not sure yet, keep going",
            ],
        },
        {
            role: "user",
            text: "PR backlog and reviews",
        },
        {
            role: "agent",
            text: "Picture this week: agents work through your PR backlog in parallel on your real repos, and you and the crew review diffs and approve changes from your phones, all in one shared server. Next, pair this computer so agents work in your real projects, and bring in the AI login you already use here. Takes a minute.",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "we're on gitlab tho, does that work? and whats the per seat price, want the whole team (6) on it",
        },
        {
            role: "agent",
            text: "Yes, GitLab works: agents can handle your merge requests, issues and CI pipelines there. And there's no per-seat price at all: it's pay-as-you-go credits with a monthly spending cap you set, and agents run on the Claude or ChatGPT account you already have, so all 6 of you can join by invite link. Ready to pair this computer and bring in your AI login?",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "Let's do it",
        },
        {
            role: "agent",
            text: "Great! Last one: how did you hear about Happy?",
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
        },
        {
            role: "agent",
            text: "Thanks, Priya! Let's pair this computer and bring in your AI, then your crew can start on that PR backlog.",
            complete: true,
        },
    ],
};

export const CHAT_V3_BAKERY: ChatTranscript = {
    persona: "bakery",
    server: "lima-bakery",
    items: [
        {
            role: "agent",
            text: "Welcome to Happy, Rosa! What brought you here?",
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
        },
        {
            role: "agent",
            text: "Love it, building is what Happy's agents do best. Just you, or a team?",
            options: ["Just me", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "mostly just me, 2 bakers help out. i own a small bakery and want customers to preorder croissants for weekend pickup. cant code tho. does this cost anything?",
        },
        {
            role: "agent",
            text: "You don't need to code: you describe the croissant preorder page in plain words, and an agent builds it as a shareable web app you can check from your phone between batches. On cost, it's pay-as-you-go credits you top up by card (from $5) with a monthly cap you set, with no seat plans, and if you already have a ChatGPT or Claude account, agents can run on that.\n\nNext, pair this computer so agents can work on it, and bring in the AI login you already use here. Takes a minute.",
            options: ["Let's do it", "Tell me more first", "I don't have an AI account"],
        },
        {
            role: "user",
            text: "ok but i only have the free chatgpt app on my phone. is that enough or do i have to pay for something",
        },
        {
            role: "agent",
            text: "Honest answer: you can sign in with your ChatGPT account, but I don't know whether the free plan is enough to run agents, so I'll pass that question to the Happy team. Either way you're covered: Happy Inference needs no AI account at all and is paid from credits you top up by card (from $5), with a monthly cap you set so it never surprises you.\n\nNext step is pairing this computer so an agent can start on your croissant preorder page. Takes a minute.",
            options: ["Let's do it", "Tell me more first", "Let me look around first"],
        },
        {
            role: "user",
            text: "Let's do it",
        },
        {
            role: "agent",
            text: "Great, let's get those croissants preordered. Last one: how did you hear about Happy?",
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
        },
        {
            role: "agent",
            text: "Thank your friend for me, Rosa! Let's pair this computer and set up your AI, then you can describe your croissant preorder page.",
            complete: true,
        },
    ],
};

export const CHAT_V3_CLAUDE: ChatTranscript = {
    persona: "claude",
    server: "dan",
    items: [
        {
            role: "agent",
            text: "Hey Dan, welcome to Happy! What brought you here?",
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
        },
        {
            role: "agent",
            text: "Nice, that's exactly what Happy is built for: your coding agents keep working on your computer while you steer them from your phone. Just you, or a team?",
            options: ["Just me", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "Just me",
        },
        {
            role: "agent",
            text: "Perfect. Picture this week: you kick off a task before leaving your desk, your agent keeps working in your real projects, and you approve the change or review the diff from your phone. Next, pair this computer so agents work in your real projects, and bring in the AI login you already use here. Takes a minute.",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "does my code leave my machine? or is this just another remote for claude code",
        },
        {
            role: "agent",
            text: "Fair question. Agents run on your own computer, in your real projects, using the Claude or Codex account you already have. What does go through Happy Cloud is the chat itself, including the diffs you review from your phone, and your data is isolated to your server. I don't have the exact details of what's stored, but I can pass that question to the Happy team.\n\nAnd it's more than a remote: agents split work into parallel subtasks, schedule their own follow-ups and keep going while you're away. Want to pair this computer and see it on your own code?",
            options: ["Let's do it", "Pass my question to the team", "Tell me more first"],
        },
        {
            role: "user",
            text: "Let's do it",
        },
        {
            role: "agent",
            text: "Great. Last one: how did you hear about Happy?",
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
        },
        {
            role: "agent",
            text: "Thanks, Dan, good to have you here. Let's pair this computer and bring in your AI login, so your agents can work in your real projects while you steer from your phone.",
            complete: true,
        },
    ],
};

export const CHAT_V3_RECRUITER: ChatTranscript = {
    persona: "recruiter",
    server: "mia-chen",
    items: [
        {
            role: "agent",
            text: "Welcome to Happy, Mia! Glad you're here. **What brought you to Happy?**",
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
            text: "Hand off busywork",
        },
        {
            role: "agent",
            text: "Love it, busywork is exactly what agents are for. **Just you, or a team?**",
            options: ["Just me", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "Just me",
        },
        {
            role: "agent",
            text: "Got it, just you. **What would you hand off first?**",
            options: [
                "Research and digging",
                "Reports and docs",
                "Recurring chores",
                "Coding tasks",
                "Not sure yet, keep going",
            ],
        },
        {
            role: "user",
            text: "honestly i meet like 12 people a week and lose track of who said what. can it read my linkedin and gmail?",
        },
        {
            role: "agent",
            text: "Straight answer: no, Happy doesn't connect to LinkedIn or Gmail today. What it can do for those 12 people a week: drop your notes in after each chat, and your Chief of Staff agent keeps a memory of who said what, writes up a brief on each person, and schedules its own follow-up reminders, all steerable from your phone.\n\nNext, pair this computer so agents work with your real files, and bring in the AI login you already use here. Takes a minute.",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "Let's do it",
        },
        {
            role: "agent",
            text: "Great! **Last one: how did you hear about Happy?**",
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
        },
        {
            role: "agent",
            text: "Thank your friend for me, Mia. Let's pair this computer and bring in your AI, then you can hand your Chief of Staff the notes from your next conversation.",
            complete: true,
        },
    ],
};

export const CHAT_V3_LOOKING: ChatTranscript = {
    persona: "looking",
    server: "sam-ortiz",
    items: [
        {
            role: "agent",
            text: "Welcome to Happy, Sam! What brought you here?",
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
            text: "Just curious",
        },
        {
            role: "agent",
            text: "Curious is a great place to start. Quick one so I show you the right thing: just you, or a team?",
            options: ["Just me", "Me and a few others", "My team or company"],
        },
        {
            role: "user",
            text: "Just me",
        },
        {
            role: "agent",
            text: "Here's the picture: agents work in your real projects on this computer, and keep going while you're away. You check in from your phone to answer a question or approve a change.\n\nNext, pair this computer so agents work in your real projects, and bring in the AI login you already use here. Takes a minute.",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "is there a free tier? and how's this different from cursor or devin",
        },
        {
            role: "agent",
            text: "No tiers or seat plans at all: Happy is pay-as-you-go credits with a monthly cap you set, and agents run on the Claude or ChatGPT account you already have, so it isn't another model subscription.\n\nThe difference: Happy isn't an editor or a single hosted agent. It's a workspace where agents run on your own computer, in your real projects with your real tools, and you steer them from your phone.\n\nWant to pair this computer and bring in your AI login? Takes a minute.",
            options: ["Let's do it", "Tell me more first", "Let me look around first"],
        },
        {
            role: "user",
            text: "Let me look around first",
        },
        {
            role: "agent",
            text: "Sure, look around all you like. Pairing this computer is right there whenever you're ready.\n\nLast one: how did you hear about Happy?",
            options: [
                "Friend or colleague",
                "X / Twitter",
                "GitHub",
                "Hacker News or Reddit",
                "YouTube or a podcast",
                "Search",
                "Other",
                "Skip",
            ],
        },
        {
            role: "user",
            text: "Hacker News or Reddit",
        },
        {
            role: "agent",
            text: "Thanks, Sam, good to know. Have a look around; the next steps here show how to pair this computer and bring in your AI whenever you're ready.",
            complete: true,
        },
    ],
};

export const CHAT_V3_OSS: ChatTranscript = {
    persona: "oss",
    server: "lena-vogt",
    items: [
        {
            role: "agent",
            text: "Hey Lena, welcome to Happy! What brought you here?",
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
            text: "is it open source? and what can you see of my data",
        },
        {
            role: "agent",
            text: "Partly: the Happy app, Happy Desktop and Happy Agent are MIT on [GitHub](https://github.com/slopus/happy), while the cloud backend is not open source. On data, each team's data is isolated and secrets are never shown to AI models or in chat, but I don't know exactly what Happy staff can see, so I can pass that question to the team. Meanwhile, what brought you to Happy?",
            options: [
                "Build something",
                "My coding agents, from anywhere",
                "Help my team ship",
                "Hand off busywork",
                "Pass my question to the team",
                "Just curious",
            ],
        },
        {
            role: "user",
            text: "Pass my question to the team",
        },
        {
            role: "agent",
            text: "Will do. I'm flagging your question about what Happy staff can see of your data for the team, and I won't guess at the answer in the meantime. While that's with them: what brought you to Happy?",
            options: [
                "Build something",
                "My coding agents, from anywhere",
                "Help my team ship",
                "Hand off busywork",
                "Just looking around",
            ],
        },
        {
            role: "user",
            text: "Just looking around",
        },
        {
            role: "agent",
            text: "Sure, look around all you like. The quickest way to see what Happy does is to watch an agent work in one of your own projects, then check on it from your phone. Next, pair this computer so agents work in your real projects, and bring in the AI login you already use here. Takes a minute.",
            options: ["Let's do it", "Tell me more first", "Can my team use it too?"],
        },
        {
            role: "user",
            text: "wait does pairing mean my code gets uploaded somewhere? and bring in my claude login?? no thanks tbh",
        },
        {
            role: "agent",
            text: "Fair questions, and no problem: skip the Claude login, nothing is connected and both steps are yours to decline. Pairing means agents run on your computer and work on your projects where they sit, but their work (like a diff you review from your phone) does show up in your Happy chat, so it isn't purely local. I don't know exactly what gets stored where, so I'd rather add that to your question for the team than guess.",
            options: [
                "Just let me look around",
                "Add that to my question",
                "What else can I use instead?",
            ],
        },
        {
            role: "user",
            text: "Just let me look around",
        },
        {
            role: "agent",
            text: "Go explore, Lena. The steps below offer pairing this computer and connecting an AI, and you can skip either one. I'm flagging your questions about what Happy staff can see and what gets stored where for the team.",
            complete: true,
        },
    ],
};

export const CHAT_V3: readonly ChatTranscript[] = [
    CHAT_V3_LEAD,
    CHAT_V3_BAKERY,
    CHAT_V3_CLAUDE,
    CHAT_V3_RECRUITER,
    CHAT_V3_LOOKING,
    CHAT_V3_OSS,
];
