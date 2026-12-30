import { useState } from "react";
import { flushSync } from "react-dom";
import {
    happyAgentStreamingMarkdownTrim,
    type ComposerSnapshot,
    type ConversationAuthor,
    type ConversationEntry,
    type ConversationMessageEntry,
} from "happy-desktop-state";
import { expect, it } from "vitest";
import "./styles.css";
import { ConversationDock } from "./ConversationDock";
import { ConversationView } from "./ConversationView";
import { Message } from "./Message";
import { markdownTableFixtures, type MarkdownTableFixture } from "./fixtures/markdownTables";
import {
    markdownBodyHeight,
    markdownTableLayoutAt,
    messageTextLayoutCacheCreate,
} from "./messageTextLayout";
import { createRenderer } from "./testing";

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const fontsReady = async () => {
    await document.fonts.load('16px "happy Figtree"');
    await document.fonts.load('600 16px "happy Figtree"');
    await document.fonts.load('700 16px "happy Figtree"');
    await document.fonts.load('italic 16px "happy Figtree"');
    await document.fonts.load('14px "happy Mono"');
    await nextFrame();
};
const INTRO = "Here is what changed:\n\n";
const fixtures = Object.keys(markdownTableFixtures) as MarkdownTableFixture[];

function expectTableGeometry(body: HTMLElement, source: string, label: string) {
    const bounds = body.getBoundingClientRect();
    const style = getComputedStyle(body);
    const measure =
        bounds.width - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    const content =
        bounds.height -
        Number.parseFloat(style.paddingTop) -
        Number.parseFloat(style.paddingBottom);
    /* A reply's table card stands out of its column by the chat frame outset,
       as the row model has it; a bubble's stays on its measure. */
    const tableOutset = body.closest(".happy-message[data-agent]") ? 12 : 0;
    const predicted = markdownBodyHeight(
        source,
        measure,
        messageTextLayoutCacheCreate(),
        0,
        true,
        false,
        undefined,
        false,
        tableOutset,
    );
    expect(
        Math.abs(predicted - content),
        `${label}: predicted ${String(predicted)}px, painted ${content.toFixed(3)}px`,
    ).toBeLessThan(0.5);
    const table = body.querySelector<HTMLTableElement>("table")!;
    const viewport = table.parentElement!;
    expect(table.dataset.layout, label).toBe("solved");
    /* The columns are solved at the scrollport's content box: in a
       conversation it reaches the transcript's edges and pads back to the
       table's measure, unrounded, as the renderer's ResizeObserver reads it:
       a narrow table's widened width follows it. */
    const viewportStyle = getComputedStyle(viewport);
    const layout = markdownTableLayoutAt(
        source,
        source.indexOf("|"),
        viewport.getBoundingClientRect().width -
            Number.parseFloat(viewportStyle.paddingLeft) -
            Number.parseFloat(viewportStyle.paddingRight),
    )!;
    const rows = [...table.rows];
    expect(
        rows.map((row) => row.getBoundingClientRect().height),
        `${label}: row heights`,
    ).toEqual(layout.rowLines.map((lines) => 16 + lines * 24));
    expect(
        [...rows[0]!.cells].map((cell) => cell.getBoundingClientRect().width),
        `${label}: column widths`,
    ).toEqual(layout.columnWidths);
    expect(table.getBoundingClientRect().width, `${label}: table width`).toBe(layout.width);
    return { layout, viewport };
}

