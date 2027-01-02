import "./styles.css";
import { expect, it } from "vitest";
import { useState } from "react";
import {
    Sidebar,
    type SidebarCardTint,
    type SidebarItem,
    type SidebarProps,
    type SidebarReorder,
} from "./Sidebar";
import { ThemeScope } from "./ThemeScope";
import { createRenderer } from "./testing";

/*
 * A top-level folder and the rows in it stand on one card: the rows level with
 * the folder's own, no branch beside them, the card exactly as tall as what it
 * holds, open or shut, at rest and on every frame of a drag and its settle.
 */

const FOLDER: SidebarItem = { id: "folder", kind: "folder", label: "Cluster", icon: "folder" };
const ROWS: SidebarItem[] = [
    { id: "above", kind: "project", label: "Above", icon: "doc" },
    FOLDER,
    { id: "one", kind: "project", label: "Monitoring", icon: "doc", depth: 1 },
    { id: "two", kind: "channel", label: "metrics", depth: 1, unread: true },
    { id: "three", kind: "project", label: "Changes", icon: "doc", depth: 1 },
    { id: "below", kind: "project", label: "Below", icon: "doc" },
    { id: "last", kind: "project", label: "Last", icon: "doc" },
];

const TINTS: readonly (SidebarCardTint | undefined)[] = [
    undefined,
    "blue",
    "teal",
    "green",
    "orange",
    "red",
    "purple",
];

/** The rows once `id` stands after `afterId`, in the folder when `inside`. */
const place = (
    items: readonly SidebarItem[],
    id: string,
    afterId: string | null,
    inside: boolean,
): SidebarItem[] => {
    const at = items.findIndex((item) => item.id === id);
    const nested = (index: number, list: readonly SidebarItem[]) => {
        let end = index + 1;
        while (end < list.length && (list[end]!.depth ?? 0) > (list[index]!.depth ?? 0)) end += 1;
        return end;
    };
    const moved = items.slice(at, nested(at, items));
    const rest = items.filter((item) => !moved.includes(item));
    const after = rest.findIndex((item) => item.id === afterId);
    const to = afterId === null ? 0 : inside ? after + 1 : nested(after, rest);
    const placed =
        id === FOLDER.id ? moved : [{ ...moved[0]!, depth: inside ? 1 : 0 }, ...moved.slice(1)];
    return [...rest.slice(0, to), ...placed, ...rest.slice(to)];
};

function Fixture(props: {
    readonly items?: readonly SidebarItem[];
    readonly active?: string;
    readonly collapsed?: boolean;
    readonly itemCard?: SidebarProps["itemCard"];
    readonly rowSize?: SidebarProps["rowSize"];
}) {
    const [rows, setRows] = useState<readonly SidebarItem[]>(props.items ?? ROWS);
    const [collapsed, setCollapsed] = useState(props.collapsed === true);
    const reorder = (_: string, move: SidebarReorder) =>
        setRows(
            place(
                rows,
                move.id,
                move.afterId ?? move.parentId ?? null,
                move.parentId !== undefined,
            ),
        );
    return (
        <Sidebar
            activeItemId={props.active ?? ""}
            folderItemsLeave
            itemCard={props.itemCard}
            itemDragAcrossSections
            onItemCollapseToggle={() => setCollapsed(!collapsed)}
            onItemDropInto={(id, folderId) => {
                const inside = rows.filter((row) => (row.depth ?? 0) > 0);
                setRows(place(rows, id, inside[inside.length - 1]?.id ?? folderId, true));
            }}
            onItemReorder={reorder}
            onItemSelect={() => undefined}
            rowSize={props.rowSize}
            sections={[
                {
                    id: "rows",
                    acceptsDrops: true,
                    items: rows.map((row) =>
                        row.id === FOLDER.id && collapsed ? { ...row, collapsed } : row,
                    ),
                },
            ]}
            style={{ width: 280 }}
        />
    );
}

const render = (props: Parameters<typeof Fixture>[0] = {}) =>
    createRenderer().render(() => <Fixture {...props} />, { width: 304, height: 640 });

