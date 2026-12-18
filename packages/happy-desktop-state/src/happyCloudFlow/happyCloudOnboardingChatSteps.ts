import {
    happyAgentOnboardingGateStop,
    happyAgentOnboardingGatesComputerFirst,
    type HappyAgentOnboardingGate,
} from "../happyAgent/happyAgentOnboardingGates.js";
import type {
    HappyCloudOnboardingChatInput,
    HappyCloudOnboardingChatItem,
} from "./happyCloudOnboardingChatApi.js";

/*
 * The setup part of the onboarding chat: after its conversation, each of the
 * server's gates is a step of the chat, introduced by Happy's line. What the
 * chat says about the steps is derived from the server's gates alone, in one
 * fixed order, so every device signed in to the account, and this one after a
 * restart, draws the same chat and goes on at the same step. Its words are
 * kept here, in one place, for every client.
 */

/** A gate the chat introduces. A gate this client predates has no line. */
export type HappyCloudOnboardingChatStepKind = Exclude<HappyAgentOnboardingGate["kind"], "unknown">;

/** Happy's line before each step's card. */
export const HAPPY_CLOUD_ONBOARDING_CHAT_LEADS: Readonly<
    Record<HappyCloudOnboardingChatStepKind, string>
> = {
    computer:
        "Happy works best paired with your computer: agents work in your real projects and keep going while you're away.",
    inference:
        "Now the AI your agents run on: a plan you already have, so Happy isn't another subscription.",
    profile: "How should your team see you?",
    plugins: "Connect your tools, so agents can work where your team already does.",
    teammates: "Want your team in here too? Invite them now, or any time later.",
    mobileApp: "Get Happy on your phone to steer your agents from anywhere.",
    paymentMethod: "Add a card, so adding credit later takes one step.",
    payment: "Your agents run on Happy Inference. Add credit so they can answer.",
};

/** The computer step's line on a device that cannot pair itself, such as a phone. */
export const HAPPY_CLOUD_ONBOARDING_CHAT_PAIR_ELSEWHERE =
    "Pair your computer: open Happy on your computer to finish.";

/** Happy's last line, while the server completes and the Chief of Staff's conversation opens. */
export const HAPPY_CLOUD_ONBOARDING_CHAT_LANDING =
    "You're all set. Opening your Chief of Staff: tell it what you want done first.";

/** What a step left for later says, as the person's. */
export const HAPPY_CLOUD_ONBOARDING_CHAT_SKIPPED = "Skipped";

/** The providers an AI step's sign-in names, by the server's provider ID. */
const PROVIDER_NAMES: Readonly<Record<string, string>> = {
    openai: "ChatGPT",
    chatgpt: "ChatGPT",
    codex: "ChatGPT",
    anthropic: "Claude",
    claude: "Claude",
    xai: "xAI",
    bedrock: "Amazon Bedrock",
};

/** What the person did on a step, said as theirs, from what the server says of it. */
function doneText(gate: HappyAgentOnboardingGate): string {
    switch (gate.kind) {
        case "computer": {
            const own = gate.computers.find(
                (computer) =>
                    computer.access === "private" &&
                    computer.status === "online" &&
                    computer.runsWork,
            );
            return own ? `Paired ${own.name}` : "Paired my computer";
        }
        case "inference": {
            const name = gate.signedIn
                .map((provider) => PROVIDER_NAMES[provider.toLowerCase()])
                .find((name) => name !== undefined);
            return name ? `Connected ${name}` : "Connected my AI";
        }
        case "profile":
            return "Saved my profile";
        case "plugins":
            return "Connected my tools";
        case "teammates":
            return "Invited my team";
        case "mobileApp":
            return "Got Happy on my phone";
        case "paymentMethod":
            return "Added a card";
        case "payment":
            return "Added credit";
        case "unknown":
            return "Done";
    }
}

export interface HappyCloudOnboardingChatStepMessage {
    /** Stable across devices: the gate's ID and which line of it. */
    readonly id: string;
    readonly role: "agent" | "user";
    readonly text: string;
}

export interface HappyCloudOnboardingChatSteps {
    /**
     * The steps so far: each passed one's line and what became of it, then the
     * line leading to the step on screen.
     */
    readonly messages: readonly HappyCloudOnboardingChatStepMessage[];
    /**
     * The step on screen, and whether this device can do it: a device that
     * cannot pair itself only says where the computer step is done.
     */
    readonly current?: { readonly gate: HappyAgentOnboardingGate; readonly here: boolean };
}

