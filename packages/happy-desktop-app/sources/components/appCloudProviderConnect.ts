import { happyAgentCloudConnectionName } from "happy-desktop-state";
import type {
    HappyAgentInferenceDiscoverySnapshot,
    HappyAgentInferenceDiscoveryStore,
    HappyAgentCloudProviderAddFlow,
    HappyAgentCloudProvidersSnapshot,
    HappyAgentCloudProvidersStore,
    HappyAgentProvidersSnapshot,
} from "happy-desktop-state";
import type {
    CloudOnboardingProviderAccount,
    CloudOnboardingProviderDialogProps,
    CloudOnboardingProviderDialogProvider,
    CloudOnboardingProviderRow,
    CloudOnboardingProviderWay,
} from "happy-desktop-ui";

/*
 * Connecting AI on Happy Cloud as onboarding's AI step does it: one row per
 * provider, and each provider's own dialog. Settings › Inference's "Add
 * provider" opens the same rows and dialogs.
 */

/**
 * The credential vendors each AI row counts as its accounts: a plan and an API
 * key of the same family are one row. A custom endpoint is counted from the
 * team's own providers instead.
 */
const ROW_VENDORS: Readonly<Record<CloudOnboardingProviderDialogProvider, readonly string[]>> = {
    chatgpt: ["codex", "openai"],
    claude: ["claude-code", "anthropic"],
    xai: ["grok"],
    bedrock: ["bedrock"],
};

/** The ways this server offers to connect a provider, plan first. */
function providerWays(
    provider: CloudOnboardingProviderDialogProvider,
    providers: HappyAgentCloudProvidersSnapshot,
): readonly CloudOnboardingProviderWay[] {
    switch (provider) {
        case "chatgpt":
            return providers.signIns.has("codex") ? ["plan", "key"] : ["key"];
        case "claude":
            return [
                ...(providers.signIns.has("claude") ? (["plan"] as const) : []),
                ...(providers.setupToken ? (["token"] as const) : []),
                "key",
            ];
        case "xai":
        case "bedrock":
            return ["key"];
    }
}

/** Onboarding starts with Claude Code's setup token whenever the server accepts one. */
function initialWay(
    provider: CloudOnboardingProviderDialogProvider,
    providers: HappyAgentCloudProvidersSnapshot,
    onboarding: boolean,
): CloudOnboardingProviderWay {
    return onboarding && provider === "claude" && providers.setupToken
        ? "token"
        : providerWays(provider, providers)[0]!;
}

/** The store's flow for one way of one provider. */
function providerFlow(
    provider: CloudOnboardingProviderDialogProvider,
    way: CloudOnboardingProviderWay,
): HappyAgentCloudProviderAddFlow {
    if (way === "plan")
        return provider === "chatgpt" ? { kind: "chatgpt" } : { kind: "claude", setupToken: false };
    if (way === "token") return { kind: "claude", setupToken: true };
    const vendor = (
        { chatgpt: "openai", claude: "anthropic", xai: "grok", bedrock: "bedrock" } as const
    )[provider];
    return { kind: "apiKey", vendor };
}

/** The provider and way an open flow is. */
function flowProvider(flow: HappyAgentCloudProviderAddFlow): {
    readonly provider: CloudOnboardingProviderDialogProvider;
    readonly way: CloudOnboardingProviderWay;
} {
    switch (flow.kind) {
        case "chatgpt":
            return { provider: "chatgpt", way: "plan" };
        case "claude":
            return { provider: "claude", way: flow.setupToken ? "token" : "plan" };
        case "apiKey":
            return {
                provider: (
                    {
                        openai: "chatgpt",
                        anthropic: "claude",
                        grok: "xai",
                        bedrock: "bedrock",
                    } as const
                )[flow.vendor],
                way: "key",
            };
    }
}

/**
 * ChatGPT waits for confirmation of the per-account setting before the code clock starts.
 */
function providerOpen(
    store: HappyAgentCloudProvidersStore,
    provider: CloudOnboardingProviderDialogProvider,
    way: CloudOnboardingProviderWay,
    to: "team" | "private",
    onboarding: boolean,
): void {
    store.addOpen({ flow: providerFlow(provider, way), to });
    if (way === "plan" && (provider !== "chatgpt" || !onboarding)) store.signInStart();
}

