import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AuditElement, Rect } from "../../src/core/audit";
import { hexParse, type Rgba } from "../../src/core/contrast";
import { packageRoot } from "../request";

/**
 * The iOS app's own elements, read from the view dumps captured with the
 * references (`references/ios/views/`, see `notes.md`): labels, the home rows'
 * drawings, the chat's plans, template images, the braille signals, the glass
 * buttons, the settings cards and switches. Frames are window points.
 *
 * A dump records one theme. Its frames hold for every theme of the same
 * screen (the layout does not change with colours), so a screen captured
 * without a dump of its own uses the Light dump's frames, and its ink is read
 * from the pixels. Appearance under a library theme lists one more row (the
 * theme): the Light dump's frames below the first card move down by that row.
 */
type ViewNode = {
    readonly class: string;
    readonly frame: readonly [number, number, number, number];
    readonly alpha?: number;
    readonly hidden?: boolean;
    readonly subviews?: readonly ViewNode[];
    readonly text?: string;
    readonly textColor?: string;
    readonly font?: Font;
    readonly image?: { readonly size: readonly [number, number]; readonly template: boolean };
    readonly tintColor?: string;
    readonly backgroundColor?: string;
    readonly cornerRadius?: number;
    readonly layers?: readonly {
        readonly frame: readonly number[];
        readonly hasContents?: boolean;
        readonly layers?: unknown[];
    }[];
    readonly drawing?: SidebarDrawing;
    readonly plan?: ChatPlan;
};

type Font = { readonly name: string; readonly pointSize: number };
type Resolved = { readonly resolved: string; readonly role: string };
type Frame4 = readonly [number, number, number, number];

type SidebarDrawing = {
    readonly origin: readonly [number, number];
    readonly sectionHeading?: { readonly color: string; readonly font: Font };
    readonly title?: readonly {
        readonly color: string;
        readonly font: Font;
        readonly text: string;
    }[];
    readonly entry: {
        readonly drawing: {
            readonly frame: Record<string, unknown> & {
                readonly label?: Frame4;
                readonly add?: Frame4;
                readonly box?: Frame4;
                readonly trailing?: Frame4;
                readonly cell?: { readonly separator: Frame4 | null } | null;
            };
            readonly row: {
                readonly kind: string;
                readonly label: string;
                readonly badge?: string;
            };
        };
    };
};

type TextLayout = {
    readonly lines: readonly {
        readonly rect: Frame4;
        readonly text: string;
        readonly used: Frame4;
    }[];
    readonly runs: readonly { readonly color: string; readonly font: Font }[];
};

type PlanItem = {
    readonly box?: { readonly frame: Frame4; readonly fill: Resolved | null };
    readonly text?: readonly [TextLayout, Frame4];
    readonly icon?: readonly [{ readonly name: string }, number, Frame4, Resolved];
    readonly delivery?: readonly [unknown, Frame4];
    readonly scroller?: readonly [
        { readonly items: readonly PlanItem[] },
        readonly [Frame4, ...unknown[]],
        ...unknown[],
    ];
};

type ChatPlan = { readonly origin: readonly [number, number]; readonly items: readonly PlanItem[] };

const SCREEN: Rect = { x: 0, y: 0, w: 402, h: 874 };

function rect(frame: readonly number[], dx = 0, dy = 0): Rect {
    return { x: frame[0]! + dx, y: frame[1]! + dy, w: frame[2]!, h: frame[3]! };
}

function onScreen(box: Rect): boolean {
    return (
        box.w > 0.5 &&
        box.h > 0.5 &&
        box.x < SCREEN.w &&
        box.y < SCREEN.h &&
        box.x + box.w > 0 &&
        box.y + box.h > 0
    );
}

function weightOf(name: string): number {
    if (/Bold/u.test(name) && !/SemiBold/u.test(name)) return 700;
    if (/SemiBold/u.test(name)) return 600;
    if (/Medium/u.test(name)) return 500;
    return 400;
}

function inkOf(hex: string | undefined, known: boolean): Rgba | undefined {
    return known && hex ? hexParse(hex) : undefined;
}

/** The dump for `screen` under `theme`, and whether it was recorded under that theme. */
export function iosDump(
    screen: string,
    theme: string,
): { root: ViewNode; ownTheme: boolean } | undefined {
    const dir = resolve(packageRoot, "references/ios/views");
    for (const [file, ownTheme] of [
        [`views-${screen}-${theme}.json`, true],
        [`views-${screen}-light.json`, theme === "light"],
    ] as const) {
        const path = resolve(dir, file);
        if (existsSync(path))
            return {
                root: (JSON.parse(readFileSync(path, "utf8")) as { root: ViewNode }).root,
                ownTheme,
            };
    }
    return undefined;
}

/**
 * Every element of one screen. `ownTheme`: the dump was recorded under the
 * screenshot's theme, so its colours are the ink; else the ink is read from
 * the pixels. `extraRow`: Appearance lists a library theme (one row more).
 */
