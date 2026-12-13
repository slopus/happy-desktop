import lexer from "es-module-lexer/js?raw";
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { artifactPageHostObserve, artifactPageHostStyle } from "../../artifactPageHost";
import { spaceFrameBridge, type SpaceRequest } from "./spaceFrameBridge";
import guest from "./spaceGuest.js?raw";
// .htm keeps this a static HTML asset. Vite injects its client above the CSP in .html entries.
import sandbox from "./spaceSandbox.htm?url&no-inline";

export interface HappyAgentSpaceFrameProps {
    readonly title: string;
    /** An immutable version. App paths are relative to index.html, SDK paths start with /api/v1/. */
    readonly files: ReadonlyMap<string, { readonly bytes: Uint8Array; readonly mimeType: string }>;
    /** The viewer owns the Space identity, API allowlist, and credentials. */
    readonly request: (input: SpaceRequest) => Promise<Response>;
}

// The outer document needs a real asset URL. A srcdoc directly in Happy would
// inherit the renderer's script policy. Only this fixed bootstrap goes into the
// inner srcdoc. Even the first parse of index.html happens in the opaque guest.
const bootstrap = `<!doctype html><meta name="referrer" content="no-referrer"><meta http-equiv="x-dns-prefetch-control" content="off"><script>${guest}</script>`;

function launch(
    frame: HTMLIFrameElement,
    files: HappyAgentSpaceFrameProps["files"],
    request: HappyAgentSpaceFrameProps["request"],
) {
    // A changed fragment can leave the previous document in place. Change the
    // query so even a bundle swap in the same iframe creates a new document.
    const address = new URL(sandbox, document.baseURI);
    address.searchParams.set("instance", crypto.getRandomValues(new Uint32Array(4)).join("-"));
    let shell: MessagePort | undefined;
    let stop: (() => void) | undefined;
    const ready = (event: MessageEvent<unknown>) => {
        if (
            !event.isTrusted ||
            event.source !== frame.contentWindow ||
            event.origin !== "null" ||
            event.data !== address.search ||
            event.ports.length !== 1
        )
            return;
        window.removeEventListener("message", ready);
        const relay = event.ports[0];
        shell = relay;
        relay.onmessage = ({ data, ports }: MessageEvent<unknown>) => {
            relay.onmessage = null;
            relay.close();
            if (data !== "space-ready" || ports.length !== 1) return;
            const port = ports[0];
            const disconnect = spaceFrameBridge(port, request);
            const style = () => artifactPageHostStyle(frame, "panel");
            const unobserve = artifactPageHostObserve(frame, () => port.postMessage(style()));
            stop = () => {
                unobserve();
                disconnect();
            };
            // Transfer just the file bytes, never surrounding bytes from a shared
            // backing buffer or extra fields a transport attached to the object.
            const bundle = new Map<string, { bytes: Uint8Array<ArrayBuffer>; mimeType: string }>();
            const buffers: ArrayBuffer[] = [];
            for (const [path, file] of files) {
                const bytes = new Uint8Array(file.bytes);
                buffers.push(bytes.buffer);
                bundle.set(path, { bytes, mimeType: file.mimeType });
            }
            port.postMessage({ files: bundle, style: style(), lexer }, buffers);
        };
        relay.postMessage({ bootstrap, title: frame.title });
    };
    window.addEventListener("message", ready);
    frame.src = address.href;
    return () => {
        window.removeEventListener("message", ready);
        if (shell) {
            shell.onmessage = null;
            shell.close();
        }
        stop?.();
    };
}

/** A new bundle owns a new document. A theme change or a new callback keeps the running app. */
export function HappyAgentSpaceFrame({ title, files, request }: HappyAgentSpaceFrameProps) {
    const frame = useRef<HTMLIFrameElement>(null);
    const send = useEffectEvent(request);
    // eslint-disable-next-line happy-react/no-layout-effect -- register the document handshake before navigation and revoke its ports and streams synchronously with the iframe
    useLayoutEffect(() => {
        if (frame.current) return launch(frame.current, files, (input) => send(input));
    }, [files]);
    return (
        <iframe
            className="happy-agent-space-frame"
            data-happy-desktop-ui="happy-agent-space-frame"
            ref={frame}
            referrerPolicy="no-referrer"
            sandbox="allow-scripts"
            title={title}
        />
    );
}
