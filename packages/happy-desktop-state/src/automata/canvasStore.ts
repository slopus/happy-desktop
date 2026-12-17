import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { HappyAgentAutomatonId } from "./automatonTypes.js";
import {
    happyAgentCanvasEventRead,
    type HappyAgentCanvasApi,
    type HappyAgentCanvasEvent,
    type HappyAgentCanvasRead,
    type HappyAgentCanvasWidgetHead,
} from "./canvasRead.js";
import type {
    HappyAgentCanvasArrow,
    HappyAgentCanvasSnapshot,
    HappyAgentCanvasStore,
    HappyAgentCanvasWidget,
    HappyAgentCanvasWidgetFile,
    HappyAgentCanvasWidgetHtml,
    HappyAgentCanvasWidgetId,
} from "./canvasTypes.js";

const WIDGETS_NONE: readonly HappyAgentCanvasWidget[] = [];
const ARROWS_NONE: readonly HappyAgentCanvasArrow[] = [];
const HTML_NONE: ReadonlyMap<HappyAgentCanvasWidgetId, HappyAgentCanvasWidgetHtml> = new Map();
const FILES_NONE: ReadonlyMap<HappyAgentCanvasWidgetId, HappyAgentCanvasWidgetFile> = new Map();

/** Lets an object URL go, where the platform makes them. */
function urlRevoke(entry: HappyAgentCanvasWidgetFile | undefined): void {
    if (entry?.type === "ready" && typeof URL.revokeObjectURL === "function")
        URL.revokeObjectURL(entry.url);
}
const noop = () => undefined;

/** The widgets read, keeping each held one whose version is unchanged, and the list when all are. */
function widgetsKept(
    held: readonly HappyAgentCanvasWidget[],
    read: readonly HappyAgentCanvasWidget[],
): readonly HappyAgentCanvasWidget[] {
    const byId = new Map(held.map((widget) => [widget.id, widget]));
    const next = read.map((widget) => {
        const known = byId.get(widget.id);
        return known?.version === widget.version ? known : widget;
    });
    return next.length === held.length && next.every((widget, index) => widget === held[index])
        ? held
        : next;
}

/** The arrows read, keeping each held one that is the same in every field. */
function arrowsKept(
    held: readonly HappyAgentCanvasArrow[],
    read: readonly HappyAgentCanvasArrow[],
): readonly HappyAgentCanvasArrow[] {
    const byId = new Map(held.map((arrow) => [arrow.id, arrow]));
    const next = read.map((arrow) => {
        const known = byId.get(arrow.id);
        return known && JSON.stringify(known) === JSON.stringify(arrow) ? known : arrow;
    });
    return next.length === held.length && next.every((arrow, index) => arrow === held[index])
        ? held
        : next;
}

/** `held` with `upserted` replacing or joining by id, in place or at the end, less `removed`. */
function merged<Entry extends { readonly id: string }>(
    held: readonly Entry[],
    upserted: readonly Entry[],
    removed: readonly string[],
): Entry[] {
    const gone = new Set(removed);
    const byId = new Map(upserted.map((entry) => [entry.id, entry]));
    const next = held
        .filter((entry) => !gone.has(entry.id))
        .map((entry) => byId.get(entry.id) ?? entry);
    const present = new Set(next.map((entry) => entry.id));
    for (const entry of upserted)
        if (!present.has(entry.id) && !gone.has(entry.id)) next.push(entry);
    return next;
}

/**
 * One automaton's canvas. Subscribing reads it, then follows
 * `automaton.canvas`: what an event carries whole is applied as it is; a Gen
 * UI or Markdown widget it names by head alone moves at once with what it
 * showed and is read from its own route; and an event this window cannot
 * read, or one after the stream lost its place, reads the canvas again. Each page widget's markup is read
 * from its route whenever its digest changes, and each file widget's bytes
 * likewise, as an object URL.
 */
