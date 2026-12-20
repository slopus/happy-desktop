import { t } from "happy-desktop-i18n";

/** Where a question prompt is shown: the transcript card or a flat list. */
export type HappyAgentUserInputPromptVariant = "card" | "flat";

/**
 * The line beside a question's name: how many of its options may be taken, so
 * the rule is read before the options rather than discovered by clicking one.
 * An optional question says so too: nothing under it is holding the submit
 * back. A settled question keeps the same words, so answering it changes
 * nothing about its card's size. The prompt and its modeled row height read
 * the same words.
 */
export function userInputRuleText(
    question: {
        readonly multiSelect: boolean;
        readonly required: boolean;
        readonly options: readonly unknown[];
    },
    variant: HappyAgentUserInputPromptVariant,
): string {
    const words = t().conversation.userInputRule;
    const count =
        question.options.length === 0
            ? variant === "card"
                ? words.replyInMessageBox
                : words.openChatToReply
            : question.multiSelect
              ? words.chooseAny
              : words.chooseOne;
    return question.required ? count : words.optional({ rule: count });
}
