import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentInferenceDiscoveryCreate,
    type HappyAgentInferenceDiscoveryStore,
} from "./happyAgentInferenceDiscovery.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import {
    happyAgentPrivateInferenceCreate,
    type HappyAgentPrivateInferenceStore,
} from "./happyAgentPrivateInference.js";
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
    /** The account on this computer the runner works as, when the shell says. */
    readonly user?: string;
}

/**
 * The desktop shell's runner, for one Happy Cloud server. The shell holds
 * the reader's sign-in and gets each connect token itself; this side only asks.
 */
export interface HappyAgentThisComputerHost {
    get(): HappyAgentThisComputerHostSnapshot;
    subscribe(listener: () => void): () => void;
    /** Sets this computer up for the server; rejects with a displayable `UserError`. */
    connect(): Promise<void>;
}

export interface HappyAgentThisComputerSnapshot {
    readonly state: HappyAgentThisComputerState;
    /**
     * The account on this computer the runner works as: agents' commands run
     * as it and can read and change its files.
     */
    readonly user?: string;
    /** Setup was asked for and has not finished. */
    readonly pending: boolean;
    /** Why the last setup failed. */
    readonly error?: string;
}

/**
 * This computer as one of the reader's own on a Happy Cloud server, through
 * the desktop shell's runner, with what the server found on it to use for
 * AI. Onboarding and Settings share it, one per connection.
 */
export interface HappyAgentThisComputerStore {
    /** A deliberate search from Settings. */
    readonly discovery: HappyAgentInferenceDiscoveryStore;
    /** Onboarding may only look at Happy Agent connections, privately. */
    readonly happyAgentImports: HappyAgentInferenceDiscoveryStore;
    readonly privateInference: HappyAgentPrivateInferenceStore;
    get(): HappyAgentThisComputerSnapshot;
    subscribe(listener: () => void): () => void;
    /** Sets this computer up, or again after the server removed it. */
    thisComputerConnect(): void;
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
    const happyAgentImports = happyAgentInferenceDiscoveryCreate({
        request: deps.request,
        ...(deps.sync ? { sync: deps.sync } : {}),
        happyAgentOnly: true,
    });
    const privateInference = happyAgentPrivateInferenceCreate({
        request: deps.request,
        ...(deps.sync ? { sync: deps.sync } : {}),
        accountsRequested: happyAgentImports.searchEnsure,
    });
    const listeners = new Set<() => void>();
    let disposed = false;
    let hostUnsubscribe: (() => void) | undefined;
    let connecting = false;
    let error: string | undefined;

    const derive = (): HappyAgentThisComputerSnapshot => {
        const host = deps.host.get();
        return {
            state: host.state,
            ...(host.user ? { user: host.user } : {}),
            pending: connecting,
            ...(error === undefined ? {} : { error }),
        };
    };
    let snapshot = derive();

    const publish = (): void => {
        const next = derive();
        discovery.computerUpdate(computerIdOf(next.state));
        happyAgentImports.computerUpdate(computerIdOf(next.state));
        privateInference.computerUpdate(computerIdOf(next.state), next.state.kind === "connected");
        if (
            next.state === snapshot.state &&
            next.user === snapshot.user &&
            next.pending === snapshot.pending &&
            next.error === snapshot.error
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    return {
        discovery,
        happyAgentImports,
        privateInference,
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
            deps.host.connect().then(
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
        [Symbol.dispose]() {
            disposed = true;
            hostUnsubscribe?.();
            hostUnsubscribe = undefined;
            listeners.clear();
            discovery[Symbol.dispose]();
            happyAgentImports[Symbol.dispose]();
            privateInference[Symbol.dispose]();
        },
    };
}