for (const fixture of fixtures) {
    it(`paints the predicted ${fixture} table at every measure`, async () => {
        const source = `${INTRO}${markdownTableFixtures[fixture]}`;
        const widths = [360, 520, 680, 900];
        const view = createRenderer();
        for (const width of widths)
            view.render(() => <Message agent author="Happy" body={source} />, {
                width,
                height: 900,
            });
        await view.ready();
        await fontsReady();
        const bodies = [...view.container.querySelectorAll<HTMLElement>(".happy-message__body")];
        expect(bodies).toHaveLength(widths.length);
        for (const [index, body] of bodies.entries()) {
            const { layout, viewport } = expectTableGeometry(
                body,
                source,
                `${fixture} at ${String(widths[index])}px`,
            );
            const measure = Math.floor(viewport.getBoundingClientRect().width);
            if (fixture === "oneProseColumn" && measure >= 400) expect(layout.width).toBe(measure);
            /* A table whose cells all fit on one line stays narrower than the measure. */
            if ((fixture === "fits" || fixture === "compactMatrix") && measure >= 500)
                expect(layout.width).toBeLessThan(measure);
            if (fixture === "tooManyColumns" && widths[index]! <= 680)
                expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
            /* Long identifiers break instead of pushing the table into a
               scroll, and no wrapping column collapses into a strip. */
            if ((fixture === "agentComparison" || fixture === "longCodeSpan") && measure >= 760) {
                expect(layout.width).toBe(measure);
                expect(Math.min(...layout.columnWidths)).toBeGreaterThanOrEqual(136);
            }
            for (const code of body.querySelectorAll("td code, th code")) {
                const keepsLine = code.classList.contains("happy-message__table-code-line");
                expect(keepsLine, code.textContent ?? "").toBe(
                    (code.textContent ?? "").length <= 22,
                );
                if (keepsLine)
                    expect(code.getClientRects(), code.textContent ?? "").toHaveLength(1);
            }
        }
        if (fixture === "oneProseColumn" || fixture === "severalProseColumns") {
            const rows = [...bodies[0]!.querySelectorAll("tr")];
            expect(
                Math.max(...rows.map((row) => row.getBoundingClientRect().height)),
            ).toBeGreaterThan(40);
        }
    });
}

it("keeps a bubble's table on the bubble's measure", async () => {
    const source = markdownTableFixtures.severalProseColumns;
    const view = createRenderer();
    view.render(() => <Message author="Maya" body={source} own time="9:41" />, {
        width: 760,
        height: 900,
    });
    view.render(() => <Message author="Jun" body={markdownTableFixtures.fits} time="9:42" />, {
        width: 760,
        height: 400,
    });
    await view.ready();
    await fontsReady();
    for (const body of view.container.querySelectorAll<HTMLElement>(".happy-message__body"))
        expectTableGeometry(
            body,
            body.closest("[data-own]") ? source : markdownTableFixtures.fits,
            "bubble",
        );
});

const agent: ConversationAuthor = {
    id: "table-stream-agent",
    displayName: "Happy",
    username: "happy",
    kind: "agent",
    agentRole: "default",
};
const composer: ComposerSnapshot = {
    agentUserIds: [],
    attachments: [],
    capabilities: { commands: [], mentions: false, shellMode: false },
    focused: false,
    mentionCandidates: [],
    revision: 0,
    scopeId: "table-stream",
    submission: { status: "idle" },
    text: "",
};
const tool: ConversationEntry = {
    kind: "agentActivity",
    id: "table-stream-tool",
    sequence: "2",
    activity: { kind: "labeled", label: "Edit", subject: "Write", status: "success", mono: true },
};
function streamed(text: string, streaming: boolean): ConversationMessageEntry {
    return {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: "table-stream",
            chatId: "table-stream",
            sequence: "1",
            changePts: "1",
            sender: agent,
            text,
            attachments: [],
            reactions: [],
            createdAt: "2026-09-06T12:34:00.000Z",
            generationStatus: streaming ? "streaming" : "complete",
        },
    };
}

