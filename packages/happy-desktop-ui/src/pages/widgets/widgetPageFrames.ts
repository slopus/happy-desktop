import type { HappyAgentWidgetPage } from "happy-desktop-state";
import { artifactPageHostObserve, artifactPageScheme } from "../../artifactPageHost";
import { frameMoveKept, frameMoves } from "../../frameMoves";
import apiFetchGuest from "../artifacts/apiFetchGuest.js?raw";
import { artifactViewerConnect } from "../artifacts/artifactViewerConnect";
import { spaceFrameBridge } from "../spaces/spaceFrameBridge";
import pageGuest from "./widgetPageGuest.js?raw";
import hostGuest from "./widgetPageHostGuest.js?raw";

const GUEST = `(() => {${apiFetchGuest}\n${pageGuest}})()`;
/** No windows, dialogs, downloads or storage. Forms may be used, and are sent nowhere. */
const SANDBOX = "allow-scripts allow-forms";
/**
 * What a page may load, whatever its own file says: what it carries, and the
 * API's files as `blob:`. It names no origin, so nothing goes over the network.
 */
const POLICY = [
    "default-src 'none'",
    "script-src 'unsafe-inline' 'wasm-unsafe-eval' data: blob:",
    "style-src 'unsafe-inline' data: blob:",
    "img-src data: blob:",
    "font-src data: blob:",
    "media-src data: blob:",
    "connect-src data: blob:",
    "worker-src blob:",
    "frame-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "require-trusted-types-for 'script'",
    "trusted-types default happy-page",
].join("; ");
/** The least time between two links a page opens. */
const OPEN_GAP_MS = 1_000;
/** How many pages go on running with no place on screen; past it the one longest away ends. */
const PARKED_MAX = 24;
/** How long a page that failed in sight waits to be started again, twice as long each time. */
const RETRY_MS = 2_000;
const RETRY_MAX_MS = 60_000;

/** The place a page is drawn at now, and who answers for it there. */
export interface WidgetPagePlace {
    readonly slot: HTMLElement;
    readonly className: string;
    /** Told whether the page can be seen: false until it is drawn, and once it is gone. */
    readonly drawnChange: (drawn: boolean) => void;
    /** Told when the page cannot go on and is to be started anew. */
    readonly failed: () => void;
    /** A link the person tapped. The host decides whether it opens. */
    readonly open: (url: string) => void;
}

export interface WidgetPageSource {
    readonly page: HappyAgentWidgetPage;
    readonly title: string;
    /** The server whose blank viewer hosts the page; the window's own when absent. */
    readonly serverUrl?: string;
    /** Names the place, which gets its own page back; a page without one ends with its place. */
    readonly owner?: string;
}

type Frame = ReturnType<typeof frameCreate>;

/** Running pages with no place, the one longest away first. */
const parked = new Set<Frame>();
const parkings = new WeakMap<Document, HTMLElement>();

/** Where pages without a place stay: in the document, which they must never leave, and unseen. */
function parkingOf(document: Document): HTMLElement {
    const held = parkings.get(document);
    if (held?.isConnected) return held;
    const parking = document.createElement("div");
    parking.dataset.happyDesktopUi = "widget-page-parking";
    parking.inert = true;
    parking.setAttribute("aria-hidden", "true");
    parking.style.cssText =
        "position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none";
    document.body.append(parking);
    parkings.set(document, parking);
    return parking;
}

/**
 * One running page: untrusted code in an opaque origin, inside a second frame
 * that holds it to `POLICY` and to its one document. All it reaches outside is
 * its own API, over a port, as the person who sees it.
 */
