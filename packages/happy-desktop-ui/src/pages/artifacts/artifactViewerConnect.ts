/** The HTML artifact sandbox on the server and on the embedding element. Never share an origin. */
export const artifactViewerSandbox =
    "allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads allow-pointer-lock";

/**
 * The server's public, data-free artifact viewer can run scripts under the usual
 * artifact policy without inheriting the application's CSP. Only that particular
 * document receives the bootstrap and a channel to its scoped API. A replacement
 * document in the same window cannot pick up the old port.
 */
export function artifactViewerConnect(input: {
    readonly frame: HTMLIFrameElement;
    readonly serverUrl?: string;
    readonly bootstrap: string;
    readonly connected: (port: MessagePort) => () => void;
    readonly failed: () => void;
}): () => void {
    const { frame, serverUrl } = input;
    const server = URL.parse(serverUrl ?? window.location.href);
    if (!server || (server.protocol !== "https:" && server.protocol !== "http:")) {
        const timer = window.setTimeout(input.failed, 0);
        return () => window.clearTimeout(timer);
    }
    // The public origin comes from the connection directory, never from the
    // app's files or authenticated transport. Strip credentials and query data.
    const address = new URL("/v0/artifact-viewer", server.origin);
    address.hash = crypto.getRandomValues(new Uint32Array(4)).join("-");
    let disconnect: (() => void) | undefined;
    const ready = (event: MessageEvent<unknown>) => {
        if (
            !event.isTrusted ||
            event.source !== frame.contentWindow ||
            event.origin !== "null" ||
            event.data !== address.hash ||
            event.ports.length !== 1
        )
            return;
        stopWaiting();
        const port = event.ports[0];
        port.postMessage(input.bootstrap);
        disconnect = input.connected(port);
    };
    const timeout = window.setTimeout(() => {
        stopWaiting();
        input.failed();
    }, 15_000);
    function stopWaiting() {
        window.removeEventListener("message", ready);
        window.clearTimeout(timeout);
    }
    window.addEventListener("message", ready);
    frame.setAttribute("credentialless", "");
    frame.src = address.href;
    return () => {
        stopWaiting();
        disconnect?.();
        // Even if the caller reuses this frame, load a new document next time,
        // since changing just a fragment keeps the current guest alive.
        frame.removeAttribute("src");
    };
}
