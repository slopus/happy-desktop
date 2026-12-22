import type {
    HappyAgentGenUiForm,
    HappyAgentGenUiFormAnswers,
} from "../happyAgent/happyAgentGenUiForm.js";
import {
    HAPPY_AGENT_GEN_UI_FORM_EMPTY,
    HAPPY_AGENT_GEN_UI_FORM_RETRY_DELAYS_MS,
    happyAgentGenUiFormFailureText,
    happyAgentGenUiFormRetriable,
    type HappyAgentGenUiFormLocal,
} from "../happyAgent/happyAgentGenUiFormsStore.js";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { UserError } from "../types.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { requestRetriable } from "../utils/requestRetriable.js";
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
import { t } from "happy-desktop-i18n";

const WIDGETS_NONE: readonly HappyAgentCanvasWidget[] = [];
const ARROWS_NONE: readonly HappyAgentCanvasArrow[] = [];
const HTML_NONE: ReadonlyMap<HappyAgentCanvasWidgetId, HappyAgentCanvasWidgetHtml> = new Map();
const FILES_NONE: ReadonlyMap<HappyAgentCanvasWidgetId, HappyAgentCanvasWidgetFile> = new Map();
const DISMISSING_NONE: ReadonlySet<HappyAgentCanvasWidgetId> = new Set();
const FORMS_NONE: ReadonlyMap<HappyAgentCanvasWidgetId, HappyAgentGenUiFormLocal> = new Map();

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
 * likewise, as an object URL. A form widget's answers stay here until sent,
 * once under one id across retries, and what the server answers is shown.
 */
