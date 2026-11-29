import type { ConversationMessageEntry } from "happy-desktop-state";
import { Icon } from "../Icon";

/** The width the outcome glyph and its gap take from the start of the line. */
export const GEN_UI_ACTION_OUTCOME_LEADING_WIDTH = 20;

/**
 * The one line a message telling the agent about a Gen UI action is drawn as,
 * "Cloudflare set up", and whether it failed; nothing for a message without a
 * known outcome, which shows its own text.
 */
export function conversationMessageOutcome(
    entry: ConversationMessageEntry,
): { readonly text: string; readonly failed: boolean } | undefined {
    const result = entry.genUiAction;
    if (!result || result.outcome.type === "unknown") return undefined;
    const title = result.title.trim() || (result.kind === "plugin" ? "Plugin" : "Secret");
    const failed = result.outcome.type === "failure";
    const done = result.kind === "plugin" ? "set up" : "saved";
    return { text: `${title} ${failed ? "failed" : done}`, failed };
}

/** A check for an action that went through, a cross in the danger tone for one that failed. */
export function GenUiActionOutcomeGlyph(props: { readonly failed: boolean }) {
    return (
        <Icon
            aria-label={props.failed ? "Failed" : "Done"}
            data-failed={props.failed ? "" : undefined}
            name={props.failed ? "close" : "check"}
            size={16}
        />
    );
}
