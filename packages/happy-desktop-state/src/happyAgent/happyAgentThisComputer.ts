import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentInferenceDiscoveryCreate,
    type HappyAgentInferenceDiscoveryStore,
} from "./happyAgentInferenceDiscovery.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/**
 * Where this computer stands with one Happy Cloud server, as the desktop
 * shell's own runner says: it is one of the reader's private computers there
 * once it joined.
 */
export type HappyAgentThisComputerState =
    /** Not set up for this server. */
    | { readonly kind: "none" }
    /** The runner is being downloaded and checked; `progress` from 0 to 1 when its size is known. */
    | { readonly kind: "installing"; readonly progress: number | null }
    | { readonly kind: "starting" }
    /** Joining the server. */
    | { readonly kind: "joining" }
    /** Joined, and dialing the server; `detail` says why the last try failed. */
    | { readonly kind: "connecting"; readonly computerId: string; readonly detail?: string }
    | { readonly kind: "connected"; readonly computerId: string }
    /** The server removed it: it can be set up again. */
    | { readonly kind: "revoked"; readonly computerId: string }
    | { readonly kind: "failed"; readonly error: string };

/** What the shell says of this computer for one server. */
export interface HappyAgentThisComputerHostSnapshot {
    readonly state: HappyAgentThisComputerState;
    /** The reader's consent to this server looking for AI sign-ins here, once linked. */
    readonly credentialDiscovery: boolean | undefined;
}

/**
 * The desktop shell's runner, for one Happy Cloud server. The shell holds
 * the reader's sign-in and mints the join token itself; this side only asks.
 */
export interface HappyAgentThisComputerHost {
    get(): HappyAgentThisComputerHostSnapshot;
    subscribe(listener: () => void): () => void;
    /** Sets this computer up for the server; rejects with a displayable `UserError`. */
    connect(options: { readonly credentialDiscovery: boolean }): Promise<void>;
    /** Changes the consent on the runner and the server; rejects with a displayable `UserError`. */
    credentialDiscoveryUpdate(value: boolean): Promise<void>;
}

export interface HappyAgentThisComputerSnapshot {
    readonly state: HappyAgentThisComputerState;
    /**
     * Whether the server may look for AI sign-ins on this computer: the
     * reader's choice before setup, the runner's after it.
     */
    readonly credentialDiscovery: boolean;
    /** Setup or a consent change was asked for and has not finished. */
    readonly pending: boolean;
    /** Why the last setup or consent change failed. */
    readonly error?: string;
}

/**
 * This computer as one of the reader's own on a Happy Cloud server, through
 * the desktop shell's runner, with what the server found on it to use for
 * AI. Onboarding and Settings share it, one per connection.
 */
export interface HappyAgentThisComputerStore {
    /** The server's search of this computer for AI sign-ins. */
    readonly discovery: HappyAgentInferenceDiscoveryStore;
    get(): HappyAgentThisComputerSnapshot;
    subscribe(listener: () => void): () => void;
    /** Sets this computer up, or again after the server removed it. */
    thisComputerConnect(): void;
    credentialDiscoveryUpdate(value: boolean): void;
}

export interface HappyAgentThisComputerOwner extends HappyAgentThisComputerStore {
    [Symbol.dispose](): void;
}

function computerIdOf(state: HappyAgentThisComputerState): string | undefined {
    return state.kind === "connecting" || state.kind === "connected" ? state.computerId : undefined;
}

export function happyAgentThisComputerCreate(deps: {
    readonly host: HappyAgentThisComputerHost;
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
}): HappyAgentThisComputerOwner {
    const discovery = happyAgentInferenceDiscoveryCreate({
        request: deps.request,
        ...(deps.sync ? { sync: deps.sync } : {}),
    });
    const listeners = new Set<() => void>();
    let disposed = false;
    let hostUnsubscribe: (() => void) | undefined;
    /** The reader's choice before the runner holds one. */
    let chosen = true;
    /** A consent change on its way, shown until the runner says. */
    let consentPending: boolean | undefined;
    let connecting = false;
    let error: string | undefined;

    const derive = (): HappyAgentThisComputerSnapshot => {
        const host = deps.host.get();
        return {
            state: host.state,
            credentialDiscovery: consentPending ?? host.credentialDiscovery ?? chosen,
            pending: connecting || consentPending !== undefined,
            ...(error === undefined ? {} : { error }),
        };
    };
    let snapshot = derive();

    const publish = (): void => {
        const next = derive();
        discovery.computerUpdate(computerIdOf(next.state));
        if (
            next.state === snapshot.state &&
            next.credentialDiscovery === snapshot.credentialDiscovery &&
            next.pending === snapshot.pending &&
            next.error === snapshot.error
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    return {
        discovery,
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            hostUnsubscribe ??= deps.host.subscribe(publish);
            publish();
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) {
                    hostUnsubscribe?.();
                    hostUnsubscribe = undefined;
                }
            };
        },
        thisComputerConnect() {
            const kind = snapshot.state.kind;
            if (
                disposed ||
                connecting ||
                (kind !== "none" && kind !== "revoked" && kind !== "failed")
            )
                return;
            connecting = true;
            error = undefined;
            publish();
            deps.host.connect({ credentialDiscovery: snapshot.credentialDiscovery }).then(
                () => {
                    connecting = false;
                    if (!disposed) publish();
                },
                (failure: unknown) => {
                    connecting = false;
                    error = happyAgentUserError(failure).message;
                    if (!disposed) publish();
                },
            );
        },
        credentialDiscoveryUpdate(value) {
            if (disposed || value === snapshot.credentialDiscovery) return;
            if (deps.host.get().credentialDiscovery === undefined) {
                chosen = value;
                publish();
                return;
            }
            consentPending = value;
            error = undefined;
            publish();
            deps.host.credentialDiscoveryUpdate(value).then(
                () => {
                    consentPending = undefined;
                    if (disposed) return;
                    publish();
                    discovery.discoveryChanged();
                },
                (failure: unknown) => {
                    consentPending = undefined;
                    error = happyAgentUserError(failure).message;
                    if (!disposed) publish();
                },
            );
        },
        [Symbol.dispose]() {
            disposed = true;
            hostUnsubscribe?.();
            hostUnsubscribe = undefined;
            listeners.clear();
            discovery[Symbol.dispose]();
        },
    };
}
