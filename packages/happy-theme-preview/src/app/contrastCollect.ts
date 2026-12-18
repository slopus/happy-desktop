import type { Rgba } from "../core/contrast";
import type { AuditElement, Rect } from "../core/audit";

/**
 * The page's side of the contrast audit (`contrast`, `shot`): finds every
 * element a screen draws, with its computed colours, and hides the ink so the
 * CLI can photograph what each text and icon sits on.
 *
 * Elements are classified by what they are, read from the DOM: text (an
 * element's own words, or a field's value), icons (an icon-font glyph, an SVG),
 * controls (buttons, fields, switches, badges with a fill or a border),
 * indicators (`aria-selected`, `aria-current`, `aria-checked`), panels (a fill
 * other than the surface under it) and hairline dividers. The phone replicas
 * name what the DOM cannot say with `data-audit` (`icon`, `control`, `panel`,
 * `indicator`, `floor`, `skip`), `data-audit-label` and `data-audit-group` (several
 * boxes drawn as one mark, as the braille dots are).
 *
 * Each element carries the CSS custom properties its colours come from
 * (`--text`, `--ios-rowText`, `--a-surface`), followed through every property
 * that refers to another; the CLI turns them into roles and app tokens.
 */
export type CollectedElement = Omit<AuditElement, "inkPaint" | "fillPaint"> & {
    readonly inkVars: readonly string[];
    readonly fillVars: readonly string[];
};

export type ContrastCollector = {
    collect(rootSelector: string): CollectedElement[];
    /** Hides (or shows again) every text and icon `collect` found. */
    inkHide(hidden: boolean): void;
};

declare global {
    interface Window {
        __HAPPY_CONTRAST__?: ContrastCollector;
    }
}

const ICON_FONT = /Ionicons|Octicons/iu;
const INTERACTIVE =
    "button, input, textarea, select, [role=button], [role=switch], [role=checkbox], [role=radio], [role=tab], [role=textbox], [contenteditable=true]";
const SELECTED =
    "[aria-selected=true], [aria-current]:not([aria-current=false]), [aria-checked=true]";
/** A panel is at least this big; anything smaller with a fill is a mark or a swatch. */
const PANEL_MIN = { w: 40, h: 24 };
const HIDE_STYLE_ID = "happy-contrast-ink-hidden";

let canvasContext: CanvasRenderingContext2D | undefined;

/** Any CSS colour as red, green, blue and alpha, through a canvas so every syntax resolves. */
function colorParse(value: string): Rgba | undefined {
    if (!value || value === "transparent" || value === "none") return undefined;
    if (!canvasContext) {
        const canvas = document.createElement("canvas");
        canvas.width = 1;
        canvas.height = 1;
        canvasContext = canvas.getContext("2d", { willReadFrequently: true }) ?? undefined;
    }
    const context = canvasContext!;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "#00000000";
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    if (!alpha) return undefined;
    return [red!, green!, blue!, alpha! / 255];
}

function withOpacity(color: Rgba | undefined, opacity: number): Rgba | undefined {
    if (!color) return undefined;
    const alpha = color[3] * opacity;
    return alpha < 0.01 ? undefined : [color[0], color[1], color[2], alpha];
}

/** Every opacity from the element up to the screen's root, multiplied. */
function opacityOf(element: Element, root: Element): number {
    let opacity = 1;
    for (let at: Element | null = element; at; at = at.parentElement) {
        opacity *= Number(getComputedStyle(at).opacity);
        if (at === root) break;
    }
    return opacity;
}

/** Every custom property each rule and inline style refers to, by property name. */
type VarIndex = {
    readonly rules: readonly CSSStyleRule[];
    /** `--a` → the custom properties its own values name. */
    readonly chains: ReadonlyMap<string, ReadonlySet<string>>;
};

