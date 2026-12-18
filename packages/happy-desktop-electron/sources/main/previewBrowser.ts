import type { WebContents } from "electron";
import { ArtifactActivation, artifactExternalUrl } from "./artifactBrowser";
import type { HappyAgentBrowser } from "./happyAgentBrowser";

/**
 * Holds a web preview's page to its one origin, `localhost:<port>` of the
 * agent's computer. The page and its frames navigate only there; a link
 * elsewhere opens in the default browser instead, once per input from the
 * reader and never to this machine or its network. A page that opens a
 * window on its own origin is shown in place; no window is ever opened.
 */
export function previewPageAttach(
    page: WebContents,
    browser: HappyAgentBrowser,
    externalOpen: (url: string) => void,
): void {
    browser.register(page);
    page.setUserAgent(page.session.getUserAgent());
    const activation = new ArtifactActivation();
    const outside = (candidate: string): void => {
        const url = artifactExternalUrl(candidate);
        if (url !== undefined && activation.consume()) externalOpen(url);
    };
    page.on("input-event", (_event, input) => activation.record(input.type));
    page.setWindowOpenHandler(({ url }) => {
        if (browser.onOrigin(url)) void page.loadURL(url).catch(() => undefined);
        else outside(url);
        return { action: "deny" };
    });
    page.on("will-frame-navigate", (details) => {
        if (details.url === "about:blank" || browser.onOrigin(details.url)) return;
        details.preventDefault();
        if (details.isMainFrame) outside(details.url);
    });
    page.on("will-redirect", (details) => {
        if (!browser.onOrigin(details.url)) details.preventDefault();
    });
}
