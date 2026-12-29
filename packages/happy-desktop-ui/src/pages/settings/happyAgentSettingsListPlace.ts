/** What the reader's place in the list is told by: a setting, or the row that opens a page. */
const ROWS = "[data-setting], [data-setting-page]";

/**
 * Keeps the reader's place in the list of all settings while it changes: the
 * topmost row wholly in view stays where it is on screen, whether the list is
 * filtered or a page above has only now loaded. When that row is filtered out,
 * the next one below that is left stands in for it, else the nearest above.
 *
 * It also tells which pages have come within a screen of view. Everything here
 * is attached by ref callbacks, and the observers report a change before it is
 * painted, so the list is never seen out of place.
 */
export function happyAgentSettingsListPlaceCreate(onPageReach: (id: string) => void) {
    const pages = new Set<HTMLElement>();
    let sight: IntersectionObserver | undefined;
    return {
        listAttach: (list: HTMLElement | null) => {
            const port = list?.closest<HTMLElement>("[data-scrollbar-viewport]");
            if (!list || !port) return;
            /** The held row and those after it, with how far below the port's top each was. */
            let held: { readonly row: Element; readonly top: number }[] = [];
            /** With no row in view, as while a page has yet to load, that page instead. */
            let heldPage: (typeof held)[number] | undefined;
            /** Where the port was scrolled to then. */
            let heldAt = 0;
            const rows = () => [...list.querySelectorAll(ROWS)];
            const shown = (row: Element) => row.getClientRects().length > 0;
            const topOf = (row: Element) =>
                row.getBoundingClientRect().top - port.getBoundingClientRect().top;
            const read = (): void => {
                const next = rows()
                    .filter(shown)
                    .map((row) => ({ row, top: topOf(row), height: row.clientHeight }));
                heldAt = port.scrollTop;
                // While nothing matches, the last place stands.
                if (next.length === 0) return;
                const whole = next.findIndex(
                    ({ top, height }) => top > -1 && top + height < port.clientHeight + 1,
                );
                const part = next.findIndex(
                    ({ top, height }) => top + height > 0 && top < port.clientHeight,
                );
                const at = whole === -1 ? part : whole;
                const page =
                    at === -1
                        ? ([...list.children] as HTMLElement[]).find(
                              (page) => topOf(page) + page.offsetHeight > 0,
                          )
                        : undefined;
                heldPage = page && { row: page, top: topOf(page) };
                if (!page) held = next.slice(at);
            };
            const hold = (): void => {
                const all = rows();
                const first = held[0];
                // Scrolling the port has yet to report, unless a shorter list cut it off.
                const end = port.scrollHeight - port.clientHeight;
                const moved = port.scrollTop < end - 1 ? port.scrollTop - heldAt : 0;
                if (heldPage && shown(heldPage.row)) {
                    port.scrollTop += topOf(heldPage.row) - heldPage.top + moved;
                    read();
                    return;
                }
                const at = all.indexOf(held.find(({ row }) => row.isConnected)?.row as Element);
                const row = all.slice(at).find(shown) ?? all.slice(0, at).reverse().find(shown);
                if (at !== -1 && row && first) {
                    const was = held.find((entry) => entry.row === row)?.top;
                    // One that was out of view below takes the held row's place.
                    const top = was !== undefined && was < port.clientHeight ? was : first.top;
                    port.scrollTop += topOf(row) - top + moved;
                }
                read();
            };
            const changed = new MutationObserver(hold);
            changed.observe(list, {
                attributeFilter: ["data-setting-hidden"],
                childList: true,
                subtree: true,
            });
            // What moves rows without changing them, such as the window's width.
            const resized = new ResizeObserver(hold);
            resized.observe(list);
            port.addEventListener("scroll", read, { passive: true });
            sight = new IntersectionObserver(
                (entries) => {
                    for (const { isIntersecting, target } of entries)
                        if (isIntersecting)
                            onPageReach((target as HTMLElement).dataset.categoryId!);
                },
                { root: port, rootMargin: "100% 0px" },
            );
            for (const page of pages) sight.observe(page);
            return () => {
                resized.disconnect();
                changed.disconnect();
                port.removeEventListener("scroll", read);
                sight?.disconnect();
                sight = undefined;
            };
        },
        pageAttach: (page: HTMLElement | null) => {
            if (!page) return;
            pages.add(page);
            sight?.observe(page);
            return () => {
                pages.delete(page);
                sight?.unobserve(page);
            };
        },
    };
}
