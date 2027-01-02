import { appApiCreate, widgetPageApiEndpoints, type AppApiResponse } from "../spaces/appApi.js";
import { fileDigest } from "../media/fileDigest.js";
import { hashedDownloadsCreate, hashedTextsCreate } from "./hashedDownloads.js";
import type { HappyAgentWidgetsApi } from "./widgetRead.js";
import type {
    HappyAgentWidget,
    HappyAgentWidgetFilePersistence,
    HappyAgentWidgetId,
    HappyAgentWidgetMedia,
    HappyAgentWidgetPage,
    HappyAgentWidgetPageFile,
    HappyAgentWidgetPageStylePersistence,
    HappyAgentWidgetPicture,
    HappyAgentWidgetPictureBytes,
} from "./widgetTypes.js";

/** How long a picture nothing draws keeps its address, as rows unmount and mount while scrolling. */
const UNDRAWN_KEEP_MS = 30_000;

/** The files of one server's widgets. */
export interface HappyAgentWidgetMediaSource {
    media(widget: HappyAgentWidget): HappyAgentWidgetMedia;
    /** What the widgets are now, for downloads still on their way and for pages drawn next. */
    widgetsUpdate(items: ReadonlyMap<HappyAgentWidgetId, HappyAgentWidget>): void;
    [Symbol.dispose](): void;
}

export interface Resource<T> {
    get(): T | undefined;
    subscribe(listener: () => void): () => void;
    close(): void;
}

/** Loads while anything subscribes, and lets go of what it loaded `keep` ms after the last one leaves. */
export function resourceCreate<T>(input: {
    readonly load: (signal: AbortSignal) => Promise<T>;
    readonly release?: (value: T) => void;
    readonly keep: number;
}): Resource<T> {
    const listeners = new Set<() => void>();
    /** From the first subscription to the release: what a load goes on with after it answered ends too. */
    let life: AbortController | undefined;
    let value: T | undefined;
    let releasing: ReturnType<typeof setTimeout> | undefined;
    const close = () => {
        clearTimeout(releasing);
        life?.abort();
        life = undefined;
        if (value !== undefined) input.release?.(value);
        value = undefined;
    };
    return {
        get: () => value,
        subscribe(listener) {
            // Each subscription counts, even one listener's second.
            const own = () => listener();
            listeners.add(own);
            clearTimeout(releasing);
            if (!life) {
                const { signal } = (life = new AbortController());
                input.load(signal).then(
                    (loaded) => {
                        if (signal.aborted) {
                            input.release?.(loaded);
                            return;
                        }
                        value = loaded;
                        for (const notify of listeners) notify();
                    },
                    // Given up only when nothing waits for it any more.
                    () => undefined,
                );
            }
            return () => {
                if (!listeners.delete(own) || listeners.size > 0) return;
                if (value === undefined || input.keep === 0) close();
                else releasing = setTimeout(close, input.keep);
            };
        },
        close,
    };
}

