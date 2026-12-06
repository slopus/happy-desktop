import { useState } from "react";
import { ChoiceTiles, type ChoiceTile } from "../../src/ChoiceTiles";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-376";

type Template = "task" | "document";

const TEMPLATES: readonly ChoiceTile<Template>[] = [
    { value: "task", label: "Task", icon: "tasks" },
    { value: "document", label: "Document", icon: "doc" },
];

type Kind = "task" | "document" | "list" | "calendar";

const KINDS: readonly ChoiceTile<Kind>[] = [
    { value: "task", label: "Task", icon: "tasks" },
    { value: "document", label: "Document", icon: "doc" },
    { value: "list", label: "Todo list", icon: "check-circle" },
    { value: "calendar", label: "Calendar", icon: "calendar", disabled: true },
];

function Live() {
    const [value, setValue] = useState<Template>("task");
    return (
        <ChoiceTiles
            aria-label="What to create"
            onChange={setValue}
            tiles={TEMPLATES}
            value={value}
        />
    );
}

export function ChoiceTilesPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="A row of equal tiles, an icon over a word, one chosen: for the choice a screen is about. Every tile keeps its border, so choosing one only repaints it; arrow keys move the choice."
            title="Choice tiles"
        >
            <Specimen
                detail="two templates · the first chosen · click or use the arrow keys"
                label="Two choices"
                number="CT-01"
                stage="surface"
            >
                <div style={{ display: "grid", gap: "8px" }}>
                    <DimensionRule label="tile 112 × 92 · 10px apart · 24px glyph 8px over a 20px label" />
                    <Live />
                </div>
            </Specimen>
            <Specimen detail="the second chosen" label="Chosen" number="CT-02" stage="surface">
                <ChoiceTiles aria-label="What to create" tiles={TEMPLATES} value="document" />
            </Specimen>
            <Specimen
                detail="four choices, one unavailable"
                label="More choices"
                number="CT-03"
                stage="surface"
            >
                <ChoiceTiles aria-label="What to create" tiles={KINDS} value="list" />
            </Specimen>
            <Specimen detail="the whole group off" label="Disabled" number="CT-04" stage="surface">
                <ChoiceTiles aria-label="What to create" disabled tiles={TEMPLATES} value="task" />
            </Specimen>
        </ComponentPage>
    );
}
