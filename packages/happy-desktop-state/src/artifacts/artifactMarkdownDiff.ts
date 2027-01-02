import type { HappyAgentArtifactType } from "./artifactTypes.js";

/**
 * How a Markdown version is shown: as a rendered diff against the version
 * before it, or as the document alone.
 */
export type HappyAgentArtifactMarkdownView = "diff" | "document";

/** Whether a version can be read as a diff: a Markdown version with one before it. */
export function happyAgentArtifactMarkdownDiffOffered(
    type: HappyAgentArtifactType,
    number: number,
): boolean {
    return type === "markdown" && number >= 2;
}
