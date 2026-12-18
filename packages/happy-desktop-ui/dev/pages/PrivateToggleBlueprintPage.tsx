import { PrivateToggle } from "../../src/PrivateToggle";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-410";

const row = {
    alignItems: "center",
    display: "flex",
    gap: "24px",
    padding: "28px",
} as const;

export function PrivateToggleBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A lock-style switch labelled Private, at the top right of the new-thread page. Off is an outline; on takes the selected fill. Only colours change when it flips."
            title="PrivateToggle"
        >
            <Specimen
                detail="28px pill · 14px lock, 6px gap, 13px label · 10px before the lock, 12px after the word"
                label="Off and on"
                number="01"
                stage="app"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={row}>
                        <PrivateToggle checked={false} />
                        <PrivateToggle checked />
                    </div>
                    <DimensionRule label="height 28 · radius pill" />
                </div>
            </Specimen>
            <Specimen
                detail="held while its Happy Agent is away"
                label="Disabled"
                number="02"
                stage="app"
            >
                <div style={row}>
                    <PrivateToggle checked={false} disabled />
                    <PrivateToggle checked disabled />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
