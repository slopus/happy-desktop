// Writes documents.json: the example widgets' cards as the server compiles them, by the
// widget core itself. Run it after changing one: node dev/widgetExamples/compile.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { widgetCoreBuilt, widgetPreambleFile } from "../../vite/widgetCorePlugin.ts";

const { default: load, WebWidget } = await import(resolve(widgetCoreBuilt, "happy_widget_core.js"));
await load({ module_or_path: readFileSync(resolve(widgetCoreBuilt, "happy_widget_core_bg.wasm")) });
const preamble = readFileSync(widgetPreambleFile, "utf8");
const files = JSON.stringify({ "flight.html": { file: "media/0", mimeType: "text/html" } });
const documents = {};
for (const name of ["release", "deploys", "flight", "flightTitled"]) {
    const root = JSON.parse(readFileSync(resolve(import.meta.dirname, `${name}.json`), "utf8"));
    const ui = JSON.stringify(root);
    const widget = new WebWidget(preamble, "", ui, files, 0);
    const render = JSON.parse(widget.render());
    const sidebar = widget.sidebar();
    documents[name] = sidebar ? { render, sidebar: JSON.parse(sidebar) } : { render };
}
writeFileSync(
    resolve(import.meta.dirname, "documents.json"),
    `${JSON.stringify(documents, null, 4)}\n`,
);
