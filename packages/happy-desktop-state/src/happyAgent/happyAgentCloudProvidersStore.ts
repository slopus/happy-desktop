import { happyAgentReadRetryCreate } from "./happyAgentReadRetry.js";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import type {
    HappyAgentCloudCapabilities,
    HappyAgentCloudConnection,
    HappyAgentCloudCredential,
    HappyAgentCloudCredentialAuth,
    HappyAgentCloudHeader,
    HappyAgentCloudHeaderRow,
    HappyAgentCloudKeyVendor,
    HappyAgentCloudMember,
    HappyAgentCloudPluginProvider,
    HappyAgentCloudProvidersApi,
    HappyAgentCloudScope,
    HappyAgentCloudSignIn,
    HappyAgentCloudSignInCli,
    HappyAgentCloudSignInListener,
    HappyAgentCloudSignInLoopback,
    HappyAgentCloudTarget,
} from "./happyAgentCloudProviders.js";
import {
    happyAgentCloudConnectionNamed,
    happyAgentCloudCredentialEndpointVendor,
    happyAgentCloudCredentialReplaceable,
} from "./happyAgentCloudProviders.js";
import {
    happyCloudCredentialCheckOf,
    HappyCloudRequestRefusal,
} from "./happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/** What is being added, and how. */
export type HappyAgentCloudProviderAddFlow =
    | { readonly kind: "apiKey"; readonly vendor: HappyAgentCloudKeyVendor }
    /** ChatGPT's sign-in: through the browser where `browserSignIns` says so, by device code otherwise. */
    | { readonly kind: "chatgpt" }
    /** Claude's browser sign-in, or pasting a setup token instead. */
    | { readonly kind: "claude"; readonly setupToken: boolean }
    /** The reader's own Grok subscription, by device code. */
    | { readonly kind: "grok" };

/** Whether what a flow adds is the reader's alone: a Grok sign-in is never the team's. */
export function happyAgentCloudProviderAddPersonalOnly(
    flow: HappyAgentCloudProviderAddFlow,
): boolean {
    return flow.kind === "grok";
}

/** Whether what a flow adds can only be kept for the team: Bedrock keys run only in its `bedrock` connection. */
export function happyAgentCloudProviderAddTeamOnly(flow: HappyAgentCloudProviderAddFlow): boolean {
    return flow.kind === "apiKey" && flow.vendor === "bedrock";
}

/** Where what the add dialog adds is kept: a listed connection, or a new one by this name. */
export type HappyAgentCloudProviderAddDestination =
    | { readonly kind: "existing"; readonly connectionId: string }
    | { readonly kind: "new"; readonly name: string };

/** One connection the add dialog offers to keep what it adds in. */
export interface HappyAgentCloudProviderAddOption {
    readonly connectionId: string;
    readonly name: string;
}

/** The add dialog, while it is open. */
export interface HappyAgentCloudProviderAdd {
    readonly flow: HappyAgentCloudProviderAddFlow;
    /**
     * Set when it was opened from a provider's sheet, which shows it in a dialog over itself:
     * a token added to that provider, or `credentialId` signed in again.
     * Absent for the add dialog of its own.
     */
    readonly anchor?: { readonly connectionId: string; readonly credentialId?: string };
    /** Whose it is: the team's, or the reader's own. */
    readonly to: HappyAgentCloudScope;
    /**
     * Where the person was adding when they picked a way that is theirs alone,
     * so picking another way puts it back.
     */
    readonly toOtherwise?: HappyAgentCloudScope;
    /** The name typed for what is added; empty keeps the one it is given by default. */
    readonly label: string;
    /**
     * The endpoint typed for an API key, such as a proxy; empty sends it to
     * the vendor's own API.
     */
    readonly endpoint: string;
    /** How the key signs requests to `endpoint`; `none` takes no key. Only with an endpoint. */
    readonly auth: HappyAgentCloudCredentialAuth;
    /**
     * Headers typed for `endpoint`, where the dialog keeps them here so a
     * refused key is tried again with them. Their values are secrets: they go
     * once the key is added or the dialog closes.
     */
    readonly headers?: readonly HappyAgentCloudHeaderRow[];
    /** Whether GPT image requests may go to `endpoint`; only for an OpenAI key with one. */
    readonly supportsImages: boolean;
    readonly destination: HappyAgentCloudProviderAddDestination;
    /**
     * - `idle`: waiting on the person.
     * - `busy`: a request is out.
     * - `waiting`: a sign-in waits on the vendor's page; `signIn` says where.
     * - `done`: added; `done` says what.
     */
    readonly phase: "idle" | "busy" | "waiting" | "done";
    /**
     * The person asked to sign in with a code instead of through the browser,
     * so this dialog's sign-ins are by device code.
     */
    readonly deviceChosen?: true;
    readonly signIn?: {
        /**
         * `browser` when the vendor's page signs in in the browser, which
         * redirects back to this computer or, failing that, its address is
         * pasted with `signInCallbackSubmit`; `device` when it takes `userCode`.
         */
        readonly method: "browser" | "device";
        readonly url: string;
        /** The code to enter on the vendor's device page. */
        readonly userCode?: string;
        /** Whether the vendor's page shows a code to paste back. */
        readonly acceptsCode: boolean;
        /** Epoch milliseconds when the vendor's code stops working, where the server says. */
        readonly expiresAt?: number;
    };
    /**
     * The reader's sign-in waits on another device, which alone shows its
     * code; starting here replaces it.
     */
    readonly elsewhere?: true;
    /** What was added, such as "ChatGPT connected". */
    readonly done?: string;
    /** Why the last attempt failed, worded for the dialog. */
    readonly error?: HappyAgentCloudProviderAddError;
}

/** Why adding failed, worded for the dialog. */
export interface HappyAgentCloudProviderAddError {
    readonly title: string;
    readonly message: string;
    /**
     * The key works but its endpoint doesn't serve the vendor's models: the
     * endpoint and key typed, held in memory only, to add it as a provider
     * of the team's own instead.
     */
    readonly customProvider?: {
        readonly scope: HappyAgentCloudScope;
        readonly baseUrl: string;
        readonly apiKey: string;
    };
}

/**
 * The one action a provider's sheet has open, in a dialog over it: renaming the
 * provider, or renaming, replacing the key of, or removing one token.
 */
export type HappyAgentCloudProviderDetailAction =
    | { readonly kind: "name" }
    | { readonly kind: "label"; readonly credentialId: string }
    | { readonly kind: "secret"; readonly credentialId: string }
    | { readonly kind: "connection"; readonly credentialId: string }
    | { readonly kind: "remove"; readonly credentialId: string };

/** One provider's sheet, while it is open. */
export interface HappyAgentCloudProviderDetail {
    readonly connectionId: string;
    readonly action?: HappyAgentCloudProviderDetailAction;
    /** `busy` while the open action is out. */
    readonly phase: "idle" | "busy";
    /** Why the open action stopped. */
    readonly error?: { readonly title: string; readonly message: string };
}

interface PluginProviderEditor {
    readonly providerId: string;
    readonly modelIds: readonly string[];
    readonly saving: boolean;
    readonly error?: string;
}

export interface HappyAgentCloudProvidersSnapshot {
    readonly pluginProviders: readonly HappyAgentCloudPluginProvider[];
    readonly pluginEditor: PluginProviderEditor | undefined;
    /** True until the first answer, so "nothing added" is never claimed early. */
    readonly loading: boolean;
    readonly connections: readonly HappyAgentCloudConnection[];
    /** Whether the reader may add to their own account. */
    readonly privateAllowed: boolean;
    /** Whether the reader may add for the whole team. */
    readonly teamAllowed: boolean;
    /** The subscriptions this server signs in to now. */
    readonly signIns: ReadonlySet<HappyAgentCloudSignInCli>;
    /**
     * Of `signIns`, those this app signs in to through the browser, which
     * redirects back to it, rather than by device code: where the server
     * offers it and this computer can listen for the redirect.
     */
    readonly browserSignIns: ReadonlySet<HappyAgentCloudSignInCli>;
    /** Whether this server takes a Claude setup token. */
    readonly setupToken: boolean;
    /**
     * Whether an API key may name its own endpoint, such as a proxy, with how
     * it signs requests there and headers of its own.
     */
    readonly endpoints: boolean;
    /** Whether an OpenAI-compatible endpoint may be said to make images. */
    readonly endpointImages: boolean;
    /** Whether the reader may drag a connection's credentials into an order it keeps. */
    readonly credentialOrder: boolean;
    /**
     * Whether a credential may be moved between the team's and the
     * reader's own, where the server says `credentialMove`.
     */
    readonly credentialMove: boolean;
    /**
     * Whether a Google Gemini API key may be added. Off until the server says
     * so, and again whenever it says otherwise; a key saved before stays listed.
     */
    readonly geminiApiKey: boolean;
    /**
     * Every other member's own connections, for a reader who manages the
     * team's on a server that says `credentialMove`; empty otherwise.
     */
    readonly members: readonly HappyAgentCloudMember[];
    /** Credentials whose change the server hasn't answered. */
    readonly credentialsSaving: ReadonlySet<string>;
    readonly add?: HappyAgentCloudProviderAdd;
    readonly detail?: HappyAgentCloudProviderDetail;
    /** Why the list could not be read. */
    readonly error?: UserError;
    /** Why the last change to a credential was refused. */
    readonly saveError?: UserError;
}

/**
 * Settings › AI providers on Happy Cloud: the providers the team and the
 * reader added, each opened on its own to see and edit its credentials one by
 * one, and adding to them by API key, setup token or subscription sign-in.
 * Follows `config.updated` while watched.
 */
