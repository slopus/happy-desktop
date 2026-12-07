import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "./styles.css";
import { CloudWaitlist } from "./CloudWaitlist";
import { createRenderer } from "./testing";

afterEach(() => vi.restoreAllMocks());

it("copies the waitlist email with feedback and keeps the social links", async () => {
    const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const external = vi.fn();
    const view = createRenderer();
    view.render(
        () => (
            <CloudWaitlist
                appearance="dark"
                availability="reserved"
                handle="happy-team"
                onExternalOpen={external}
                state="joined"
            />
        ),
        { width: 1280, height: 800 },
    );
    await view.ready();
    const email = view.$('[aria-label="Copy Kirill’s email address"]');
    const caption = email.element.querySelector(".happy-copy-button__caption");
    const before = email.bounds();
    expect(before.width).toBe(168);
    expect(before.height).toBe(44);
    await userEvent.click(email.element);
    await expect.poll(() => write.mock.calls).toEqual([["kirill@happy.engineering"]]);
    await expect.poll(() => caption?.textContent).toBe("Email copied");
    expect(email.bounds()).toEqual(before);
    expect(external).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 1800));
    expect(caption?.textContent).toBe("Email copied");
    await expect.poll(() => caption?.textContent, { timeout: 5000 }).toBe("Email me");
    expect(email.bounds()).toEqual(before);
    await userEvent.click(view.$('[aria-label="Kirill on X"]').element);
    await userEvent.click(view.$('[aria-label="Happy on Discord"]').element);
    expect(external.mock.calls).toEqual([
        ["https://x.com/bra1n_dump"],
        ["https://discord.gg/fX9WBAhyfD"],
    ]);
    expect(write).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
});