it("streams a wrapping table cell by cell with exact rows and no partial cells", async () => {
    const full = `${INTRO}${markdownTableFixtures.shortColumns}\n\nDone.`;
    const view = createRenderer();
    let update!: (text: string, streaming: boolean) => void;
    function Harness() {
        const [state, setState] = useState({ text: INTRO.trim(), streaming: true });
        update = (text, streaming) => setState({ text, streaming });
        return (
            <ConversationView
                agentAuthor={agent}
                dock={
                    <ConversationDock
                        composer={composer}
                        onComposerSend={() => {}}
                        onComposerValueChange={() => {}}
                        running
                    />
                }
                conversationId="table-stream"
                entries={[streamed(state.text, state.streaming), tool]}
                motion="calm"
                running
            />
        );
    }
    view.render(Harness, { width: 560, height: 800 });
    await view.ready();
    await fontsReady();
    const finalCells = markdownTableFixtures.shortColumns
        .split("\n")
        .filter((_, index) => index !== 1)
        .map((line) =>
            line
                .slice(1, -1)
                .split("|")
                .map((cell) => cell.trim().replaceAll("`", "")),
        );
    let previous = "";
    for (let end = 1; end <= full.length; end += 1) {
        const text = happyAgentStreamingMarkdownTrim(full.slice(0, end));
        if (text === previous) continue;
        previous = text;
        flushSync(() => update(text, true));
        await nextFrame();
        const row = view.container.querySelector<HTMLElement>(".happy-message-list__virtual-row")!;
        const next = row.nextElementSibling!.getBoundingClientRect().top;
        const body = row.querySelector<HTMLElement>(".happy-message__body")!;
        const label = `prefix ${String(end)}`;
        expect(
            Math.abs(next - row.getBoundingClientRect().bottom),
            `${label}: reserved row`,
        ).toBeLessThan(0.5);
        expect(body.textContent, label).not.toContain("|");
        const table = body.querySelector("table");
        if (!table) continue;
        expectTableGeometry(body, text, label);
        for (const [rowIndex, tableRow] of [...table.rows].entries())
            for (const [cellIndex, cell] of [...tableRow.cells].entries()) {
                const painted = cell.textContent ?? "";
                if (painted.length > 0)
                    expect(painted, `${label}: cell ${String(rowIndex)}:${String(cellIndex)}`).toBe(
                        finalCells[rowIndex]![cellIndex],
                    );
            }
    }
    flushSync(() => update(full, false));
    await nextFrame();
    expectTableGeometry(
        view.container.querySelector<HTMLElement>(".happy-message__body")!,
        full,
        "settled",
    );
});

const prefixedTableCodeSource = [
    "| Operating Corner | Locked `Gen-2 (2a)` | **Gen-3 `VG-MISOP` (`150 V` `EPC2305`)** | **Gen-3 `VG-MISOP` (`200 V` `EPC2304`, `50%` Space SEE)** | `VG-MISOP` (`EPC2305` w/ Legacy `Gen-2` SiC OH) |",
    "| :--- | :---: | :---: | :---: | :---: |",
    "| **`800 V → 50 V` (`12 kW`, `8S`)** | `137.85 W` (`98.86%`) | **`97.4 W` (`99.19%`)** | **`105.6 W` (`99.13%`)** | `104.7 W` (`99.14%`) |",
    "| **Prefix**(`code_a`) and foo-(`code_b`) | bar-`code_c` [`--flag`)-th | *x*–`val`) and `one`(`two`) | **`alpha_one`**`beta_two` | Value\u00a0`150 V` **bold**(` val`) |",
    "| 中文说明（`code`）文字说明 | 中文说明`code`文字说明 | ![hello world](https://example.com/a.png)`code_x` | `a long string of 30 letters now`(`val`) | word prefix` 150 V` `foo `-th A-`foo `文字说明 |",
    "",
    "Where do you want to push next?",
].join("\n");