/** A sign-in found in a provider's own CLI is named for that CLI; a Happy Agent one keeps its name. */
const IMPORT_ORIGIN_NAMES: Readonly<Record<string, string>> = {
    codex: "Codex CLI",
    claude_code: "Claude Code CLI",
};

/**
 * Each provider with the accounts the reader may see, the
 * reader's own and the team's. Bedrock's keys can only be the team's, so it
 * is offered only to a reader who may add for the team.
 */
export function appCloudProviderRows(
    providers: HappyAgentCloudProvidersSnapshot | undefined,
    store: HappyAgentCloudProvidersStore | undefined,
    custom: HappyAgentProvidersSnapshot | undefined,
    customCreate: (() => void) | undefined,
    to: "team" | "private" = providers?.teamAllowed ? "team" : "private",
    /**
     * Onboarding's AI gate: the providers whose credential has passed a real
     * request, and how to open one that has not. A team endpoint then counts
     * only once it works, as it does for the gate's Continue.
     */
    verified?: {
        readonly signedIn: readonly string[];
        readonly importing?: boolean;
        readonly imports?: {
            readonly snapshot: HappyAgentInferenceDiscoverySnapshot;
            readonly store: HappyAgentInferenceDiscoveryStore;
        };
        readonly customEdit: ((providerId: string) => void) | undefined;
    },
): readonly CloudOnboardingProviderRow[] {
    const connections = providers?.connections ?? [];
    const row = (provider: CloudOnboardingProviderDialogProvider): CloudOnboardingProviderRow => {
        const vendors = ROW_VENDORS[provider];
        const accounts: CloudOnboardingProviderAccount[] = [];
        for (const connection of connections) {
            const label = happyAgentCloudConnectionName(connection);
            const detail = connection.scope === "private" ? "Private" : "Team";
            if (!connection.credentials) {
                if (
                    connection.enabled &&
                    connection.vendors.some((vendor) => vendors.includes(vendor))
                )
                    accounts.push({ id: connection.id, label, detail });
                continue;
            }
            for (const credential of connection.credentials) {
                if (
                    !vendors.includes(credential.vendor) ||
                    !credential.enabled ||
                    credential.state === "disabled" ||
                    credential.state === "invalid"
                )
                    continue;
                accounts.push({
                    id: `${connection.id}/${credential.id}`,
                    label: credential.label || label,
                    detail,
                    ...(verified &&
                    store &&
                    providers &&
                    (connection.scope === "private"
                        ? providers.privateAllowed
                        : providers.teamAllowed)
                        ? {
                              removal: {
                                  kind:
                                      connection.scope === "private"
                                          ? ("personal" as const)
                                          : ("team" as const),
                                  disabled:
                                      providers.credentialsSaving.has(credential.id) ||
                                      verified.importing === true,
                                  onRemove: () =>
                                      store.credentialRemove(connection.id, credential.id),
                              },
                          }
                        : {}),
                });
            }
        }
        const imports = verified?.imports;
        if (imports?.snapshot.mode === "search" && imports.snapshot.status === "done") {
            for (const item of imports.snapshot.items) {
                if (item.result.kind !== "works" || !vendors.includes(item.provider)) continue;
                const pick = imports.snapshot.picks.get(item.id);
                if (!pick?.selected) continue;
                accounts.push({
                    id: `import/${item.id}`,
                    label: IMPORT_ORIGIN_NAMES[item.origin ?? ""] ?? item.label,
                    detail: "Imports from this computer",
                    removal: {
                        kind: "suggestion",
                        disabled: imports.snapshot.sending !== null,
                        onRemove: () => imports.store.itemSelectedUpdate(item.id, false),
                    },
                });
            }
        }
        return {
            id: provider,
            accounts,
            ...(store && providers && (provider !== "bedrock" || providers.teamAllowed)
                ? {
                      onOpen: () =>
                          providerOpen(
                              store,
                              provider,
                              initialWay(provider, providers, !!verified),
                              to,
                              !!verified,
                          ),
                  }
                : {}),
        };
    };
    const bedrock = row("bedrock");
    return [
        row("chatgpt"),
        row("claude"),
        row("xai"),
        ...(providers?.teamAllowed || bedrock.accounts.length > 0 ? [bedrock] : []),
        ...(verified
            ? providers?.teamAllowed
                ? [customRowVerified(custom, customCreate, verified)]
                : []
            : [
                  {
                      id: "custom" as const,
                      accounts: (custom?.providers ?? [])
                          .filter((provider) => provider.custom)
                          .map(({ id, name }) => ({ id, label: name ?? id })),
                      ...(customCreate ? { onOpen: customCreate } : {}),
                  },
              ]),
    ];
}

