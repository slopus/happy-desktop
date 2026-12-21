import type {
    HappyCloudOnboardingChatFocus,
    HappyCloudOnboardingChatStepCopy,
    HappyCloudOnboardingChatInput,
    HappyCloudOnboardingChatItem,
} from "./happyCloudOnboardingChatApi.js";

/** How a step's card under an agent message stands, from the transcript alone. */
export type HappyCloudOnboardingChatCard = {
    readonly gate: string;
    /** What the agent put first on the card, in every state of it: a code host, or the AI they use. */
    readonly focus?: HappyCloudOnboardingChatFocus;
    /** The agent's own words for the card, in every state of it. */
    readonly copy?: HappyCloudOnboardingChatStepCopy;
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
        const copy =
            item.offersCopy ??
            (item.id === chat.awaiting && chat.input.kind === "step" ? chat.input.copy : undefined);
        const common = { gate, ...(focus ? { focus } : {}), ...(copy ? { copy } : {}) };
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
