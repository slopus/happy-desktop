import { happyAgentGenUiRenderRead } from "../activities/activityRead.js";
import { hashedTextsCreate } from "./hashedDownloads.js";
import type { WidgetScriptReply, WidgetScriptRequest } from "./widgetScriptProtocol.js";
import type {
    HappyAgentWidget,
    HappyAgentWidgetCore,
    HappyAgentWidgetId,
    HappyAgentWidgetPreamblePersistence,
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
    /** The preamble the widget names now, for the script's next start. */
    preambleUpdate(preamble: string | undefined): void;
    close(): void;
}

function widgetScriptRunCreate(
    widget: HappyAgentWidget & { readonly script: NonNullable<HappyAgentWidget["script"]> },
    core: (() => Promise<HappyAgentWidgetCore>) | undefined,
    /** What the version before this one last drew, until this one draws. */
    previous: WidgetScriptDrawn | undefined,
    /** The preamble with this hash, once it comes. */
    preambleLoad: (hash: string, signal: AbortSignal, gone: () => Promise<void>) => Promise<string>,
    /** Reads the widget again, whose preamble the server no longer serves. */
    reread: () => Promise<void>,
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
    let phase: "idle" | "loading" | "running" | "ended" | "closed" = "idle";
    /** Whether this version has drawn: what it drew then stands through any error. */
    let drew = false;
    let { preamble } = widget;
    /** Ends the start that still loads. */
    let loading: AbortController | undefined;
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
        if (phase === "ended" || phase === "closed") return;
        phase = "ended";
        workerEnd();
        console.warn(`The script of the widget "${widget.name}" ended: ${error}`);
        // Only what this version drew stands; a version that never drew leaves nothing.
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
            drew = true;
            publish({ render, sidebar: sidebar ?? null, running: true, error: null });
        }
    };

    const send = (request: WidgetScriptRequest): void => worker?.postMessage(request);

    /** Whether some place shows the widget on a page that is itself shown. */
    const active = (): boolean =>
        [...places.values()].includes(true) &&
        !(typeof document !== "undefined" && document.hidden);

    const start = async (): Promise<void> => {
        if (preamble === undefined) {
            end("The server names no preamble, which every script runs after.");
            return;
        }
        phase = "loading";
        loading = new AbortController();
        const { signal } = loading;
        let loaded: HappyAgentWidgetCore | undefined;
        try {
            loaded = await core?.();
        } catch (error) {
            if (!signal.aborted) end(`The widget core did not load: ${String(error)}`);
            return;
        }
        if (signal.aborted) return;
        if (!loaded || typeof Worker === "undefined") {
            end("This window has no widget core or no Workers, which run widgets' scripts.");
            return;
        }
        let preambleText: string;
        try {
            // Until it comes the snapshot stands, or the placeholder of a widget that is code alone.
            preambleText = await preambleLoad(preamble, signal, reread);
        } catch {
            // Only given up when this start is.
            return;
        }
        if (signal.aborted) return;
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
        const { ui, files } = script;
        send({
            type: "start",
            glueUrl: loaded.glueUrl,
            module: loaded.module,
            preamble: preambleText,
            code: script.code,
            ...(ui === undefined ? {} : { ui }),
            ...(files === undefined ? {} : { files }),
        });
    };

    /** Gone from the screen, or another preamble named, while it loaded: it starts anew. */
    const loadingStop = (): void => {
        phase = "idle";
        loading?.abort();
    };

    /** Starts, pauses or resumes the script as the places that show it come and go. */
    const activeUpdate = (): void => {
        const shown = active();
        if (phase === "idle" && shown) void start();
        else if (phase === "loading" && !shown) loadingStop();
        else if (phase === "running" && paused === shown) {
            paused = !shown;
            send({ type: "paused", paused });
        }
    };

    /** Nobody draws it any more: its thread ends, and it starts anew when next on screen. */
    const rest = (): void => {
        if (phase === "closed") return;
        phase = "idle";
        loading?.abort();
        workerEnd();
        publish({ running: false, error: null });
    };

    const close = (): void => {
        phase = "closed";
        loading?.abort();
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
        preambleUpdate(next) {
            if (next === preamble) return;
            preamble = next;
            // A running script keeps the one it started with: starting it anew loses its state.
            // One that ended has none to lose, and the new preamble may be what it needed.
            if (phase === "loading") loadingStop();
            else if (phase === "ended") phase = "idle";
            activeUpdate();
        },
        close,
    };
}

/** The scripts of one server's widgets: one per widget and version, whatever number of places draw it. */
export interface HappyAgentWidgetScripts {
    /** The widget's script, made on first ask and started when first on screen. Never publishes. */
    script(widget: HappyAgentWidget): HappyAgentWidgetScript | undefined;
    /**
     * Closes the scripts of widgets that are gone or have another version, and
     * tells the others which preamble their widget names now.
     */
    widgetsUpdate(items: ReadonlyMap<HappyAgentWidgetId, HappyAgentWidget>): void;
    [Symbol.dispose](): void;
}

export function happyAgentWidgetScriptsCreate(deps: {
    /**
     * Loads the interpreter, the same for every script. Absent, a widget's
     * snapshot stands.
     */
    readonly core?: () => Promise<HappyAgentWidgetCore>;
    /** Asks the widgets' own server for a preamble; `null` when it serves no such one. */
    readonly preambleRead: (
        hash: string,
        attempt: number,
        signal: AbortSignal,
    ) => Promise<Blob | null>;
    readonly preamblePersistence?: HappyAgentWidgetPreamblePersistence;
    /** Reads a widget again, whose preamble the server no longer serves. */
    readonly widgetReread: (id: HappyAgentWidgetId) => Promise<void>;
}): HappyAgentWidgetScripts {
    const runs = new Map<
        string,
        { readonly widget: HappyAgentWidget; readonly run: WidgetScriptRun }
    >();
    /** What a widget whose version changed last drew, for its next version to stand on. */
    const drawn = new Map<HappyAgentWidgetId, WidgetScriptDrawn>();
    const preambles = hashedTextsCreate({
        what: "The preamble of widgets' scripts",
        ...(deps.preamblePersistence ? { persistence: deps.preamblePersistence } : {}),
    });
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
                (hash, signal, gone) =>
                    preambles.load(hash, {
                        signal,
                        gone,
                        read: (attempt, reading) => deps.preambleRead(hash, attempt, reading),
                    }),
                () => deps.widgetReread(widget.id),
            );
            drawn.delete(widget.id);
            runs.set(key, { widget, run });
            return run;
        },
        widgetsUpdate(items) {
            for (const [key, { widget, run }] of runs) {
                const now = items.get(widget.id);
                if (now?.version === widget.version) {
                    run.preambleUpdate(now.preamble);
                    continue;
                }
                const { render, sidebar } = run.get();
                if (now?.script && !now.render && render) drawn.set(widget.id, { render, sidebar });
                drop(key);
            }
            for (const id of drawn.keys()) if (!items.has(id)) drawn.delete(id);
        },
        [Symbol.dispose]() {
            disposed = true;
            for (const key of runs.keys()) drop(key);
            preambles[Symbol.dispose]();
            drawn.clear();
        },
    };
}
