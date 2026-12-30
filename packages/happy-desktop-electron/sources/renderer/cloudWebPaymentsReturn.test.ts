import { afterEach, expect, it, vi } from "vitest";
import { cloudWebPaymentsReturn } from "./cloudWeb";

afterEach(() => vi.unstubAllGlobals());

function openAt(address: string) {
    const replaceState = vi.fn();
    const request = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("window", {
        location: { href: address },
        history: { state: null, replaceState },
    });
    vi.stubGlobal("fetch", request);
    cloudWebPaymentsReturn();
    return { replaceState, request };
}

it.each(["success", "cancel"])("opens Billing after a plan checkout's %s", (result) => {
    const { replaceState, request } = openAt(
        `https://team.example.com/?payments=plan&result=${result}`,
    );
    expect(String(replaceState.mock.calls[0]?.[2])).toBe(
        "https://team.example.com/#/settings/payments",
    );
    expect(request).toHaveBeenCalledExactlyOnceWith(
        "/v0/payments/sync",
        expect.objectContaining({ method: "POST" }),
    );
});

it("does nothing at any other address", () => {
    const { replaceState, request } = openAt("https://team.example.com/#/settings/general");
    expect(replaceState).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
});
