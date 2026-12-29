import type { HappyAgentWidgetCore } from "happy-desktop-state";
import glueFile from "../widget-core/happy_widget_core.js?url";
import wasmFile from "../widget-core/happy_widget_core_bg.wasm?url";

/*
 * The widget core runs a widget's script: an interpreter in WebAssembly and
 * its JavaScript. `pnpm widget-core:build` builds both from
 * `packages/happy-widget-core`, and they are committed so that an app build
 * needs no Rust. They are emitted as they are and loaded on first use only.
 */

/** An emitted address against the page: a Worker's own base is another. */
const absolute = (url: string) => new URL(url, globalThis.location.href).href;

async function load(): Promise<HappyAgentWidgetCore> {
    const response = await fetch(absolute(wasmFile));
    if (!response.ok) throw new Error(`The widget core answered ${String(response.status)}.`);
    // Not `compileStreaming`: it refuses a file whose server names another type.
    const module = await WebAssembly.compile(await response.arrayBuffer());
    return { module, glueUrl: absolute(glueFile) };
}

let pending: Promise<HappyAgentWidgetCore> | undefined;

/**
 * Loads and compiles the widget core once and hands the same module to every
 * script. A failed load is tried again when next asked for.
 */
export function happyAgentWidgetCoreLoad(): Promise<HappyAgentWidgetCore> {
    pending ??= load().catch((error: unknown) => {
        pending = undefined;
        throw error;
    });
    return pending;
}
