import { EmptyState } from "../../src/EmptyState";
import { Avatar } from "../../src/Avatar";
import { Button } from "../../src/Button";
import type { MenuItem } from "../../src/Menu";
import { PaneControls, PaneHeader, type PaneControl } from "../../src/PaneControls";
import { TabbedPane } from "../../src/TabbedPane";
import type { TabItem } from "../../src/Tabs";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-378";

const noop = () => undefined;

/* More, then close: close stands at the pane's very edge. */
const SIDE: readonly PaneControl[] = [
    {
        id: "more",
        icon: "more",
        label: "More",
        menu: [{ kind: "item", id: "move", icon: "panel-collapse", label: "Move to main" }],
    },
    { id: "close", icon: "close", label: "Close" },
];

const MAIN: readonly PaneControl[] = [
    {
        id: "more",
        icon: "more",
        label: "More",
        menu: [{ kind: "item", id: "move", icon: "panel-expand", label: "Move to the side" }],
    },
    { id: "close", icon: "close", label: "Close" },
];

const PLAN: TabItem = { id: "plan", label: "Launch plan", icon: "doc" };
const PAGE: TabItem = { id: "page", label: "happy.engineering/pricing", icon: "globe" };

/** A pane of `width` showing the plan, with the header its tabs call for. */
function Pane(props: { readonly tabs: TabItem[]; readonly width?: number }) {
    const lone = props.tabs.length <= 1;
    return (
        <div
            style={{
                border: "1px solid var(--divider)",
                display: "flex",
                height: "200px",
                width: `${String(props.width ?? 420)}px`,
            }}
        >
            <TabbedPane
                activeId="plan"
                barHeld
                barHidden={lone}
                barOverlay
                onSelect={noop}
                size="medium"
                tabSizing="content"
                tabs={props.tabs.map(({ icon: _icon, ...tab }) => ({ ...tab, closable: true }))}
            >
                <PaneHeader
                    chrome={{
                        layout: lone ? "lone" : "strip",
                        menu: MOVE,
                        onMenuSelect: noop,
                        onClose: noop,
                    }}
                    label="Launch plan"
                    mark={<Avatar initials="QA" size="xs" />}
                    title="Launch plan"
                    tools={
                        <Button
                            aria-label="Copy link"
                            icon="link"
                            iconOnly
                            size="small"
                            variant="ghost"
                        />
                    }
                >
                    <EmptyState icon="doc" size="panel" title="Launch plan" />
                </PaneHeader>
            </TabbedPane>
        </div>
    );
}

const MOVE: readonly MenuItem[] = [
    { kind: "item", id: "move", icon: "panel-expand", label: "Move to the side" },
];

export function PaneControlsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A pane's controls. PaneControls is a bare row of ghost buttons. PaneHeader is the one row of chrome over a view in a pane: lone, its mark and name, then one ⋯ holding the pane's rows and the view's own, the view's buttons, and close, in the band the pane holds; under a strip only the view's ⋯ and buttons, one row lower, ending where they did."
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
                    detail="one document: no strip; its one header row stands in the band the pane holds above it"
                    label="PaneHeader, lone"
                    number="K-02"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Pane tabs={[PLAN]} />
                        <DimensionRule label="band 40 · name at 12 · controls 14 (half a button) from the edge" />
                    </div>
                </Specimen>
                <Specimen
                    detail="a second tab: the strip takes the band; ⋯ and the link drop one row and end where they did; close is the tab's"
                    label="PaneHeader under a strip"
                    number="K-03"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Pane tabs={[PLAN, PAGE]} />
                        <DimensionRule label="one row below the strip · same trailing edge" />
                    </div>
                </Specimen>
                <Specimen
                    detail="a pane wider than the content column: the controls end on the column's trailing edge, the name stays at the pane's inset"
                    label="PaneHeader in a wide pane"
                    number="K-04"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Pane tabs={[PLAN]} width={1100} />
                        <DimensionRule label="controls end at (pane + 880) / 2" />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