it("keeps table rows and turn footer exact when punctuation precedes short inline code", async () => {
    const view = createRenderer();
    let widthUpdate!: (width: number) => void;
    const entries: readonly ConversationEntry[] = [
        streamed(prefixedTableCodeSource, false),
        {
            kind: "turnStatus",
            id: "prefixed-table-status",
            sequence: "2",
            status: "complete",
            reason: "completed",
            durationMs: 1_590_000,
            copyText: prefixedTableCodeSource,
        },
    ];
    function Harness() {
        const [width, setWidth] = useState(1000);
        widthUpdate = setWidth;
        return (
            <div style={{ width, height: 1000 }}>
                <ConversationView
                    agentAuthor={agent}
                    dock={
                        <ConversationDock
                            composer={composer}
                            onComposerSend={() => {}}
                            onComposerValueChange={() => {}}
                        />
                    }
                    conversationId="table-prefix-code"
                    entries={entries}
                    motion="calm"
                />
            </div>
        );
    }
    view.render(Harness, { width: 1040, height: 1000 });
    await view.ready();
    await fontsReady();

    for (const width of [1000, 968, 960, 956, 952, 948, 900, 820, 700, 560, 480]) {
        flushSync(() => widthUpdate(width));
        await nextFrame();
        await nextFrame();
        const reply = view.container.querySelector<HTMLElement>(
            '.happy-message-list__virtual-row:has([data-generation-status="complete"])',
        )!;
        const footer = view.container.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="turn-summary"]',
        )!;
        const footerRow = footer.closest<HTMLElement>(".happy-message-list__virtual-row")!;
        const replyBounds = reply.getBoundingClientRect();
        const reserved = footerRow.getBoundingClientRect().top - replyBounds.top;
        expect(
            Math.abs(replyBounds.height - reserved),
            `width ${String(width)}px: painted ${replyBounds.height.toFixed(2)}px vs reserved ${reserved.toFixed(2)}px`,
        ).toBeLessThanOrEqual(1);
        expect(
            footer.getBoundingClientRect().top,
            `width ${String(width)}px`,
        ).toBeGreaterThanOrEqual(replyBounds.bottom - 0.5);
        expectTableGeometry(
            reply.querySelector<HTMLElement>(".happy-message__body")!,
            prefixedTableCodeSource,
            `prefixed code at ${String(width)}px`,
        );
    }
});

it("keeps hyphenated and CJK column floors breakable around short inline code", () => {
    const cases: readonly {
        readonly md: string;
        readonly spaced: string;
        readonly width: number;
    }[] = [
        {
            md: [
                "| A | B | C |",
                "| :--- | :--- | :--- |",
                "| very_long_hyphenated_prefix-(`1234567890123456`) | Column B text | Column C text |",
            ].join("\n"),
            spaced: [
                "| A | B | C |",
                "| :--- | :--- | :--- |",
                "| very_long_hyphenated_prefix- (`1234567890123456`) | Column B text | Column C text |",
            ].join("\n"),
            width: 600,
        },
        {
            md: [
                "| A | B | C |",
                "| :--- | :--- | :--- |",
                "| (`1234567890123456`)-very_long_hyphenated_suffix | Column B text | Column C text |",
            ].join("\n"),
            spaced: [
                "| A | B | C |",
                "| :--- | :--- | :--- |",
                "| (`1234567890123456`)- very_long_hyphenated_suffix | Column B text | Column C text |",
            ].join("\n"),
            width: 600,
        },
        {
            md: [
                "| A | B | C |",
                "| :--- | :--- | :--- |",
                "| `1234567890123456`文字说明测试 | Column B text | Column C text |",
            ].join("\n"),
            spaced: [
                "| A | B | C |",
                "| :--- | :--- | :--- |",
                "| `1234567890123456` 文字说明测试 | Column B text | Column C text |",
            ].join("\n"),
            width: 420,
        },
    ];
    for (const item of cases) {
        const layout = markdownTableLayoutAt(
            item.md,
            0,
            item.width,
            messageTextLayoutCacheCreate(),
        )!;
        const spacedLayout = markdownTableLayoutAt(
            item.spaced,
            0,
            item.width,
            messageTextLayoutCacheCreate(),
        )!;
        expect(layout.width).toBeLessThanOrEqual(item.width);
        expect(layout.columnWidths).toEqual(spacedLayout.columnWidths);
    }
});

