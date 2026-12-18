/**
 * Find in page, the plain kind: what the window has drawn right now, matched as
 * typed. It walks only the roots it is handed — the shell hands it the main
 * workspace only, never the sidebar or the panel — and only text already in
 * the DOM, so anything virtualized away or not yet loaded is simply not there
 * to be found. A tool call's name and description are searched like any other
 * line; its output and arguments are not. Nothing here observes or polls: it runs when the person types or
 * steps, and paints with the CSS Custom Highlight API so the page's own DOM is
 * never touched.
 */

const MATCH_HIGHLIGHT = "happy-find";
const CURRENT_HIGHLIGHT = "happy-find-current";
/**
 * Past this many the count stops being useful and the walk stops costing more:
 * a one-letter query over a long transcript stays a few milliseconds.
 */
export const FIND_MATCH_LIMIT = 10_000;

export function findInPageMatches(roots: readonly Element[], query: string): Range[] {
    const needle = query.toLowerCase();
    const matches: Range[] = [];
    if (needle === "") return matches;
    for (const root of roots) {
        if (root.closest("[inert]")) continue;
        // A tool call's output and arguments are the agent's working, not the
        // conversation: the parts that draw them are marked `data-find-skip`,
        // and each such subtree is passed over without visiting its text.
        const walker = document.createTreeWalker(
            root,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
            (node) =>
                node instanceof Element
                    ? node.hasAttribute("data-find-skip")
                        ? NodeFilter.FILTER_REJECT
                        : NodeFilter.FILTER_SKIP
                    : NodeFilter.FILTER_ACCEPT,
        );
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            const text = node as Text;
            const haystack = text.data.toLowerCase();
            let index = haystack.indexOf(needle);
            if (index < 0) continue;
            const parent = text.parentElement;
            if (parent === null || parent.closest("[inert]") || !parent.checkVisibility()) continue;
            while (index >= 0 && index + needle.length <= text.data.length) {
                const range = document.createRange();
                range.setStart(text, index);
                range.setEnd(text, index + needle.length);
                matches.push(range);
                if (matches.length >= FIND_MATCH_LIMIT) return matches;
                index = haystack.indexOf(needle, index + needle.length);
            }
        }
    }
    return matches;
}

/**
 * Where a fresh query starts: the first match on screen, else the nearest one
 * above it, else the first. Starting from the top of what is loaded would
 * scroll a long transcript away from where the person is reading.
 */
export function findStartOf(matches: readonly Range[]): number {
    let above: number | undefined;
    for (const [index, range] of matches.entries()) {
        const rect = range.getBoundingClientRect();
        if (rect.bottom < 0) above = index;
        else if (rect.top <= window.innerHeight) return index;
        else break;
    }
    return above ?? 0;
}

/**
 * The match after (or before) the one shown, found by document position, so a
 * page loaded above or below since the last step does not throw the count off.
 * Wraps at either end.
 */
export function findStepFrom(matches: readonly Range[], anchor: Range, step: 1 | -1): number {
    const order = (range: Range) => range.compareBoundaryPoints(Range.START_TO_START, anchor);
    if (step === 1) {
        const next = matches.findIndex((range) => order(range) > 0);
        return next < 0 ? 0 : next;
    }
    const first = matches.findIndex((range) => order(range) >= 0);
    const at = first < 0 ? matches.length : first;
    return at === 0 ? matches.length - 1 : at - 1;
}

/** Paints every match, the current one apart, and brings the current one into view. */
export function findInPagePaint(matches: readonly Range[], current: number | undefined): void {
    const active = current === undefined ? undefined : matches[current];
    CSS.highlights.set(
        MATCH_HIGHLIGHT,
        new Highlight(...matches.filter((range) => range !== active)),
    );
    if (active === undefined) {
        CSS.highlights.delete(CURRENT_HIGHLIGHT);
        return;
    }
    CSS.highlights.set(CURRENT_HIGHLIGHT, new Highlight(active));
    revealRange(active);
}

/**
 * Centres the match in each scrollport that has it out of view, innermost
 * first. Scrolling the match's element instead would centre a whole long
 * paragraph or code block and could leave the match itself off screen.
 */
export function revealRange(range: Range): void {
    for (
        let element = range.startContainer.parentElement;
        element !== null;
        element = element.parentElement
    ) {
        const { overflowX, overflowY } = getComputedStyle(element);
        const scrollsY =
            /auto|scroll/.test(overflowY) && element.scrollHeight > element.clientHeight;
        const scrollsX = /auto|scroll/.test(overflowX) && element.scrollWidth > element.clientWidth;
        if (!scrollsY && !scrollsX) continue;
        const port = element.getBoundingClientRect();
        const match = range.getBoundingClientRect();
        if (scrollsY && (match.top < port.top || match.bottom > port.bottom))
            element.scrollTop += match.top + match.height / 2 - (port.top + port.height / 2);
        if (scrollsX && (match.left < port.left || match.right > port.right))
            element.scrollLeft += match.left + match.width / 2 - (port.left + port.width / 2);
    }
}

export function findInPageClear(): void {
    CSS.highlights.delete(MATCH_HIGHLIGHT);
    CSS.highlights.delete(CURRENT_HIGHLIGHT);
}
