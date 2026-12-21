import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import "./styles.css";
import { direct, now } from "../dev/pages/mobilePairingFixtures";
import { desktopMobilePairingOptionsCopy } from "./DesktopMobileSetup";
import { MobilePairingOptions } from "./MobilePairingOptions";

/*
 * Who answers the emoji follows the Happy Agent. An older one, and one whose
 * version is not known yet, completes a pairing only once both screens say
 * the emoji match, so this computer offers Emoji match beside Don't match. A
 * newer one completes on the phone's answer alone: this computer shows the
 * emoji, says where to answer, and can still Cancel.
 */

let root: Root | undefined;
let host: HTMLElement | undefined;

afterEach(() => {
    root?.unmount();
    host?.remove();
    root = undefined;
    host = undefined;
});

function shown(phoneConfirmsAlone: boolean | undefined) {
    const onDirectConfirm = vi.fn();
    const onDirectReject = vi.fn();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    flushSync(() =>
        root?.render(
            <MobilePairingOptions
                direct={direct.verifying}
                layout="setup"
                now={now}
                onDirectConfirm={onDirectConfirm}
                onDirectReject={onDirectReject}
                onDirectStart={() => undefined}
                {...(phoneConfirmsAlone === undefined
                    ? {}
                    : { directPhoneConfirmsAlone: phoneConfirmsAlone })}
            />,
        ),
    );
    const element = host;
    const button = (testId: string) =>
        element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
    return { element, button, onDirectConfirm, onDirectReject };
}

it("offers Emoji match on this computer for a Happy Agent that waits for both", () => {
    const view = shown(false);
    const confirm = view.button("happy-mobile-direct-confirm");
    expect(confirm?.textContent).toBe("Match");
    expect(confirm?.disabled).toBe(false);
    confirm?.click();
    expect(view.onDirectConfirm).toHaveBeenCalledTimes(1);
    expect(view.button("happy-mobile-direct-reject")?.textContent).toBe("Don't match");
    expect(view.element.textContent).not.toContain("Confirm on your phone only if");
    expect(
        desktopMobilePairingOptionsCopy({
            view: null,
            verifying: true,
            completed: false,
            phoneConfirmsAlone: false,
        }),
    ).toBe("Check the emoji on this computer and on your phone.");
});

it("offers Emoji match on this computer while the Happy Agent's version is unknown", () => {
    const view = shown(undefined);
    const confirm = view.button("happy-mobile-direct-confirm");
    expect(confirm?.textContent).toBe("Match");
    confirm?.click();
    expect(view.onDirectConfirm).toHaveBeenCalledTimes(1);
    expect(desktopMobilePairingOptionsCopy({ view: null, verifying: true, completed: false })).toBe(
        "Check the emoji on this computer and on your phone.",
    );
});

it("leaves the answer to the phone for a Happy Agent that completes on it alone", () => {
    const view = shown(true);
    expect(view.button("happy-mobile-direct-confirm")).toBeNull();
    expect(view.element.textContent).toContain(
        "Confirm on your phone only if all four emoji match in the same order.",
    );
    const reject = view.button("happy-mobile-direct-reject");
    expect(reject?.textContent).toBe("Cancel");
    reject?.click();
    expect(view.onDirectReject).toHaveBeenCalledTimes(1);
    expect(view.onDirectConfirm).not.toHaveBeenCalled();
    expect(
        desktopMobilePairingOptionsCopy({
            view: null,
            verifying: true,
            completed: false,
            phoneConfirmsAlone: true,
        }),
    ).toBe("Confirm on your phone that the emoji match.");
});
