import lexer from "es-module-lexer/js?raw";
import type { HappyAgentComputerLink } from "happy-desktop-state";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { t } from "happy-desktop-i18n";
import { artifactPageHostObserve, artifactPageHostStyle } from "../../artifactPageHost";
import { EmptyState } from "../../EmptyState";
import apiFetchGuest from "../artifacts/apiFetchGuest.js?raw";
import { artifactViewerConnect, artifactViewerSandbox } from "../artifacts/artifactViewerConnect";
import { spaceFrameBridge, type SpaceLink, type SpaceRequest } from "./spaceFrameBridge";
import spaceGuest from "./spaceGuest.js?raw";
import { SpaceLinkPrompt } from "./SpaceLinkPrompt";

const GUEST = `(() => {${apiFetchGuest}\n${spaceGuest}})()`;

export interface HappyAgentSpaceFrameProps {
    readonly title: string;
    readonly serverUrl?: string;
    /** An immutable version. App paths are relative to index.html, SDK paths start with /api/v1/. */
    readonly files: ReadonlyMap<string, { readonly bytes: Uint8Array; readonly mimeType: string }>;
    /** The viewer owns the Space identity, API allowlist, and credentials. */
    readonly request: (input: SpaceRequest) => Promise<Response>;
    /**
     * Opens a link to a computer once the reader said so in the prompt a click
     * on one shows. Absent, such a link is the page's own, as any other is.
     */
    readonly onComputerLinkOpen?: (link: HappyAgentComputerLink) => void;
}

// The host draws nothing over the app: its header sits above the frame. The
// inset contract stays for apps that read it, at zero on every edge.
const insets = { top: 0, right: 0, bottom: 0, left: 0 };

function appStart(
    frame: HTMLIFrameElement,
    port: MessagePort,
    files: HappyAgentSpaceFrameProps["files"],
    request: HappyAgentSpaceFrameProps["request"],
    links: boolean,
    linkClicked: (link: SpaceLink) => void,
) {
    const disconnect = spaceFrameBridge(port, request, linkClicked);
    const style = () => artifactPageHostStyle(frame, "panel");
    const unobserve = artifactPageHostObserve(frame, () => {
        port.postMessage({ style: style() });
    });
    const stop = () => {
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
    port.postMessage({ files: bundle, style: style(), lexer, insets, links }, buffers);
    return stop;
}

/** A new bundle owns a new document. A theme change or a new callback keeps the running app. */
export function HappyAgentSpaceFrame({
    title,
    serverUrl,
    files,
    request,
    onComputerLinkOpen,
}: HappyAgentSpaceFrameProps) {
    const [unavailable, setUnavailable] = useState(false);
    const frame = useRef<HTMLIFrameElement>(null);
    const send = useEffectEvent(request);
    const links = onComputerLinkOpen !== undefined;
    const app = useRef<MessagePort | undefined>(undefined);
    const linksOffered = useEffectEvent(() => links);
    const [asked, setAsked] = useState<SpaceLink | undefined>();
    // eslint-disable-next-line happy-react/no-layout-effect -- register the document handshake before navigation and revoke its ports and streams synchronously with the iframe
    useLayoutEffect(() => {
        const element = frame.current;
        if (!element) return;
        return artifactViewerConnect({
            frame: element,
            serverUrl,
            bootstrap: GUEST,
            connected: (port) => {
                app.current = port;
                return appStart(
                    element,
                    port,
                    files,
                    (input) => send(input),
                    linksOffered(),
                    (link) => setAsked((current) => current ?? link),
                );
            },
            failed: () => setUnavailable(true),
        });
    }, [files, serverUrl, unavailable]);
    // eslint-disable-next-line happy-react/no-layout-effect -- tells the running app over its port, without restarting it
    useLayoutEffect(() => app.current?.postMessage({ links }), [links]);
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
    const frameElement = (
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
    return (
        <>
            {frameElement}
            {asked && onComputerLinkOpen ? (
                <SpaceLinkPrompt
                    asked={asked}
                    onClose={() => setAsked(undefined)}
                    onOpen={onComputerLinkOpen}
                />
            ) : null}
        </>
    );
}
