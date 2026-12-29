import type { HappyAgentWidgetPage } from "happy-desktop-state";
import { useEffectEvent, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { artifactPageHostObserve, artifactPageScheme } from "../../artifactPageHost";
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

export interface WidgetPageFrameProps {
    readonly page: HappyAgentWidgetPage;
    readonly title: string;
    /** The server whose blank viewer hosts the page; the window's own when absent. */
    readonly serverUrl?: string;
    /** Told whether the page can be seen: false until it is drawn, and once it is gone. */
    readonly onDrawnChange: (drawn: boolean) => void;
    /** A link the person tapped. The host decides whether it opens. */
    readonly onOpen: (url: string) => void;
    readonly className?: string;
}

/**
 * A widget's web page: untrusted code in an opaque origin, inside a second
 * frame that holds it to `POLICY` and to its one document. All it reaches
 * outside is its own API, over a port, as the person who sees it.
 */
export function WidgetPageFrame(props: WidgetPageFrameProps) {
    const { page, serverUrl, title } = props;
    const document = useSyncExternalStore(page.subscribe, page.get, page.get);
    const frame = useRef<HTMLIFrameElement>(null);
    const drawn = useEffectEvent(props.onDrawnChange);
    const open = useEffectEvent(props.onOpen);
    // eslint-disable-next-line happy-react/no-layout-effect -- register the document handshake before navigation and revoke its ports and streams synchronously with the iframe
    useLayoutEffect(() => {
        const element = frame.current;
        if (!element || document === undefined) return;
        const disconnect = artifactViewerConnect({
            frame: element,
            serverUrl,
            bootstrap: hostGuest,
            connected: (host) => {
                const inner = new MessageChannel();
                const api = new MessageChannel();
                const control = inner.port1;
                const apiStop = spaceFrameBridge(api.port1, (input) => page.request(input));
                let opened = -Infinity;
                const scheme = () => {
                    const value = artifactPageScheme(element.parentElement ?? element);
                    // A frame of another scheme than its document is painted opaque.
                    element.style.colorScheme = value;
                    return value;
                };
                const unobserve = artifactPageHostObserve(element, () => {
                    const change = { scheme: scheme() };
                    host.postMessage(change);
                    control.postMessage(change);
                });
                const stop = () => {
                    drawn(false);
                    unobserve();
                    apiStop();
                    control.close();
                    host.close();
                };
                // The page left its document, and the browser shows its own error there.
                host.onmessage = ({ data }) => {
                    if (data !== "gone") return;
                    stop();
                    element.removeAttribute("src");
                };
                control.onmessage = ({ data }: MessageEvent<unknown>) => {
                    if (data === "drawn") drawn(true);
                    if (typeof data !== "object" || data === null || !("open" in data)) return;
                    const url = data.open;
                    // The page is code: only a tap, which reaches this window too, opens a link.
                    const now = performance.now();
                    if (typeof url !== "string" || url.length > 8192) return;
                    if (!navigator.userActivation?.isActive || now - opened < OPEN_GAP_MS) return;
                    opened = now;
                    open(url);
                };
                control.postMessage({ text: document, scheme: scheme() }, [api.port2]);
                host.postMessage({ guest: GUEST, policy: POLICY, scheme: scheme(), title }, [
                    inner.port2,
                ]);
                return stop;
            },
            // The title stands in the box, and the next time it is shown tries again.
            failed: () => drawn(false),
        });
        return () => {
            drawn(false);
            disconnect();
        };
        // The title is the frame's own attribute too; a new one does not start the page anew.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [document, page, serverUrl]);
    return (
        <iframe
            className={props.className}
            data-happy-desktop-ui="widget-page-frame"
            ref={frame}
            referrerPolicy="no-referrer"
            sandbox={SANDBOX}
            title={title}
        />
    );
}
