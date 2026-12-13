// Loaded as source into the inner opaque document only. The browser's sandbox
// and the outer document's CSP apply before this script or any app markup runs.
(() => {
    const { port1: host, port2 } = new MessageChannel();
    parent.postMessage("space-ready", "*", [port2]);

    // One pull across the port per chunk, including for the SDK's open-ended
    // event streams. Cancelling a reader and aborting a fetch both stop I/O.
    function apiFetch(input, signal) {
        return new Promise((resolve, reject) => {
            const { port1: reply, port2 } = new MessageChannel();
            let controller;
            let pulled;
            function finish() {
                signal.removeEventListener("abort", abort);
                reply.onmessage = null;
                reply.close();
                pulled?.();
            }
            function cancel() {
                reply.postMessage("cancel");
                finish();
            }
            function abort() {
                cancel();
                if (controller) controller.error(signal.reason);
                else reject(signal.reason);
            }
            signal.addEventListener("abort", abort, { once: true });
            reply.onmessage = ({ data }) => {
                if (data === "error") {
                    const error = new TypeError("Space request failed");
                    if (controller) controller.error(error);
                    else reject(error);
                    finish();
                } else if (data === "end") {
                    controller.close();
                    finish();
                } else if (data instanceof Uint8Array) {
                    controller.enqueue(data);
                    pulled();
                } else {
                    const body = data.body
                        ? new ReadableStream({
                              start(stream) {
                                  controller = stream;
                              },
                              pull() {
                                  return new Promise((ready) => {
                                      pulled = ready;
                                      reply.postMessage("pull");
                                  });
                              },
                              cancel,
                          })
                        : null;
                    resolve(new Response(body, { status: data.status, headers: data.headers }));
                    if (!body) finish();
                }
            };
            host.postMessage(input, input.body ? [port2, input.body.buffer] : [port2]);
        });
    }

    // Resolve against the in-memory tree, never the URL of the renderer. SDK
    // assets have absolute keys and cannot be shadowed by app files.
    function pathOf(reference, base = "index.html") {
        const path = reference.trim().split(/[?#]/u, 1)[0];
        if (!path || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu.test(path) || path.includes("\\")) return;
        const parts = path.startsWith("/") ? [] : base.replace(/^\//u, "").split("/").slice(0, -1);
        for (const raw of path.replace(/^\//u, "").split("/")) {
            if (raw === ".") continue;
            if (raw === ".." && parts.length) {
                parts.pop();
                continue;
            }
            let part;
            try {
                part = decodeURIComponent(raw);
            } catch {
                return;
            }
            if (!part || part === "." || part === ".." || /[/\\]/u.test(part)) return;
            parts.push(part);
        }
        const key = parts.join("/");
        return key.startsWith("api/v1/") ? "/" + key : key;
    }

    const blob = (bytes, type) => URL.createObjectURL(new Blob([bytes], { type }));
    host.onmessage = async ({ data: { files, style, lexer, insets } }) => {
        let liveTheme;
        const applyInsets = (root) => {
            for (const edge of ["top", "right", "bottom", "left"])
                root.style.setProperty(`--happy-inset-${edge}`, `${insets[edge]}px`);
        };
        host.onmessage = ({ data }) => {
            if (data.insets) {
                insets = data.insets;
                if (liveTheme) {
                    applyInsets(document.documentElement);
                    window.dispatchEvent(
                        new CustomEvent("happy:insetschange", { detail: { ...insets } }),
                    );
                }
            } else {
                style = data.style;
                if (liveTheme) liveTheme.textContent = style;
            }
        };
        const decoder = new TextDecoder();
        const text = (path) => decoder.decode(files.get(path).bytes);
        const page = new DOMParser().parseFromString(text("index.html"), "text/html");
        const urls = new Map();

        window.fetch = async (input, init) => {
            const request = new Request(input, init);
            const { method, signal } = request;
            signal.throwIfAborted();
            let reference = String(input);
            if (input instanceof Request || input instanceof URL) {
                const url = new URL(request.url);
                const base = new URL(document.baseURI);
                if (url.protocol !== base.protocol || url.host !== base.host)
                    throw new TypeError("Offsite request");
                reference = url.pathname + url.search;
            }
            const file = files.get(pathOf(reference));
            if (file && method === "GET")
                return new Response(file.bytes, { headers: { "content-type": file.mimeType } });
            if (!reference.startsWith("/api/v1/")) throw new TypeError("Unknown Space resource");
            const body = request.body ? new Uint8Array(await request.arrayBuffer()) : undefined;
            signal.throwIfAborted();
            if (body && body.byteLength > 1024 * 1024) return new Response(null, { status: 413 });
            return apiFetch(
                {
                    path: reference.split("#", 1)[0],
                    method,
                    headers: Object.fromEntries(request.headers),
                    body,
                },
                signal,
            );
        };

        // A stylesheet's url() and @import are relative to that sheet, even
        // when the browser only sees its final blob URL. Break import cycles.
        function asset(reference, base) {
            const path = pathOf(reference, base);
            const file = files.get(path);
            if (!file) return reference;
            if (!urls.has(path)) {
                urls.set(path, "");
                urls.set(
                    path,
                    /^text\/css\b/iu.test(file.mimeType)
                        ? blob(css(text(path), path), "text/css")
                        : blob(file.bytes, file.mimeType),
                );
            }
            return urls.get(path) + (reference.match(/#.*$/u)?.[0] ?? "");
        }
        function css(source, base) {
            return source.replace(
                /(url\(\s*|@import\s+(?=["']))(["']?)([^"')]+)\2/giu,
                (match, prefix, quote, reference) => {
                    const url = asset(reference.trim(), base);
                    return url === reference.trim() ? match : `${prefix}"${url}"`;
                },
            );
        }

        // Relative imports cannot resolve from a blob URL. Give each module a
        // stable import-map key before following its imports, including cycles.
        // The lexer runs here, in JS only (no eval or WebAssembly CSP grants).
        const { parse } = await import(blob(lexer, "text/javascript"));
        const imports = {};
        const modules = new Map();
        function moduleKey(path) {
            if (!modules.has(path)) {
                const key = `space-module-${modules.size}`;
                modules.set(path, key);
                imports[key] = blob(rewriteImports(text(path), path), "text/javascript");
            }
            return modules.get(path);
        }
        function rewriteImports(source, base) {
            let references;
            try {
                [references] = parse(source);
            } catch {
                return source;
            }
            const parts = [];
            let cursor = 0;
            for (const { n, s, e, d } of references) {
                if (!n || !/^(?:\.{1,2}\/|\/)/u.test(n)) continue;
                const path = pathOf(n, base);
                if (!files.has(path)) continue;
                const key = moduleKey(path);
                parts.push(source.slice(cursor, s), d >= 0 ? JSON.stringify(key) : key);
                cursor = e;
            }
            return parts.join("") + source.slice(cursor);
        }

        for (const node of page.querySelectorAll(
            "base, meta[http-equiv], object, embed, iframe, frame, link:not([rel~='stylesheet' i])",
        ))
            node.remove();
        for (const script of page.querySelectorAll("script")) {
            const src = script.getAttribute("src");
            if (!src) {
                if (script.type === "module" || !script.type)
                    script.textContent = rewriteImports(script.textContent);
                continue;
            }
            const path = pathOf(src);
            if (files.has(path)) script.src = imports[moduleKey(path)];
        }
        for (const node of page.querySelectorAll("style")) node.textContent = css(node.textContent);
        for (const node of page.querySelectorAll("[style]"))
            node.setAttribute("style", css(node.getAttribute("style")));
        for (const name of ["src", "poster", "href", "xlink:href"]) {
            for (const node of page.querySelectorAll(`[${name.replace(":", "\\:")}]`)) {
                const value = node.getAttribute(name);
                if (node.matches("a, area")) {
                    if (!value.startsWith("#")) node.removeAttribute(name);
                } else node.setAttribute(name, asset(value));
            }
        }
        for (const node of page.querySelectorAll("[srcset]")) {
            node.setAttribute(
                "srcset",
                node
                    .getAttribute("srcset")
                    .replace(/(^|,\s*)([^,\s]+)/gu, (_, prefix, src) => prefix + asset(src)),
            );
        }
        const map = page.createElement("script");
        map.type = "importmap";
        map.textContent = JSON.stringify({ imports });
        const theme = page.createElement("style");
        theme.setAttribute("data-happy-space-theme", "");
        theme.textContent = style;
        page.head.prepend(theme, map);

        // Use the HTML parser again so classic, deferred and module scripts
        // execute with their normal ordering and DOMContentLoaded semantics.
        document.open();
        // Peer connections bypass connect-src on Chromium. A Space has no
        // peer transport, so do not offer those constructors to the app.
        for (const name of ["RTCPeerConnection", "webkitRTCPeerConnection"]) {
            Object.defineProperty(window, name, {
                value: undefined,
                configurable: false,
                writable: false,
            });
        }
        addEventListener("pagehide", () => host.postMessage("dispose"), { once: true });
        // The SDK lazily installs its optional components using script.src.
        for (const element of [
            HTMLScriptElement,
            HTMLImageElement,
            HTMLMediaElement,
            HTMLSourceElement,
        ]) {
            const descriptor = Object.getOwnPropertyDescriptor(element.prototype, "src");
            Object.defineProperty(element.prototype, "src", {
                ...descriptor,
                set(value) {
                    descriptor.set.call(this, asset(String(value)));
                },
            });
        }
        // Serialize the root properties with the HTML, before even a first inline script.
        applyInsets(page.documentElement);
        document.write("<!doctype html>" + page.documentElement.outerHTML);
        document.close();
        liveTheme = document.head.querySelector("style[data-happy-space-theme]");
    };
})();
