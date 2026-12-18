import type * as Y from "yjs";
import type { Loadable } from "../conversation/loadable.js";
import { collaborativeDocumentSyncCreate } from "../documents/collaborativeDocumentSync.js";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { handbookComparisonRead, handbookDraftRoutes, recordOf } from "./handbookRead.js";
import type {
    HappyAgentHandbookComparison,
    HappyAgentHandbookDraftSnapshot,
    HappyAgentHandbookDraftStore,
    HappyAgentHandbookDraftView,
    HappyAgentHandbookItem,
    HappyAgentHandbookItemId,
} from "./handbookTypes.js";

export interface HappyAgentHandbookDraftDeps {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly itemId: HappyAgentHandbookItemId;
    readonly now?: () => number;
    /** Given for an item this window is still making; sending and subscribing wait for it. */
    readonly created?: Promise<void>;
    /** The item as the handbook's list holds it now, and word when that changes. */
    readonly item: () => HappyAgentHandbookItem | undefined;
    readonly itemSubscribe: (listener: () => void) => () => void;
}

/** The fragment the editor writes the document into, as `DocumentEditor` names it. */
const DOCUMENT_FRAGMENT = "document";

/**
 * The text of the document's first level-1 heading, which is the page's
 * title. Read from the editor's block tree: each block is a `blockContainer`
 * whose first child is its content, here a `heading` with its `level`.
 */
function firstHeadingOf(ydoc: Y.Doc): string | undefined {
    const visit = (node: Y.XmlElement | Y.XmlFragment): string | undefined => {
        for (const child of node.toArray()) {
            if (!("nodeName" in child) || typeof child.nodeName !== "string") continue;
            const element = child as Y.XmlElement;
            if (element.nodeName === "heading" && String(element.getAttribute("level")) === "1")
                return element
                    .toArray()
                    .map((part) => ("nodeName" in part ? "" : part.toString()))
                    .join("")
                    .replace(/<[^>]*>/g, "")
                    .trim();
            const found = visit(element);
            if (found !== undefined) return found;
        }
        return undefined;
    };
    return visit(ydoc.getXmlFragment(DOCUMENT_FRAGMENT));
}

/**
 * The item a live document frame names. Handbook drafts share the document
 * frame names (contract change 1): their data carries `itemId` where a
 * Surface's carries `surfaceId`, which the published client does not type.
 */
function frameItemId(data: unknown): string | undefined {
    const itemId = recordOf(data)?.itemId;
    return typeof itemId === "string" ? itemId : undefined;
}

/**
 * One handbook item's draft, kept for the life of the handbook store.
 *
 * The constructor opens nothing. While something shows it, the connection's
 * stream is subscribed to the draft through `/v0/handbook/:id/subscribe`, and
 * the collaborative document driver merges everyone's changes and sends the
 * reader's, exactly as it does for a document Surface. Without the
 * handbook's `edit` right the editor is read-only, so nothing is written here; the
 * draft is still followed live.
 */
