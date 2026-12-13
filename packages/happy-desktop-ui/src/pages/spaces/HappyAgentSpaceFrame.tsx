import lexer from "es-module-lexer/js?raw";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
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

// All measurements stay on the host. The opaque document receives four numbers,
// never a DOM reference, host location or device information.
function insetsRead(frame: HTMLIFrameElement, controls: HTMLElement | null) {
    if (!controls) return { top: 0, right: 0, bottom: 0, left: 0 };
    const area = controls.parentElement!.getBoundingClientRect();
    const bounds = frame.getBoundingClientRect();
    const edge = (value: number) => Math.max(0, Math.ceil(value) || 0);
    return {
        top: edge(controls.getBoundingClientRect().bottom - bounds.top),
        right: edge(bounds.right - area.right),
        bottom: edge(bounds.bottom - area.bottom),
        left: edge(area.left - bounds.left),
    };
}

function appStart(
    frame: HTMLIFrameElement,
    port: MessagePort,
    files: HappyAgentSpaceFrameProps["files"],
    request: HappyAgentSpaceFrameProps["request"],
) {
    const disconnect = spaceFrameBridge(port, request);
    const style = () => artifactPageHostStyle(frame, "panel");
    const controls =
        frame.parentElement?.querySelector<HTMLElement>("[data-space-controls]") ?? null;
    let insets = insetsRead(frame, controls);
    const update = () => {
        const next = insetsRead(frame, controls);
        if (
            next.top === insets.top &&
            next.left === insets.left &&
            next.bottom === insets.bottom &&
            next.right === insets.right
        )
            return;
        insets = next;
        port.postMessage({ insets });
    };
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    if (controls) {
        observer.observe(controls, { box: "border-box" });
        observer.observe(controls.parentElement!);
    }
    window.addEventListener("resize", update);
    const unobserve = artifactPageHostObserve(frame, () => {
        port.postMessage({ style: style() });
        update();
    });
    const stop = () => {
        window.removeEventListener("resize", update);
        observer.disconnect();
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
    port.postMessage({ files: bundle, style: style(), lexer, insets }, buffers);
    return stop;
}

/** A new bundle owns a new document. A theme change or a new callback keeps the running app. */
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
                    title="Couldn’t open this Space"
                    description="The artifact viewer is unavailable on this server."
                />
            </div>
        );
    return (
        <iframe
            className="happy-agent-space-frame"
            data-happy-desktop-ui="happy-agent-space-frame"
            ref={frame}
            referrerPolicy="no-referrer"
            sandbox={artifactViewerSandbox}
            title={title}
        />
    );
}