export function happyAgentWidgetMediaCreate(deps: {
    readonly api: Pick<HappyAgentWidgetsApi, "file" | "pageStyle">;
    /** Sends a page's requests; absent leaves pages without their API. */
    readonly response?: AppApiResponse;
    readonly filePersistence?: HappyAgentWidgetFilePersistence;
    readonly pageStylePersistence?: HappyAgentWidgetPageStylePersistence;
    /** Reads a widget again whose file or styles the server no longer serves. */
    readonly widgetReread: (id: HappyAgentWidgetId) => Promise<void>;
}): HappyAgentWidgetMediaSource {
    const files = hashedDownloadsCreate({
        what: "A widget's file",
        kept: (digest) => deps.filePersistence?.read(digest),
        keep: (digest, bytes) => deps.filePersistence?.write(digest, bytes),
    });
    const styles = hashedTextsCreate({
        what: "The base styles of widgets' pages",
        ...(deps.pageStylePersistence ? { persistence: deps.pageStylePersistence } : {}),
    });
    /** Each widget as last seen: a file's number and the styles' hash are taken from here. */
    const current = new Map<HappyAgentWidgetId, HappyAgentWidget>();
    const medias = new WeakMap<HappyAgentWidget, HappyAgentWidgetMedia>();
    const pictures = new Map<string, HappyAgentWidgetPicture & { close(): void }>();
    const pages = new Map<
        string,
        HappyAgentWidgetPage & { readonly widgetId: HappyAgentWidgetId; end(): void }
    >();

    const fileLoad = (
        id: HappyAgentWidgetId,
        digest: string,
        of: (widget: HappyAgentWidget) => readonly HappyAgentWidgetPageFile[],
        signal: AbortSignal,
    ): Promise<Blob> =>
        files.load(digest, {
            signal,
            gone: () => deps.widgetReread(id),
            read: async (attempt, reading) => {
                const widget = current.get(id);
                const file = widget && of(widget).find((entry) => entry.digest === digest);
                return file ? deps.api.file(id, file, attempt, reading) : null;
            },
        });

    /** The styles a widget names now, or while they do not come, the newest this device holds. */
    const styleLoad = (id: HappyAgentWidgetId, signal: AbortSignal): Promise<string> =>
        new Promise((resolve, reject) => {
            const done = new AbortController();
            const waiting = AbortSignal.any([signal, done.signal]);
            const newest = async () => {
                const held = deps.pageStylePersistence?.newest();
                if (!held || (await fileDigest(new Blob([held.text]))) !== held.hash) return;
                // The wait for the named ones goes on, for the next draw.
                resolve(held.text);
            };
            const load = (): void => {
                const hash = current.get(id)?.pageStyle;
                if (hash === undefined) {
                    void newest();
                    return;
                }
                styles
                    .load(hash, {
                        signal: waiting,
                        read: (attempt, reading) => deps.api.pageStyle(hash, attempt, reading),
                        gone: () => deps.widgetReread(id),
                        failed: () => {
                            void newest();
                            // Read again, it may name others: this wait then moves to them.
                            if (current.get(id)?.pageStyle !== hash) load();
                        },
                    })
                    .then((text) => {
                        resolve(text);
                        done.abort();
                    }, reject);
            };
            load();
        });

    const picture = (id: HappyAgentWidgetId, digest: string): HappyAgentWidgetPicture => {
        const key = `${id} ${digest}`;
        const held = pictures.get(key);
        if (held) return held;
        const resource = resourceCreate<HappyAgentWidgetPictureBytes>({
            keep: UNDRAWN_KEEP_MS,
            load: async (signal) => {
                const bytes = await fileLoad(id, digest, (widget) => widget.images, signal);
                return { bytes, url: URL.createObjectURL(bytes) };
            },
            release: ({ url }) => URL.revokeObjectURL(url),
        });
        const made = { digest, ...resource };
        pictures.set(key, made);
        return made;
    };

    const page = (id: HappyAgentWidgetId, digest: string): HappyAgentWidgetPage => {
        const key = `${id} ${digest}`;
        const held = pages.get(key);
        if (held) return held;
        const life = new AbortController();
        // Let go at once: drawn next, it takes the styles named then.
        const { get, subscribe, close } = resourceCreate<string>({
            keep: 0,
            load: async (signal) => {
                const [style, file] = await Promise.all([
                    styleLoad(id, signal),
                    fileLoad(id, digest, (widget) => widget.pages, signal).then((bytes) =>
                        bytes.text(),
                    ),
                ]);
                return `<!doctype html><style>${style}</style>${file}`;
            },
        });
        const made = {
            digest,
            widgetId: id,
            ended: life.signal,
            get,
            subscribe,
            end() {
                pages.delete(key);
                life.abort();
                close();
            },
            request: deps.response
                ? appApiCreate(
                      deps.response,
                      `v0/widgets/${encodeURIComponent(id)}`,
                      widgetPageApiEndpoints,
                  )
                : async () => new Response(null, { status: 503 }),
        };
        pages.set(key, made);
        return made;
    };

    return {
        media(widget) {
            const held = medias.get(widget);
            if (held) return held;
            if (!current.has(widget.id)) current.set(widget.id, widget);
            const digestOf = (list: readonly HappyAgentWidgetPageFile[], file: string) =>
                list.find((entry) => entry.file === file)?.digest;
            const made: HappyAgentWidgetMedia = {
                widgetId: widget.id,
                picture(file) {
                    const digest = digestOf(widget.images, file);
                    return digest === undefined ? undefined : picture(widget.id, digest);
                },
                page(file) {
                    const digest = digestOf(widget.pages, file);
                    return digest === undefined ? undefined : page(widget.id, digest);
                },
            };
            medias.set(widget, made);
            return made;
        },
        widgetsUpdate(items) {
            current.clear();
            for (const [id, widget] of items) current.set(id, widget);
            // One not listed may only be unread for now, so its pages are left alone.
            for (const page of [...pages.values()]) {
                const widget = current.get(page.widgetId);
                if (widget && !widget.pages.some((entry) => entry.digest === page.digest))
                    page.end();
            }
        },
        [Symbol.dispose]() {
            for (const entry of pictures.values()) entry.close();
            for (const entry of [...pages.values()]) entry.end();
            files[Symbol.dispose]();
            styles[Symbol.dispose]();
        },
    };
}
