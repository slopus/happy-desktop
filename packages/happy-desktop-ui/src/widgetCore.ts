import type { HappyAgentWidgetCore } from "happy-desktop-state";

/*
 * The widget core runs a widget's script: an interpreter in WebAssembly and
 * its JavaScript, `happy_widget_core_bg.wasm` and `happy_widget_core.js`.
 * They are built outside this repository and put into `widget-core/` of this
 * package before a build that should run scripts; Git ignores that folder.
 * The globs find nothing in a build without them, which then shows each
 * widget's snapshot. Both files are emitted as they are and loaded on first
 * use only.
 */
const glue = import.meta.glob<string>("../widget-core/happy_widget_core.js", {
    import: "default",
    query: "?url",
});
const wasm = import.meta.glob<string>("../widget-core/happy_widget_core_bg.wasm", {
    import: "default",
    query: "?url",
});

/** An emitted address against the page: a Worker's own base is another. */
const absolute = (url: string) => new URL(url, globalThis.location.href).href;

async function load(): Promise<HappyAgentWidgetCore | undefined> {
    const glueFile = Object.values(glue)[0];
    const wasmFile = Object.values(wasm)[0];
    if (!glueFile || !wasmFile) return undefined;
    const [glueUrl, wasmUrl] = await Promise.all([glueFile(), wasmFile()]);
    const response = await fetch(absolute(wasmUrl));
    if (!response.ok) throw new Error(`The widget core answered ${String(response.status)}.`);
    // Not `compileStreaming`: it refuses a file whose server names another type.
    const module = await WebAssembly.compile(await response.arrayBuffer());
    return { module, glueUrl: absolute(glueUrl) };
}

let pending: Promise<HappyAgentWidgetCore | undefined> | undefined;

/**
 * Loads and compiles the widget core once and hands the same module to every
 * script. Undefined in a build without it. A failed load is tried again when
 * next asked for.
 */
export function happyAgentWidgetCoreLoad(): Promise<HappyAgentWidgetCore | undefined> {
    pending ??= load().catch((error: unknown) => {
        pending = undefined;
        throw error;
    });
    return pending;
}