export interface HappyAgentCloudProvidersStore {
    pluginProviderOpen(providerId: string): void;
    pluginProviderClose(): void;
    pluginModelUpdate(modelId: string, selected: boolean): void;
    pluginProviderSave(): void;
    pluginProviderRemove(): void;
    get(): HappyAgentCloudProvidersSnapshot;
    subscribe(listener: () => void): () => void;
    /** Recheck key health, which can change without a configuration event. */
    credentialHealthRefresh(): void;
    /** The model picker and usage meters need the connections alone, without editor permissions or sign-ins. */
    connectionsSubscribe(listener: () => void): () => void;
    /**
     * Opens the add dialog of its own, on one flow when a link names it, with
     * what it adds kept in `connectionId` where that connection can take it.
     */
    addOpen(options?: {
        readonly flow?: HappyAgentCloudProviderAddFlow;
        readonly to?: HappyAgentCloudScope;
        /** Kept as `toOtherwise`. */
        readonly toOtherwise?: HappyAgentCloudScope;
        readonly connectionId?: string;
    }): void;
    /** Opens adding a token to the open provider, in its sheet. */
    credentialAddOpen(): void;
    /**
     * Signs one subscription token of the open provider in again, in its
     * sheet; for an imported sign-in, signs in directly, which replaces it.
     */
    credentialReauthStart(credentialId: string): void;
    addFlowSelect(flow: HappyAgentCloudProviderAddFlow): void;
    /** Stops adding; a sign-in waiting on the vendor is cancelled. */
    addClose(): void;
    addScopeUpdate(to: HappyAgentCloudScope): void;
    addLabelUpdate(label: string): void;
    /** Types the endpoint an API key being added sends to; empty for the vendor's own. */
    addEndpointUpdate(endpoint: string): void;
    /** Picks how the key being added signs requests to its endpoint. */
    addAuthUpdate(auth: HappyAgentCloudCredentialAuth): void;
    /** Types the headers the key being added sends to its endpoint. */
    addHeadersUpdate(headers: readonly HappyAgentCloudHeaderRow[]): void;
    /** Says whether the endpoint of the OpenAI key being added makes images. */
    addSupportsImagesUpdate(supportsImages: boolean): void;
    addDestinationSelect(connectionId: string): void;
    /** Keeps what is added in a new provider, named with `addDestinationNameUpdate`. */
    addDestinationNewSelect(): void;
    addDestinationNameUpdate(name: string): void;
    /**
     * Adds the API key of the open key flow. A Bedrock key may name the
     * region the team's Bedrock keys route to, which is saved first.
     */
    apiKeySubmit(
        secret: string,
        options?: {
            /** The region every team Bedrock key routes to. */
            readonly region?: string;
            /**
             * Headers for the key's own endpoint, instead of those kept with
             * `addHeadersUpdate`; their values are secrets, held only until sent.
             */
            readonly headers?: readonly HappyAgentCloudHeader[];
        },
    ): void;
    /** Adds AWS access keys, in the open key flow for Bedrock. */
    awsKeysSubmit(input: {
        readonly accessKeyId: string;
        readonly secretAccessKey: string;
        readonly region?: string;
    }): void;
    /** Adds a Claude setup token. */
    setupTokenSubmit(token: string): void;
    /**
     * Starts the open flow's sign-in. `browserOpen` is called once, with the
     * vendor's page, where it signs in in the browser: the page is only known
     * after the server answers.
     */
    signInStart(options?: { readonly browserOpen?: (url: string) => void }): void;
    /** Sends the code Claude's page showed. */
    signInCodeSubmit(code: string): void;
    /**
     * Sends the address the browser was left on after a browser sign-in,
     * pasted where the redirect back to this computer didn't arrive.
     */
    signInCallbackSubmit(url: string): void;
    /**
     * Lets go of a browser sign-in and signs in by device code from now on
     * in this dialog; the next `signInStart` asks for a code.
     */
    signInDeviceChoose(): void;
    credentialEnabledUpdate(connectionId: string, credentialId: string, enabled: boolean): void;
    /** Removes a credential; one the sheet asked about closes its question once it is gone. */
    credentialRemove(connectionId: string, credentialId: string): void;
    /**
     * Lists a connection's credentials in this order at once and keeps it on
     * the server, where it says `credentialOrder`; a refusal puts the saved
     * order back and says why.
     */
    credentialOrderUpdate(connectionId: string, credentialIds: readonly string[]): void;
    /**
     * Moves a credential into another connection at once, to its end, and
     * keeps it there on the server, where it says `credentialMove`; a refusal
     * puts it back and says why.
     */
    credentialMove(connectionId: string, credentialId: string, toConnectionId: string): void;
    /** Opens one provider's sheet. */
    detailOpen(connectionId: string): void;
    /** Closes the sheet, and whatever it was adding or signing in. */
    detailClose(): void;
    /** Opens renaming a named provider the reader may change. */
    connectionRenameOpen(): void;
    credentialRenameOpen(credentialId: string): void;
    /** Opens typing a new key or setup token to replace one. */
    credentialReplaceOpen(credentialId: string): void;
    /** Asks whether to remove one token. */
    credentialRemoveOpen(credentialId: string): void;
    /** Closes the open action without doing it. */
    detailActionCancel(): void;
    connectionNameSave(name: string): void;
    credentialLabelSave(label: string): void;
    /** Adds the new key, with the old one's settings, then removes the old one. */
    credentialSecretSave(secret: string): void;
    /** Opens changing where and how an API key connects. */
    credentialConnectionOpen(credentialId: string): void;
    /**
     * Points the open token at `baseUrl` with `auth`, or back at the vendor's
     * own API when it is empty. `headers` replaces the stored ones and they
     * are kept when it is absent; `secret` replaces the key, as a token that
     * took none, or one whose address changes to another server, needs one.
     * `supportsImages` says whether an OpenAI key's endpoint makes images, and
     * stays as it is when absent.
     */
    credentialConnectionSave(change: {
        readonly baseUrl: string;
        readonly auth: HappyAgentCloudCredentialAuth;
        readonly headers?: readonly HappyAgentCloudHeader[];
        readonly secret?: string;
        readonly supportsImages?: boolean;
    }): void;
    /**
     * The same connections with an add of their own, made once: a sign-in
     * waiting in it, such as ChatGPT's in the browser, goes on while this
     * store's add opens another. It ends with this store.
     */
    signInApart(): HappyAgentCloudProvidersStore;
    [Symbol.dispose](): void;
}

export interface HappyAgentCloudProvidersStoreDeps {
    readonly api: HappyAgentCloudProvidersApi;
    /** The connection's input, whose `config.updated` says the list changed. */
    readonly sync?: HappyAgentSync;
    /** This computer's end of a browser sign-in; absent where it cannot listen. */
    readonly listener?: HappyAgentCloudSignInListener;
    /** Called as each read of the list is sent, before anything it answers is shown. */
    readonly onListRead?: () => void;
}

/** How often a sign-in waiting on the vendor is read again. */
const SIGN_IN_POLL_INTERVAL_MS = 3_000;
const NO_SIGN_INS: ReadonlySet<HappyAgentCloudSignInCli> = new Set();
const NO_SAVING: ReadonlySet<string> = new Set();
const NO_MEMBERS: readonly HappyAgentCloudMember[] = [];

const KEY_VENDOR_NAMES: Readonly<Record<HappyAgentCloudKeyVendor, string>> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    grok: "Grok",
    gemini: "Google Gemini",
    bedrock: "Amazon Bedrock",
};

/** The team's own connection a flow's credential lands in by default: its vendor's. */
function teamConnectionOf(flow: HappyAgentCloudProviderAddFlow): string {
    switch (flow.kind) {
        case "apiKey":
            return flow.vendor;
        case "chatgpt":
            return "codex";
        case "claude":
            return "claude-code";
        case "grok":
            return "grok-subscription";
    }
}

function teamConnectionName(flow: HappyAgentCloudProviderAddFlow): string {
    if (flow.kind === "apiKey") return KEY_VENDOR_NAMES[flow.vendor];
    return signInWord(signInCliOf(flow) ?? "claude");
}

/**
 * Where a flow's credential may be kept for `to`, the default first: the
 * team's connection for its vendor, or the reader's own account, then the
 * named providers of the same scope. Bedrock keys run only in the team's.
 */
export function happyAgentCloudProviderAddOptions(
    connections: readonly HappyAgentCloudConnection[],
    flow: HappyAgentCloudProviderAddFlow,
    to: HappyAgentCloudScope,
): readonly HappyAgentCloudProviderAddOption[] {
    if (to === "team" && happyAgentCloudProviderAddPersonalOnly(flow)) return [];
    const team = teamConnectionOf(flow);
    const listed = (id: string) => connections.find((connection) => connection.id === id);
    const first: HappyAgentCloudProviderAddOption =
        to === "team"
            ? { connectionId: team, name: listed(team)?.name ?? teamConnectionName(flow) }
            : { connectionId: "private", name: t().desktop.cloudProviders.myAccount };
    if (happyAgentCloudProviderAddTeamOnly(flow)) return [first];
    return [
        first,
        ...connections
            .filter(
                (connection) =>
                    connection.scope === to && happyAgentCloudConnectionNamed(connection),
            )
            .map((connection) => ({ connectionId: connection.id, name: connection.name })),
    ];
}

/**
 * Whether a provider takes what a flow adds: the team's own one for a vendor
 * takes only that vendor's, and any other takes all but Bedrock's.
 */
export function happyAgentCloudProviderAddFlowTaken(
    connection: HappyAgentCloudConnection,
    flow: HappyAgentCloudProviderAddFlow,
): boolean {
    if (connection.scope === "team" && happyAgentCloudProviderAddPersonalOnly(flow)) return false;
    if (connection.scope === "team" && !happyAgentCloudConnectionNamed(connection))
        return teamConnectionOf(flow) === connection.id;
    return !happyAgentCloudProviderAddTeamOnly(flow);
}

/** Whether a flow's credential may go in a new provider: all but Bedrock's. */
export function happyAgentCloudProviderAddNewAllowed(
    flow: HappyAgentCloudProviderAddFlow,
): boolean {
    return !happyAgentCloudProviderAddTeamOnly(flow);
}

/**
 * The name a credential is given when none is typed. A sign-in has none of
 * its own: the server names it after the account it signed in.
 */
export function happyAgentCloudProviderAddLabelDefault(
    flow: HappyAgentCloudProviderAddFlow,
): string | undefined {
    if (flow.kind === "apiKey") return `${KEY_VENDOR_NAMES[flow.vendor]} API key`;
    if (flow.kind === "claude" && flow.setupToken) return "Claude (setup token)";
    return undefined;
}

/** Every flow, in the add dialog's order. */
const FLOWS: readonly HappyAgentCloudProviderAddFlow[] = [
    { kind: "chatgpt" },
    { kind: "apiKey", vendor: "openai" },
    { kind: "claude", setupToken: false },
    { kind: "claude", setupToken: true },
    { kind: "apiKey", vendor: "anthropic" },
    { kind: "grok" },
    { kind: "apiKey", vendor: "grok" },
    { kind: "apiKey", vendor: "gemini" },
    { kind: "apiKey", vendor: "bedrock" },
];

/**
 * The flows the open add form offers, in its order: those this server and
 * role can add, and from a provider's sheet only those that provider takes.
 */
export function happyAgentCloudProviderAddFlows(
    snapshot: HappyAgentCloudProvidersSnapshot,
): readonly HappyAgentCloudProviderAddFlow[] {
    const { add, signIns, setupToken, geminiApiKey, teamAllowed, connections } = snapshot;
    const anchor = add?.anchor
        ? connections.find((connection) => connection.id === add.anchor?.connectionId)
        : undefined;
    return FLOWS.filter((flow) => {
        if (flow.kind === "chatgpt" && !signIns.has("codex")) return false;
        if (flow.kind === "claude" && !(flow.setupToken ? setupToken : signIns.has("claude")))
            return false;
        if (flow.kind === "grok" && (!signIns.has("grok") || add?.to === "team")) return false;
        if (geminiKeyFlow(flow) && !geminiApiKey) return false;
        if (happyAgentCloudProviderAddTeamOnly(flow) && (!teamAllowed || add?.to === "private"))
            return false;
        return !anchor || happyAgentCloudProviderAddFlowTaken(anchor, flow);
    });
}

