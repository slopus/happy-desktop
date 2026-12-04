import { CloudPoolSummary, type CloudPoolSummaryProps } from "../../src/CloudPoolSummary";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-361";

const CODEX = { mark: "openai", tone: "green" } as const;
const CLAUDE = { mark: "claude", tone: "orange" } as const;

const STATES: readonly (CloudPoolSummaryProps & { readonly id: string })[] = [
    {
        id: "low",
        name: "Codex",
        tile: CODEX,
        left: 72,
        detail: "3 accounts · Weekly 72% left · Session 88% left",
    },
    {
        id: "warning",
        name: "Claude Code",
        tile: CLAUDE,
        left: 22,
        detail: "4 accounts · Weekly 22% left · Weekly Fable 41% left · Session 60% left",
    },
    {
        id: "critical",
        name: "Research",
        tile: { icon: "spark", tone: "purple" },
        left: 0,
        detail: "2 accounts · Weekly 4% left · Session 0% left",
    },
];

export function CloudPoolSummaryPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="One Happy Cloud pool at a glance, wherever usage is summed up: the 40px dial of what it has left in its tightest window, the mean of its accounts, then the provider, that share in words and each window's share left. The dial turns amber at 25% left and red at 10%."
            title="Cloud pool summary"
        >
            <Specimen
                detail="40px summary dial · 12px gap · 13px name over 12px sentence and detail"
                label="Low, warning, critical"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {STATES.map(({ id, ...state }) => (
                        <CloudPoolSummary key={id} {...state} />
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
