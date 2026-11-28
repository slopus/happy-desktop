import { EventEmitter } from "node:events";
import type { WebContents } from "electron";
import { expect, it } from "vitest";
import { browserGuestInviteTake } from "./browserGuestInvites";
import { happyInviteLinkUrl } from "./happyLink";

const TOKEN = "q3T9vYk2mLx8RfA0pWn4cZs7HbE1uJd6GoV5iNy_-Xt";
const WEB = `https://happybases.com/join#${TOKEN}`;
const APP = `happy://cloud/join#${TOKEN}`;

/** A workspace browser page with the guards the shell gives it. */
function attached(invites = true) {
    const guest = new EventEmitter() as unknown as WebContents & EventEmitter;
    const opened: string[] = [];
    const take = browserGuestInviteTake(
        guest,
        (candidate) => (invites ? happyInviteLinkUrl(candidate) : undefined),
        (url) => opened.push(url),
    );
    /** The page's navigation guard, as the shell wires it: whether the navigation was stopped. */
    const navigate = (url: string) => take(url) || !/^https?:/u.test(url);
    return {
        opened,
        take,
        navigate,
        click: () => guest.emit("input-event", {}, { type: "mouseDown" }),
    };
}

it("never loads an invite link in a page, and hands it to the window on the reader's press", () => {
    const page = attached();
    page.click();
    // Followed in the page: stopped, and the window has it in the app's own form.
    expect(page.navigate(WEB)).toBe(true);
    expect(page.opened).toEqual([APP]);
    // The app's own form, and a decorated link, the same way.
    page.click();
    expect(page.navigate(APP)).toBe(true);
    page.click();
    expect(page.navigate(`https://happybases.com/join?utm_source=mail#${TOKEN}`)).toBe(true);
    expect(page.opened).toEqual([APP, APP, APP]);
    // The web address, its query and its token never travel as a page's address.
    expect(page.opened.join(" ")).not.toContain("happybases.com");
});

it("opens at most one invitation per input, and none without input", () => {
    const page = attached();
    // A page that sends itself there on a timer is stopped and raises nothing.
    expect(page.navigate(WEB)).toBe(true);
    expect(page.take(WEB)).toBe(true);
    expect(page.opened).toEqual([]);
    // One press, one invitation, however many times the page asks.
    page.click();
    expect(page.take(WEB)).toBe(true);
    expect(page.take(WEB)).toBe(true);
    expect(page.take(APP)).toBe(true);
    expect(page.opened).toEqual([APP]);
});

it("calls an invite address without a well-formed token invalid, and still loads nothing", () => {
    const page = attached();
    for (const url of [
        "https://happybases.com/join",
        `https://happybases.com/join?token=${TOKEN}`,
        `https://happybases.com/join#${TOKEN}#${TOKEN}`,
    ]) {
        page.click();
        expect(page.navigate(url), url).toBe(true);
    }
    // What the window is handed carries no token and reads as invalid.
    expect(page.opened).toEqual(Array.from({ length: 3 }, () => "happy://cloud/join"));
});

it("leaves every other address to the browser", () => {
    const page = attached();
    page.click();
    for (const url of [
        "https://happybases.com/",
        "https://happybases.com/join/",
        `https://happybases.com/joins#${TOKEN}`,
        `https://example.com/join#${TOKEN}`,
        `http://happybases.com/join#${TOKEN}`,
        "about:blank",
    ])
        expect(page.take(url), url).toBe(false);
    expect(page.opened).toEqual([]);
    // The reader's press was not spent on them.
    expect(page.take(WEB)).toBe(true);
    expect(page.opened).toEqual([APP]);
});

it("changes nothing on a build that shows no invitations", () => {
    const page = attached(false);
    page.click();
    expect(page.take(WEB)).toBe(false);
    expect(page.take(APP)).toBe(false);
    expect(page.opened).toEqual([]);
});
