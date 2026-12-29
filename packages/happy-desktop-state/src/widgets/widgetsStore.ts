import { localeCurrent, localeSubscribe, type Locale } from "happy-desktop-i18n";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import {
    HAPPY_AGENT_WIDGET_EVENT,
    HAPPY_AGENT_WIDGET_TRANSLATED_EVENT,
    happyAgentWidgetEventRead,
    happyAgentWidgetTranslatedEventRead,
    type HappyAgentWidgetsApi,
} from "./widgetRead.js";
import type {
    HappyAgentWidget,
    HappyAgentWidgetId,
    HappyAgentWidgetsAvailability,
    HappyAgentWidgetsSnapshot,
    HappyAgentWidgetsStore,
} from "./widgetTypes.js";

const ITEMS_NONE: ReadonlyMap<HappyAgentWidgetId, HappyAgentWidget> = new Map();
const IDS_NONE: ReadonlySet<HappyAgentWidgetId> = new Set();
const RETRIES = 3;
const noop = () => undefined;

/** Whether the server keeps widgets, as its health last said. */
export function widgetsAvailability(sync: HappyAgentSync): HappyAgentWidgetsAvailability {
    const health = sync.health();
    if (health === undefined) return "unknown";
    return happyAgentHealthCapability(health, "widgets") ? "available" : "unsupported";
}

function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(finish, milliseconds);
        signal.addEventListener("abort", finish, { once: true });
        function finish(): void {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        }
    });
}

const setWith = <T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> =>
    set.has(value) ? set : new Set([...set, value]);
const setWithout = <T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> => {
    if (!set.has(value)) return set;
    const next = new Set(set);
    next.delete(value);
    return next;
};

/**
 * Whether two copies of a widget draw the same card. A finished translation
 * keeps the widget's version, and one still under way may gain words without
 * its status changing, so copies read in a language are compared by their words.
 */
function widgetSame(held: HappyAgentWidget, widget: HappyAgentWidget): boolean {
    if (held.version !== widget.version) return false;
    if (held.translation === undefined && widget.translation === undefined) return true;
    const words = ({ translation, name, description, render, renders }: HappyAgentWidget) =>
        JSON.stringify([
            translation?.language,
            translation?.status,
            name,
            description,
            render,
            renders,
        ]);
    return words(held) === words(widget);
}

/**
 * One list of the widgets and every read that follows from it, in one
 * language. The next list ends it: what it still had on its way is dropped, so
 * an older answer, or one in a language no longer shown, never lands.
 */
interface WidgetsRound {
    readonly controller: AbortController;
    readonly signal: AbortSignal;
    /** The list has not answered yet, or is still to be asked for. */
    listing: boolean;
    /** Ids hinted at meanwhile, read again once it answers. */
    readonly touched: Set<HappyAgentWidgetId>;
}

/**
 * The server's widgets. Subscribing follows them: the list is read on every
 * reconcile, and each `widget.updated` hint is answered by reading that
 * widget again by id, or by dropping it when the hint says it was deleted.
 *
 * Where the server translates widgets they are read in the window's language:
 * a change of it lists them again, keeping what is held until that answers,
 * and `widget.translated` in it is answered as any other hint is.
 */
