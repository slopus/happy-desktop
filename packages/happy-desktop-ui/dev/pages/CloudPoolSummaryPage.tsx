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
        utilization: 28,
        detail: "3 accounts · 5 hours 12% · Week 28%",
    },
    {
        id: "warning",
        name: "Claude Code",
        tile: CLAUDE,
        utilization: 78,
        detail: "4 accounts · 5 hours 40% · Week 78%",
    },
    {
        id: "critical",
        name: "Research",
        tile: { icon: "spark", tone: "purple" },
        utilization: 96,
        detail: "2 accounts · 5 hours 100% · Week 96%",
    },
];

export function CloudPoolSummaryPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="One Happy Cloud pool at a glance, wherever usage is summed up: the 40px dial of what it has used, the mean of its accounts, then the provider, that share in words and each window's share. The dial turns amber at 75% and red at 90%."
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
