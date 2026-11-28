import { useSyncExternalStore } from "react";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
    happyCloudInviteStoreCreate,
    type HappyCloudInviteAcceptResult,
    type HappyCloudInvitePreview,
    type HappyCloudInviteStore,
} from "happy-desktop-state";
import "./styles.css";
import { CloudInviteScreen } from "./CloudInviteScreen";
import { createRenderer } from "./testing";

/*
 * Leaving an invitation, through the screen's own exit. The sheet takes a
 * moment to sink; the invitation is over before that moment starts, and the
 * end of the sinking belongs to the invitation that was left, not to whatever
 * is on show by then. Both are driven the way a person does it: a key, a
 * press, and the real animation.
 */

const TOKEN = "q3T9vYk2mLx8RfA0pWn4cZs7HbE1uJd6GoV5iNy_-Xt";
const OTHER = "7Hq2mZpX4tB9cLw0KdYs3FvNe6RgUj1ToAi5MhQx_-8";
const ACME: HappyCloudInvitePreview = {
    server: { name: "acme", displayName: "Acme Corp" },
    inviter: { name: "Steve" },
    roleName: "Member",
    expiresAt: "2026-12-05T18:00:00Z",
};
const GUILD: HappyCloudInvitePreview = {
    server: { name: "guild", displayName: "Design Guild" },
    roleName: "Admin",
    expiresAt: "2027-01-15T09:30:00Z",
};

type SignInAnswer = { signedIn: true } | { signedIn: false };

/** Happy Cloud as the invitation's store is given it, with a sign-in the test finishes. */
function cloud(options: { readonly signedIn: boolean }) {
    const accepts: string[] = [];
    const signIns: { finish(answer: SignInAnswer): void; cancelled: boolean }[] = [];
    const store = happyCloudInviteStoreCreate({
        invites: {
            preview: async (token) => ({ kind: "invite", invite: token === TOKEN ? ACME : GUILD }),
            accept(token) {
                accepts.push(token);
                // Never answered: a join that started stays started.
                return new Promise<HappyCloudInviteAcceptResult>(() => undefined);
            },
        },
        accountSignedIn: async () => options.signedIn,
        accountSignIn() {
            let finish!: (answer: SignInAnswer) => void;
            const finished = new Promise<SignInAnswer>((resolve) => {
                finish = resolve;
            });
            const attempt = { finish, cancelled: false };
            signIns.push(attempt);
            return {
                finished,
                // Giving up does not stop the browser: its answer can still come.
                cancel() {
                    attempt.cancelled = true;
                },
            };
        },
        accountSignOut: async () => undefined,
        serverInApp: () => false,
        serverFind: async () => ({ kind: "missing" }),
        serverAdd: async () => ({ kind: "failed", message: "Not in this test." }),
        serverAddQuietly: () => undefined,
        serverShow: async () => ({ kind: "failed", message: "Not in this test." }),
    });
    return { store, accepts, signIns };
}

/** The screen bound to its store the way the window binds it. */
function Invitation(props: { readonly store: HappyCloudInviteStore }) {
    const { store } = props;
    const view = useSyncExternalStore(store.subscribe, store.get, store.get);
    if (!view) return null;
    return (
        <CloudInviteScreen
            appearance="light"
            onAccountSwitch={store.inviteAccountSwitch}
            onClose={store.inviteClose}
            onJoin={store.inviteJoin}
            onLeft={store.inviteLeft}
            onRetry={store.inviteRetry}
            onServerOpen={store.inviteServerOpen}
            onSignIn={store.inviteSignIn}
            onSignInCancel={store.inviteSignInCancel}
            view={view}
        />
    );
}

function mount(store: HappyCloudInviteStore) {
    return createRenderer().render(
        () => (
            <div style={{ height: 760, position: "relative", transform: "translateZ(0)" }}>
                <Invitation store={store} />
            </div>
        ),
        { width: 1100, height: 760 },
    );
}

const sheet = () => document.querySelector('[data-happy-desktop-ui="cloud-invite-screen"]');
/** Every animation frame until `done`, so nothing that happens between two frames is missed. */
async function frames(done: () => boolean, limit = 600) {
    for (let frame = 0; frame < limit && !done(); frame += 1)
        await new Promise((resolve) => requestAnimationFrame(resolve));
}

