import type {
    ConversationGenUiDocument,
    HappyAgentWidget,
    HappyAgentWidgetId,
    HappyAgentWidgetScriptSource,
} from "happy-desktop-state";

type Element = ConversationGenUiDocument["elements"][string];

/** The authoring tree the server would keep for the Deploys widget. */
const deploysTree = {
    type: "card",
    title: "Deploys",
    children: [
        { type: "stat", id: "count", label: "Today", value: "4" },
        { type: "text", id: "last", text: "Last one at 09:12", variant: "caption" },
        {
            type: "button",
            id: "log",
            label: "Copy the count",
            action: { type: "copy", text: "4" },
        },
    ],
};

/** That tree compiled, as the server sends it in `render`. */
const deploysDocument: ConversationGenUiDocument = {
    genuiRender: 1,
    compiler: "1.1.0",
    root: "n4",
    elements: {
        n4: {
            type: "box",
            props: { role: "card", gap: "blocks" },
            children: ["n4.header", "count", "last", "log"],
        },
        "n4.header": {
            type: "box",
            props: {
                role: "header",
                direction: "row",
                gap: "inline",
                align: "start",
                justify: "between",
            },
            children: ["n4.title"],
        },
        "n4.title": { type: "text", props: { spans: [{ text: "Deploys" }], role: "title" } },
        count: {
            type: "box",
            props: { gap: "related" },
            children: ["count.label", "count.line"],
        },
        "count.label": { type: "text", props: { spans: [{ text: "Today" }], role: "label" } },
        "count.line": {
            type: "box",
            props: { direction: "row", gap: "inline", align: "baseline", wrap: true },
            children: ["count.value"],
        },
        "count.value": {
            type: "text",
            props: { spans: [{ text: "4" }], role: "value", fixed: true },
        },
        last: { type: "text", props: { spans: [{ text: "Last one at 09:12" }], role: "note" } },
        log: {
            type: "button",
            props: {
                label: "Copy the count",
                action: { type: "copy", text: "4" },
                variant: "secondary",
            },
        },
    } satisfies Record<string, Element>,
};

const deploysCode = `count = 4
value = ui.get("count", Stat)
last = ui.get("last", Text)

def log() -> None:
    global count
    count += 1
    value.value = str(count)
    last.text = "Logged on this device"

button = ui.get("log", Button)
button.label = "Log a deploy"
button.action = None
button.on_tap = log
`;

/** The authoring tree of a card that hides its log in the sidebar. */
const releasesTree = {
    type: "card",
    title: "Releases",
    children: [
        { type: "stat", id: "count", label: "This week", value: "2" },
        {
            type: "text",
            id: "log",
            text: "Tuesday: preview 3. Thursday: preview 4.",
            variant: "caption",
            in: { sidebar: { hidden: true } },
        },
        { type: "button", id: "add", label: "Add a release", action: { type: "copy", text: "2" } },
        {
            type: "button",
            id: "clear",
            label: "Remove the log",
            variant: "plain",
            action: { type: "copy", text: "log" },
        },
    ],
};

/** That tree compiled for a place, as the server sends it in `render` and `renders.sidebar`. */
const releasesDocument = (children: string[]): ConversationGenUiDocument => ({
    genuiRender: 1,
    compiler: "1.1.0",
    root: "n5",
    elements: {
        n5: { type: "box", props: { role: "card", gap: "blocks" }, children },
        "n5.header": {
            type: "box",
            props: {
                role: "header",
                direction: "row",
                gap: "inline",
                align: "start",
                justify: "between",
            },
            children: ["n5.title"],
        },
        "n5.title": { type: "text", props: { spans: [{ text: "Releases" }], role: "title" } },
        count: { type: "box", props: { gap: "related" }, children: ["count.label", "count.line"] },
        "count.label": { type: "text", props: { spans: [{ text: "This week" }], role: "label" } },
        "count.line": {
            type: "box",
            props: { direction: "row", gap: "inline", align: "baseline", wrap: true },
            children: ["count.value"],
        },
        "count.value": {
            type: "text",
            props: { spans: [{ text: "2" }], role: "value", fixed: true },
        },
        log: {
            type: "text",
            props: { spans: [{ text: "Tuesday: preview 3. Thursday: preview 4." }], role: "note" },
        },
        add: {
            type: "button",
            props: {
                label: "Add a release",
                action: { type: "copy", text: "2" },
                variant: "secondary",
            },
        },
        clear: {
            type: "button",
            props: {
                label: "Remove the log",
                action: { type: "copy", text: "log" },
                variant: "plain",
            },
        },
    } satisfies Record<string, Element>,
});

