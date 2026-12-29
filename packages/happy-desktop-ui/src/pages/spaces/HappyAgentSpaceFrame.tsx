import lexer from "es-module-lexer/js?raw";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { localeCurrent, localeSubscribe, t } from "happy-desktop-i18n";
import { artifactPageHostObserve, artifactPageHostStyle } from "../../artifactPageHost";
import { EmptyState } from "../../EmptyState";
import { artifactViewerConnect, artifactViewerSandbox } from "../artifacts/artifactViewerConnect";
import { spaceFrameBridge, type SpaceRequest } from "./spaceFrameBridge";
import guest from "./spaceGuest.js?raw";

export interface HappyAgentSpaceFrameProps {
    readonly title: string;
    readonly serverUrl?: string;
    /** An immutable version. App paths are relative to index.html, SDK paths start with /api/v1/. */
    readonly files: ReadonlyMap<string, { readonly bytes: Uint8Array; readonly mimeType: string }>;
    /** The viewer owns the Space identity, API allowlist, and credentials. */
    readonly request: (input: SpaceRequest) => Promise<Response>;
}

// The host draws nothing over the app: its header sits above the frame. The
// inset contract stays for apps that read it, at zero on every edge.
const insets = { top: 0, right: 0, bottom: 0, left: 0 };

function appStart(
    frame: HTMLIFrameElement,
    port: MessagePort,
    files: HappyAgentSpaceFrameProps["files"],
    request: HappyAgentSpaceFrameProps["request"],
) {
    const disconnect = spaceFrameBridge(port, request);
    const style = () => artifactPageHostStyle(frame, "panel");
    const unobserve = artifactPageHostObserve(frame, () => {
        port.postMessage({ style: style() });
    });
    const languageUnsubscribe = localeSubscribe(() => {
        port.postMessage({ language: localeCurrent() });
    });
    const stop = () => {
        unobserve();
        languageUnsubscribe();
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
    port.postMessage(
        { files: bundle, style: style(), lexer, insets, language: localeCurrent() },
        buffers,
    );
    return stop;
}

/** A new bundle owns a new document. A change of theme or language, or a new callback, keeps the running app. */
export function HappyAgentSpaceFrame({
    title,
    serverUrl,
    files,
    request,
}: HappyAgentSpaceFrameProps) {
    const [unavailable, setUnavailable] = useState(false);
    const frame = useRef<HTMLIFrameElement>(null);
    const send = useEffectEvent(request);
    // eslint-disable-next-line happy-react/no-layout-effect -- register the document handshake before navigation and revoke its ports and streams synchronously with the iframe
    useLayoutEffect(() => {
        const element = frame.current;
        if (!element) return;
        return artifactViewerConnect({
            frame: element,
            serverUrl,
            bootstrap: guest,
            connected: (port) => appStart(element, port, files, (input) => send(input)),
            failed: () => setUnavailable(true),
        });
    }, [files, serverUrl, unavailable]);
    if (unavailable)
        return (
            <div className="happy-space-viewer__loading">
                <EmptyState
                    icon="space"
                    title={t().content.spaces.couldNotOpen}
                    description={t().content.spaces.viewerUnavailable}
                />
            </div>
        );
    return (
        <iframe
            // A game may take the screen; Escape gives it back.
            allow="fullscreen"
            className="happy-agent-space-frame"
            data-happy-desktop-ui="happy-agent-space-frame"
            ref={frame}
            referrerPolicy="no-referrer"
            sandbox={artifactViewerSandbox}
            title={title}
        />
    );
}
