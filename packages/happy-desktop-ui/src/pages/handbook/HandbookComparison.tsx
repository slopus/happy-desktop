import { useMemo } from "react";
import { t } from "happy-desktop-i18n";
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
    const words = t().content.handbook;
    return (
        <div className="happy-handbook-review__diff">
            {comparison.kind === "loading" ? (
                <div className="happy-handbook-review__pending">
                    <Spinner size={16} />
                    <span>{words.readingChange}</span>
                </div>
            ) : comparison.kind === "error" ? (
                <Banner tone="danger" title={words.changeUnreadable}>
                    {comparison.message}
                </Banner>
            ) : comparison.before === comparison.after ? (
                <p className="happy-handbook-review__same">{words.textUnchanged}</p>
            ) : (
                <ComparisonDiff after={comparison.after} before={comparison.before} />
            )}
        </div>
    );
}

/**
 * The diff of two texts, computed once per pair. Performance contract: the
 * page around it re-renders every second (its clock) with a fresh comparison
 * object, and a long page takes hundreds of milliseconds to diff and lay out,
 * so the model is keyed by the texts themselves and `MarkdownDiff` keeps the
 * same `diff` until either text changes.
 */
function ComparisonDiff({ before, after }: { readonly before: string; readonly after: string }) {
    const diff = useMemo(() => markdownDiffCompute(before, after), [before, after]);
    return <MarkdownDiff diff={diff} flow="inline" unchangedContext={1} />;
}
