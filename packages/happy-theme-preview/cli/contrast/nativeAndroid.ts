import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AuditElement, Rect } from "../../src/core/audit";
import type { Rgba } from "../../src/core/contrast";
import { packageRoot } from "../request";

/**
 * The Android app's own elements, read from the semantics dumps captured with
 * the references (`references/android/layout/<screen>.layout.json`): every
 * node's bounds in pixels at density 3, its text and type style, its role,
 * shape and test tag, in tree order with each node's depth.
 *
 * The dumps were recorded under Light; their bounds hold for every theme (the
 * layout does not change with colours), except Appearance's checkmark, which
 * sits on the row of the theme shown. Under another theme the ink is read
 * from the pixels.
 */
type LayoutNode = {
    readonly d: number;
    readonly b: readonly [number, number, number, number];
    readonly Text?: string;
    readonly font?: string;
    readonly lines?: readonly (readonly [number, number, number, number, number])[];
    readonly Role?: string;
    readonly Shape?: string;
    readonly TestTag?: string;
    readonly ContentDescription?: string;
};

const DENSITY = 3;
const SCREEN = { w: 411, h: 891 };
const GLYPH = /^[\uE000-\uF8FF]$/u;

function dp(bounds: readonly number[]): Rect {
    const [left, top, right, bottom] = bounds as [number, number, number, number];
    return {
        x: left / DENSITY,
        y: top / DENSITY,
        w: (right - left) / DENSITY,
        h: (bottom - top) / DENSITY,
    };
}

