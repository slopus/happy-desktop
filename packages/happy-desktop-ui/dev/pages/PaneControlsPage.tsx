import { EmptyState } from "../../src/EmptyState";
import { PaneControls, type PaneControl } from "../../src/PaneControls";
import { TabbedPane } from "../../src/TabbedPane";
import type { TabItem } from "../../src/Tabs";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-378";

const noop = () => undefined;

const SIDE: readonly PaneControl[] = [
    { id: "close", icon: "close", label: "Close" },
    { id: "move", icon: "panel-collapse", label: "Move to main" },
    { id: "more", icon: "more", label: "More" },
];

const MAIN: readonly PaneControl[] = [
    { id: "close", icon: "close", label: "Close" },
    { id: "move", icon: "panel-expand", label: "Move to the side" },
    { id: "more", icon: "more", label: "More" },
];

const PLAN: TabItem = { id: "plan", label: "Launch plan", icon: "doc" };
const PAGE: TabItem = { id: "page", label: "happy.engineering/pricing", icon: "globe" };

function Pane(props: { readonly tabs: TabItem[] }) {
    return (
        <div
            style={{
                border: "1px solid var(--divider)",
                display: "flex",
                height: "200px",
                width: "420px",
            }}
        >
            <TabbedPane
                activeId="plan"
                barHeld
                barHidden={props.tabs.length <= 1}
                barOverlay
                onSelect={noop}
                size="medium"
                tabSizing="content"
                tabs={props.tabs}
                trailing={
                    <PaneControls controls={SIDE} label="Launch plan pane" onControl={noop} />
                }
            >
                <EmptyState icon="doc" size="panel" title="Launch plan" />
            </TabbedPane>
        </div>
    );
}

export function PaneControlsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The few small controls a pane keeps when it has no header: close, move to the other pane, more. A bare row of ghost buttons, in one place whether the pane shows one document or a strip."
            title="Pane controls"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="quiet at rest; each takes the shared hover fill and says its name in a tooltip"
                    label="The row"
                    number="K-01"
                    stage="surface"
                >
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "16px",
                            padding: "24px",
                        }}
                    >
                        <PaneControls controls={MAIN} label="Main pane" onControl={noop} />
                        <PaneControls controls={SIDE} label="Side pane" onControl={noop} />
                        <DimensionRule label="small ghost buttons 28 · gap 2 · no surface of its own" />
                    </div>
                </Specimen>
                <Specimen
                    detail="one document: no bar, the controls stand in the band the pane holds for its strip"
                    label="On a pane with one document"
                    number="K-02"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Pane tabs={[PLAN]} />
                        <DimensionRule label="TabbedPane trailing · barHidden · barHeld · band 40" />
                    </div>
                </Specimen>
                <Specimen
                    detail="a second tab: the strip arrives in the held band and the controls have not moved"
                    label="On a pane with a strip"
                    number="K-03"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Pane tabs={[PLAN, PAGE]} />
                        <DimensionRule label="same trailing lane · same inset" />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