export function widgetsStoreCreate(deps: {
    readonly api: HappyAgentWidgetsApi;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
}): HappyAgentWidgetsStore & { [Symbol.dispose](): void } {
    const { api, sync } = deps;
    const listeners = new Set<() => void>();
    const life = new AbortController();
    let snapshot: HappyAgentWidgetsSnapshot = {
        availability: "unknown",
        items: ITEMS_NONE,
        removed: IDS_NONE,
        deleting: IDS_NONE,
        deleteConfirm: null,
        loading: true,
        error: null,
        failure: null,
    };
    let following: AbortController | undefined;
    let localeUnsubscribe: (() => void) | undefined;
    let round: WidgetsRound | undefined;
    /** Reads by id on their way, and whether another hint came while each was. */
    const reading = new Map<HappyAgentWidgetId, { again: boolean; readonly signal: AbortSignal }>();
    /** Ids asked for by `widgetsRequest` whose read has not started yet. */
    const requested = new Set<HappyAgentWidgetId>();

    /** The language to read in; undefined on a server that does not translate widgets. */
    const language = (): Locale | undefined =>
        happyAgentHealthCapability(sync.health(), "widgetTranslations")
            ? localeCurrent()
            : undefined;

    const publish = (next: Partial<HappyAgentWidgetsSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            (Object.keys(next) as (keyof HappyAgentWidgetsSnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    /** One widget as it was read again: it stays, changes in place, arrives first, or leaves. */
    const answered = (id: HappyAgentWidgetId, widget: HappyAgentWidget | null): void => {
        // One being deleted stays out until the server answers the deletion.
        if (widget !== null && snapshot.deleting.has(id)) return;
        const held = snapshot.items.get(id);
        if (widget === null) {
            const removed = setWith(snapshot.removed, id);
            if (!held) {
                publish({ removed });
                return;
            }
            const items = new Map(snapshot.items);
            items.delete(id);
            publish({ items, removed });
            return;
        }
        const removed = setWithout(snapshot.removed, id);
        if (held && widgetSame(held, widget)) {
            publish({ removed });
            return;
        }
        // A changed one keeps its place; a new one leads.
        const items = held
            ? new Map([...snapshot.items].map(([key, value]) => [key, key === id ? widget : value]))
            : new Map([[id, widget], ...snapshot.items]);
        publish({ items, removed });
    };

    /** Reads one widget again; one asked for while its read is on its way is read once more after. */
    const readOne = (id: HappyAgentWidgetId, signal: AbortSignal): void => {
        const held = reading.get(id);
        // One cut short by its last follower leaving answers nobody; it is read anew.
        if (held && !held.signal.aborted) {
            held.again = true;
            return;
        }
        const entry = { again: false, signal };
        reading.set(id, entry);
        void api
            .read(id, language(), signal)
            .then(
                (widget) => {
                    if (!signal.aborted) answered(id, widget);
                },
                (error: unknown) => {
                    if (!signal.aborted) publish({ error: happyAgentUserError(error) });
                },
            )
            .finally(() => {
                if (reading.get(id) !== entry) return;
                reading.delete(id);
                if (entry.again && !signal.aborted) readOne(id, signal);
            });
    };

    const listRead = async (current: WidgetsRound): Promise<void> => {
        const { signal, touched } = current;
        const read = await happyAgentSyncRead(
            signal,
            () => api.list(language(), signal),
            (error) => publish({ error: happyAgentUserError(error) }),
        );
        if (signal.aborted) return;
        const items = new Map<HappyAgentWidgetId, HappyAgentWidget>();
        for (const widget of read) {
            if (items.has(widget.id) || snapshot.deleting.has(widget.id)) continue;
            // Deleted while the list was read; the read again below has the last word.
            if (touched.has(widget.id) && snapshot.removed.has(widget.id)) continue;
            const known = snapshot.items.get(widget.id);
            items.set(widget.id, known && widgetSame(known, widget) ? known : widget);
        }
        const same =
            items.size === snapshot.items.size &&
            [...items].every(([id, widget], index) => {
                const other = [...snapshot.items][index];
                return other !== undefined && other[0] === id && other[1] === widget;
            });
        let removed = snapshot.removed;
        for (const id of items.keys()) removed = setWithout(removed, id);
        current.listing = false;
        publish({
            items: same ? snapshot.items : items,
            removed,
            loading: false,
            error: null,
        });
        // What changed while the list was read is read again, over it.
        if (!signal.aborted) for (const id of touched) readOne(id, signal);
    };

    /** Ends the round before it, whatever that still had on its way. */
    const roundStart = (following: AbortSignal): WidgetsRound => {
        // One asked for that the list may not name, such as a deleted one, is asked for again.
        const unanswered = [
            ...(round?.touched ?? []),
            ...[...reading].filter(([, read]) => !read.signal.aborted).map(([id]) => id),
        ].filter((id) => !snapshot.items.has(id) && !snapshot.removed.has(id));
        round?.controller.abort();
        const controller = new AbortController();
        round = {
            controller,
            signal: AbortSignal.any([following, controller.signal]),
            listing: true,
            touched: new Set(unanswered),
        };
        return round;
    };

    const reconcile = (following: AbortSignal): void => {
        const availability = widgetsAvailability(sync);
        const current = roundStart(following);
        publish({ availability });
        if (availability === "available") void listRead(current).catch(noop);
        else publish({ items: ITEMS_NONE, loading: availability === "unknown" });
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        const events = [HAPPY_AGENT_WIDGET_EVENT, HAPPY_AGENT_WIDGET_TRANSLATED_EVENT] as const;
        for await (const input of sync.follow({ signal, events })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                reconcile(signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) reconcile(signal);
                dropped = false;
            } else if (update.kind === "event") {
                // The published client does not name this event yet; its payload is read here.
                const event = update.event as { readonly type: string; readonly payload: unknown };
                if (snapshot.availability !== "available" || !round) continue;
                if (event.type === HAPPY_AGENT_WIDGET_TRANSLATED_EVENT) {
                    const translated = happyAgentWidgetTranslatedEventRead(event.payload);
                    if (!translated || translated.language !== language()) continue;
                    // The version is the one held already: the words are what is new.
                    if (round.listing) round.touched.add(translated.widgetId);
                    else if (snapshot.items.has(translated.widgetId))
                        readOne(translated.widgetId, round.signal);
                    continue;
                }
                if (event.type !== HAPPY_AGENT_WIDGET_EVENT) continue;
                const hint = happyAgentWidgetEventRead(event.payload);
                if (!hint) continue;
                if (hint.deleted) {
                    if (round.listing) round.touched.add(hint.widgetId);
                    answered(hint.widgetId, null);
                    continue;
                }
                if (snapshot.items.get(hint.widgetId)?.version === hint.version) continue;
                if (round.listing) round.touched.add(hint.widgetId);
                else readOne(hint.widgetId, round.signal);
            }
        }
    };

    /** Where each widget being deleted stood, to put it back if the server refuses. */
    const deletedFrom = new Map<HappyAgentWidgetId, { widget: HappyAgentWidget; index: number }>();

    const deleteSend = async (id: HappyAgentWidgetId): Promise<void> => {
        const mutationId = deps.idCreate();
        let error: unknown;
        for (let attempt = 0; attempt < RETRIES && !life.signal.aborted; attempt += 1) {
            try {
                await api.delete(id, mutationId);
                error = undefined;
                break;
            } catch (caught) {
                error = caught;
                if (caught instanceof HappyCloudRequestRefusal || attempt + 1 >= RETRIES) break;
                await pause(500 * 2 ** attempt, life.signal);
            }
        }
        if (life.signal.aborted) return;
        const deleting = setWithout(snapshot.deleting, id);
        const was = deletedFrom.get(id);
        deletedFrom.delete(id);
        if (error !== undefined) {
            // Refused: it comes back where it stood, unless the list has it again already.
            const entries = [...snapshot.items].filter(([key]) => key !== id);
            if (was) entries.splice(Math.min(was.index, entries.length), 0, [id, was.widget]);
            publish({ items: new Map(entries), deleting, failure: happyAgentUserError(error) });
            // The language changed meanwhile: its words are read again too.
            if (was && round && was.widget.translation?.language !== language())
                readOne(id, round.signal);
            return;
        }
        publish({ deleting, removed: setWith(snapshot.removed, id) });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (life.signal.aborted) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                const { signal } = following;
                roundStart(signal);
                void followLoop(signal).catch(noop);
                localeUnsubscribe = localeSubscribe(() => {
                    if (language() !== undefined) reconcile(signal);
                });
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                // Nobody shows them: they are read again, from the list, when someone does.
                following?.abort();
                following = undefined;
                round = undefined;
                localeUnsubscribe?.();
                localeUnsubscribe = undefined;
            };
        },
        widgetsRequest(ids) {
            if (!round || snapshot.availability !== "available") return;
            for (const id of ids) {
                if (snapshot.items.has(id) || snapshot.removed.has(id)) continue;
                if (reading.get(id)?.signal.aborted === false || requested.has(id)) continue;
                requested.add(id);
                // Asked for during a render: read after it.
                queueMicrotask(() => {
                    requested.delete(id);
                    if (round) readOne(id, round.signal);
                });
            }
        },
        widgetDelete(id) {
            const widget = snapshot.items.get(id);
            if (life.signal.aborted || snapshot.deleting.has(id) || !widget) return;
            deletedFrom.set(id, { widget, index: [...snapshot.items.keys()].indexOf(id) });
            const items = new Map(snapshot.items);
            items.delete(id);
            publish({
                items,
                deleting: setWith(snapshot.deleting, id),
                deleteConfirm: null,
                failure: null,
            });
            void deleteSend(id);
        },
        widgetDeleteConfirmOpen(id) {
            if (snapshot.items.has(id)) publish({ deleteConfirm: id });
        },
        widgetDeleteConfirmClose() {
            publish({ deleteConfirm: null });
        },
        failureDismiss() {
            publish({ failure: null });
        },
        [Symbol.dispose]() {
            life.abort();
            following?.abort();
            following = undefined;
            round = undefined;
            localeUnsubscribe?.();
            localeUnsubscribe = undefined;
            listeners.clear();
        },
    };
}
