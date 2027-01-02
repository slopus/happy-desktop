import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
    appearanceStoreCreate,
    happyAgentCloudProvidersApiCreate,
    happyAgentCloudProvidersStoreCreate,
    happyAgentProvidersStoreCreate,
    happyAgentSettingsStoreCreate,
    happyCloudRequestCreate,
} from "happy-desktop-state";
import { fakeHappyAgentDaemonCreate } from "happy-desktop-state/testing";
import {
    appCloudProviderDialogProps,
    appCloudProviderRows,
} from "../../sources/components/appCloudProviderConnect";
import { AppHappyAgentSettingsView } from "../../sources/views/AppHappyAgentSettingsView";
import type { AppHappyAgentDirectorySnapshot } from "../../sources/AppHappyAgentView";

/* Settings › Inference over the real stores and routes: a member connects
 * their own Grok subscription by xAI's code, and never for the team. */

// jsdom has no canvas, and nothing here waits on a spinner.
vi.mock("../../../happy-desktop-ui/src/Spinner", () => ({ Spinner: () => null }));

const PAGE = "https://accounts.example.com/activate";
const NOTICE =
    "You are connecting your Grok account to Happy. Enter this code on xAI’s page, and only if you asked for it here yourself.";
const SCOPE = "It works in tasks you start, not for bots or scheduled work.";
const ELSEWHERE = /^This sign-in was started on another device/;
const NOW = 1_800_000_000_000;

beforeEach(
    () =>
        void vi.useFakeTimers({
            now: NOW,
            // An answer's body is read in turns of its own, which stay real.
            toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
        }),
);
afterEach(() => void vi.useRealTimers());

async function settingsOpen(capabilities: object = { grokSignIn: true }) {
    const writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
    const server = {
        operation: null as Record<string, unknown> | null,
        credentials: [] as object[],
    };
    const waiting = (shown: boolean) => ({
        id: shown ? "op-here" : "op-phone",
        kind: "sign_in",
        status: "waiting",
        authorization: {
            method: "device",
            url: shown ? PAGE : null,
            userCode: shown ? "WXYZ-1234" : null,
            expiresAt: NOW + 15 * 60_000,
            ...(shown ? {} : { codeHidden: true }),
        },
        error: null,
    });
    const provider = (id: string, scope: string, credentials: object[]) => ({
        id,
        name: id,
        scope,
        vendors: [],
        models: [],
        enabled: true,
        credentialCount: credentials.length,
        credentials,
    });
    const answer = (path: string): unknown => {
        switch (path.split("?")[0]) {
            case "v0/cloud/providers":
                return {
                    providers: [
                        provider("private", "private", server.credentials),
                        provider("grok", "team", []),
                    ],
                    capabilities: { credentialMove: true, ...capabilities },
                };
            case "v0/permissions":
                return { granted: ["providers.own", "providers.manage"] };
            case "v0/provider-clis":
                return { providerClis: [{ id: "grok", signIn: {} }] };
            case "v0/provider-clis/grok/sign-in":
                server.operation = waiting(true);
                break;
            case "v0/provider-clis/grok/cancel":
                server.operation = null;
                break;
        }
        return { providerCli: { operation: server.operation } };
    };
    const connection = {
        endpoint: "http://127.0.0.1",
        token: "test",
        fetch: (async (url: string, init: RequestInit) => {
            const path = url.slice("http://127.0.0.1/".length);
            if (init.method !== "GET")
                writes.push({
                    method: init.method!,
                    path,
                    body: init.body ? JSON.parse(init.body as string) : {},
                });
            return new Response(JSON.stringify(answer(path)));
        }) as typeof fetch,
    };
    const cloud = happyAgentCloudProvidersStoreCreate({
        api: happyAgentCloudProvidersApiCreate(happyCloudRequestCreate(connection)),
    });
    const daemon = fakeHappyAgentDaemonCreate();
    const providers = happyAgentProvidersStoreCreate({ client: daemon.client });
    const connected = { connection: "connected", daemon: "ready", attempt: 0 };
    const loading = { type: "loading" };
    const directory = {
        happyAgents: [
            {
                id: "cloud",
                name: "Acme",
                status: "connected",
                happyCloud: true,
                session: {
                    connection: { get: () => connected, subscribe: () => () => {} },
                    models: { get: () => loading, subscribe: () => () => {} },
                    workspace: {},
                    providers,
                    cloudProviders: () => cloud,
                },
            },
        ],
    } as unknown as AppHappyAgentDirectorySnapshot;
    const appearance = appearanceStoreCreate();
    const opened: string[] = [];
    const view = render(
        <AppHappyAgentSettingsView
            appearance={appearance}
            externalLinkOpen={(url) => void opened.push(url)}
            happyAgents={{
                get: () => directory,
                subscribe: () => () => {},
                happyAgentActivate: () => {},
            }}
            onCategorySelect={() => {}}
            onClose={() => {}}
            onSearchOpen={() => undefined}
            section="providers"
            settings={happyAgentSettingsStoreCreate()}
        />,
    );
    const pass = (ms = 0) =>
        act(async () => {
            await vi.advanceTimersByTimeAsync(ms);
            for (let turn = 0; turn < 20; turn++)
                await new Promise<void>((resolve) => void setImmediate(resolve));
        });
    await pass();
    expect(cloud.get().teamAllowed && !cloud.get().loading).toBe(true);
    const press = async (name: string | RegExp) => {
        fireEvent.click(view.getByRole("button", { name }));
        await pass();
    };
    return {
        cloud,
        opened,
        pass,
        press,
        server,
        view,
        waiting,
        writes,
        rowOpen: async (to?: "team" | "private") => {
            act(() =>
                appCloudProviderRows(cloud.get(), cloud, undefined, undefined, to).find(
                    (row) => row.id === "xai",
                )!.onOpen!(),
            );
            await pass();
        },
        dialog: () => appCloudProviderDialogProps(cloud.get(), cloud, "Acme", undefined),
        close: () => {
            view.unmount();
            cloud[Symbol.dispose]();
            providers[Symbol.dispose]();
            appearance[Symbol.dispose]();
        },
    };
}