/**
 * The headers to send: rows without a name dropped, names trimmed; `null`
 * when a named one has no value.
 */
function headersClean(
    headers: readonly HappyAgentCloudHeader[],
): readonly HappyAgentCloudHeader[] | null {
    const named = headers
        .map((header) => ({ name: header.name.trim(), value: header.value }))
        .filter((header) => header.name !== "");
    return named.some((header) => header.value.trim() === "") ? null : named;
}

/** Whether a flow adds a Google Gemini API key, which a server takes only while it says so. */
function geminiKeyFlow(flow: HappyAgentCloudProviderAddFlow | undefined): boolean {
    return flow?.kind === "apiKey" && flow.vendor === "gemini";
}

/** Whether a flow adds an API key that may name its own endpoint. */
function endpointTaken(flow: HappyAgentCloudProviderAddFlow): boolean {
    return flow.kind === "apiKey" && flow.vendor !== "bedrock" && flow.vendor !== "gemini";
}

/** Whether a flow adds an API key whose endpoint may be said to make images: OpenAI's alone. */
function endpointImagesTaken(flow: HappyAgentCloudProviderAddFlow): boolean {
    return flow.kind === "apiKey" && flow.vendor === "openai";
}

function signInCliOf(flow: HappyAgentCloudProviderAddFlow): HappyAgentCloudSignInCli | undefined {
    if (flow.kind === "chatgpt") return "codex";
    if (flow.kind === "claude" && !flow.setupToken) return "claude";
    if (flow.kind === "grok") return "grok";
    return undefined;
}

function signInWord(cli: HappyAgentCloudSignInCli): string {
    return ({ codex: "ChatGPT", claude: "Claude", grok: "Grok" } as const)[cli];
}

/** A reordered provider or member keeps its reference if the data still matches. */
function rowsPreserve<T>(
    before: readonly T[],
    read: readonly T[],
    id: (row: T) => string,
): readonly T[] {
    const known = new Map(before.map((row) => [id(row), row]));
    const next = read.map((row) => {
        const previous = known.get(id(row));
        return previous && deepEqual(previous, row) ? previous : row;
    });
    return next.length === before.length && next.every((row, index) => row === before[index])
        ? before
        : next;
}

