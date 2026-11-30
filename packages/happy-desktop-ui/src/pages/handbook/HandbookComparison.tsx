import { Banner } from "../../Banner";
import { MarkdownDiff } from "../../MarkdownDiff";
import { markdownDiffCompute } from "../../markdownDiffModel";
import { Spinner } from "../../Spinner";
import type { HappyAgentHandbookComparisonView } from "./handbookPresentation";

/** The same version comparison in the Handbook review sheet and in chat. */
export function HandbookComparison({
    comparison,
}: {
    readonly comparison: HappyAgentHandbookComparisonView;
}) {
    return (
        <div className="happy-handbook-review__diff">
            {comparison.kind === "loading" ? (
                <div className="happy-handbook-review__pending">
                    <Spinner size={16} />
                    <span>Reading the change…</span>
                </div>
            ) : comparison.kind === "error" ? (
                <Banner tone="danger" title="The change couldn’t be read">
                    {comparison.message}
                </Banner>
            ) : comparison.before === comparison.after ? (
                <p className="happy-handbook-review__same">The text is unchanged.</p>
            ) : (
                <MarkdownDiff
                    diff={markdownDiffCompute(comparison.before, comparison.after)}
                    flow="inline"
                    unchangedContext={1}
                />
            )}
        </div>
    );
}