it("says what the code is for, then shows it with its time left, and connects", async () => {
    const at = await settingsOpen();
    await at.rowOpen();
    expect(at.view.getByText(NOTICE)).toBeTruthy();
    expect(at.view.getByText(SCOPE)).toBeTruthy();
    expect(at.view.getByText("Private. Only you can use it.")).toBeTruthy();
    expect(at.view.queryByRole("button", { name: "Share with the team" })).toBeNull();
    expect(at.writes).toEqual([]);

    await at.press("Get a code");
    expect(at.writes).toHaveLength(1);
    expect(at.writes[0]).toMatchObject({
        path: "v0/provider-clis/grok/sign-in",
        body: { method: "device", target: { scope: "private" } },
    });
    expect(at.view.getByText("WXYZ-1234")).toBeTruthy();
    expect(at.view.getByText(NOTICE)).toBeTruthy();
    expect(at.view.getByText("Expires in 15:00")).toBeTruthy();
    await at.pass(1_000);
    expect(at.view.getByText("Expires in 14:59")).toBeTruthy();
    // Nothing opens by itself.
    expect(at.opened).toEqual([]);
    await at.press("Copy code and open xAI");
    expect(at.opened).toEqual([PAGE]);

    // An answer without the code leaves the one on screen.
    at.server.operation = { ...at.waiting(false), id: "op-here" };
    await at.pass(3_000);
    expect(at.view.getByText("WXYZ-1234")).toBeTruthy();

    at.server.operation = { id: "op-here", kind: "sign_in", status: "succeeded" };
    await at.pass(3_000);
    expect(at.view.getByText("Grok connected")).toBeTruthy();
    expect(at.view.getByText("Grok subscription. Only you can use it.")).toBeTruthy();
    at.close();
});

it("says it was started on another device, and starts again here", async () => {
    const at = await settingsOpen();
    at.server.operation = at.waiting(false);
    await at.rowOpen();
    expect(at.view.getByText(ELSEWHERE)).toBeTruthy();
    await at.press("Start here instead");
    expect(at.view.getByText("WXYZ-1234")).toBeTruthy();
    expect(at.view.queryByText(ELSEWHERE)).toBeNull();
    at.close();
});

it("shows the server's own sentence, with an xAI API key as the other choice", async () => {
    const at = await settingsOpen();
    await at.rowOpen();
    await at.press("Get a code");
    const message =
        "xAI isn't letting people connect Grok to Happy right now. You can use an xAI API key instead.";
    at.server.operation = {
        id: "op-here",
        kind: "sign_in",
        status: "failed",
        error: { code: "blocked", message },
    };
    await at.pass(3_000);
    expect(at.view.getByText(message)).toBeTruthy();
    expect(at.view.getByRole("button", { name: "Try again" })).toBeTruthy();
    await at.press("Use an xAI API key");
    expect(at.view.getByLabelText("xAI API key", { selector: "input" })).toBeTruthy();
    // The key goes where the person was adding, which the subscription never could.
    expect(at.dialog()).toMatchObject({ way: "key", saveTo: "team", saveToSwitchable: true });
    at.close();
});

it("never offers the team, and opens the team's own Add account on the key", async () => {
    const at = await settingsOpen();
    await at.rowOpen("team");
    expect(at.dialog()).toMatchObject({ way: "key", ways: ["plan", "key"], saveTo: "team" });
    act(() => at.dialog()!.onWaySelect("plan"));
    await at.pass();
    expect(at.dialog()).toMatchObject({ saveTo: "private", saveToSwitchable: false });
    act(() => at.dialog()!.onWaySelect("key"));
    expect(at.dialog()).toMatchObject({ saveTo: "team" });
    at.close();
});