const partsOf = (root: ParentNode) => {
    const row = (id: string) => root.querySelector<HTMLElement>(`[data-item-id="${id}"]`)!;
    return {
        row,
        box: (id: string) => row(id).getBoundingClientRect(),
        card: () =>
            root
                .querySelector<HTMLElement>('[data-happy-desktop-ui="sidebar-folder-card"]')!
                .getBoundingClientRect(),
        mark: (id: string) =>
            row(id)
                .querySelector('[data-happy-desktop-ui="sidebar-item-leading"]')
                ?.getBoundingClientRect(),
        name: (id: string) =>
            row(id)
                .querySelector('[data-happy-desktop-ui="sidebar-item-label"]')!
                .getBoundingClientRect(),
    };
};

for (const rowSize of ["regular", "roomy"] as const)
    it(`stands a folder and its rows on one card, all level (${rowSize})`, async () => {
        const view = render({ rowSize });
        await view.ready();
        const { box, card, mark, name, row } = partsOf(view.container);
        expect(card().top).toBeCloseTo(box("folder").top, 1);
        expect(card().bottom).toBeCloseTo(box("three").bottom, 1);
        expect(card().width).toBeCloseTo(box("folder").width, 1);
        for (const id of ["one", "two", "three"]) {
            expect(row(id).querySelector(".happy-sidebar__item-branch")).toBeNull();
            expect(mark(id)!.left).toBeCloseTo(mark("folder")!.left, 1);
            expect(name(id).left).toBeCloseTo(name("folder").left, 1);
        }
        // What the card holds stands as far from its side as from its top.
        expect(mark("folder")!.left - card().left).toBeCloseTo((box("folder").height - 20) / 2, 1);

        // Shut, the card is its header's alone, and the header has not moved.
        const before = box("folder");
        row("folder")
            .querySelector<HTMLElement>('[data-happy-desktop-ui="sidebar-item-fold"]')!
            .click();
        await new Promise(requestAnimationFrame);
        expect(row("one")).toBeNull();
        expect(box("folder").top).toBe(before.top);
        expect(card().height).toBeCloseTo(before.height, 1);
    });

it("draws a folder without an icon as its name alone, and still says what it hides", async () => {
    const items = ROWS.map((item) =>
        item.id === FOLDER.id ? { ...item, icon: undefined, iconless: true } : item,
    );
    const view = render({ items, collapsed: true });
    await view.ready();
    const { mark, name, row, card } = partsOf(view.container);
    expect(mark("folder")).toBeUndefined();
    expect(name("folder").left - card().left).toBeCloseTo(6, 1);
    const count = row("folder").querySelector('[data-happy-desktop-ui="sidebar-item-folded"]')!;
    expect(count.textContent).toBe("3");
    expect(count.getBoundingClientRect().left).toBeGreaterThan(name("folder").right);
    row("folder")
        .querySelector<HTMLElement>('[data-happy-desktop-ui="sidebar-item-fold"]')!
        .click();
    await new Promise(requestAnimationFrame);
    // The name starts where the icons under it do.
    expect(name("folder").left).toBeCloseTo(mark("one")!.left, 1);
});

it("fits the card to a row that sizes itself", async () => {
    const items: SidebarItem[] = [
        FOLDER,
        { id: "widget", kind: "widget", label: "Status", depth: 1 },
        { id: "one", kind: "project", label: "Monitoring", icon: "doc", depth: 1 },
    ];
    const view = render({ items, itemCard: () => <div style={{ height: 117 }} /> });
    await view.ready();
    const { box, card } = partsOf(view.container);
    expect(box("widget").height).toBeGreaterThan(100);
    expect(card().bottom).toBeCloseTo(box("one").bottom, 0);
});

