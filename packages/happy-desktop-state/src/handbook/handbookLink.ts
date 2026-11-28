import type { HappyAgentHandbookItemId } from "./handbookTypes.js";

/*
 * A handbook page's link, `happy://handbook/<itemId>`, as the cluster's
 * handbook tools return it and agents hand it to people.
 *
 * happy-agent-client's link grammar has no `handbook` kind yet, so it reads
 * such a link as malformed and this reads it first, as the provider add link
 * is. When happy-agent adds a `handbook` link type to its parser, this moves
 * there and the message and router hooks read the parsed link instead.
 */

const PREFIX = "happy://handbook/";
/** An item ID as the cluster makes them; anything else is not a page link. */
const ITEM_ID = /^[A-Za-z0-9_-]{1,128}$/u;

/** The page a `happy://handbook/<itemId>` link names, or nothing for any other URL. */
export function happyAgentHandbookLinkParse(url: string): HappyAgentHandbookItemId | undefined {
    if (!url.startsWith(PREFIX)) return undefined;
    const itemId = url.slice(PREFIX.length);
    return ITEM_ID.test(itemId) ? (itemId as HappyAgentHandbookItemId) : undefined;
}

/** The link to one handbook page. */
export function happyAgentHandbookLinkFormat(itemId: string): string {
    return `${PREFIX}${itemId}`;
}
