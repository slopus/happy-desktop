import "./styles.css";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { useState } from "react";
import { Sidebar, type SidebarItem, type SidebarSection } from "./Sidebar";
import { SidebarFooter } from "./SidebarFooter";
import { SidebarSpaceBar } from "./SidebarSpaceBar";
import { commandShortcut } from "./keyboardShortcut";
import { createRenderer } from "./testing";

/*
 * The new sidebar as a space draws it: tiles, a pinned list, an empty pinned
 * list, New thread over the recents, one footer. Rows are carried within and
 * across sections by hand, and every drop must land where the preview showed
 * it, once, with the lift drawn on the carried row and nothing jumping after.
 */

type Lists = Record<"icons" | "pinned" | "later" | "recents", SidebarItem[]>;

const row = (id: string, extra: Partial<SidebarItem> = {}): SidebarItem => ({
    id,
    kind: "project",
    label: id,
    placeholderSeed: id,
    action: { icon: "close", label: "Remove from sidebar", reveal: "hover" },
    ...extra,
});

const initial = (): Lists => ({
    icons: [row("tile-a", { status: "working" }), row("tile-b")],
    pinned: [row("p1"), row("p2"), row("p3")],
    later: [],
    recents: [row("draft", { meta: "Draft", trailingWidth: 32 }), row("r1"), row("r2"), row("r3")],
});

const frame = () => new Promise<number>(requestAnimationFrame);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function mount() {
    const state = {
        lists: initial(),
        selected: [] as string[],
        actions: [] as string[],
        composed: 0,
    };
    const Fixture = () => {
        const [lists, setLists] = useState(state.lists);
        state.lists = lists;
        const sections: SidebarSection[] = [
            { id: "icons", layout: "icons", acceptsDrops: false, items: lists.icons },
            { id: "pinned", acceptsDrops: true, items: lists.pinned },
            { id: "later", acceptsDrops: true, items: lists.later },
            { id: "recents", acceptsDrops: true, items: lists.recents },
        ];
        return (
            <Sidebar
                activeItemId=""
                brand={false}
                composeBeforeSectionId="recents"
                rowSize="roomy"
                composeLabel="New thread"
                composeShortcut={commandShortcut("n")}
                footer={<SidebarFooter onSettingsOpen={() => {}} />}
                itemDragAcrossSections
                onCompose={() => {
                    state.composed += 1;
                }}
                onItemAction={(id) => state.actions.push(id)}
                onItemReorder={(sectionId, move) => {
                    const key = sectionId as keyof Lists;
                    const all = Object.values(lists).flat();
                    const moved = all.find((item) => item.id === move.id)!;
                    const next = Object.fromEntries(
                        Object.entries(lists).map(([id, items]) => [
                            id,
                            items.filter((item) => item.id !== move.id),
                        ]),
                    ) as Lists;
                    const target = next[key];
                    const at =
                        move.afterId === null
                            ? 0
                            : target.findIndex((item) => item.id === move.afterId) + 1;
                    next[key] = [...target.slice(0, at), moved, ...target.slice(at)];
                    setLists(next);
                }}
                onItemSelect={(id) => state.selected.push(id)}
                searchField={{ placeholder: "Search", shortcut: commandShortcut("k") }}
                sections={sections}
                spaceBar={
                    <SidebarSpaceBar
                        activeId="home"
                        onActivate={() => {}}
                        spaces={[
                            { id: "home", name: "Home" },
                            { id: "work", name: "Work" },
                        ]}
                    />
                }
                style={{ height: "100%", width: "100%" }}
            />
        );
    };
    const view = createRenderer().render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", width: 288, height: 720 }}>
                <Fixture />
            </div>
        ),
        { width: 288, height: 720 },
    );
    return { state, view };
}

const pointer = (target: Element, type: string, x: number, y: number) =>
    target.dispatchEvent(
        new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            clientX: x,
            clientY: y,
            isPrimary: true,
            pointerId: 1,
            pointerType: "mouse",
        }),
    );

const orderOf = (lists: Lists) =>
    Object.fromEntries(
        Object.entries(lists).map(([id, items]) => [id, items.map((item) => item.id).join(",")]),
    );

/**
 * Carries `id` by hand until its middle reaches `toY`, checking every frame of
 * the hold, then lets go and waits for the glide to settle.
 */
