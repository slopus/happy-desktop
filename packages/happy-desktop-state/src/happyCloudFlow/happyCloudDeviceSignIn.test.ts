import { expect, it, vi } from "vitest";
import {
    happyCloudDeviceSignInStoreCreate,
    type HappyCloudDeviceSignInHostUpdate,
} from "./happyCloudDeviceSignIn.js";

const approval = (attemptId: string, serverName: string): HappyCloudDeviceSignInHostUpdate => ({
    attemptId,
    version: 1,
    state: {
        kind: "answered",
        accountLabel: "fixture",
        serverName,
        expiresAt: Date.now() + 60_000,
    },
});

it.each(["alpha", "beta"])(
    "a late approval from a replaced request cannot open the old login while signing into %s",
    async (server) => {
        let release!: (update: HappyCloudDeviceSignInHostUpdate) => void;
        const pending = new Promise<HappyCloudDeviceSignInHostUpdate>((resolve) => {
            release = resolve;
        });
        const signedIn = vi.fn();
        const cancel = vi.fn(async () => undefined);
        const confirm = vi.fn(async () => undefined);
        const store = happyCloudDeviceSignInStoreCreate({
            host: {
                begin: vi
                    .fn()
                    .mockResolvedValueOnce(approval("old", "alpha"))
                    .mockResolvedValueOnce(approval("new", server)),
                wait: (id) => (id === "old" ? pending : new Promise(() => undefined)),
                cancel,
                confirm,
            },
            onSignedIn: signedIn,
        });
        store.codeShow();
        await vi.waitFor(() => expect(store.get().kind).toBe("answered"));
        store.signInConfirm();
        store.codeShow();
        await vi.waitFor(() => expect(store.get().kind).toBe("answered"));
        release({
            attemptId: "old",
            version: 2,
            state: { kind: "signedIn", connectionId: "cloud-alpha" },
        });
        await pending;
        expect(confirm).toHaveBeenCalledExactlyOnceWith("old");
        expect(cancel).toHaveBeenCalledExactlyOnceWith("old");
        expect(signedIn).not.toHaveBeenCalled();
        expect(store.get()).toMatchObject({ kind: "answered", serverName: server });
        store.signInCancel();
    },
);

it.each(["expired", "cancelled"] as const)(
    "drops a grant that the shell reports as %s before confirmation",
    async (kind) => {
        const confirm = vi.fn(async () => undefined);
        const signedIn = vi.fn();
        const store = happyCloudDeviceSignInStoreCreate({
            host: {
                begin: async () => approval("old", "alpha"),
                wait: async () => ({ attemptId: "old", version: 2, state: { kind } }),
                cancel: async () => undefined,
                confirm,
            },
            onSignedIn: signedIn,
        });
        store.codeShow();
        await vi.waitFor(() => expect(store.get()).toEqual({ kind }));
        store.signInConfirm();
        expect(confirm).not.toHaveBeenCalled();
        expect(signedIn).not.toHaveBeenCalled();
    },
);
