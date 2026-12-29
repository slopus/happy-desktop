import { happyAgentGenUiRenderRead } from "../activities/activityRead.js";
import type { WidgetScriptReply, WidgetScriptRequest } from "./widgetScriptProtocol.js";
import type {
    HappyAgentWidget,
    HappyAgentWidgetCore,
    HappyAgentWidgetId,
    HappyAgentWidgetScript,
    HappyAgentWidgetScriptPlace,
    HappyAgentWidgetScriptSnapshot,
} from "./widgetTypes.js";

/** How long a Worker may take to load its code and the interpreter. */
const LOAD_LIMIT_MS = 15_000;
/** How long one start, tap or timer may take; the core itself stops a script after 250 ms. */
const ANSWER_LIMIT_MS = 2_000;
/**
 * How much longer a Worker over its limit is given before it is ended. A page
 * that was itself busy or asleep finds both its timer and the answer waiting,
 * and this lets the answer be read first.
 */
const ANSWER_GRACE_MS = 250;
/**
 * How long a script no place draws any more is kept, paused. A transcript
 * unmounts rows as it scrolls and a page is left and returned to, and the
 * script's state should outlast that.
 */
const UNPLACED_KEEP_MS = 60_000;

/** What a script last drew, for the sidebar and for every other place. */
type WidgetScriptDrawn = Pick<HappyAgentWidgetScriptSnapshot, "render" | "sidebar">;

const DRAWN_NONE: WidgetScriptDrawn = { render: null, sidebar: null };

interface WidgetScriptRun extends HappyAgentWidgetScript {
    pageHiddenUpdate(): void;
    close(): void;
}

function widgetScriptRunCreate(
    widget: HappyAgentWidget & { readonly script: NonNullable<HappyAgentWidget["script"]> },
    core: (() => Promise<HappyAgentWidgetCore | undefined>) | undefined,
    /** What the version before this one last drew, until this one draws. */
    previous: WidgetScriptDrawn | undefined,
): WidgetScriptRun {
    const { script } = widget;
    const listeners = new Set<() => void>();
    /** Every place that draws the widget, and whether it is on screen there. */
    const places = new Map<HappyAgentWidgetScriptPlace, boolean>();
    let snapshot: HappyAgentWidgetScriptSnapshot = {
        ...(previous ?? DRAWN_NONE),
        running: false,
        error: null,
    };
    let phase: "idle" | "loading" | "running" | "ended" = "idle";
    let worker: Worker | undefined;
    let paused = false;
    /** Entries the Worker has not answered yet, and the limit the next answer is held to. */
    let awaiting = 0;
    let limit: ReturnType<typeof setTimeout> | undefined;
    let unplaced: ReturnType<typeof setTimeout> | undefined;

    const publish = (next: Partial<HappyAgentWidgetScriptSnapshot>): void => {
        snapshot = { ...snapshot, ...next };
        for (const listener of listeners) listener();
    };

    const workerEnd = (): void => {
        clearTimeout(limit);
        limit = undefined;
        awaiting = 0;
        if (!worker) return;
        worker.onmessage = null;
        worker.onerror = null;
        worker.onmessageerror = null;
        worker.terminate();
        worker = undefined;
    };

    /** The script cannot go on: what it last drew stands, and its buttons no longer answer. */
    const end = (error: string): void => {
        if (phase === "ended") return;
        // Only what this version drew stands; a version that never drew leaves nothing.
        const drew = phase === "running" && snapshot.running;
        phase = "ended";
        workerEnd();
        console.warn(`The script of the widget "${widget.name}" ended: ${error}`);
        publish({ running: false, error, ...(drew ? {} : DRAWN_NONE) });
    };

    const limitSet = (ms: number, what: string): void => {
        clearTimeout(limit);
        limit = setTimeout(() => {
            limit = setTimeout(
                () => end(`The widget's script ${what} within ${String(ms / 1000)} seconds.`),
                ANSWER_GRACE_MS,
            );
        }, ms);
    };
    /** Holds the Worker to its next answer, or to nothing while it owes none. */
    const limitNext = (): void => {
        if (awaiting > 0) limitSet(ANSWER_LIMIT_MS, "did not answer");
        else {
            clearTimeout(limit);
            limit = undefined;
        }
    };

    const answered = (reply: WidgetScriptReply): void => {
        if (reply.type === "ready") {
            limitNext();
            return;
        }
        if (reply.type === "working") {
            awaiting += 1;
            limitNext();
            return;
        }
        awaiting = Math.max(0, awaiting - 1);
        if (reply.error !== undefined) {
            if (reply.ended === true) {
                end(reply.error);
                return;
            }
            limitNext();
            console.warn(`The script of the widget "${widget.name}" failed: ${reply.error}`);
            publish({ error: reply.error });
            return;
        }
        limitNext();
        if (reply.render === undefined) {
            if (snapshot.error !== null) publish({ error: null });
            return;
        }
        const render = happyAgentGenUiRenderRead(JSON.parse(reply.render));
        if (!render) end("The widget's script drew something this app cannot read.");
        else {
            // One this window cannot read leaves the sidebar the whole card.
            const sidebar =
                reply.sidebar === undefined
                    ? undefined
                    : happyAgentGenUiRenderRead(JSON.parse(reply.sidebar));
            publish({ render, sidebar: sidebar ?? null, running: true, error: null });
        }
    };

    const send = (request: WidgetScriptRequest): void => worker?.postMessage(request);

    /** Whether some place shows the widget on a page that is itself shown. */
    const active = (): boolean =>
        [...places.values()].includes(true) &&
        !(typeof document !== "undefined" && document.hidden);

    const start = async (): Promise<void> => {
        phase = "loading";
        let loaded: HappyAgentWidgetCore | undefined;
        try {
            loaded = await core?.();
        } catch (error) {
            end(`The widget core did not load: ${String(error)}`);
            return;
        }
        if (phase !== "loading") return;
        if (!loaded || typeof Worker === "undefined") {
            end("This app was built without the widget core, which runs widgets' scripts.");
            return;
        }
        // Gone from the screen while the core loaded: it starts when it is back.
        if (!active()) {
            phase = "idle";
            return;
        }
        phase = "running";
        paused = false;
        worker = new Worker(new URL("./widgetScriptWorker.ts", import.meta.url), {
            type: "module",
            name: "widget-script",
        });
        worker.onmessage = (event: MessageEvent<WidgetScriptReply>) => answered(event.data);
        worker.onerror = (event) => {
            event.preventDefault();
            end(event.message || "The widget's Worker stopped.");
        };
        worker.onmessageerror = () => end("The widget's Worker sent something unreadable.");
        awaiting = 1;
        limitSet(LOAD_LIMIT_MS, "did not load");
        const { ui, images } = script;
        send({
            type: "start",
            glueUrl: loaded.glueUrl,
            module: loaded.module,
            code: script.code,
            ...(ui === undefined ? {} : { ui }),
            ...(images.size === 0 ? {} : { images: JSON.stringify(Object.fromEntries(images)) }),
        });
    };

    /** Starts, pauses or resumes the script as the places that show it come and go. */
    const activeUpdate = (): void => {
        const shown = active();
        if (phase === "idle" && shown) void start();
        else if (phase === "running" && paused === shown) {
            paused = !shown;
            send({ type: "paused", paused });
        }
    };

    /** Nobody draws it any more: its thread ends, and it starts anew when next on screen. */
    const rest = (): void => {
        phase = "idle";
        workerEnd();
        publish({ running: false, error: null });
    };

    const close = (): void => {
        phase = "ended";
        clearTimeout(unplaced);
        workerEnd();
        if (snapshot.running) publish({ running: false });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        tap(handler) {
            if (phase !== "running" || !snapshot.running) return;
            awaiting += 1;
            // One already held to a limit answers in its own time first.
            if (awaiting === 1) limitNext();
            send({ type: "tap", handler });
        },
        placeAdd() {
            clearTimeout(unplaced);
            const place: HappyAgentWidgetScriptPlace = {
                shownUpdate(shown) {
                    if (!places.has(place) || places.get(place) === shown) return;
                    places.set(place, shown);
                    activeUpdate();
                },
                remove() {
                    if (!places.delete(place)) return;
                    activeUpdate();
                    if (places.size > 0) return;
                    clearTimeout(unplaced);
                    unplaced = setTimeout(rest, UNPLACED_KEEP_MS);
                },
            };
            places.set(place, false);
            return place;
        },
        pageHiddenUpdate: activeUpdate,
        close,
    };
}