async function carry(body: HTMLElement, id: string, toY: () => number) {
    const node = () => body.querySelector<HTMLElement>(`[data-item-id="${id}"]`)!;
    const start = node().getBoundingClientRect();
    const x = start.left + 60;
    const y = start.top + start.height / 2;
    const target = toY();
    pointer(node(), "pointerdown", x, y);
    const problems: string[] = [];
    const steps = 16;
    for (let step = 1; step <= steps; step += 1) {
        pointer(body, "pointermove", x + (step % 3) - 1, y + ((target - y) * step) / steps);
        await frame();
        await frame();
        // The lift is drawn on the carried row, wherever it is, never apart from it.
        const surface = body.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="sidebar-tree-drag-surface"][data-carried]',
        );
        const carried = node().getBoundingClientRect();
        if (surface) {
            const lift = surface.getBoundingClientRect();
            if (Math.abs(lift.top - carried.top) > 1 || Math.abs(lift.height - carried.height) > 1)
                problems.push(
                    `step ${String(step)}: lift at ${String(lift.top)}+${String(lift.height)}, row at ${String(carried.top)}+${String(carried.height)} (lift in ${surface.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId}, row in ${node().closest<HTMLElement>("[data-section-id]")?.dataset.sectionId})`,
                );
        }
        // The carried row follows the hand.
        const middle = carried.top + carried.height / 2;
        const hand = y + ((target - y) * step) / steps;
        if (step === steps && Math.abs(middle - hand) > 2)
            problems.push(`row middle ${String(middle)} is not under the hand at ${String(hand)}`);
    }
    pointer(body, "pointerup", x, target);
    await wait(700);
    // Settled: nothing moves any more.
    const tops = () =>
        [...body.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="sidebar-item"]')].map(
            (item) => `${item.dataset.itemId}:${item.getBoundingClientRect().top.toFixed(1)}`,
        );
    const settled = tops();
    await frame();
    await frame();
    await frame();
    if (tops().join() !== settled.join()) problems.push("rows still moving after the drop");
    return problems;
}

const rowTop = (body: HTMLElement, id: string, where: "above" | "below") => () => {
    const bounds = body.querySelector(`[data-item-id="${id}"]`)!.getBoundingClientRect();
    // The carried row's middle lands just past the neighbour's edge.
    return where === "above" ? bounds.top + 4 : bounds.bottom - 4;
};

const unique = (lists: Lists) => {
    const ids = Object.values(lists)
        .flat()
        .map((item) => item.id);
    return new Set(ids).size === ids.length && ids.length === 9;
};

it("carries rows within and across sections, to every kind of place, once each", async () => {
    const { state, view } = mount();
    await view.ready();
    const body = view.$('[data-happy-desktop-ui="sidebar-body-content"]').element as HTMLElement;
    const cases: [string, string, () => () => number, Record<string, string>][] = [
        [
            "within recents, to the top",
            "r3",
            () => rowTop(body, "draft", "above"),
            { pinned: "p1,p2,p3", later: "", recents: "r3,draft,r1,r2" },
        ],
        [
            "recents into the middle of pinned",
            "r1",
            () => rowTop(body, "p2", "above"),
            { pinned: "p1,r1,p2,p3", later: "", recents: "r3,draft,r2" },
        ],
        [
            "pinned to the bottom of recents",
            "p1",
            () => rowTop(body, "r2", "below"),
            { pinned: "r1,p2,p3", later: "", recents: "r3,draft,r2,p1" },
        ],
        [
            "a draft into the empty section",
            "draft",
            () => () =>
                body.querySelector('[data-section-id="later"]')!.getBoundingClientRect().top,
            { pinned: "r1,p2,p3", later: "draft", recents: "r3,r2,p1" },
        ],
        [
            "into a section with one row, after it",
            "r2",
            () => rowTop(body, "draft", "below"),
            { pinned: "r1,p2,p3", later: "draft,r2", recents: "r3,p1" },
        ],
        [
            "pinned bottom to pinned top",
            "p3",
            () => rowTop(body, "r1", "above"),
            { pinned: "p3,r1,p2", later: "draft,r2", recents: "r3,p1" },
        ],
        [
            "recents to the top of pinned",
            "p1",
            () => rowTop(body, "p3", "above"),
            { pinned: "p1,p3,r1,p2", later: "draft,r2", recents: "r3" },
        ],
        [
            "the last row out of a section, which then draws nothing",
            "r3",
            () => rowTop(body, "r2", "below"),
            { pinned: "p1,p3,r1,p2", later: "draft,r2,r3", recents: "" },
        ],
    ];
    for (const [label, id, target, expected] of cases) {
        const problems = await carry(body, id, target());
        const { icons: _icons, ...order } = orderOf(state.lists);
        expect({ label, order, problems }).toEqual({ label, order: expected, problems: [] });
        expect(unique(state.lists), label).toBe(true);
    }
});

