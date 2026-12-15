import "./styles.css";
import { useState } from "react";
import { flushSync } from "react-dom";
import { afterEach, expect, it, vi } from "vitest";
import { Sidebar, SIDEBAR_ROW_GAP, type SidebarItem } from "./Sidebar";
import { createRenderer } from "./testing";

/*
 * Making a row active never scrolls the body. When the active row is off
 * screen, an arrow over the edge it lies past points at it, and pressing it
 * glides the row in, gently at both ends, to stand five rows clear of that
 * edge — centred where the body is too short for that, and stopped by the
 * list's own ends. Reduced motion lands at once, and the reader's own
 * scrolling stops a glide.
 */

const row = (id: string): SidebarItem => ({ icon: "doc", id, kind: "view", label: id });

const ROWS: SidebarItem[] = Array.from({ length: 60 }, (_, index) => row(`row-${String(index)}`));

type Control = {
    readonly activate: (id: string) => void;
    readonly add: (id: string) => void;
};

/**
 * The sidebar under test, `height` tall. `floor` is the room the list keeps
 * under its last row; the sidebar's own is deeper than the reveal's margin.
 */
const render = async (height = 500, floor?: string) => {
    let control: Control | undefined;
    const Fixture = () => {
        const [rows, setRows] = useState(ROWS);
        const [active, setActive] = useState("row-0");
        control = {
            activate: setActive,
            add: (id) => setRows((current) => [row(id), ...current]),
        };
        return (
            <div style={{ display: "flex", flexDirection: "column", height, width: 300 }}>
                <Sidebar
                    activeItemId={active}
                    onItemSelect={() => {}}
                    sections={[{ id: "work", items: rows }]}
                    style={{
                        width: "100%",
                        ...(floor === undefined ? {} : { "--happy-sidebar-floor": floor }),
                    }}
                />
            </div>
        );
    };
    const rendered = createRenderer().render(() => <Fixture />, { width: 300, height });
    await rendered.ready();
    const root = rendered.container;
    const viewport = root.querySelector<HTMLElement>(".happy-sidebar__body-viewport")!;
    const rect = (id: string) =>
        root.querySelector<HTMLElement>(`[data-item-id="${id}"]`)!.getBoundingClientRect();
    return {
        /** Makes a row active, which scrolls nothing. */
        activate: async (id: string) => {
            flushSync(() => control!.activate(id));
            await frames();
        },
        add: async (id: string) => {
            flushSync(() => control!.add(id));
            await frames();
        },
        /** Which arrow shows, if any. */
        arrow: () =>
            root.querySelector<HTMLElement>(".happy-sidebar__active-arrow:not([hidden])")?.dataset
                .edge,
        /** Presses the arrow that shows and lets its glide finish. */
        press: async () => {
            pressArrow(root);
            await settle();
        },
        pressNow: () => pressArrow(root),
        control: () => control!,
        margin: () => 5 * (rect("row-0").height + SIDEBAR_ROW_GAP),
        max: () => viewport.scrollHeight - viewport.clientHeight,
        rect,
        scrollTo: async (top: number) => {
            viewport.scrollTop = top;
            await frames(2);
        },
        view: () => viewport.getBoundingClientRect(),
        viewport,
    };
};

const pressArrow = (root: HTMLElement) =>
    root.querySelector<HTMLElement>(".happy-sidebar__active-arrow:not([hidden]) button")!.click();

const frames = async (count = 3) => {
    for (let index = 0; index < count; index += 1)
        await new Promise((done) => requestAnimationFrame(() => done(undefined)));
};

/** The glide clock advances at most 1/60 second per frame. Wait for both
 * its longest duration and enough painted frames to cover a slow renderer. */
const settle = async () => {
    await Promise.all([new Promise((done) => setTimeout(done, 600)), frames(26)]);
    await frames();
};

afterEach(() => {
    vi.restoreAllMocks();
});

it("never scrolls for a row made active, and shows no arrow for one on screen", async () => {
    const view = await render();
    const seen: number[] = [];
    view.viewport.addEventListener("scroll", () => seen.push(view.viewport.scrollTop));
    await view.activate("row-8");
    expect(view.arrow()).toBeUndefined();
    await view.activate("row-30");
    await settle();
    expect(seen).toEqual([]);
    expect(view.arrow()).toBe("bottom");
});

it("points up at an active row above, and follows the reader's scrolling", async () => {
    const view = await render();
    await view.activate("row-2");
    await view.scrollTo(600);
    expect(view.arrow()).toBe("top");
    await view.scrollTo(0);
    expect(view.arrow()).toBeUndefined();
    await view.add("joined");
    await view.activate("joined");
    expect(view.arrow()).toBeUndefined();
});

it("stands a row below five rows clear of the bottom, and one above the same at the top", async () => {
    const view = await render();
    await view.activate("row-30");
    await view.press();
    expect(view.view().bottom - view.rect("row-30").bottom).toBeCloseTo(view.margin(), 0);
    expect(view.arrow()).toBeUndefined();

    await view.scrollTo(view.viewport.scrollTop + 600);
    await view.activate("row-30");
    expect(view.arrow()).toBe("top");
    await view.press();
    expect(view.rect("row-30").top - view.view().top).toBeCloseTo(view.margin(), 0);
});

it("stops at the list's own ends", async () => {
    const view = await render(500, "0px");
    await view.activate("row-58");
    await view.press();
    expect(view.viewport.scrollTop).toBeCloseTo(view.max(), 0);
    await view.activate("row-2");
    await view.press();
    expect(view.viewport.scrollTop).toBe(0);
});

it("centres the row where the body is too short for the margin", async () => {
    const view = await render(300);
    expect(view.view().height).toBeLessThan(view.rect("row-0").height + 2 * view.margin());
    await view.activate("row-30");
    await view.press();
    const box = view.rect("row-30");
    const above = box.top - view.view().top;
    const below = view.view().bottom - box.bottom;
    expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
});

it("glides there over a few frames, and lands at once under reduced motion", async () => {
    const view = await render();
    await view.activate("row-30");
    view.pressNow();
    await frames(2);
    const midway = view.viewport.scrollTop;
    await settle();
    const target = view.viewport.scrollTop;
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(target);

    const query = window.matchMedia.bind(window);
    vi.spyOn(window, "matchMedia").mockImplementation((media) =>
        media === "(prefers-reduced-motion: reduce)"
            ? ({ matches: true, media } as MediaQueryList)
            : query(media),
    );
    await view.activate("row-2");
    view.pressNow();
    expect(view.viewport.scrollTop).toBe(0);
});

it("lets the reader's own scrolling stop a glide where it stands", async () => {
    const view = await render();
    await view.activate("row-40");
    view.pressNow();
    await frames(2);
    view.viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 10 }));
    // WebKit may still apply the scroll written just before the wheel.
    await frames(1);
    const stopped = view.viewport.scrollTop;
    await settle();
    expect(view.viewport.scrollTop).toBe(stopped);
    expect(view.rect("row-40").bottom).toBeGreaterThan(view.view().bottom);
});