/**
 * The custom endpoint's row while the AI gate decides Continue: only an
 * endpoint whose request passed counts. One saved that does not work yet says
 * so, and the row opens it to be fixed.
 */
function customRowVerified(
    custom: HappyAgentProvidersSnapshot | undefined,
    customCreate: (() => void) | undefined,
    verified: NonNullable<Parameters<typeof appCloudProviderRows>[5]>,
): CloudOnboardingProviderRow {
    const own = (custom?.providers ?? []).filter((provider) => provider.custom);
    const checks = custom?.customProviderChecks;
    const working = own.filter(
        (provider) =>
            verified.signedIn.includes(provider.id) || checks?.get(provider.id) === "passed",
    );
    if (working.length > 0)
        return {
            id: "custom",
            accounts: working.map(({ id, name }) => ({ id, label: name ?? id })),
            ...(customCreate ? { onOpen: customCreate } : {}),
        };
    const checking = own.some((provider) => checks?.get(provider.id) === "checking");
    const broken = own[0];
    const edit = verified.customEdit;
    return {
        id: "custom",
        accounts: [],
        ...(checking
            ? { offer: "Checking it works…" }
            : broken
              ? { offer: `${broken.name ?? broken.id} isn’t working. Open it to fix it.` }
              : {}),
        ...(broken && edit
            ? { onOpen: () => edit(broken.id) }
            : customCreate
              ? { onOpen: customCreate }
              : {}),
    };
}

/**
 * The provider dialog a row opened, while the store adds through it; nothing
 * while no add is open, or one anchored to a provider's own sheet.
 */
export function appCloudProviderDialogProps(
    providers: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    team: string,
    onExternalOpen: ((url: string) => void) | undefined,
    onboarding = false,
): CloudOnboardingProviderDialogProps | undefined {
    const add = providers.add;
    if (!add || add.anchor) return undefined;
    const opened = flowProvider(add.flow);
    return {
        onAddAnother: () =>
            providerOpen(
                store,
                opened.provider,
                initialWay(opened.provider, providers, onboarding),
                add.to,
                onboarding,
            ),
        onApiKeySubmit: (secret, region) =>
            store.apiKeySubmit(secret, region ? { region } : undefined),
        onAwsKeysSubmit: store.awsKeysSubmit,
        onClose: store.addClose,
        // A sign-in already started was asked for the other place: it is let
        // go and started again for this one.
        onSaveToChange: (to) => providerOpen(store, opened.provider, opened.way, to, onboarding),
        onSetupTokenSubmit: store.setupTokenSubmit,
        onSignInCodeSubmit: store.signInCodeSubmit,
        onSignInStart: store.signInStart,
        onWaySelect: (way) => providerOpen(store, opened.provider, way, add.to, onboarding),
        phase: add.phase,
        provider: opened.provider,
        regionEditable: providers.teamAllowed,
        saveTo: add.to,
        saveToSwitchable: providers.privateAllowed && providers.teamAllowed,
        team,
        way: opened.way,
        ways: providerWays(opened.provider, providers),
        ...(add.signIn
            ? {
                  signIn: {
                      url: add.signIn.url,
                      ...(add.signIn.userCode === undefined
                          ? {}
                          : { userCode: add.signIn.userCode }),
                  },
              }
            : {}),
        ...(add.error ? { error: add.error.message } : {}),
        ...(onExternalOpen ? { onExternalOpen } : {}),
    };
}
