import { expect, it, vi } from "vitest";
import type {
    HappyCloudInviteAcceptResult,
    HappyCloudInvitePreviewResult,
} from "happy-desktop-state";
import type { DesktopHappyCloud } from "../shared/desktopContract";
import {
    desktopCloudInviteStoreCreate,
    type DesktopCloudInviteReport,
} from "./desktopCloudInviteStore";

const INVITE = {
    server: { name: "acme", displayName: "Acme" },
    roleName: "Member",
    expiresAt: "2027-01-01T00:00:00Z",
};

/** An invitation's flow against a signed-in account, with Happy Cloud's answers given in turn. */
function inviteCreate(input: {
    readonly previews: readonly HappyCloudInvitePreviewResult[];
    readonly accepts?: readonly HappyCloudInviteAcceptResult[];
    readonly connect?: Awaited<ReturnType<DesktopHappyCloud["serverConnect"]>>;
}) {
    const reports: DesktopCloudInviteReport[] = [];
    const previews = [...input.previews];
    const accepts = [...(input.accepts ?? [])];
    const store = desktopCloudInviteStoreCreate({
        cloud: {
            serversList: async () => ({ ok: true, value: [] }),
            invitePreview: async () => previews.shift()!,
            inviteAccept: async () => accepts.shift()!,
            serverConnect: async () =>
                input.connect ?? { ok: false, code: "unreachable", message: "Unreachable." },
            serverSignOut: async () => undefined,
            accountSignOut: async () => undefined,
        } as unknown as DesktopHappyCloud,
        bridge: {},
        connect: async () => ({ ok: true }),
        inApp: () => false,
        left: async () => true,
        report: (report) => reports.push(report),
    });
    return { store, reports };
}

/*
 * Every way an invitation does not join is told once per answer, by Happy
 * Cloud's reason or the join's, never by its words.
 */
it("tells an invitation that cannot be used, by its reason", async () => {
    const { store, reports } = inviteCreate({
        previews: [
            { kind: "closed", code: "exhausted", detail: "Used up." },
            { kind: "failed", message: "Offline." },
        ],
    });
    store.inviteOpen({ kind: "invalid" });
    store.inviteOpen({ kind: "invite", token: "t1" });
    await vi.waitFor(() => expect(store.get()?.kind).toBe("closed"));
    store.inviteOpen({ kind: "invite", token: "t2" });
    await vi.waitFor(() => expect(store.get()?.kind).toBe("failed"));
    expect(reports).toEqual([
        { kind: "joinFailed", reason: "invalid" },
        { kind: "joinFailed", reason: "exhausted" },
        { kind: "joinFailed", reason: "unreachable" },
    ]);
});

it("tells a join for another address, and one whose server could not be added", async () => {
    const { store, reports } = inviteCreate({
        previews: [
            { kind: "invite", invite: INVITE },
            { kind: "invite", invite: INVITE },
        ],
        accepts: [
            { kind: "emailMismatch", emailHint: "s***@example.com" },
            { kind: "joined", server: { id: "s1", name: "acme" } },
        ],
        connect: { ok: false, code: "forbidden", message: "Not allowed." },
    });
    store.inviteOpen({ kind: "invite", token: "t1" });
    await vi.waitFor(() => expect(store.get()).toMatchObject({ kind: "offered", signedIn: true }));
    store.inviteJoin();
    await vi.waitFor(() => expect(store.get()?.kind).toBe("mismatch"));
    store.inviteOpen({ kind: "invite", token: "t2" });
    await vi.waitFor(() => expect(store.get()).toMatchObject({ kind: "offered", signedIn: true }));
    store.inviteJoin();
    await vi.waitFor(() => expect(store.get()?.kind).toBe("failed"));
    expect(reports).toEqual([
        { kind: "joinFailed", reason: "emailMismatch" },
        { kind: "joinFailed", reason: "failed" },
    ]);
});
