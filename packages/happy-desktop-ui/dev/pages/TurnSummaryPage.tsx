import { type CSSProperties } from "react";
import { TurnDuration, TurnSummary, TurnSummaryAction } from "../../src/TurnSummary";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-164";

const column: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    width: "640px",
};

export function TurnSummaryPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The line that closes a settled turn, with the actions of its answer, and how long the turn took, which the row opening the turn shows on hover. Neither says how the turn ended: a failure has its own card."
            title="Turn summary"
        >
            <Specimen
                detail="Actions dimmed until hover · as tall as the live status it replaces, with nothing to act on too"
                label="Closing line"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div style={column}>
                        <TurnSummary
                            actions={
                                <>
                                    <TurnSummaryAction
                                        icon="copy"
                                        label="Copy"
                                        onClick={() => undefined}
                                    />
                                    <TurnSummaryAction
                                        icon="reply"
                                        label="Reply"
                                        onClick={() => undefined}
                                    />
                                    <TurnSummaryAction
                                        icon="forward"
                                        label="Forward"
                                        onClick={() => undefined}
                                    />
                                    <TurnSummaryAction
                                        icon="share"
                                        label="Share"
                                        onClick={() => undefined}
                                    />
                                </>
                            }
                            status="complete"
                        />
                        <TurnSummary status="steered" />
                    </div>
                    <DimensionRule label="640 px wide · 32 px tall" />
                </div>
            </Specimen>
            <Specimen
                detail="Stands beside the trace control on the hover line · hover reveals used tokens and final context"
                label="Duration"
                number="02"
                stage="surface"
            >
                <div style={column}>
                    <TurnDuration
                        durationMs={104_000}
                        finalContextTokens={184_320}
                        usedTokens={42_781}
                    />
                    <TurnDuration durationMs={7_000} />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
