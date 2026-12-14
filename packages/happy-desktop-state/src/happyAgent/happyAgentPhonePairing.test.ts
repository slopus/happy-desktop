import { describe, expect, it, vi } from "vitest";
import {
    happyAgentPhonePairingStoreCreate,
    type HappyAgentPhonePairingHost,
    type HappyAgentPhonePairingHostState,
    type HappyAgentPhonePairingHostUpdate,
} from "./happyAgentPhonePairing.js";

const LINK = "https://link.happy.page/#1/phone?q2X8yR0pLkV3m9TfWc1nZb7Ha4Ue6sJdGo5iBtNwPxE";

/** A shell whose pairings each test moves along by hand. */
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
                state: { kind: "code", link: LINK, expiresAt: 1_000 } as const,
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
        waiting.get(attemptId)?.({ attemptId, version, state });
        await Promise.resolve();
        await Promise.resolve();
    };
    return { host, move };
}

const settle = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
};

const claim = (claimId: string, emoji = ["🐶", "🍕", "🚀", "🌵"]) =>
    ({ kind: "claimed", claimId, emoji, expiresAt: 1_000 }) as const;

describe("happyAgentPhonePairingStore", () => {
    it("makes one code, shows the claim's emoji, and approves exactly that claim", async () => {
        const { host, move } = shell();
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        store.pairingEnsure();
        await settle();
        expect(host.begin).toHaveBeenCalledTimes(1);
        expect(store.get()).toEqual({ kind: "code", link: LINK, expiresAt: 1_000 });
        await move("attempt-1", claim("claim-a"));
        expect(store.get()).toMatchObject({ kind: "claimed", claimId: "claim-a" });
        store.emojiMatchConfirm("claim-a");
        expect(store.get()).toMatchObject({ kind: "claimed", approving: true });
        await settle();
        expect(host.approve).toHaveBeenCalledWith("attempt-1", "claim-a");
        expect(store.get()).toEqual({ kind: "approved" });
    });

    it("ignores an Emoji match click for a claim no longer on screen", async () => {
        const { host, move } = shell();
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        await settle();
        await move("attempt-1", claim("claim-a"));
        await move("attempt-1", claim("claim-b", ["🦊", "🍩", "🛸", "🌻"]));
        store.emojiMatchConfirm("claim-a");
        await settle();
        expect(host.approve).not.toHaveBeenCalled();
        expect(store.get()).toMatchObject({ kind: "claimed", claimId: "claim-b" });
    });

    it("Don't match stops the pairing at the shell, and a new code is a new pairing", async () => {
        const { host, move } = shell();
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        await settle();
        await move("attempt-1", claim("claim-a"));
        store.emojiMismatchReport("claim-a");
        expect(store.get()).toEqual({ kind: "ended", reason: "mismatch" });
        expect(host.cancel).toHaveBeenCalledWith("attempt-1");
        // A click on the stopped pairing's answers does nothing.
        store.emojiMatchConfirm("claim-a");
        await settle();
        expect(host.approve).not.toHaveBeenCalled();
        // The old pairing reporting its end changes nothing on screen.
        await move("attempt-1", { kind: "cancelled" });
        expect(store.get()).toEqual({ kind: "ended", reason: "mismatch" });
        store.pairingRetry();
        await settle();
        expect(host.begin).toHaveBeenCalledTimes(2);
        expect(store.get()).toMatchObject({ kind: "code" });
        // Answers for the old pairing's claim reach nothing.
        await move("attempt-2", claim("claim-c"));
        store.emojiMatchConfirm("claim-a");
        await settle();
        expect(host.approve).not.toHaveBeenCalled();
    });

    it("says why an approval was refused and lets the person answer again", async () => {
        const { host, move } = shell();
        host.approve.mockResolvedValueOnce({ ok: false, message: "Check again." } as never);
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        await settle();
        await move("attempt-1", claim("claim-a"));
        store.emojiMatchConfirm("claim-a");
        await settle();
        expect(store.get()).toMatchObject({ kind: "claimed", problem: "Check again." });
        expect(store.get()).not.toHaveProperty("approving");
    });

    it("tells its owner once the phone redeemed, and stops nothing after", async () => {
        const { host, move } = shell();
        const output = vi.fn();
        const store = happyAgentPhonePairingStoreCreate(host, output);
        store.pairingEnsure();
        await settle();
        await move("attempt-1", { kind: "redeemed" });
        expect(output).toHaveBeenCalledWith({ type: "pairingRedeemed" });
        store.pairingStop();
        expect(host.cancel).not.toHaveBeenCalled();
        expect(store.get()).toEqual({ kind: "idle" });
    });

    it("leaving stops the pairing; a code made after leaving is stopped at once", async () => {
        const { host } = shell();
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        store.pairingStop();
        await settle();
        expect(host.cancel).toHaveBeenCalledWith("attempt-1");
        expect(store.get()).toEqual({ kind: "idle" });
    });

    it("leaves the stores' way in to a shell that says unsupported", async () => {
        const { host } = shell();
        host.begin.mockResolvedValueOnce({
            attemptId: "x",
            version: 1,
            state: { kind: "unsupported" },
        } as never);
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        await settle();
        expect(store.get()).toEqual({ kind: "unsupported" });
        expect(host.wait).not.toHaveBeenCalled();
    });

    it("makes a new code after a phone redeemed, once closed and opened again", async () => {
        const { host, move } = shell();
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        await settle();
        await move("attempt-1", { kind: "redeemed" });
        expect(store.get()).toEqual({ kind: "redeemed" });
        // Opening again while it still shows the phone signed in makes nothing new.
        store.pairingEnsure();
        await settle();
        expect(host.begin).toHaveBeenCalledTimes(1);
        store.pairingStop();
        store.pairingEnsure();
        await settle();
        expect(host.begin).toHaveBeenCalledTimes(2);
        expect(store.get()).toMatchObject({ kind: "code" });
    });

    it("makes nothing until asked, and nothing after it is disposed", async () => {
        const { host } = shell();
        const store = happyAgentPhonePairingStoreCreate(host);
        await settle();
        expect(host.begin).not.toHaveBeenCalled();
        store.pairingEnsure();
        await settle();
        store[Symbol.dispose]();
        expect(host.cancel).toHaveBeenCalledWith("attempt-1");
        store.pairingEnsure();
        await settle();
        expect(host.begin).toHaveBeenCalledTimes(1);
    });

    it("where the phone confirms, only shows its emoji: no approval, Cancel ends it", async () => {
        const { host, move } = shell();
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        await settle();
        await move("attempt-1", {
            ...claim("claim-a", ["🦊", "🌵", "🚲", "🍋"]),
            confirmation: "phone",
        });
        expect(store.get()).toMatchObject({
            kind: "claimed",
            confirmation: "phone",
            emoji: ["🦊", "🌵", "🚲", "🍋"],
        });
        // An Emoji match from anywhere is never sent: the phone answers.
        store.emojiMatchConfirm("claim-a");
        await settle();
        expect(host.approve).not.toHaveBeenCalled();
        store.pairingCancel();
        expect(host.cancel).toHaveBeenCalledWith("attempt-1");
        expect(store.get()).toEqual({ kind: "ended", reason: "cancelled" });
        // A new code after Cancel is a new pairing.
        store.pairingRetry();
        await settle();
        expect(host.begin).toHaveBeenCalledTimes(2);
        expect(store.get()).toMatchObject({ kind: "code" });
    });

    it("follows the phone's confirmation through approved until it redeems", async () => {
        const { host, move } = shell();
        const redeemed = vi.fn();
        const store = happyAgentPhonePairingStoreCreate(host, redeemed);
        store.pairingEnsure();
        await settle();
        await move("attempt-1", { ...claim("claim-a"), confirmation: "phone" });
        await move("attempt-1", { kind: "approved" });
        expect(store.get()).toEqual({ kind: "approved" });
        expect(redeemed).not.toHaveBeenCalled();
        await move("attempt-1", { kind: "redeemed" });
        expect(store.get()).toEqual({ kind: "redeemed" });
        expect(redeemed).toHaveBeenCalledWith({ type: "pairingRedeemed" });
        expect(host.approve).not.toHaveBeenCalled();
    });

    it("Cancel while the code waits stops it at the shell", async () => {
        const { host } = shell();
        const store = happyAgentPhonePairingStoreCreate(host);
        store.pairingEnsure();
        await settle();
        store.pairingCancel();
        expect(host.cancel).toHaveBeenCalledWith("attempt-1");
        expect(store.get()).toEqual({ kind: "ended", reason: "cancelled" });
    });
});
