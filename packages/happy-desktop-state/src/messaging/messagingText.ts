/** The longest message this client sends, in UTF-16 units. */
export const HAPPY_MESSAGING_MESSAGE_TEXT_LIMIT = 20_000;

/**
 * The control characters a message never carries: everything below a space
 * except tab and line feed, and DEL. They become spaces before it is sent.
 */
// eslint-disable-next-line no-control-regex
const MESSAGE_TEXT_FORBIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f]/gu;

/** The text a message may hold: within its bound and not blank. */
export function messagingTextClean(text: string): string | undefined {
    const clean = text.replace(MESSAGE_TEXT_FORBIDDEN, " ").trim();
    if (clean.length === 0) return undefined;
    return clean.slice(0, HAPPY_MESSAGING_MESSAGE_TEXT_LIMIT);
}
