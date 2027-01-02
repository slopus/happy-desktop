import { expect, it, vi } from "vitest";
import {
    happyAgentCloudProvidersApiCreate,
    happyAgentCloudProvidersStoreCreate,
    happyCloudRequestCreate,
} from "happy-desktop-state";
import {
    appCloudAccountDialogProps,
    appCloudAccountRows,
    appCloudProviderDialogProps,
    appCloudProviderRows,
} from "../../sources/components/appCloudProviderConnect";

/* Google Gemini's key is added in Settings. Onboarding shares the store, the
 * rows and the form, and is the same whether or not the server takes the key. */

const KEY = {
    id: "k1",
    vendor: "gemini",
    kind: "api_key",
    label: "Shared key",
    enabled: true,
    state: "ready",
};

async function cloudOpen(capabilities: object, credentials: object[] = []) {
    const writes: { path: string; body: object }[] = [];
    const provider = (id: string, scope: string) => ({
        id,
        name: id,
        scope,
        vendors: credentials.length > 0 ? ["gemini"] : [],
        models: [],
        enabled: true,
        credentialCount: credentials.length,
        credentials,
    });
    const answer = (path: string): unknown => {
        switch (path.split("?")[0]) {
            case "v0/cloud/providers":
                return {
                    providers: [provider("gemini", "team"), provider("private", "private")],
                    capabilities: { apiKeys: true, ...capabilities },
                };
            case "v0/permissions":
                return { granted: ["providers.own", "providers.manage"] };
            case "v0/provider-clis":
                return { providerClis: [] };
        }
        return { credentialId: "k2", duplicate: false };
    };
    const store = happyAgentCloudProvidersStoreCreate({
        api: happyAgentCloudProvidersApiCreate(
            happyCloudRequestCreate({
                endpoint: "http://127.0.0.1",
                token: "test",
                fetch: (async (url: string, init: RequestInit) => {
                    const path = url.slice("http://127.0.0.1/".length);
                    if (init.method === "POST")
                        writes.push({ path, body: JSON.parse(init.body as string) });
                    return new Response(JSON.stringify(answer(path)));
                }) as typeof fetch,
            }),
        ),
    });
    const release = store.subscribe(() => {});
    await vi.waitFor(() => {
        expect(store.get().loading).toBe(false);
        expect(store.get().teamAllowed && store.get().privateAllowed).toBe(true);
    });
    return {
        store,
        writes,
        onboardingRows: () =>
            appCloudProviderRows(store.get(), store, undefined, undefined, undefined, {
                signedIn: credentials.length > 0 ? ["gemini"] : [],
                customEdit: undefined,
            }),
        onboardingDialog: () =>
            appCloudProviderDialogProps(store.get(), store, "Acme", undefined, true),
        settingsRows: (to?: "team" | "private") =>
            appCloudAccountRows(store.get(), store, undefined, undefined, to),
        settingsDialog: () => appCloudAccountDialogProps(store.get(), store, "Acme", undefined),
        close: () => {
            release();
            store[Symbol.dispose]();
        },
    };
}

it("leaves onboarding as it is without it, also where a Gemini key exists", async () => {
    const today = await cloudOpen({});
    const shown = (rows: ReturnType<typeof today.onboardingRows>) =>
        rows.map(({ onOpen, ...row }) => ({ ...row, opens: onOpen !== undefined }));
    const expected = shown(today.onboardingRows());
    expect(expected.map(({ id }) => id)).toEqual(["chatgpt", "claude", "xai", "bedrock"]);
    for (const [capabilities, credentials] of [
        [{ geminiApiKey: true }, []],
        [{ geminiApiKey: true }, [KEY]],
        [{}, [KEY]],
    ] as const) {
        const at = await cloudOpen(capabilities, [...credentials]);
        expect(shown(at.onboardingRows())).toEqual(expected);
        at.close();
    }
    today.close();
});

it("is out of reach of every onboarding form", async () => {
    const at = await cloudOpen({ geminiApiKey: true }, [KEY]);
    // A form Settings left open over the same store is not onboarding's.
    at.settingsRows().find(({ id }) => id === "gemini")!.onOpen!();
    expect(at.settingsDialog()).toMatchObject({ provider: "gemini" });
    expect(at.onboardingDialog()).toBeUndefined();

    for (const { id, onOpen } of at.onboardingRows()) {
        onOpen!();
        const provider = { provider: id };
        expect(at.onboardingDialog()).toMatchObject(provider);
        for (const way of ["plan", "token", "key"] as const) {
            at.onboardingDialog()!.onWaySelect(way);
            expect(at.onboardingDialog()?.provider).not.toBe("gemini");
            expect(at.store.get().add?.flow).not.toMatchObject({ vendor: "gemini" });
        }
        onOpen!();
        at.onboardingDialog()!.onSaveToChange("private");
        expect(at.onboardingDialog()).toMatchObject(provider);
        at.onboardingDialog()!.onSaveToChange("team");
        expect(at.onboardingDialog()).toMatchObject(provider);
        at.onboardingDialog()!.onAddAnother!();
        expect(at.onboardingDialog()).toMatchObject(provider);
    }
    at.close();
});

it("adds a key in Settings, for the team or the reader, and another after it", async () => {
    const at = await cloudOpen({ geminiApiKey: true });
    expect(at.settingsRows().map(({ id }) => id)).toEqual([
        "chatgpt",
        "claude",
        "xai",
        "gemini",
        "bedrock",
    ]);
    at.settingsRows().find(({ id }) => id === "gemini")!.onOpen!();
    const form = { provider: "gemini", way: "key", ways: ["key"] };
    expect(at.settingsDialog()).toMatchObject({ ...form, saveTo: "team", phase: "idle" });
    at.settingsDialog()!.onWaySelect("key");
    at.settingsDialog()!.onSaveToChange("private");
    expect(at.settingsDialog()).toMatchObject({ ...form, saveTo: "private" });
    at.settingsDialog()!.onApiKeySubmit("made-up-own");
    await vi.waitFor(() => expect(at.settingsDialog()).toMatchObject({ phase: "done" }));
    at.settingsDialog()!.onAddAnother!();
    expect(at.settingsDialog()).toMatchObject({ ...form, saveTo: "private", phase: "idle" });
    at.settingsDialog()!.onSaveToChange("team");
    at.settingsDialog()!.onApiKeySubmit("made-up-team");
    await vi.waitFor(() => expect(at.settingsDialog()).toMatchObject({ phase: "done" }));
    expect(at.writes).toMatchObject([
        {
            path: "v0/cloud/providers/private/credentials",
            body: { vendor: "gemini", secret: "made-up-own" },
        },
        {
            path: "v0/cloud/providers/gemini/credentials",
            body: { vendor: "gemini", secret: "made-up-team" },
        },
    ]);
    at.close();
});

it("is not listed in Settings where the server doesn't say it takes the key", async () => {
    for (const capabilities of [{}, { geminiApiKey: false }]) {
        const at = await cloudOpen(capabilities, [KEY]);
        expect(at.settingsRows().map(({ id }) => id)).not.toContain("gemini");
        at.close();
    }
});