it.each([{}, { grokSignIn: false }])("isn't there where the server says %o", async (says) => {
    const at = await settingsOpen(says);
    const row = appCloudProviderRows(at.cloud.get(), at.cloud, undefined, undefined).find(
        ({ id }) => id === "xai",
    )!;
    expect(row.offer).toBeUndefined();
    await at.rowOpen();
    expect(at.dialog()).toMatchObject({ way: "key", ways: ["key"] });
    expect(at.view.queryByText("Grok subscription")).toBeNull();
    at.close();
});

it("lists the account as the reader's own, and signs it in again", async () => {
    const at = await settingsOpen();
    at.server.credentials = [
        {
            id: "c-grok",
            vendor: "grok-subscription",
            kind: "oauth",
            label: "Grok (ann@example.com)",
            enabled: true,
            state: "invalid",
            reason: "signin_missing",
        },
        {
            id: "c-key",
            vendor: "grok",
            kind: "api_key",
            label: "My key",
            enabled: true,
            state: "ready",
        },
    ];
    await at.rowOpen();
    await at.press("Get a code");
    at.server.operation = { id: "op-here", kind: "sign_in", status: "succeeded" };
    await at.pass(3_000);
    await at.press("Done");
    expect(at.view.getAllByText("Grok subscription").length).toBeGreaterThan(0);
    const row = at.view.getByLabelText("Grok (ann@example.com), Signed out, Sign-in");
    expect(at.view.getAllByText("Sign-in · Signed out").length).toBeGreaterThan(0);
    // A right-click offers no move into the team's accounts.
    fireEvent.contextMenu(row);
    expect(at.view.queryByText(/^Move to Team/)).toBeNull();
    fireEvent.contextMenu(at.view.getByLabelText(/^My key, /));
    expect(at.view.getByText(/^Move to Team/)).toBeTruthy();
    fireEvent.keyDown(document.body, { key: "Escape" });

    act(() => {
        at.cloud.detailOpen("private");
        at.cloud.credentialReauthStart("c-grok");
    });
    await at.pass();
    expect(at.view.getByText("Sign in again")).toBeTruthy();
    expect(at.view.getByText(NOTICE)).toBeTruthy();
    at.server.operation = null;
    await at.press("Get a code");
    expect(at.view.getByText("WXYZ-1234")).toBeTruthy();
    const failed = {
        code: "turned_off",
        message: "Grok subscription isn't turned on for this server.",
    };
    at.server.operation = { id: "op-here", kind: "sign_in", status: "failed", error: failed };
    await at.pass(3_000);
    expect(at.view.getAllByText(failed.message)).toHaveLength(1);
    await at.press("Use an xAI API key");
    expect(at.dialog()).toMatchObject({ provider: "xai", way: "key", saveTo: "private" });
    at.close();
});

it("is offered in Settings, while onboarding offers xAI's key alone", async () => {
    const at = await settingsOpen();
    const account = {
        id: "c-grok",
        vendor: "grok-subscription",
        kind: "oauth",
        label: "Grok (ann@example.com)",
        enabled: true,
        state: "ready",
    };
    at.server.credentials = [account];
    // Signed in from Settings, which has the list read again.
    await at.rowOpen();
    expect(at.dialog()).toMatchObject({ way: "plan", ways: ["plan", "key"] });
    await at.press("Get a code");
    at.server.operation = { id: "op-here", kind: "sign_in", status: "succeeded" };
    await at.pass(3_000);

    const row = (onboarding: boolean) =>
        appCloudProviderRows(
            at.cloud.get(),
            at.cloud,
            undefined,
            undefined,
            onboarding ? undefined : "private",
            onboarding
                ? { signedIn: ["grok-subscription", "grok"], customEdit: undefined }
                : undefined,
        ).find(({ id }) => id === "xai")!;
    const onboarding = () =>
        appCloudProviderDialogProps(at.cloud.get(), at.cloud, "Acme", undefined, true);

    expect(row(false)).toMatchObject({
        offer: "Grok subscription or xAI API key",
        accounts: [{ label: account.label }],
    });
    expect(row(true).offer).toBeUndefined();
    expect(row(true).accounts).toEqual([]);
    // The form Settings left open over the same store is not onboarding's.
    expect(at.dialog()).toMatchObject({ way: "plan" });
    expect(onboarding()).toBeUndefined();

    act(() => row(true).onOpen!());
    const key = { way: "key", ways: ["key"], saveTo: "team" };
    expect(onboarding()).toMatchObject(key);
    act(() => onboarding()!.onWaySelect("plan"));
    expect(onboarding()).toMatchObject(key);
    act(() => onboarding()!.onSaveToChange("private"));
    expect(onboarding()).toMatchObject({ ...key, saveTo: "private" });
    act(() => onboarding()!.onAddAnother!());
    expect(onboarding()).toMatchObject({ ...key, saveTo: "private" });
    at.close();
});
