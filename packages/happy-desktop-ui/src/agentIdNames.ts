import { happyReferencePlaceholder, type HappyReference } from "happy-desktop-state";
import type { MessageReferences } from "./messageReferences";

/**
 * An agent ID as Happy Agent mints them: 24 lowercase letters and digits.
 * Agents name each other this way in the few words they say about a message.
 */
const AGENT_ID = /\b[a-z0-9]{24}\b/g;

/** An agent a line names, read as its name; `link` when the reader can open it. */
export type AgentIdSegment = {
    readonly id: string;
    readonly label: string;
    readonly link: boolean;
};

/**
 * `text` with every agent it names by ID split out, so each reads as that
 * agent's name. An ID the window knows no name for stays as written.
 */
export function agentIdSegments(
    text: string,
    references: MessageReferences | undefined,
): readonly (string | AgentIdSegment)[] {
    if (references === undefined) return [text];
    const segments: (string | AgentIdSegment)[] = [];
    let cursor = 0;
    for (const match of text.matchAll(AGENT_ID)) {
        const id = match[0];
        // A run of 24 digits is a number, whatever else it might name.
        if (!/[a-z]/.test(id)) continue;
        const reference: HappyReference = { kind: "agent", id };
        const view = references.view(reference);
        // A child the reader cannot open still has a name worth more than its
        // ID; an agent the window cannot name keeps the ID that tells it apart.
        if (
            view.type !== "link" &&
            (view.label === id ||
                view.label.length === 0 ||
                view.label === happyReferencePlaceholder(reference))
        )
            continue;
        if (match.index > cursor) segments.push(text.slice(cursor, match.index));
        segments.push({ id, label: view.label, link: view.type === "link" });
        cursor = match.index + id.length;
    }
    if (cursor === 0) return [text];
    if (cursor < text.length) segments.push(text.slice(cursor));
    return segments;
}

/** `text` with the agents it names by ID read as their names, for a row that shows only text. */
export function agentIdsNamed(text: string, references: MessageReferences | undefined): string {
    const segments = agentIdSegments(text, references);
    return segments.length === 1 && typeof segments[0] === "string"
        ? segments[0]
        : segments
              .map((segment) => (typeof segment === "string" ? segment : segment.label))
              .join("");
}
