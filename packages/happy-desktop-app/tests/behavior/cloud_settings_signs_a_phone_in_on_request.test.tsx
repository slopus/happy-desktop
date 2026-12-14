import { act, fireEvent, render } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { expect, it, vi } from "vitest";
import {
    happyAgentPhonePairingStoreCreate,
    type HappyAgentPhonePairingHost,
    type HappyAgentPhonePairingHostState,
    type HappyAgentPhonePairingHostUpdate,
    type HappyAgentPhonePairingStore,
} from "happy-desktop-state";
import { HappyAgentCloudMobileSettings, type HappyAgentCloudPhoneLink } from "happy-desktop-ui";
import { appCloudPhoneSignIn } from "../../sources/components/appCloudPhoneSignIn";

/*
 * Settings › Mobile access on a Happy Cloud server signs a phone in to that
 * server on its own: a code only once Show QR code is pressed, the four emoji
 * with two equal answers, and nothing left waiting once the dialog goes,
 * however it goes.
 */

const LINK = "https://link.happy.page/#1/phone?q2X8yR0pLkV3m9TfWc1nZb7Ha4Ue6sJdGo5iBtNwPxE";

function shell() {
    let attempts = 0;
    const waiting = new Map<string, (update: HappyAgentPhonePairingHostUpdate) => void>();
    const versions = new Map<string, number>();
    const host = {
        begin: vi.fn(async () => {
            const attemptId = `attempt-${++attempts}`;
            versions.set(attemptId, 1);
            return {
                attemptId,
                version: 1,
                state: { kind: "code", link: LINK, expiresAt: 300_000 } as const,
            };
        }),
        wait: vi.fn(
            (attemptId: string) =>
                new Promise<HappyAgentPhonePairingHostUpdate>((resolve) =>
                    waiting.set(attemptId, resolve),
                ),
        ),
        approve: vi.fn(async () => ({ ok: true }) as const),
        cancel: vi.fn(async () => undefined),
    } satisfies HappyAgentPhonePairingHost;
    const move = async (attemptId: string, state: HappyAgentPhonePairingHostState) => {
        const version = (versions.get(attemptId) ?? 0) + 1;
        versions.set(attemptId, version);
        await act(async () => waiting.get(attemptId)?.({ attemptId, version, state }));
    };
    return { host, move };
}

/** The page as Settings draws it for one server's store. */
function Page(props: { readonly store: HappyAgentPhonePairingStore }) {
    const { store } = props;
    const pairing = useSyncExternalStore(store.subscribe, store.get, store.get);
    const phone = appCloudPhoneSignIn(store, pairing, 0);
    const link: HappyAgentCloudPhoneLink | undefined =
        pairing.kind === "unsupported"
            ? { kind: "manual", stores: [] }
            : phone
              ? { kind: "code", phone }
              : undefined;
    return (
        <HappyAgentCloudMobileSettings
            serverLabel="Acme"
            onLinkOpen={store.pairingEnsure}
            onLinkClose={store.pairingStop}
            onLinkGone={store.pairingStop}
            {...(link ? { link } : {})}
        />
    );
}

const settle = () => act(async () => undefined);

it("makes a code only when asked, and asks about the emoji with two equal answers", async () => {
    const { host, move } = shell();
    const store = happyAgentPhonePairingStoreCreate(host);
    const view = render(<Page store={store} />);
    await settle();
    expect(host.begin).not.toHaveBeenCalled();
    expect(view.queryByRole("dialog")).toBeNull();

    fireEvent.click(view.getByRole("button", { name: "Show QR code" }));
    await settle();
    expect(host.begin).toHaveBeenCalledTimes(1);
    expect(view.getByRole("dialog").textContent).toContain("Get Happy on your phone");

    await move("attempt-1", {
        kind: "claimed",
        claimId: "claim-a",
        emoji: ["🐶", "🍕", "🚀", "🌵"],
        expiresAt: 300_000,
    });
    const dialog = view.getByRole("dialog");
    expect(dialog.textContent).toContain("Check all four on your own phone");
    const mismatch = view.getByRole("button", { name: "Don't match" });
    const match = view.getByRole("button", { name: "Emoji match" });
    // Neither answer is preferred: the same face, and neither holds focus.
    expect(mismatch.className).toBe(match.className);
    expect(document.activeElement).not.toBe(match);
    expect(document.activeElement).not.toBe(mismatch);

    fireEvent.click(match);
    await settle();
    expect(host.approve).toHaveBeenCalledWith("attempt-1", "claim-a");
    view.unmount();
});