function varsIn(value: string): string[] {
    return [...value.matchAll(/var\(\s*--([\w-]+)/gu)].map((match) => match[1]!);
}

function varIndex(root: Element): VarIndex {
    const rules: CSSStyleRule[] = [];
    const chains = new Map<string, Set<string>>();
    const note = (style: CSSStyleDeclaration) => {
        for (let index = 0; index < style.length; index++) {
            const name = style[index]!;
            if (!name.startsWith("--")) continue;
            const refs = varsIn(style.getPropertyValue(name));
            if (refs.length === 0) continue;
            const set = chains.get(name.slice(2)) ?? new Set();
            for (const ref of refs) set.add(ref);
            chains.set(name.slice(2), set);
        }
    };
    const walk = (list: CSSRuleList) => {
        for (const rule of Array.from(list)) {
            if (rule instanceof CSSStyleRule) {
                rules.push(rule);
                note(rule.style);
            }
            if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules)
                walk((rule as CSSGroupingRule).cssRules);
        }
    };
    for (const sheet of Array.from(document.styleSheets)) {
        try {
            walk(sheet.cssRules);
        } catch {
            // A sheet from another origin: nothing of ours.
        }
    }
    for (const element of [root, ...Array.from(root.querySelectorAll("[style]"))])
        note((element as HTMLElement).style);
    return { rules, chains };
}

const matched = new WeakMap<Element, CSSStyleRule[]>();

function matchedRules(element: Element, index: VarIndex): CSSStyleRule[] {
    const known = matched.get(element);
    if (known) return known;
    const rules = index.rules.filter((rule) => {
        try {
            return element.matches(rule.selectorText);
        } catch {
            return false;
        }
    });
    matched.set(element, rules);
    return rules;
}

/**
 * The custom properties behind `properties` of `element`: named in its inline
 * style or a rule it matches (for inherited `color`, the nearest ancestor that
 * sets it), and every property those name in turn.
 */
function varsOf(
    element: Element,
    properties: readonly string[],
    index: VarIndex,
    root: Element,
    inherited: boolean,
): string[] {
    const found = new Set<string>();
    const fromStyle = (style: CSSStyleDeclaration) => {
        for (const property of properties)
            for (const name of varsIn(style.getPropertyValue(property))) found.add(name);
    };
    for (let at: Element | null = element; at; at = at.parentElement) {
        fromStyle((at as HTMLElement).style);
        for (const rule of matchedRules(at, index)) fromStyle(rule.style);
        if (found.size > 0 || !inherited || at === root) break;
    }
    const queue = [...found];
    while (queue.length > 0) {
        const name = queue.shift()!;
        for (const next of index.chains.get(name) ?? []) {
            if (found.has(next)) continue;
            found.add(next);
            queue.push(next);
        }
    }
    return [...found];
}

function rectFrom(rect: DOMRect, origin: DOMRect): Rect {
    return { x: rect.left - origin.left, y: rect.top - origin.top, w: rect.width, h: rect.height };
}

function ownText(element: Element): string {
    let text = "";
    for (const node of Array.from(element.childNodes))
        if (node.nodeType === Node.TEXT_NODE) text += node.textContent ?? "";
    return text.replace(/\s+/gu, " ").trim();
}

/** All the words inside, shortened: what a button or a row says. */
function shortText(element: Element): string {
    // Icon-font glyphs are private-use characters: not words.
    const text = (element.textContent ?? "")
        .replace(/[\uE000-\uF8FF]/gu, "")
        .replace(/\s+/gu, " ")
        .trim();
    return text.length > 40 ? `${text.slice(0, 39)}…` : text;
}

function textRects(element: Element, origin: DOMRect): Rect[] {
    const rects: Rect[] = [];
    for (const node of Array.from(element.childNodes)) {
        if (node.nodeType !== Node.TEXT_NODE || !(node.textContent ?? "").trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of Array.from(range.getClientRects()))
            if (rect.width > 0.5 && rect.height > 0.5) rects.push(rectFrom(rect, origin));
    }
    return rects;
}

