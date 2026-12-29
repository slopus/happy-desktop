import { useState, type ReactNode } from "react";
import {
    happyAgentWidgetScriptsCreate,
    type HappyAgentWidget,
    type HappyAgentWidgetScripts,
} from "happy-desktop-state";
import { Button } from "../../src/Button";
import {
    HappyAgentWidgetCard,
    happyAgentWidgetActions,
    type HappyAgentWidgetCardPlacement,
} from "../../src/HappyAgentWidgetCard";
import { happyAgentWidgetCoreLoad } from "../../src/widgetCore";
import { happyAgentWidgetPreamblePersistence } from "../../src/widgetPreamblePersistence";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    widgetCode,
    widgetFailsOnTap,
    widgetNeverDraws,
    widgetSidebarHides,
    widgetSnapshot,
    widgetSnapshotAndCode,
    widgetSnapshotFails,
} from "../widgetScriptFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-425";

const scriptsCreate = () =>
    happyAgentWidgetScriptsCreate({
        core: happyAgentWidgetCoreLoad,
        preamblePersistence: happyAgentWidgetPreamblePersistence,
        preambleRead: async (hash, attempt, signal) => {
            const response = await fetch(
                `/v0/widgets/preambles/${hash}?attempt=${String(attempt)}`,
                { signal },
            );
            if (response.status === 404) return null;
            if (!response.ok) throw new Error(`answered ${String(response.status)}`);
            return response.blob();
        },
        widgetReread: () => Promise.resolve(),
    });
/** Each specimen's scripts, owned as a server's widgets store owns its own. */
const shapes = scriptsCreate();
const sidebars = scriptsCreate();
const failures = scriptsCreate();
const actions = happyAgentWidgetActions({
    actionsSupported: new Set(["copy", "open"]),
    onAction: () => undefined,
});

function WidgetCard(props: {
    readonly widget: HappyAgentWidget;
    readonly scripts: HappyAgentWidgetScripts;
    readonly placement?: HappyAgentWidgetCardPlacement;
    readonly testId: string;
}) {
    const { widget } = props;
    const script = props.scripts.script(widget);
    const render =
        (props.placement === "sidebar" ? widget.renders?.sidebar : undefined) ?? widget.render;
    return (
        <HappyAgentWidgetCard
            actions={actions}
            data-testid={props.testId}
            name={widget.name}
            placement={props.placement ?? "page"}
            {...(render ? { render } : {})}
            {...(script ? { script } : {})}
        />
    );
}

function Stage(props: { readonly children: ReactNode }) {
    return (
        <div
            style={{
                background: "var(--surface)",
                display: "flex",
                flexDirection: "column",
                gap: 16,
                height: "100%",
                padding: 24,
                width: "100%",
            }}
        >
            {props.children}
        </div>
    );
}

/** The three shapes, with a second place for the last and controls that replace and delete it. */
function Modes() {
    const [version, versionSet] = useState(1);
    const [deleted, deletedSet] = useState(false);
    const code = widgetCode(String(version));
    /** What the store says when its widgets change. */
    const itemsUpdate = (widgets: readonly HappyAgentWidget[]) =>
        shapes.widgetsUpdate(new Map(widgets.map((widget) => [widget.id, widget])));
    return (
        <Stage>
            <WidgetCard scripts={shapes} testId="snapshot" widget={widgetSnapshot} />
            {deleted ? null : (
                <>
                    <WidgetCard
                        scripts={shapes}
                        testId="snapshot-and-code"
                        widget={widgetSnapshotAndCode}
                    />
                    <WidgetCard scripts={shapes} testId="code" widget={code} />
                    <div style={{ display: "flex", flexDirection: "column", width: 280 }}>
                        <WidgetCard
                            placement="sidebar"
                            scripts={shapes}
                            testId="code-sidebar"
                            widget={code}
                        />
                    </div>
                </>
            )}
            <div style={{ display: "flex", gap: 8 }}>
                <Button
                    onClick={() => {
                        const next = widgetCode(String(version + 1));
                        itemsUpdate([widgetSnapshotAndCode, next]);
                        versionSet(version + 1);
                    }}
                    size="small"
                    variant="secondary"
                >
                    New version
                </Button>
                <Button
                    onClick={() => {
                        itemsUpdate([]);
                        deletedSet(!deleted);
                    }}
                    size="small"
                    variant="secondary"
                >
                    {deleted ? "Show again" : "Delete"}
                </Button>
            </div>
        </Stage>
    );
}

export function WidgetScriptsBlueprintPage() {
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="A widget may carry code that runs on this device, on a thread of its own, while its card is on screen. It keeps the server's card or makes the whole card itself. A build without the widget core shows snapshots alone."
            title="Widget scripts"
            width={1400}
        >
            <FullScreenSpecimen
                detail="A snapshot; a snapshot whose code relabels its button and answers it; code alone, a counter with a ticking timer, drawn in two places by one script."
                label="The three shapes"
                number="01"
                screen="01-shapes-640x1060"
                window={{ width: 640, height: 1060 }}
            >
                <Modes />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A card that hides its log in the sidebar: one script draws both, the sidebar's without the log. With the log removed both draw the same card."
                label="Its own card in the sidebar"
                number="02"
                screen="02-sidebar-640x620"
                window={{ width: 640, height: 620 }}
            >
                <Stage>
                    <WidgetCard scripts={sidebars} testId="hides" widget={widgetSidebarHides} />
                    <div style={{ display: "flex", flexDirection: "column", width: 280 }}>
                        <WidgetCard
                            placement="sidebar"
                            scripts={sidebars}
                            testId="hides-sidebar"
                            widget={widgetSidebarHides}
                        />
                    </div>
                </Stage>
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Code that fails keeps the last thing drawn: its own card, or the snapshot. Code alone that never draws says the card cannot be shown."
                label="Failures"
                number="03"
                screen="03-failures-640x620"
                window={{ width: 640, height: 620 }}
            >
                <Stage>
                    <WidgetCard
                        scripts={failures}
                        testId="fails-on-tap"
                        widget={widgetFailsOnTap}
                    />
                    <WidgetCard
                        scripts={failures}
                        testId="snapshot-fails"
                        widget={widgetSnapshotFails}
                    />
                    <WidgetCard scripts={failures} testId="never-draws" widget={widgetNeverDraws} />
                </Stage>
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