export function happyAgentCloudProvidersStoreCreate(
    deps: HappyAgentCloudProvidersStoreDeps,
): HappyAgentCloudProvidersStore {
    const store = createStore<HappyAgentCloudProvidersSnapshot>()(() => ({
        loading: true,
        pluginProviders: [],
        pluginEditor: undefined,
        connections: [],
        privateAllowed: false,
        teamAllowed: false,
        signIns: NO_SIGN_INS,
        browserSignIns: NO_SIGN_INS,
        setupToken: false,
        endpoints: false,
        endpointImages: false,
        credentialOrder: false,
        credentialMove: false,
        geminiApiKey: false,
        members: NO_MEMBERS,
        credentialsSaving: NO_SAVING,
    }));
    /** The sign-ins `/v0/provider-clis` lists, before the server's capabilities narrow them. */
    let listedSignIns: ReadonlySet<HappyAgentCloudSignInCli> = NO_SIGN_INS;
    /** Where each listed sign-in's vendor redirects back to this computer, where it does. */
    let loopbacks: ReadonlyMap<HappyAgentCloudSignInCli, HappyAgentCloudSignInLoopback> = new Map();
    /** What the server says it can add; absent on servers that don't say. */
    let capabilities: HappyAgentCloudCapabilities | undefined;
    let readers = 0;
    let editors = 0;
    let disposed = false;
    let follow: AbortController | undefined;
    /** Which reads of what may be added have landed since the store was made. */
    let listLanded = false;
    let permissionsLanded = false;
    let signInsLanded = false;
    /** `signInApart`'s store, once one was asked for. */
    let apart: HappyAgentCloudProvidersStore | undefined;
    /** What the dialog was opened for before those reads landed, until they do or the person chooses. */
    let addAsked:
        | {
              readonly flow?: HappyAgentCloudProviderAddFlow | undefined;
              readonly to?: HappyAgentCloudScope | undefined;
              readonly connectionId?: string | undefined;
          }
        | undefined;
    /**
     * A dialog asked for on a Gemini key while the server was not known to
     * take one: the next answer opens it, or drops it.
     */
    let geminiAsked: Parameters<HappyAgentCloudProvidersStore["addOpen"]>[0];
    /** Only the newest list read may land. */
    let generation = 0;
    let signInTimer: ReturnType<typeof setTimeout> | undefined;
    /**
     * The sign-in this dialog started, the one key its retries reuse, where
     * it is kept, and the name to give what it stores.
     */
    let signIn:
        | {
              readonly cli: HappyAgentCloudSignInCli;
              readonly mutationId: string;
              readonly connectionId: string;
              readonly label: string;
              /** The server's attempt, once it answered. */
              operationId?: string;
              /** The loopback listener its browser sign-in redirects back to. */
              readonly listenerId?: string;
              /** Opens the vendor's page; gone once it has. */
              browserOpen?: ((url: string) => void) | undefined;
          }
        | undefined;
    /** The loopback listener open for a browser sign-in, until it is answered or let go. */
    let listening:
        | {
              readonly id: string;
              /** Set once it waits for the redirect carrying the vendor page's state. */
              armed: boolean;
              expiry?: ReturnType<typeof setTimeout>;
          }
        | undefined;
    /** The cancel of the sign-in let go last, which a new one waits for. */
    let signInCancelling: Promise<void> = Promise.resolve();
    /**
     * The provider this dialog created for what it adds, so a retry after a
     * refused key goes into it rather than creating another.
     */
    let created:
        | { readonly name: string; readonly to: HappyAgentCloudScope; readonly id: string }
        | undefined;

    const addSet = (add: HappyAgentCloudProviderAdd | undefined): void => {
        if (add) {
            const before = store.getState().add;
            store.setState({ add }, false);
            if (before?.flow.kind !== "grok" || before.phase === "done") elsewhereRead();
            return;
        }
        const { add: _closed, ...rest } = store.getState();
        store.setState(rest, true);
    };
    const addUpdate = (change: Partial<HappyAgentCloudProviderAdd>): void => {
        const add = store.getState().add;
        if (add) addSet({ ...add, ...change });
    };
    /** The add dialog without what the last attempt left behind. */
    const addFresh = (add: HappyAgentCloudProviderAdd): HappyAgentCloudProviderAdd => {
        const { error: _error, signIn: _signIn, done: _done, elsewhere: _elsewhere, ...rest } = add;
        return { ...rest, phase: "idle" };
    };

    /** Whether to read members' own connections: a manager, on a server that keeps groups. */
    const membersWanted = (): boolean =>
        editors > 0 && capabilities?.credentialMove === true && store.getState().teamAllowed;
    /** Whether the newest read asked for members, so a manager learned late reads again. */
    let membersAsked = false;

    let reading: number | undefined;
    const listRead = (): void => {
        if (disposed) return;
        const ticket = ++generation;
        reading = ticket;
        const members = membersWanted();
        membersAsked = members;
        deps.onListRead?.();
        void deps.api.providersRead(members ? { members: true } : undefined).then(
            ({ connections, pluginProviders = [], capabilities: said, members: read }) => {
                if (reading === ticket) reading = undefined;
                if (disposed || ticket !== generation) return;
                listRetry.reset();
                capabilities = said;
                offersPublish();
                const current = store.getState();
                const { error: _cleared, ...rest } = current;
                store.setState(
                    {
                        ...rest,
                        loading: false,
                        pluginProviders,
                        pluginEditor: pluginProviders.some(
                            (provider) =>
                                provider.id === current.pluginEditor?.providerId &&
                                provider.canManage,
                        )
                            ? current.pluginEditor
                            : undefined,
                        connections: rowsPreserve(
                            current.connections,
                            connections,
                            (row) => row.id,
                        ),
                        members:
                            read && membersWanted()
                                ? rowsPreserve(current.members, read, (row) => row.userId)
                                : NO_MEMBERS,
                    },
                    true,
                );
                listLanded = true;
                addReconcile();
                detailReconcile();
                const asked = geminiAsked;
                geminiAsked = undefined;
                if (asked && store.getState().geminiApiKey) actions.addOpen(asked);
                if (membersWanted() && !membersAsked) listRead();
            },
            (error: unknown) => {
                if (reading === ticket) reading = undefined;
                if (disposed || ticket !== generation) return;
                if (readers > 0) listRetry.failed(error);
                // A failed refresh keeps what was read; only the first read shows the error.
                if (store.getState().loading)
                    store.setState({ loading: false, error: happyAgentUserError(error) }, false);
            },
        );
    };

    const listRetry = happyAgentReadRetryCreate(listRead);

    let permissionsRequest = 0;
    const permissionsRead = (): void => {
        const ticket = ++permissionsRequest;
        void deps.api.permissionsRead().then(
            (granted) => {
                if (disposed || ticket !== permissionsRequest || !editors) return;
                permissionsRetry.reset();
                permissionsLanded = true;
                store.setState(
                    {
                        privateAllowed: granted.has("providers.own"),
                        teamAllowed: granted.has("providers.manage"),
                        ...(!granted.has("providers.manage")
                            ? { pluginEditor: undefined, members: NO_MEMBERS }
                            : {}),
                    },
                    false,
                );
                if (membersWanted() !== membersAsked && !store.getState().loading) listRead();
                const add = store.getState().add;
                if (addAsked) addReconcile();
                else if (add) addRetarget(add, flowOffered(add.flow), add.to);
            },
            (error: unknown) => {
                if (!disposed && ticket === permissionsRequest && editors > 0)
                    permissionsRetry.failed(error);
            },
        );
    };
    const permissionsRetry = happyAgentReadRetryCreate(permissionsRead);
    let signInsRequest = 0;
    const signInsRead = (): void => {
        const ticket = ++signInsRequest;
        void deps.api.signInsRead().then(
            (signIns) => {
                if (disposed || ticket !== signInsRequest || !editors) return;
                signInsRetry.reset();
                signInsLanded = true;
                listedSignIns = signIns.clis;
                loopbacks = signIns.loopbacks;
                offersPublish();
            },
            (error: unknown) => {
                if (!disposed && ticket === signInsRequest && editors > 0)
                    signInsRetry.failed(error);
            },
        );
    };
    const capabilitiesRead = () => {
        if (editors > 0) {
            permissionsRead();
            signInsRead();
        }
    };
    const signInsRetry = happyAgentReadRetryCreate(signInsRead);

    /**
     * Publishes what may be added: a sign-in the server lists and, where it
     * says, can do; a Grok sign-in and a setup token only where it says so.
     */
    const offersPublish = (): void => {
        const shut = (cli: HappyAgentCloudSignInCli): boolean =>
            (cli === "claude" && capabilities?.claudeSignIn === false) ||
            (cli === "grok" && capabilities?.grokSignIn !== true);
        const signIns = [...listedSignIns].some(shut)
            ? new Set([...listedSignIns].filter((cli) => !shut(cli)))
            : listedSignIns;
        const browserSignIns = deps.listener
            ? new Set([...signIns].filter((cli) => loopbacks.has(cli)))
            : NO_SIGN_INS;
        const setupToken = capabilities?.claudeSetupToken === true;
        const endpoints = capabilities?.credentialEndpoints === true;
        const endpointImages = capabilities?.endpointImages === true;
        const credentialOrder = capabilities?.credentialOrder === true;
        const credentialMove = capabilities?.credentialMove === true;
        const geminiApiKey = capabilities?.geminiApiKey === true;
        const current = store.getState();
        const same =
            current.setupToken === setupToken &&
            current.endpoints === endpoints &&
            current.endpointImages === endpointImages &&
            current.credentialOrder === credentialOrder &&
            current.credentialMove === credentialMove &&
            current.geminiApiKey === geminiApiKey &&
            current.signIns.size === signIns.size &&
            [...signIns].every((cli) => current.signIns.has(cli)) &&
            current.browserSignIns.size === browserSignIns.size &&
            [...browserSignIns].every((cli) => current.browserSignIns.has(cli));
        if (!same)
            store.setState(
                {
                    signIns,
                    browserSignIns,
                    setupToken,
                    endpoints,
                    endpointImages,
                    credentialOrder,
                    credentialMove,
                    geminiApiKey,
                },
                false,
            );
        const add = store.getState().add;
        if (addAsked) addReconcile();
        else if (add) {
            const flow = flowOffered(add.flow);
            if (flow !== add.flow) addRetarget(add, flow, add.to);
        }
    };

    /**
     * Puts a dialog opened before the reads landed on what it was opened for,
     * as far as they now say it is offered, until all of them have.
     */
    const addReconcile = (): void => {
        const asked = addAsked;
        const add = store.getState().add;
        if (!asked || !add) return;
        if (listLanded && permissionsLanded && signInsLanded) addAsked = undefined;
        addRetarget(
            add,
            flowOffered(asked.flow ?? add.flow),
            asked.to ?? add.to,
            asked.connectionId === undefined
                ? add.destination
                : { kind: "existing", connectionId: asked.connectionId },
        );
    };

    /** Never retarget a credential to a different audience if a permission changes. */
    const scopeAllowed = (
        scope: HappyAgentCloudScope,
        flow: HappyAgentCloudProviderAddFlow,
    ): boolean => {
        const { privateAllowed, teamAllowed } = store.getState();
        return scope === "team"
            ? teamAllowed && !happyAgentCloudProviderAddPersonalOnly(flow)
            : privateAllowed && !happyAgentCloudProviderAddTeamOnly(flow);
    };

    /** What the add dialog opens on: ChatGPT, by sign-in where the server offers it. */
    const flowDefault = (): HappyAgentCloudProviderAddFlow =>
        store.getState().signIns.has("codex")
            ? { kind: "chatgpt" }
            : { kind: "apiKey", vendor: "openai" };

    /**
     * Whether a flow adds a Gemini key the server doesn't take now. An open
     * Gemini form stays when that turns off, so what is typed never lands in
     * another vendor's: saving it shows the server's own refusal.
     */
    const geminiShut = (flow: HappyAgentCloudProviderAddFlow | undefined): boolean =>
        geminiKeyFlow(flow) && !store.getState().geminiApiKey;

    /** The flow asked for, where this server offers it; its vendor's key otherwise. */
    const flowOffered = (flow: HappyAgentCloudProviderAddFlow): HappyAgentCloudProviderAddFlow => {
        const { signIns, setupToken, teamAllowed } = store.getState();
        if (flow.kind === "chatgpt" && !signIns.has("codex"))
            return { kind: "apiKey", vendor: "openai" };
        // An open Grok sign-in stays when that turns off, to say why it ended.
        if (
            flow.kind === "grok" &&
            !signIns.has("grok") &&
            store.getState().add?.flow.kind !== "grok"
        )
            return { kind: "apiKey", vendor: "grok" };
        if (happyAgentCloudProviderAddTeamOnly(flow) && !teamAllowed) return flowDefault();
        if (flow.kind === "claude") {
            const signIn = signIns.has("claude");
            if (flow.setupToken ? setupToken : signIn) return flow;
            if (signIn || setupToken) return { kind: "claude", setupToken };
            return { kind: "apiKey", vendor: "anthropic" };
        }
        return flow;
    };

    /**
     * Where a flow's credential goes for `to`: the destination asked for while
     * it can take it, and the default one otherwise.
     */
    const destinationOf = (
        asked: HappyAgentCloudProviderAddDestination | undefined,
        flow: HappyAgentCloudProviderAddFlow,
        to: HappyAgentCloudScope,
    ): HappyAgentCloudProviderAddDestination => {
        const options = happyAgentCloudProviderAddOptions(store.getState().connections, flow, to);
        if (asked?.kind === "new" && happyAgentCloudProviderAddNewAllowed(flow)) return asked;
        if (
            asked?.kind === "existing" &&
            options.some((option) => option.connectionId === asked.connectionId)
        )
            return asked;
        return { kind: "existing", connectionId: options[0]?.connectionId ?? "private" };
    };

    /** Puts the open dialog on `flow` and `to`, keeping its destination where it still fits. */
    const addRetarget = (
        add: HappyAgentCloudProviderAdd,
        flow: HappyAgentCloudProviderAddFlow,
        asked: HappyAgentCloudScope,
        wanted: HappyAgentCloudProviderAddDestination = add.destination,
    ): void => {
        // Adding from a provider's sheet keeps it in that provider.
        if (add.anchor) {
            if (flow !== add.flow) addSet({ ...add, flow });
            return;
        }
        const to = asked;
        const destination = destinationOf(wanted, flow, to);
        if (flow === add.flow && to === add.to && destination === add.destination) return;
        if (add.to !== to || flow !== add.flow) {
            signInAbandon();
            add = addFresh(add);
        }
        addSet({ ...add, flow, to, destination });
    };

    const retriesReset = (): void => {
        listRetry.reset();
        permissionsRetry.reset();
        signInsRetry.reset();
    };

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: [
                    "config.updated",
                    "plugins.changed",
                    "member.updated",
                    "member.removed",
                    "team.updated",
                    "team.removed",
                    "team.created",
                ],
            })) {
                const greeting = !greeted;
                greeted = true;
                if (input.kind === "error") continue;
                if (input.kind === "update" && input.update.kind === "connected") continue;
                // The first read was sent after this subscription was installed.
                if (greeting && input.kind === "reconcile") continue;
                if (active.signal.aborted) return;
                if (editors) {
                    if (input.kind !== "update") capabilitiesRead();
                    else if (input.update.kind === "event") permissionsRead();
                }
                listRead();
            }
        })().catch(() => undefined);
    };

    const signInTimerCancel = (): void => {
        if (signInTimer !== undefined) clearTimeout(signInTimer);
        signInTimer = undefined;
    };

    /** Shows where a sign-in this dialog started stands. */
    const signInSettle = (
        cli: HappyAgentCloudSignInCli,
        operation: HappyAgentCloudSignIn | null,
    ) => {
        const add = store.getState().add;
        const started = signIn;
        if (!add || started?.cli !== cli) return;
        // Another attempt than the one begun here: a sign-in started since on another device.
        const replaced =
            operation !== null &&
            started.operationId !== undefined &&
            started.operationId !== operation.id;
        if (operation && !replaced) started.operationId = operation.id;
        if (operation?.status !== "waiting" && operation?.status !== "running") listenerClose();
        if (operation === null || operation.status === "cancelled") {
            signIn = undefined;
            addSet(addFresh(add));
            return;
        }
        if (operation.status === "succeeded") {
            signIn = undefined;
            const connected = t().desktop.cloudProviders.providerConnected({
                provider: signInWord(cli),
            });
            const label = replaced ? "" : started.label;
            if (label === "" || operation.credentialId === null) {
                addDone(add, connected);
                return;
            }
            // A sign-in is stored under the account's name; the one typed replaces it.
            void deps.api
                .credentialLabelUpdate(started.connectionId, operation.credentialId, label)
                .then(
                    () => connected,
                    () => t().desktop.cloudProviders.nameNotSaved({ done: connected }),
                )
                .then((done) => {
                    const open = store.getState().add;
                    if (!disposed && open) addDone(open, done);
                });
            return;
        }
        if (operation.status === "failed") {
            signIn = undefined;
            const code = operation.error?.code ?? "sign_in_failed";
            addSet({
                ...addFresh(add),
                error: {
                    title:
                        code === "expired"
                            ? t().desktop.cloudProviders.codeExpired
                            : t().desktop.cloudProviders.signInFailed,
                    message:
                        operation.error?.message ||
                        t().desktop.cloudProviders.signInRejected({ provider: signInWord(cli) }),
                },
            });
            return;
        }
        if (operation.codeHidden) {
            // An answer without the code never takes away the one on screen.
            if (!replaced && add.signIn) {
                signInPoll(cli);
                return;
            }
            signIn = undefined;
            addSet({ ...addFresh(add), elsewhere: true });
            elsewherePoll();
            return;
        }
        const authorization = operation.authorization;
        if (authorization?.method === "browser") listenerArm(started, authorization);
        addSet({
            ...addFresh(add),
            // Why a code was refused stands until another is sent, whatever a poll answers.
            ...(add.error ? { error: add.error } : {}),
            phase: authorization ? "waiting" : "busy",
            ...(authorization
                ? {
                      signIn: {
                          method: authorization.method,
                          url: authorization.url,
                          ...(authorization.userCode === null
                              ? {}
                              : { userCode: authorization.userCode }),
                          acceptsCode: authorization.acceptsCode,
                          ...(authorization.expiresAt > 0
                              ? { expiresAt: authorization.expiresAt }
                              : {}),
                      },
                  }
                : {}),
        });
        signInPoll(cli);
        if (authorization?.method === "browser" && started.browserOpen) {
            const browserOpen = started.browserOpen;
            started.browserOpen = undefined;
            browserOpen(authorization.url);
        }
    };

    const signInPoll = (cli: HappyAgentCloudSignInCli): void => {
        if (disposed || signInTimer !== undefined) return;
        signInTimer = setTimeout(() => {
            signInTimer = undefined;
            const started = signIn;
            if (disposed || started?.cli !== cli) return;
            void deps.api.signInRead(cli).then(
                (operation) => {
                    if (!disposed && signIn === started) signInSettle(cli, operation);
                },
                () => {
                    if (!disposed && signIn === started) signInPoll(cli);
                },
            );
        }, SIGN_IN_POLL_INTERVAL_MS);
    };

    /** Lets go of a sign-in this dialog started, cancelling it on the server. */
    const signInAbandon = (): void => {
        signInTimerCancel();
        listenerClose();
        const abandoned = signIn;
        signIn = undefined;
        if (!abandoned) return;
        const cancel = () => deps.api.signInCancel(abandoned.cli, crypto.randomUUID());
        // A cancel names no attempt, and would end one begun since on another device.
        signInCancelling = (
            abandoned.cli === "grok" && abandoned.operationId !== undefined
                ? deps.api
                      .signInRead("grok")
                      .then(
                          (operation) =>
                              operation && operation.id !== abandoned.operationId
                                  ? undefined
                                  : cancel(),
                          cancel,
                      )
                : cancel()
        ).catch(() => undefined);
    };

    let elsewhereTimer: ReturnType<typeof setTimeout> | undefined;
    /**
     * Says in an open Grok form whether the reader's sign-in already waits on
     * another device, and follows that one until it ends.
     */
    const elsewhereRead = (): void => {
        clearTimeout(elsewhereTimer);
        const idle = (): boolean => {
            const add = store.getState().add;
            return !disposed && !signIn && add?.flow.kind === "grok" && add.phase === "idle";
        };
        if (!idle()) return;
        void signInCancelling
            .then(() => deps.api.signInRead("grok"))
            .then(
                (operation) => {
                    const add = store.getState().add;
                    if (!add || !idle()) return;
                    const active =
                        operation?.status === "waiting" || operation?.status === "running";
                    const hidden = active && operation.codeHidden === true;
                    if (hidden && !add.elsewhere) addSet({ ...add, elsewhere: true });
                    else if (!hidden && add.elsewhere) {
                        const { elsewhere: _ended, ...rest } = add;
                        addSet(rest);
                        listRead();
                    }
                    if (hidden || (active && !operation.authorization)) elsewherePoll();
                },
                () => {
                    if (store.getState().add?.elsewhere) elsewherePoll();
                },
            );
    };
    const elsewherePoll = (): void => {
        clearTimeout(elsewhereTimer);
        elsewhereTimer = setTimeout(elsewhereRead, SIGN_IN_POLL_INTERVAL_MS);
    };

    /** Closes the loopback listener, whatever became of its sign-in. */
    const listenerClose = (): void => {
        const closed = listening;
        listening = undefined;
        if (!closed) return;
        if (closed.expiry !== undefined) clearTimeout(closed.expiry);
        deps.listener?.close(closed.id);
    };

    /**
     * Waits on the listener for the vendor's redirect, which carries the
     * `state` of the vendor page's address, until the sign-in expires; the
     * redirect is handed to the server once.
     */
    const listenerArm = (
        started: NonNullable<typeof signIn>,
        authorization: NonNullable<HappyAgentCloudSignIn["authorization"]>,
    ): void => {
        const open = listening;
        const listener = deps.listener;
        if (!listener || !open || open.armed || open.id !== started.listenerId) return;
        let state: string | null = null;
        try {
            state = new URL(authorization.url).searchParams.get("state");
        } catch {
            state = null;
        }
        if (!state) return;
        open.armed = true;
        const remaining = authorization.expiresAt - Date.now();
        if (authorization.expiresAt > 0 && remaining > 0)
            open.expiry = setTimeout(() => {
                if (listening === open) listenerClose();
            }, remaining);
        void listener.callback(open.id, state).then(
            (url) => {
                // Answered or closed, the shell has already let it go.
                if (open.expiry !== undefined) clearTimeout(open.expiry);
                if (listening === open) listening = undefined;
                if (url !== null && !disposed && signIn === started)
                    signInCallbackForward(started, url);
            },
            () => {
                if (listening === open) listenerClose();
            },
        );
    };

    /**
     * Hands the server the address the vendor redirected to, under one key
     * however often a lost connection sends it again. A refusal leaves the
     * sign-in waiting, as the server does, with why.
     */
    const signInCallbackForward = (started: NonNullable<typeof signIn>, url: string): void => {
        const add = store.getState().add;
        if (disposed || !add || add.phase !== "waiting") return;
        signInTimerCancel();
        const { error: _cleared, ...rest } = add;
        addSet({ ...rest, phase: "busy" });
        const mutationId = crypto.randomUUID();
        const send = (retries: number): void => {
            void deps.api.signInCallbackSubmit(started.cli, url, mutationId).then(
                (operation) => {
                    if (!disposed && signIn === started) signInSettle(started.cli, operation);
                },
                (error: unknown) => {
                    if (disposed || signIn !== started) return;
                    if (retries > 0 && !(error instanceof HappyCloudRequestRefusal)) {
                        setTimeout(() => send(retries - 1), SIGN_IN_POLL_INTERVAL_MS);
                        return;
                    }
                    addUpdate({
                        phase: "waiting",
                        error: {
                            title: t().desktop.cloudProviders.signInFailed,
                            message: happyAgentUserError(error).message,
                        },
                    });
                    signInPoll(started.cli);
                },
            );
        };
        send(3);
    };

    /**
     * Shows what was added. In a provider's sheet the new or signed-in token
     * itself says so, so adding there simply ends.
     */
    const addDone = (add: HappyAgentCloudProviderAdd, done: string): void => {
        signIn = undefined;
        listenerClose();
        created = undefined;
        const { headers: _headers, ...added } = addFresh(add);
        addSet(add.anchor ? undefined : { ...added, phase: "done", done });
        listRead();
    };

    const addFailed = (
        title: string,
        error: unknown,
        customProvider?: HappyAgentCloudProviderAddError["customProvider"],
    ): void => {
        addUpdate({
            phase: "idle",
            error: {
                title,
                message: happyAgentUserError(error).message,
                ...(customProvider ? { customProvider } : {}),
            },
        });
    };

    /** Lets go of a provider this dialog created that nothing was added to. */
    const createdAbandon = (): void => {
        if (!created) return;
        const { id } = created;
        created = undefined;
        void deps.api.connectionRemove(id).then(
            () => listRead(),
            () => undefined,
        );
    };

    /**
     * The ID of the connection the dialog keeps what it adds in, creating the
     * new provider it names the first time it is needed.
     */
    const destinationResolve = async (add: HappyAgentCloudProviderAdd): Promise<string> => {
        const destination = add.destination;
        if (destination.kind === "existing") return destination.connectionId;
        const name = destination.name.trim();
        if (created && created.name === name && created.to === add.to) return created.id;
        createdAbandon();
        const { id } = await deps.api.connectionCreate(name, add.to);
        created = { name, to: add.to, id };
        return id;
    };

    /** Sends one credential the person typed to where the dialog keeps it. */
    const credentialSubmit = (
        input: {
            readonly vendor: string;
            readonly kind: "api_key" | "aws_keys" | "oauth_token";
        },
        secret: string,
        label: string,
        done: string,
        failed: string,
        before?: () => Promise<void>,
        headers?: readonly HappyAgentCloudHeader[],
    ): void => {
        const add = store.getState().add;
        if (disposed || !add || add.phase !== "idle") return;
        if (!scopeAllowed(add.to, add.flow)) return;
        // How it signs and what it adds matter only to an endpoint of its own.
        const endpoint =
            store.getState().endpoints && endpointTaken(add.flow) ? add.endpoint.trim() : "";
        const auth: HappyAgentCloudCredentialAuth = endpoint === "" ? "default" : add.auth;
        const sent = endpoint === "" ? [] : headersClean(headers ?? add.headers ?? []);
        if (!sent) return;
        const supportsImages =
            add.supportsImages && store.getState().endpointImages && endpointImagesTaken(add.flow);
        // Only an endpoint that takes no key goes without one.
        if (auth !== "none" && secret.trim() === "") return;
        if (add.destination.kind === "new" && add.destination.name.trim() === "") return;
        const { error: _cleared, ...rest } = add;
        addSet({ ...rest, phase: "busy" });
        let creating = add.destination.kind === "new";
        void destinationResolve(add)
            .then(async (connectionId) => {
                creating = false;
                await (before ?? (() => Promise.resolve()))();
                return deps.api.credentialAdd(connectionId, {
                    ...input,
                    secret: auth === "none" ? "" : secret.trim(),
                    ...(endpoint === ""
                        ? {}
                        : {
                              baseUrl: endpoint,
                              ...(auth === "default" ? {} : { auth }),
                              ...(sent.length === 0 ? {} : { headers: sent }),
                              ...(supportsImages ? { supportsImages } : {}),
                          }),
                    label: add.label.trim() || label,
                });
            })
            .then(
                ({ duplicate }) => {
                    const open = store.getState().add;
                    if (!disposed && open)
                        addDone(open, duplicate ? t().desktop.cloudProviders.alreadyAdded : done);
                },
                (error: unknown) => {
                    if (disposed) return;
                    addFailed(
                        creating ? t().desktop.cloudProviders.createFailed : failed,
                        error,
                        endpoint !== "" && happyCloudCredentialCheckOf(error) === "endpoint_models"
                            ? {
                                  scope: add.to,
                                  baseUrl: endpoint,
                                  apiKey: auth === "none" ? "" : secret.trim(),
                              }
                            : undefined,
                    );
                },
            );
    };

    /** Marks one credential as changing until the server answers. */
    const change = (credentialId: string, send: () => Promise<unknown>): void => {
        const current = store.getState();
        if (disposed || current.credentialsSaving.has(credentialId)) return;
        const { saveError: _cleared, ...rest } = current;
        store.setState(
            { ...rest, credentialsSaving: new Set(current.credentialsSaving).add(credentialId) },
            true,
        );
        const settle = (saveError?: UserError): void => {
            const saving = new Set(store.getState().credentialsSaving);
            saving.delete(credentialId);
            store.setState(
                {
                    credentialsSaving: saving.size === 0 ? NO_SAVING : saving,
                    ...(saveError ? { saveError } : {}),
                },
                false,
            );
        };
        void send().then(
            () => {
                if (disposed) return;
                settle();
                listRead();
            },
            (error: unknown) => {
                if (!disposed) settle(happyAgentUserError(error));
            },
        );
    };

    const detailSet = (detail: HappyAgentCloudProviderDetail | undefined): void => {
        if (detail) {
            store.setState({ detail }, false);
            return;
        }
        const { detail: _closed, ...rest } = store.getState();
        store.setState(rest, true);
    };

    /** The open sheet's connection, while it is listed. */
    const detailConnection = (): HappyAgentCloudConnection | undefined => {
        const { detail, connections } = store.getState();
        return detail
            ? connections.find((connection) => connection.id === detail.connectionId)
            : undefined;
    };

    /** Whether the reader may change a connection's credentials and name. */
    const manageable = (connection: HappyAgentCloudConnection): boolean => {
        const { teamAllowed, privateAllowed } = store.getState();
        return (
            connection.credentials !== undefined &&
            (connection.scope === "team" ? teamAllowed : privateAllowed)
        );
    };

    /**
     * Keeps the open sheet on what is still listed: an action on a token
     * removed elsewhere closes.
     */
    const detailReconcile = (): void => {
        const detail = store.getState().detail;
        const action = detail?.action;
        if (!detail || detail.phase === "busy" || !action || action.kind === "name") return;
        const listed = detailConnection()?.credentials?.some(
            (credential) => credential.id === action.credentialId,
        );
        if (!listed) detailSet({ connectionId: detail.connectionId, phase: "idle" });
    };

    /** Opens one action in the sheet, in place of any other that was open. */
    const detailActionOpen = (action: HappyAgentCloudProviderDetailAction): void => {
        const detail = store.getState().detail;
        const connection = detailConnection();
        if (disposed || !detail || detail.phase === "busy" || !connection) return;
        if (!manageable(connection)) return;
        if (
            action.kind !== "name" &&
            !connection.credentials?.some((credential) => credential.id === action.credentialId)
        )
            return;
        if (action.kind === "name" && !happyAgentCloudConnectionNamed(connection)) return;
        const add = store.getState().add;
        if (add?.anchor && add.phase !== "busy") actions.addClose();
        detailSet({ connectionId: detail.connectionId, action, phase: "idle" });
    };

    /** Runs the sheet's open action in turn, then closes it; a refusal keeps it open with why. */
    const detailRun = (
        steps: readonly (() => Promise<unknown>)[],
        failed: (saved: number) => string,
    ): void => {
        const detail = store.getState().detail;
        if (disposed || !detail || detail.phase === "busy") return;
        const { error: _cleared, ...rest } = detail;
        detailSet({ ...rest, phase: "busy" });
        let saved = 0;
        void steps
            .reduce<Promise<unknown>>(
                (done, step) =>
                    done.then(step).then(() => {
                        saved += 1;
                    }),
                Promise.resolve(),
            )
            .then(
                () => {
                    if (disposed || store.getState().detail?.connectionId !== detail.connectionId)
                        return;
                    detailSet({ connectionId: detail.connectionId, phase: "idle" });
                    if (steps.length > 0) listRead();
                },
                (error: unknown) => {
                    if (disposed || store.getState().detail?.connectionId !== detail.connectionId)
                        return;
                    detailSet({
                        ...rest,
                        phase: "idle",
                        error: {
                            title: failed(saved),
                            message: happyAgentUserError(error).message,
                        },
                    });
                    listRead();
                },
            );
    };

    /** The open action's token, while it is listed. */
    const detailCredential = (
        kind: "label" | "secret" | "connection",
    ): HappyAgentCloudCredential | undefined => {
        const action = store.getState().detail?.action;
        if (action?.kind !== kind) return undefined;
        return detailConnection()?.credentials?.find((entry) => entry.id === action.credentialId);
    };

    const pluginProviderWrite = (remove: boolean): void => {
        const { pluginEditor: editor, pluginProviders, teamAllowed } = store.getState();
        if (disposed || !teamAllowed || !editor || editor.saving) return;
        const provider = pluginProviders.find((entry) => entry.id === editor.providerId);
        if (!provider?.canManage) return;
        const modelIds = remove ? [] : editor.modelIds;
        if (
            remove
                ? !provider.modelIds.length
                : !modelIds.length ||
                  modelIds.some((id) => !provider.models.some((model) => model.id === id))
        )
            return;
        const pending = { providerId: provider.id, modelIds: editor.modelIds, saving: true };
        store.setState({ pluginEditor: pending });
        void deps.api.pluginProviderSave(provider.id, modelIds).then(
            (saved) => {
                const current = store.getState();
                if (disposed || current.pluginEditor !== pending) return;
                store.setState({
                    pluginEditor: undefined,
                    pluginProviders: current.pluginProviders.map((entry) =>
                        entry.id === saved.id ? saved : entry,
                    ),
                });
                // Supersede any read that started before the change was confirmed.
                listRead();
            },
            (error: unknown) => {
                if (disposed || store.getState().pluginEditor !== pending) return;
                store.setState({
                    pluginEditor: { ...editor, error: happyAgentUserError(error).message },
                });
            },
        );
    };

    const subscribe = (listener: () => void, editor: boolean): (() => void) => {
        if (disposed) return () => undefined;
        const unsubscribe = store.subscribe((next, before) => {
            if (
                editor ||
                next.connections !== before.connections ||
                next.loading !== before.loading ||
                next.error !== before.error
            )
                listener();
        });
        readers += 1;
        if (editor) editors += 1;
        if (readers === 1) {
            followStart();
            listRead();
        }
        if (editor && editors === 1) {
            if (readers > 1 && store.getState().error) listRead();
            capabilitiesRead();
        }
        let released = false;
        return () => {
            if (released) return;
            released = true;
            unsubscribe();
            if (editor && --editors === 0) {
                permissionsRetry.reset();
                signInsRetry.reset();
                permissionsLanded = signInsLanded = false;
                membersAsked = false;
                geminiAsked = undefined;
                store.setState({ teamAllowed: false, privateAllowed: false, members: NO_MEMBERS });
            }
            if (--readers === 0) {
                listRetry.reset();
                follow?.abort();
                follow = undefined;
            }
        };
    };

    const actions: HappyAgentCloudProvidersStore = {
        pluginProviderOpen(providerId) {
            const { pluginProviders, teamAllowed, pluginEditor } = store.getState();
            const provider = pluginProviders.find((entry) => entry.id === providerId);
            if (disposed || !teamAllowed || !provider?.canManage || pluginEditor?.saving) return;
            store.setState({
                pluginEditor: { providerId, modelIds: provider.modelIds, saving: false },
            });
        },
        pluginProviderClose() {
            if (!store.getState().pluginEditor?.saving) store.setState({ pluginEditor: undefined });
        },
        pluginModelUpdate(modelId, selected) {
            const { pluginEditor: editor, pluginProviders } = store.getState();
            if (!editor || editor.saving) return;
            const provider = pluginProviders.find((entry) => entry.id === editor.providerId);
            if (!provider?.models.some((model) => model.id === modelId && !model.locked)) return;
            const modelIds = provider.models
                .map((model) => model.id)
                .filter((id) => (id === modelId ? selected : editor.modelIds.includes(id)));
            store.setState({
                pluginEditor: { providerId: editor.providerId, modelIds, saving: false },
            });
        },
        pluginProviderSave: () => pluginProviderWrite(false),
        pluginProviderRemove: () => pluginProviderWrite(true),
        get: () => store.getState(),
        subscribe: (listener) => subscribe(listener, true),
        connectionsSubscribe: (listener) => subscribe(listener, false),
        credentialHealthRefresh() {
            if (editors && reading === undefined && !store.getState().credentialsSaving.size)
                listRead();
        },
        addOpen(options) {
            if (disposed) return;
            if (
                options?.to === "private" &&
                options.flow &&
                happyAgentCloudProviderAddTeamOnly(options.flow)
            )
                return;
            if (
                options?.to === "team" &&
                options.flow &&
                happyAgentCloudProviderAddPersonalOnly(options.flow)
            )
                return;
            if (
                options?.to &&
                permissionsLanded &&
                !scopeAllowed(options.to, options.flow ?? flowDefault())
            )
                return;
            geminiAsked = undefined;
            if (geminiShut(options?.flow) && !geminiKeyFlow(store.getState().add?.flow)) {
                geminiAsked = options;
                if (reading === undefined) listRead();
                return;
            }
            signInAbandon();
            createdAbandon();
            addAsked =
                options && !(listLanded && permissionsLanded && signInsLanded)
                    ? options
                    : undefined;
            const flow = flowOffered(options?.flow ?? flowDefault());
            const to =
                options?.to ??
                (happyAgentCloudProviderAddTeamOnly(flow) ||
                (!store.getState().privateAllowed && store.getState().teamAllowed)
                    ? "team"
                    : "private");
            addSet({
                flow,
                to,
                ...(options?.toOtherwise ? { toOtherwise: options.toOtherwise } : {}),
                label: "",
                endpoint: "",
                auth: "default",
                supportsImages: false,
                destination: destinationOf(
                    options?.connectionId === undefined
                        ? undefined
                        : { kind: "existing", connectionId: options.connectionId },
                    flow,
                    to,
                ),
                phase: "idle",
            });
        },
        credentialAddOpen() {
            const detail = store.getState().detail;
            const connection = detailConnection();
            if (disposed || !detail || detail.phase === "busy" || !connection) return;
            if (!manageable(connection)) return;
            // A provider that takes none of these ways is offered no other vendor's.
            const flow = [flowDefault(), ...FLOWS.map(flowOffered)].find(
                (candidate) =>
                    !geminiShut(candidate) &&
                    happyAgentCloudProviderAddFlowTaken(connection, candidate),
            );
            if (!flow) return;
            signInAbandon();
            createdAbandon();
            detailSet({ connectionId: detail.connectionId, phase: "idle" });
            addSet({
                flow,
                anchor: { connectionId: connection.id },
                to: connection.scope,
                label: "",
                endpoint: "",
                auth: "default",
                supportsImages: false,
                destination: { kind: "existing", connectionId: connection.id },
                phase: "idle",
            });
        },
        credentialReauthStart(credentialId) {
            const detail = store.getState().detail;
            const connection = detailConnection();
            const credential = connection?.credentials?.find((entry) => entry.id === credentialId);
            if (disposed || !detail || detail.phase === "busy" || !connection || !credential)
                return;
            if (!manageable(connection) || credential.kind !== "oauth") return;
            const cli: HappyAgentCloudSignInCli | undefined =
                credential.vendor === "codex"
                    ? "codex"
                    : credential.vendor === "claude-code"
                      ? "claude"
                      : credential.vendor === "grok-subscription"
                        ? "grok"
                        : undefined;
            if (!cli) return;
            const asked: HappyAgentCloudProviderAddFlow =
                cli === "codex"
                    ? { kind: "chatgpt" }
                    : cli === "grok"
                      ? { kind: "grok" }
                      : { kind: "claude", setupToken: false };
            // An imported sign-in is replaced by any direct one this server
            // offers: a Claude setup token where it has no Claude sign-in.
            const flow = credential.imported ? flowOffered(asked) : asked;
            // Grok's form says what the code is for before the person asks for one.
            const signIn = flow.kind === "chatgpt" || (flow.kind === "claude" && !flow.setupToken);
            if (credential.imported ? flow.kind === "apiKey" : !store.getState().signIns.has(cli))
                return;
            signInAbandon();
            createdAbandon();
            detailSet({ connectionId: detail.connectionId, phase: "idle" });
            addSet({
                flow,
                anchor: { connectionId: connection.id, credentialId },
                to: connection.scope,
                // Signing the same account in again keeps the token's name.
                label: "",
                endpoint: "",
                auth: "default",
                supportsImages: false,
                destination: { kind: "existing", connectionId: connection.id },
                phase: "idle",
            });
            if (signIn) actions.signInStart();
        },
        addFlowSelect(flow) {
            const add = store.getState().add;
            if (disposed || !add || add.phase === "busy") return;
            if (!scopeAllowed(add.to, flow) || geminiShut(flow)) return;
            addAsked = undefined;
            signInAbandon();
            const offered = flowOffered(flow);
            if (add.anchor) {
                addSet({ ...addFresh(add), flow: offered });
                return;
            }
            const to = add.to;
            addSet({
                ...addFresh(add),
                flow: offered,
                to,
                destination: destinationOf(add.destination, offered, to),
            });
        },
        addClose() {
            if (disposed || !store.getState().add) return;
            signInAbandon();
            createdAbandon();
            addSet(undefined);
        },
        addScopeUpdate(to) {
            const add = store.getState().add;
            if (disposed || !add || add.anchor || add.phase !== "idle") return;
            if (!scopeAllowed(to, add.flow)) return;
            const scope = to;
            addAsked = undefined;
            if (scope === add.to) return;
            addSet({
                ...add,
                to: scope,
                // A provider of the other scope cannot take it; a new one is named for this one.
                destination: destinationOf(
                    add.destination.kind === "new" ? add.destination : undefined,
                    add.flow,
                    scope,
                ),
            });
        },
        addLabelUpdate(label) {
            const add = store.getState().add;
            if (disposed || !add || add.phase !== "idle") return;
            addSet({ ...add, label });
        },
        addEndpointUpdate(endpoint) {
            const add = store.getState().add;
            if (disposed || !add || add.phase !== "idle") return;
            if (!store.getState().endpoints || !endpointTaken(add.flow)) return;
            addSet({ ...add, endpoint });
        },
        addAuthUpdate(auth) {
            const add = store.getState().add;
            if (disposed || !add || add.phase !== "idle") return;
            if (!store.getState().endpoints || !endpointTaken(add.flow)) return;
            addSet({ ...add, auth });
        },
        addHeadersUpdate(headers) {
            const add = store.getState().add;
            if (disposed || !add || add.phase !== "idle") return;
            if (!store.getState().endpoints || !endpointTaken(add.flow)) return;
            addSet({ ...add, headers });
        },
        addSupportsImagesUpdate(supportsImages) {
            const add = store.getState().add;
            if (disposed || !add || add.phase !== "idle") return;
            if (!store.getState().endpointImages || !endpointImagesTaken(add.flow)) return;
            addSet({ ...add, supportsImages });
        },
        addDestinationSelect(connectionId) {
            const add = store.getState().add;
            if (disposed || !add || add.anchor || add.phase !== "idle") return;
            addAsked = undefined;
            const destination = destinationOf({ kind: "existing", connectionId }, add.flow, add.to);
            addSet({ ...add, destination });
        },
        addDestinationNewSelect() {
            const add = store.getState().add;
            if (disposed || !add || add.anchor || add.phase !== "idle") return;
            if (add.destination.kind === "new" || !happyAgentCloudProviderAddNewAllowed(add.flow))
                return;
            addAsked = undefined;
            addSet({ ...add, destination: { kind: "new", name: "" } });
        },
        addDestinationNameUpdate(name) {
            const add = store.getState().add;
            if (disposed || !add || add.phase !== "idle" || add.destination.kind !== "new") return;
            addSet({ ...add, destination: { kind: "new", name } });
        },
        apiKeySubmit(secret, options) {
            const flow = store.getState().add?.flow;
            if (flow?.kind !== "apiKey") return;
            const routed = flow.vendor === "bedrock" ? options?.region?.trim() : undefined;
            credentialSubmit(
                { vendor: flow.vendor, kind: "api_key" },
                secret,
                `${KEY_VENDOR_NAMES[flow.vendor]} API key`,
                t().desktop.cloudProviders.keyAdded,
                t().desktop.cloudProviders.keyAddFailed,
                routed ? () => deps.api.bedrockRegionSave(routed) : undefined,
                options?.headers,
            );
        },
        awsKeysSubmit(input) {
            const flow = store.getState().add?.flow;
            if (flow?.kind !== "apiKey" || flow.vendor !== "bedrock") return;
            const accessKeyId = input.accessKeyId.trim();
            const secretAccessKey = input.secretAccessKey.trim();
            const region = input.region?.trim();
            if (accessKeyId === "" || secretAccessKey === "") return;
            credentialSubmit(
                { vendor: "bedrock", kind: "aws_keys" },
                JSON.stringify({ accessKeyId, secretAccessKey, ...(region ? { region } : {}) }),
                "AWS access keys",
                t().desktop.cloudProviders.accessKeysAdded,
                t().desktop.cloudProviders.accessKeysAddFailed,
            );
        },
        setupTokenSubmit(token) {
            const flow = store.getState().add?.flow;
            if (flow?.kind !== "claude" || !flow.setupToken) return;
            credentialSubmit(
                { vendor: "claude-code", kind: "oauth_token" },
                // A terminal wraps the long token, so a copy has spaces and line breaks inside it.
                token.replace(/[\s\p{White_Space}]/gu, ""),
                "Claude (setup token)",
                t().desktop.cloudProviders.claudeConnected,
                t().desktop.cloudProviders.tokenAddFailed,
            );
        },
        signInStart(options) {
            const add = store.getState().add;
            const cli = add ? signInCliOf(add.flow) : undefined;
            if (disposed || !add || !cli || add.phase !== "idle" || !scopeAllowed(add.to, add.flow))
                return;
            if (add.destination.kind === "new" && add.destination.name.trim() === "") return;
            signInTimerCancel();
            listenerClose();
            const mutationId = crypto.randomUUID();
            addSet({ ...addFresh(add), phase: "busy" });
            let creating = add.destination.kind === "new";
            let started: typeof signIn;
            // The browser's redirect is listened for before the sign-in starts, on
            // the port it then names; with no port free, a device code instead.
            const loopback =
                deps.listener && store.getState().browserSignIns.has(cli) && !add.deviceChosen
                    ? loopbacks.get(cli)
                    : undefined;
            void signInCancelling
                .then(() => destinationResolve(add))
                .then(async (connectionId) => {
                    creating = false;
                    if (disposed || store.getState().add === undefined) return undefined;
                    const opened = loopback
                        ? await deps.listener!.open(loopback.ports, loopback.path).catch(() => null)
                        : null;
                    if (disposed || store.getState().add === undefined) {
                        if (opened) deps.listener!.close(opened.id);
                        return undefined;
                    }
                    if (opened) listening = { id: opened.id, armed: false };
                    started = {
                        cli,
                        mutationId,
                        connectionId,
                        label: add.label.trim(),
                        ...(opened ? { listenerId: opened.id } : {}),
                        ...(options?.browserOpen ? { browserOpen: options.browserOpen } : {}),
                    };
                    signIn = started;
                    const target: HappyAgentCloudTarget =
                        connectionId === "private"
                            ? { scope: "private" }
                            : { providerId: connectionId };
                    return deps.api.signInStart(cli, target, mutationId, opened?.port);
                })
                .then(
                    (operation) => {
                        if (!disposed && started && signIn === started)
                            signInSettle(cli, operation ?? null);
                    },
                    (error: unknown) => {
                        if (disposed) return;
                        if (creating) {
                            addFailed(t().desktop.cloudProviders.createFailed, error);
                            return;
                        }
                        if (signIn !== started) return;
                        signIn = undefined;
                        listenerClose();
                        addFailed(t().desktop.cloudProviders.signInFailed, error);
                    },
                );
        },
        signInCodeSubmit(code) {
            const add = store.getState().add;
            const started = signIn;
            if (disposed || !add || !started || add.phase !== "waiting" || code.trim() === "")
                return;
            signInTimerCancel();
            const { error: _cleared, ...rest } = add;
            addSet({ ...rest, phase: "busy" });
            void deps.api.signInCodeSubmit(started.cli, code.trim(), started.mutationId).then(
                (operation) => {
                    if (!disposed && signIn === started) signInSettle(started.cli, operation);
                },
                (error: unknown) => {
                    if (disposed || signIn !== started) return;
                    addUpdate({
                        phase: "waiting",
                        error: {
                            title: t().desktop.cloudProviders.signInFailed,
                            message: happyAgentUserError(error).message,
                        },
                    });
                    signInPoll(started.cli);
                },
            );
        },
        signInCallbackSubmit(url) {
            const add = store.getState().add;
            const started = signIn;
            const pasted = url.trim();
            if (
                disposed ||
                !add ||
                !started ||
                add.phase !== "waiting" ||
                add.signIn?.method !== "browser" ||
                pasted === ""
            )
                return;
            // The redirect is now the person's to send: the listener no longer waits for it.
            listenerClose();
            signInCallbackForward(started, pasted);
        },
        signInDeviceChoose() {
            const add = store.getState().add;
            if (disposed || !add || add.deviceChosen || add.flow.kind !== "chatgpt") return;
            signInAbandon();
            addSet({ ...addFresh(add), deviceChosen: true });
        },
        credentialEnabledUpdate(connectionId, credentialId, enabled) {
            change(credentialId, () =>
                deps.api.credentialEnabledUpdate(connectionId, credentialId, enabled),
            );
        },
        credentialRemove(connectionId, credentialId) {
            const action = store.getState().detail?.action;
            if (
                store.getState().detail?.connectionId === connectionId &&
                action?.kind === "remove" &&
                action.credentialId === credentialId
            ) {
                detailRun(
                    [() => deps.api.credentialRemove(connectionId, credentialId)],
                    () => t().desktop.cloudProviders.notRemoved,
                );
                return;
            }
            change(credentialId, () => deps.api.credentialRemove(connectionId, credentialId));
        },
        credentialOrderUpdate(connectionId, credentialIds) {
            const current = store.getState();
            const connection = current.connections.find((entry) => entry.id === connectionId);
            if (disposed || !current.credentialOrder || !connection?.credentials) return;
            const listed = connection.credentials;
            const ordered = [
                ...credentialIds.flatMap((id) => listed.filter((entry) => entry.id === id)),
                ...listed.filter((entry) => !credentialIds.includes(entry.id)),
            ];
            // A read already out lists the old order: only one sent after this lands.
            generation += 1;
            const { saveError: _cleared, ...rest } = current;
            store.setState(
                {
                    ...rest,
                    connections: current.connections.map((entry) =>
                        entry === connection ? { ...connection, credentials: ordered } : entry,
                    ),
                },
                true,
            );
            void deps.api.credentialOrderSave(connectionId, credentialIds).then(
                () => listRead(),
                (error: unknown) => {
                    if (disposed) return;
                    store.setState({ saveError: happyAgentUserError(error) }, false);
                    listRead();
                },
            );
        },
        credentialMove(connectionId, credentialId, toConnectionId) {
            const current = store.getState();
            if (disposed || !current.credentialMove || connectionId === toConnectionId) return;
            const source = current.connections.find((entry) => entry.id === connectionId);
            const moved = source?.credentials?.find((entry) => entry.id === credentialId);
            if (!source || !moved) return;
            const target = current.connections.find((entry) => entry.id === toConnectionId);
            if (moved.vendor === "grok-subscription" && target?.scope !== "private") return;
            const landing = target?.credentials?.filter((entry) => entry.id !== credentialId);
            /** The connection with the credential taken out, or put in where it lands. */
            const moveIn = (connection: HappyAgentCloudConnection): HappyAgentCloudConnection => {
                if (connection === source)
                    return {
                        ...connection,
                        credentialCount: Math.max(0, connection.credentialCount - 1),
                        credentials: source.credentials!.filter((entry) => entry !== moved),
                    };
                if (connection === target && landing) {
                    const credentials = [...landing, moved];
                    return {
                        ...connection,
                        credentialCount: connection.credentialCount + 1,
                        credentials,
                    };
                }
                return connection;
            };
            // A read already out lists it where it was: only one sent after this lands.
            generation += 1;
            const { saveError: _cleared, ...rest } = current;
            store.setState(
                {
                    ...rest,
                    connections: current.connections.map(moveIn),
                },
                true,
            );
            void deps.api.credentialMove(connectionId, credentialId, toConnectionId).then(
                () => listRead(),
                (error: unknown) => {
                    if (disposed) return;
                    store.setState({ saveError: happyAgentUserError(error) }, false);
                    listRead();
                },
            );
        },
        detailOpen(connectionId) {
            const { connections, detail, add } = store.getState();
            const listed = connections.some((connection) => connection.id === connectionId);
            if (disposed || !listed || detail?.phase === "busy") return;
            if (add?.anchor) actions.addClose();
            detailSet({ connectionId, phase: "idle" });
        },
        detailClose() {
            const detail = store.getState().detail;
            if (disposed || !detail || detail.phase === "busy") return;
            if (store.getState().add?.anchor) actions.addClose();
            detailSet(undefined);
        },
        connectionRenameOpen() {
            detailActionOpen({ kind: "name" });
        },
        credentialRenameOpen(credentialId) {
            detailActionOpen({ kind: "label", credentialId });
        },
        credentialReplaceOpen(credentialId) {
            const credential = detailConnection()?.credentials?.find(
                (entry) => entry.id === credentialId,
            );
            if (credential && happyAgentCloudCredentialReplaceable(credential))
                detailActionOpen({ kind: "secret", credentialId });
        },
        credentialRemoveOpen(credentialId) {
            detailActionOpen({ kind: "remove", credentialId });
        },
        detailActionCancel() {
            const detail = store.getState().detail;
            if (disposed || !detail || detail.phase === "busy" || !detail.action) return;
            detailSet({ connectionId: detail.connectionId, phase: "idle" });
        },
        connectionNameSave(name) {
            const detail = store.getState().detail;
            const connection = detailConnection();
            if (detail?.action?.kind !== "name" || !connection) return;
            const trimmed = name.trim();
            detailRun(
                trimmed === "" || trimmed === connection.name
                    ? []
                    : [() => deps.api.connectionRename(connection.id, trimmed)],
                () => t().desktop.cloudProviders.notRenamed,
            );
        },
        credentialLabelSave(label) {
            const connection = detailConnection();
            const credential = detailCredential("label");
            if (!connection || !credential) return;
            const trimmed = label.trim();
            detailRun(
                trimmed === "" || trimmed === credential.label
                    ? []
                    : [() => deps.api.credentialLabelUpdate(connection.id, credential.id, trimmed)],
                () => t().desktop.cloudProviders.notRenamed,
            );
        },
        credentialSecretSave(secret) {
            const connection = detailConnection();
            const credential = detailCredential("secret");
            const typed = secret.trim();
            if (!connection || !credential || typed === "") return;
            if (!happyAgentCloudCredentialReplaceable(credential)) return;
            // A key on an endpoint of its own is replaced in place, so its headers, whose
            // values never come back, stay with it.
            if (credential.baseUrl !== undefined) {
                detailRun(
                    [
                        () =>
                            deps.api.credentialConnectionUpdate(connection.id, credential.id, {
                                secret: typed,
                            }),
                    ],
                    () => t().desktop.cloudProviders.notReplaced,
                );
                return;
            }
            let same = false;
            detailRun(
                [
                    async () => {
                        // The new key keeps the old one's name and settings: whether it is on, and when it is used.
                        const added = await deps.api.credentialAdd(connection.id, {
                            vendor: credential.vendor,
                            kind: credential.kind,
                            secret: typed,
                            label: credential.label,
                            enabled: credential.enabled,
                            ...(credential.usage === undefined ? {} : { usage: credential.usage }),
                        });
                        // The same key typed again is this credential: keep it. A duplicate of
                        // another one, such as a retry after a failed remove, still replaces it;
                        // where the server doesn't say which, the old key is kept, never lost.
                        same =
                            added.duplicate &&
                            (added.credentialId === undefined ||
                                added.credentialId === credential.id);
                    },
                    () =>
                        same
                            ? Promise.resolve()
                            : deps.api.credentialRemove(connection.id, credential.id),
                ],
                (saved) =>
                    saved > 0
                        ? t().desktop.cloudProviders.partlyReplaced
                        : t().desktop.cloudProviders.notReplaced,
            );
        },
        credentialConnectionOpen(credentialId) {
            const credential = detailConnection()?.credentials?.find(
                (entry) => entry.id === credentialId,
            );
            if (
                store.getState().endpoints &&
                credential &&
                happyAgentCloudCredentialEndpointVendor(credential) !== undefined
            )
                detailActionOpen({ kind: "connection", credentialId });
        },
        credentialConnectionSave(change) {
            const connection = detailConnection();
            const credential = detailCredential("connection");
            if (!connection || !credential) return;
            const baseUrl = change.baseUrl.trim();
            const secret = change.secret?.trim() ?? "";
            const before: HappyAgentCloudCredentialAuth = credential.auth ?? "default";
            // Back to the vendor's own API: the server drops its auth and headers itself.
            const auth: HappyAgentCloudCredentialAuth = baseUrl === "" ? "default" : change.auth;
            const headers =
                baseUrl === "" ? undefined : change.headers && headersClean(change.headers);
            if (headers === null) return;
            // A token that took no key needs one to sign with.
            if (before === "none" && auth !== "none" && secret === "") return;
            // Left out when it stays, or where this server or key takes none.
            const supportsImages =
                baseUrl !== "" &&
                store.getState().endpointImages &&
                credential.vendor === "openai" &&
                change.supportsImages !== undefined &&
                change.supportsImages !== (credential.supportsImages === true)
                    ? change.supportsImages
                    : undefined;
            const same =
                baseUrl === (credential.baseUrl ?? "") &&
                auth === before &&
                headers === undefined &&
                secret === "";
            detailRun(
                same && supportsImages === undefined
                    ? []
                    : [
                          () =>
                              deps.api.credentialConnectionUpdate(
                                  connection.id,
                                  credential.id,
                                  baseUrl === ""
                                      ? { baseUrl: null, ...(secret === "" ? {} : { secret }) }
                                      : {
                                            // Sent alone it checks nothing: the key goes where it went.
                                            ...(same
                                                ? {}
                                                : {
                                                      baseUrl,
                                                      auth,
                                                      ...(headers === undefined ? {} : { headers }),
                                                      ...(secret === "" || auth === "none"
                                                          ? {}
                                                          : { secret }),
                                                  }),
                                            ...(supportsImages === undefined
                                                ? {}
                                                : { supportsImages }),
                                        },
                              ),
                      ],
                () => t().desktop.cloudProviders.connectionNotChanged,
            );
        },
        signInApart() {
            apart ??= happyAgentCloudProvidersStoreCreate({
                api: deps.api,
                ...(deps.sync ? { sync: deps.sync } : {}),
                ...(deps.listener ? { listener: deps.listener } : {}),
            });
            if (disposed) apart[Symbol.dispose]();
            return apart;
        },
        [Symbol.dispose]() {
            apart?.[Symbol.dispose]();
            if (disposed) return;
            signInAbandon();
            disposed = true;
            clearTimeout(elsewhereTimer);
            retriesReset();
            follow?.abort();
            follow = undefined;
        },
    };
    return actions;
}