function frameCreate(source: WidgetPageSource, document: Document) {
    const { page, serverUrl } = source;
    const element = document.createElement("iframe");
    element.dataset.happyDesktopUi = "widget-page-frame";
    element.referrerPolicy = "no-referrer";
    element.setAttribute("sandbox", SANDBOX);
    let place: WidgetPagePlace | undefined;
    let drawn = false;
    let failed = false;
    let disposed = false;
    let size = { width: 0, height: 0 };
    let unobserve: (() => void) | undefined;
    let disconnect: (() => void) | undefined;
    let schemeSend: (() => void) | undefined;
    let opened = -Infinity;

    const drawnSet = (next: boolean) => {
        drawn = next;
        place?.drawnChange(next);
    };
    const scheme = () => {
        const value = artifactPageScheme(element.parentElement ?? element);
        // A frame of another scheme than its document is painted opaque.
        element.style.colorScheme = value;
        return value;
    };
    const connect = (text: string) => {
        disconnect?.();
        disconnect = artifactViewerConnect({
            frame: element,
            ...(serverUrl === undefined ? {} : { serverUrl }),
            bootstrap: hostGuest,
            connected: (host) => {
                const inner = new MessageChannel();
                const api = new MessageChannel();
                const control = inner.port1;
                const apiStop = spaceFrameBridge(api.port1, (input) => page.request(input));
                const address = element.src;
                schemeSend = () => {
                    const change = { scheme: scheme() };
                    host.postMessage(change);
                    control.postMessage(change);
                };
                /* A frame taken out of the document and put back starts over, with
                   nobody to give it the page: it is connected again. */
                const restarted = (event: MessageEvent<unknown>) => {
                    if (
                        event.isTrusted &&
                        event.source === element.contentWindow &&
                        event.data === new URL(address).hash
                    )
                        connect(text);
                };
                window.addEventListener("message", restarted);
                const stop = () => {
                    window.removeEventListener("message", restarted);
                    schemeSend = undefined;
                    drawnSet(false);
                    apiStop();
                    control.close();
                    host.close();
                };
                // The page left its document, and the browser shows its own error there.
                host.onmessage = ({ data }) => {
                    if (data !== "gone") return;
                    stop();
                    failed = true;
                    element.removeAttribute("src");
                    place?.failed();
                };
                control.onmessage = ({ data }: MessageEvent<unknown>) => {
                    if (data === "drawn") drawnSet(true);
                    if (typeof data !== "object" || data === null) return;
                    if (!("open" in data)) return;
                    const url = data.open;
                    // The page is code: only a tap, which reaches this window too, opens a link.
                    const now = performance.now();
                    if (typeof url !== "string" || url.length > 8192) return;
                    if (!navigator.userActivation?.isActive || now - opened < OPEN_GAP_MS) return;
                    opened = now;
                    place?.open(url);
                };
                control.postMessage({ text, scheme: scheme() }, [api.port2]);
                host.postMessage(
                    { guest: GUEST, policy: POLICY, scheme: scheme(), title: source.title },
                    [inner.port2],
                );
                return stop;
            },
            // The title stands in the box until the place starts it again.
            failed: () => {
                failed = true;
                drawnSet(false);
                place?.failed();
            },
        });
    };
    /** Starts once it stands in the document and its text has come. */
    const start = () => {
        const text = page.get();
        if (!disposed && !disconnect && element.isConnected && text !== undefined) connect(text);
    };
    const unsubscribe = page.subscribe(start);

    const frame = {
        key: source.owner,
        page,
        serverUrl,
        document,
        failed: () => failed,
        place(next: WidgetPagePlace, title: string) {
            parked.delete(frame);
            place = next;
            element.className = next.className;
            element.title = title;
            element.style.width = "";
            element.style.height = "";
            frameMoveKept(next.slot, element, null);
            unobserve = artifactPageHostObserve(element, () => schemeSend?.());
            schemeSend?.();
            next.drawnChange(drawn);
            start();
        },
        /** Its place is gone: it runs on out of sight, or ends where it could not come back. */
        leave() {
            place = undefined;
            unobserve?.();
            unobserve = undefined;
            const { width, height } = element.getBoundingClientRect();
            if (
                source.owner === undefined ||
                failed ||
                page.ended.aborted ||
                !frameMoves() ||
                !element.isConnected
            ) {
                frame.dispose();
                return;
            }
            // As large as it was, so the page lays out nothing anew.
            if (width > 0 && height > 0) size = { width, height };
            element.style.width = `${String(size.width || 300)}px`;
            element.style.height = `${String(size.height || 240)}px`;
            frameMoveKept(parkingOf(document), element, null);
            parked.add(frame);
            for (const oldest of parked) {
                if (parked.size <= PARKED_MAX) break;
                oldest.dispose();
            }
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            place = undefined;
            parked.delete(frame);
            page.ended.removeEventListener("abort", ended);
            unobserve?.();
            unsubscribe();
            disconnect?.();
            element.remove();
        },
    };
    const ended = () => {
        if (!place) frame.dispose();
    };
    page.ended.addEventListener("abort", ended);
    return frame;
}

function parkedFind(source: WidgetPageSource, document: Document): Frame | undefined {
    return [...parked]
        .reverse()
        .find(
            (frame) =>
                source.owner !== undefined &&
                frame.key === source.owner &&
                frame.page === source.page &&
                frame.serverUrl === source.serverUrl &&
                frame.document === document,
        );
}

/**
 * Draws a page at a place for as long as that stands. A page starts the first
 * time its place is on screen, and from then on is never started over: not when
 * its place scrolls away, nor when that is removed and drawn again elsewhere,
 * where the running page is taken back.
 */
export function widgetPageAttach(
    source: WidgetPageSource,
    at: Omit<WidgetPagePlace, "failed">,
): () => void {
    const { ownerDocument } = at.slot;
    let shown = false;
    let wait = RETRY_MS;
    let retrying: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
        clearTimeout(retrying);
        retrying = undefined;
        if (!shown || (frame && !frame.failed())) return;
        frame?.dispose();
        frame = frameCreate(source, ownerDocument);
        frame.place(place, source.title);
    };
    const place: WidgetPagePlace = {
        ...at,
        drawnChange(drawn) {
            if (drawn) wait = RETRY_MS;
            at.drawnChange(drawn);
        },
        failed() {
            clearTimeout(retrying);
            retrying = setTimeout(start, wait);
            wait = Math.min(wait * 2, RETRY_MAX_MS);
        },
    };
    let frame = parkedFind(source, ownerDocument);
    frame?.place(place, source.title);
    const observer = new IntersectionObserver((entries) => {
        shown = entries.at(-1)?.isIntersecting ?? false;
        // One that just failed keeps its wait, however often it is scrolled past.
        if (retrying === undefined) start();
    });
    // The slot itself has no box.
    observer.observe(at.slot.parentElement ?? at.slot);
    return () => {
        observer.disconnect();
        clearTimeout(retrying);
        frame?.leave();
    };
}
