import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

class TestResizeObserver implements ResizeObserver {
    constructor(_callback: ResizeObserverCallback) {}

    disconnect() {}
    observe(_target: Element, _options?: ResizeObserverOptions) {}
    unobserve(_target: Element) {}
}

globalThis.ResizeObserver = TestResizeObserver;

// jsdom does not evaluate media queries. App fixtures use the wide desktop
// layout unless a test supplies its own matchMedia for a narrow view.
if (typeof window.matchMedia !== "function") {
    window.matchMedia = (media): MediaQueryList =>
        Object.assign(new window.EventTarget(), {
            matches: false,
            media,
            onchange: null,
            addListener() {},
            removeListener() {},
        });
}

// jsdom lays nothing out and scrolls nothing, and has no `scrollTo` on an element.
Element.prototype.scrollTo ??= () => undefined;

afterEach(cleanup);
