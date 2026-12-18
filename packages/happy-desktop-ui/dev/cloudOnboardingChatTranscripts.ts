/**
 * Real onboarding conversations (Fable 5.2, the selling prompt), verbatim: the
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
    readonly server: string;
    readonly person: string;
    readonly items: readonly ChatTranscriptItem[];
}

export const CHAT_LEAD: ChatTranscript = {
    server: "tallyhq",
    person: "Priya",
    items: [
        {
            role: "agent",
            text: "Welcome to Happy, Priya! Glad you're here. **What brought you to Happy?**",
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
            text: "Love it, that's where Happy shines: several agents working at once, each on its own task, with your whole team sharing the same server and work. **What's slowing your team down most right now?**",
            options: [
                "PR backlog and reviews",
                "Bugs and maintenance",
                "Features taking too long",
                "Just show me the next step",
            ],
        },
        {
            role: "user",
            text: "PR backlog and reviews",
        },
        {
            role: "agent",
            text: "Picture your first week: agents working through that PR backlog in your real GitHub or GitLab repos, running and testing the code, while you review a diff and approve from your phone. Next, connect ChatGPT (or Claude) so agents can run, and pair this computer so they work in your real projects. Takes a minute.",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "we're on gitlab, 6 of us. whats the per seat price? want the whole team on it",
        },
        {
            role: "agent",
            text: "GitLab works: agents handle merge requests, issues and CI, and all 6 of you can share the same server, agents and work. I don't have exact per-seat pricing to quote here, but the team reads these chats and will follow up; note that agents run on the ChatGPT or Claude account you already have, so Happy isn't another model subscription. Want to connect your AI and pair this computer so you can see it on your merge request backlog?",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "Let's do it",
        },
        {
            role: "agent",
            text: "Great, Priya. Let's connect your AI and this computer, then point agents at that merge request backlog.",
            complete: true,
        },
    ],
};

export const CHAT_BAKERY: ChatTranscript = {
    server: "lima-bakery",
    person: "Rosa",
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
            text: "Love it. What do you want to build first?",
            options: [
                "A website or online store",
                "An app",
                "A tool for my business",
                "Something else",
                "Not sure yet, keep going",
            ],
        },
        {
            role: "user",
            text: "i have a bakery. want ppl to preorder croissants for weekend pickup. is this free? i cant code btw",
        },
        {
            role: "agent",
            text: "You don't need to code: you describe the preorder page, and agents write it, run it and test it while you're busy with the weekend bake, checking in with you on your phone. On price, the apps are open source and agents run on the AI account you already have (like ChatGPT), so Happy isn't another model subscription; I don't have exact prices, and the team reads these chats and will follow up.\n\nNext, connect ChatGPT (or Claude) so agents can run, and pair this computer so they can build your croissant preorders on it. Takes a minute.",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "i only have the free chatgpt app on my phone, is that enough? and what computer, i just use my phone mostly",
        },
        {
            role: "agent",
            text: "Honest answer: you sign in with your normal ChatGPT account, but whether the free plan is enough to run agents is one I'd rather have the team answer than guess at. They read these chats.\n\nYour phone is perfect for the steering part: describing the preorder page, answering questions, approving changes. The agents themselves work best on a computer, so any laptop or desktop at home or at the bakery would do. Do you have one you could use?",
            options: ["Yes, I have a computer", "No, phone only", "Just keep going"],
        },
        {
            role: "user",
            text: "Yes, I have a computer",
        },
        {
            role: "agent",
            text: "Great, that computer is where your croissant preorder page gets built, and your phone is where you steer it. I've named your space **lima-bakery**. Next come the steps below: connect your AI account and pair that computer.",
            complete: true,
        },
    ],
};

export const CHAT_CLAUDE: ChatTranscript = {
    server: "dan-okafor",
    person: "Dan",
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
            text: "Good, that's exactly what Happy is for. Which coding agent do you run today?",
            options: ["Claude", "ChatGPT / Codex", "Something else", "Just keep going"],
        },
        {
            role: "user",
            text: "Claude",
        },
        {
            role: "agent",
            text: "Picture this week: your Claude agents working in your real projects on this computer, and you approving a change or reviewing a diff from your phone while you're away from the desk. Next, connect Claude so agents can run, and pair this computer so they work in your real projects. Takes a minute.",
            options: ["Let's do it", "Tell me more first"],
        },
        {
            role: "user",
            text: "so does my code leave my machine? or is this just another remote for claude code",
        },
        {
            role: "agent",
            text: "Once paired, the agents run on your own computer, in your real projects, on your own Claude account, and the apps are open source (MIT) at [github.com/slopus/happy](https://github.com/slopus/happy) if you want to check. I don't have the exact data-flow details here, but the team reads these chats and will follow up. And it's more than a remote: several agents at once, each on its own task, wired into your GitHub or GitLab PRs and CI, still going while you're away from the desk.\n\nWant to connect Claude and pair this computer?",
            options: ["Let's do it", "Tell me more first", "Let me look around first"],
        },
        {
            role: "user",
            text: "Let me look around first",
        },
        {
            role: "agent",
            text: "Sure, take your time and look around. When you're ready, the steps below connect Claude and pair this computer, about a minute, no rush.",
            complete: true,
        },
    ],
};
