import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "./styles.css";
import { BrowserPanel, type BrowserContentProps, type BrowserController } from "./BrowserPanel";
import { createRenderer } from "./testing";

/*
 * What the address bar does with what the reader submits. An address that is
 * the app's own is offered to the host before the browser reads it, so it is
 * never loaded and never becomes a web search, which would hand it to a
 * search engine.
 */

const TOKEN = "q3T9vYk2mLx8RfA0pWn4cZs7HbE1uJd6GoV5iNy_-Xt";

/** A panel over a host that records what it is asked, and takes what `mine` says is its own. */
function panel(mine?: (address: string) => boolean) {
    const loaded: string[] = [];
    const offered: string[] = [];
    const controller: BrowserController = {
        browserBack: () => undefined,
        browserForward: () => undefined,
        browserLoad: (url) => void loaded.push(url),
        browserReload: () => undefined,
        browserStop: () => undefined,
        ...(mine
            ? {
                  browserAddressTake(address) {
                      offered.push(address);
                      return mine(address);
                  },
              }
            : {}),
    };
    const content = (props: BrowserContentProps) => (
        <div
            ref={(element) => {
                if (!element) return;
                props.browserControllerReady(controller);
                props.browserLoadingChanged(false);
                props.browserLocationChanged("https://example.com/docs", false, false);
            }}
            style={{ height: "100%" }}
        />
    );
    const view = createRenderer().render(
        () => (
            <div style={{ height: 480 }}>
                <BrowserPanel
                    active
                    initialUrl="https://example.com/docs"
                    renderContent={content}
                />
            </div>
        ),
        { width: 900, height: 480 },
    );
    const field = page.getByRole("textbox", { name: "Address and search", exact: true });
    const submit = async (address: string) => {
        await field.fill(address);
        await userEvent.keyboard("{Enter}");
    };
    return { view, field, loaded, offered, submit };
}

it("hands the host an address that is the app's own instead of loading or searching for it", async () => {
    const invite = (address: string) =>
        /^(?:happy:\/\/cloud|https:\/\/happybases\.com)\/join/u.test(address);
    const { view, field, loaded, offered, submit } = panel(invite);
    await view.ready();
    await expect.element(field).toHaveValue("https://example.com/docs");

    // The app's own scheme, as typed: taken, and neither loaded nor searched.
    await submit(`happy://cloud/join#${TOKEN}`);
    expect(offered).toEqual([`happy://cloud/join#${TOKEN}`]);
    expect(loaded).toEqual([]);
    // The field goes back to where the page is; the link is not left in it.
    await expect.element(field).toHaveValue("https://example.com/docs");

    // A web address the app owns, typed without its scheme, is taken once the
    // browser has read it as an address.
    await submit(`happybases.com/join#${TOKEN}`);
    expect(offered.slice(1)).toEqual([
        `happybases.com/join#${TOKEN}`,
        `https://happybases.com/join#${TOKEN}`,
    ]);
    expect(loaded).toEqual([]);
    await expect.element(field).toHaveValue("https://example.com/docs");

    // Everything else is the browser's: an address loads, words are searched for.
    await submit("example.org/page");
    await submit("happy cloud invite");
    expect(loaded).toEqual([
        "https://example.org/page",
        "https://www.google.com/search?q=happy%20cloud%20invite",
    ]);
});

it.each([
    ["takes nothing", () => false],
    ["has no say at all", undefined],
] as const)(
    "never turns an address in another scheme into a web search when the host %s",
    async (_host, mine) => {
        const { view, loaded, submit } = panel(mine);
        await view.ready();
        await submit(`happy://cloud/join#${TOKEN}`);
        await submit("file:///etc/hosts");
        // Nothing was loaded: above all, no search carrying the address.
        expect(loaded).toEqual([]);
        await submit("localhost:5173");
        expect(loaded).toEqual(["http://localhost:5173/"]);
    },
);