/** A short, readable name for one element in a path. */
function step(element: Element): string {
    const labelled = element.getAttribute("data-audit-label");
    if (labelled) return labelled;
    const testId = element.getAttribute("data-testid");
    if (testId) return testId;
    const aria = element.getAttribute("aria-label");
    if (aria) return aria;
    const className = Array.from(element.classList).find(
        (name) => !/^(?:ios-[bt]|ios-g|a-abs|a-words|happy-theme)/u.test(name),
    );
    if (className) return className;
    return element.tagName.toLowerCase();
}

function pathOf(element: Element, root: Element): string {
    const steps: string[] = [];
    for (
        let at = element.parentElement;
        at && at !== root && steps.length < 3;
        at = at.parentElement
    ) {
        const name = step(at);
        if (name !== "div" && name !== "span" && steps.at(-1) !== name) steps.unshift(name);
    }
    steps.push(step(element));
    return steps.join(" › ");
}

function visible(element: Element): boolean {
    const style = getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none";
}

/** Text for screen readers only: clipped to nothing, or inside a box of a pixel or less that hides its overflow. */
function visuallyHidden(element: Element, root: Element): boolean {
    for (let at: Element | null = element; at && at !== root; at = at.parentElement) {
        const style = getComputedStyle(at);
        if (style.clip && style.clip !== "auto" && /rect\(0(?:px)?,? 0(?:px)?/u.test(style.clip))
            return true;
        if (/inset\(50%\)/u.test(style.clipPath)) return true;
        const rect = at.getBoundingClientRect();
        if (style.overflow === "hidden" && rect.width <= 1 && rect.height <= 1) return true;
    }
    return false;
}

/** An element's own fill: its background colour, or opaque when a gradient or image paints it. */
function fillOf(style: CSSStyleDeclaration): Rgba | undefined {
    const color = colorParse(style.backgroundColor);
    if (style.backgroundImage && style.backgroundImage !== "none") {
        const [red, green, blue] = color ?? [0, 0, 0];
        return [red, green, blue, 1];
    }
    return color;
}

function borderOf(style: CSSStyleDeclaration): Rgba | undefined {
    for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
        const width = Number.parseFloat(
            style.getPropertyValue(`border-${side.toLowerCase()}-width`),
        );
        if (width > 0 && style.getPropertyValue(`border-${side.toLowerCase()}-style`) !== "none") {
            const color = colorParse(style.getPropertyValue(`border-${side.toLowerCase()}-color`));
            if (color) return color;
        }
    }
    return undefined;
}

/** The ink of a mark drawn with boxes: its fill, its border, or its pseudo-elements'. */
function boxInk(element: Element): Rgba | undefined {
    for (const pseudo of [null, "::before", "::after"]) {
        const style = getComputedStyle(element, pseudo);
        if (pseudo && style.content === "none") continue;
        const ink = colorParse(style.backgroundColor) ?? borderOf(style);
        if (ink) return ink;
    }
    return undefined;
}

function svgInk(svg: Element): Rgba | undefined {
    for (const shape of Array.from(
        svg.querySelectorAll("path, circle, rect, line, polyline, polygon, g"),
    )) {
        const style = getComputedStyle(shape);
        const ink =
            colorParse(style.fill === "none" ? "" : style.fill) ??
            colorParse(style.stroke === "none" ? "" : style.stroke);
        if (ink) return ink;
    }
    return undefined;
}

/**
 * Whether something painted above the element covers most of it: a text
 * scrolled under the dock, say. Sampled at the middle of each of its rects.
 */
function covered(element: Element, rects: readonly Rect[], origin: DOMRect): boolean {
    let hidden = 0;
    for (const rect of rects) {
        const x = origin.left + rect.x + rect.w / 2;
        const y = origin.top + rect.y + rect.h / 2;
        for (const above of document.elementsFromPoint(x, y)) {
            if (above === element || element.contains(above)) break;
            if (above.contains(element)) break;
            const fill = fillOf(getComputedStyle(above));
            if (fill && fill[3] > 0.5) {
                hidden++;
                break;
            }
        }
    }
    return hidden * 2 > rects.length;
}