it("joins nothing when Escape is pressed as the sign-in finishes, and the sheet then goes", async () => {
    const { store, accepts, signIns } = cloud({ signedIn: false });
    const view = mount(store);
    store.inviteOpen({ kind: "invite", token: TOKEN });
    await view.ready();
    await page.getByRole("button", { name: "Sign in to join", exact: true }).click();
    await expect.poll(() => signIns.length).toBe(1);
    expect(store.get()?.kind).toBe("signingIn");

    // The person comes back from the browser and presses Escape.
    await userEvent.keyboard("{Escape}");
    // Over at once: the sign-in is given up before the sheet has moved.
    expect(store.get()).toMatchObject({ kind: "leaving", view: { kind: "signingIn" } });
    expect(signIns[0]!.cancelled).toBe(true);
    expect(sheet()?.hasAttribute("data-closing")).toBe(true);
    // The browser's answer lands while the sheet is still sinking.
    signIns[0]!.finish({ signedIn: true });
    await frames(() => sheet() === null);
    // The sheet is gone, by its own animation, and nothing was accepted.
    expect(sheet()).toBeNull();
    expect(store.get()).toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(accepts).toEqual([]);
    expect(store.get()).toBeUndefined();
});

it("leaves at once from Not now, and never reaches Join after it", async () => {
    const { store, accepts } = cloud({ signedIn: true });
    const view = mount(store);
    store.inviteOpen({ kind: "invite", token: TOKEN });
    await view.ready();
    await expect.element(page.getByRole("button", { name: "Join", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Not now", exact: true }).click();
    expect(store.get()?.kind).toBe("leaving");
    // A press that lands on Join while the sheet sinks joins nothing.
    store.inviteJoin();
    document
        .querySelector<HTMLButtonElement>('[data-happy-desktop-ui="cloud-invite-screen"] button')
        ?.click();
    await frames(() => sheet() === null);
    expect(sheet()).toBeNull();
    expect(accepts).toEqual([]);
});

it("keeps an invitation that arrives while the one before it is sinking away", async () => {
    const { store } = cloud({ signedIn: true });
    const view = mount(store);
    store.inviteOpen({ kind: "invite", token: TOKEN });
    await view.ready();
    await expect.element(page.getByText("Join Acme Corp", { exact: true })).toBeVisible();

    await userEvent.keyboard("{Escape}");
    expect(store.get()).toMatchObject({ kind: "leaving", invitation: 1 });
    expect(sheet()?.hasAttribute("data-closing")).toBe(true);
    // The second link lands before the first sheet has finished going.
    store.inviteOpen({ kind: "invite", token: OTHER });
    await expect.element(page.getByText("Join Design Guild", { exact: true })).toBeVisible();
    // Well past the first sheet's exit and the second's rise: the second is
    // still there, standing, with its own way in.
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(store.get()).toMatchObject({ kind: "offered", invite: { server: { name: "guild" } } });
    expect(sheet()).not.toBeNull();
    expect(sheet()?.hasAttribute("data-closing")).toBe(false);
    await expect.element(page.getByRole("button", { name: "Join", exact: true })).toBeVisible();
    // Escape now leaves the second one, by its own exit.
    await userEvent.keyboard("{Escape}");
    expect(store.get()).toMatchObject({ kind: "leaving", invitation: 2 });
    await frames(() => sheet() === null);
    expect(store.get()).toBeUndefined();
});

it("does not take Escape while the invitation is being accepted", async () => {
    const { store, accepts } = cloud({ signedIn: true });
    const view = mount(store);
    store.inviteOpen({ kind: "invite", token: TOKEN });
    await view.ready();
    await page.getByRole("button", { name: "Join", exact: true }).click();
    expect(store.get()?.kind).toBe("joining");
    await userEvent.keyboard("{Escape}");
    await new Promise((resolve) => setTimeout(resolve, 300));
    // The accept cannot be taken back, so the sheet stays until it answers.
    expect(store.get()?.kind).toBe("joining");
    expect(sheet()?.hasAttribute("data-closing")).toBe(false);
    expect(accepts).toEqual([TOKEN]);
});
