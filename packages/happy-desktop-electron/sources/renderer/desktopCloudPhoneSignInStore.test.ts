import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    DesktopHappyCloudPhoneSignIn,
    DesktopHappyCloudPhoneSignInResult,
} from "../shared/desktopContract";
import { desktopCloudPhoneSignInStoreCreate } from "./desktopCloudPhoneSignInStore";

const EMOJI = ["🦊", "🌵", "🚲", "🍋"];
const LINK = "https://example.invalid/inert";

/** A shell whose codes each test ends by hand. */
function shell(begun: (n: number) => DesktopHappyCloudPhoneSignIn = () => code()) {
    let attempts = 0;
    const ends = new Map<string, (result: DesktopHappyCloudPhoneSignInResult) => void>();
    const bridge = {
        phoneSignInBegin: vi.fn(async () => begun(++attempts)),
        phoneSignInWait: vi.fn(
            (attemptId: string) =>
                new Promise<DesktopHappyCloudPhoneSignInResult>((resolve) =>
                    ends.set(attemptId, resolve),
                ),
        ),
        phoneSignInCancel: vi.fn(async () => undefined),
    };
    return {
        bridge,
        end: (id: string, result: DesktopHappyCloudPhoneSignInResult) => ends.get(id)?.(result),
    };
}

function code(
    attemptId = "attempt-1",
    emoji: readonly string[] = EMOJI,
): DesktopHappyCloudPhoneSignIn {
    return { ok: true, value: { attemptId, link: LINK, expiresAt: Date.now() + 300_000, emoji } };
}

const settle = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("desktopCloudPhoneSignInStore", () => {
    it("shows the code with the four emoji for the phone to confirm, and nothing to approve", async () => {
        const { bridge } = shell();
        const store = desktopCloudPhoneSignInStoreCreate(bridge);
        store.open("start");
        expect(store.get().kind).toBe("making");
        await settle();
        expect(store.get()).toMatchObject({
            kind: "code",
            link: LINK,
            emoji: EMOJI,
            origin: "start",
        });
        expect(bridge.phoneSignInBegin).toHaveBeenCalledTimes(1);
    });

    it("shows no code without four emoji to compare, and stops it at the shell", async () => {
        const { bridge } = shell(() => code("attempt-1", ["🦊"]));
        const store = desktopCloudPhoneSignInStoreCreate(bridge);
        store.open("start");
        await settle();
        expect(store.get().kind).toBe("failed");
        expect(bridge.phoneSignInCancel).toHaveBeenCalledWith("attempt-1");
    });

    it("Cancel stops the code at the shell; a later Resume makes a new one", async () => {
        const { bridge } = shell((n) => code(`attempt-${String(n)}`));
        const store = desktopCloudPhoneSignInStoreCreate(bridge);
        store.open("add");
        await settle();
        store.close();
        expect(bridge.phoneSignInCancel).toHaveBeenCalledWith("attempt-1");
        expect(store.get().kind).toBe("closed");
        store.open("start");
        await settle();
        expect(store.get()).toMatchObject({ kind: "code", origin: "start" });
        expect(bridge.phoneSignInBegin).toHaveBeenCalledTimes(2);
    });

    it("a code made after Cancel is nobody's and is stopped at once", async () => {
        const { bridge } = shell();
        const store = desktopCloudPhoneSignInStoreCreate(bridge);
        store.open("start");
        store.close();
        await settle();
        expect(bridge.phoneSignInCancel).toHaveBeenCalledWith("attempt-1");
        expect(store.get().kind).toBe("closed");
    });

    it("an expired code offers a new one", async () => {
        const { bridge, end } = shell((n) => code(`attempt-${String(n)}`));
        const store = desktopCloudPhoneSignInStoreCreate(bridge);
        store.open("start");
        await settle();
        end("attempt-1", { kind: "expired" });
        await settle();
        expect(store.get().kind).toBe("expired");
        store.retry();
        await settle();
        expect(store.get()).toMatchObject({ kind: "code" });
        expect(bridge.phoneSignInBegin).toHaveBeenCalledTimes(2);
    });

    it("signed in, names the server to open once", async () => {
        const { bridge, end } = shell();
        const store = desktopCloudPhoneSignInStoreCreate(bridge);
        store.open("start");
        await settle();
        end("attempt-1", {
            kind: "signedIn",
            connectionId: "cloud:acme",
            serverName: "acme",
            accountLabel: "Alex Rivera",
        });
        await settle();
        expect(store.continueBegin()).toEqual({ serverName: "acme", connectionId: "cloud:acme" });
        expect(store.continueBegin()).toBeUndefined();
    });
});
