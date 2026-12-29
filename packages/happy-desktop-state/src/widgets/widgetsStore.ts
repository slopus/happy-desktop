import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { AppApiResponse } from "../spaces/appApi.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import {
    HAPPY_AGENT_WIDGET_EVENT,
    happyAgentWidgetEventRead,
    type HappyAgentWidgetsApi,
} from "./widgetRead.js";
import { happyAgentWidgetMediaCreate } from "./widgetMedia.js";
import { happyAgentWidgetScriptsCreate } from "./widgetScripts.js";
import type {
    HappyAgentWidget,
    HappyAgentWidgetCore,
    HappyAgentWidgetFilePersistence,
    HappyAgentWidgetPageStylePersistence,
    HappyAgentWidgetPreamblePersistence,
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

/** Whether a widget read again is the one held. A deploy changes its hashes and not its version. */
const widgetSame = (held: HappyAgentWidget, read: HappyAgentWidget): boolean =>
    held.version === read.version &&
    held.preamble === read.preamble &&
    held.pageStyle === read.pageStyle;

const setWith = <T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> =>
    set.has(value) ? set : new Set([...set, value]);
const setWithout = <T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> => {
    if (!set.has(value)) return set;
    const next = new Set(set);
    next.delete(value);
    return next;
};

/**
 * The server's widgets. Subscribing follows them: the list is read on every
 * reconcile, and each `widget.updated` hint is answered by reading that
 * widget again by id, or by dropping it when the hint says it was deleted.
 */
export function widgetsStoreCreate(deps: {
    readonly api: HappyAgentWidgetsApi;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    readonly core?: () => Promise<HappyAgentWidgetCore>;
    readonly preamblePersistence?: HappyAgentWidgetPreamblePersistence;
    readonly filePersistence?: HappyAgentWidgetFilePersistence;
    readonly pageStylePersistence?: HappyAgentWidgetPageStylePersistence;
    readonly response?: AppApiResponse;
}): HappyAgentWidgetsStore & { [Symbol.dispose](): void } {
    const { api, sync } = deps;
    const listeners = new Set<() => void>();
    const life = new AbortController();
    const widgetReread = (id: HappyAgentWidgetId): Promise<void> =>
        following && snapshot.items.has(id) ? readOne(id, following.signal) : Promise.resolve();
    const media = happyAgentWidgetMediaCreate({
        api,
        ...(deps.response ? { response: deps.response } : {}),
        ...(deps.filePersistence ? { filePersistence: deps.filePersistence } : {}),
        ...(deps.pageStylePersistence ? { pageStylePersistence: deps.pageStylePersistence } : {}),
        widgetReread,
    });
    const scripts = happyAgentWidgetScriptsCreate({
        ...(deps.core ? { core: deps.core } : {}),
        ...(deps.preamblePersistence ? { preamblePersistence: deps.preamblePersistence } : {}),
        preambleRead: api.preamble,
        widgetReread,
    });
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
    /** Lists on their way, and the ids hinted at meanwhile, read again once they answer. */
    let listing = 0;
    let touched = new Set<HappyAgentWidgetId>();
    /** Reads by id on their way, and whether another hint came while each was. */
    const reading = new Map<
        HappyAgentWidgetId,
        { again: boolean; readonly signal: AbortSignal; answered: Promise<void> }
    >();
    /** Ids asked for by `widgetsRequest` whose read has not started yet. */
    const requested = new Set<HappyAgentWidgetId>();

    const publish = (next: Partial<HappyAgentWidgetsSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            (Object.keys(next) as (keyof HappyAgentWidgetsSnapshot)[]).every(
                (key) => merged[key] === snapshot[key],
            )
        )
            return;
        const itemsChanged = merged.items !== snapshot.items;
        snapshot = merged;
        if (itemsChanged) {
            media.widgetsUpdate(snapshot.items);
            scripts.widgetsUpdate(snapshot.items);
        }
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

    /**
     * Reads one widget again; one asked for while its read is on its way is read once more after.
     * Settles with the read on its way, whether or not it succeeds.
     */
    const readOne = (id: HappyAgentWidgetId, signal: AbortSignal): Promise<void> => {
        const held = reading.get(id);
        // One cut short by its last follower leaving answers nobody; it is read anew.
        if (held && !held.signal.aborted) {
            held.again = true;
            return held.answered;
        }
        const entry = { again: false, signal, answered: Promise.resolve() };
        reading.set(id, entry);
        entry.answered = api
            .read(id, signal)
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
                if (entry.again && !signal.aborted) void readOne(id, signal);
            });
        return entry.answered;
    };

    const listRead = async (signal: AbortSignal): Promise<void> => {
        listing += 1;
        try {
            const read = await happyAgentSyncRead(
                signal,
                () => api.list(signal),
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
            publish({
                items: same ? snapshot.items : items,
                removed,
                loading: false,
                error: null,
            });
        } finally {
            listing -= 1;
            // What changed while the list was read is read again, over it.
            if (listing === 0 && !signal.aborted) {
                const again = touched;
                touched = new Set();
                for (const id of again) void readOne(id, signal);
            }
        }
    };

    const reconcile = (signal: AbortSignal): void => {
        const availability = widgetsAvailability(sync);
        publish({ availability });
        if (availability === "available") void listRead(signal).catch(noop);
        else publish({ items: ITEMS_NONE, loading: availability === "unknown" });
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [HAPPY_AGENT_WIDGET_EVENT] })) {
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
                if (event.type !== HAPPY_AGENT_WIDGET_EVENT) continue;
                if (snapshot.availability !== "available") continue;
                const hint = happyAgentWidgetEventRead(event.payload);
                if (!hint) continue;
                if (hint.deleted) {
                    if (listing > 0) touched.add(hint.widgetId);
                    answered(hint.widgetId, null);
                    continue;
                }
                if (snapshot.items.get(hint.widgetId)?.version === hint.version) continue;
                if (listing > 0) touched.add(hint.widgetId);
                else void readOne(hint.widgetId, signal);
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
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                // Nobody shows them: they are read again, from the list, when someone does.
                following?.abort();
                following = undefined;
                touched = new Set();
            };
        },
        widgetsRequest(ids) {
            const signal = following?.signal;
            if (!signal || snapshot.availability !== "available") return;
            for (const id of ids) {
                if (snapshot.items.has(id) || snapshot.removed.has(id)) continue;
                if (reading.has(id) || requested.has(id)) continue;
                requested.add(id);
                // Asked for during a render: read after it.
                queueMicrotask(() => {
                    requested.delete(id);
                    if (!signal.aborted) void readOne(id, signal);
                });
            }
        },
        widgetScript: scripts.script,
        widgetMedia: media.media,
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
            scripts[Symbol.dispose]();
            media[Symbol.dispose]();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
