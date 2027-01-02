import { describe, expect, it } from "vitest";
import { happyAgentArtifactMarkdownDiffOffered } from "./artifactMarkdownDiff.js";

describe("happyAgentArtifactMarkdownDiffOffered", () => {
    it("offers the diff for a Markdown version with one before it", () => {
        expect(happyAgentArtifactMarkdownDiffOffered("markdown", 2)).toBe(true);
        expect(happyAgentArtifactMarkdownDiffOffered("markdown", 17)).toBe(true);
    });

    it("never offers it for the first version", () => {
        expect(happyAgentArtifactMarkdownDiffOffered("markdown", 1)).toBe(false);
    });

    it("never offers it for an artifact that is not Markdown", () => {
        expect(happyAgentArtifactMarkdownDiffOffered("html", 3)).toBe(false);
        expect(happyAgentArtifactMarkdownDiffOffered("image", 3)).toBe(false);
        expect(happyAgentArtifactMarkdownDiffOffered("unknown", 3)).toBe(false);
    });
});
