import type {
    ConversationGenUiDocument,
    HappyAgentWidget,
    HappyAgentWidgetId,
    HappyAgentWidgetScriptSource,
} from "happy-desktop-state";
import documentsJson from "./widgetExamples/documents.json";
import focusCode from "./widgetExamples/focus.py?raw";
import releaseCode from "./widgetExamples/release.py?raw";
import releaseTree from "./widgetExamples/release.json?raw";

/*
 * The example widgets every app shows (`widgetExamples/`): each its authoring
 * tree, its code, or both, with the documents the server compiles from it.
 */

interface Compiled {
    readonly render: ConversationGenUiDocument;
    readonly sidebar?: ConversationGenUiDocument;
}
const documents = documentsJson as unknown as Readonly<
    Record<"release" | "deploys" | "flight" | "flightTitled", Compiled>
>;

const drawn = ({ render, sidebar }: Compiled) => ({
    render,
    ...(sidebar ? { renders: { sidebar } } : {}),
});

const script = (code: string, ui?: string): HappyAgentWidgetScriptSource => ({
    code,
    ...(ui === undefined ? {} : { ui }),
});

/** The hashes of what the Blueprint's server holds. */
const preamble = String(import.meta.env.HAPPY_WIDGET_PREAMBLE);
const pageStyle = String(import.meta.env.HAPPY_WIDGET_PAGE_STYLE);
const flightPage = {
    file: "media/0",
    digest: String(import.meta.env.HAPPY_WIDGET_FLIGHT_PAGE),
};

const widget = (
    id: string,
    name: string,
    parts: Pick<HappyAgentWidget, "render" | "renders" | "script"> & {
        readonly description?: string;
        readonly pages?: HappyAgentWidget["pages"];
    },
    version = "1",
): HappyAgentWidget => ({
    id: id as HappyAgentWidgetId,
    name,
    description: "",
    images: [],
    pages: [],
    preamble,
    pageStyle,
    version,
    ownerAgentId: "blueprint",
    createdByUserId: null,
    createdAt: 0,
    updatedAt: 0,
    ...parts,
});

/** A snapshot with code: its card stands until the code draws over it. */
export const widgetRelease = widget("release", "Release 2026.12.6", {
    ...drawn(documents.release),
    script: script(releaseCode, releaseTree),
});
/** Code alone, with a timer. */
export const widgetFocus = (version: string): HappyAgentWidget =>
    widget("focus", "Focus", { script: script(focusCode) }, version);
/** A snapshot, with its chart hidden in the sidebar. */
export const widgetDeploys = widget("deploys", "Deploys", drawn(documents.deploys));
/** A web page alone in its card, and the same page beside a title in a lower box. */
export const widgetFlight = widget("flight", "Flight", {
    ...drawn(documents.flight),
    pages: [flightPage],
});
export const widgetFlightTitled = widget("flight-titled", "Trip", {
    ...drawn(documents.flightTitled),
    pages: [flightPage],
});

/** Draws, and then fails when tapped: what it drew last stands. */
const failsOnTapCode = `value = Stat(label="Taps before it fails", value="0")

def fail() -> None:
    value.value = "1"
    raise ValueError("this handler always fails")

def main() -> Component:
    return Card(children=[value, Button(label="Fail", on_tap=fail)])
`;

export const widgetFailsOnTap = widget("fails-on-tap", "Fails when tapped", {
    script: script(failsOnTapCode),
});
export const widgetNeverDraws = widget("never-draws", "Never draws", {
    script: script("while True: pass"),
});
export const widgetSnapshotFails = widget("snapshot-fails", "Snapshot, and code that fails", {
    ...drawn(documents.release),
    script: script("undefined_name", releaseTree),
});