export function iosElements(
    root: ViewNode,
    ownTheme: boolean,
    extraRow: string | undefined,
): AuditElement[] {
    const elements: AuditElement[] = [];
    const add = (element: Omit<AuditElement, "inkPaint" | "fillPaint"> & { paint?: string[] }) => {
        if (!onScreen(element.box)) return;
        const { paint, ...rest } = element;
        elements.push({ ...rest, inkPaint: paint ?? [], fillPaint: paint ?? [] });
    };
    // The extra row of Appearance's first card: everything under the card moves down one row.
    const shift = (box: Rect): Rect => (extraRow && box.y >= 280 ? { ...box, y: box.y + 52 } : box);
    const grow = (box: Rect): Rect =>
        extraRow && box.x === 16 && box.y === 124 && box.h === 156 ? { ...box, h: 208 } : box;
    let section = "";
    let card: Rect | undefined;
    const cardClose = () => {
        if (card)
            add({
                kind: "panel",
                label: `${section} card`,
                path: "home",
                box: card,
                rects: [card],
            });
        card = undefined;
    };

    const walk = (node: ViewNode, path: string) => {
        if (node.hidden || (node.alpha ?? 1) < 0.01) return;
        const box = grow(shift(rect(node.frame)));
        const here = `${path} › ${node.class}`;
        if (node.drawing) sidebarItem(node.drawing);
        else if (node.plan && node.class === "ChatPlanView") chatPlan(node.plan, here);
        else if (node.text && /Label/u.test(node.class) && !/Archive|Remove/u.test(node.text)) {
            const font = node.font;
            // The checkmark is on the row of the theme shown.
            const placed = extraRow && node.text === "✓" ? { ...box, y: 295 } : box;
            add({
                kind: "text",
                label: node.text.replace(/\s+/gu, " ").trim(),
                path: here,
                box: placed,
                rects: [placed],
                ink: inkOf(node.textColor, ownTheme),
                fontSize: font?.pointSize,
                fontWeight: font ? weightOf(font.name) : undefined,
            });
        } else if (node.class === "UIImageView" && node.image) {
            // Glyphs, not pictures: a template image, or one no bigger than a glyph.
            const [w, h] = node.image.size;
            // The picture at its own size in the middle of its frame: a tile's frame
            // also holds the tile's rounded corners.
            const glyph: Rect = {
                x: box.x + Math.max(0, (box.w - w) / 2),
                y: box.y + Math.max(0, (box.h - h) / 2),
                w: Math.min(w, box.w),
                h: Math.min(h, box.h),
            };
            if (node.image.template ? w <= 32 && h <= 32 : w <= 24 && h <= 24)
                add({
                    kind: "icon",
                    label: "glyph",
                    path: here,
                    box: glyph,
                    rects: [glyph],
                    ink: inkOf(node.tintColor, ownTheme && node.image.template),
                });
        } else if (node.class === "BrailleView" && node.layers) {
            const dots = node.layers
                .filter((layer) => layer.hasContents)
                .map((layer) => rect(layer.frame));
            if (dots.length > 0) {
                const left = Math.min(...dots.map((dot) => dot.x));
                const top = Math.min(...dots.map((dot) => dot.y));
                const span: Rect = {
                    x: left,
                    y: top,
                    w: Math.max(...dots.map((dot) => dot.x + dot.w)) - left,
                    h: Math.max(...dots.map((dot) => dot.y + dot.h)) - top,
                };
                add({
                    kind: "icon",
                    label: "working signal (braille)",
                    path: here,
                    box: span,
                    rects: [span],
                    ink: inkOf(node.tintColor, ownTheme),
                });
            }
        } else if (node.class === "UIPlatformGlassInteractionView") {
            add({ kind: "control", label: "glass button", path: here, box, rects: [box] });
        } else if (node.class === "AccountSwitcherButton" && node.layers?.[0]) {
            const glass = rect(node.layers[0].frame);
            add({
                kind: "control",
                label: "server picker",
                path: here,
                box: glass,
                rects: [glass],
            });
        } else if (node.class === "AgentInputCardView") {
            add({ kind: "control", label: "message field", path: here, box, rects: [box] });
        } else if (node.class === "SettingsCardView") {
            add({ kind: "panel", label: "settings card", path: here, box, rects: [box] });
        } else if (node.class === "UISwitch") {
            add({ kind: "control", label: "switch", path: here, box, rects: [box] });
            // Its thumb: the white knob, smaller than the track, drawn over it.
            const knobs: ViewNode[] = [];
            const find = (child: ViewNode) => {
                const [, , w, h] = child.frame;
                if (child.backgroundColor && w < box.w && h < box.h && !child.hidden)
                    knobs.push(child);
                for (const next of child.subviews ?? []) find(next);
            };
            for (const child of node.subviews ?? []) find(child);
            for (const knob of knobs) {
                const thumb = grow(shift(rect(knob.frame)));
                add({
                    kind: "indicator",
                    label: "switch thumb",
                    path: here,
                    box: thumb,
                    rects: [thumb],
                });
            }
        }
        for (const child of node.subviews ?? [])
            walk(child, node.subviews!.length > 1 ? here : path);
    };

    function sidebarItem(drawing: SidebarDrawing) {
        const [ox, oy] = drawing.origin;
        const { frame, row } = drawing.entry.drawing;
        if (row.kind === "section") {
            cardClose();
            section = row.label;
            if (frame.label && drawing.sectionHeading)
                add({
                    kind: "text",
                    label: row.label.toUpperCase(),
                    path: `home › ${row.label}`,
                    box: rect(frame.label, ox, oy),
                    rects: [rect(frame.label, ox, oy)],
                    ink: inkOf(drawing.sectionHeading.color, ownTheme),
                    fontSize: drawing.sectionHeading.font.pointSize,
                    fontWeight: weightOf(drawing.sectionHeading.font.name),
                });
            if (frame.add)
                add({
                    kind: "icon",
                    label: "add",
                    path: `home › ${row.label}`,
                    box: rect(frame.add, ox, oy),
                    rects: [rect(frame.add, ox, oy)],
                });
            return;
        }
        if (frame.box) {
            const cell = rect(frame.box, ox, oy);
            card = card ? { x: card.x, y: card.y, w: card.w, h: cell.y + cell.h - card.y } : cell;
        }
        const title = drawing.title?.[0];
        if (frame.label && title)
            add({
                kind: "text",
                label: drawing.title!.map((run) => run.text).join(""),
                path: `home › ${section}`,
                box: rect(frame.label, ox, oy),
                rects: [rect(frame.label, ox, oy)],
                ink: inkOf(title.color, ownTheme),
                fontSize: title.font.pointSize,
                fontWeight: weightOf(title.font.name),
            });
        if (frame.trailing)
            add({
                kind: "icon",
                label: "badge",
                path: `home › ${section}`,
                box: rect(frame.trailing, ox, oy),
                rects: [rect(frame.trailing, ox, oy)],
            });
    }

    function chatPlan(plan: ChatPlan, path: string) {
        const [ox, oy] = plan.origin;
        for (const item of plan.items) planItem(item, ox, oy, path);
    }

    function planItem(item: PlanItem, ox: number, oy: number, path: string) {
        if (item.box) {
            const box = rect(item.box.frame, ox, oy);
            const paint =
                item.box.fill && item.box.fill.role !== "none" ? [item.box.fill.role] : [];
            const kind =
                box.w < 6 && box.h < 6 ? "icon" : box.w >= 40 && box.h >= 24 ? "panel" : "control";
            add({
                kind,
                label: kind === "icon" ? "dot" : kind === "panel" ? "box" : "button",
                path,
                box,
                rects: [box],
                ink: kind === "icon" ? inkOf(item.box.fill?.resolved, ownTheme) : undefined,
                paint,
            });
        }
        if (item.text) {
            const [layout, frame] = item.text;
            const run = layout.runs[0];
            // One colour: its ink is the run's; several (code), the pixels say.
            const single = new Set(layout.runs.map((candidate) => candidate.color)).size === 1;
            for (const line of layout.lines) {
                const words = line.text.replace(/\s+/gu, " ").trim();
                if (!words) continue;
                const box = rect(
                    [line.used[0] + frame[0], line.used[1] + frame[1], line.used[2], line.used[3]],
                    ox,
                    oy,
                );
                add({
                    kind: "text",
                    label: words,
                    path,
                    box,
                    rects: [box],
                    ink: single ? inkOf(run?.color, ownTheme) : undefined,
                    fontSize: run?.font.pointSize,
                    fontWeight: run ? weightOf(run.font.name) : undefined,
                });
            }
        }
        if (item.icon) {
            const [glyph, , frame, tint] = item.icon;
            const box = rect(frame, ox, oy);
            add({
                kind: "icon",
                label: glyph.name,
                path,
                box,
                rects: [box],
                ink: inkOf(tint.resolved, ownTheme),
                paint: tint.role !== "none" ? [tint.role] : [],
            });
        }
        if (item.delivery) {
            const box = rect(item.delivery[1], ox, oy);
            add({ kind: "icon", label: "delivery ticks", path, box, rects: [box] });
        }
        if (item.scroller) {
            const [nested, place] = item.scroller;
            const frame = place[0];
            for (const child of nested.items) planItem(child, ox + frame[0], oy + frame[1], path);
        }
    }

    walk(root, "window");
    cardClose();
    if (extraRow) {
        const row: Rect = { x: 32, y: 295, w: 317, h: 22 };
        add({
            kind: "text",
            label: extraRow,
            path: "window › SettingsCardView",
            box: row,
            rects: [row],
            fontSize: 17,
            fontWeight: 400,
        });
    }
    return dedupe(elements);
}

/** The row view and its plan view both carry the same drawing: each element once. */
function dedupe(elements: readonly AuditElement[]): AuditElement[] {
    const seen = new Set<string>();
    return elements.filter((element) => {
        const key = `${element.kind}|${element.label}|${Math.round(element.box.x)}|${Math.round(element.box.y)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
