/**
 * One widget's script, on the widget's own thread. The Worker owns one
 * `WebWidget`, the interpreter of the widget core, and its timers. It reaches
 * no network and no page: it takes taps and answers with render documents.
 * The page ends it by terminating it.
 */
import type { WidgetScriptReply, WidgetScriptRequest } from "./widgetScriptProtocol.js";

/** What this file uses of the core's JavaScript, which is built outside this repository. */
interface WidgetCoreGlue {
    readonly default: (input: { readonly module_or_path: WebAssembly.Module }) => Promise<unknown>;
    readonly WebWidget: new (
        preamble: string,
        code: string,
        ui: string | undefined,
        images: string | undefined,
        now: number,
    ) => WidgetCoreWidget;
}

interface WidgetCoreWidget {
    tap(handler: number, now: number): void;
    tick(now: number): void;
    render(): string | undefined;
    /** Read with each new `render()`; undefined then means the sidebar draws that one. */
    sidebar(): string | undefined;
    due(): number | undefined;
}

interface WidgetScriptScope {
    onmessage: ((event: MessageEvent<WidgetScriptRequest>) => void) | null;
    postMessage(message: WidgetScriptReply): void;
}

const scope = globalThis as unknown as WidgetScriptScope;

/** The longest wait a browser timer holds; a later one is waited for in parts. */
const WAIT_MAX_MS = 2 ** 31 - 1;
/** The least time between two timers, so a script that is always due leaves room for taps. */
const WAIT_MIN_MS = 16;

let widget: WidgetCoreWidget | undefined;
let paused = false;
let due: number | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function schedule(): void {
    clearTimeout(timer);
    if (paused || due === undefined) return;
    const wait = Math.min(Math.max(due - performance.now(), WAIT_MIN_MS), WAIT_MAX_MS);
    timer = setTimeout(() => {
        scope.postMessage({ type: "working" });
        run(() => widget?.tick(performance.now()));
    }, wait);
}

/** Runs one entry of the script and answers for it. */
function run(entry: () => void): void {
    try {
        entry();
        due = widget?.due();
        const render = widget?.render();
        const sidebar = render === undefined ? undefined : widget?.sidebar();
        scope.postMessage({
            type: "answered",
            ...(render === undefined ? {} : { render }),
            ...(sidebar === undefined ? {} : { sidebar }),
        });
    } catch (error) {
        // A failing script stops ticking, so it cannot fail forever; a tap may still run.
        due = undefined;
        scope.postMessage({
            type: "answered",
            error: error instanceof Error ? error.message : String(error),
            ...(widget === undefined || error instanceof WebAssembly.RuntimeError
                ? { ended: true }
                : {}),
        });
    }
    schedule();
}

async function start(request: Extract<WidgetScriptRequest, { type: "start" }>): Promise<void> {
    let glue: WidgetCoreGlue;
    try {
        glue = (await import(/* @vite-ignore */ request.glueUrl)) as WidgetCoreGlue;
        await glue.default({ module_or_path: request.module });
    } catch (error) {
        scope.postMessage({
            type: "answered",
            error: `The widget core did not load: ${error instanceof Error ? error.message : String(error)}`,
            ended: true,
        });
        return;
    }
    scope.postMessage({ type: "ready" });
    run(() => {
        widget = new glue.WebWidget(
            request.preamble,
            request.code,
            request.ui,
            request.images,
            performance.now(),
        );
    });
}

scope.onmessage = (event) => {
    const request = event.data;
    switch (request.type) {
        case "start":
            void start(request);
            return;
        case "tap":
            run(() => widget?.tap(request.handler, performance.now()));
            return;
        case "paused":
            paused = request.paused;
            schedule();
    }
};
