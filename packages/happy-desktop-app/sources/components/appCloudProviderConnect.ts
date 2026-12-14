import {
    happyAgentCloudConnectionName,
    happyAgentInferenceDiscoveryName,
} from "happy-desktop-state";
import type {
    HappyAgentInferenceDiscoveryItem,
    HappyAgentInferenceDiscoveryOrigin,
    HappyAgentInferenceDiscoverySnapshot,
    HappyAgentInferenceDiscoveryStore,
    HappyAgentCloudProviderAddFlow,
    HappyAgentCloudProvidersSnapshot,
    HappyAgentCloudProvidersStore,
    HappyAgentProvidersSnapshot,
} from "happy-desktop-state";
import type {
    CloudOnboardingDiscover,
    CloudOnboardingDiscoveredItem,
    CloudOnboardingProvider,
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

/** Where a finding was kept, as the first words of its row. */
const DISCOVERED_ORIGIN_NAMES: Readonly<Record<HappyAgentInferenceDiscoveryOrigin, string>> = {
    codex: "Codex CLI",
    claude_code: "Claude Code CLI",
    happy_agent: "Happy Agent",
    grok: "Grok CLI",
    shell_env: "Terminal",
    aws: "AWS settings",
};

/** The provider row a finding's mark is borrowed from. */
function discoveredMark(item: HappyAgentInferenceDiscoveryItem): CloudOnboardingProvider {
    switch (item.provider) {
        case "codex":
        case "openai":
            return "chatgpt";
        case "claude-code":
        case "anthropic":
            return "claude";
        case "grok":
        case "xai":
            return "xai";
        case "bedrock":
            return "bedrock";
        default:
            return "custom";
    }
}

/** A credential the rows list as an account, as `appCloudProviderRows` decides it. */
function credentialListed(credential: { readonly enabled: boolean; readonly state: string }) {
    return credential.enabled && credential.state !== "disabled" && credential.state !== "invalid";
}

/**
 * What a look at this computer found, each with its own Import. Findings the
 * server cannot take are left out, and so is one imported or already held
 * once the rows list its credential as an account: the account says it then.
 */
function discoveredItems(
    snapshot: HappyAgentInferenceDiscoverySnapshot,
    store: HappyAgentInferenceDiscoveryStore,
    listed: ReadonlySet<string>,
): readonly CloudOnboardingDiscoveredItem[] {
    const busy =
        snapshot.sending !== null || snapshot.status === "waiting" || snapshot.status === "running";
    return snapshot.items.flatMap((item): CloudOnboardingDiscoveredItem[] => {
        const result = item.result;
        if (result.kind === "unsupported") return [];
        const name = happyAgentInferenceDiscoveryName(item);
        const base = {
            id: item.id,
            provider: discoveredMark(item),
            label: item.origin ? DISCOVERED_ORIGIN_NAMES[item.origin] : name.title,
            detail: item.origin ? name.about || name.title : name.from,
        };
        if (
            snapshot.importing.includes(item.id) ||
            (snapshot.mode === "import" && result.kind === "checking")
        )
            return [{ ...base, state: { kind: "importing" } }];
        switch (result.kind) {
            case "checking":
                return [{ ...base, state: { kind: "checking" } }];
            case "imported":
            case "duplicate":
                return result.credentialId !== undefined && listed.has(result.credentialId)
                    ? []
                    : [{ ...base, state: { kind: result.kind } }];
            case "failed":
                return [
                    {
                        ...base,
                        state: {
                            kind: "failed",
                            message: result.message,
                            busy,
                            onImport: () => store.itemImport(item.id),
                        },
                    },
                ];
            case "works":
            case "available":
                return [
                    {
                        ...base,
                        state: {
                            kind: "ready",
                            busy,
                            onImport: () => store.itemImport(item.id),
                        },
                    },
                ];
        }
    });
}

/**
 * The AI step's rows with what a look at this computer found under each
 * provider, and the control above the action: it asks for the look, then
 * imports all that is listed. A finding whose provider has no row is not
 * listed, and so is never imported by that control.
 */
export function appCloudDiscovered(
    rows: readonly CloudOnboardingProviderRow[],
    providers: HappyAgentCloudProvidersSnapshot | undefined,
    snapshot: HappyAgentInferenceDiscoverySnapshot | undefined,
    store: HappyAgentInferenceDiscoveryStore | undefined,
): {
    readonly rows: readonly CloudOnboardingProviderRow[];
    readonly discover?: CloudOnboardingDiscover;
} {
    if (!snapshot || !store || snapshot.status === "unavailable") return { rows };
    const listed = new Set(
        (providers?.connections ?? []).flatMap((connection) =>
            (connection.credentials ?? []).filter(credentialListed).map(({ id }) => id),
        ),
    );
    const items = discoveredItems(snapshot, store, listed);
    const filled = rows.map((row) => {
        const found = items.filter((item) => item.provider === row.id);
        return found.length > 0 ? { ...row, found } : row;
    });
    const shown = filled.flatMap((row) => row.found ?? []);
    const open = shown.filter(
        (item) => item.state.kind === "ready" || item.state.kind === "failed",
    );
    const searching =
        snapshot.mode === "search"
            ? snapshot.sending === "search" ||
              snapshot.status === "waiting" ||
              snapshot.status === "running"
            : snapshot.sending === "search";
    const importing = shown.some((item) => item.state.kind === "importing");
    return {
        rows: filled,
        discover: searching
            ? { kind: "searching" }
            : open.length > 0
              ? {
                    kind: "found",
                    busy: importing,
                    onImportAll: () => store.itemsImport(open.map(({ id }) => id)),
                }
              : importing
                ? { kind: "importing" }
                : {
                      kind: "ask",
                      // A finished look that listed nothing says so.
                      none:
                          snapshot.mode === "search" &&
                          snapshot.status === "done" &&
                          shown.length === 0,
                      onSearch: () => store.searchStart(),
                  },
    };
}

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
                if (!vendors.includes(credential.vendor) || !credentialListed(credential)) continue;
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
                                  disabled: providers.credentialsSaving.has(credential.id),
                                  onRemove: () =>
                                      store.credentialRemove(connection.id, credential.id),
                              },
                          }
                        : {}),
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