function fontOf(font: string | undefined): { size?: number; weight: number; color?: Rgba } {
    if (!font) return { weight: 400 };
    const size = Number.parseFloat(font);
    const weight = Number(/FontWeight\(weight=(\d+)\)/u.exec(font)?.[1] ?? 400);
    const color = /Color\(([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)/u.exec(font);
    return {
        size: Number.isFinite(size) ? size : undefined,
        weight,
        color: color
            ? [
                  Number(color[1]) * 255,
                  Number(color[2]) * 255,
                  Number(color[3]) * 255,
                  Number(color[4]),
              ]
            : undefined,
    };
}

/** `theme`: `light`, `dark` or a library theme's id, which decides where Appearance's checkmark is. */
export function androidElements(screen: string, theme: string): AuditElement[] {
    const nodes = JSON.parse(
        readFileSync(
            resolve(packageRoot, `references/android/layout/${screen}.layout.json`),
            "utf8",
        ),
    ) as LayoutNode[];
    const ownTheme = theme === "light";
    const parents: (LayoutNode | undefined)[] = [];
    const stack: LayoutNode[] = [];
    for (const node of nodes) {
        while (stack.length > 0 && stack.at(-1)!.d >= node.d) stack.pop();
        parents.push(stack.at(-1));
        stack.push(node);
    }
    const ancestors = (index: number) => {
        const list: LayoutNode[] = [];
        let depth = nodes[index]!.d;
        for (let at = index - 1; at >= 0 && depth > 0; at--)
            if (nodes[at]!.d < depth) {
                list.push(nodes[at]!);
                depth = nodes[at]!.d;
            }
        return list;
    };
    const pathOf = (index: number) =>
        [
            ...ancestors(index)
                .reverse()
                .map((node) => node.TestTag)
                .filter(Boolean),
            nodes[index]!.TestTag,
        ]
            .filter(Boolean)
            .slice(-3)
            .join(" › ") || screen;

    const elements: AuditElement[] = [];
    const add = (element: Omit<AuditElement, "inkPaint" | "fillPaint">) => {
        const { box } = element;
        if (box.w < 0.5 || box.h < 0.5 || box.x >= SCREEN.w || box.y >= SCREEN.h) return;
        elements.push({ ...element, inkPaint: [], fillPaint: [] });
    };
    let card: { label: string; box: Rect } | undefined;
    const cardClose = () => {
        if (card)
            add({
                kind: "panel",
                label: card.label,
                path: "agentHome.list",
                box: card.box,
                rects: [card.box],
            });
        card = undefined;
    };

    for (const [index, node] of nodes.entries()) {
        const box = dp(node.b);
        const parent = parents[index];
        const path = pathOf(index);
        const tag = node.TestTag ?? "";
        if (tag.startsWith("agentHome.row.section")) {
            cardClose();
            card = undefined;
        }
        if (node.Text !== undefined && node.Text.trim()) {
            const font = fontOf(node.font);
            const glyph = GLYPH.test(node.Text.trim());
            let rects = (node.lines ?? []).map((line) => ({
                x: box.x + line[0] / DENSITY,
                y: box.y + line[1] / DENSITY,
                w: (line[2] - line[0]) / DENSITY,
                h: (line[3] - line[1]) / DENSITY,
            }));
            if (rects.length === 0) rects = [box];
            let place = box;
            // Appearance's checkmark sits on the row of the theme shown, as the app draws it.
            if (screen === "appearance" && node.Text === "\uF21D") {
                const checked = theme === "light" ? 1 : theme === "dark" ? 2 : 3;
                const top = 104 + 1 / 3 + (checked < 3 ? checked * 56 : 168);
                place = { x: 356.67, y: top + (checked < 3 ? 17 : 21), w: 22, h: 22 };
                rects = [place];
            }
            add({
                kind: glyph ? "icon" : "text",
                label: glyph
                    ? (parent?.ContentDescription ?? parent?.TestTag ?? "glyph")
                    : node.Text.replace(/\s+/gu, " ").trim(),
                path,
                box: place,
                rects,
                ink: ownTheme ? font.color : undefined,
                fontSize: font.size,
                fontWeight: font.weight,
            });
            continue;
        }
        const small = box.w <= 64 && box.h <= 64;
        if (node.Role === "Button" && small) {
            add({
                kind: "control",
                label: node.ContentDescription ?? (tag || "button"),
                path,
                box,
                rects: [box],
            });
            // An icon button drawn as a vector, not a glyph: its picture is its icon.
            const image = nodes.findIndex(
                (candidate, at) => at > index && parents[at] === node && candidate.Role === "Image",
            );
            const picture =
                image === -1
                    ? nodes
                          .slice(index + 1)
                          .find(
                              (candidate) =>
                                  candidate.d > node.d &&
                                  candidate.Role === "Image" &&
                                  ancestors(nodes.indexOf(candidate)).includes(node),
                          )
                    : nodes[image];
            if (picture)
                add({
                    kind: "icon",
                    label: picture.ContentDescription ?? "icon",
                    path,
                    box: dp(picture.b),
                    rects: [dp(picture.b)],
                });
            continue;
        }
        if (node.Role === "Switch") continue;
        if (tag === "switch.thumb") {
            add({ kind: "indicator", label: "switch thumb", path, box, rects: [box] });
            continue;
        }
        if (parent?.Role === "Switch" && node.Shape) {
            add({ kind: "control", label: "switch", path, box, rects: [box] });
            continue;
        }
        if (!node.Shape?.startsWith("RoundedCornerShape")) continue;
        if (tag === "conversation.composer.pill") {
            add({ kind: "control", label: "message field", path, box, rects: [box] });
            continue;
        }
        if (
            parent?.TestTag?.startsWith("agentHome.row.") &&
            !parent.TestTag.startsWith("agentHome.row.section")
        ) {
            // A home row's clip: the rows of one section make one card.
            card = card
                ? { ...card, box: { ...card.box, h: box.y + box.h - card.box.y } }
                : { label: `${parent.TestTag.replace("agentHome.row.", "")} card`, box };
            continue;
        }
        if (
            box.w >= 40 &&
            box.h >= 24 &&
            !ancestors(index).some((node) => node.TestTag === "item.icon")
        )
            add({ kind: "panel", label: tag || "card", path, box, rects: [box] });
    }
    cardClose();
    return elements;
}
