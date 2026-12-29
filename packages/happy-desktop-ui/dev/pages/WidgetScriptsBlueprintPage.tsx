import { useState, type ReactNode } from "react";
import {
    happyAgentWidgetMediaCreate,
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
import {
    happyAgentWidgetFilePersistence,
    happyAgentWidgetPageStylePersistence,
    happyAgentWidgetPreamblePersistence,
} from "../../src/widgetPersistence";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    widgetDeploys,
    widgetFailsOnTap,
    widgetFlight,
    widgetFlightTitled,
    widgetFocus,
    widgetNeverDraws,
    widgetRelease,
    widgetSnapshotFails,
} from "../widgetScriptFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-425";

/** Bytes of the Blueprint's own server, at the address the app reads them from. */
const read = async (path: string, signal?: AbortSignal): Promise<Blob | null> => {
    const response = await fetch(`/v0/widgets/${path}`, signal ? { signal } : {});
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`answered ${String(response.status)}`);
    return response.blob();
};
const scriptsCreate = () =>
    happyAgentWidgetScriptsCreate({
        core: happyAgentWidgetCoreLoad,
        preamblePersistence: happyAgentWidgetPreamblePersistence,
        preambleRead: (hash, attempt, signal) =>
            read(`preambles/${hash}?attempt=${String(attempt)}`, signal),
        widgetReread: () => Promise.resolve(),
    });
const media = happyAgentWidgetMediaCreate({
    api: {
        file: (id, { file, digest }, attempt, signal) =>
            read(`${id}/${file}?digest=${digest}&attempt=${String(attempt)}`, signal),
        pageStyle: (hash, attempt, signal) =>
            read(`page-styles/${hash}?attempt=${String(attempt)}`, signal),
    },
    filePersistence: happyAgentWidgetFilePersistence,
    pageStylePersistence: happyAgentWidgetPageStylePersistence,
    widgetReread: () => Promise.resolve(),
});
/** Each specimen's scripts, owned as a server's widgets store owns its own. */
const examples = scriptsCreate();
const versions = scriptsCreate();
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
            media={media.media(widget)}
            name={widget.name}
            placement={props.placement ?? "page"}
            {...(render ? { render } : {})}
            {...(script ? { script } : {})}
        />
    );
}

function Stage(props: { readonly children: ReactNode; readonly direction?: "row" }) {
    return (
        <div
            style={{
                background: "var(--surface)",
                display: "flex",
                flexDirection: props.direction ?? "column",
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

const EXAMPLES = [widgetRelease, widgetFocus("1"), widgetDeploys, widgetFlight, widgetFlightTitled];

/** Each widget as wide as the Widgets page draws it, and as narrow as the sidebar does. */
function Examples() {
    return (
        <Stage direction="row">
            <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 640 }}>
                {EXAMPLES.map((widget) => (
                    <WidgetCard
                        key={widget.id}
                        scripts={examples}
                        testId={widget.id}
                        widget={widget}
                    />
                ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, width: 256 }}>
                {EXAMPLES.map((widget) => (
                    <WidgetCard
                        key={widget.id}
                        placement="sidebar"
                        scripts={examples}
                        testId={`${widget.id}-sidebar`}
                        widget={widget}
                    />
                ))}
            </div>
        </Stage>
    );
}

/** One widget as its versions replace each other, and as it is deleted. */
function Versions() {
    const [version, versionSet] = useState(1);
    const [deleted, deletedSet] = useState(false);
    const focus = widgetFocus(String(version));
    /** What the store says when its widgets change. */
    const itemsUpdate = (widgets: readonly HappyAgentWidget[]) =>
        versions.widgetsUpdate(new Map(widgets.map((widget) => [widget.id, widget])));
    return (
        <Stage>
            {deleted ? null : <WidgetCard scripts={versions} testId="versions" widget={focus} />}
            <div style={{ display: "flex", gap: 8 }}>
                <Button
                    onClick={() => {
                        itemsUpdate([widgetFocus(String(version + 1))]);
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
            summary="A widget may carry code that runs on this device, on a thread of its own, while its card is on screen, and a web page of its own in a box whose height never changes."
            title="Widget scripts and pages"
            width={1400}
        >
            <FullScreenSpecimen
                detail="A card its code changes; a card made by code alone; a card that hides its chart in the sidebar; a web page alone in its card, to the edges, and one under a title. One script draws both places."
                label="The example widgets"
                number="01"
                screen="01-examples-960x1520"
                window={{ width: 960, height: 1520 }}
            >
                <Examples />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A new version starts its code anew; a deleted widget ends it."
                label="Versions"
                number="02"
                screen="02-versions-640x320"
                window={{ width: 640, height: 320 }}
            >
                <Versions />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Code that fails keeps the last thing drawn: its own card, or the snapshot. Code alone that never draws says the card cannot be shown."
                label="Failures"
                number="03"
                screen="03-failures-640x640"
                window={{ width: 640, height: 640 }}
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