const compactWideBleedTableSource = [
    "| Operating Corner | Locked `Gen-2 (2a)` | **Gen-3 `VG-MISOP` (`150 V` `EPC2305`)** | **Gen-3 `VG-MISOP` (`200 V` `EPC2304`, `50%` Space SEE)** | `VG-MISOP` (`EPC2305` w/ Legacy `Gen-2` SiC OH) |",
    "| :--- | :---: | :---: | :---: | :---: |",
    "| **`800 V → 50 V` (`12 kW`, `8S`)** | `137.85 W` (`98.86%`) | **`97.4 W` (`99.19%`)** | **`105.6 W` (`99.13%`)** | `104.7 W` (`99.14%`) |",
    "| **Prefix**(`code_a`) and foo-(`code_b`) | bar-`code_c` [`code_d`] | {`code_e`} and (`-0.8`) | *(`0.76 V` droop)* | `109.2 W` (`99.10%`) |",
    "",
    "Where do you want to push next?",
].join("\n");

it("solves wide-bleed and fractional-width transcript tables synchronously to match ResizeObserver", async () => {
    for (const [sourceIndex, source] of [
        compactWideBleedTableSource,
        prefixedTableCodeSource,
    ].entries())
        for (const containerWidth of [1280, 1013.578125, 775.984375]) {
            const view = createRenderer();
            let setEntries!: (next: readonly ConversationEntry[]) => void;
            function Harness() {
                const [entries, update] = useState<readonly ConversationEntry[]>([]);
                setEntries = update;
                return (
                    <div style={{ width: containerWidth, height: 900 }}>
                        <ConversationView
                            agentAuthor={agent}
                            dock={
                                <ConversationDock
                                    composer={composer}
                                    onComposerSend={() => {}}
                                    onComposerValueChange={() => {}}
                                />
                            }
                            conversationId={`table-sync-solve-${String(sourceIndex)}-${String(containerWidth)}`}
                            entries={entries}
                            motion="calm"
                        />
                    </div>
                );
            }
            try {
                view.render(Harness, { width: 1300, height: 900 });
                await view.ready();
                await fontsReady();

                /* Commit the table synchronously so `markdownTablesSolve()` runs in
                   MessageList's layout effect before ResizeObserver can fire. */
                flushSync(() => {
                    setEntries([
                        streamed(source, false),
                        {
                            kind: "turnStatus",
                            id: "sync-table-status",
                            sequence: "2",
                            status: "complete",
                            reason: "completed",
                            durationMs: 12_000,
                            copyText: source,
                        },
                    ]);
                });

                const reply = view.container.querySelector<HTMLElement>(
                    '.happy-message-list__virtual-row:has([data-generation-status="complete"])',
                )!;
                const footer = view.container.querySelector<HTMLElement>(
                    '[data-happy-desktop-ui="turn-summary"]',
                )!;
                const footerRow = footer.closest<HTMLElement>(".happy-message-list__virtual-row")!;
                const table = reply.querySelector<HTMLTableElement>("table")!;
                const syncStyleWidth = table.style.width;
                const syncReplyHeight = reply.getBoundingClientRect().height;
                const syncReserved =
                    footerRow.getBoundingClientRect().top - reply.getBoundingClientRect().top;
                expect(table.dataset.layout, `width ${String(containerWidth)}`).toBe("solved");
                expect(
                    Math.abs(syncReplyHeight - syncReserved),
                    `sync width ${String(containerWidth)}: ${syncReplyHeight.toFixed(2)} vs ${syncReserved.toFixed(2)}`,
                ).toBeLessThanOrEqual(1);

                /* Let ResizeObserver deliver `contentBoxSize` and prove the synchronous
                   solve already picked the exact settled width and height. */
                await nextFrame();
                await nextFrame();
                expect(table.style.width, `settled width ${String(containerWidth)}`).toBe(
                    syncStyleWidth,
                );
                expect(
                    Math.abs(reply.getBoundingClientRect().height - syncReplyHeight),
                    `settled height ${String(containerWidth)}`,
                ).toBeLessThanOrEqual(0.5);
            } finally {
                view.destroy();
            }
        }
});
