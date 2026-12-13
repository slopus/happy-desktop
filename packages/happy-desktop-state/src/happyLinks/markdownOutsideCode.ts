/**
 * Applies `map` to every run of `markdown` outside fenced code and inline
 * code spans, which stay literal as Markdown reads them.
 */
export function markdownOutsideCodeMap(markdown: string, map: (text: string) => string): string {
    const lines = markdown.split("\n");
    let fence: string | undefined;
    let prose: string[] = [];
    const out: string[] = [];
    const flush = () => {
        if (prose.length === 0) return;
        out.push(inlineOutsideCodeMap(prose.join("\n"), map));
        prose = [];
    };
    for (const line of lines) {
        const opener = /^ {0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
        if (fence === undefined && opener !== undefined) {
            flush();
            fence = opener;
            out.push(line);
        } else if (fence !== undefined) {
            if (
                new RegExp(
                    `^ {0,3}${fence[0] === "`" ? "`" : "~"}{${String(fence.length)},}\\s*$`,
                    "u",
                ).test(line)
            )
                fence = undefined;
            out.push(line);
        } else prose.push(line);
    }
    flush();
    return out.join("\n");
}

/** Applies `map` outside inline code spans: a run of backticks closed by the same run. */
function inlineOutsideCodeMap(text: string, map: (text: string) => string): string {
    let out = "";
    let index = 0;
    let start = 0;
    while (index < text.length) {
        if (text[index] === "\\") {
            index += 2;
            continue;
        }
        if (text[index] !== "`") {
            index += 1;
            continue;
        }
        let run = 1;
        while (text[index + run] === "`") run += 1;
        const ticks = "`".repeat(run);
        let close = text.indexOf(ticks, index + run);
        while (close !== -1 && text[close + run] === "`") {
            let after = close + run;
            while (text[after] === "`") after += 1;
            close = text.indexOf(ticks, after);
        }
        if (close === -1) {
            index += run;
            continue;
        }
        out += map(text.slice(start, index)) + text.slice(index, close + run);
        index = close + run;
        start = index;
    }
    return out + map(text.slice(start));
}