it("draws an empty section as nothing, one footer, and New thread over the recents", async () => {
    const { view } = mount();
    await view.ready();
    const root = view.container;
    const later = root.querySelector<HTMLElement>('[data-section-id="later"]')!;
    expect(later.getBoundingClientRect().height).toBe(0);
    expect(root.querySelector('[data-happy-desktop-ui="sidebar-section-empty"]')).toBeNull();
    expect(root.querySelectorAll("footer")).toHaveLength(1);
    const footer = root.querySelector("footer")!;
    expect(footer.querySelector('[data-happy-desktop-ui="sidebar-space-bar"]')).not.toBeNull();
    expect(footer.querySelector('[aria-label="Settings"]')).not.toBeNull();
    // One row tall: the strip and the controls share it.
    expect(footer.getBoundingClientRect().height).toBeLessThanOrEqual(41);
    const compose = root.querySelector<HTMLElement>('[data-item-id="new-chat"]')!;
    const recents = root.querySelector<HTMLElement>('[data-section-id="recents"]')!;
    const divider = root.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="sidebar-compose-divider"]',
    )!;
    const pinned = root.querySelector<HTMLElement>('[data-section-id="pinned"]')!;
    expect(divider.getBoundingClientRect().top).toBeGreaterThan(
        pinned.getBoundingClientRect().bottom,
    );
    expect(compose.getBoundingClientRect().top).toBeGreaterThan(
        divider.getBoundingClientRect().top,
    );
    expect(recents.getBoundingClientRect().top).toBeGreaterThan(
        compose.getBoundingClientRect().bottom,
    );
    // The tiles stand a section's gap clear of the rows below them.
    const tiles = root.querySelector('[data-happy-desktop-ui="sidebar-icon-grid"]')!;
    const tile = tiles.querySelector('[data-happy-desktop-ui="sidebar-icon-grid-tile"]')!;
    const first = root.querySelector('[data-item-id="p1"]')!;
    expect(
        first.getBoundingClientRect().top - tiles.getBoundingClientRect().bottom,
    ).toBeGreaterThanOrEqual(12);
    // Tiles keep their size and corners.
    expect(tile.getBoundingClientRect().height).toBe(40);
    expect(getComputedStyle(tile).borderTopLeftRadius).toBe("10px");
    // Rows are Arc's: 40px tall with a 10px pill, the search field's corners
    // too, and every lane centred on the row's middle.
    for (const id of ["p1", "draft", "new-chat"]) {
        const item = root.querySelector<HTMLElement>(`[data-item-id="${id}"]`)!;
        const bounds = item.getBoundingClientRect();
        expect(bounds.height, id).toBe(40);
        expect(getComputedStyle(item).borderTopLeftRadius, id).toBe("10px");
        const middle = bounds.top + bounds.height / 2;
        for (const lane of item.querySelectorAll<HTMLElement>(
            '[data-happy-desktop-ui="avatar"], [data-happy-desktop-ui="sidebar-item-label"], [data-happy-desktop-ui="sidebar-item-action"]',
        )) {
            const box = lane.getBoundingClientRect();
            if (box.height > 0)
                expect(Math.abs(box.top + box.height / 2 - middle), id).toBeLessThan(1);
        }
    }
    const field = root.querySelector('[data-happy-desktop-ui="sidebar-search-field"]')!;
    expect(getComputedStyle(field).borderTopLeftRadius).toBe("10px");
});

it("shimmers a working tile, and offers every entry its ✕", async () => {
    const { state, view } = mount();
    await view.ready();
    const root = view.container;
    const working = root.querySelector('[data-item-id="tile-a"]')!;
    const idle = root.querySelector('[data-item-id="tile-b"]')!;
    expect(
        working.querySelector('[data-happy-desktop-ui="sidebar-icon-grid-working"]'),
    ).not.toBeNull();
    expect(idle.querySelector('[data-happy-desktop-ui="sidebar-icon-grid-working"]')).toBeNull();
    const tileRemove = idle.parentElement!.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="sidebar-icon-grid-action"]',
    )!;
    await userEvent.hover(idle);
    expect(getComputedStyle(tileRemove).opacity).toBe("1");
    await userEvent.click(tileRemove);
    const draft = root.querySelector<HTMLElement>('[data-item-id="draft"]')!;
    await userEvent.hover(draft);
    await userEvent.click(draft.querySelector('[data-happy-desktop-ui="sidebar-item-action"]')!);
    expect(state.actions).toEqual(["tile-b", "draft"]);
    // The ✕ opened nothing.
    expect(state.selected).toEqual([]);
});

it("searches the sidebar in place from its field", async () => {
    const { state, view } = mount();
    await view.ready();
    const root = view.container;
    const input = root.querySelector<HTMLInputElement>(
        '[data-happy-desktop-ui="sidebar-search-input"]',
    )!;
    const browse = root.querySelector<HTMLElement>('[data-happy-desktop-ui="sidebar-browse"]')!;
    const results = () =>
        [
            ...root.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="sidebar-search-results"] [data-happy-desktop-ui="sidebar-item"]',
            ),
        ].map((item) => item.dataset.itemId);
    // ⌘K focuses the field.
    window.dispatchEvent(
        new KeyboardEvent("keydown", {
            bubbles: true,
            code: "KeyK",
            key: "k",
            ctrlKey: commandShortcut("k").modifier === "Control",
            metaKey: commandShortcut("k").modifier === "Meta",
        }),
    );
    expect(document.activeElement).toBe(input);
    await userEvent.type(input, "r");
    expect(results()).toEqual(["r1", "r2", "r3", "draft"]);
    expect(browse.getBoundingClientRect().height).toBe(0);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(state.selected).toEqual(["r3"]);
    expect(input.value).toBe("");
    expect(results()).toEqual([]);
    await userEvent.type(input, "zzz");
    expect(root.querySelector('[data-happy-desktop-ui="sidebar-search-empty"]')).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(input.value).toBe("");
    expect(root.querySelector('[data-item-id="p1"]')!.getBoundingClientRect().height).toBe(40);
});
