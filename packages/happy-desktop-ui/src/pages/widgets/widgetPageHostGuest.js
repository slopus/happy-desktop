// Runs in the server's blank artifact viewer, an opaque origin, and holds a widget's page in a
// frame of its own inside it. The policy here is the client's own, whatever the page's file says:
// the inner document inherits it, and as its embedder this one also decides where it may navigate,
// which a page's own policy cannot.
(() => {
    const host = document.currentScript.port;
    document.currentScript.remove();
    const page = document.createElement("iframe");
    const schemeApply = (scheme) => {
        // Matching schemes also keep the frame's canvas transparent.
        document.documentElement.style.colorScheme = scheme;
        page.style.colorScheme = scheme;
    };
    host.onmessage = ({ data: { guest, policy, scheme, title }, ports: [port] }) => {
        host.onmessage = ({ data }) => schemeApply(data.scheme);
        // Set before the policy, which takes no such text. The document is made under it.
        page.srcdoc = `<!doctype html><script>${guest}</script>`;
        const rule = document.createElement("meta");
        rule.httpEquiv = "Content-Security-Policy";
        rule.content = policy;
        const lookup = document.createElement("meta");
        lookup.httpEquiv = "x-dns-prefetch-control";
        lookup.content = "off";
        document.head.append(rule, lookup);
        document.body.style.cssText = "margin:0;overflow:hidden;background:transparent";
        page.setAttribute("sandbox", "allow-scripts allow-forms");
        page.setAttribute("referrerpolicy", "no-referrer");
        page.title = title;
        page.style.cssText = "display:block;border:0;width:100vw;height:100vh";
        schemeApply(scheme);
        // Only the first document gets the port; what replaces it gets nothing. A page that tried
        // to leave is replaced by the browser's own error in Chromium: that one answers nothing.
        let waiting;
        const load = () => {
            if (port) {
                page.contentWindow.postMessage("", "*", [port]);
                port = undefined;
                return;
            }
            clearTimeout(waiting);
            const { port1, port2 } = new MessageChannel();
            port1.onmessage = () => clearTimeout(waiting);
            waiting = setTimeout(() => host.postMessage("gone"), 3000);
            page.contentWindow.postMessage("", "*", [port2]);
        };
        page.addEventListener("load", load);
        document.body.append(page);
    };
})();