it("where the phone confirms, shows the emoji to compare with no answer here, and Cancel retries", async () => {
    const { host, move } = shell();
    const store = happyAgentPhonePairingStoreCreate(host);
    const view = render(<Page store={store} />);
    fireEvent.click(view.getByRole("button", { name: "Show QR code" }));
    await settle();
    // The signed-in computer's code lets anyone who scans it in: the page says to keep it private.
    expect(view.getByRole("dialog").textContent).toContain("Keep this code private");

    await move("attempt-1", {
        kind: "claimed",
        claimId: "claim-a",
        emoji: ["🦊", "🌵", "🚲", "🍋"],
        expiresAt: 300_000,
        confirmation: "phone",
    });
    const dialog = view.getByRole("dialog");
    expect(dialog.textContent).toContain("Confirm on your phone");
    expect(view.getByLabelText("Verification emoji: 🦊 🌵 🚲 🍋")).toBeTruthy();
    expect(view.queryByRole("button", { name: "Emoji match" })).toBeNull();
    expect(view.queryByRole("button", { name: "Don't match" })).toBeNull();

    // The phone's own approval moves on, through approved to redeemed.
    await move("attempt-1", { kind: "approved" });
    expect(view.getByRole("dialog").textContent).toContain("Waiting for your phone");
    await move("attempt-1", { kind: "redeemed" });
    expect(view.getByRole("dialog").textContent).toContain("Signed in on your phone");
    expect(host.approve).not.toHaveBeenCalled();
    view.unmount();
});

it("Cancel on the phone's emoji stops the code, and a new one can be made", async () => {
    const { host, move } = shell();
    const store = happyAgentPhonePairingStoreCreate(host);
    const view = render(<Page store={store} />);
    fireEvent.click(view.getByRole("button", { name: "Show QR code" }));
    await settle();
    await move("attempt-1", {
        kind: "claimed",
        claimId: "claim-a",
        emoji: ["🦊", "🌵", "🚲", "🍋"],
        expiresAt: 300_000,
        confirmation: "phone",
    });
    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    await settle();
    expect(host.cancel).toHaveBeenCalledWith("attempt-1");
    expect(host.approve).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole("button", { name: "Show a new code" }));
    await settle();
    expect(host.begin).toHaveBeenCalledTimes(2);
    view.unmount();
});

it("Don't match stops the code, and a new one can be made", async () => {
    const { host, move } = shell();
    const store = happyAgentPhonePairingStoreCreate(host);
    const view = render(<Page store={store} />);
    fireEvent.click(view.getByRole("button", { name: "Show QR code" }));
    await settle();
    await move("attempt-1", {
        kind: "claimed",
        claimId: "claim-a",
        emoji: ["🐶", "🍕", "🚀", "🌵"],
        expiresAt: 300_000,
    });
    fireEvent.click(view.getByRole("button", { name: "Don't match" }));
    await settle();
    expect(host.cancel).toHaveBeenCalledWith("attempt-1");
    expect(host.approve).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole("button", { name: "Show a new code" }));
    await settle();
    expect(host.begin).toHaveBeenCalledTimes(2);
    view.unmount();
});

it("stops a waiting code when the dialog goes with the page, and makes a new one after a phone signed in", async () => {
    const { host, move } = shell();
    const store = happyAgentPhonePairingStoreCreate(host);
    const view = render(<Page store={store} />);
    fireEvent.click(view.getByRole("button", { name: "Show QR code" }));
    await settle();
    // Leaving Settings, or opening another server's, takes the dialog away.
    view.unmount();
    expect(host.cancel).toHaveBeenCalledWith("attempt-1");
    expect(store.get().kind).toBe("idle");

    const again = render(<Page store={store} />);
    fireEvent.click(again.getByRole("button", { name: "Show QR code" }));
    await settle();
    await move("attempt-2", { kind: "redeemed" });
    expect(again.getByRole("dialog").textContent).toContain("Signed in on your phone");
    fireEvent.click(again.getByRole("button", { name: "Close" }));
    await settle();
    expect(again.queryByRole("dialog")).toBeNull();
    fireEvent.click(again.getByRole("button", { name: "Show QR code" }));
    await settle();
    expect(host.begin).toHaveBeenCalledTimes(3);
    again.unmount();
});

it("shows the steps to sign in by hand where the server can't make a code", async () => {
    const { host } = shell();
    host.begin.mockResolvedValueOnce({
        attemptId: "x",
        version: 1,
        state: { kind: "unsupported" },
    } as never);
    const store = happyAgentPhonePairingStoreCreate(host);
    const view = render(<Page store={store} />);
    fireEvent.click(view.getByRole("button", { name: "Show QR code" }));
    await settle();
    const dialog = view.getByRole("dialog");
    expect(dialog.textContent).toContain("Sign in to Happy Cloud with the account you use here.");
    expect(dialog.querySelector("svg[aria-label], canvas, [data-testid*='qr']")).toBeNull();
    view.unmount();
});

it("without a way to make a code, the row itself says how to sign in by hand", () => {
    const view = render(
        <HappyAgentCloudMobileSettings serverLabel="Acme" onLinkClose={() => {}} />,
    );
    expect(view.queryByRole("button", { name: "Show QR code" })).toBeNull();
    expect(view.getByTestId("happy-cloud-mobile-settings-manual").textContent).toContain(
        "Open Acme.",
    );
    view.unmount();
});
