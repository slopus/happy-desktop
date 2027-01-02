import type { HappyAgentCloudScope } from "./happyAgentCloudProviders.js";
import { createStore } from "zustand/vanilla";
import type { DaemonConfig, HappyAgentClient } from "happy-desktop-client";
import { UserError } from "../types.js";
import {
    happyAgentCustomProvidersProject,
    happyAgentProviderCredentialsProject,
    happyCloudAnswerLost,
    type HappyAgentCustomProviderDefinition,
    type HappyAgentCustomProviderInput,
    type HappyAgentCustomProviderKey,
    type HappyAgentCustomProviderListedModel,
    type HappyAgentCustomProviderKnown,
    type HappyAgentCustomProviderModelsQuery,
    type HappyAgentCustomProvider,
    type HappyAgentCustomProviderTunnelRouteInput,
    type HappyAgentProviderCredentialInput,
    type HappyAgentProviderCredentials,
    type HappyAgentProviderCredentialsApi,
} from "./happyAgentProviderCredentials.js";
import { happyAgentModelCatalogProject } from "./happyAgentProject.js";
import { deepEqual, happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import type { HappyAgentModelCatalog, HappyAgentModelProvider } from "./happyAgentTypes.js";
import { t } from "happy-desktop-i18n";

/**
 * One provider as the Providers category reads it: what the daemon says it
 * offers, plus whether a change this window asked for has been answered yet.
 */
export interface HappyAgentProviderEntry extends HappyAgentModelProvider {
    /** This window has asked for a change the daemon has not confirmed yet. */
    readonly saving: boolean;
    /**
     * The team keys a Happy Cloud server keeps for this provider, with which of
     * them this window is changing. Absent on a Happy Agent.
     */
    readonly credentials?: HappyAgentProviderCredentials & {
        readonly saving: ReadonlySet<string>;
    };
    readonly custom?: HappyAgentCustomProvider;
}

/** The destination stays fixed for the entire lifetime of the editor. */
export interface HappyAgentCustomProviderEditor {
    readonly scope: HappyAgentCloudScope;
    /** Never derived from a private endpoint’s name, even on retries. */
    readonly privateId?: string;
    /** The provider being edited; absent while a new one is being added. */
    readonly providerId?: string;
    /** It was opened where it can be moved to a tunnel. */
    readonly movable?: true;
    /** What the server stores for the provider being edited, once read. */
    readonly definition?: HappyAgentCustomProviderDefinition;
    /**
     * The keys saved for the team's provider being edited: a move to a tunnel
     * deletes them, and waits for them. Absent where a save deletes none.
     */
    readonly keys?: HappyAgentCustomProviderKeys;
    readonly loading: boolean;
    readonly saving: boolean;
    readonly removing: boolean;
    /** Why reading, saving, or removing was refused. Cleared by the next attempt. */
    readonly error?: UserError;
    /**
     * Why a save was refused because someone else changed the provider or its keys, while what
     * it is now could not be read. Saving reads it first, and stores nothing.
     */
    readonly conflict?: UserError;
    /** Why the last test of the provider, as it is stored, failed, in the server's words. */
    readonly testFailed?: string;
    /** The models the endpoint listed when last asked; absent until asked. */
    readonly modelList?: HappyAgentCustomProviderModelList;
    /**
     * What a new provider's form starts with, such as the endpoint and key
     * typed for a vendor's API key. Held in memory only, until it is saved or
     * the dialog closes.
     */
    readonly prefill?: HappyAgentCustomProviderPrefill;
    /**
     * The request run through the saved provider, which the dialog shows in
     * place of the form until it is closed.
     */
    readonly test?: HappyAgentCustomProviderTest;
}

/** The saved keys a move to a tunnel deletes: being read, read, or not readable just now. */
export type HappyAgentCustomProviderKeys =
    | { readonly status: "loading" | "failed" }
    | { readonly status: "loaded"; readonly list: readonly HappyAgentCustomProviderKey[] };

/** One request through the open dialog's saved provider. */
export type HappyAgentCustomProviderTest =
    /** It may take 90 seconds, while the server loads the model. */
    | { readonly status: "testing" }
    /** `modelId` is the server's own name for the model that answered. */
    | { readonly status: "passed"; readonly modelId: string | null }
    | { readonly status: "failed"; readonly message: string };

/** What a new provider's form starts with. */
export interface HappyAgentCustomProviderPrefill {
    readonly baseUrl: string;
    readonly apiKey: string;
}

/**
 * The model list of the endpoint in the open dialog: being read, read, or
 * refused with the server's own sentence, which leaves typing them in.
 */
export type HappyAgentCustomProviderModelList =
    | { readonly status: "loading" }
    | {
          readonly status: "loaded";
          readonly models: readonly HappyAgentCustomProviderListedModel[];
      }
    | { readonly status: "failed"; readonly message: string };

export interface HappyAgentProvidersSnapshot {
    /** Every provider the daemon knows about, in the order it reports them. */
    readonly providers: readonly HappyAgentProviderEntry[];
    /** True until the first answer arrives, so "no providers" is not claimed early. */
    readonly loading: boolean;
    /** Why the provider list could not be read; retained readings stay beneath it. */
    readonly error?: UserError;
    /** Why the last enablement change was refused. Cleared by the next attempt. */
    readonly saveError?: UserError;
    readonly customScopes: Readonly<Record<HappyAgentCloudScope, boolean>>;
    /** Whether this server's custom providers may go through a Happy tunnel. */
    readonly tunnelProviders: boolean;
    readonly customProviderEditor?: HappyAgentCustomProviderEditor;
    /** The account whose details are open, by id. */
    readonly providerDetail?: { readonly providerId: string };
    /**
     * How the request run through each of custom providers saved from
     * this window went: it counts as connected only once it passes.
     */
    readonly customProviderChecks?: ReadonlyMap<string, HappyAgentCustomProviderCheck>;
}

/** A team's own provider's check after saving it. */
export type HappyAgentCustomProviderCheck = "checking" | "passed" | "failed";

/**
 * The Inference settings category: every provider this Happy Agent knows about
 * and whether it may be used.
 *
 * Enablement is the daemon's own durable configuration rather than a preference
 * of this window, so switching a provider off here switches it off for every
 * agent on the machine. The store never guesses the outcome: a change marks the
 * provider as waiting, and the configuration the daemon answers with is what the
 * surface then shows.
 */
export interface HappyAgentProvidersStore {
    get(): HappyAgentProvidersSnapshot;
    subscribe(listener: () => void): () => void;
    /** Asks the daemon to start or stop using one provider machine-wide. */
    providerEnabledUpdate(providerId: string, enabled: boolean): void;
    /** Opens one account's details: its login, its models, and its keys. */
    providerDetailOpen(providerId: string): void;
    providerDetailClose(): void;
    /**
     * Adds a team API key to a Happy Cloud provider. Rejects with the server's
     * reason, such as only the owner being allowed to.
     */
    credentialAdd(providerId: string, input: HappyAgentProviderCredentialInput): Promise<void>;
    /** Turns one team key on or off; a refusal lands in `saveError`. */
    credentialEnabledUpdate(providerId: string, credentialId: string, enabled: boolean): void;
    /** Removes one team key; a refusal lands in `saveError`. */
    credentialRemove(providerId: string, credentialId: string): void;
    /**
     * Opens the dialog that adds a custom provider, starting from
     * `prefill` when given, whose models are then read at once.
     */
    customProviderCreateOpen(
        scope: HappyAgentCloudScope,
        prefill?: HappyAgentCustomProviderPrefill,
    ): void;
    /**
     * Opens the dialog for a custom provider and reads what it stores. Where
     * it can be `movable` to a tunnel, the keys that deletes are read too.
     */
    customProviderEditOpen(providerId: string, options?: { readonly movable: true }): void;
    customProviderEditorClose(): void;
    /**
     * Subscribes the dialog itself, for as long as it is on screen. As the last
     * one goes away, however it does, what it held is forgotten.
     */
    customProviderEditorSubscribe(listener: () => void): () => void;
    /**
     * Creates or replaces the provider. The dialog closes once the server
     * accepts; one that goes through a tunnel stays open on its test.
     */
    customProviderSave(providerId: string, input: HappyAgentCustomProviderInput): void;
    /** Removes the provider being edited; the dialog closes once the server accepts. */
    customProviderRemove(providerId: string): void;
    /**
     * Reads the models the open dialog's endpoint serves, with the key typed
     * there. Editing, an empty key uses the one the provider has. A newer read
     * replaces an older one.
     */
    customProviderModelsLoad(baseUrl: string, apiKey: string): void;
    /** The same through a tunnel endpoint, whose own key it is asked with. */
    customProviderTunnelModelsLoad(route: HappyAgentCustomProviderTunnelRouteInput): void;
    /** Forgets the model list read for an endpoint the form no longer names. */
    customProviderModelsClear(): void;
    /** Reads the keys a move to a tunnel deletes again, after that failed. */
    customProviderKeysLoad(): void;
    /** Sends one request through the provider being edited, as it is saved. */
    customProviderTest(): void;
    /** Goes back from the test to the form; an answer still out is not shown. */
    customProviderTestClose(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentProvidersStoreDeps {
    readonly client: Pick<HappyAgentClient, "getConfig" | "patchConfig">;
    /**
     * Hands on the catalog the daemon has just confirmed. Enabling a provider
     * changes what every picker in the window may offer, so the one catalog
     * authority is told rather than left holding the configuration from before.
     */
    readonly catalogChanged?: (catalog: HappyAgentModelCatalog) => void;
    /** Happy Cloud's team key routes; absent on a Happy Agent, which keeps none. */
    readonly credentials?: HappyAgentProviderCredentialsApi;
    /** The custom provider dialog closed, in whatever way. */
    readonly customProviderEditorClosed?: () => void;
}

const EMPTY: HappyAgentProvidersSnapshot = {
    providers: [],
    loading: true,
    customScopes: { team: false, private: false },
    tunnelProviders: false,
};

/**
 * How often the open category re-reads the daemon's configuration. Providers
 * have no realtime channel yet, so the surface polls while it is watched and
 * stops the moment nobody is.
 */
const PROVIDERS_POLL_INTERVAL_MS = 4_000;

/** A model as its server names it, from the `provider/model` ID a check answers with. */
function modelNameOf(providerId: string, modelId: string | null): string | null {
    const prefix = `${providerId}/`;
    return modelId?.startsWith(prefix) ? modelId.slice(prefix.length) : modelId;
}

/** What became of a provider between opening its form and saving it. */
function providerChangeText(
    before: HappyAgentCustomProviderDefinition | undefined,
    now: HappyAgentCustomProviderDefinition,
): string {
    const words = t().desktop.providerCredentials;
    const route = now.tunnelRoute;
    if (route === null || before?.tunnelRoute) return words.providerChanged;
    return route.status === "unavailable"
        ? words.providerMovedUnnamed
        : words.providerMoved({ endpoint: route.name, tunnel: route.tunnel.name });
}

/**
 * What a save is refused with once the provider is not what the form was opened
 * on. Without its route, one says it is not known to go through a tunnel.
 */
const CHANGED_CODES: ReadonlySet<string | undefined> = new Set([
    "conflict",
    "credentials_changed",
    "tunnel_route_required",
    "version_required",
]);

function privateIdCreate(): string {
    return `private_${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
}

/** Why a new provider can't be stored under its ID; `scope` once an earlier try took it. */
function providerTaken(id: string, cause?: UserError, scope?: HappyAgentCloudScope): UserError {
    const words = t().desktop.providerCredentials;
    return new UserError(
        scope === "private" ? words.providerSavedEarlier : words.providerIdTaken({ id }),
        "provider_exists",
        cause,
    );
}

/** What the server stores for a model saved without a context window. */
const CONTEXT_WINDOW_DEFAULT = 128_000;

function apiKeyOf(input: HappyAgentCustomProviderInput): string | undefined {
    return "baseUrl" in input ? input.apiKey : undefined;
}

/**
 * Whether what is stored is what a create sent, as far as it can be read back.
 * Of a key only whether there is one can be; one sent and not there, or there
 * and not sent, makes it another provider. What was left out is compared with
 * what the server puts in its place.
 */
function providerMatches(
    stored: HappyAgentCustomProviderDefinition,
    sent: HappyAgentCustomProviderInput,
): boolean {
    const path = (value: string): string => value.trim().replace(/\/+$/u, "");
    const where =
        "baseUrl" in sent
            ? stored.tunnelRoute === null &&
              path(stored.baseUrl ?? "") === path(sent.baseUrl) &&
              stored.keySaved === (sent.apiKey !== undefined) &&
              stored.supportsImages === (sent.supportsImages ?? false)
            : stored.tunnelRoute?.secretId === sent.tunnelRoute.secretId &&
              path(stored.tunnelRoute.path) === path(sent.tunnelRoute.path);
    return (
        where &&
        stored.setUpElsewhere === undefined &&
        stored.name === sent.name.trim() &&
        stored.protocol === sent.protocol &&
        stored.promptCacheKey === sent.promptCacheKey &&
        stored.models.length === sent.models.length &&
        sent.models.every((model, index) => {
            const kept = stored.models[index];
            return (
                kept !== undefined &&
                kept.id === model.id &&
                kept.name === model.name &&
                kept.contextWindow === (model.contextWindow ?? CONTEXT_WINDOW_DEFAULT) &&
                kept.inputTypes.includes("image") === model.inputTypes.includes("image") &&
                kept.efforts.length === model.efforts.length &&
                kept.efforts.every((effort) => model.efforts.includes(effort))
            );
        })
    );
}

export function happyAgentProvidersStoreCreate(
    deps: HappyAgentProvidersStoreDeps,
): HappyAgentProvidersStore {
    const store = createStore<HappyAgentProvidersSnapshot>()(() => EMPTY);
    store.subscribe((next, previous) => {
        if (previous.customProviderEditor && !next.customProviderEditor) {
            // They hold the keys typed.
            createsLost = new Map();
            deps.customProviderEditorClosed?.();
        }
    });
    const listeners = new Set<() => void>();
    /** Providers whose requested change the daemon has not answered yet. */
    const saving = new Set<string>();
    /** Team keys whose requested change the server has not answered yet, by provider. */
    const credentialSaving = new Map<string, Set<string>>();
    const NO_CREDENTIALS_SAVING: ReadonlySet<string> = new Set();
    /**
     * Accepted key changes still marked as changing until the configuration
     * read after them lands, so the row never shows the state from before.
     */
    let credentialSettles: (() => void)[] = [];
    /** The team keys the server last reported, by provider. */
    let credentials: ReadonlyMap<string, HappyAgentProviderCredentials> = new Map();
    let customProviders: ReadonlyMap<string, HappyAgentCustomProvider> = new Map();
    const allowed = (scope: HappyAgentCloudScope) => store.getState().customScopes[scope] === true;
    const entryOf = (provider: HappyAgentModelProvider): HappyAgentProviderEntry => {
        const keys = credentials.get(provider.id);
        const custom = customProviders.get(provider.id);
        const { custom: _custom, ...rest } = provider as HappyAgentProviderEntry;
        return {
            ...rest,
            ...(custom ? { custom } : {}),
            saving: saving.has(provider.id),
            ...(keys
                ? {
                      credentials: {
                          ...keys,
                          saving: credentialSaving.get(provider.id) ?? NO_CREDENTIALS_SAVING,
                      },
                  }
                : {}),
        };
    };
    let disposed = false;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const timerCancel = (): void => {
        if (timer === undefined) return;
        clearTimeout(timer);
        timer = undefined;
    };

    const schedule = (): void => {
        if (disposed || listeners.size === 0 || timer !== undefined) return;
        timer = setTimeout(() => {
            timer = undefined;
            load();
        }, PROVIDERS_POLL_INTERVAL_MS);
    };

    /**
     * Replaces the list with the one the daemon has just confirmed. Rows the
     * answer leaves unchanged keep their identity, so a poll every few seconds
     * does not replace every card in the category.
     */
    const settle = (config: DaemonConfig): void => {
        const catalog = happyAgentModelCatalogProject(config);
        credentials = happyAgentProviderCredentialsProject(config);
        customProviders = happyAgentCustomProvidersProject(config);
        for (const clear of credentialSettles) clear();
        credentialSettles = [];
        const current = store.getState();
        const providers = referencesPreserve(current.providers, catalog.providers.map(entryOf));
        const { error: _cleared, ...rest } = current;
        store.setState(
            {
                ...rest,
                providers,
                loading: false,
                tunnelProviders: config.tunnelProviders === true,
            },
            true,
        );
        deps.catalogChanged?.(catalog);
    };

    /** Re-marks the rows waiting on an answer without re-reading the daemon. */
    const savingPublish = (): void => {
        const current = store.getState();
        const providers = referencesPreserve(
            current.providers,
            current.providers.map((provider) =>
                provider.saving === saving.has(provider.id) &&
                provider.credentials?.saving ===
                    (credentialSaving.get(provider.id) ?? NO_CREDENTIALS_SAVING)
                    ? provider
                    : entryOf(provider),
            ),
        );
        if (providers === current.providers) return;
        store.setState({ providers }, false);
    };

    let latest: AbortController | undefined;
    const load = (): void => {
        if (disposed || listeners.size === 0 || controller !== undefined) return;
        timerCancel();
        const currentController = new AbortController();
        latest = controller = currentController;
        void deps.client.getConfig({ signal: currentController.signal }).then(
            (response) => {
                if (disposed || controller !== currentController) return;
                settle(response.config);
                const api = deps.credentials;
                const supported = response.config.privateCustomProviders === true;
                if (api && (supported || credentials.size > 0 || customProviders.size > 0)) {
                    const access = (granted: ReadonlySet<string>) => {
                        if (
                            disposed ||
                            currentController.signal.aborted ||
                            listeners.size === 0 ||
                            latest !== currentController
                        )
                            return;
                        const team = granted.has("providers.manage");
                        const personal = supported && granted.has("providers.own");
                        const previous = store.getState().customScopes;
                        if (team !== previous.team || personal !== previous.private)
                            store.setState({ customScopes: { team, private: personal } }, false);
                    };
                    void api.permissionsRead().then(access, () => access(new Set()));
                }
                controller = undefined;
                schedule();
            },
            (error: unknown) => {
                if (
                    disposed ||
                    controller !== currentController ||
                    currentController.signal.aborted
                )
                    return;
                controller = undefined;
                // A failed refresh never empties a list the daemon has already
                // answered: only the first read has nothing to keep, and it owns
                // the error surface.
                if (store.getState().loading)
                    store.setState({ error: happyAgentUserError(error), loading: false }, false);
                schedule();
            },
        );
    };

    /** Reads the configuration again at once, after a change the server accepted. */
    function reread(): void {
        timerCancel();
        controller?.abort();
        controller = undefined;
        load();
    }

    /** Marks one team key as changing until the server answers the change. */
    function credentialChange(
        providerId: string,
        credentialId: string,
        change: (api: HappyAgentProviderCredentialsApi) => Promise<void>,
    ): void {
        const api = deps.credentials;
        if (
            disposed ||
            !api ||
            !credentials.has(providerId) ||
            !allowed("team") ||
            credentialSaving.get(providerId)?.has(credentialId)
        )
            return;
        credentialSaving.set(
            providerId,
            new Set(credentialSaving.get(providerId)).add(credentialId),
        );
        const { saveError: _cleared, ...rest } = store.getState();
        store.setState(rest, true);
        savingPublish();
        const settled = (): void => {
            const next = new Set(credentialSaving.get(providerId));
            next.delete(credentialId);
            if (next.size === 0) credentialSaving.delete(providerId);
            else credentialSaving.set(providerId, next);
        };
        void change(api).then(
            () => {
                if (disposed) return;
                credentialSettles.push(settled);
                reread();
            },
            (error: unknown) => {
                if (disposed) return;
                settled();
                savingPublish();
                store.setState({ saveError: happyAgentUserError(error) }, false);
            },
        );
    }

    /**
     * Runs one request through a custom provider just saved, so it counts
     * once it works rather than once it is stored. A newer check of the same
     * provider wins.
     */
    const customProviderCheck = (
        api: HappyAgentProviderCredentialsApi,
        scope: HappyAgentCloudScope,
        providerId: string,
        /** The provider as saved, which the test runs through. */
        definition: HappyAgentCustomProviderDefinition,
        /** Told how it went, unless a newer check took over. */
        settled: (test: HappyAgentCustomProviderTest) => void = () => undefined,
    ) => {
        const checkSet = (check: HappyAgentCustomProviderCheck) => {
            const checks = new Map(store.getState().customProviderChecks);
            checks.set(providerId, check);
            store.setState({ customProviderChecks: checks }, false);
        };
        const attempt = (customCheckAttempts.get(providerId) ?? 0) + 1;
        customCheckAttempts.set(providerId, attempt);
        customTestsFailed.delete(providerId);
        checkSet("checking");
        void api.customProviderVerify(scope, providerId).then(
            (answer) => {
                if (disposed || customCheckAttempts.get(providerId) !== attempt) return;
                checkSet(answer.passed ? "passed" : "failed");
                // Through a tunnel the dialog stays open on its test, and says it there.
                if (!answer.passed && answer.message !== null && definition.tunnelRoute === null) {
                    customTestsFailed.set(providerId, { definition, message: answer.message });
                    editorUpdate(providerId, editorTested);
                }
                settled(
                    answer.passed
                        ? { status: "passed", modelId: modelNameOf(providerId, answer.modelId) }
                        : {
                              status: "failed",
                              message:
                                  answer.message ??
                                  t().desktop.providerCredentials.customTestFailed,
                          },
                );
            },
            (error: unknown) => {
                if (disposed || customCheckAttempts.get(providerId) !== attempt) return;
                checkSet("failed");
                settled({ status: "failed", message: happyAgentUserError(error).message });
            },
        );
    };
    const customCheckAttempts = new Map<string, number>();
    /** Why the last test of a provider failed, with the provider it was run through. */
    const customTestsFailed = new Map<
        string,
        { readonly definition: HappyAgentCustomProviderDefinition; readonly message: string }
    >();
    /** Says why its test failed, unless the provider has become another since. */
    const editorTested = (
        editor: HappyAgentCustomProviderEditor,
    ): HappyAgentCustomProviderEditor => {
        const failed = customTestsFailed.get(editor.providerId ?? "");
        return failed && deepEqual(failed.definition, editor.definition)
            ? { ...editor, testFailed: failed.message }
            : editor;
    };

    /** Dialogs on screen. */
    let editorsShown = 0;
    /** Counts the dialog's openings, so an answer to an earlier one leaves a later one alone. */
    let editorOpening = 0;
    /** Closes the dialog, with everything typed into it. */
    const editorDrop = (): void => {
        modelsAttempt += 1;
        editorOpening += 1;
        const { customProviderEditor: _closed, ...rest } = store.getState();
        store.setState(rest, true);
    };
    type EditorUpdate = typeof editorUpdate;
    /** `editorUpdate` for as long as the dialog open now is. */
    const editorHere = (): EditorUpdate => {
        const opening = editorOpening;
        return (providerId, next) => {
            if (opening === editorOpening) editorUpdate(providerId, next);
        };
    };

    /** Replaces the open dialog's state, unless it has closed or moved to another provider. */
    const editorUpdate = (
        providerId: string | undefined,
        next: (
            editor: HappyAgentCustomProviderEditor,
        ) => HappyAgentCustomProviderEditor | undefined,
    ): void => {
        const editor = store.getState().customProviderEditor;
        if (disposed || !editor || editor.providerId !== providerId) return;
        const { customProviderEditor: _replaced, ...rest } = store.getState();
        const updated = next(editor);
        store.setState(updated ? { ...rest, customProviderEditor: updated } : rest, true);
    };
    const editorClean = (
        editor: HappyAgentCustomProviderEditor,
        change: Partial<Omit<HappyAgentCustomProviderEditor, "error">>,
    ): HappyAgentCustomProviderEditor => {
        const { error: _cleared, ...rest } = editor;
        return { ...rest, ...change };
    };

    /**
     * Reads the keys a move of the open dialog's provider to a tunnel deletes.
     * Only that move needs them, so nothing else waits for them or fails with them.
     */
    let keysAttempt = 0;
    const editorKeysLoad = (
        api: HappyAgentProviderCredentialsApi,
        providerId: string,
        editorUpdate = editorHere(),
    ): void => {
        const editor = store.getState().customProviderEditor;
        if (
            editor?.providerId !== providerId ||
            !editor.movable ||
            editor.scope !== "team" ||
            editor.definition?.tunnelRoute !== null ||
            !store.getState().tunnelProviders
        )
            return;
        const attempt = ++keysAttempt;
        const settled = (keys: HappyAgentCustomProviderKeys): void => {
            if (attempt === keysAttempt)
                editorUpdate(providerId, (current) => ({ ...current, keys }));
        };
        settled({ status: "loading" });
        void api.customProviderKeysRead(providerId).then(
            (list) => settled({ status: "loaded", list }),
            () => settled({ status: "failed" }),
        );
    };

    /**
     * Someone else changed the provider while it was being saved, and nothing was
     * stored. Reads what it is now and shows it together with why, so that saving
     * what was typed over it is the person's own next press.
     */
    const editorConflictRead = (
        api: HappyAgentProviderCredentialsApi,
        scope: HappyAgentCloudScope,
        providerId: string,
        conflict: UserError,
        editorUpdate = editorHere(),
    ): void => {
        void api.customProviderRead(scope, providerId).then(
            (definition) => {
                editorUpdate(providerId, ({ conflict: _read, keys: _shown, ...current }) => ({
                    ...current,
                    definition,
                    saving: false,
                    // The server's own words ask to load what is loaded by now.
                    error: new UserError(
                        conflict.code === "credentials_changed" &&
                            definition.version === current.definition?.version
                            ? t().desktop.providerCredentials.providerKeysChanged
                            : providerChangeText(current.definition, definition),
                        conflict.code,
                        conflict,
                    ),
                }));
                editorKeysLoad(api, providerId, editorUpdate);
            },
            (error: unknown) =>
                editorUpdate(providerId, (current) => ({
                    ...current,
                    conflict,
                    saving: false,
                    error: happyAgentUserError(error),
                })),
        );
    };

    /** Tests the provider the open dialog has saved, and shows how it goes there. */
    const editorTest = (
        api: HappyAgentProviderCredentialsApi,
        scope: HappyAgentCloudScope,
        definition: HappyAgentCustomProviderDefinition,
        editorUpdate = editorHere(),
    ): void => {
        const testing: HappyAgentCustomProviderTest = { status: "testing" };
        editorUpdate(definition.providerId, (editor) => editorClean(editor, { test: testing }));
        customProviderCheck(api, scope, definition.providerId, definition, (test) =>
            // Gone back to the form, or closed: only the list says how it went.
            editorUpdate(definition.providerId, (editor) =>
                editor.test === testing ? { ...editor, test } : editor,
            ),
        );
    };

    /** The open dialog's provider is stored as typed: it is tested, and the list read again. */
    const editorSaved = (
        api: HappyAgentProviderCredentialsApi,
        scope: HappyAgentCloudScope,
        key: string | undefined,
        definition: HappyAgentCustomProviderDefinition,
        editorUpdate: EditorUpdate,
    ): void => {
        const id = definition.providerId;
        createsLost = new Map();
        const tested = definition.tunnelRoute !== null;
        // Saved, the new provider's form goes on as its edit, so a test that
        // fails is fixed where it was typed.
        editorUpdate(key, (current) => {
            if (!tested) return undefined;
            // Stored, or of no use through a tunnel: a key it began with goes.
            const { prefill: _begun, keys: _deleted, ...kept } = current;
            return editorClean(kept, { providerId: id, definition, saving: false });
        });
        if (disposed) return;
        reread();
        if (tested) editorTest(api, scope, definition, editorUpdate);
        else customProviderCheck(api, scope, id, definition);
    };
    const editorRefused = (
        key: string | undefined,
        error: UserError,
        editorUpdate: EditorUpdate,
    ): void => editorUpdate(key, (current) => ({ ...current, saving: false, error }));

    /** Saves over the provider being edited, only as the form knows it. */
    const editorReplace = (
        api: HappyAgentProviderCredentialsApi,
        scope: HappyAgentCloudScope,
        providerId: string,
        input: HappyAgentCustomProviderInput,
        known: Exclude<HappyAgentCustomProviderKnown, "new">,
        editorUpdate: EditorUpdate,
    ): void => {
        void api.customProviderSave(scope, providerId, input, known).then(
            (definition) => editorSaved(api, scope, providerId, definition, editorUpdate),
            (error: unknown) => {
                const refused = happyAgentUserError(error);
                if (CHANGED_CODES.has(refused.code))
                    editorConflictRead(api, scope, providerId, refused, editorUpdate);
                else editorRefused(providerId, refused, editorUpdate);
            },
        );
    };

    /** Creates of the open dialog whose answer never came, by the ID each was for. */
    let createsLost = new Map<string, readonly HappyAgentCustomProviderInput[]>();
    /** Saves a new provider, only where its ID is free. */
    const editorCreate = (
        api: HappyAgentProviderCredentialsApi,
        scope: HappyAgentCloudScope,
        id: string,
        input: HappyAgentCustomProviderInput,
        editorUpdate: EditorUpdate,
    ): void => {
        const lost = createsLost;
        void api.customProviderSave(scope, id, input, "new").then(
            (definition) => editorSaved(api, scope, undefined, definition, editorUpdate),
            (error: unknown) => {
                const refused = happyAgentUserError(error);
                const sent = lost.get(id) ?? [];
                if (refused.code === "provider_exists" && sent.length > 0)
                    editorCreateFind(api, scope, id, input, sent, editorUpdate);
                else {
                    if (happyCloudAnswerLost(error)) lost.set(id, [...sent, input]);
                    editorRefused(
                        undefined,
                        refused.code === "provider_exists" ? providerTaken(id, refused) : refused,
                        editorUpdate,
                    );
                }
            },
        );
    };
    /** The ID is taken after a create of this dialog went unanswered: it may be that one's. */
    const editorCreateFind = (
        api: HappyAgentProviderCredentialsApi,
        scope: HappyAgentCloudScope,
        id: string,
        input: HappyAgentCustomProviderInput,
        sent: readonly HappyAgentCustomProviderInput[],
        editorUpdate: EditorUpdate,
    ): void => {
        void api.customProviderRead(scope, id).then(
            (definition) => {
                if (!sent.some((each) => providerMatches(definition, each))) {
                    editorUpdate(undefined, (current) => ({
                        ...current,
                        saving: false,
                        error: providerTaken(id, undefined, scope),
                        // Nobody types a personal one's ID, so the next try gets another.
                        ...(scope === "private" ? { privateId: privateIdCreate() } : {}),
                    }));
                    if (!disposed && scope === "private") reread();
                    return;
                }
                if (
                    providerMatches(definition, input) &&
                    sent.every((each) => apiKeyOf(each) === apiKeyOf(input))
                ) {
                    editorSaved(api, scope, undefined, definition, editorUpdate);
                    return;
                }
                // Typed over since that try: stored now, over what that try stored.
                createsLost = new Map();
                editorUpdate(undefined, (current) => {
                    editorReplace(
                        api,
                        scope,
                        id,
                        input,
                        { version: definition.version },
                        editorUpdate,
                    );
                    return { ...current, providerId: id, definition };
                });
            },
            // Not known yet whose it is; the next try asks again.
            (error: unknown) => editorRefused(undefined, happyAgentUserError(error), editorUpdate),
        );
    };

    /** Reads the open dialog's model list; a newer read wins. */
    let modelsAttempt = 0;
    const modelsLoad = (
        providerId: string | undefined,
        query: HappyAgentCustomProviderModelsQuery,
    ): void => {
        const api = deps.credentials;
        const editor = store.getState().customProviderEditor;
        if (disposed || !api || !editor || !allowed(editor.scope)) return;
        const attempt = ++modelsAttempt;
        const settled = (modelList: HappyAgentCustomProviderModelList): void => {
            if (attempt !== modelsAttempt) return;
            editorUpdate(providerId, (editor) => ({ ...editor, modelList }));
        };
        settled({ status: "loading" });
        void api.customProviderModelsRead(editor.scope, query).then(
            (answer) =>
                settled(
                    answer.ok
                        ? { status: "loaded", models: answer.models }
                        : { status: "failed", message: answer.message },
                ),
            (error: unknown) =>
                settled({ status: "failed", message: happyAgentUserError(error).message }),
        );
    };
    /** Asks a public endpoint with the key typed, or the one a saved provider has. */
    const publicQuery = (
        providerId: string | undefined,
        baseUrl: string,
        apiKey: string,
    ): HappyAgentCustomProviderModelsQuery => {
        const key = apiKey.trim();
        return {
            ...(providerId === undefined ? {} : { providerId }),
            baseUrl: baseUrl.trim(),
            ...(key ? { apiKey: key } : {}),
        };
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) load();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size !== 0) return;
                latest = undefined;
                timerCancel();
                controller?.abort();
                controller = undefined;
                // Coming back to Inference starts at the list, not inside an account.
                if (store.getState().providerDetail) {
                    const { providerDetail: _closed, ...rest } = store.getState();
                    store.setState(rest, true);
                }
            };
        },
        providerEnabledUpdate(providerId, enabled) {
            if (
                disposed ||
                customProviders.get(providerId)?.scope === "private" ||
                saving.has(providerId)
            )
                return;
            saving.add(providerId);
            const { saveError: _cleared, ...rest } = store.getState();
            store.setState(rest, true);
            savingPublish();
            // The poll would otherwise land mid-write and show the configuration
            // from before the change as though the change had not been made.
            timerCancel();
            controller?.abort();
            controller = undefined;
            void deps.client.patchConfig({ providers: { [providerId]: { enabled } } }).then(
                (response) => {
                    if (disposed) return;
                    saving.delete(providerId);
                    settle(response.config);
                    schedule();
                },
                (error: unknown) => {
                    if (disposed) return;
                    saving.delete(providerId);
                    savingPublish();
                    store.setState({ saveError: happyAgentUserError(error) }, false);
                    schedule();
                },
            );
        },
        credentialAdd(providerId, input) {
            const api = deps.credentials;
            if (disposed || !api || !credentials.has(providerId) || !allowed("team"))
                return Promise.reject(happyAgentUserError(t().desktop.general.notAvailableHere));
            return api.credentialAdd(providerId, input).then(reread, (error: unknown) => {
                throw happyAgentUserError(error);
            });
        },
        credentialEnabledUpdate(providerId, credentialId, enabled) {
            credentialChange(providerId, credentialId, (api) =>
                api.credentialEnabledUpdate(providerId, credentialId, enabled),
            );
        },
        credentialRemove(providerId, credentialId) {
            credentialChange(providerId, credentialId, (api) =>
                api.credentialRemove(providerId, credentialId),
            );
        },
        providerDetailOpen(providerId) {
            if (disposed) return;
            store.setState({ providerDetail: { providerId } }, false);
        },
        providerDetailClose() {
            if (disposed || !store.getState().providerDetail) return;
            const { providerDetail: _closed, ...rest } = store.getState();
            store.setState(rest, true);
        },
        customProviderCreateOpen(scope, prefill) {
            if (
                disposed ||
                !deps.credentials ||
                !allowed(scope) ||
                store.getState().customProviderEditor
            )
                return;
            modelsAttempt += 1;
            editorOpening += 1;
            store.setState(
                {
                    customProviderEditor: {
                        scope,
                        ...(scope === "private"
                            ? {
                                  privateId: privateIdCreate(),
                              }
                            : {}),
                        loading: false,
                        saving: false,
                        removing: false,
                        ...(prefill ? { prefill } : {}),
                    },
                },
                false,
            );
            if (prefill)
                modelsLoad(undefined, publicQuery(undefined, prefill.baseUrl, prefill.apiKey));
        },
        customProviderEditOpen(providerId, options) {
            const api = deps.credentials;
            const scope = customProviders.get(providerId)?.scope;
            if (
                disposed ||
                !api ||
                !scope ||
                !allowed(scope) ||
                store.getState().customProviderEditor
            )
                return;
            modelsAttempt += 1;
            editorOpening += 1;
            const editorUpdate = editorHere();
            store.setState(
                {
                    customProviderEditor: {
                        scope,
                        providerId,
                        ...options,
                        loading: true,
                        saving: false,
                        removing: false,
                    },
                },
                false,
            );
            void api.customProviderRead(scope, providerId).then(
                (definition) => {
                    editorUpdate(providerId, (editor) =>
                        editorTested(editorClean(editor, { definition, loading: false })),
                    );
                    editorKeysLoad(api, providerId, editorUpdate);
                    // Its stored endpoint and key say what it serves, to pick more from; a
                    // tunnel endpoint that can't be used now has nothing to say.
                    if (
                        store.getState().customProviderEditor?.providerId === providerId &&
                        (definition.tunnelRoute === null ||
                            definition.tunnelRoute.status === "ready")
                    )
                        modelsLoad(providerId, { providerId });
                },
                (error: unknown) =>
                    editorUpdate(providerId, (editor) => ({
                        ...editor,
                        loading: false,
                        error: happyAgentUserError(error),
                    })),
            );
        },
        customProviderEditorClose() {
            const editor = store.getState().customProviderEditor;
            if (disposed || !editor || editor.saving || editor.removing) return;
            editorDrop();
        },
        customProviderEditorSubscribe(listener) {
            if (disposed) return () => undefined;
            editorsShown += 1;
            const unsubscribe = store.subscribe(listener);
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                editorsShown -= 1;
                // A save still out goes on; its answer finds no dialog to show it.
                if (!disposed && editorsShown === 0 && store.getState().customProviderEditor)
                    editorDrop();
            };
        },
        customProviderSave(providerId, input) {
            const api = deps.credentials;
            const editor = store.getState().customProviderEditor;
            if (disposed || !api || !editor || editor.saving || editor.removing) return;
            if (
                !allowed(editor.scope) ||
                editor.loading ||
                (editor.providerId && (!editor.definition || editor.providerId !== providerId))
            )
                return;
            // Nobody has seen yet what this move deletes.
            const removes = "baseUrl" in input ? undefined : editor.keys;
            if (removes && removes.status !== "loaded") return;
            if (
                editor.scope === "private" &&
                (input.protocol === "anthropic_messages" ||
                    ("baseUrl" in input && input.supportsImages !== undefined))
            )
                return;
            const id = editor.providerId ?? editor.privateId ?? providerId;
            const key = editor.providerId;
            const editorUpdate = editorHere();
            editorUpdate(key, (current) => editorClean(current, { saving: true }));
            if (key !== undefined && editor.conflict) {
                editorConflictRead(api, editor.scope, key, editor.conflict, editorUpdate);
                return;
            }
            if (key === undefined) editorCreate(api, editor.scope, id, input, editorUpdate);
            else
                editorReplace(
                    api,
                    editor.scope,
                    key,
                    input,
                    {
                        version: editor.definition?.version,
                        ...(removes === undefined ? {} : { removes: removes.list }),
                    },
                    editorUpdate,
                );
        },
        customProviderRemove(providerId) {
            const api = deps.credentials;
            const editor = store.getState().customProviderEditor;
            if (disposed || !api || editor?.providerId !== providerId) return;
            if (editor.saving || editor.removing || !allowed(editor.scope)) return;
            const editorUpdate = editorHere();
            editorUpdate(providerId, (current) => editorClean(current, { removing: true }));
            void api.customProviderRemove(editor.scope, providerId).then(
                () => {
                    customTestsFailed.delete(providerId);
                    editorUpdate(providerId, () => undefined);
                    if (!disposed) reread();
                },
                (error: unknown) =>
                    editorUpdate(providerId, (current) => ({
                        ...current,
                        removing: false,
                        error: happyAgentUserError(error),
                    })),
            );
        },
        customProviderModelsLoad(baseUrl, apiKey) {
            const editor = store.getState().customProviderEditor;
            if (disposed || !editor || editor.loading || editor.saving || editor.removing) return;
            // The stored key goes with a provider at a public address alone.
            const stored = editor.definition?.tunnelRoute ? undefined : editor.providerId;
            modelsLoad(editor.providerId, publicQuery(stored, baseUrl, apiKey));
        },
        customProviderTunnelModelsLoad(tunnelRoute) {
            const editor = store.getState().customProviderEditor;
            if (disposed || !editor || editor.loading || editor.saving || editor.removing) return;
            modelsLoad(editor.providerId, { tunnelRoute });
        },
        customProviderModelsClear() {
            const editor = store.getState().customProviderEditor;
            if (disposed || !editor?.modelList) return;
            modelsAttempt += 1;
            editorUpdate(editor.providerId, ({ modelList: _cleared, ...rest }) => rest);
        },
        customProviderKeysLoad() {
            const api = deps.credentials;
            const editor = store.getState().customProviderEditor;
            if (disposed || !api || !editor?.providerId || editor.keys?.status !== "failed") return;
            editorKeysLoad(api, editor.providerId);
        },
        customProviderTest() {
            const api = deps.credentials;
            const editor = store.getState().customProviderEditor;
            if (disposed || !api || !editor?.providerId || !editor.definition) return;
            if (editor.saving || editor.removing || editor.test?.status === "testing") return;
            if (!allowed(editor.scope)) return;
            editorTest(api, editor.scope, editor.definition);
        },
        customProviderTestClose() {
            const editor = store.getState().customProviderEditor;
            if (disposed || !editor?.test) return;
            editorUpdate(editor.providerId, ({ test: _closed, ...rest }) => rest);
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            timerCancel();
            controller?.abort();
            controller = undefined;
            saving.clear();
            listeners.clear();
        },
    };
}

const INERT_SNAPSHOT: HappyAgentProvidersSnapshot = {
    providers: [],
    loading: false,
    customScopes: { team: false, private: false },
    tunnelProviders: false,
};

/**
 * The providers of a Happy Agent this window cannot reach. It is permanently
 * empty and settled, so the category says the machine is unavailable instead of
 * claiming it has no providers.
 */
export const happyAgentProvidersStoreNoop: HappyAgentProvidersStore = {
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    providerEnabledUpdate: () => undefined,
    providerDetailOpen: () => undefined,
    providerDetailClose: () => undefined,
    credentialAdd: () => Promise.reject(new Error(t().desktop.general.notAvailableHere)),
    credentialEnabledUpdate: () => undefined,
    credentialRemove: () => undefined,
    customProviderCreateOpen: () => undefined,
    customProviderEditOpen: () => undefined,
    customProviderEditorClose: () => undefined,
    customProviderEditorSubscribe: () => () => undefined,
    customProviderSave: () => undefined,
    customProviderRemove: () => undefined,
    customProviderModelsLoad: () => undefined,
    customProviderTunnelModelsLoad: () => undefined,
    customProviderModelsClear: () => undefined,
    customProviderKeysLoad: () => undefined,
    customProviderTest: () => undefined,
    customProviderTestClose: () => undefined,
    [Symbol.dispose]: () => undefined,
};