export function canvasStoreCreate(deps: {
    readonly api: HappyAgentCanvasApi;
    readonly sync: HappyAgentSync;
    readonly automatonId: HappyAgentAutomatonId;
}): HappyAgentCanvasStore & { [Symbol.dispose](): void } {
    const { api, sync, automatonId } = deps;
    const mediaUrl = api.mediaUrl(automatonId);
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentCanvasSnapshot = {
        availability: "unknown",
        widgets: WIDGETS_NONE,
        arrows: ARROWS_NONE,
        version: null,
        loading: true,
        error: null,
        html: HTML_NONE,
        files: FILES_NONE,
    };
    let following: AbortController | undefined;
    let disposed = false;
    let reading = false;
    let readAgain = false;
    // Whether the canvas was read whole; its version stays `null` until it first changes.
    let read = false;
    // Each widget read from its own route, by the version its event named.
    const widgetsPending = new Map<HappyAgentCanvasWidgetId, string>();

    const publish = (next: Partial<HappyAgentCanvasSnapshot>): void => {
        const candidate = { ...snapshot, ...next };
        if (
            (Object.keys(candidate) as (keyof HappyAgentCanvasSnapshot)[]).every(
                (key) => candidate[key] === snapshot[key],
            )
        )
            return;
        snapshot = candidate;
        for (const listener of listeners) listener();
    };

    /** Reads every page widget whose markup is missing or for another digest. */
    const htmlFollow = (signal: AbortSignal): void => {
        let html = snapshot.html;
        const wanted = new Set<HappyAgentCanvasWidgetId>();
        for (const widget of snapshot.widgets) {
            if (widget.content.kind !== "html") continue;
            wanted.add(widget.id);
            const digest = widget.content.digest;
            if (html.get(widget.id)?.digest === digest) continue;
            const next = new Map(html);
            next.set(widget.id, { type: "loading", digest });
            html = next;
            void api.html(automatonId, widget.id, signal).then(
                (text) => {
                    if (signal.aborted || snapshot.html.get(widget.id)?.digest !== digest) return;
                    publish({
                        html: new Map(snapshot.html).set(widget.id, {
                            type: "ready",
                            digest,
                            html: text,
                        }),
                    });
                },
                (error: unknown) => {
                    if (signal.aborted || snapshot.html.get(widget.id)?.digest !== digest) return;
                    publish({
                        html: new Map(snapshot.html).set(widget.id, {
                            type: "error",
                            digest,
                            error: happyAgentUserError(error),
                        }),
                    });
                },
            );
        }
        // A widget that is gone, or no longer a page, lets its markup go.
        if ([...html.keys()].some((id) => !wanted.has(id)))
            html = new Map([...html].filter(([id]) => wanted.has(id)));
        publish({ html });
    };

    /** Reads every file widget whose bytes are missing or for another digest. */
    const filesFollow = (signal: AbortSignal): void => {
        let files = snapshot.files;
        const wanted = new Set<HappyAgentCanvasWidgetId>();
        for (const widget of snapshot.widgets) {
            const content = widget.content;
            if (content.kind !== "file") continue;
            wanted.add(widget.id);
            const digest = content.digest;
            const held = files.get(widget.id);
            if (held?.digest === digest) continue;
            urlRevoke(held);
            files = new Map(files).set(widget.id, { type: "loading", digest });
            void api.file(automatonId, widget.id, content.mediaType, signal).then(
                (blob) => {
                    if (signal.aborted || snapshot.files.get(widget.id)?.digest !== digest) return;
                    if (typeof URL.createObjectURL !== "function") return;
                    publish({
                        files: new Map(snapshot.files).set(widget.id, {
                            type: "ready",
                            digest,
                            url: URL.createObjectURL(blob),
                        }),
                    });
                },
                (error: unknown) => {
                    if (signal.aborted || snapshot.files.get(widget.id)?.digest !== digest) return;
                    publish({
                        files: new Map(snapshot.files).set(widget.id, {
                            type: "error",
                            digest,
                            error: happyAgentUserError(error),
                        }),
                    });
                },
            );
        }
        if ([...files.keys()].some((id) => !wanted.has(id))) {
            for (const [id, entry] of files) if (!wanted.has(id)) urlRevoke(entry);
            files = new Map([...files].filter(([id]) => wanted.has(id)));
        }
        publish({ files });
    };

    const adopt = (read: HappyAgentCanvasRead, signal: AbortSignal): void => {
        publish({
            availability: "available",
            widgets: widgetsKept(snapshot.widgets, read.widgets),
            arrows: arrowsKept(snapshot.arrows, read.arrows),
            version: read.version,
            loading: false,
            error: null,
        });
        htmlFollow(signal);
        filesFollow(signal);
    };

    const canvasRead = async (signal: AbortSignal): Promise<void> => {
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        try {
            const canvas = await happyAgentSyncRead(
                signal,
                () => api.read(automatonId, signal),
                (error) => publish({ error: happyAgentUserError(error), loading: false }),
            );
            if (signal.aborted) return;
            if (canvas === null) {
                publish({
                    availability: "unsupported",
                    widgets: WIDGETS_NONE,
                    arrows: ARROWS_NONE,
                    loading: false,
                });
                return;
            }
            read = true;
            // The canvas read whole supersedes every widget read before it.
            widgetsPending.clear();
            adopt(canvas, signal);
        } finally {
            reading = false;
            if (readAgain && !signal.aborted) {
                readAgain = false;
                void canvasRead(signal).catch(noop);
            }
        }
    };

    /** Reads one widget an event named by head, and puts it in its place. */
    const widgetRead = (head: HappyAgentCanvasWidgetHead, signal: AbortSignal): void => {
        widgetsPending.set(head.id, head.version);
        const current = () => !signal.aborted && widgetsPending.get(head.id) === head.version;
        void api.widget(automatonId, head.id, signal).then(
            (widget) => {
                if (!current()) return;
                widgetsPending.delete(head.id);
                // One gone since is named by the event that removed it.
                if (widget === null) return;
                adopt(
                    {
                        widgets: merged(snapshot.widgets, [widget], []),
                        arrows: snapshot.arrows,
                        version: snapshot.version,
                    },
                    signal,
                );
            },
            () => {
                if (!current()) return;
                widgetsPending.delete(head.id);
                void canvasRead(signal).catch(noop);
            },
        );
    };

    const eventApply = (event: HappyAgentCanvasEvent, signal: AbortSignal): void => {
        if (event.automatonId !== automatonId || event.version === snapshot.version) return;
        // An event this window cannot read, or a change to a canvas never read: read it whole.
        if (event.upserted === null || !read || reading) {
            void canvasRead(signal).catch(noop);
            return;
        }
        for (const id of event.removed.widgets) widgetsPending.delete(id);
        const held = new Map(snapshot.widgets.map((widget) => [widget.id, widget]));
        // A widget named by head keeps what it showed, in its new place, until it is read.
        // One that changed kind stays as it was until then.
        const moved = event.upserted.partial.flatMap((head) => {
            const known = held.get(head.id);
            if (known?.version === head.version) return [];
            widgetRead(head, signal);
            if (!known || known.content.kind !== head.kind) return [];
            const { kind: _kind, version: _version, ...place } = head;
            return [{ ...known, ...place }];
        });
        adopt(
            {
                widgets: merged(
                    snapshot.widgets,
                    [...event.upserted.widgets, ...moved],
                    event.removed.widgets,
                ),
                arrows: merged(snapshot.arrows, event.upserted.arrows, event.removed.arrows),
                version: event.version,
            },
            signal,
        );
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: ["automaton.canvas"] })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                void canvasRead(signal).catch(noop);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) void canvasRead(signal).catch(noop);
                dropped = false;
            } else if (update.kind === "event") {
                const event = update.event as { readonly type: string; readonly payload: unknown };
                if (event.type !== "automaton.canvas") continue;
                const canvasEvent = happyAgentCanvasEventRead(event.payload, mediaUrl);
                if (canvasEvent) eventApply(canvasEvent, signal);
            }
        }
    };

    return {
        automatonId,
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
                reading = false;
                readAgain = false;
                widgetsPending.clear();
                // Markup read for a digest stays; a read cut short reads again.
                publish({
                    html: new Map(
                        [...snapshot.html].filter(([, entry]) => entry.type !== "loading"),
                    ),
                    files: new Map(
                        [...snapshot.files].filter(([, entry]) => entry.type !== "loading"),
                    ),
                });
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            for (const entry of snapshot.files.values()) urlRevoke(entry);
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