/** A painted colour over an opaque one, as sRGB channels. */
const painted = (...colors: readonly string[]): readonly number[] => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d")!;
    for (const color of colors) {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
    }
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
};
const luminance = (rgb: readonly number[]): number => {
    const [r, g, b] = rgb.map((value) => {
        const part = value / 255;
        return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (one: readonly number[], two: readonly number[]): number => {
    const [dark, light] = [luminance(one), luminance(two)].sort((a, b) => a - b);
    return (light! + 0.05) / (dark! + 0.05);
};

for (const mode of ["light", "dark"] as const)
    it(`keeps names readable and the selected row apart on every tint (${mode})`, async () => {
        const grounds = new Set<string>();
        for (const tint of TINTS) {
            const items = ROWS.map((item) =>
                item.id === FOLDER.id && tint ? { ...item, cardTint: tint } : item,
            );
            const view = createRenderer().render(
                () => (
                    <ThemeScope mode={mode}>
                        <Fixture active="one" items={items} />
                    </ThemeScope>
                ),
                { width: 304, height: 640 },
            );
            await view.ready();
            const { row } = partsOf(view.container);
            const ground = getComputedStyle(
                view.container.querySelector('[data-happy-desktop-ui="sidebar-folder-card"]')!,
            ).backgroundColor;
            grounds.add(painted(ground).join());
            const selected = painted(ground, getComputedStyle(row("one")).backgroundColor);
            for (const [id, under] of [
                ["folder", painted(ground)],
                ["two", painted(ground)],
                ["three", painted(ground)],
                ["one", selected],
            ] as const)
                expect(
                    contrast(painted(getComputedStyle(row(id)).color), under),
                    `${id} on ${tint ?? "neutral"}`,
                ).toBeGreaterThan(4.5);
            const apart = painted(ground).map((value, at) => Math.abs(value - selected[at]!));
            expect(Math.max(...apart), `selected on ${tint ?? "neutral"}`).toBeGreaterThan(12);
        }
        expect(grounds.size).toBe(TINTS.length);
    });

/** Carries `id` to `y` and lets go, calling `each` on every frame until it has settled. */
const carry = async (root: HTMLElement, id: string, y: number, each: () => void) => {
    const body = root.querySelector('[data-happy-desktop-ui="sidebar-body-content"]')!;
    const row = root.querySelector<HTMLElement>(`[data-item-id="${id}"]`)!;
    const start = row.getBoundingClientRect();
    const x = start.left + 80;
    const from = start.top + start.height / 2;
    const pointer = (target: Element, type: string, at: number) =>
        target.dispatchEvent(
            new PointerEvent(type, {
                bubbles: true,
                button: 0,
                buttons: type === "pointerup" ? 0 : 1,
                clientX: x,
                clientY: at,
                isPrimary: true,
                pointerId: 1,
                pointerType: "mouse",
            }),
        );
    const frame = async () => {
        await new Promise(requestAnimationFrame);
        each();
    };
    pointer(row, "pointerdown", from);
    for (let step = 1; step <= 16; step += 1) {
        pointer(body, "pointermove", from + ((y - from) * step) / 16);
        await frame();
    }
    // Rested where it is, as a row has to be over a folder's row to go into it.
    const rested = performance.now() + 300;
    while (performance.now() < rested) await frame();
    pointer(body, "pointerup", y);
    const until = performance.now() + 500;
    while (performance.now() < until) await frame();
};

it("keeps the card under its rows through every drag", async () => {
    const view = render();
    await view.ready();
    const root = view.container as HTMLElement;
    const { box, card, row } = partsOf(root);
    const held = () =>
        [...root.querySelectorAll<HTMLElement>('[data-card="item"]')].map(
            (node) => node.dataset.itemId!,
        );
    /** The card starts at its header and ends with the last row standing still on it. */
    const fits = () => {
        expect(Math.abs(card().top - box("folder").top)).toBeLessThan(0.6);
        const resting = held().filter((id) => row(id).dataset.dragging === undefined);
        const last = Math.max(...resting.map((id) => box(id).bottom));
        expect(last - card().bottom).toBeLessThan(1.5);
    };

    // Along inside the folder.
    await carry(root, "one", box("three").bottom - 4, fits);
    expect(held()).toEqual(["two", "three", "one"]);
    expect(card().bottom).toBeCloseTo(box("one").bottom, 0);

    // The folder whole, past the row under it.
    await carry(root, "folder", box("folder").top + 16 + 40, fits);
    expect(held()).toEqual(["two", "three", "one"]);
    expect(card().bottom).toBeCloseTo(box("one").bottom, 0);

    // Out of it, to the end of the list.
    await carry(root, "two", box("last").bottom + 6, fits);
    expect(held()).toEqual(["three", "one"]);
    expect(row("two").dataset.card).toBeUndefined();
    expect(card().bottom).toBeCloseTo(box("one").bottom, 0);

    // And back in, over the folder's own row.
    await carry(root, "two", box("folder").top + box("folder").height / 2, fits);
    expect(held()).toEqual(["three", "one", "two"]);
    expect(card().bottom).toBeCloseTo(box("two").bottom, 0);
}, 60_000);
