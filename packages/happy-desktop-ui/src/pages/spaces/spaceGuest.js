// The public artifact viewer runs this bootstrap in its opaque origin. Take
// the one private port off the script before parsing any app content.
(() => {
    const host = document.currentScript.port;
    delete document.currentScript.port;
    document.currentScript.remove();
    // The handshake fragment is not an initial route for a hash-based app.
    location.replace("#");
    const networkFetch = window.fetch.bind(window);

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
    host.onmessage = async ({ data: { files, style, lexer, insets, language } }) => {
        let liveTheme;
        const applyInsets = (root) => {
            for (const edge of ["top", "right", "bottom", "left"])
                root.style.setProperty(`--happy-inset-${edge}`, `${insets[edge]}px`);
        };
        // The app's language, which the page shows itself in. Its own `lang` stays its own.
        const applyLanguage = (root) => root.setAttribute("data-happy-language", language);
        host.onmessage = ({ data }) => {
            if (data.language) {
                if (data.language === language) return;
                language = data.language;
                if (liveTheme) {
                    applyLanguage(document.documentElement);
                    window.dispatchEvent(
                        new CustomEvent("happy:languagechange", { detail: { language } }),
                    );
                }
            } else if (data.insets) {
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
            const url = new URL(request.url);
            // Web resources use the browser's own fetch, outside Happy's
            // authenticated API. Only this app's local paths use the bridge.
            if (url.origin !== location.origin || url.protocol !== location.protocol)
                return networkFetch(request, {
                    credentials: "omit",
                    referrerPolicy: "no-referrer",
                });
            const reference = url.pathname + url.search;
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
        for (const name of ["src", "poster", "href", "xlink:href", "data"]) {
            for (const node of page.querySelectorAll(`[${name.replace(":", "\\:")}]`)) {
                if (node.matches("base") || (name === "data" && !node.matches("object"))) continue;
                const value = node.getAttribute(name);
                node.setAttribute(name, asset(value));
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
        // Like a version on an artifact site, index.html lives at the root.
        if (!page.querySelector("base[href]")) {
            // An in-page link still targets this document, even with a root base.
            for (const anchor of page.querySelectorAll('a[href^="#"], area[href^="#"]')) {
                anchor.setAttribute("href", location.pathname + anchor.getAttribute("href"));
            }
            const base = page.createElement("base");
            base.href = "/";
            page.head.prepend(base);
        }

        // Use the HTML parser again so classic, deferred and module scripts
        // execute with their normal ordering and DOMContentLoaded semantics.
        document.open();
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
        applyLanguage(page.documentElement);
        document.write("<!doctype html>" + page.documentElement.outerHTML);
        document.close();
        liveTheme = document.head.querySelector("style[data-happy-space-theme]");
    };
})();
