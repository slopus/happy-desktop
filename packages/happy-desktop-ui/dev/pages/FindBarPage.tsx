import { FindBar } from "../../src/FindBar";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-375";

const STATES = [
    { label: "Empty", query: "", count: 0, index: undefined },
    { label: "Matches", query: "agent", count: 12, index: 2 },
    { label: "No matches", query: "zebra", count: 0, index: undefined },
] as const;

/*
 * The bar is `position: absolute` to its workspace's top-right. Each specimen gives
 * it a containing block of its own with a transform, so the states sit side by
 * side instead of stacking at the corner of the workbench.
 */
function Held(props: (typeof STATES)[number]) {
    return (
        <div
            style={{
                position: "relative",
                display: "flex",
                width: "380px",
                height: "84px",
                border: "1px solid var(--divider)",
                borderRadius: "var(--happy-radius-sm)",
                transform: "translateZ(0)",
            }}
        >
            <FindBar
                matchCount={props.count}
                matchIndex={props.index}
                onClose={() => {}}
                onNext={() => {}}
                onPrevious={() => {}}
                onQueryUpdate={() => {}}
                query={props.query}
            />
        </div>
    );
}

export function FindBarPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Command-F: find text already drawn in the main workspace, the browser's way. The sidebar and panel are never searched, and nothing not yet on the page is."
            title="Find bar"
        >
            <Specimen
                detail="A 28px field, the count, then previous, next and close as 28px ghost buttons, on the menus' raised surface. A query with no matches turns the count destructive."
                label="Every state"
                number="375.1"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {STATES.map((state) => (
                        <div
                            key={state.label}
                            style={{ display: "flex", flexDirection: "column", gap: "8px" }}
                        >
                            <Held {...state} />
                            <DimensionRule label={`${state.label} · 36px tall`} />
                        </div>
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
