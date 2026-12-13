import { inertHold } from "./inertHold";

/** The sheets that are up, and where focus was before the first of them rose. */
let sheetsUp = 0;
let focusBeforeAll: HTMLElement | undefined;

const reachable = (element: HTMLElement | undefined): element is HTMLElement =>
    element !== undefined && element.isConnected && element.closest("[inert]") === null;

/*
 * A full-window sheet is written after what it stands over, in the same
 * container: the app, the start page, or another sheet. Everything before it
 * there is under it, and is held inert for as long as the sheet is up, so Tab
 * cannot walk behind it and nothing behind it answers Escape (an inert Escape
 * layer is passed over, and so is an inert composer). What the window puts
 * under the sheet meanwhile, as the app in the start page's place once a
 * server is signed in to, is held too. A sheet written later, over this one,
 * is not: it holds this one.
 *
 * Focus is taken off what goes under, and handed back when the sheet is gone:
 * to where it was when this sheet rose, or, as the last of several goes, to
 * where it was before the first, unless something else has taken it since.
 *
 * It is made from a child of the sheet rather than from the sheet itself, so
 * the hold lasts exactly as long as the sheet does: the sheet's own ref is
 * written inline and attached again on each render.
 */
function windowSheetHold(mark: HTMLSpanElement | null) {
    const sheet = mark?.parentElement;
    const container = sheet?.parentElement;
    if (!sheet || !container) return;
    const document = sheet.ownerDocument;
    const held = new Map<Element, () => void>();
    const focused = document.activeElement;
    let before: HTMLElement | undefined;
    const sync = () => {
        const under = new Set<Element>();
        for (const element of container.children) {
            if (element === sheet) break;
            under.add(element);
        }
        for (const [element, release] of held) {
            if (under.has(element)) continue;
            release();
            held.delete(element);
        }
        for (const element of under) {
            if (!held.has(element)) held.set(element, inertHold([element]));
            // Focus does not stay on what can no longer be reached.
            const active = document.activeElement;
            if (active instanceof HTMLElement && element.contains(active)) active.blur();
        }
    };
    for (const element of container.children) {
        if (element === sheet) break;
        if (focused instanceof HTMLElement && element.contains(focused)) before = focused;
    }
    if (sheetsUp === 0) focusBeforeAll = before;
    sheetsUp += 1;
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(container, { childList: true });
    return () => {
        observer.disconnect();
        for (const release of held.values()) release();
        held.clear();
        sheetsUp -= 1;
        const last = sheetsUp === 0;
        const back = [before, last ? focusBeforeAll : undefined].find(reachable);
        if (last) focusBeforeAll = undefined;
        const active = document.activeElement;
        const unclaimed = active === null || active === document.body || sheet.contains(active);
        if (unclaimed) back?.focus({ preventScroll: true });
    };
}

/**
 * Written inside a full-window sheet: while the sheet is up, everything
 * before it in its container is inert, and focus returns there once it is
 * gone. Draws nothing.
 */
export function WindowSheetHold() {
    return <span hidden ref={windowSheetHold} />;
}