function collect(rootSelector: string): CollectedElement[] {
    const root = document.querySelector(rootSelector);
    if (!root) throw new Error(`contrast: no ${rootSelector} on the page`);
    const origin = root.getBoundingClientRect();
    const index = varIndex(root);
    const elements: CollectedElement[] = [];
    const groups = new Map<string, Element[]>();
    const all = [root, ...Array.from(root.querySelectorAll("*"))];
    // The nearest surface above each element: what a panel is told apart from.
    const surfaceOf = new Map<Element, { fill: Rgba; vars: string }>();

    for (const element of all) {
        if (!visible(element)) continue;
        const bounds = element.getBoundingClientRect();
        if (bounds.width < 0.5 || bounds.height < 0.5) continue;
        const box = rectFrom(bounds, origin);
        if (
            box.x >= origin.width ||
            box.y >= origin.height ||
            box.x + box.w <= 0 ||
            box.y + box.h <= 0
        )
            continue;
        const style = getComputedStyle(element);
        const tagged = element.getAttribute("data-audit");
        if (tagged === "skip") continue;
        const opacity = opacityOf(element, root);
        if (opacity < 0.02) continue;
        const label = element.getAttribute("data-audit-label");
        const path = pathOf(element, root);
        const parentSurface = element.parentElement
            ? surfaceOf.get(element.parentElement)
            : undefined;
        const fill = withOpacity(fillOf(style), opacity);
        const fillVars = fill
            ? varsOf(
                  element,
                  ["background-color", "background", "background-image"],
                  index,
                  root,
                  false,
              )
            : [];
        if (fill && fill[3] > 0.05) surfaceOf.set(element, { fill, vars: fillVars.join(",") });
        else if (parentSurface) surfaceOf.set(element, parentSurface);
        if (element === root || tagged === "floor") {
            elements.push({
                kind: "floor",
                label: "screen",
                path: "screen",
                box,
                rects: [box],
                fill,
                inkVars: [],
                fillVars,
            });
            continue;
        }

        // A mark drawn as several boxes: one element over all of them.
        const group = element.getAttribute("data-audit-group");
        if (group) {
            element.setAttribute("data-audit-ink", "box");
            groups.set(group, [...(groups.get(group) ?? []), element]);
            continue;
        }

        const svg = element.tagName.toLowerCase() === "svg";
        const glyph = ICON_FONT.test(style.fontFamily) && ownText(element) !== "";
        if (tagged === "icon" || svg || glyph) {
            if (
                element.closest("[data-audit-ink]") &&
                element.closest("[data-audit-ink]") !== element
            )
                continue;
            const ink = withOpacity(
                svg ? svgInk(element) : glyph ? colorParse(style.color) : boxInk(element),
                opacity,
            );
            if (!ink || covered(element, [box], origin)) continue;
            element.setAttribute("data-audit-ink", glyph ? "text" : "box");
            elements.push({
                kind: "icon",
                label:
                    label ??
                    element.getAttribute("data-glyph") ??
                    element.getAttribute("aria-label") ??
                    "icon",
                path,
                box,
                rects: [box],
                ink,
                inkVars: varsOf(
                    element,
                    svg
                        ? []
                        : glyph
                          ? ["color"]
                          : [
                                "background-color",
                                "background",
                                "border-color",
                                "border",
                                "border-bottom",
                                "border-left",
                            ],
                    index,
                    root,
                    glyph,
                ),
                fillVars: [],
            });
            if (svg)
                for (const shape of Array.from(element.querySelectorAll("*")))
                    shape.setAttribute("data-audit-ink-part", "");
            continue;
        }
        if (element.closest("svg")) continue;

        // A field's value is text too, drawn in its content box.
        const field = element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement;
        const words = field ? (element as HTMLTextAreaElement).value.trim() : ownText(element);
        if (words && !visuallyHidden(element, root)) {
            const ink = withOpacity(colorParse(style.color), opacity);
            const rects = field ? [box] : textRects(element, origin);
            if (ink && rects.length > 0 && !covered(element, rects, origin)) {
                element.setAttribute("data-audit-ink", "text");
                elements.push({
                    kind: "text",
                    label: words.length > 80 ? `${words.slice(0, 77)}…` : words,
                    path,
                    box,
                    rects,
                    ink,
                    fontSize: Number.parseFloat(style.fontSize),
                    fontWeight: Number(style.fontWeight),
                    inkVars: varsOf(element, ["color"], index, root, true),
                    fillVars: [],
                });
            }
        }

        const border = withOpacity(borderOf(style), opacity);
        const painted = (fill && fill[3] > 0.05) || border;
        if (!painted) continue;
        const thin = box.w <= 1.5 || box.h <= 1.5;
        if (thin) {
            elements.push({
                kind: "divider",
                label: label ?? "divider",
                path,
                box,
                rects: [box],
                fill,
                inkVars: [],
                fillVars,
            });
            continue;
        }
        const interactive = element.matches(INTERACTIVE);
        const selected = element.matches(SELECTED);
        const badge = /badge|count/iu.test(element.className.toString());
        const small = box.w < PANEL_MIN.w || box.h < PANEL_MIN.h;
        const differs =
            !parentSurface ||
            !fill ||
            parentSurface.vars !== fillVars.join(",") ||
            parentSurface.fill.join() !== fill.join();
        const kind =
            tagged === "control" || tagged === "panel" || tagged === "indicator"
                ? tagged
                : selected
                  ? "indicator"
                  : interactive || badge
                    ? "control"
                    : !small && differs
                      ? "panel"
                      : undefined;
        if (!kind) continue;
        elements.push({
            kind,
            // A panel is named for what it is; a control or an indicator for what it says.
            label:
                label ??
                (kind === "panel" ? step(element) : words || shortText(element) || step(element)),
            path,
            box,
            rects: [box],
            fill,
            inkVars: [],
            fillVars:
                fill && fill[3] > 0.05
                    ? fillVars
                    : varsOf(
                          element,
                          ["border-color", "border", "border-top", "border-bottom"],
                          index,
                          root,
                          false,
                      ),
        });
    }

    for (const [group, members] of groups) {
        const boxes = members.map((member) => rectFrom(member.getBoundingClientRect(), origin));
        const left = Math.min(...boxes.map((rect) => rect.x));
        const top = Math.min(...boxes.map((rect) => rect.y));
        const right = Math.max(...boxes.map((rect) => rect.x + rect.w));
        const bottom = Math.max(...boxes.map((rect) => rect.y + rect.h));
        // The group's ink is its strongest member's; dimmed members are the same ink, fainter.
        const inks = members
            .map((member) => withOpacity(boxInk(member), opacityOf(member, root)))
            .filter((ink): ink is Rgba => ink !== undefined)
            .sort((a, b) => b[3] - a[3]);
        if (inks.length === 0) continue;
        elements.push({
            kind: "icon",
            label: members[0]!.getAttribute("data-audit-label") ?? group,
            path: pathOf(members[0]!, root),
            box: { x: left, y: top, w: right - left, h: bottom - top },
            rects: boxes,
            ink: inks[0],
            inkVars: varsOf(members[0]!, ["background-color", "background"], index, root, false),
            fillVars: [],
        });
    }
    return elements;
}

function inkHide(hidden: boolean) {
    document.getElementById(HIDE_STYLE_ID)?.remove();
    if (!hidden) return;
    const style = document.createElement("style");
    style.id = HIDE_STYLE_ID;
    style.textContent = `
[data-audit-ink="text"], [data-audit-ink="text"] * {
    color: transparent !important;
    -webkit-text-fill-color: transparent !important;
    text-decoration-color: transparent !important;
    text-shadow: none !important;
    caret-color: transparent !important;
}
[data-audit-ink="box"] { visibility: hidden !important; }`;
    document.head.append(style);
}

export function contrastCollectorInstall() {
    window.__HAPPY_CONTRAST__ = { collect, inkHide };
}