/** The scripts of one server's widgets: one per widget and version, whatever number of places draw it. */
export interface HappyAgentWidgetScripts {
    /** The widget's script, made on first ask and started when first on screen. Never publishes. */
    script(widget: HappyAgentWidget): HappyAgentWidgetScript | undefined;
    /** Closes the scripts of widgets that are gone or have another version. */
    widgetsUpdate(items: ReadonlyMap<HappyAgentWidgetId, HappyAgentWidget>): void;
    [Symbol.dispose](): void;
}

export function happyAgentWidgetScriptsCreate(deps: {
    /**
     * Loads the interpreter, the same for every script. Absent, or answering
     * undefined, in a build without it: a widget's snapshot then stands.
     */
    readonly core?: () => Promise<HappyAgentWidgetCore | undefined>;
}): HappyAgentWidgetScripts {
    const runs = new Map<
        string,
        { readonly widget: HappyAgentWidget; readonly run: WidgetScriptRun }
    >();
    /** What a widget whose version changed last drew, for its next version to stand on. */
    const drawn = new Map<HappyAgentWidgetId, WidgetScriptDrawn>();
    let disposed = false;

    const pageHiddenUpdate = (): void => {
        for (const { run } of runs.values()) run.pageHiddenUpdate();
    };
    const drop = (key: string): void => {
        runs.get(key)?.run.close();
        runs.delete(key);
        if (runs.size === 0 && typeof document !== "undefined")
            document.removeEventListener("visibilitychange", pageHiddenUpdate);
    };

    return {
        script(widget) {
            const { script } = widget;
            if (!script || disposed) return undefined;
            const key = `${widget.id} ${widget.version}`;
            const held = runs.get(key);
            if (held) return held.run;
            if (runs.size === 0 && typeof document !== "undefined")
                document.addEventListener("visibilitychange", pageHiddenUpdate);
            const run = widgetScriptRunCreate(
                { ...widget, script },
                deps.core,
                widget.render ? undefined : drawn.get(widget.id),
            );
            drawn.delete(widget.id);
            runs.set(key, { widget, run });
            return run;
        },
        widgetsUpdate(items) {
            for (const [key, { widget, run }] of runs) {
                const now = items.get(widget.id);
                if (now?.version === widget.version) continue;
                const { render, sidebar } = run.get();
                if (now?.script && !now.render && render) drawn.set(widget.id, { render, sidebar });
                drop(key);
            }
            for (const id of drawn.keys()) if (!items.has(id)) drawn.delete(id);
        },
        [Symbol.dispose]() {
            disposed = true;
            for (const key of runs.keys()) drop(key);
            drawn.clear();
        },
    };
}
