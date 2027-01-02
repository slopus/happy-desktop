import { t } from "happy-desktop-i18n";
import {
    happyAgentCloudConnectionName,
    happyAgentInferenceDiscoveryName,
} from "happy-desktop-state";
import type {
    HappyAgentCloudCredential,
    HappyAgentCloudScope,
    HappyAgentInferenceDiscoveryItem,
    HappyAgentInferenceDiscoveryOrigin,
    HappyAgentInferenceDiscoveryStore,
    HappyAgentInferenceDiscoverySnapshot,
    HappyAgentCloudProviderAddFlow,
    HappyAgentCloudProvidersSnapshot,
    HappyAgentCloudProvidersStore,
    HappyAgentProvidersSnapshot,
} from "happy-desktop-state";
import type {
    CloudAccountDialogProvider,
    CloudAccountProvider,
    CloudOnboardingComputerOs,
    CloudOnboardingComputerProgress,
    CloudOnboardingDiscover,
    CloudOnboardingDiscoveredItem,
    CloudOnboardingDiscoveredState,
    CloudOnboardingProvider,
    CloudOnboardingProviderAccount,
    CloudOnboardingProviderDialogProps,
    CloudOnboardingProviderDialogProvider,
    CloudOnboardingProviderRow,
    CloudOnboardingProviderWay,
    HappyAgentCustomProviderDialogProps,
    HappyAgentPluginProviderDialogProps,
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

/** The provider and way an open flow is; none for Gemini's, which only Settings shows. */
function flowProvider(flow: HappyAgentCloudProviderAddFlow):
    | {
          readonly provider: CloudOnboardingProviderDialogProvider;
          readonly way: CloudOnboardingProviderWay;
      }
    | undefined {
    switch (flow.kind) {
        case "chatgpt":
            return { provider: "chatgpt", way: "plan" };
        case "claude":
            return { provider: "claude", way: flow.setupToken ? "token" : "plan" };
        case "apiKey":
            if (flow.vendor === "gemini") return undefined;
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
 * ChatGPT's device code waits for confirmation of the per-account setting
 * before the code clock starts; its browser sign-in starts at once, and
 * `browserOpen` opens its page where nothing else on screen offers to.
 */
function providerOpen(
    store: HappyAgentCloudProvidersStore,
    provider: CloudOnboardingProviderDialogProvider,
    way: CloudOnboardingProviderWay,
    to: "team" | "private",
    onboarding: boolean,
    browserOpen?: (url: string) => void,
): void {
    store.addOpen({ flow: providerFlow(provider, way), to });
    if (
        way === "plan" &&
        (provider !== "chatgpt" || !onboarding || store.get().browserSignIns.has("codex"))
    )
        store.signInStart(browserOpen ? { browserOpen } : undefined);
}

/**
 * Whether the open ChatGPT plan signs in in the browser: the sign-in it
 * started says, and before one starts, whether this app can and the person
 * didn't ask for a code.
 */
export function appCloudProviderPlanBrowser(providers: HappyAgentCloudProvidersSnapshot): boolean {
    const add = providers.add;
    if (add?.flow.kind !== "chatgpt") return false;
    if (add.signIn) return add.signIn.method === "browser";
    return providers.browserSignIns.has("codex") && add.deviceChosen !== true;
}

/**
 * Signs the open ChatGPT plan in with a device code instead: started at
 * once, except in onboarding, where its setting is confirmed first.
 */
export function appCloudProviderSignInCodeInstead(
    store: HappyAgentCloudProvidersStore,
    onboarding: boolean,
): void {
    store.signInDeviceChoose();
    if (!onboarding) store.signInStart();
}

/** Where a finding was kept, after what it is in its row. */
function discoveredOriginName(origin: HappyAgentInferenceDiscoveryOrigin): string {
    const names: Readonly<Record<HappyAgentInferenceDiscoveryOrigin, string>> = {
        codex: "Codex CLI",
        claude_code: "Claude Code CLI",
        happy_agent: "Happy Agent",
        grok: "Grok CLI",
        shell_env: t().app.providers.terminal,
        aws: t().app.providers.awsSettings,
    };
    return names[origin];
}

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

/** A finding whose credential the rows already list, by that account's ID in its row. */
type DiscoveredConnected = Omit<CloudOnboardingDiscoveredItem, "state"> & {
    readonly accountId: string;
};

/**
 * Whether a finding is this credential: the one its import made or found kept,
 * or one the server says was imported from the same place on this computer.
 */
function discoveredIsCredential(
    item: HappyAgentInferenceDiscoveryItem,
    computerId: string | undefined,
    credential: HappyAgentCloudCredential,
): boolean {
    const { result } = item;
    return (
        ((result.kind === "imported" || result.kind === "duplicate") &&
            credential.id === result.credentialId) ||
        (credential.vendor === item.provider &&
            credential.importedFrom !== undefined &&
            credential.importedFrom.computerId === computerId &&
            credential.importedFrom.sourceKind === item.origin &&
            credential.importedFrom.sourceDetail === item.source)
    );
}

/** Where a finding stands, and its own Import; nothing for one the server cannot take. */
function discoveredState(
    item: HappyAgentInferenceDiscoveryItem,
    snapshot: HappyAgentInferenceDiscoverySnapshot,
    store: HappyAgentInferenceDiscoveryStore,
): CloudOnboardingDiscoveredState | undefined {
    const { result } = item;
    const importOne = () => store.itemImport(item.id);
    if (result.kind === "unsupported") return undefined;
    if (
        snapshot.importing.includes(item.id) ||
        snapshot.queued.includes(item.id) ||
        (snapshot.mode === "import" && result.kind === "checking")
    )
        return { kind: "importing" };
    switch (result.kind) {
        case "checking":
            return { kind: "checking" };
        case "imported":
        case "duplicate":
            return { kind: result.kind };
        case "failed":
            return {
                kind: "failed",
                message: result.message,
                onRetry: importOne,
            };
        case "works":
        case "available":
            // During a run it is still taken, and waits its turn.
            return { kind: "ready", busy: false, onImport: importOne };
    }
}

/**
 * What a look at this computer found, each with its own Import. Findings the
 * server cannot take are left out; one whose credential the rows list as an
 * account names that account, which then stands in its line.
 */
function discoveredItems(
    snapshot: HappyAgentInferenceDiscoverySnapshot,
    store: HappyAgentInferenceDiscoveryStore,
    listed: readonly {
        readonly accountId: string;
        readonly credential: HappyAgentCloudCredential;
    }[],
): readonly (CloudOnboardingDiscoveredItem | DiscoveredConnected)[] {
    return snapshot.items.flatMap(
        (item): (CloudOnboardingDiscoveredItem | DiscoveredConnected)[] => {
            if (item.result.kind === "unsupported") return [];
            const name = happyAgentInferenceDiscoveryName(item);
            const base = {
                id: item.id,
                provider: discoveredMark(item),
                label: name.title,
                detail: item.origin ? discoveredOriginName(item.origin) : name.from,
                ...(item.signsOut ? { signsOut: true as const } : {}),
            };
            // The account takes this line's place the moment the rows list it,
            // whichever of the two answers arrives first: the server says where
            // each credential was imported from.
            const account = listed.find(({ credential }) =>
                discoveredIsCredential(item, snapshot.computerId, credential),
            );
            if (account) return [{ ...base, accountId: account.accountId }];
            const state = discoveredState(item, snapshot, store);
            return state ? [{ ...base, state }] : [];
        },
    );
}

/**
 * A provider's row while the gates are read again for an account just imported:
 * the finding's own row tells how that goes, so this one, which nobody pressed,
 * stays as it was.
 */
function discoveredChecking(
    row: CloudOnboardingProviderRow,
    providers: HappyAgentCloudProvidersSnapshot | undefined,
    snapshot: HappyAgentInferenceDiscoverySnapshot,
): CloudOnboardingProviderRow {
    if (!row.checking || row.id === "plugin" || row.id === "custom") return row;
    const vendors = ROW_VENDORS[row.id];
    const saved = (providers?.connections ?? [])
        .flatMap((connection) => connection.credentials ?? [])
        .filter(
            (credential) => vendors.includes(credential.vendor) && credentialListed(credential),
        );
    const imported = saved.every((credential) =>
        snapshot.items.some((item) =>
            discoveredIsCredential(item, snapshot.computerId, credential),
        ),
    );
    if (saved.length === 0 || !imported) return row;
    const { checking: _checking, offer: _offer, ...quiet } = row;
    return quiet;
}

/** This computer, where the app runs it itself: looked at once it is connected. */
interface AppDiscoverComputer {
    readonly progress: CloudOnboardingComputerProgress;
    readonly os: CloudOnboardingComputerOs;
    connect(): void;
}

/**
 * What stands before what a look found: this computer to connect, a look that
 * cannot be, failed, or is about to start. Nothing once its findings count,
 * and nothing for an import of them: that is said in their own rows.
 */
function discoverBefore(
    snapshot: HappyAgentInferenceDiscoverySnapshot,
    store: HappyAgentInferenceDiscoveryStore,
    source: "onboarding" | undefined,
    computer: AppDiscoverComputer | undefined,
    auto: boolean,
): CloudOnboardingDiscover | undefined {
    // Nothing connects this computer by itself. The server may count its step
    // done from the app's sign-in alone, so it is offered here too.
    if (
        computer &&
        !snapshot.computerId &&
        (computer.progress.kind === "idle" || computer.progress.kind === "failed")
    )
        return {
            kind: "connect",
            os: computer.os,
            ...(computer.progress.kind === "failed" ? { error: computer.progress.reason } : {}),
            // Only connects it: a look starts from its own press.
            onConnect: computer.connect,
        };
    // No look is asked for before it is connected: the server would keep it and
    // run it on connecting, even with the card gone.
    if (
        computer &&
        (!snapshot.computerId ||
            (computer.progress.kind !== "connected" &&
                (snapshot.status === "none" || snapshot.status === "unknown")))
    )
        return { kind: "searching", waiting: true };
    if (source !== "onboarding" || snapshot.sending) return undefined;
    if (
        snapshot.status === "unavailable" ||
        snapshot.accessDenied === "scope" ||
        (!snapshot.scopes.team && !snapshot.scopes.personal)
    )
        return {
            kind: "unavailable",
            reason: snapshot.accessDenied === "scope" ? "scope" : "unavailable",
        };
    if (snapshot.mode === "import" && snapshot.items.length > 0) return undefined;
    if (
        snapshot.status === "failed" ||
        (snapshot.error && snapshot.status !== "running" && snapshot.status !== "waiting")
    )
        return {
            kind: "ask",
            failed: true,
            ...(snapshot.accessDenied === "denied" ? { denied: true as const } : {}),
            none: false,
            onSearch: () => store.searchStart(source),
        };
    if (!snapshot.computerId || snapshot.status === "waiting")
        return { kind: "searching", waiting: true };
    return auto ? { kind: "searching" } : undefined;
}

/** The look by what it found: under way, to import, importing, or to ask for. */
function discoverAfter(
    snapshot: HappyAgentInferenceDiscoverySnapshot,
    store: HappyAgentInferenceDiscoveryStore,
    source: "onboarding" | undefined,
    shown: readonly {
        readonly id: string;
        readonly state: { readonly kind: CloudOnboardingDiscoveredState["kind"] };
    }[],
): CloudOnboardingDiscover {
    // One that failed can't be imported: its error stands in its Import.
    const open = shown.filter((item) => item.state.kind === "ready");
    const searching =
        snapshot.mode === "search"
            ? snapshot.sending === "search" ||
              snapshot.status === "waiting" ||
              snapshot.status === "running"
            : snapshot.sending === "search";
    if (searching) return { kind: "searching" };
    // The run is the store's: an import whose account the rows already list is
    // gone from them while the server has not settled the run yet.
    const importing =
        shown.some((item) => item.state.kind === "importing") ||
        (snapshot.mode === "import" &&
            (snapshot.sending !== null ||
                snapshot.status === "waiting" ||
                snapshot.status === "running"));
    if (open.length > 0)
        return {
            kind: "found",
            busy: false,
            onImportAll: () => store.itemsImport(open.map(({ id }) => id)),
        };
    if (importing) return { kind: "importing" };
    return {
        kind: "ask",
        // A finished look that listed nothing says so, as does an import
        // whose finding is no longer on this computer.
        none:
            (snapshot.mode === "search" || snapshot.missing.length > 0) &&
            snapshot.status === "done" &&
            shown.length === 0,
        ...(snapshot.mode === "search" && snapshot.status === "failed"
            ? { failed: true as const }
            : {}),
        onSearch: () => store.searchStart(source),
    };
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
    source?: "onboarding",
    computer?: AppDiscoverComputer,
    /** The card on screen looks by itself: a look not started yet is about to be. */
    auto = false,
): {
    readonly rows: readonly CloudOnboardingProviderRow[];
    readonly discover?: CloudOnboardingDiscover;
} {
    if (!snapshot || !store) return { rows };
    const before = discoverBefore(snapshot, store, source, computer, auto);
    if (snapshot.status === "unavailable") return { rows, ...(before ? { discover: before } : {}) };
    // Only what the rows show: a finding whose account they leave out keeps its own line.
    const shownAccounts = new Set(rows.flatMap((row) => row.accounts.map(({ id }) => id)));
    const listed = (providers?.connections ?? []).flatMap((connection) =>
        (connection.credentials ?? [])
            .filter(credentialListed)
            .map((credential) => ({
                // As `appCloudProviderRows` names an account.
                accountId: `${connection.id}/${credential.id}`,
                credential,
            }))
            .filter(({ accountId }) => shownAccounts.has(accountId)),
    );
    const items = discoveredItems(snapshot, store, listed);
    const filled = rows.map((entry) => {
        const row = discoveredChecking(entry, providers, snapshot);
        const found = items
            .filter((item) => item.provider === row.id)
            .flatMap((item): CloudOnboardingDiscoveredItem[] => {
                if (!("accountId" in item)) return [item];
                const { accountId, ...base } = item;
                const account = row.accounts.find((entry) => entry.id === accountId);
                return account ? [{ ...base, state: { kind: "connected", account } }] : [];
            });
        return found.length > 0 ? { ...row, found } : row;
    });
    const shown = filled.flatMap((row) => row.found ?? []);
    // What was found stays listed whatever the look or an import is doing now.
    return { rows: filled, discover: before ?? discoverAfter(snapshot, store, source, shown) };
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
    create: ((scope: HappyAgentCloudScope) => void) | undefined,
    to: "team" | "private" = providers?.teamAllowed ? "team" : "private",
    /**
     * Onboarding's AI gate: the providers whose credential has passed a real
     * request, by the same IDs as a credential's vendor, and how to open one
     * that has not. An account or a team endpoint then counts only once it
     * works, as it does for the gate's Continue. Where the server does not
     * say (`undefined`), a saved account counts as it is listed.
     */
    verified?: {
        readonly signedIn: readonly string[] | undefined;
        /** The gate is being read again after a change, so `signedIn` may be behind the accounts. */
        readonly rechecking?: boolean;
        readonly customEdit: ((providerId: string) => void) | undefined;
        /** The chat's card: opens a browser sign-in's page, as the card has no button for it. */
        readonly browserOpen?: (url: string) => void;
        /** The chat's card: ChatGPT signs in apart, so it can wait while another is added. */
        readonly chatGpt?: {
            readonly store: HappyAgentCloudProvidersStore;
            readonly providers: HappyAgentCloudProvidersSnapshot;
        };
    },
): readonly CloudOnboardingProviderRow[] {
    const connections = providers?.connections ?? [];
    const allowed = to === "private" ? providers?.privateAllowed : providers?.teamAllowed;
    const customCreate =
        allowed && custom?.customScopes[to] && create ? () => create(to) : undefined;
    const row = (provider: CloudOnboardingProviderDialogProvider): CloudOnboardingProviderRow => {
        const vendors = ROW_VENDORS[provider];
        const accounts: CloudOnboardingProviderAccount[] = [];
        // An account is saved that the gate does not count.
        let unverified = false;
        const works = (vendor: string) => verified?.signedIn?.includes(vendor) ?? true;
        for (const connection of connections) {
            if (!verified && connection.scope !== to) continue;
            const label = happyAgentCloudConnectionName(connection);
            const detail =
                connection.scope === "private" ? t().app.providers.private : t().app.providers.team;
            if (!connection.credentials) {
                const own = connection.vendors.filter((vendor) => vendors.includes(vendor));
                if (!connection.enabled || own.length === 0) continue;
                if (own.some(works)) accounts.push({ id: connection.id, label, detail });
                else unverified = true;
                continue;
            }
            for (const credential of connection.credentials) {
                if (!vendors.includes(credential.vendor) || !credentialListed(credential)) continue;
                if (!works(credential.vendor)) {
                    unverified = true;
                    continue;
                }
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
            ...(unverified && accounts.length === 0
                ? verified?.rechecking
                    ? { offer: t().app.providers.checking, checking: true as const }
                    : { offer: t().app.providers.accountBroken }
                : {}),
            ...(store && providers && allowed && (provider !== "bedrock" || to === "team")
                ? {
                      onOpen: () => {
                          const apart = provider === "chatgpt" ? verified?.chatGpt : undefined;
                          providerOpen(
                              apart?.store ?? store,
                              provider,
                              initialWay(provider, apart?.providers ?? providers, !!verified),
                              to,
                              !!verified,
                              verified?.browserOpen,
                          );
                      },
                  }
                : {}),
        };
    };
    const bedrock = row("bedrock");
    return [
        row("chatgpt"),
        row("claude"),
        ...(providers?.teamAllowed && to === "team" && store
            ? providers.pluginProviders
                  .filter((provider) => provider.canManage)
                  .map(
                      (provider): CloudOnboardingProviderRow => ({
                          id: "plugin",
                          providerId: provider.id,
                          name: provider.name,
                          image: provider.image,
                          offer: provider.modelIds.length
                              ? t().app.providers.manageTeamModels
                              : t().app.providers.teamModels,
                          accounts: [],
                          onOpen: () => store.pluginProviderOpen(provider.id),
                      }),
                  )
            : []),
        row("xai"),
        ...((to === "team" && providers?.teamAllowed) || (verified && bedrock.accounts.length > 0)
            ? [bedrock]
            : []),
        ...(verified
            ? customCreate || custom?.providers.some((entry) => entry.custom)
                ? [customRowVerified(custom, customCreate, verified)]
                : []
            : customCreate
              ? [
                    {
                        id: "custom" as const,
                        accounts: (custom?.providers ?? [])
                            .filter((provider) => provider.custom?.scope === to)
                            .map(({ id, name }) => ({ id, label: name ?? id })),
                        onOpen: customCreate,
                    },
                ]
              : []),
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
            verified.signedIn?.includes(provider.id) || checks?.get(provider.id) === "passed",
    );
    if (working.length > 0)
        return {
            id: "custom",
            accounts: working.map(({ id, name, custom }) => ({
                id,
                label: name ?? id,
                detail:
                    custom?.scope === "private"
                        ? t().app.inference.personal
                        : t().app.inference.team,
            })),
            ...(customCreate ? { onOpen: customCreate } : {}),
        };
    const checking = own.some((provider) => checks?.get(provider.id) === "checking");
    const broken = own.find(
        (provider) => provider.custom && custom?.customScopes[provider.custom.scope],
    );
    const edit = verified.customEdit;
    return {
        id: "custom",
        accounts: [],
        ...(checking
            ? { offer: t().app.providers.checking }
            : broken
              ? { offer: t().app.providers.broken({ name: broken.name ?? broken.id }) }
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
    /** Opens a browser sign-in's page as soon as it is known, as the chat's card needs. */
    browserOpen?: (url: string) => void,
): CloudOnboardingProviderDialogProps | undefined {
    const add = providers.add;
    if (!add || add.anchor) return undefined;
    const opened = flowProvider(add.flow);
    if (!opened) return undefined;
    // A custom endpoint is added to a provider of its own name, with a key alone.
    const customName =
        providers.endpoints && add.destination.kind === "new" ? add.destination.name : undefined;
    return {
        ...(customName === undefined
            ? {
                  onAddAnother: () =>
                      providerOpen(
                          store,
                          opened.provider,
                          initialWay(opened.provider, providers, onboarding),
                          add.to,
                          onboarding,
                          browserOpen,
                      ),
              }
            : {}),
        onApiKeySubmit: (secret, region) =>
            store.apiKeySubmit(secret, region ? { region } : undefined),
        onAwsKeysSubmit: store.awsKeysSubmit,
        onClose: store.addClose,
        // A sign-in already started was asked for the other place: it is let
        // go and started again for this one.
        onSaveToChange: (to) => {
            providerOpen(store, opened.provider, opened.way, to, onboarding, browserOpen);
            // A custom endpoint keeps its name, address, auth and headers.
            if (customName !== undefined) {
                store.addDestinationNewSelect();
                store.addDestinationNameUpdate(customName);
                store.addEndpointUpdate(add.endpoint);
                store.addAuthUpdate(add.auth);
                store.addHeadersUpdate(add.headers ?? []);
            }
        },
        onSetupTokenSubmit: store.setupTokenSubmit,
        onSignInCodeSubmit: store.signInCodeSubmit,
        onSignInStart: () => store.signInStart(browserOpen ? { browserOpen } : undefined),
        ...(appCloudProviderPlanBrowser(providers)
            ? {
                  planBrowser: true,
                  onSignInCodeInstead: () => appCloudProviderSignInCodeInstead(store, onboarding),
                  onSignInAddressSubmit: store.signInCallbackSubmit,
              }
            : {}),
        onWaySelect: (way) =>
            providerOpen(store, opened.provider, way, add.to, onboarding, browserOpen),
        phase: add.phase,
        provider: opened.provider,
        ...(customName !== undefined
            ? {
                  endpoint: {
                      url: add.endpoint,
                      auth: add.auth,
                      headers: add.headers ?? [],
                      onUrlChange: store.addEndpointUpdate,
                      onAuthChange: store.addAuthUpdate,
                      onHeadersChange: store.addHeadersUpdate,
                  },
              }
            : {}),
        regionEditable: providers.teamAllowed,
        saveTo: add.to,
        saveToSwitchable: providers.privateAllowed && providers.teamAllowed,
        team,
        way: opened.way,
        ways: customName === undefined ? providerWays(opened.provider, providers) : [opened.way],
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

const GEMINI_FLOW: HappyAgentCloudProviderAddFlow = { kind: "apiKey", vendor: "gemini" };

/**
 * The rows of Settings' "Add account": onboarding's, and Google Gemini after
 * xAI while the server takes its keys.
 */
export function appCloudAccountRows(
    providers: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    custom: HappyAgentProvidersSnapshot | undefined,
    create: ((scope: HappyAgentCloudScope) => void) | undefined,
    to: "team" | "private" = providers.teamAllowed ? "team" : "private",
): readonly CloudOnboardingProviderRow<CloudAccountProvider>[] {
    const rows = appCloudProviderRows(providers, store, custom, create, to);
    if (!providers.geminiApiKey) return rows;
    const accounts = providers.connections
        .filter((connection) => connection.scope === to)
        .flatMap((connection): CloudOnboardingProviderAccount[] => {
            const label = happyAgentCloudConnectionName(connection);
            if (!connection.credentials)
                return connection.enabled && connection.vendors.includes("gemini")
                    ? [{ id: connection.id, label }]
                    : [];
            return connection.credentials
                .filter(
                    (credential) => credential.vendor === "gemini" && credentialListed(credential),
                )
                .map((credential) => ({
                    id: `${connection.id}/${credential.id}`,
                    label: credential.label || label,
                }));
        });
    const allowed = to === "private" ? providers.privateAllowed : providers.teamAllowed;
    return rows.flatMap((row): CloudOnboardingProviderRow<CloudAccountProvider>[] =>
        row.id === "xai"
            ? [
                  row,
                  {
                      id: "gemini",
                      accounts,
                      ...(allowed
                          ? { onOpen: () => store.addOpen({ flow: GEMINI_FLOW, to }) }
                          : {}),
                  },
              ]
            : [row],
    );
}

/** The form "Add account" shows in Settings: onboarding's own, and Google Gemini's key. */
export function appCloudAccountDialogProps(
    providers: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    team: string,
    onExternalOpen: ((url: string) => void) | undefined,
): CloudOnboardingProviderDialogProps<CloudAccountDialogProvider> | undefined {
    const add = providers.add;
    if (!add || add.anchor || add.flow.kind !== "apiKey" || add.flow.vendor !== "gemini")
        return appCloudProviderDialogProps(providers, store, team, onExternalOpen);
    const open = (to: "team" | "private") => store.addOpen({ flow: GEMINI_FLOW, to });
    return {
        ...(providers.geminiApiKey ? { onAddAnother: () => open(add.to) } : {}),
        onApiKeySubmit: (secret) => store.apiKeySubmit(secret),
        onAwsKeysSubmit: store.awsKeysSubmit,
        onClose: store.addClose,
        onSaveToChange: open,
        onSetupTokenSubmit: store.setupTokenSubmit,
        onSignInCodeSubmit: store.signInCodeSubmit,
        onSignInStart: () => store.signInStart(),
        onWaySelect: () => open(add.to),
        phase: add.phase,
        provider: "gemini",
        regionEditable: false,
        saveTo: add.to,
        saveToSwitchable: providers.privateAllowed && providers.teamAllowed,
        team,
        way: "key",
        ways: ["key"],
        ...(add.error ? { error: add.error.message } : {}),
        ...(onExternalOpen ? { onExternalOpen } : {}),
    };
}

/**
 * Adds an endpoint that speaks Anthropic's API as an Anthropic provider of its
 * own name. It keeps the custom editor's destination through the handoff.
 */
export function appAnthropicEndpointAdd(
    providers: HappyAgentCloudProvidersSnapshot | undefined,
    store: HappyAgentCloudProvidersStore | undefined,
    scope: HappyAgentCloudScope | undefined,
    close: () => void,
): HappyAgentCustomProviderDialogProps["onAnthropicAdd"] {
    if (!store || !scope) return undefined;
    const allowed = (snapshot: HappyAgentCloudProvidersSnapshot) =>
        snapshot.endpoints &&
        (scope === "private" ? snapshot.privateAllowed : snapshot.teamAllowed);
    if (!providers || !allowed(providers)) return undefined;
    return (name, baseUrl, apiKey, headers) => {
        if (!allowed(store.get())) return;
        close();
        store.addOpen({ flow: { kind: "apiKey", vendor: "anthropic" }, to: scope });
        store.addDestinationNewSelect();
        store.addDestinationNameUpdate(name);
        store.addEndpointUpdate(baseUrl);
        store.addHeadersUpdate(headers);
        // The key is the endpoint's: without its address it would go to Anthropic.
        const add = store.get().add;
        if (
            add?.to === scope &&
            add.destination.kind === "new" &&
            add.destination.name === name &&
            add.endpoint === baseUrl
        )
            store.apiKeySubmit(apiKey);
    };
}

export function appPluginProviderDialogProps(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
): HappyAgentPluginProviderDialogProps | undefined {
    const editor = snapshot.pluginEditor;
    const provider = snapshot.pluginProviders.find((entry) => entry.id === editor?.providerId);
    if (!editor || !provider?.canManage || !snapshot.teamAllowed) return undefined;
    return {
        name: provider.name,
        pluginName: provider.pluginName,
        image: provider.image,
        models: provider.models,
        modelIds: editor.modelIds,
        saving: editor.saving,
        ...(editor.error ? { error: editor.error } : {}),
        onModelChange: store.pluginModelUpdate,
        onClose: store.pluginProviderClose,
        onSave: store.pluginProviderSave,
        ...(provider.modelIds.length ? { onRemove: store.pluginProviderRemove } : {}),
    };
}
