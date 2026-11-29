import type {
    HappyAgentCloudProviderAddFlow,
    HappyAgentCloudProvidersSnapshot,
    HappyAgentCloudProvidersStore,
    HappyAgentProvidersSnapshot,
} from "happy-desktop-state";
import type {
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
 * Opens one provider's dialog on a way, kept where `to` says. A plan's sign-in
 * starts at once, so its code or page is there when the dialog is.
 */
function providerOpen(
    store: HappyAgentCloudProvidersStore,
    provider: CloudOnboardingProviderDialogProvider,
    way: CloudOnboardingProviderWay,
    to: "team" | "private",
): void {
    store.addOpen({ flow: providerFlow(provider, way), to });
    if (way === "plan") store.signInStart();
}

/**
 * The rows: each provider with how many of its accounts are connected, the
 * reader's own and the team's. Bedrock's keys can only be the team's, so it
 * is offered only to a reader who may add for the team.
 */
export function appCloudProviderRows(
    providers: HappyAgentCloudProvidersSnapshot | undefined,
    store: HappyAgentCloudProvidersStore | undefined,
    custom: HappyAgentProvidersSnapshot | undefined,
    customCreate: (() => void) | undefined,
    to: "team" | "private" = providers?.teamAllowed ? "team" : "private",
): readonly CloudOnboardingProviderRow[] {
    const connections = providers?.connections ?? [];
    const accounts = (vendors: readonly string[]): number =>
        connections.reduce(
            (count, connection) =>
                count +
                (connection.credentials
                    ? connection.credentials.filter((credential) =>
                          vendors.includes(credential.vendor),
                      ).length
                    : connection.vendors.some((vendor) => vendors.includes(vendor))
                      ? 1
                      : 0),
            0,
        );
    const row = (provider: CloudOnboardingProviderDialogProvider): CloudOnboardingProviderRow => ({
        id: provider,
        accounts: accounts(ROW_VENDORS[provider]),
        ...(store && providers
            ? {
                  onOpen: () =>
                      providerOpen(store, provider, providerWays(provider, providers)[0]!, to),
              }
            : {}),
    });
    return [
        row("chatgpt"),
        row("claude"),
        row("xai"),
        ...(providers?.teamAllowed ? [row("bedrock")] : []),
        {
            id: "custom",
            accounts: (custom?.providers ?? []).filter((provider) => provider.custom).length,
            ...(customCreate ? { onOpen: customCreate } : {}),
        },
    ];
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
): CloudOnboardingProviderDialogProps | undefined {
    const add = providers.add;
    if (!add || add.anchor) return undefined;
    const opened = flowProvider(add.flow);
    return {
        onAddAnother: () =>
            providerOpen(
                store,
                opened.provider,
                providerWays(opened.provider, providers)[0]!,
                add.to,
            ),
        onApiKeySubmit: (secret, region) =>
            store.apiKeySubmit(secret, region ? { region } : undefined),
        onAwsKeysSubmit: store.awsKeysSubmit,
        onClose: store.addClose,
        // A sign-in already started was asked for the other place: it is let
        // go and started again for this one.
        onSaveToChange: (to) => providerOpen(store, opened.provider, opened.way, to),
        onSetupTokenSubmit: store.setupTokenSubmit,
        onSignInCodeSubmit: store.signInCodeSubmit,
        onSignInStart: store.signInStart,
        onWaySelect: (way) => providerOpen(store, opened.provider, way, add.to),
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
