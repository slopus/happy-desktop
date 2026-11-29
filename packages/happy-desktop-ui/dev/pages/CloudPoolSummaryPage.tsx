import { CloudPoolSummary, type CloudPoolSummaryProps } from "../../src/CloudPoolSummary";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-361";

const CODEX = { mark: "openai", tone: "green" } as const;
const CLAUDE = { mark: "claude", tone: "orange" } as const;

const STATES: readonly (CloudPoolSummaryProps & { readonly id: string })[] = [
    {
        id: "fine",
        name: "Codex",
        tile: CODEX,
        burn: 28,
        status: "normal",
        availability: "normal",
        sentence: "Fine this week",
        detail: "47% used now, peaks 49% today",
    },
    {
        id: "tight",
        name: "Claude Code",
        tile: CLAUDE,
        burn: 76,
        status: "warn",
        availability: "warn",
        sentence: "Runs out Sat 1:20 PM for ~3 days",
        detail: "45% used now, peaks 100% Sat",
    },
    {
        id: "out",
        name: "Research",
        tile: { icon: "spark", tone: "purple" },
        burn: 93,
        status: "bad",
        availability: "bad",
        sentence: "Out now for ~3 days",
        detail: "100% used now, peaks 100% today",
    },
    {
        id: "new",
        name: "Codex",
        tile: CODEX,
        burn: null,
        status: "normal",
        availability: "normal",
        sentence: "Too new to forecast",
        detail: "12% used now",
    },
];

export function CloudPoolSummaryPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="One Happy Cloud pool at a glance, wherever usage is summed up: the 40px dial of its burn rate, then the provider, one sentence in the tone of whether the pool will be there when asked, and what it uses now. The dial's tone comes from the burn rate, the sentence's from availability, so a calm average can still say it runs out."
            title="Cloud pool summary"
        >
            <Specimen
                detail="40px summary dial · 12px gap · 13px name over 12px sentence and detail"
                label="Fine, tight, out, too new"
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
