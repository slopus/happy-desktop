import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { t } from "happy-desktop-i18n";
import { happyAgentGithubCliCreate, type HappyAgentGithubCliStore } from "./happyAgentGithubCli.js";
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
    /** Its computer access sheet says that git sign-ins are looked for, not only AI accounts. */
    readonly gitAccess?: true;
    /** Agents can work on this computer once it is connected. */
    readonly works: boolean;
    /** This version of Windows certainly has no sandbox, known before it connects. */
    readonly withoutSandbox?: true;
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
    /** Agents can work on this computer once it is connected; not from an older shell on Windows. */
    readonly works: boolean;
    /** This version of Windows certainly has no sandbox, known before it connects. */
    readonly withoutSandbox?: true;
    /** What this computer holds for AI, which onboarding and Settings offer to import. */
    readonly discovery: HappyAgentInferenceDiscoveryStore;
    /** The GitHub CLI's sign-in here, which the onboarding chat's code card offers. */
    readonly githubCli: HappyAgentGithubCliStore;
    /**
     * Whether the chat's message `id`, which brings the AI or the code card,
     * still waits for that card's own look at this computer, so that the card
     * is right as it comes. It waits only where the look can run now, and
     * `CARD_LOOK_MS` at most.
     */
    cardWaits(id: string, card: HappyAgentThisComputerCard): boolean;
    /** Runs that look, for the message that waits for it. */
    cardLook(id: string, card: HappyAgentThisComputerCard): void;
    get(): HappyAgentThisComputerSnapshot;
    subscribe(listener: () => void): () => void;
    /** Sets this computer up, or again after the server removed it. */
    thisComputerConnect(): void;
}

/** The cards of the onboarding chat that show what is on this computer. */
export type HappyAgentThisComputerCard = "inference" | "plugins";

/** How long a card waits for its look: longer, and the wait is worse than what changes in it. */
const CARD_LOOK_MS = 3_000;

export interface HappyAgentThisComputerOwner extends HappyAgentThisComputerStore {
    [Symbol.dispose](): void;
}

/**
 * The ID this computer has on the server while it is one of the reader's
 * computers there, joined and connected or reconnecting; undefined otherwise.
 * An agent whose compute names this ID runs its commands here.
 */
export function happyAgentThisComputerIdOf(state: HappyAgentThisComputerState): string | undefined {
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
    const githubCli = happyAgentGithubCliCreate({
        request: deps.request,
        allowed: deps.host.gitAccess === true,
        unreachable: () => t().desktop.inferenceDiscovery.runOffline,
        accessNeeded: () => t().onboarding.chatStepMore.quickStartAccess,
    });
    /** The messages whose look runs, each with what ends it, and those that wait no more. */
    const looks = new Map<string, () => void>();
    const shown = new Set<string>();
    /** The card's look can still tell something it doesn't know yet. */
    const lookOpen = (card: HappyAgentThisComputerCard): boolean => {
        if (snapshot.state.kind !== "connected") return false;
        if (card === "plugins") {
            const { state } = githubCli.get();
            return state === "unknown" || state === "looking";
        }
        const { status, error } = discovery.get();
        return (
            error === undefined &&
            (status === "unknown" ||
                status === "none" ||
                status === "waiting" ||
                status === "running")
        );
    };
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
        const id = happyAgentThisComputerIdOf(next.state);
        discovery.computerUpdate(id);
        githubCli.computerUpdate(next.state.kind === "connected" ? id : undefined);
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
        works: deps.host.works,
        ...(deps.host.withoutSandbox ? { withoutSandbox: true as const } : {}),
        discovery,
        githubCli,
        cardWaits: (id, card) => !disposed && !shown.has(id) && lookOpen(card),
        cardLook(id, card) {
            if (disposed || looks.has(id) || shown.has(id)) return;
            const look = card === "inference" ? discovery : githubCli;
            const step = () => {
                if (!lookOpen(card)) end();
                else if (card === "inference") discovery.searchOnce();
                else githubCli.lookOnce();
            };
            const end = () => {
                looks.get(id)?.();
                looks.delete(id);
                shown.add(id);
                for (const listener of listeners) listener();
            };
            const timer = setTimeout(end, CARD_LOOK_MS);
            const release = look.subscribe(step);
            looks.set(id, () => {
                clearTimeout(timer);
                release();
            });
            step();
        },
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
            for (const release of looks.values()) release();
            looks.clear();
            discovery[Symbol.dispose]();
            githubCli[Symbol.dispose]();
        },
    };
}