export function canvasStoreCreate(deps: {
    readonly api: HappyAgentCanvasApi;
    readonly sync: HappyAgentSync;
    readonly automatonId: HappyAgentAutomatonId;
    /**
     * Told when one of its routes answers `404`: the automaton may be hidden
     * from the reader now, or only what was asked for gone.
     */
    readonly missing?: () => void;
    readonly now?: () => number;
    readonly wait?: (ms: number) => Promise<void>;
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
        forms: FORMS_NONE,
        widgetError: null,
        dismissing: DISMISSING_NONE,
    };
    // The moves and dismissals sent from here, whose echoes their answers bring.
    const movesSent = new Set<string>();
    // Each widget's latest move, so an older answer does not undo a newer move.
    const movesLatest = new Map<HappyAgentCanvasWidgetId, string>();
    const idCreate = cuid2Create(deps.now ?? Date.now);
    const wait = deps.wait ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
    // Each form's submission id, kept until the server answers it for good.
    const submissionIds = new Map<HappyAgentCanvasWidgetId, string>();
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

    /**
     * Reads what a widget shows, again after each failure that may pass while
     * `failed`, told of it, says it is still wanted. One the server refuses is
     * read again when the canvas is next opened.
     */
    const contentRead = <T>(
        read: () => Promise<T>,
        failed: (error: unknown) => boolean,
        signal: AbortSignal,
    ): Promise<T> =>
        happyAgentSyncRead(signal, read, (error) => {
            const status = error instanceof HappyCloudRequestRefusal ? error.status : undefined;
            if (!failed(error) || !requestRetriable(status)) throw error;
        });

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
            void contentRead(
                () => api.html(automatonId, widget.id, signal),
                (error) => {
                    if (snapshot.html.get(widget.id)?.digest !== digest) return false;
                    publish({
                        html: new Map(snapshot.html).set(widget.id, {
                            type: "error",
                            digest,
                            error: happyAgentUserError(error),
                        }),
                    });
                    return true;
                },
                signal,
            ).then((text) => {
                if (signal.aborted || snapshot.html.get(widget.id)?.digest !== digest) return;
                publish({
                    html: new Map(snapshot.html).set(widget.id, {
                        type: "ready",
                        digest,
                        html: text,
                    }),
                });
            }, noop);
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
            void contentRead(
                () => api.file(automatonId, widget.id, content.mediaType, signal),
                (error) => {
                    if (snapshot.files.get(widget.id)?.digest !== digest) return false;
                    publish({
                        files: new Map(snapshot.files).set(widget.id, {
                            type: "error",
                            digest,
                            error: happyAgentUserError(error),
                        }),
                    });
                    return true;
                },
                signal,
            ).then((blob) => {
                if (signal.aborted || snapshot.files.get(widget.id)?.digest !== digest) return;
                if (typeof URL.createObjectURL !== "function") return;
                publish({
                    files: new Map(snapshot.files).set(widget.id, {
                        type: "ready",
                        digest,
                        url: URL.createObjectURL(blob),
                    }),
                });
            }, noop);
        }
        if ([...files.keys()].some((id) => !wanted.has(id))) {
            for (const [id, entry] of files) if (!wanted.has(id)) urlRevoke(entry);
            files = new Map([...files].filter(([id]) => wanted.has(id)));
        }
        publish({ files });
    };

    const adopt = (read: HappyAgentCanvasRead, signal: AbortSignal | undefined): void => {
        const widgets = widgetsKept(snapshot.widgets, read.widgets);
        // A widget that is gone lets its answers go.
        const present = new Set(widgets.map((widget) => widget.id));
        let forms = snapshot.forms;
        if ([...forms.keys()].some((id) => !present.has(id))) {
            forms = new Map([...forms].filter(([id]) => present.has(id)));
            for (const id of submissionIds.keys()) if (!present.has(id)) submissionIds.delete(id);
        }
        publish({
            availability: "available",
            widgets,
            forms,
            arrows: arrowsKept(snapshot.arrows, read.arrows),
            version: read.version,
            loading: false,
            error: null,
        });
        // Without a subscriber nothing is read; the next one reads what is missing.
        if (!signal) return;
        htmlFollow(signal);
        filesFollow(signal);
    };

    /** Shows one widget as the server just answered it. */
    const widgetPut = (widget: HappyAgentCanvasWidget): void => {
        adopt(
            {
                widgets: merged(snapshot.widgets, [widget], []),
                arrows: snapshot.arrows,
                version: snapshot.version,
            },
            following?.signal,
        );
    };

    const formUpdate = (
        widgetId: HappyAgentCanvasWidgetId,
        change: (local: HappyAgentGenUiFormLocal) => HappyAgentGenUiFormLocal,
    ): void => {
        if (disposed) return;
        publish({
            forms: new Map(snapshot.forms).set(
                widgetId,
                change(snapshot.forms.get(widgetId) ?? HAPPY_AGENT_GEN_UI_FORM_EMPTY),
            ),
        });
    };

    /** Shows a widget's form as answered, until the canvas says the same. */
    const formAnswered = (widgetId: HappyAgentCanvasWidgetId, form: HappyAgentGenUiForm): void => {
        const widget = snapshot.widgets.find((candidate) => candidate.id === widgetId);
        if (widget?.content.kind !== "genui") return;
        widgetPut({
            ...widget,
            content: { ...widget.content, form },
            needsInput: form.state === "open" ? widget.needsInput : false,
        });
    };

    /** Sends a submission, again under the same id while it may not have arrived. */
    const formPost = async (
        widgetId: HappyAgentCanvasWidgetId,
        submission: Parameters<HappyAgentCanvasApi["formSubmit"]>[2],
    ) => {
        for (let attempt = 0; ; attempt += 1) {
            try {
                return await api.formSubmit(automatonId, widgetId, submission);
            } catch (error) {
                const delay = HAPPY_AGENT_GEN_UI_FORM_RETRY_DELAYS_MS[attempt];
                if (disposed || delay === undefined || !happyAgentGenUiFormRetriable(error))
                    throw error;
                await wait(delay);
            }
        }
    };

    const formSubmit = async (
        widgetId: HappyAgentCanvasWidgetId,
        element: string,
        values: HappyAgentGenUiFormAnswers,
    ): Promise<void> => {
        const widget = snapshot.widgets.find((candidate) => candidate.id === widgetId);
        if (!widget || snapshot.forms.get(widgetId)?.sending !== undefined) return;
        let id = submissionIds.get(widgetId);
        if (id === undefined) {
            id = idCreate();
            submissionIds.set(widgetId, id);
        }
        formUpdate(widgetId, (local) => ({
            ...local,
            errors: new Map(),
            sending: element,
            failure: undefined,
        }));
        let answer: Awaited<ReturnType<typeof formPost>>;
        try {
            answer = await formPost(widgetId, { id, element, values, version: widget.version });
        } catch (error) {
            // Not known to have arrived: the same id goes again on the next try.
            const message = happyAgentGenUiFormFailureText(error);
            formUpdate(widgetId, (local) => ({ ...local, sending: undefined, failure: message }));
            throw error instanceof UserError ? error : new UserError(message, undefined, error);
        }
        submissionIds.delete(widgetId);
        switch (answer.type) {
            case "recorded":
            case "answered":
            case "replaced": {
                // Answered, or replaced by a form open again: what was typed is spent.
                formUpdate(widgetId, () => HAPPY_AGENT_GEN_UI_FORM_EMPTY);
                if (answer.type !== "answered" && answer.widget) widgetPut(answer.widget);
                else if (answer.type !== "replaced" && answer.form)
                    formAnswered(widgetId, answer.form);
                // A replacement the answer did not carry arrives with its event.
                return;
            }
            case "invalid": {
                // Refused outright, nothing recorded: a corrected answer goes as a new submission.
                const errors = answer.errors;
                formUpdate(widgetId, (local) => ({
                    ...local,
                    sending: undefined,
                    errors,
                    failure: errors.size === 0 ? answer.message : undefined,
                }));
                throw new UserError(
                    errors.size === 0 ? answer.message : t().desktop.form.checkMarked,
                    "invalid",
                );
            }
            case "absent": {
                deps.missing?.();
                const message = t().desktop.form.noLongerAnswerable;
                formUpdate(widgetId, (local) => ({
                    ...local,
                    sending: undefined,
                    failure: message,
                }));
                throw new UserError(message, "invalid");
            }
        }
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
                deps.missing?.();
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
                if (widget === null) {
                    deps.missing?.();
                    return;
                }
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
        // A move or dismissal made here is shown already, and its answer brings the change.
        if (event.mutationId !== null && movesSent.delete(event.mutationId) && read) {
            // A canvas on its way may have been read before it.
            if (reading) readAgain = true;
            publish({ version: event.version });
            return;
        }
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
            // It asks for input once what it shows is current, never on what it showed before.
            return [{ ...known, ...place, needsInput: head.needsInput && known.needsInput }];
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

    const widgetMove = (widgetId: HappyAgentCanvasWidgetId, x: number, y: number): void => {
        const widget = snapshot.widgets.find((candidate) => candidate.id === widgetId);
        if (disposed || !widget || (widget.x === x && widget.y === y)) return;
        const mutationId = idCreate();
        movesSent.add(mutationId);
        movesLatest.set(widgetId, mutationId);
        const latest = () => !disposed && movesLatest.get(widgetId) === mutationId;
        // Shown where it was put at once; the version stays the server's.
        publish({
            widgets: snapshot.widgets.map((candidate) =>
                candidate.id === widgetId ? { ...candidate, x, y } : candidate,
            ),
            widgetError: null,
        });
        /** Puts the widget back where it stood, wherever the server has not said otherwise. */
        const back = (error: UserError) => {
            if (!latest()) return;
            publish({
                widgets: snapshot.widgets.map((candidate) =>
                    candidate.id === widgetId
                        ? { ...candidate, x: widget.x, y: widget.y }
                        : candidate,
                ),
                widgetError: error,
            });
        };
        /** Sends the move; a refusal is tried once more from the widget the server then had. */
        const send = (version: string, id: string, again: boolean): void => {
            void api.widgetMove(automatonId, widgetId, { x, y, version, mutationId: id }).then(
                (answer) => {
                    if (!latest()) return;
                    if (answer.type === "refused" && again && answer.widget) {
                        // Another change came first, such as the canvas moving under it.
                        movesSent.delete(id);
                        const retry = idCreate();
                        movesSent.add(retry);
                        send(answer.widget.version, retry, false);
                        return;
                    }
                    movesLatest.delete(widgetId);
                    if (answer.type === "gone") {
                        deps.missing?.();
                        if (following) void canvasRead(following.signal).catch(noop);
                        return;
                    }
                    if (answer.type === "refused") {
                        const error = new UserError(answer.message, "refused");
                        if (answer.widget) {
                            widgetPut(answer.widget);
                            publish({ widgetError: error });
                        } else back(error);
                        return;
                    }
                    if (answer.widget) widgetPut(answer.widget);
                },
                (error: unknown) => {
                    movesSent.delete(id);
                    back(happyAgentUserError(error));
                    if (latest()) movesLatest.delete(widgetId);
                },
            );
        };
        send(widget.version, mutationId, true);
    };

    const dismissingSet = (widgetId: HappyAgentCanvasWidgetId, on: boolean) => {
        const next = new Set(snapshot.dismissing);
        if (on) next.add(widgetId);
        else next.delete(widgetId);
        return next;
    };

    const widgetDismiss = (widgetId: HappyAgentCanvasWidgetId): void => {
        const widget = snapshot.widgets.find((candidate) => candidate.id === widgetId);
        if (disposed || !widget || snapshot.dismissing.has(widgetId)) return;
        const mutationId = idCreate();
        movesSent.add(mutationId);
        publish({ dismissing: dismissingSet(widgetId, true), widgetError: null });
        const back = (error: UserError) =>
            publish({ dismissing: dismissingSet(widgetId, false), widgetError: error });
        void api.widgetDismiss(automatonId, widgetId, { version: widget.version, mutationId }).then(
            (answer) => {
                if (disposed) return;
                if (answer.type === "refused") {
                    if (answer.widget) widgetPut(answer.widget);
                    back(new UserError(answer.message, "refused"));
                    return;
                }
                if (answer.type === "gone") deps.missing?.();
                const widgets = answer.type === "removed" ? answer.widgets : [widgetId];
                const arrows = answer.type === "removed" ? answer.arrows : [];
                const version =
                    answer.type === "removed" && answer.version !== null
                        ? answer.version
                        : snapshot.version;
                adopt(
                    {
                        widgets: merged(snapshot.widgets, [], widgets),
                        // Arrows to a widget that is gone go with it, whatever the answer named.
                        arrows: merged(snapshot.arrows, [], arrows).filter(
                            (arrow) =>
                                !widgets.includes(arrow.from.widget) &&
                                !widgets.includes(arrow.to.widget),
                        ),
                        version,
                    },
                    following?.signal,
                );
                publish({ dismissing: dismissingSet(widgetId, false) });
            },
            (error: unknown) => {
                movesSent.delete(mutationId);
                if (!disposed) back(happyAgentUserError(error));
            },
        );
    };

    return {
        automatonId,
        get: () => snapshot,
        widgetMove,
        widgetDismiss,
        formDraftUpdate(widgetId, name, draft) {
            formUpdate(widgetId, (local) => {
                const drafts = new Map(local.drafts).set(name, draft);
                if (!local.errors.has(name)) return { ...local, drafts };
                const errors = new Map(local.errors);
                errors.delete(name);
                return { ...local, drafts, errors };
            });
        },
        formErrorsUpdate(widgetId, errors) {
            formUpdate(widgetId, (local) => ({ ...local, errors: new Map(errors) }));
        },
        formSubmit,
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
                // Markup read for a digest stays; a read cut short or failed reads again.
                publish({
                    html: new Map([...snapshot.html].filter(([, entry]) => entry.type === "ready")),
                    files: new Map(
                        [...snapshot.files].filter(([, entry]) => entry.type === "ready"),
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
