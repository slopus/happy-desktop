import { useState } from "react";
import { TaskAudienceSwitch, type TaskAudience } from "../../src/TaskAudienceSwitch";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-410";

const row = {
    alignItems: "center",
    display: "flex",
    gap: "24px",
    padding: "28px",
} as const;

function Live() {
    const [value, setValue] = useState<TaskAudience>("shared");
    return <TaskAudienceSwitch onChange={setValue} value={value} />;
}

export function TaskAudienceSwitchBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Who can read a new thread: a choice between two named modes, Shared and Private, at the top right of the new-thread page. Both segments are one width, so choosing either moves nothing."
            title="TaskAudienceSwitch"
        >
            <Specimen
                detail="28px track · two equal segments, the wider label's width · 14px glyph, 6px gap, 12px label · people for Shared, lock for Private"
                label="Shared, Private"
                number="01"
                stage="app"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={row}>
                        <TaskAudienceSwitch value="shared" />
                        <TaskAudienceSwitch value="private" />
                    </div>
                    <DimensionRule label="height 28 · segments 1fr 1fr" />
                </div>
            </Specimen>
            <Specimen
                detail="click or arrow keys choose; the track never changes width"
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
                    <TaskAudienceSwitch disabled value="shared" />
                    <TaskAudienceSwitch disabled value="private" />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