export function happyAgentHandbookDraftStoreCreate(
    deps: HappyAgentHandbookDraftDeps,
): HappyAgentHandbookDraftStore {
    const itemId = deps.itemId;
    const listeners = new Set<() => void>();
    let disposed = false;
    let following: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    /** The latest subscribe-and-read; a newer one supersedes it. */
    let attaching: AbortController | undefined;

    /**
     * What agents follow against the draft as the list last saw it, read while
     * something shows the draft and its item has unapplied edits; read again
     * when the item's draft or applied revision moves.
     */
    let comparison: Loadable<HappyAgentHandbookComparison> | undefined;
    let comparisonAt: string | undefined;
    let releaseItem: (() => void) | undefined;
    let titledDoc: Y.Doc | undefined;
    /**
     * How the draft is shown while it has unapplied edits. A page that had
     * them when it was opened opens on its diff; otherwise the editor stays
     * until the reader asks for the diff, so it never vanishes mid-edit.
     */
    let view: HappyAgentHandbookDraftView = "plain";

    const comparisonFollow = (): void => {
        const item = deps.item();
        if (!item?.pending) {
            comparisonAt = undefined;
            // Applied or discarded: the draft is the editor again. Diff comes
            // back only when the page is opened again or the reader asks.
            if (view !== "plain") {
                view = "plain";
                publish();
            }
            if (comparison !== undefined) {
                comparison = undefined;
                publish();
            }
            return;
        }
        const applied = item.applied;
        const at = `${String(applied?.revision ?? 0)}:${String(item.draftSeq)}`;
        if (at === comparisonAt) return;
        comparisonAt = at;
        if (comparison === undefined) {
            comparison = { type: "loading" };
            publish();
        }
        handbookComparisonRead(
            deps.request,
            itemId,
            applied === null ? { seq: 0 } : { revision: applied.revision },
            { seq: item.draftSeq },
        ).then(
            (value) => {
                if (comparisonAt !== at) return;
                comparison = { type: "ready", value };
                publish();
            },
            (error: unknown) => {
                if (comparisonAt !== at) return;
                comparison = { type: "error", error: happyAgentUserError(error) };
                publish();
            },
        );
    };

    /**
     * The merged draft's first heading, which the header shows as the page's
     * title. It is only read here: the saved title is written by whoever
     * applies, from the exact text they apply, so no editor ever sends one.
     */
    let heading: string | undefined;
    const titleFollow = (): void => {
        if (titledDoc === undefined) return;
        const next = firstHeadingOf(titledDoc);
        if (next === heading) return;
        heading = next;
        publish();
    };

    const titleWatch = (ydoc: Y.Doc | undefined): void => {
        if (ydoc === titledDoc) return;
        titledDoc?.off("afterTransaction", titleFollow);
        titledDoc = ydoc;
        heading = ydoc === undefined ? undefined : firstHeadingOf(ydoc);
        titledDoc?.on("afterTransaction", titleFollow);
        // The snapshot that brought the document was made before its heading was read.
        if (ydoc !== undefined) publish();
    };

    const snapshotOf = (): HappyAgentHandbookDraftSnapshot => {
        if (collaborative.missing()) return { itemId, status: "missing" };
        const live = collaborative.live();
        if (live !== undefined)
            return {
                itemId,
                status: "live",
                ydoc: live.ydoc,
                sync: live.sync,
                presence: live.presence,
                ...(live.failure === undefined ? {} : { failure: live.failure }),
                view,
                ...(heading === undefined || heading === "" ? {} : { heading }),
                ...(comparison === undefined ? {} : { comparison }),
            };
        const error = collaborative.error();
        return { itemId, status: "loading", ...(error === undefined ? {} : { error }) };
    };

    const publish = (): void => {
        if (disposed) return;
        const next = snapshotOf();
        const previous = snapshot;
        if (
            next.status === previous.status &&
            (next.status !== "live" ||
                (previous.status === "live" &&
                    next.ydoc === previous.ydoc &&
                    next.sync === previous.sync &&
                    next.failure === previous.failure &&
                    next.presence === previous.presence &&
                    next.comparison === previous.comparison &&
                    next.view === previous.view &&
                    next.heading === previous.heading)) &&
            (next.status !== "loading" ||
                (previous.status === "loading" && next.error === previous.error))
        )
            return;
        snapshot = next;
        titleWatch(next.status === "live" ? next.ydoc : undefined);
        for (const listener of listeners) listener();
    };

    const collaborative = collaborativeDocumentSyncCreate({
        routes: handbookDraftRoutes(deps.request, itemId),
        changed: () => publish(),
        ...(deps.now === undefined ? {} : { now: deps.now }),
        ...(deps.created === undefined ? {} : { created: deps.created }),
    });
    let snapshot = snapshotOf();

    const attach = (signal: AbortSignal): void => {
        attaching?.abort();
        const own = new AbortController();
        attaching = own;
        void collaborative.attach(AbortSignal.any([signal, own.signal]));
    };

    const start = (): void => {
        if (disposed || following || listeners.size === 0) return;
        const active = new AbortController();
        following = active;
        view = deps.item()?.pending === true ? "diff" : "plain";
        releaseItem = deps.itemSubscribe(comparisonFollow);
        comparisonFollow();
        if (deps.created !== undefined) collaborative.open();
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: [],
                documents: true,
            })) {
                if (input.kind === "error") continue;
                if (input.kind === "bootstrap" || input.kind === "reconcile") {
                    attach(active.signal);
                    continue;
                }
                if (input.kind !== "update") continue;
                const update = input.update;
                if (update.kind === "connected") {
                    if (update.streamId === undefined) collaborative.streamDisconnected();
                    else collaborative.streamConnected(update.streamId);
                    attach(active.signal);
                    continue;
                }
                if (update.kind === "disconnected") {
                    collaborative.streamDisconnected();
                    continue;
                }
                if (update.kind !== "document") continue;
                if (frameItemId(update.frame.data) !== itemId) continue;
                collaborative.frameReceive(update.frame);
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (following === active) following = undefined;
                if (!active.signal.aborted && !disposed && listeners.size > 0)
                    retry = setTimeout(start, 1_000);
            });
    };

    const stop = (): void => {
        releaseItem?.();
        releaseItem = undefined;
        comparisonAt = undefined;
        comparison = undefined;
        following?.abort();
        following = undefined;
        attaching?.abort();
        attaching = undefined;
        if (retry) clearTimeout(retry);
        retry = undefined;
        collaborative.pause();
        publish();
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        presenceUpdate(payload) {
            if (!disposed) collaborative.presenceUpdate(payload);
        },
        viewUpdate(next) {
            if (disposed || next === view) return;
            view = next;
            publish();
        },
        pointerPressUpdate(pressed) {
            if (!disposed) collaborative.pointerPressUpdate(pressed);
        },
        [Symbol.dispose]() {
            if (disposed) return;
            stop();
            titleWatch(undefined);
            disposed = true;
            collaborative.dispose();
            listeners.clear();
        },
    };
}
