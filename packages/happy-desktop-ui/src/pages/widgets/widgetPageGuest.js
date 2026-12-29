// Runs in a widget page's own document, before any of the page: takes its private port, answers
// /api/v1/ through it, then writes the page over itself. The page shares this window, so nothing
// here protects the app; the frame around it and the app's end of the port do.
{
    document.currentScript.remove();
    addEventListener(
        "message",
        ({ ports: [port] }) => {
            port.onmessage = ({ data, ports: [api] }) => {
                port.onmessage = ({ data }) => schemeApply(data.scheme);
                schemeApply(data.scheme);
                void start(port, api, data.text);
            };
        },
        { once: true },
    );

    // Safari takes light or dark from the system here, whatever the frame around it says. Over the
    // base styles, which are in a layer, and under any rule of the page's own.
    const colors = new CSSStyleSheet();
    const schemeApply = (scheme) =>
        colors.replaceSync(`:where(:root){color-scheme:${scheme === "dark" ? "dark" : "light"}}`);

    // No policy stops WebRTC, which sends to any address, so the page has none. A frame made from
    // text would have it again. Under Trusted Types all such text comes by here, and none that
    // could make a frame is taken. A frame of any other kind is another origin, or never loads.
    for (const name of ["RTCPeerConnection", "webkitRTCPeerConnection", "XSLTProcessor"])
        delete window[name];
    const framing = /srcdoc|<!entity|<(?:[\w.-]+:)?(?:i?frame|object|embed|portal)[\s/>]/iu;
    const accepted = window.trustedTypes?.createPolicy("happy-page", {
        createHTML: (text) => text,
    });
    window.trustedTypes?.createPolicy("default", {
        createHTML: (text, type, sink) => (framing.test(sink + text) ? null : text),
        createScript: (text) => text,
        createScriptURL: (text) => text,
    });
    // Libraries with policies of their own fall back to plain text, which the one above takes.
    delete window.trustedTypes;
    // The page's scripts may name what its markup may not hold.
    const framed = (root) =>
        root.querySelector("iframe, frame, object, embed, portal") !== null ||
        Array.from(root.querySelectorAll("template"), (node) => node.content).some(framed);

    const API = "/api/v1/";
    const start = async (host, api, text) => {
        const networkFetch = window.fetch.bind(window);
        const apiFetch = apiFetchConnect(api);
        // The page has no address, so an API path is told by its own text.
        const apiPath = (reference) => {
            const url = URL.parse(reference, "https://page.invalid/");
            const base = URL.parse(document.baseURI);
            return url?.pathname.startsWith(API) &&
                (url.host === "page.invalid" || url.origin === base?.origin)
                ? url.pathname + url.search
                : undefined;
        };
        const pageFetch = async (input, init) => {
            const path = apiPath(input instanceof Request ? input.url : String(input));
            if (!path) return networkFetch(input, init);
            const request =
                input instanceof Request
                    ? new Request(input, init)
                    : new Request("https://page.invalid" + path, init);
            request.signal.throwIfAborted();
            // Firefox gives a request no `body` to ask about.
            const sent = request.method === "GET" ? undefined : await request.arrayBuffer();
            const body = sent?.byteLength ? new Uint8Array(sent) : undefined;
            request.signal.throwIfAborted();
            if (body && body.byteLength > 1024 * 1024) return new Response(null, { status: 413 });
            const { method, headers, signal } = request;
            return apiFetch({ path, method, headers: Object.fromEntries(headers), body }, signal);
        };

        // Files of the API reach the page as blob:, which the page's own policy allows.
        const files = new Map();
        const file = (path) => {
            if (!files.has(path)) {
                const read = apiFetch(
                    { path, method: "GET", headers: {} },
                    new AbortController().signal,
                )
                    .then((response) => {
                        if (!response.ok) throw new TypeError("Failed to fetch");
                        return response.blob();
                    })
                    .then((bytes) => URL.createObjectURL(bytes));
                read.catch(() => files.delete(path));
                files.set(path, read);
            }
            return files.get(path);
        };
        const named =
            /(["'=(])(\/api\/v1\/(?:[a-z]+\.(?:js|css)|users\/[\w-]+\/photo))(?=["')\s>])/gu;
        const urls = new Map();
        await Promise.all(
            Array.from(new Set(Array.from(text.matchAll(named), ([, , path]) => path)), (path) =>
                file(path).then(
                    (url) => urls.set(path, url),
                    () => undefined,
                ),
            ),
        );
        const page = text.replace(named, (all, before, path) => before + (urls.get(path) ?? path));

        const markup = accepted ? accepted.createHTML(page) : page;
        if (framed(new DOMParser().parseFromString(markup, "text/html"))) {
            host.postMessage("refused");
            return;
        }

        document.open();
        document.adoptedStyleSheets = [colors];
        window.fetch = pageFetch;
        // What a script names once the page runs, such as the SDK's optional parts.
        for (const [element, name] of [
            [HTMLScriptElement, "src"],
            [HTMLImageElement, "src"],
            [HTMLLinkElement, "href"],
        ]) {
            const property = Object.getOwnPropertyDescriptor(element.prototype, name);
            const attribute = element.prototype.setAttribute;
            const assign = (target, value) => {
                const path = apiPath(String(value));
                if (!path) return false;
                file(path).then(
                    (url) => property.set.call(target, url),
                    () => target.dispatchEvent(new Event("error")),
                );
                return true;
            };
            Object.defineProperty(element.prototype, name, {
                ...property,
                set(value) {
                    if (!assign(this, value)) property.set.call(this, value);
                },
            });
            element.prototype.setAttribute = function (key, value) {
                if (String(key).toLowerCase() !== name || !assign(this, value))
                    attribute.call(this, key, value);
            };
        }
        // The page navigates nowhere. A link the person taps is the app's to open or not.
        addEventListener("click", (event) => {
            const link = event
                .composedPath()
                .find((node) => node instanceof Element && node.matches("a[href], area[href]"));
            if (!link || event.defaultPrevented) return;
            event.preventDefault();
            if (!event.isTrusted) return;
            const address = link.getAttribute("href").trim();
            if (address.startsWith("#")) location.hash = address;
            else host.postMessage({ open: address });
        });
        // A form's fields and handlers work; it is sent nowhere. Chromium would answer the blocked
        // request with a page of its own, in place of this one.
        addEventListener("submit", (event) => event.preventDefault());
        HTMLFormElement.prototype.submit = () => undefined;
        // The frame around this one asks whether the page is still here.
        addEventListener("message", (event) => {
            if (event.source === parent) event.ports[0]?.postMessage("here");
        });
        addEventListener("DOMContentLoaded", () => host.postMessage("drawn"), { once: true });
        document.write(markup);
        document.close();
    };
}
