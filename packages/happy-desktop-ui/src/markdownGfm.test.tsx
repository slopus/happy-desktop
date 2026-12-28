import { describe, expect, it } from "vitest";
import "./styles.css";
import { MarkdownDiff } from "./MarkdownDiff";
import { MarkdownDocument } from "./MarkdownDocument";
import { Message } from "./Message";
import { MarkdownLayoutCacheContext } from "./MessageMarkdown";
import { markdownDiffCompute } from "./markdownDiffModel";
import { messageMarkdownParse } from "./messageMarkdownAst";
import { markdownBodyHeight, messageTextLayoutCacheCreate } from "./messageTextLayout";
import { createRenderer } from "./testing";

const REPRO_PARAGRAPH =
    "A **standard gas car (~27 mpg / 8.7 L/100 km)** costs roughly **$77 per 1,000 km** " +
    "(621 miles) at U.S. average gas prices (~$3.34/gal), or **$119 per 1,000 km** in California " +
    "(~$5.15/gal) — about **3× to 4.8×** the $25 BYD flash-charge figure.";

function extractText(node: unknown): string {
    if (node === null || typeof node !== "object") return "";
    const record = node as { value?: unknown; children?: unknown };
    if (typeof record.value === "string") return record.value;
    if (Array.isArray(record.children)) return record.children.map(extractText).join("");
    return "";
}

function collectDeleteTexts(node: unknown, out: string[] = []): string[] {
    if (node === null || typeof node !== "object") return out;
    const record = node as { type?: unknown; children?: unknown };
    if (record.type === "delete") {
        out.push(extractText(record));
        return out;
    }
    if (Array.isArray(record.children)) {
        for (const child of record.children) collectDeleteTexts(child, out);
    }
    return out;
}

describe("GFM single-tilde strikethrough disabled", () => {
    it("leaves single-tilde prose literal in messageMarkdownParse while keeping ~~strikethrough~~", () => {
        // Every case below struck text under remark-gfm's default singleTilde: true.
        const cases: readonly (readonly [string, readonly string[]])[] = [
            [REPRO_PARAGRAPH, []],
            ["Latency is (~10 ms) to (~20 ms) and 1~10, 2~20.", []],
            ["Compare (~/foo/bar) and (~/baz/qux).", []],
            ["Single ~tilde~ stays literal.", []],
            ["Mixed ~~old (~$3.34/gal)~~ vs (~$5.15/gal) and (~$6.00/gal).", ["old (~$3.34/gal)"]],
        ];
        for (const [text, expectedDeletes] of cases) {
            expect(collectDeleteTexts(messageMarkdownParse(text))).toEqual(expectedDeletes);
        }

        const fenceAst = messageMarkdownParse("~~~ts\nconst x = 1;\n~~~");
        expect(fenceAst.children).toHaveLength(1);
        expect(fenceAst.children[0]).toMatchObject({ type: "code", lang: "ts" });
    });

    it("renders single tildes literally in Message both uncached and from a warmed layout cache", async () => {
        const view = createRenderer();
        const body =
            `${REPRO_PARAGRAPH}\n\n` +
            "Compare (~/foo) and (~/bar), or ~~obsolete (~$1.00)~~ at (~$2.50) to (~$3.00).\n\n" +
            "~~~ts\nconst x = ~1;\n~~~";
        const cache = messageTextLayoutCacheCreate();
        // Warm the layout cache so the cached Message exercises remarkSizedTree's clone-hit path.
        markdownBodyHeight(body, 640, cache);

        view.render(
            () => (
                <div>
                    <div data-testid="uncached">
                        <Message
                            agent
                            author="Codex"
                            body={body}
                            generationStatus="complete"
                            initials="CX"
                            time="10:00"
                            tone="mint"
                        />
                    </div>
                    <div data-testid="cached">
                        <MarkdownLayoutCacheContext.Provider value={cache}>
                            <Message
                                agent
                                author="Codex"
                                body={body}
                                generationStatus="complete"
                                initials="CX"
                                time="10:00"
                                tone="mint"
                            />
                        </MarkdownLayoutCacheContext.Provider>
                    </div>
                </div>
            ),
            { width: 640, height: 600 },
        );
        await view.ready();

        for (const id of ["uncached", "cached"]) {
            const root = view.container.querySelector<HTMLElement>(
                `[data-testid="${id}"] [data-happy-desktop-ui="message-body"]`,
            )!;
            const dels = [...root.querySelectorAll("del")].map((el) => el.textContent);
            expect(dels).toEqual(["obsolete (~$1.00)"]);
            expect(root.textContent).toContain("(~$3.34/gal)");
            expect(root.textContent).toContain("(~$5.15/gal)");
            expect(root.textContent).toContain("(~/foo) and (~/bar)");
            expect(root.textContent).toContain("(~$2.50) to (~$3.00)");
            expect(root.querySelector("pre code")?.textContent).toContain("const x = ~1;");
        }
    });

    it("renders single tildes literally in MarkdownDocument while keeping ~~strikethrough~~", async () => {
        const view = createRenderer();
        const text = `${REPRO_PARAGRAPH}\n\nReplace ~~old~~ with ~new~ (~10 ms) to (~20 ms).`;
        view.render(() => <MarkdownDocument text={text} flow="inline" />, {
            width: 640,
            height: 300,
        });
        await view.ready();

        const body = view.container.querySelector<HTMLElement>(".happy-markdown-document__body")!;
        expect([...body.querySelectorAll("del")].map((el) => el.textContent)).toEqual(["old"]);
        expect(body.textContent).toContain("(~$3.34/gal)");
        expect(body.textContent).toContain("(~$5.15/gal)");
        expect(body.textContent).toContain("~new~ (~10 ms) to (~20 ms)");
    });

    it("keeps single tildes literal in MarkdownDiff while still diffing changes", async () => {
        // Parenthesizing both prices ensures the second `~` follows `(` (not whitespace),
        // which struck `$3.34/gal) in the U.S. and (` under remark-gfm's default singleTilde: true.
        const before =
            "Prices (~$3.34/gal) in the U.S. and (~$5.15/gal) in California (~~draft~~).";
        const after = "Prices (~$3.34/gal) in the U.S. and (~$5.15/gal) in Oregon (~~draft~~).";
        const diff = markdownDiffCompute(before, after);

        const view = createRenderer();
        view.render(() => <MarkdownDiff diff={diff} flow="inline" />, {
            width: 640,
            height: 240,
        });
        await view.ready();

        const body = view.container.querySelector<HTMLElement>(".happy-markdown-document__body")!;
        expect([...body.querySelectorAll("del")].map((el) => el.textContent)).toEqual([
            "California",
            "draft",
        ]);
        expect([...body.querySelectorAll("ins")].map((el) => el.textContent)).toEqual(["Oregon"]);
        expect(body.textContent).toContain("(~$3.34/gal)");
        expect(body.textContent).toContain("(~$5.15/gal)");
    });
});
