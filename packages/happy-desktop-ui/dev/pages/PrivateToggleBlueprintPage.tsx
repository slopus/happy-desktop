import { useState } from "react";
import { PrivateToggle } from "../../src/PrivateToggle";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-430";

const row = { alignItems: "center", display: "flex", gap: "24px", padding: "28px" } as const;

function Live() {
    const [value, setValue] = useState(false);
    return <PrivateToggle onChange={setValue} value={value} />;
}

export function PrivateToggleBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One lock that makes a new project private. Shared is how projects are, so off says nothing about it; on, the lock stands on its own fill."
            title="PrivateToggle"
        >
            <Specimen
                detail="28px button · 14px lock · named Private in both"
                label="Off, on"
                number="01"
                stage="app"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={row}>
                        <PrivateToggle value={false} />
                        <PrivateToggle value />
                    </div>
                    <DimensionRule label="28 × 28" />
                </div>
            </Specimen>
            <Specimen
                detail="a press sets it, another clears it"
                label="Live"
                number="02"
                stage="app"
            >
                <div style={row}>
                    <Live />
                </div>
            </Specimen>
            <Specimen
                detail="held while its Happy Agent is away"
                label="Disabled"
                number="03"
                stage="app"
            >
                <div style={row}>
                    <PrivateToggle disabled value={false} />
                    <PrivateToggle disabled value />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
