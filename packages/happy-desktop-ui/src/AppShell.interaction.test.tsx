import "./styles.css";
import type { CSSProperties } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import { AppShell } from "./AppShell";
import { createRenderer, type RenderedElement } from "./testing";

function slot(id: string, style: CSSProperties) {
    return <div data-testid={id} style={{ height: "100%", width: "100%", ...style }} />;
}

/** Dispatches a pointer press → move → release gesture with real client coordinates. */
async function drag(handle: RenderedElement<Element>, deltaX: number) {
    const rect = handle.element.getBoundingClientRect();
    const startX = rect.x + rect.width / 2;
    const startY = rect.y + rect.height / 2;
    const common = { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse" as const };
    handle.element.dispatchEvent(
        new PointerEvent("pointerdown", {
            ...common,
            button: 0,
            buttons: 1,
            clientX: startX,
            clientY: startY,
        }),
    );
    // React treats pointermove as a continuous-priority event, so the width this
    // sets is committed from a scheduler task rather than during the dispatch.
    // ready() only awaits a frame, and a starved main thread can reach that frame
    // before the commit and measure the pre-drag width; flush the dispatch so the
    // caller measures the width this gesture actually asked for.
    flushSync(() =>
        handle.element.dispatchEvent(
            new PointerEvent("pointermove", {
                ...common,
                buttons: 1,
                clientX: startX + deltaX,
                clientY: startY,
            }),
        ),
    );
    handle.element.dispatchEvent(
        new PointerEvent("pointerup", {
            ...common,
            button: 0,
            buttons: 0,
            clientX: startX + deltaX,
            clientY: startY,
        }),
    );
}

function press(handle: RenderedElement<Element>, key: string) {
    handle.element.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key }),
    );
}

const shellSize = { height: 800, width: 1280 };

function interactiveShell() {
    return (
        <AppShell
            data-testid="shell"
            sidebar={slot("sidebar-slot", {
                background: "var(--groupped-background)",
                width: "100%",
            })}
            sidebarCollapsible
            sidebarDefaultWidth={288}
            sidebarMinWidth={220}
            sidebarMaxWidth={480}
        >
            {slot("workspace-slot", { background: "var(--surface)" })}
        </AppShell>
    );
}

it("does not render resize or collapse chrome unless the interaction props are set", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                data-testid="plain"
                sidebar={slot("sidebar", {
                    background: "var(--groupped-background)",
                    width: "100%",
                })}
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    expect(
        view.container.querySelector('[data-happy-desktop-ui="app-shell-resize-handle"]'),
    ).toBeNull();
    expect(
        view.container.querySelector('[data-happy-desktop-ui="app-shell-sidebar-collapse"]'),
    ).toBeNull();
    // The fixed sidebar keeps its 30vw clamp contract (1280 → 360).
    expect(view.$('[data-happy-desktop-ui="app-shell-sidebar"]').bounds().width).toBe(360);
});

it("contains a Sidebar within the width owned by the resizable shell", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                data-testid="shell"
                sidebar={<div className="happy-sidebar" data-testid="sidebar-content" />}
                sidebarCollapsible
                sidebarDefaultWidth={288}
                sidebarMinWidth={220}
                sidebarMaxWidth={480}
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    const shellSidebar = view.$('[data-happy-desktop-ui="app-shell-sidebar"]').bounds();
    const sidebarContent = view.$('[data-testid="sidebar-content"]');
    const contentSidebar = sidebarContent.bounds();
    expect(contentSidebar.width).toBe(shellSidebar.width);
    // `Bounds` carries only the origin and size, so the trailing edge is derived.
    expect(contentSidebar.x + contentSidebar.width).toBe(shellSidebar.x + shellSidebar.width);
    // The sidebar has no fill of its own: it sits on the window's ground.
    expect(sidebarContent.computedStyle("background-color")).toBe("rgba(0, 0, 0, 0)");
    expect(view.$('[data-testid="shell"]').computedStyle("background-color")).toBe(
        "rgb(247, 247, 248)",
    );
});

it("resizes the sidebar by pointer drag and clamps to its min/max bounds", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                className="happy-theme-dark"
                data-testid="shell"
                sidebar={slot("sidebar", {
                    background: "var(--groupped-background)",
                    width: "100%",
                })}
                sidebarCollapsible
                sidebarDefaultWidth={288}
                sidebarMinWidth={220}
                sidebarMaxWidth={480}
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    const sidebar = () => view.$('[data-happy-desktop-ui="app-shell-sidebar"]');
    const handle = () => view.$('[data-happy-desktop-ui="app-shell-resize-handle"]');
    const line = () => view.$('[data-happy-desktop-ui="app-shell-resize-line"]');
    expect(sidebar().bounds().width).toBe(288);
    // The sidebar sits on the dark ground with no fill, and its resize line
    // shows only under the pointer, in the gap 3px clear of the card's edge
    // and short of its rounded corners, while the lane stays on that edge.
    expect(sidebar().computedStyle("background-color")).toBe("rgba(0, 0, 0, 0)");
    expect(view.$('[data-testid="shell"]').computedStyle("background-color")).toBe(
        "rgb(26, 26, 26)",
    );
    expect(line().computedStyles(["background-color", "width", "pointer-events"])).toEqual({
        "background-color": "rgba(0, 0, 0, 0)",
        width: "2px",
        "pointer-events": "none",
    });
    const sidebarEdge = sidebar().bounds().x + sidebar().bounds().width;
    expect(line().bounds().x + line().bounds().width).toBe(sidebarEdge - 3);
    expect(handle().bounds().x).toBe(sidebarEdge - 4);
    expect(handle().bounds().width).toBe(8);
    const card = view.$('[data-happy-desktop-ui="app-shell-workspace"]').bounds();
    expect(line().bounds().y).toBe(card.y + 10);
    expect(line().bounds().y + line().bounds().height).toBe(card.y + card.height - 10);

    await drag(handle(), 60);
    await view.ready();
    expect(sidebar().bounds().width).toBe(348);

    // Drag far past the minimum: width clamps to 220, not below.
    await drag(handle(), -400);
    await view.ready();
    expect(sidebar().bounds().width).toBe(220);

    // Drag far past the maximum: width clamps to 480, not above.
    await drag(handle(), 1000);
    await view.ready();
    expect(sidebar().bounds().width).toBe(480);
});

