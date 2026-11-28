// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { BrowserController } from "happy-desktop-ui";
import type { DesktopBrowserPopup, DesktopBrowserTunnelFailure } from "../shared/desktopContract";
import { DesktopBrowserGuest, type DesktopBrowserProps } from "./desktopBrowserView";

const GUEST_ID = 7;
/** The native guest's own method, on the element jsdom makes for `webview`. */
const guestElement = HTMLElement.prototype as HTMLElement & { getWebContentsId?: () => number };

afterEach(() => {
    delete guestElement.getWebContentsId;
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

/**
 * Mounts one artifact page's guest against a stub bridge, with the native
 * guest element standing in as jsdom's unknown `webview` element, and boots
 * it as Electron does with its first `dom-ready`.
 */
async function guestMount(props: Partial<DesktopBrowserProps>) {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    let tunnelFailed: ((failure: DesktopBrowserTunnelFailure) => void) | undefined;
    let popupRequested: ((popup: DesktopBrowserPopup) => void) | undefined;
    let controller: BrowserController | undefined;
    const browserNetworkCommand = vi.fn((..._command: unknown[]) => Promise.resolve());
    vi.stubGlobal("happyDesktop", {
        browserNetworkResolve: vi.fn(),
        browserNetworkProfileOpen: vi.fn(() => Promise.resolve("persist:happy-browser-test")),
        browserNetworkCommand,
        browserNetworkPopupSubscribe: (listener: (popup: DesktopBrowserPopup) => void) => {
            popupRequested = listener;
            return () => undefined;
        },
        browserNetworkMissingSubscribe: () => () => undefined,
        browserStatusSubscribe: () => () => undefined,
        browserTunnelFailureSubscribe: (
            listener: (failure: DesktopBrowserTunnelFailure) => void,
        ) => {
            tunnelFailed = listener;
            return () => undefined;
        },
    });
    guestElement.getWebContentsId = () => GUEST_ID;
    const browserFailed = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
        root.render(
            <DesktopBrowserGuest
                browserControllerReady={(next) => {
                    controller = next;
                }}
                browserFailed={browserFailed}
                browserLoadingChanged={() => undefined}
                browserLocationChanged={() => undefined}
                browserTitleChanged={() => undefined}
                source="about:blank"
                target={{
                    connectionId: "cloud-test",
                    artifactId: "art_live",
                    networkId: "net_agent",
                }}
                {...props}
            />,
        );
    });
    const view = host.querySelector("webview");
    if (!view) throw new Error("The guest never opened its profile.");
    await act(async () => view.dispatchEvent(new Event("dom-ready")));
    return {
        browserFailed,
        /** The commands the guest sent the shell, as `[action, url]`. */
        commands: () =>
            browserNetworkCommand.mock.calls.map((call) => {
                const command = call[2] as { action: string; url?: string };
                return [command.action, command.url];
            }),
        controller: () => {
            if (!controller) throw new Error("The guest never handed out its controller.");
            return controller;
        },
        popup: (url: string) => act(() => popupRequested?.({ guestId: GUEST_ID, url })),
        tunnelFail: (failure: Omit<DesktopBrowserTunnelFailure, "guestId">) =>
            act(() => tunnelFailed?.({ guestId: GUEST_ID, ...failure })),
        unmount: () => act(() => root.unmount()),
    };
}

it("hands a refused tunnel to the tab instead of showing a failed page", async () => {
    const browserRefused = vi.fn();
    const guest = await guestMount({ browserRefused });

    await guest.tunnelFail({
        url: "http://localhost:5173/",
        message: "This agent's compute is offline.",
        refusal: "computeOffline",
    });
    expect(browserRefused).toHaveBeenCalledWith("computeOffline");
    expect(guest.browserFailed).not.toHaveBeenCalled();

    // Any other tunnel failure is the page's to show.
    await guest.tunnelFail({ url: "http://localhost:5173/", message: "Connection refused." });
    expect(browserRefused).toHaveBeenCalledTimes(1);
    expect(guest.browserFailed).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Connection refused." }),
    );
    await guest.unmount();
});

it("shows a refused tunnel as a failed page where nothing can close the tab", async () => {
    const guest = await guestMount({});
    await guest.tunnelFail({
        url: "http://localhost:5173/",
        message: "This agent has no compute.",
        refusal: "computeDetached",
    });
    expect(guest.browserFailed).toHaveBeenCalledWith(
        expect.objectContaining({ message: "This agent has no compute." }),
    );
    await guest.unmount();
});

it("gives the window a link of its own instead of loading it, opening it, or searching for it", async () => {
    const mine = "https://happybases.com/join#q3T9vYk2mLx8RfA0pWn4cZs7HbE1uJd6GoV5iNy_-Xt";
    const taken: [string, string][] = [];
    const browserPopupRequested = vi.fn();
    const guest = await guestMount({
        browserPopupRequested,
        appLinkTake(candidate, from) {
            if (candidate !== mine) return false;
            taken.push([candidate, from]);
            return true;
        },
    });
    const controller = guest.controller();

    // The address bar offers what was typed before anything is loaded.
    expect(controller.browserAddressTake?.(mine)).toBe(true);
    expect(controller.browserAddressTake?.("https://example.com/")).toBe(false);
    // A load of it by any other road is not sent to the shell.
    await act(async () => controller.browserLoad(mine));
    // Nor is a page's popup onto it given a tab.
    await guest.popup(mine);
    expect(taken).toEqual([
        [mine, "address"],
        [mine, "load"],
        [mine, "popup"],
    ]);
    expect(guest.commands()).toEqual([]);
    expect(browserPopupRequested).not.toHaveBeenCalled();

    // Every other address is the browser's, as before.
    await act(async () => controller.browserLoad("https://example.com/"));
    await guest.popup("https://example.com/next");
    expect(guest.commands()).toEqual([["load", "https://example.com/"]]);
    expect(browserPopupRequested).toHaveBeenCalledWith("https://example.com/next");
    await guest.unmount();
});