/** Without the log the card is the same in the sidebar as everywhere else. */
const releasesCode = `count = 2
value = ui.get("count", Stat)
log = ui.get("log", Text)

def add() -> None:
    global count
    count += 1
    value.value = str(count)
    log.text = "Added on this device: " + str(count - 2)

def clear() -> None:
    root = ui.root
    if isinstance(root, Card):
        root.children = [child for child in root.children if child.id != "log"]

for id, run in [("add", add), ("clear", clear)]:
    button = ui.get(id, Button)
    button.action = None
    button.on_tap = run
`;

const counterCode = `taps = 0
seconds = 0
tapped = Stat(label="Taps", value="0")
running = Stat(label="Seconds", value="0")

def add() -> None:
    global taps
    taps += 1
    tapped.value = str(taps)

def step() -> None:
    global seconds
    seconds += 1
    running.value = str(seconds)

def main() -> Component:
    ui.every(1, step)
    return Card(title="Counter", children=[
        Row(children=[tapped, running]),
        Button(label="Add", on_tap=add),
    ])
`;

/** Draws, and then fails when tapped: what it drew last stands. */
const failsOnTapCode = `value = Stat(label="Taps before it fails", value="0")

def fail() -> None:
    value.value = "1"
    raise ValueError("this handler always fails")

def main() -> Component:
    return Card(children=[value, Button(label="Fail", on_tap=fail)])
`;

const script = (code: string, ui?: object): HappyAgentWidgetScriptSource => ({
    code,
    ...(ui ? { ui: JSON.stringify(ui) } : {}),
    images: new Map(),
});

/** The hash of the preamble the Blueprint's server holds; empty when it holds none. */
const preamble = String(import.meta.env.HAPPY_WIDGET_PREAMBLE ?? "");

const widget = (
    id: string,
    name: string,
    parts: Pick<HappyAgentWidget, "render" | "renders" | "script">,
    version = "1",
): HappyAgentWidget => ({
    id: id as HappyAgentWidgetId,
    name,
    description: "",
    images: [],
    ...(preamble ? { preamble } : {}),
    version,
    ownerAgentId: "blueprint",
    createdByUserId: null,
    createdAt: 0,
    updatedAt: 0,
    ...parts,
});

export const widgetSnapshot = widget("snapshot", "Snapshot", { render: deploysDocument });
export const widgetSnapshotAndCode = widget("snapshot-and-code", "Snapshot and code", {
    render: deploysDocument,
    script: script(deploysCode, deploysTree),
});
export const widgetCode = (version: string): HappyAgentWidget =>
    widget("code", "Code alone", { script: script(counterCode) }, version);
export const widgetSidebarHides = widget("sidebar-hides", "Hides its log in the sidebar", {
    render: releasesDocument(["n5.header", "count", "log", "add", "clear"]),
    renders: { sidebar: releasesDocument(["n5.header", "count", "add", "clear"]) },
    script: script(releasesCode, releasesTree),
});
export const widgetFailsOnTap = widget("fails-on-tap", "Fails when tapped", {
    script: script(failsOnTapCode),
});
export const widgetNeverDraws = widget("never-draws", "Never draws", {
    script: script("while True: pass"),
});
export const widgetSnapshotFails = widget("snapshot-fails", "Snapshot, and code that fails", {
    render: deploysDocument,
    script: script("undefined_name", deploysTree),
});
