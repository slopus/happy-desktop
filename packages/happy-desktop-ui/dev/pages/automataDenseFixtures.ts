import type {
    ConversationGenUiDocument,
    HappyAgentCanvasArrow,
    HappyAgentCanvasWidgetId,
} from "happy-desktop-state";
import type { HappyAgentActivityCardProps } from "../../src/HappyAgentActivityCard";
import type { HappyAgentAutomatonCanvasWidgetView } from "../../src/pages/automata/HappyAgentAutomatonCanvasLayer";

/*
 * A canvas as dense as a busy automaton's, for profiling: activity and Gen UI
 * cards each holding a stat row, a progress bar and a 30-row table, Markdown
 * notes, and arrows between neighbours, laid out on the grid around the root.
 */

const SUITES = ["auth", "billing", "sync", "search", "upload", "settings", "onboarding", "export"];
const PLATFORMS = ["iOS", "Android", "macOS", "Windows", "Linux", "Web"];

type Elements = Record<string, { type: string; props: object; children?: string[] }>;

const text = (value: string, role: string, extra: object = {}) => ({
    type: "text",
    props: { spans: [{ text: value }], role, ...extra },
});

/** A card with a title, three stats, a progress bar and a table of `rows` rows. */
export function denseDocument(title: string, seed: number, rows = 30): ConversationGenUiDocument {
    const elements: Elements = {
        card: {
            type: "box",
            props: { role: "card", gap: "blocks" },
            children: ["title", "stats", "progress", "table"],
        },
        title: text(title, "title"),
        stats: {
            type: "box",
            props: { direction: "row", gap: "blocks", equal: true, wrap: false },
            children: ["s0", "s1", "s2"],
        },
        progress: {
            type: "box",
            props: { gap: "labeled" },
            children: ["progress.line", "progress.bar"],
        },
        "progress.line": {
            type: "box",
            props: { direction: "row", gap: "inline", align: "baseline", justify: "between" },
            children: ["progress.label", "progress.detail"],
        },
        "progress.label": text("Runs today", "label"),
        "progress.detail": text(`${String(40 + (seed % 50))} of 96`, "detail", { align: "end" }),
        "progress.bar": { type: "bar", props: { value: ((seed * 37) % 100) / 100 } },
    };
    ["Passed", "Failed", "Flaky"].forEach((label, index) => {
        elements[`s${String(index)}`] = {
            type: "box",
            props: { gap: "related" },
            children: [`s${String(index)}.label`, `s${String(index)}.value`],
        };
        elements[`s${String(index)}.label`] = text(label, "label");
        elements[`s${String(index)}.value`] = text(
            String((seed * (index + 3) * 7) % 300),
            "value",
            { fixed: true },
        );
    });
    const cells: string[] = [];
    ["Test", "Platform", "Run", "Failed"].forEach((head, column) => {
        const key = `h${String(column)}`;
        elements[key] = text(head, "column");
        cells.push(key);
    });
    for (let row = 0; row < rows; row += 1) {
        const values = [
            `${SUITES[(row + seed) % SUITES.length]!} › rechecking ${PLATFORMS[row % PLATFORMS.length]!} settings`,
            PLATFORMS[(row + seed) % PLATFORMS.length]!,
            `#${String(4000 + seed * 31 + row)}`,
            String((row * seed) % 7),
        ];
        values.forEach((value, column) => {
            const key = `r${String(row)}.${String(column)}`;
            elements[key] = text(value, column === 0 ? "body" : "detail");
            cells.push(key);
        });
    }
    elements.table = {
        type: "grid",
        props: {
            columns: [
                { width: "fill" },
                { width: "auto" },
                { width: "auto", align: "end" },
                { width: "auto", align: "end" },
            ],
            density: "table",
            divide: true,
            header: true,
        },
        children: cells,
    };
    return {
        genuiRender: 1,
        compiler: "1.0.0",
        fallback: title,
        root: "card",
        elements,
    } as unknown as ConversationGenUiDocument;
}

const AGENT = {
    name: "Test Doctor",
    place: "Automaton",
    face: { type: "agent" as const, initials: "TD", placeholderSeed: "test-doctor" },
};

/** One activity card as the canvas draws it, author hidden. */
export function denseActivity(
    title: string,
    seed: number,
    now: number,
): HappyAgentActivityCardProps {
    return {
        title,
        agent: AGENT,
        author: "hidden",
        render: denseDocument(title, seed),
        state: "ongoing",
        outcome: null,
        status: { label: "Running", icon: "play" },
        updatedAt: now - 60_000,
        now,
        still: true,
    };
}

const MARKDOWN = `## Triage notes

- **auth** flakes on cold start, retried twice
- **sync** fails on Android 15 only
- \`upload\` regressed after the chunking change

> Recheck iOS settings before the nightly.`;

/** The canvas: `count` widgets in columns of four around the root, arrows between neighbours. */
export function denseCanvas(
    count: number,
    now: number,
): {
    widgets: HappyAgentAutomatonCanvasWidgetView[];
    arrows: HappyAgentCanvasArrow[];
} {
    const widgets: HappyAgentAutomatonCanvasWidgetView[] = [];
    for (let index = 0; index < count; index += 1) {
        const column = Math.floor(index / 4);
        const row = index % 4;
        const id = `w${String(index)}`;
        const place = { x: 13 + column * 14, y: row * 19, w: 13, h: 18 };
        const kind = index % 5;
        const title = `${SUITES[index % SUITES.length]!} health`;
        widgets.push({
            id,
            ...place,
            title: kind === 0 || kind === 3 ? null : title,
            needsInput: false,
            body:
                kind === 0 || kind === 3
                    ? { kind: "activity", card: denseActivity(title, index + 1, now) }
                    : kind === 4
                      ? { kind: "markdown", text: MARKDOWN }
                      : { kind: "genui", render: denseDocument(title, index + 1) },
        });
    }
    const arrows: HappyAgentCanvasArrow[] = [];
    for (let index = 0; index + 1 < count && arrows.length < Math.ceil((count * 2) / 5); index += 2)
        arrows.push({
            id: `a${String(index)}` as HappyAgentCanvasArrow["id"],
            from: {
                widget: `w${String(index)}` as HappyAgentCanvasWidgetId,
                side: "right",
                index: 6,
            },
            to: {
                widget: `w${String(index + 4 < count ? index + 4 : index + 1)}` as HappyAgentCanvasWidgetId,
                side: "left",
                index: 6,
            },
            shape: index % 3 === 0 ? "curved" : index % 3 === 1 ? "elbow" : "straight",
            line: "solid",
            width: 2,
            color: "muted",
            heads: "end",
            label: index % 4 === 0 ? "feeds" : null,
        });
    return { widgets, arrows };
}

/** The widget `index` after its `tick`th live update: a new render, as a new version brings. */
export function denseUpdate(
    widget: HappyAgentAutomatonCanvasWidgetView,
    tick: number,
    now: number,
): HappyAgentAutomatonCanvasWidgetView {
    const body = widget.body;
    const title = widget.title ?? (body.kind === "activity" ? (body.card?.title ?? "") : "");
    if (body.kind === "activity" && body.card)
        return { ...widget, body: { kind: "activity", card: denseActivity(title, tick, now) } };
    if (body.kind === "genui")
        return { ...widget, body: { kind: "genui", render: denseDocument(title, tick) } };
    return { ...widget, body: { kind: "markdown", text: `${MARKDOWN}\n\nTick ${String(tick)}.` } };
}
