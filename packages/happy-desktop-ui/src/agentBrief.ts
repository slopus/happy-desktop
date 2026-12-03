import { agentIdsNamed } from "./agentIdNames";
import type { MessageReferences } from "./messageReferences";

/**
 * The lines of a summary one agent gave of what it handed another, as a row
 * shows them: blank lines dropped, a "- " bullet drawn as one, and the agents
 * it names by ID read as their names. The row and its height read the same.
 */
export function agentBriefLines(
    summary: string,
    references: MessageReferences | undefined,
): readonly string[] {
    return summary
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .map((line) => agentIdsNamed(line, references))
        .map((line) => (line.startsWith("- ") ? `• ${line.slice(2).trimStart()}` : line));
}