it("exposes accessible separator semantics and resizes with the keyboard", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                className="happy-theme-dark"
                data-testid="shell"
                sidebar={slot("sidebar", {
                    background: "var(--groupped-background)",
                    width: "100%",
                })}
                sidebarCollapsible
                sidebarDefaultWidth={300}
                sidebarMinWidth={220}
                sidebarMaxWidth={480}
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    const handle = () => view.$('[data-happy-desktop-ui="app-shell-resize-handle"]');
    const sidebar = () => view.$('[data-happy-desktop-ui="app-shell-sidebar"]');
    expect(handle().computedStyles(["cursor"])).toEqual({ cursor: "col-resize" });
    expect(handle().element.getAttribute("role")).toBe("separator");
    expect(handle().element.getAttribute("aria-orientation")).toBe("vertical");
    expect(handle().element.getAttribute("aria-valuemin")).toBe("220");
    expect(handle().element.getAttribute("aria-valuemax")).toBe("480");
    expect(handle().element.getAttribute("aria-valuenow")).toBe("300");

    (handle().element as HTMLElement).focus();
    expect(document.activeElement).toBe(handle().element);
    expect(handle().computedStyle("outline-style")).toBe("none");
    expect(
        view
            .$('[data-happy-desktop-ui="app-shell-resize-line"]')
            .computedStyles(["background-color", "width"]),
    ).toEqual({
        "background-color": "rgb(44, 44, 46)",
        width: "2px",
    });

    press(handle(), "ArrowRight");
    await view.ready();
    expect(sidebar().bounds().width).toBe(316);
    expect(handle().element.getAttribute("aria-valuenow")).toBe("316");

    press(handle(), "ArrowLeft");
    await view.ready();
    expect(sidebar().bounds().width).toBe(300);

    press(handle(), "Home");
    await view.ready();
    expect(sidebar().bounds().width).toBe(220);

    press(handle(), "End");
    await view.ready();
    expect(sidebar().bounds().width).toBe(480);
});

it("hides and shows the sidebar while keeping the workspace DOM node mounted", async () => {
    const view = createRenderer().render(interactiveShell, shellSize);
    await view.ready();

    const workspaceBefore = view.$('[data-happy-desktop-ui="app-shell-workspace"]').element;
    expect(view.$('[data-happy-desktop-ui="app-shell-sidebar"]').computedStyle("display")).not.toBe(
        "none",
    );
    const collapse = view.$('[data-happy-desktop-ui="app-shell-sidebar-collapse"]');
    const collapseIcon = view.$(
        '[data-happy-desktop-ui="app-shell-sidebar-collapse"] [data-happy-desktop-ui="icon"]',
    );
    expect(collapseIcon.element.getAttribute("data-name")).toBe("sidebar-collapse");
    expect(collapse.computedStyles(["background-color", "border-top-width"])).toEqual({
        "background-color": "rgba(0, 0, 0, 0)",
        "border-top-width": "0px",
    });
    expect(collapseIcon.bounds()).toMatchObject({ width: 16, height: 16 });

    (collapse.element as HTMLButtonElement).click();
    await view.ready();

    // Collapsed: the sidebar stays in the DOM (identity preserved) but is hidden,
    // and a reveal control appears in its place.
    expect(view.$('[data-happy-desktop-ui="app-shell-sidebar"]').computedStyle("display")).toBe(
        "none",
    );
    const reveal = view.$('[data-happy-desktop-ui="app-shell-reveal-button"]');
    expect(reveal.element.getAttribute("aria-label")).toBe("Show sidebar");
    const revealIcon = view.$(
        '[data-happy-desktop-ui="app-shell-reveal-button"] [data-happy-desktop-ui="icon"]',
    );
    expect(revealIcon.element.getAttribute("data-name")).toBe("sidebar-expand");
    expect(reveal.computedStyles(["background-color", "border-top-width"])).toEqual({
        "background-color": "rgba(0, 0, 0, 0)",
        "border-top-width": "0px",
    });
    expect(revealIcon.bounds()).toMatchObject({ width: 16, height: 16 });
    expect(view.$('[data-happy-desktop-ui="app-shell-workspace"]').element).toBe(workspaceBefore);

    (reveal.element as HTMLButtonElement).click();
    await view.ready();

    expect(view.$('[data-happy-desktop-ui="app-shell-sidebar"]').computedStyle("display")).not.toBe(
        "none",
    );
    expect(view.$('[data-happy-desktop-ui="app-shell-workspace"]').element).toBe(workspaceBefore);
});
