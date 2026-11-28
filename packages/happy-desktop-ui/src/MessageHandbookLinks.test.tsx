import { expect, it } from "vitest";
import "./styles.css";
import { Message } from "./Message";
import {
    messageHandbookPageFromHref,
    messageReferencesNamed,
    messageReferencesPlainText,
    messageReferencesResolve,
    messageReferencesSignature,
    type MessageHandbookPageView,
    type MessageReferences,
} from "./messageReferences";
import { createRenderer } from "./testing";

/*
 * `happy://handbook/<itemId>` links, which happy-agent-client's grammar does
 * not read yet: a page the reader may open reads as its title and opens in the
 * handbook; any other reads as the same placeholder, revealing nothing.
 */

function referencesOf(
    pages: Record<string, MessageHandbookPageView> | undefined,
    opened: string[] = [],
): MessageReferences {
    return {
        view: (reference) => ({ type: "text", label: `an unavailable ${reference.kind}` }),
        open: () => undefined,
        handbook: {
            // `undefined` pages: the handbook is still being read.
            page: (itemId) => (pages === undefined ? undefined : (pages[itemId] ?? null)),
            open: (itemId) => {
                opened.push(itemId);
            },
        },
    };
}

const PAGES = {
    hb_deploys: { title: "Deploys", private: false },
    hb_mine: { title: "My review checklist", private: true },
};

const BODY =
    "See [the deploy page](happy://handbook/hb_deploys), [my notes](happy://handbook/hb_mine), " +
    "[Kirill's notes](happy://handbook/hb_kirill) and [old](happy://handbook/hb_removed).";

it("names a handbook link by its page, and every page the reader can't open alike", () => {
    const references = referencesOf(PAGES);
    expect(messageReferencesResolve(BODY, references, false)).toBe(
        "See [Deploys](happy://handbook/hb_deploys), " +
            "[My review checklist](happy://handbook/hb_mine), " +
            "an unavailable handbook page and an unavailable handbook page.",
    );
    expect(messageReferencesPlainText(BODY, references)).toBe(
        "See Deploys, My review checklist, an unavailable handbook page and an unavailable handbook page.",
    );
    // While the handbook is read, a link is a stand-in and opens nothing.
    expect(messageReferencesResolve(BODY, referencesOf(undefined), false)).toBe(
        "See a handbook page, a handbook page, a handbook page and a handbook page.",
    );
    // Where no handbook is behind the references, every link is unavailable.
    expect(
        messageReferencesResolve(
            "[x](happy://handbook/hb_deploys)",
            { ...references, handbook: undefined },
            false,
        ),
    ).toBe("an unavailable handbook page");
    expect(messageHandbookPageFromHref("happy://handbook/hb_kirill", references)).toBeUndefined();
    expect(messageHandbookPageFromHref("happy://handbook/hb_mine", references)).toEqual({
        itemId: "hb_mine",
        page: PAGES.hb_mine,
    });
    // A malformed one stays what the grammar makes of it.
    expect(messageReferencesResolve("[x](happy://handbook/a/b)", references, false)).toBe(
        "an unavailable reference",
    );
});

it("re-sizes a row when a linked page's title arrives or changes", () => {
    const named = messageReferencesNamed(BODY);
    expect(named.map((entry) => `${entry.kind}:${entry.id}`)).toEqual([
        "handbook:hb_deploys",
        "handbook:hb_mine",
        "handbook:hb_kirill",
        "handbook:hb_removed",
    ]);
    const reading = messageReferencesSignature(named, referencesOf(undefined));
    const ready = messageReferencesSignature(named, referencesOf(PAGES));
    const renamed = messageReferencesSignature(
        named,
        referencesOf({ ...PAGES, hb_deploys: { title: "Deploying", private: false } }),
    );
    expect(new Set([reading, ready, renamed]).size).toBe(3);
});

it("opens a page in the handbook from a message, with the lock on a private one", async () => {
    const opened: string[] = [];
    const view = createRenderer();
    view.render(
        () => (
            <div data-testid="handbook">
                <Message agent author="Joy" body={BODY} references={referencesOf(PAGES, opened)} />
            </div>
        ),
        { width: 640, height: 160 },
    );
    await view.ready();
    const links = [
        ...view
            .$('[data-testid="handbook"] [data-happy-desktop-ui="message-body"]')
            .element.querySelectorAll<HTMLAnchorElement>(
                '[data-happy-desktop-ui="message-md-handbook"]',
            ),
    ];
    // The words of each link, without the lock's glyph.
    const words = (link: HTMLAnchorElement) =>
        (link.textContent ?? "").replace(
            link.querySelector('[aria-label="Private"]')?.textContent ?? "",
            "",
        );
    expect(links.map(words)).toEqual(["Deploys", "My review checklist"]);
    expect(links.map((link) => link.hasAttribute("data-private"))).toEqual([false, true]);
    expect(links[1]!.querySelector('[aria-label="Private"]')).not.toBeNull();
    expect(links[0]!.querySelector('[aria-label="Private"]')).toBeNull();
    for (const link of links) {
        const click = new MouseEvent("click", { bubbles: true, cancelable: true });
        link.dispatchEvent(click);
        expect(click.defaultPrevented, "a happy:// link never reaches the browser").toBe(true);
    }
    expect(opened).toEqual(["hb_deploys", "hb_mine"]);
    // The pages the reader can't open are words, not links.
    expect(view.$('[data-testid="handbook"]').element.textContent).toContain(
        "an unavailable handbook page and an unavailable handbook page",
    );
});