const INERT_SNAPSHOT: HappyAgentCloudProvidersSnapshot = {
    loading: false,
    pluginProviders: [],
    pluginEditor: undefined,
    connections: [],
    privateAllowed: false,
    teamAllowed: false,
    signIns: NO_SIGN_INS,
    browserSignIns: NO_SIGN_INS,
    setupToken: false,
    endpoints: false,
    endpointImages: false,
    credentialOrder: false,
    credentialMove: false,
    geminiApiKey: false,
    members: NO_MEMBERS,
    credentialsSaving: NO_SAVING,
};

/** Where there is no Happy Cloud: it lists nothing and never changes. */
export const happyAgentCloudProvidersStoreNoop: HappyAgentCloudProvidersStore = {
    pluginProviderOpen: () => undefined,
    pluginProviderClose: () => undefined,
    pluginModelUpdate: () => undefined,
    pluginProviderSave: () => undefined,
    pluginProviderRemove: () => undefined,
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    connectionsSubscribe: () => () => undefined,
    credentialHealthRefresh: () => undefined,
    addOpen: () => undefined,
    credentialAddOpen: () => undefined,
    credentialReauthStart: () => undefined,
    addFlowSelect: () => undefined,
    addClose: () => undefined,
    addScopeUpdate: () => undefined,
    addLabelUpdate: () => undefined,
    addEndpointUpdate: () => undefined,
    addAuthUpdate: () => undefined,
    addHeadersUpdate: () => undefined,
    addSupportsImagesUpdate: () => undefined,
    addDestinationSelect: () => undefined,
    addDestinationNewSelect: () => undefined,
    addDestinationNameUpdate: () => undefined,
    apiKeySubmit: () => undefined,
    awsKeysSubmit: () => undefined,
    setupTokenSubmit: () => undefined,
    signInStart: () => undefined,
    signInCodeSubmit: () => undefined,
    signInCallbackSubmit: () => undefined,
    signInDeviceChoose: () => undefined,
    credentialEnabledUpdate: () => undefined,
    credentialRemove: () => undefined,
    credentialOrderUpdate: () => undefined,
    credentialMove: () => undefined,
    detailOpen: () => undefined,
    detailClose: () => undefined,
    connectionRenameOpen: () => undefined,
    credentialRenameOpen: () => undefined,
    credentialReplaceOpen: () => undefined,
    credentialRemoveOpen: () => undefined,
    detailActionCancel: () => undefined,
    connectionNameSave: () => undefined,
    credentialLabelSave: () => undefined,
    credentialSecretSave: () => undefined,
    credentialConnectionOpen: () => undefined,
    credentialConnectionSave: () => undefined,
    signInApart: () => happyAgentCloudProvidersStoreNoop,
    [Symbol.dispose]: () => undefined,
};