/** The order the chat takes the steps in: the computer first, then the AI, then the server's. */
export function happyCloudOnboardingChatStepOrder(
    gates: readonly HappyAgentOnboardingGate[],
): readonly HappyAgentOnboardingGate[] {
    return happyAgentOnboardingGatesComputerFirst(gates).filter(happyAgentOnboardingGateStop);
}

/**
 * The setup part of the chat, from the server's gates: every step before the
 * one on screen is done or skipped, as the server says, and says so, except
 * one done before the chat began; the step on screen is `currentId`, or else
 * the first the server still has open.
 */
export function happyCloudOnboardingChatSteps(input: {
    readonly gates: readonly HappyAgentOnboardingGate[];
    /** The step this device has on screen, when it has one. */
    readonly currentId?: string;
    /** This device can pair itself as the reader's computer. */
    readonly pairsHere: boolean;
    /** Gates already done before the chat began: the chat leaves them out. */
    readonly doneBefore?: readonly string[];
}): HappyCloudOnboardingChatSteps {
    const before = new Set(input.doneBefore);
    const messages: HappyCloudOnboardingChatStepMessage[] = [];
    const lead = (gate: HappyAgentOnboardingGate, here: boolean) => {
        if (gate.kind === "unknown") return;
        messages.push({
            id: `step-${gate.id}`,
            role: "agent",
            text:
                gate.kind === "computer" && !here
                    ? HAPPY_CLOUD_ONBOARDING_CHAT_PAIR_ELSEWHERE
                    : HAPPY_CLOUD_ONBOARDING_CHAT_LEADS[gate.kind],
        });
    };
    for (const gate of happyCloudOnboardingChatStepOrder(input.gates)) {
        const passed = !gate.blocking && (gate.status === "done" || gate.status === "skipped");
        if (gate.id !== input.currentId && gate.status === "done" && before.has(gate.id)) continue;
        if (gate.id === input.currentId || !passed) {
            const here = gate.kind !== "computer" || input.pairsHere;
            lead(gate, here);
            return { messages, current: { gate, here } };
        }
        lead(gate, true);
        messages.push({
            id: `step-${gate.id}-${gate.status}`,
            role: "user",
            text: gate.status === "done" ? doneText(gate) : HAPPY_CLOUD_ONBOARDING_CHAT_SKIPPED,
        });
    }
    return { messages };
}

/** How a step's card under an agent message stands, from the transcript alone. */
export type HappyCloudOnboardingChatCard = {
    readonly gate: string;
    /** On the code step: the code host the agent put first, in every state of the card. */
    readonly focus?: "github" | "gitlab";
} &
    /** Still open: the card is live, from the connected server's own state. */
    (
        | { readonly state: "live" }
        /** The agent asked for the same step again further down. */
        | { readonly state: "superseded" }
        /** The server's result for it: the card, finished, with the server's words. */
        | { readonly state: "done" | "skipped"; readonly label: string }
    );

/**
 * The step cards of an onboarding chat, by the agent item each stands under:
 * an item that asked for a step, as the server marks it, or the one whose
 * step input is open, or the one a step's result replies to. Every device
 * reads the same transcript, so every device places the same cards.
 */
export function happyCloudOnboardingChatCards(chat: {
    readonly items: readonly HappyCloudOnboardingChatItem[];
    readonly awaiting: string | null;
    readonly input: HappyCloudOnboardingChatInput;
}): ReadonlyMap<string, HappyCloudOnboardingChatCard> {
    const results = new Map<string, HappyCloudOnboardingChatItem>();
    for (const item of chat.items)
        if (item.step && item.replyTo !== null) results.set(item.replyTo, item);
    const offers = chat.items.flatMap((item) => {
        if (item.role !== "agent") return [];
        const gate =
            item.offers ??
            (item.id === chat.awaiting && chat.input.kind === "step"
                ? chat.input.step
                : undefined) ??
            results.get(item.id)?.step?.id;
        return gate === undefined ? [] : [{ item, gate }];
    });
    const cards = new Map<string, HappyCloudOnboardingChatCard>();
    offers.forEach(({ item, gate }, index) => {
        const focus =
            item.offersFocus ??
            (item.id === chat.awaiting && chat.input.kind === "step"
                ? chat.input.focus
                : undefined);
        const common = { gate, ...(focus ? { focus } : {}) };
        const result = results.get(item.id)?.step;
        if (result) {
            cards.set(item.id, { ...common, state: result.outcome, label: result.label });
            return;
        }
        const again = offers.slice(index + 1).some((later) => later.gate === gate);
        cards.set(item.id, { ...common, state: again ? "superseded" : "live" });
    });
    return cards;
}
