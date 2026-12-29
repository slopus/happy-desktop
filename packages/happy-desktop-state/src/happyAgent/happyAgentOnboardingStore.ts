import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    plan,
    start as initialFlow,
    step,
    type OnboardingEvent,
} from "./happyAgentOnboardingFlow.js";
import type { HappyAgentMobileConnectorStore } from "./happyAgentMobileConnectorStore.js";
import {
    happyMobileOnboardingStoreCreate,
    type HappyMobileOnboardingStore,
} from "../onboarding/happyMobileOnboardingStore.js";
import {
    happyAgentOnboardingComputerCreate,
    type HappyAgentOnboardingComputerStore,
} from "./happyAgentOnboardingComputer.js";
import type { HappyAgentThisComputerStore } from "./happyAgentThisComputer.js";
import {
    happyAgentPhonePairingStoreCreate,
    type HappyAgentPhonePairingHost,
    type HappyAgentPhonePairingStore,
} from "./happyAgentPhonePairing.js";
import {
    happyAgentOnboardingGateStance,
    happyAgentOnboardingGateStands,
    happyAgentOnboardingGatesComputerFirst,
    happyAgentOnboardingGatesRead,
    happyAgentOnboardingChiefStarted,
    happyAgentOnboardingCompletion,
    happyAgentOnboardingSummaryRead,
    type HappyAgentOnboardingDesktopHandoff,
    type HappyAgentOnboardingFlow,
    type HappyAgentOnboardingGate,
    type HappyAgentOnboardingLanding,
} from "./happyAgentOnboardingGates.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import {
    happyAgentPromotionStoreCreate,
    type HappyAgentPromotionStore,
} from "./happyAgentPromotionStore.js";
import { HAPPY_AGENT_PROVIDER_SIGN_IN_EVENT } from "./happyAgentProviderSignIn.js";
import { HAPPY_AGENT_PLUGIN_GITHUB, type HappyAgentPluginJob } from "./happyAgentPluginJobs.js";
import {
    HappyAgentPluginFieldsError,
    type HappyAgentPluginConnectTarget,
    type HappyAgentPluginsStore,
} from "./happyAgentPluginsStore.js";
import { UserError } from "../types.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";
import {
    happyCloudOnboardingChatStoreCreate,
    type HappyCloudOnboardingChatActivity,
    type HappyCloudOnboardingChatStore,
} from "../happyCloudFlow/happyCloudOnboardingChatStore.js";
import type { HappyCloudOnboardingChatHost } from "../happyCloudFlow/happyCloudOnboardingChatApi.js";
import { happyCloudOnboardingChatServerHostCreate } from "../happyCloudFlow/happyCloudOnboardingChatServerHost.js";
import { happyCloudOnboardingChatCards } from "../happyCloudFlow/happyCloudOnboardingChatSteps.js";
import { t } from "happy-desktop-i18n";

/**
 * What the setup screens say about a failed read. A Happy Cloud server that
 * refuses a member with no saved profile is answered by the profile step
 * itself, so its refusal is no error to show beside it.
 */
function onboardingErrorOf(error: unknown): string | undefined {
    for (let current = error; current instanceof Error; current = current.cause)
        if (current instanceof HappyAgentApiError && current.code === "profile_required")
            return undefined;
    return error instanceof Error ? error.message : String(error);
}

/** Happy Cloud's Chief of Staff: `done` once its name is confirmed in its chat. */
export interface HappyAgentOnboardingChiefOfStaff {
    readonly done: boolean;
    readonly name: string | null;
    readonly botId: string | null;
    /**
     * Whether the reader's Chief of Staff has been sent its first prompt.
     * Absent from a server that predates the intro page, which starts it itself.
     */
    readonly started?: boolean;
}

/**
 * The last page of onboarding: who the reader's Chief of Staff is. It stands
 * once their onboarding is finished and until its first prompt is sent, which
 * its one button does before opening the conversation.
 */
export interface HappyAgentOnboardingChiefIntro {
    /** The name the reader's Chief of Staff was given; absent while the server states none. */
    readonly name?: string;
    /** Start was pressed: the prompt is being sent, then the conversation opened. */
    readonly starting: boolean;
    /** Why the last Start failed; pressing it again tries again. */
    readonly error?: string;
}

/**
 * Whether a provider can answer a turn. `readyNow` also counts cooldowns and
 * rate limits, which `done` and `signedIn` leave out.
 */
export interface HappyAgentOnboardingProviders {
    readonly done: boolean;
    readonly signedIn: readonly string[];
    readonly readyNow: boolean;
}

export interface HappyAgentOnboardingState {
    readonly completed: boolean;
    readonly desktopHandoff?: HappyAgentOnboardingDesktopHandoff;
    readonly steps: {
        readonly profile: { readonly done: boolean };
        readonly project: { readonly done: boolean };
        readonly providers: { readonly done: boolean; readonly signedIn: readonly string[] };
        /** Present on a Happy Cloud server. */
        readonly chiefOfStaff?: HappyAgentOnboardingChiefOfStaff;
    };
    /**
     * The server's onboarding chat, for the person who created the server:
     * `open` shows the chat instead of the steps, until it is `completed`.
     * Absent or null where there is none, the reader is not its creator, or
     * it cannot be read now.
     */
    readonly chat?: { readonly status: "open" | "completed" } | null;
    /** Whether Happy Cloud has recorded the reader's own onboarding as finished. */
    readonly person?: { readonly finished: boolean };
    /**
     * Happy Cloud's server-wide setup: complete once the Chief of Staff is named.
     * Absent on a Happy Agent, where `completed` is the whole answer.
     */
    readonly server?: {
        readonly completed: boolean;
        readonly steps: {
            readonly providers: HappyAgentOnboardingProviders;
            readonly chiefOfStaff: HappyAgentOnboardingChiefOfStaff;
        };
    };
    /**
     * Happy Cloud's setup for the reader: complete once their profile is saved.
     * Naming the Chief of Staff happens in its chat, so a member who has a
     * profile is let into the server without waiting for it.
     */
    readonly member?: {
        readonly completed: boolean;
        readonly steps: {
            readonly profile: { readonly done: boolean };
            readonly providers: HappyAgentOnboardingProviders;
        };
    };
}

/** Invites sent from the teammates gate in this flow. */
export interface HappyAgentOnboardingInvites {
    /** The address typed for the next invite. */
    readonly email: string;
    /** Which invite is being made. */
    readonly creating?: "email" | "link";
    /** Emails sent in this flow, newest first. */
    readonly sent: readonly {
        readonly id: string;
        readonly email: string;
        readonly delivery: "sent" | "failed";
    }[];
    /** A link invite, shown this once: the server keeps none. */
    readonly link?: string;
    /** Why the last invite was not sent, or that a link stands in for email. */
    readonly error?: string;
}

/** A plugin's sign-in form open over the plugins gate. */
export interface HappyAgentOnboardingPluginForm {
    readonly pluginId: string;
    /** The fields method being filled in; a plugin may offer more than one. */
    readonly methodId: string;
    /** What is typed, by field key. It goes nowhere but the server's setup. */
    readonly values: ReadonlyMap<string, string>;
    /** Why the server refused the last submit, and what is wrong with each field by key. */
    readonly refusal?: {
        readonly message: string;
        readonly fields: ReadonlyMap<string, string>;
    };
}

/**
 * The dialog open over the plugins gate. `github` explains the GitHub App and
 * sends the person to GitHub, with the token form a view behind it, or alone
 * where the server does not offer the App. `job` lists one job's tools, and a
 * tool's form opens in the same dialog; `rest` lists the tools no job claims.
 */
export type HappyAgentOnboardingPluginDialog =
    | {
          readonly kind: "github";
          /** GitHub's page was opened and the installation is not active yet. */
          readonly waiting: boolean;
          readonly form?: HappyAgentOnboardingPluginForm;
          /** Why sending the person to GitHub failed. */
          readonly error?: string;
      }
    | {
          readonly kind: "job";
          readonly job: Exclude<HappyAgentPluginJob, "code"> | "rest";
          readonly form?: HappyAgentOnboardingPluginForm;
          /** Why a tool signed in in the browser, or turned on, could not be. */
          readonly error?: string;
      };

export interface HappyAgentOnboardingSnapshot {
    readonly state?: HappyAgentOnboardingState;
    readonly invites: HappyAgentOnboardingInvites;
    /** The plugin the plugins gate is installing or signing in. */
    readonly pluginConnecting?: string;
    readonly pluginDialog?: HappyAgentOnboardingPluginDialog;
    /**
     * A Happy Cloud server's onboarding gates and where the reader is in them.
     * Absent where the server has no gates; the reader is let in once it has no
     * `current` gate.
     */
    readonly flow?: HappyAgentOnboardingFlow;
    /**
     * The AI connections are being read again, and the gates with them: until
     * the gates are, `flow` may be behind the connections.
     */
    readonly rechecking?: true;
    /**
     * The onboarding chat was completed here, and stands over the server
     * until the Chief of Staff's conversation is ready under it: the window
     * then cross-fades from the chat straight into it. It ends sooner where
     * starting the Chief of Staff fails, or a step is still asked for, and
     * after `CHAT_LANDING_MS` at most.
     */
    readonly chatLanding?: true;
    /** The Chief of Staff's intro, the page onboarding ends on. */
    readonly chiefIntro?: HappyAgentOnboardingChiefIntro;
    readonly covered?: boolean;
    readonly pending: boolean;
    /** Authenticated setup endpoints are ready even before protected sync starts. */
    readonly available: boolean;
    readonly error?: string;
}

/**
 * Whether this onboarding takes the window in place of the server's
 * workspace: a step of the server's setup, a required one held open, or what
 * a member still has to do. Nothing is decided before the first read.
 */
export function happyAgentOnboardingCovers(snapshot: HappyAgentOnboardingSnapshot): boolean {
    if (snapshot.covered || snapshot.chiefIntro || snapshot.chatLanding) return true;
    // The onboarding chat stands in the setup's place until it is completed.
    if (snapshot.state?.chat?.status === "open") return true;
    if (snapshot.flow) return snapshot.flow.screen !== "away";
    return (
        snapshot.state !== undefined &&
        !snapshot.state.completed &&
        snapshot.state.member?.completed !== true
    );
}

export interface HappyAgentOnboardingStore {
    readonly mobile: HappyMobileOnboardingStore;
    /** The computer gate's dialogs, its setup command and "Connect this Mac". */
    readonly computer: HappyAgentOnboardingComputerStore;
    /**
     * The card bonus the payment method step offers, read each time the step
     * comes on screen. Absent off Happy Cloud.
     */
    readonly cardBonus?: HappyAgentPromotionStore;
    /**
     * Signing a phone in to this Happy Cloud server from the phone step, where
     * the desktop shell can. Absent elsewhere: the step says how to sign in there.
     */
    readonly phonePairing?: HappyAgentPhonePairingStore;
    get(): HappyAgentOnboardingSnapshot;
    subscribe(listener: () => void): () => void;
    onboardingBegin(): void;
    /**
     * The host's own setup of a solo Happy Agent has nothing left, or that is
     * no longer known. While it is owed, the Happy Agent is told its
     * onboarding is complete, again after every failure, until it says so
     * itself. Nothing is shown for it and nothing waits on it. A Happy Cloud
     * server, and a Happy Agent that answers for a team, are never told.
     */
    onboardingCompleteOwed(owed: boolean): void;
    /** The selected connection owns the window, including its setup cover. */
    onboardingShow(shown: boolean, joined?: boolean): void;
    /**
     * A step of this setup is shown as a card in the onboarding chat, or no
     * longer is. Shown as `onboardingShow` shows it, with one difference: a
     * server that sends its steps to the chat announces every change of a
     * gate, so the step is not read again on a timer while its card is there.
     * It is read on the server's events, on a reconnect and when the window
     * comes back.
     */
    onboardingChatShow(shown: boolean, gate?: string): void;
    /** Answer only a confirmed gate of this server, in the chat showing its card. */
    onboardingChatAnswer(
        chat: HappyCloudOnboardingChatStore,
        replyTo: string,
        gateId: string,
    ): void;
    /**
     * The server's onboarding chat, on its own API with this server's
     * sign-in, while the server says the reader's chat is open; made on first
     * ask, one per store. Absent off Happy Cloud and where there is none.
     */
    onboardingChat(): HappyCloudOnboardingChatStore | undefined;
    /**
     * Makes a read of the reader's onboarding chat, on whichever API, once the
     * server was told that this app connects its computer, or has nothing to
     * be told: a read is what it counts the computer step done by. Every read
     * waits on one limit, `HAPPY_AGENT_ONBOARDING_LINK_WAIT_MS` after the
     * first, or `until` where that is sooner. `signal` ends the wait.
     */
    onboardingChatRead<T>(
        read: () => Promise<T>,
        wait?: { readonly until: number; readonly signal: AbortSignal },
    ): Promise<T>;
    /**
     * The onboarding chat was completed in this window outside this store, on
     * the account's own API: the Chief of Staff's conversation opens by itself.
     */
    onboardingChatCompleted(): void;
    gateContinue(gateId: string): void;
    /**
     * Skip: leaves a step for later, whatever its requirement. An optional,
     * open step's skip is recorded by the server; any other is only passed by
     * this walk, and a step that still holds the reader back comes back once
     * none other is left. The walk moves on from it either way.
     */
    gateSkip(gateId: string): void;
    /**
     * Turn on mobile notifications: records the reader's consent on this
     * server, shared by every device they use it on. The notifications gate
     * (`gateId`) is done once it is; the phone asks for its permission the
     * next time Happy comes to the front there. Nothing is asked of this
     * computer.
     */
    notificationsConsentGrant(gateId: string): void;
    inviteEmailUpdate(value: string): void;
    /** Emails an invite to the typed address; a server without email makes a link instead. */
    inviteEmailSend(): void;
    inviteLinkCreate(): void;
    /**
     * Opens GitHub's dialog, on its token form where the server does not
     * offer the GitHub App, or one job's list of tools.
     */
    pluginDialogOpen(
        dialog:
            | { readonly kind: "github" }
            | { readonly kind: "job"; readonly job: Exclude<HappyAgentPluginJob, "code"> | "rest" },
    ): void;
    /** Closes the dialog; nothing typed is kept. The gate reads again. */
    pluginDialogClose(): void;
    /** From a form back to the view it was opened from: the job's list, or GitHub's App. */
    pluginDialogBack(): void;
    /** Opens a plugin's sign-in form in the dialog, on its first fields method. */
    pluginFormOpen(pluginId: string): void;
    /**
     * Opens a tool picked from a job's list the way it signs in: its form when
     * it has fields, the browser when it signs in only there, and a tool that
     * needs no sign-in is turned on for the team at once.
     */
    pluginToolOpen(pluginId: string, target: HappyAgentPluginConnectTarget): void;
    /** Switches the open form to another of its plugin's fields methods. */
    pluginFormMethodSelect(methodId: string): void;
    pluginFormValueUpdate(key: string, value: string): void;
    /**
     * Installs the form's plugin for the team when it is not yet, and signs
     * it in with what is typed. Done, GitHub's dialog closes and a job's
     * returns to its list; refused, the form says why.
     */
    pluginFormSubmit(): void;
    /**
     * Installs a plugin when it is not yet and sends `target` to its browser
     * sign-in; the server finishes it and the gate reads again. Sent again,
     * it opens the page again.
     */
    pluginSignInOpen(pluginId: string, target: HappyAgentPluginConnectTarget): void;
    /** Reads the gates again, as when the window comes back to the front. */
    onboardingRead(): void;
    /**
     * The list of AI connections is being read: reads the gates with it, and
     * says so (`rechecking`) until they answer, so an account just added is
     * never judged by gates read before it. It waits for no event, which a
     * stalled stream would not bring. Nothing where no AI gate stands.
     */
    connectionsRecheck(): void;
    /**
     * Sends the Chief of Staff its first prompt from the intro page, then
     * opens its conversation. Refused, the page stays and says why.
     */
    chiefStart(): void;
    [Symbol.dispose](): void;
}

/** Gates the server completes on its own, from another device or service. */
const GATE_POLL_KINDS: ReadonlySet<HappyAgentOnboardingGate["kind"]> = new Set([
    // A computer going offline is announced by nothing.
    "computer",
    "mobileApp",
    "notifications",
    "paymentMethod",
    "payment",
]);
const GATE_POLL_INTERVAL_MS = 4_000;
const HANDOFF_READY_POLL_INTERVAL_MS = 8_000;
/** An optional pairing normally finishes on the phone within seconds. */
const PAIRED_POLL_LIMIT = 15;
/** How soon an owed completion is asked again after a failure, doubling up to the longest wait. */
const COMPLETE_OWED_RETRY_MIN_MS = 2_000;
const COMPLETE_OWED_RETRY_MAX_MS = 5 * 60_000;
/** How long the intro waits for the started conversation to open before giving the window back. */
const CHIEF_OPEN_LIMIT_MS = 30_000;
/** The longest a completed onboarding chat stands over its server waiting for the Chief of Staff. */
const CHAT_LANDING_MS = 10_000;
/** How long after the first of them the chat's reads may still wait for the server to be told this app connects its computer. */
export const HAPPY_AGENT_ONBOARDING_LINK_WAIT_MS = 10_000;
/** How often telling it is tried before setup goes on without. */
const LINK_TRIES = 3;
/** How long the server may take to finish the setup its completed chat leaves open. */
const CHAT_STEPS_MS = 3_000;

/** Release the read queue even if a disconnected transport ignores cancellation. */
async function bounded<T>(
    parent: AbortSignal,
    request: (signal: AbortSignal) => Promise<T>,
    limitMs = 10_000,
): Promise<T> {
    parent.throwIfAborted();
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), limitMs);
    const signal = AbortSignal.any([parent, timeout.signal]);
    let rejectAbort!: () => void;
    const cancelled = new Promise<never>((_, reject) => {
        rejectAbort = () => reject(signal.reason);
        signal.addEventListener("abort", rejectAbort, { once: true });
    });
    try {
        return await Promise.race([request(signal), cancelled]);
    } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", rejectAbort);
    }
}

/** Remote onboarding follows the daemon's state without scanning providers or requiring a project. */
export function happyAgentOnboardingStoreCreate(
    client: HappyAgentClient,
    sync: HappyAgentSync,
    options: {
        readonly setupActive?: boolean;
        readonly mobileSkipped?: boolean;
        readonly onMobileSkip?: () => void;
        /** The local desktop pairs Happy Mobile through the guided setup. */
        readonly guidedMobileSetup?: boolean;
        /** The connection's direct connector, whose code the phone step offers. */
        readonly mobileConnector?: HappyAgentMobileConnectorStore;
        /** Happy Cloud's own routes, which skip gates and make invites. */
        readonly cloudRequest?: HappyCloudRequest;
        /**
         * This computer through the desktop shell's own runner. Where there is
         * one, the computer step comes before the AI step: setting this
         * computer up finds the AI sign-ins on it, which usually finishes both.
         */
        readonly thisComputer?: () => HappyAgentThisComputerStore | undefined;
        /**
         * Agents can work on this computer once it is connected (macOS and
         * Linux, not Windows yet): a server that supports it is told that this
         * app connects it, so its computer step waits for that instead of being
         * done once the app opens the chat.
         */
        readonly linksComputer?: boolean;
        /** The desktop shell's way to sign a phone in to this server from the phone step. */
        readonly phonePairing?: HappyAgentPhonePairingHost;
        /** The server's plugins, which the plugins gate installs. */
        readonly plugins?: () => HappyAgentPluginsStore | undefined;
        /**
         * The onboarding the server last answered, kept by the window, so the
         * first frame already shows the reader's step, or none once finished.
         */
        readonly initialState?: HappyAgentOnboardingState;
        /** The server answered a different onboarding: what the window keeps for the next start. */
        readonly onStateChange?: (state: HappyAgentOnboardingState) => void;
        /** Another sign-in took this connection's place, even if both are for the same person. */
        readonly onSessionChanged?: () => void;
        /**
         * Whether the reader created this server, here or on an earlier run
         * of this window: shown in the setup progress bar.
         */
        readonly creator?: () => boolean;
        /**
         * Setup went on in the onboarding chat, which lands in the Chief of
         * Staff's conversation by itself: its first prompt is sent without
         * the intro page.
         */
        readonly chiefStartsBySelf?: () => boolean;
        /** Route the selected connection to the server’s conversation. */
        readonly onFinished?: (
            landing: HappyAgentOnboardingLanding,
            signal: AbortSignal,
        ) => Promise<void> | void;
        /**
         * The server answered a completion with 200: the conversation it
         * lands on, if it named one, and whether that completion finished
         * the reader's onboarding (the server's `firstCompletion`, or, from a
         * server that does not say, whether it was unfinished before).
         */
        readonly onCompleted?: (completion: {
            readonly landing?: HappyAgentOnboardingLanding;
            readonly first: boolean;
        }) => void;
        /** What happened in the server's onboarding chat, on its own API. */
        readonly onChatActivity?: (activity: HappyCloudOnboardingChatActivity) => void;
    } = {},
): HappyAgentOnboardingStore {
    // A window can restart after another window changed the sign-in. A kept
    // binding identifies the old connection, but cannot authorize its steps.
    let sessionBinding = options.initialState?.desktopHandoff?.sessionBinding;
    let snapshot: HappyAgentOnboardingSnapshot = {
        available: false,
        pending: false,
        invites: { email: "", sent: [] },
        ...(options.initialState && !sessionBinding ? { state: options.initialState } : {}),
    };
    const listeners = new Set<() => void>();
    let controller: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let replaced = false;
    let signInRequired = false;
    let authorization = new AbortController();

    let setupActive = options.setupActive === true;
    let completion: AbortController | undefined;
    let completionRetry: ReturnType<typeof setTimeout> | undefined;
    let mobileUnsubscribe: (() => void) | undefined;
    /** The host finished its own setup; see `onboardingCompleteOwed`. */
    let completeOwed = false;
    let completeOwedRequest: AbortController | undefined;
    let completeOwedRetry: ReturnType<typeof setTimeout> | undefined;
    let completeOwedDelay = COMPLETE_OWED_RETRY_MIN_MS;
    const mobile = happyMobileOnboardingStoreCreate({
        client,
        sync,
        initialSkipped: options.mobileSkipped,
        guided: options.guidedMobileSetup,
        // First-run setup goes straight on once a phone is linked.
        directPairedContinues: options.guidedMobileSetup,
        onOutput: options.onMobileSkip,
        ...(options.mobileConnector ? { mobileConnector: options.mobileConnector } : {}),
    });
    const computer = happyAgentOnboardingComputerCreate({
        request: options.cloudRequest,
        thisComputer: options.thisComputer,
    });
    const cardBonus = options.cloudRequest
        ? happyAgentPromotionStoreCreate({ request: options.cloudRequest, id: "card-bonus" })
        : undefined;
    // A phone that finished signing in completes the step on the server: read it now.
    const phonePairing = options.phonePairing
        ? happyAgentPhonePairingStoreCreate(options.phonePairing, () => refresh())
        : undefined;
    /** The payment method step's status while on screen, which the card bonus was read for. */
    let cardBonusRead: string | undefined;
    /** The top-up step was on screen still open: credit landing moves it on. */
    let topUpOpen: string | undefined;
    let walk = initialFlow;
    let gatePending: string | undefined;
    let discoveryUnsubscribe: (() => void) | undefined;
    let gateError: { gate: string; message: string } | undefined;
    let gatePoll: ReturnType<typeof setTimeout> | undefined;
    let inferencePollDelay: number | undefined;
    let pairedPolls = 0;
    let coverTimer: ReturnType<typeof setTimeout> | undefined;
    let landing: AbortController | undefined;
    let handoffRetry: ReturnType<typeof setTimeout> | "ready" | undefined;
    let handoffDelay = COMPLETE_OWED_RETRY_MIN_MS;
    /** This window's completion left the Chief of Staff waiting for its intro. */
    let chiefWaiting = false;
    /** The intro's Start went through: no answer read before it brings the page back. */
    let chiefStarted = false;
    let chiefStarting: AbortController | undefined;
    let chiefError: string | undefined;
    /** One key for every attempt of Start until one goes through. */
    let chiefStartKey: string | undefined;
    // Whether the onboarding chat was completed here.
    let chatCompletedHere = false;

    function sessionChanged() {
        if (disposed || replaced) return;
        replaced = true;
        stop();
        walk = initialFlow;
        chiefWaiting = false;
        chiefStarted = false;
        chiefError = undefined;
        chiefStartKey = undefined;
        snapshot = { available: false, pending: false, invites: { email: "", sent: [] } };
        options.onSessionChanged?.();
    }
    function signInWait() {
        signInRequired = true;
        revision++;
        reading?.abort();
        authorization.abort();
        authorization = new AbortController();
        landing?.abort();
        landing = undefined;
        send({ type: "landed" });
        pollStop();
        if (handoffRetry) {
            clearTimeout(handoffRetry);
            handoffRetry = "ready";
        }
    }
    function refused(error: unknown): boolean {
        if (!(error instanceof HappyAgentApiError || error instanceof HappyCloudRequestRefusal))
            return false;
        if (error.status === 409 && error.code === "onboarding_session_changed") {
            sessionChanged();
            return true;
        }
        if (error.status !== 401 && (error.status !== 403 || error.code === "profile_required"))
            return false;
        signInWait();
        return true;
    }

    /**
     * Telling the server that this app connects its computer, once per
     * connection. `linkSettled` lets the chat's reads go: one is what a server
     * not told yet counts the computer step done by.
     */
    let link: "unasked" | "asking" | "settled" =
        options.linksComputer && options.cloudRequest && options.thisComputer
            ? "unasked"
            : "settled";
    let linkTries = 0;
    /** The server took it: a state from before says the step is done, and is not believed. */
    let linkTold = false;
    /** The next try after a failure, which nothing that comes in meanwhile hurries or drops. */
    let linkRetry: ReturnType<typeof setTimeout> | undefined;
    /** The server takes it only from someone with a profile, which reading the chat makes. */
    let linkProfile = false;
    let linkSettled = Promise.resolve();
    let linkLetGo: (() => void) | undefined;
    /** When the chat's reads stop waiting, from the first one on. */
    let linkUntil: number | undefined;
    function linkHold(): void {
        if (linkLetGo) return;
        linkSettled = new Promise((resolve) => {
            linkLetGo = resolve;
        });
    }
    function linkRelease(): void {
        linkLetGo?.();
        linkLetGo = undefined;
    }
    if (link !== "settled") linkHold();
    /** Setup that is over is never reopened by the link step. */
    function linkUnfinished(state: HappyAgentOnboardingState): boolean {
        return (
            state.chat?.status === "open" ||
            happyAgentOnboardingSummaryRead(state).finished === false
        );
    }
    /**
     * Until the server was told, it counts the computer step done by this app
     * reading the chat. That is not a computer connected: the step stands open
     * here, so nothing answers its card or passes it over meanwhile.
     */
    function linkAwaited(
        state: HappyAgentOnboardingState,
        gates: readonly HappyAgentOnboardingGate[],
    ): readonly HappyAgentOnboardingGate[] {
        if (link === "settled" || !linkUnfinished(state)) return gates;
        return gates.map((gate) =>
            gate.kind === "computer" &&
            gate.status === "done" &&
            gate.linked === false &&
            !gate.linkRequired
                ? { ...gate, status: "open" as const }
                : gate,
        );
    }
    function linkRequiredOf(state: HappyAgentOnboardingState): boolean {
        return (
            happyAgentOnboardingGatesRead(state)?.some(
                (gate) => gate.kind === "computer" && gate.linkRequired,
            ) === true
        );
    }
    /** The server was told, or cannot be: the step is as it says from now on. */
    function linkSettle(): void {
        link = "settled";
        if (!snapshot.state || walk.answer?.cached) return;
        read(snapshot.state);
        publish(snapshot);
    }
    function linkSynchronize(state: HappyAgentOnboardingState): void {
        const request = options.cloudRequest;
        if (link !== "unasked" || !request) return;
        const gate = happyAgentOnboardingGatesRead(state)?.find((gate) => gate.kind === "computer");
        if (gate?.kind !== "computer" || gate.linked === undefined || !linkUnfinished(state)) {
            // Nothing to tell now. A later answer may differ, so it is looked at again.
            linkRelease();
            return;
        }
        if (gate.linkRequired) {
            link = "settled";
            linkRelease();
            return;
        }
        if (linkRetry) return;
        if (linkProfile && !state.steps.profile.done) {
            // Still none: a read without one tells the server nothing.
            linkRelease();
            return;
        }
        linkProfile = false;
        linkHold();
        link = "asking";
        enqueue(async (signal) => {
            const current = revision;
            try {
                const answer = (await bounded(signal, (signal) =>
                    request(
                        "PUT",
                        "v0/onboarding/desktop",
                        { linksComputer: true },
                        undefined,
                        signal,
                    ),
                )) as HappyAgentOnboardingState;
                if (signal.aborted) return;
                linkTold = linkRequiredOf(answer);
                // The whole onboarding, as a read answers it. One that came in
                // meanwhile may be older: it is read again, and asked for again
                // while it still does not say so.
                if (current === revision && happyAgentOnboardingGatesRead(answer)) {
                    link = "settled";
                    receive(answer);
                    linkSettle();
                } else {
                    linkTries += 1;
                    if (linkTries >= LINK_TRIES) linkSettle();
                    refresh();
                }
            } catch (error) {
                if (signal.aborted) return;
                if (
                    error instanceof HappyCloudRequestRefusal &&
                    error.code === "profile_required" &&
                    !state.steps.profile.done
                ) {
                    linkProfile = true;
                    return;
                }
                linkTries += 1;
                // Refused, or tried enough: the step ends as it does on a server that has none of this.
                const refused = error instanceof HappyCloudRequestRefusal && error.status < 500;
                if (refused || linkTries >= LINK_TRIES) return linkSettle();
                linkRetry = setTimeout(() => {
                    linkRetry = undefined;
                    if (!signInRequired) refresh();
                }, GATE_POLL_INTERVAL_MS);
            } finally {
                // Let go with the sign-in or the window: the next read asks again.
                if (link === "asking") link = "unasked";
                if (!signal.aborted && !linkRetry) linkRelease();
            }
        });
    }

    // The server's onboarding chat, once asked for, and what the walk follows in it.
    let chat: HappyCloudOnboardingChatStore | undefined;
    let shownGate: string | undefined;
    let chatRelease: (() => void) | undefined;
    function read(state: HappyAgentOnboardingState, cached = false) {
        const listed = happyAgentOnboardingGatesRead(state);
        const gates = listed && linkAwaited(state, listed);
        const retry = handoffRetry === "ready";
        if (retry) handoffRetry = undefined;
        send({
            type: "read",
            cached,
            retry,
            gates:
                gates && options.thisComputer
                    ? happyAgentOnboardingGatesComputerFirst(gates)
                    : gates,
            ...happyAgentOnboardingSummaryRead(state),
            chatOpen: state.chat?.status === "open",
        });
        if (walk.handoff !== "submitted") {
            clearTimeout(handoffRetry);
            handoffRetry = undefined;
            handoffDelay = COMPLETE_OWED_RETRY_MIN_MS;
        }
    }
    function send(event: OnboardingEvent) {
        const next = step(walk, event);
        walk = next.flow;
        if (next.complete) void complete(next.complete);
        chatFollow();
    }
    /**
     * In the onboarding chat the agent picks which step to offer, in any
     * order, and a card has its step only while the walk is on it: the walk
     * follows the chat's newest open card, so its action is never left with
     * nothing behind it.
     */
    function chatFollow() {
        const gate =
            shownGate ??
            (chat &&
                [...happyCloudOnboardingChatCards(chat.get()).values()].find(
                    (card) => card.state === "live",
                )?.gate);
        if (gate !== undefined) walk = step(walk, { type: "offered", gate }).flow;
    }
    function flowOf(): HappyAgentOnboardingFlow | undefined {
        if (!walk.answer?.gates) return;
        const { current, ...steps } = plan(walk);
        const gate = walk.pinned === current?.id ? current : undefined;
        return {
            ...steps,
            screen:
                walk.handoff === "complete" && walk.screen.kind === "finishing"
                    ? "away"
                    : walk.screen.kind,
            offered: !!current && (!walk.later || steps.blocked),
            owners: walk.answer.owners ?? [],
            ...(gate ? { current: gate, stance: happyAgentOnboardingGateStance(gate) } : {}),
            ...(gate?.blocking &&
            step(walk, { type: "leave", gate: gate.id }).flow.pinned === gate.id
                ? { skipUnavailable: true as const }
                : {}),
            ...(!walk.handoff && options.creator?.() ? { creator: true } : {}),
            pending: gatePending,
            error: gateError?.gate === gate?.id ? gateError?.message : undefined,
        };
    }
    /**
     * The intro while the reader's Chief of Staff waits for its first prompt:
     * after this window's completion said so, or whenever a read finds the
     * reader's onboarding finished and the prompt unsent, as after a restart
     * between finishing and Start. A server that predates the intro never
     * says `started: false`, so it never shows.
     */
    function chiefIntroOf(
        state: HappyAgentOnboardingState | undefined,
    ): HappyAgentOnboardingChiefIntro | undefined {
        if (!options.cloudRequest || chiefStarted) return undefined;
        const chief = state?.steps.chiefOfStaff;
        // Started from another device, a chat completed here still opens it.
        if (chief?.started === true && !chatCompletedHere) return undefined;
        const finished = state
            ? (happyAgentOnboardingSummaryRead(state).finished ?? state.completed)
            : false;
        if (!chiefWaiting && !(chief?.started !== undefined && finished)) return undefined;
        return {
            ...(chief?.name ? { name: chief.name } : {}),
            starting: chiefStarting !== undefined,
            ...(chiefError ? { error: chiefError } : {}),
        };
    }
    // The kept onboarding draws the first frame; the server's answer replaces it.
    if (snapshot.state) {
        read(snapshot.state, true);
        const flow = flowOf();
        const chiefIntro = chiefIntroOf(snapshot.state);
        snapshot = {
            ...snapshot,
            ...(flow ? { flow } : {}),
            ...(chiefIntro ? { chiefIntro } : {}),
        };
    }
    const publish = (next: HappyAgentOnboardingSnapshot): void => {
        if (walk.covered && walk.answer && walk.screen.kind !== "landing")
            send({ type: "settled" });
        const flow = flowOf();
        const {
            flow: _previous,
            chiefIntro: _intro,
            chatLanding: _landing,
            pluginDialog,
            ...rest
        } = next;
        const chiefIntro = chiefIntroOf(next.state);
        // GitHub sent the person back connected: the dialog that sent them there is done.
        const gate = flow?.current;
        const connected =
            pluginDialog?.kind === "github" &&
            pluginDialog.waiting &&
            gate?.kind === "plugins" &&
            gate.plugins.some((entry) => entry.id === HAPPY_AGENT_PLUGIN_GITHUB && entry.active);
        // A chat completed here lands once the server reads completed: on the
        // Chief of Staff's conversation, where nothing else covers the server;
        // on the intro, where starting the Chief of Staff failed; or on a step
        // the server still asks for.
        if (chatLanding && next.state?.chat?.status === "completed") {
            const asked =
                chatStepsWaited &&
                flow?.screen === "walking" &&
                flow.current !== undefined &&
                (flow.current.blocking ||
                    (flow.current.status !== "done" && flow.current.status !== "skipped"));
            const ready =
                !walk.covered &&
                !chiefIntro &&
                (!flow || flow.screen === "away") &&
                (next.state.completed || next.state.member?.completed === true);
            if (asked || ready || chiefIntro?.error) chatLandingEnd();
        }
        snapshot = {
            ...rest,
            covered: walk.covered,
            ...(flow ? { flow } : {}),
            ...(chiefIntro ? { chiefIntro } : {}),
            ...(chatLanding ? { chatLanding: true as const } : {}),
            ...(pluginDialog && !connected ? { pluginDialog } : {}),
        };
        poll();
        for (const listener of listeners) listener();
        completeOwedSynchronize();
        if (
            chiefIntro &&
            !chiefIntro.starting &&
            !chiefIntro.error &&
            // The server refuses the first prompt until it has recorded this.
            next.state?.person?.finished !== false &&
            (chatCompletedHere ||
                options.chiefStartsBySelf?.() ||
                // As after a restart: the chat was the setup, on whichever device it ended.
                (selected && !walk.answer?.cached && next.state?.chat?.status === "completed"))
        )
            queueMicrotask(chiefStart);
        computer.gateUpdate(
            flow?.gates.find((gate) => gate.kind === "computer"),
            walk.top !== "other" && gate?.kind === "computer",
        );
        // "Use this Mac" was pressed and the server now counts it: the step moves on.
        if (
            gate?.kind === "computer" &&
            gate.status === "done" &&
            !gate.blocking &&
            flow?.screen === "walking" &&
            gatePending === undefined &&
            computer.usedTake()
        ) {
            queueMicrotask(() => gateContinue(gate.id));
        }
        // Stripe told the server the top-up landed: the step moves on, as its page says.
        const topUpStep =
            gate?.kind === "payment" &&
            !walk.answer?.cached &&
            walk.top !== "other" &&
            flow?.screen === "walking" &&
            (!flow.stance || flow.stance === "act")
                ? gate
                : undefined;
        if (
            topUpStep &&
            topUpOpen === topUpStep.id &&
            topUpStep.status === "done" &&
            !topUpStep.blocking &&
            gatePending === undefined
        ) {
            queueMicrotask(() => gateContinue(topUpStep.id));
        }
        topUpOpen = topUpStep?.status === "open" ? topUpStep.id : undefined;
        // The AI step, and the code step while the chat's card shows it.
        const imports =
            gate?.kind === "inference" || (gate?.kind === "plugins" && shownGate === gate.id);
        if (
            discoveryUnsubscribe &&
            (!imports ||
                walk.top === "other" ||
                flow?.screen !== "walking" ||
                computer.get().remote)
        ) {
            discoveryUnsubscribe();
            discoveryUnsubscribe = undefined;
        }
        // Whether a card still earns credit is read as its step comes on screen,
        // and again once a card is on file and the bonus claimed.
        const cardStep =
            gate?.kind === "paymentMethod" &&
            !walk.answer?.cached &&
            walk.top !== "other" &&
            flow?.screen === "walking" &&
            (!flow.stance || flow.stance === "act")
                ? gate.status
                : undefined;
        if (cardStep !== undefined && cardStep !== cardBonusRead) cardBonus?.promotionRead();
        cardBonusRead = cardStep;
        // The cards start the first look (`searchOnce`); here their imports are only watched.
        if (
            imports &&
            walk.top !== "other" &&
            !computer.get().remote &&
            flow?.screen === "walking" &&
            (!flow.stance || flow.stance === "act")
        ) {
            const discovery = computer.thisComputer?.discovery;
            // An import adds connections the step's gate counts: ask the server again once it lands.
            if (discovery && !discoveryUnsubscribe) {
                let landed = "";
                discoveryUnsubscribe = discovery.subscribe(() => {
                    const current = discovery.get();
                    // Each one that lands, not only the run's end: the first unlocks Continue.
                    const key =
                        current.mode === "import"
                            ? current.items
                                  .filter((item) => item.result.kind === "imported")
                                  .map((item) => item.id)
                                  .join()
                            : "";
                    if (key && key !== landed) refresh();
                    landed = key;
                });
            }
        }
    };
    // The step is shown as a card in the onboarding chat.
    let chatShown = false;
    // The completed chat standing over the server, and its cap.
    let chatLanding = false;
    let chatLandingTimer: ReturnType<typeof setTimeout> | undefined;
    // The server has had time to finish the setup, so a step still open is the reader's.
    let chatStepsWaited = false;
    let chatStepsTimer: ReturnType<typeof setTimeout> | undefined;
    // This server is the one the window has selected.
    let selected = false;
    function chatLandingEnd(): void {
        chatLanding = false;
        clearTimeout(chatLandingTimer);
        clearTimeout(chatStepsTimer);
    }
    /**
     * The chat this window shows is over, as its own Complete was answered or
     * as the server's onboarding said first: the server announces what
     * completing changed before it answers, and the chat may have been
     * completed on another device.
     */
    function chatLand(): void {
        if (chatCompletedHere) return;
        chatCompletedHere = true;
        chatLanding = true;
        chatLandingTimer = setTimeout(() => {
            chatLandingEnd();
            publish(snapshot);
        }, CHAT_LANDING_MS);
        chatStepsTimer = setTimeout(() => {
            chatStepsWaited = true;
            publish(snapshot);
        }, CHAT_STEPS_MS);
    }
    function pollStop() {
        clearTimeout(gatePoll);
        inferencePollDelay = undefined;
    }
    // These steps can change without a sync event, even after an unchanged answer.
    function poll() {
        const flow = snapshot.flow;
        if (walk.handoff !== "phone" || walk.top === "other") pairedPolls = 0;
        if (!controller || signInRequired || walk.top === "other") return pollStop();
        // A provider can connect or disappear silently. While Continue is
        // ready, check less often for that change or completion elsewhere.
        if (
            walk.handoff === "desktop" &&
            flow?.screen === "walking" &&
            flow.current?.kind === "inference"
        ) {
            const delay = flow.current.blocking
                ? GATE_POLL_INTERVAL_MS
                : HANDOFF_READY_POLL_INTERVAL_MS;
            // Repeated stream failures publish snapshots. They must not
            // continually push the fallback's deadline into the future.
            if (inferencePollDelay === delay) return;
            pollStop();
            inferencePollDelay = delay;
            gatePoll = setTimeout(() => {
                inferencePollDelay = undefined;
                refresh();
            }, delay);
            return;
        }
        pollStop();
        // A phone can finish pairing without a hint reaching this connection.
        // Check briefly while selected, then rely on SSE and reconnect again.
        if (walk.handoff === "phone" && !walk.answer?.cached && pairedPolls < PAIRED_POLL_LIMIT) {
            gatePoll = setTimeout(() => {
                pairedPolls++;
                refresh();
            }, GATE_POLL_INTERVAL_MS);
            return;
        }
        if (flow?.screen !== "walking" || !flow.current) return;
        // In the onboarding chat the server announces these changes itself.
        if (chatShown) return;
        if (GATE_POLL_KINDS.has(flow.current.kind) || flow.stance !== "act")
            gatePoll = setTimeout(refresh, GATE_POLL_INTERVAL_MS);
    }
    // Reads and skip responses share one queue. A failed read leaves the walk intact.
    let reads = Promise.resolve();
    function enqueue(work: (signal: AbortSignal) => Promise<void> | void) {
        const signal = controller?.signal;
        if (!signal || signal.aborted) return;
        reads = reads.then(() => (signal.aborted ? undefined : work(signal)));
    }
    let queued: number | undefined;
    let reading: AbortController | undefined;
    let revision = 0;
    function inputReceived(state: HappyAgentOnboardingState) {
        const current = ++revision;
        reading?.abort();
        enqueue(() => {
            if (revision !== current) return;
            // A bootstrap started before a completion can arrive after its
            // confirmation. A fresh read distinguishes that from a promotion.
            if (
                walk.handoff === "complete" &&
                !walk.answer?.cached &&
                state.desktopHandoff?.state !== "complete"
            ) {
                refresh();
                return;
            }
            // One started before the server was told the app connects its computer.
            if (linkTold && !linkRequiredOf(state)) {
                refresh();
                return;
            }
            receive(state);
        });
    }
    function refresh() {
        if (queued === revision || !controller) return;
        const current = revision;
        queued = current;
        enqueue(async (signal) => {
            if (current !== revision) return;
            queued = undefined;
            const active = new AbortController();
            reading = active;
            try {
                const state = await bounded(AbortSignal.any([signal, active.signal]), (signal) =>
                    client.getOnboarding({ signal }),
                );
                // A hint that arrived during this read has already queued a
                // fresher answer. Do not complete from the superseded one.
                if (!signal.aborted && !active.signal.aborted && queued !== revision)
                    receive(state);
            } catch (error) {
                if (signal.aborted || active.signal.aborted) return;
                const denied = refused(error);
                if (replaced) return;
                publish({
                    ...snapshot,
                    available: false,
                    error: onboardingErrorOf(error),
                    // Read again on its own, unless refused: until then nothing new is known.
                    ...(denied || signInRequired ? { rechecking: undefined } : {}),
                });
                if (denied || signInRequired) return;
                // publish already rescheduled the handoff fallback. A failed
                // read must not extend it past selection, its limit or setup.
                if (
                    !walk.answer?.cached &&
                    (walk.handoff === "complete" ||
                        walk.handoff === "phone" ||
                        (walk.handoff === "desktop" &&
                            (walk.top === "other" ||
                                snapshot.flow?.screen !== "walking" ||
                                snapshot.flow.current?.kind === "inference")))
                )
                    return;
                pollStop();
                gatePoll = setTimeout(refresh, GATE_POLL_INTERVAL_MS);
            } finally {
                if (reading === active) reading = undefined;
            }
        });
    }
    function receive(state: HappyAgentOnboardingState) {
        const binding = state.desktopHandoff?.sessionBinding;
        if (sessionBinding !== undefined && binding !== sessionBinding) return sessionChanged();
        if (
            binding !== undefined &&
            (typeof binding !== "string" || !/^[A-Za-z0-9_-]{43}$/u.test(binding))
        )
            return;
        sessionBinding = binding;
        signInRequired = false;
        linkSynchronize(state);
        const changed = !deepEqual(snapshot.state, state);
        // A gate that changed is a step's result the chat's next read brings.
        if (changed && chat) chat.gateChange();
        if (
            chat &&
            selected &&
            snapshot.state?.chat?.status === "open" &&
            state.chat?.status === "completed"
        )
            chatLand();
        if (changed || walk.answer?.cached || handoffRetry === "ready") {
            read(state);
            if (changed) options.onStateChange?.(state);
        } else if (snapshot.available && !snapshot.error && !snapshot.rechecking) {
            poll();
            return;
        }
        publish({ ...snapshot, state, available: true, error: undefined, rechecking: undefined });
        setupSynchronize();
    }
    function setupSynchronize(): void {
        if (snapshot.flow || options.cloudRequest) return;
        if (
            !setupActive ||
            disposed ||
            !listeners.size ||
            !snapshot.state ||
            snapshot.state.completed
        )
            return;
        if (!snapshot.state.steps.profile.done) return;
        // Happy Cloud completes on its own once the Chief of Staff is named in
        // its chat, and refuses an earlier completion. Its members need nothing
        // after their profile.
        if (snapshot.state.member) return;
        if (!mobileUnsubscribe) mobileUnsubscribe = mobile.subscribe(setupSynchronize);
        const status = mobile.get().status;
        // Remote setup ends here. Its first project is created later in the workspace.
        if (status === "configured" || status === "skipped") onboardingComplete();
    }
    /**
     * Tells a solo Happy Agent that onboarding is complete while the host owes
     * it. Level-triggered: it is decided from what the Happy Agent last said,
     * so a write that failed, or was never made by an earlier build, is made
     * the next time both are known. The write is idempotent, and only a read
     * that says `completed` ends it.
     */
    function completeOwedSynchronize(): void {
        if (!completeOwed || completeOwedRequest || completeOwedRetry) return;
        if (disposed || !listeners.size || !controller || !snapshot.available) return;
        // Happy Cloud completes on its own, and a team's is not one member's to end.
        if (options.cloudRequest || snapshot.flow) return;
        const state = snapshot.state;
        if (!state || state.member || state.server) return;
        if (state.completed) {
            completeOwedDelay = COMPLETE_OWED_RETRY_MIN_MS;
            return;
        }
        const active = new AbortController();
        completeOwedRequest = active;
        void client
            .completeOnboarding({
                signal: AbortSignal.any([active.signal, AbortSignal.timeout(10_000)]),
            })
            .then(refresh, () => undefined)
            .finally(() => {
                if (completeOwedRequest !== active) return;
                completeOwedRequest = undefined;
                if (active.signal.aborted || disposed) return;
                // The read just asked for says whether it took. Until one
                // does, it is asked again, less and less often.
                const delay = completeOwedDelay;
                completeOwedDelay = Math.min(delay * 2, COMPLETE_OWED_RETRY_MAX_MS);
                completeOwedRetry = setTimeout(() => {
                    completeOwedRetry = undefined;
                    completeOwedSynchronize();
                }, delay);
            });
    }
    const completeOwedStop = (): void => {
        completeOwedRequest?.abort();
        completeOwedRequest = undefined;
        clearTimeout(completeOwedRetry);
        completeOwedRetry = undefined;
        completeOwedDelay = COMPLETE_OWED_RETRY_MIN_MS;
    };
    /** A single answer even if the transport ignores cancellation. */
    async function complete(ticket: number) {
        const unfinished = walk.answer?.finished !== true;
        const active = controller;
        const authorized = authorization.signal;
        let agent: string | undefined;
        let completed = false;
        try {
            const answer =
                active &&
                !signInRequired &&
                (await bounded(AbortSignal.any([active.signal, authorized]), (signal) =>
                    // Happy Cloud opens the Chief of Staff's conversation
                    // without its first turn: the intro page sends it.
                    options.cloudRequest
                        ? options.cloudRequest(
                              "POST",
                              "v0/onboarding/complete",
                              { ...(sessionBinding ? { sessionBinding } : {}), chiefIntro: true },
                              undefined,
                              signal,
                          )
                        : client.completeOnboarding({ signal }),
                ));
            if (
                typeof answer === "object" &&
                answer &&
                "completed" in answer &&
                answer.completed === true &&
                active &&
                !active.signal.aborted &&
                !authorized.aborted
            ) {
                completed = true;
                const completion = happyAgentOnboardingCompletion(answer);
                const { landing, first } = completion;
                // A waiting Chief of Staff is opened by the intro's Start, not here.
                if (completion.chiefWaiting && !chiefStarted) chiefWaiting = true;
                else agent = landing?.agentId;
                options.onCompleted?.({ landing, first: first ?? unfinished });
            }
        } catch (error) {
            if (!active?.signal.aborted && !authorized.aborted) refused(error);
        }
        if (disposed || replaced || active?.signal.aborted) return;
        send({ type: "completed", ticket, agent });
        if (walk.handoff === "submitted" && !completed && ticket === walk.tickets) {
            // The write may have succeeded despite a lost response. Always
            // reconcile it before another attempt, even on an identical read.
            if (!controller || signInRequired) handoffRetry = "ready";
            else {
                handoffRetry = setTimeout(() => {
                    handoffRetry = "ready";
                    refresh();
                }, handoffDelay);
                handoffDelay = Math.min(handoffDelay * 2, COMPLETE_OWED_RETRY_MAX_MS);
            }
        }
        publish(snapshot);
        if (!signInRequired) refresh();
        void land();
    }
    async function land() {
        if (walk.screen.kind !== "landing" || walk.top === "other" || landing) return;
        const active = new AbortController();
        landing = active;
        try {
            await options.onFinished?.({ agentId: walk.screen.agent }, active.signal);
        } catch {
            /* A failed handoff leaves the workspace open. */
        }
        if (disposed || active.signal.aborted) return;
        landing = undefined;
        send({ type: "landed" });
        send({ type: "settled" });
        publish(snapshot);
    }
    function chiefStart(): void {
        const request = options.cloudRequest;
        if (!request || !snapshot.chiefIntro || chiefStarting || disposed || replaced) return;
        const active = new AbortController();
        chiefStarting = active;
        chiefError = undefined;
        chiefStartKey ??= crypto.randomUUID();
        const key = chiefStartKey;
        publish(snapshot);
        let started = false;
        void (async () => {
            // The server sends the prompt once however often it is asked.
            const answer = await bounded(active.signal, (signal) =>
                request(
                    "POST",
                    "v0/onboarding/chief/start",
                    sessionBinding ? { sessionBinding } : {},
                    { "Idempotency-Key": key },
                    signal,
                ),
            );
            const agentId = happyAgentOnboardingChiefStarted(answer);
            if (!agentId)
                throw new UserError(
                    t().desktop.cloudOnboarding.chiefStartFailed({
                        chief: snapshot.chiefIntro?.name ?? t().common.chiefOfStaff,
                    }),
                );
            started = true;
            chiefStartKey = undefined;
            // The page stays, busy, until its conversation is open, but never
            // longer than the catalog takes to load: then the workspace opens.
            await bounded(
                active.signal,
                async (signal) => options.onFinished?.({ agentId }, signal),
                CHIEF_OPEN_LIMIT_MS,
            );
        })()
            .catch((error: unknown) => {
                if (active.signal.aborted || started) return;
                refused(error);
                if (replaced) return;
                // Every refusal says so, which also keeps it from starting by itself again.
                // A request that ran out of time says so, not "aborted".
                chiefError =
                    error instanceof DOMException && error.name === "AbortError"
                        ? t().desktop.cloudOnboarding.serverTimeout
                        : happyAgentUserError(error).message;
            })
            .finally(() => {
                if (started) chiefStarted = true;
                if (chiefStarting !== active) return;
                chiefStarting = undefined;
                if (disposed || replaced) return;
                publish(snapshot);
                // Refused while onboarding is unfinished, the gates say what is left.
                refresh();
            });
    }
    function gateContinue(gateId: string) {
        if (
            gatePending ||
            signInRequired ||
            walk.answer?.cached ||
            walk.screen.kind !== "walking" ||
            walk.pinned !== gateId ||
            !controller
        )
            return;
        // Its card is on screen in the chat and stands until its own Continue.
        const gate = snapshot.flow?.gates.find((gate) => gate.id === gateId);
        if (shownGate === gateId && gate && happyAgentOnboardingGateStands(gate)) return;
        gatePending = gateId;
        gateError = undefined;
        const authorized = authorization.signal;
        const current = revision;
        publish(snapshot);
        enqueue(async (signal) => {
            try {
                if (authorized.aborted || current !== revision) return;
                const gate = snapshot.flow?.current;
                if (!gate || gate.id !== gateId) return;
                if (gate.blocking || (gate.status !== "done" && gate.status !== "skipped")) {
                    const skip =
                        !gate.blocking &&
                        gate.requirement === "optional" &&
                        gate.kind !== "unknown";
                    const state = await bounded(AbortSignal.any([signal, authorized]), (signal) =>
                        skip
                            ? (cloud()(
                                  "POST",
                                  `v0/onboarding/gates/${encodeURIComponent(gateId)}/skip`,
                                  sessionBinding ? { sessionBinding } : {},
                                  undefined,
                                  signal,
                              ) as Promise<HappyAgentOnboardingState>)
                            : client.getOnboarding({ signal }),
                    );
                    if (signal.aborted || authorized.aborted || current !== revision) return;
                    receive(state);
                    if (signal.aborted) return;
                    if (skip) refresh();
                    if (snapshot.flow?.current?.blocking) return;
                }
                send({ type: "leave", gate: gateId });
            } catch (error) {
                if (!signal.aborted && !authorized.aborted && !refused(error))
                    gateError = { gate: gateId, message: happyAgentUserError(error).message };
            } finally {
                if (!signal.aborted) {
                    gatePending = undefined;
                    publish(snapshot);
                }
            }
        });
    }
    function notificationsConsentGrant(gateId: string) {
        if (gatePending || signInRequired || walk.answer?.cached || !controller) return;
        gatePending = gateId;
        gateError = undefined;
        const authorized = authorization.signal;
        publish(snapshot);
        enqueue(async (signal) => {
            try {
                if (authorized.aborted) return;
                await bounded(AbortSignal.any([signal, authorized]), (signal) =>
                    cloud()(
                        "PUT",
                        "v0/notifications/consent",
                        { consent: "granted" },
                        undefined,
                        signal,
                    ),
                );
                // The gate turns done on the server: the step reads it from there.
                if (!signal.aborted && !authorized.aborted) refresh();
            } catch (error) {
                if (!signal.aborted && !authorized.aborted && !refused(error))
                    gateError = { gate: gateId, message: happyAgentUserError(error).message };
            } finally {
                if (!signal.aborted) {
                    gatePending = undefined;
                    publish(snapshot);
                }
            }
        });
    }
    function gateSkip(gateId: string) {
        if (snapshot.flow?.current?.id === gateId && snapshot.flow.skipUnavailable) return;
        const gate = snapshot.flow?.gates.find((gate) => gate.id === gateId);
        if (gatePending || signInRequired || walk.answer?.cached || !controller || !gate) return;
        // Leaves the step on screen once the server has (or has not) recorded it.
        const leave = () => {
            if (walk.screen.kind === "walking" && walk.pinned === gateId)
                send({ type: "leave", gate: gateId });
        };
        if (gate.blocking || gate.requirement !== "optional" || gate.status !== "open") {
            gateError = undefined;
            leave();
            publish(snapshot);
            return;
        }
        gatePending = gateId;
        gateError = undefined;
        const authorized = authorization.signal;
        const current = revision;
        publish(snapshot);
        enqueue(async (signal) => {
            try {
                if (authorized.aborted || current !== revision) return;
                const state = await bounded(
                    AbortSignal.any([signal, authorized]),
                    (signal) =>
                        cloud()(
                            "POST",
                            `v0/onboarding/gates/${encodeURIComponent(gateId)}/skip`,
                            sessionBinding ? { sessionBinding } : {},
                            undefined,
                            signal,
                        ) as Promise<HappyAgentOnboardingState>,
                );
                if (signal.aborted || authorized.aborted || current !== revision) return;
                receive(state);
                if (signal.aborted) return;
                refresh();
                leave();
            } catch (error) {
                if (!signal.aborted && !authorized.aborted && !refused(error))
                    gateError = { gate: gateId, message: happyAgentUserError(error).message };
            } finally {
                if (!signal.aborted) {
                    gatePending = undefined;
                    publish(snapshot);
                }
            }
        });
    }
    function inviteCreate(email: string | undefined, notice?: string): void {
        const request = options.cloudRequest;
        if (!request || disposed) return;
        const { error: _cleared, ...invites } = snapshot.invites;
        publish({
            ...snapshot,
            invites: {
                ...invites,
                creating: email ? "email" : "link",
                ...(notice ? { error: notice } : {}),
            },
        });
        void request("POST", "v0/invites", {
            ...(email ? { email } : {}),
            mutationId: crypto.randomUUID(),
        })
            .then((answer) => {
                if (disposed) return;
                const invite = (answer as { readonly invite?: Record<string, unknown> }).invite;
                const id = typeof invite?.id === "string" ? invite.id : crypto.randomUUID();
                const { creating: _done, ...rest } = snapshot.invites;
                publish({
                    ...snapshot,
                    invites: email
                        ? {
                              ...rest,
                              email: "",
                              sent: [
                                  {
                                      id,
                                      email,
                                      delivery:
                                          invite?.deliveryStatus === "failed" ? "failed" : "sent",
                                  },
                                  ...rest.sent,
                              ],
                          }
                        : {
                              ...rest,
                              ...(typeof invite?.link === "string" ? { link: invite.link } : {}),
                          },
                });
            })
            .catch((error: unknown) => {
                if (disposed) return;
                const refused = happyAgentUserError(error);
                const { creating: _done, ...rest } = snapshot.invites;
                if (email && refused.code === "email_not_configured") {
                    inviteCreate(undefined, t().desktop.cloudOnboarding.noEmailShareLink);
                    return;
                }
                publish({ ...snapshot, invites: { ...rest, error: refused.message } });
            });
    }
    const pluginsOf = (): HappyAgentPluginsStore => {
        const plugins = options.plugins?.();
        if (!plugins) throw new UserError(t().desktop.plugins.noPlugins);
        return plugins;
    };
    /** The team's installation of a plugin, made now when it has none. */
    const pluginInstallation = async (
        plugins: HappyAgentPluginsStore,
        pluginId: string,
    ): Promise<string> => {
        const installed = plugins
            .get()
            .installations.find((entry) => entry.pluginId === pluginId && entry.available);
        return installed?.id ?? (await plugins.pluginInstall(pluginId));
    };
    /** The method a plugin signs in with in the browser on this server, if it has one. */
    const pluginBrowserSignIn = (pluginId: string): string | undefined =>
        options
            .plugins?.()
            ?.get()
            .plugins.find((entry) => entry.id === pluginId)
            ?.authMethods.find((method) => method.type === "oauth")?.id;
    /** An empty form for one of a plugin's fields methods, its first unless one is named. */
    const pluginFormFor = (
        pluginId: string,
        methodId?: string,
    ): HappyAgentOnboardingPluginForm | undefined => {
        const methods =
            options
                .plugins?.()
                ?.get()
                .plugins.find((entry) => entry.id === pluginId)
                ?.authMethods.filter((method) => method.type === "fields") ?? [];
        const method = methods.find((entry) => entry.id === methodId) ?? methods[0];
        return method ? { pluginId, methodId: method.id, values: new Map() } : undefined;
    };
    const cloud = (): HappyCloudRequest => {
        if (!options.cloudRequest) throw new Error("This server has no onboarding gates.");
        return options.cloudRequest;
    };
    function onboardingComplete(): void {
        if (
            completion ||
            completionRetry ||
            disposed ||
            !listeners.size ||
            snapshot.state?.completed
        )
            return;
        const active = new AbortController();
        completion = active;
        publish({ ...snapshot, pending: true, error: undefined });
        // The SDK declares completion idempotent. An outage must not strand the
        // person on the finishing screen or require a manual refresh.
        void client
            .completeOnboarding({ signal: active.signal })
            .then(refresh)
            .catch((error: unknown) => {
                if (!active.signal.aborted)
                    publish({
                        ...snapshot,
                        error: error instanceof Error ? error.message : String(error),
                    });
            })
            .finally(() => {
                if (completion !== active) return;
                completion = undefined;
                if (!active.signal.aborted && !disposed) {
                    if (!snapshot.state?.completed && listeners.size)
                        completionRetry = setTimeout(() => {
                            completionRetry = undefined;
                            setupSynchronize();
                        }, 2_000);
                    publish({ ...snapshot, pending: false });
                }
            });
    }
    const start = (): void => {
        if (controller || disposed || replaced || !listeners.size) return;
        const active = new AbortController();
        controller = active;
        const failed = (error: unknown) => {
            if (!active.signal.aborted)
                publish({ ...snapshot, available: false, error: onboardingErrorOf(error) });
        };
        void (async () => {
            let dropped = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: [
                    "config.updated",
                    HAPPY_AGENT_PROVIDER_SIGN_IN_EVENT,
                    "profile.updated",
                    "project.created",
                    "project.updated",
                    "bot.updated",
                    "plugins.changed",
                    "invite.created",
                    "member.updated",
                    "member.removed",
                    "onboarding.updated",
                    "compute.nodes.updated",
                ],
                onOnboarding: (input) => {
                    if (input) inputReceived(input.onboarding);
                    else publish({ ...snapshot, available: false, error: undefined });
                },
            })) {
                if (input.kind === "error") {
                    dropped = true;
                    failed(input.error);
                } else if (input.kind === "bootstrap") {
                    dropped = false;
                    inputReceived(input.bootstrap.onboarding);
                } else if (input.kind === "reconcile" && input.startup?.onboarding) {
                    dropped = false;
                    inputReceived(input.startup.onboarding);
                } else if (input.kind === "reconcile" || input.update.kind === "event") refresh();
                else if (input.update.kind === "connected") {
                    publish({ ...snapshot, available: true });
                    if (signInRequired || snapshot.error || (dropped && walk.handoff)) refresh();
                    dropped = false;
                } else if (input.update.kind === "state_lost") {
                    dropped = true;
                    if (walk.handoff) refresh();
                } else if (
                    input.update.kind === "disconnected" ||
                    input.update.kind === "draining"
                ) {
                    dropped = true;
                    if (input.update.kind === "disconnected" && input.update.signInRequired)
                        signInWait();
                    publish({ ...snapshot, available: false });
                }
            }
        })()
            .catch(failed)
            .finally(() => {
                if (controller === active) controller = undefined;
                if (!active.signal.aborted && !disposed && listeners.size)
                    retry = setTimeout(start, 1_000);
            });
    };
    const stop = (): void => {
        controller?.abort();
        controller = undefined;
        if (walk.screen.kind === "finishing") {
            walk = { ...walk, screen: { kind: "away" }, covered: false, pinned: undefined };
        }
        if (walk.handoff === "submitted") handoffRetry ??= "ready";
        completion?.abort();
        completion = undefined;
        if (completionRetry) clearTimeout(completionRetry);
        completionRetry = undefined;
        completeOwedStop();
        reads = Promise.resolve();
        // Not answered: the next connection asks.
        if (link === "asking") link = "unasked";
        clearTimeout(linkRetry);
        linkRetry = undefined;
        queued = undefined;
        gatePending = undefined;
        discoveryUnsubscribe?.();
        discoveryUnsubscribe = undefined;
        landing?.abort();
        landing = undefined;
        chiefStarting?.abort();
        chiefStarting = undefined;
        clearTimeout(coverTimer);
        pollStop();
        pairedPolls = 0;
        if (handoffRetry && handoffRetry !== "ready") {
            clearTimeout(handoffRetry);
            handoffRetry = "ready";
        }
        snapshot = { ...snapshot, available: false, pending: false };
        mobileUnsubscribe?.();
        mobileUnsubscribe = undefined;
        if (retry) clearTimeout(retry);
        retry = undefined;
    };
    const pluginSignInOpen = (pluginId: string, target: HappyAgentPluginConnectTarget): void => {
        const gate = snapshot.flow?.current;
        if (gate?.kind !== "plugins" || snapshot.pluginConnecting !== undefined || disposed) return;
        const dialog = snapshot.pluginDialog;
        if (dialog) {
            const { error: _cleared, ...kept } = dialog;
            snapshot = { ...snapshot, pluginDialog: kept };
        }
        publish({ ...snapshot, pluginConnecting: pluginId });
        void (async () => {
            const plugins = pluginsOf();
            const method = pluginBrowserSignIn(pluginId);
            if (!method) {
                const name = plugins.get().plugins.find((entry) => entry.id === pluginId)?.name;
                throw new UserError(
                    name === undefined
                        ? t().desktop.cloudOnboarding.noBrowserSignIn
                        : t().desktop.cloudOnboarding.noBrowserSignInNamed({ name }),
                );
            }
            const installationId = await pluginInstallation(plugins, pluginId);
            await plugins.installationConnect(installationId, method, target);
        })()
            .then(
                () => {
                    const current = snapshot.pluginDialog;
                    if (current?.kind === "github")
                        snapshot = { ...snapshot, pluginDialog: { ...current, waiting: true } };
                },
                (error: unknown) => {
                    const message = happyAgentUserError(error).message;
                    const current = snapshot.pluginDialog;
                    if (current)
                        snapshot = {
                            ...snapshot,
                            pluginDialog: { ...current, error: message },
                        };
                    else gateError = { gate: gate.id, message };
                },
            )
            .finally(() => {
                if (disposed) return;
                const { pluginConnecting: _done, ...rest } = snapshot;
                publish(rest);
            });
    };
    /** Turns on, for the team, a plugin that needs no sign-in. */
    const pluginActivate = (pluginId: string): void => {
        if (snapshot.pluginConnecting !== undefined || disposed) return;
        publish({ ...snapshot, pluginConnecting: pluginId });
        void (async () => {
            await pluginInstallation(pluginsOf(), pluginId);
        })()
            .catch((error: unknown) => {
                const current = snapshot.pluginDialog;
                if (current?.kind === "job")
                    snapshot = {
                        ...snapshot,
                        pluginDialog: { ...current, error: happyAgentUserError(error).message },
                    };
            })
            .finally(() => {
                if (disposed) return;
                const { pluginConnecting: _done, ...rest } = snapshot;
                publish(rest);
                refresh();
            });
    };
    async function onboardingChatRead<T>(
        read: () => Promise<T>,
        wait?: { readonly until: number; readonly signal: AbortSignal },
    ): Promise<T> {
        linkUntil ??= Date.now() + HAPPY_AGENT_ONBOARDING_LINK_WAIT_MS;
        if (wait) linkUntil = Math.min(linkUntil, wait.until);
        const limit = setTimeout(linkRelease, Math.max(0, linkUntil - Date.now()));
        if (wait?.signal.aborted) linkRelease();
        wait?.signal.addEventListener("abort", linkRelease);
        await linkSettled;
        clearTimeout(limit);
        wait?.signal.removeEventListener("abort", linkRelease);
        const answer = await read();
        // It may have made the profile: the next read waits until the server is told.
        if (linkProfile && !disposed) {
            linkHold();
            refresh();
        }
        return answer;
    }
    /** The chat on the server's own API, read through `onboardingChatRead`. */
    function chatHost(request: HappyCloudRequest): HappyCloudOnboardingChatHost {
        const host = happyCloudOnboardingChatServerHostCreate(request);
        return {
            ...host,
            call(call) {
                if (call.kind !== "read") return host.call(call);
                return onboardingChatRead(async () => {
                    if (disposed) throw new Error("This connection ended.");
                    return host.call(call);
                });
            },
        };
    }
    function show(shown: boolean, joined: boolean) {
        clearTimeout(coverTimer);
        if (shown) send({ type: "opened", joined });
        else {
            landing?.abort();
            landing = undefined;
        }
        send({ type: "shown", top: shown ? "home" : "other" });
        if (walk.covered && !walk.answer)
            coverTimer = setTimeout(() => {
                send({ type: "settled" });
                publish(snapshot);
            }, 3000);
        publish(snapshot);
        void land();
    }
    return {
        mobile,
        computer,
        ...(cardBonus ? { cardBonus } : {}),
        ...(phonePairing ? { phonePairing } : {}),
        get: () => snapshot,
        onboardingBegin() {
            setupActive = true;
            setupSynchronize();
        },
        onboardingCompleteOwed(owed) {
            if (disposed || completeOwed === owed) return;
            completeOwed = owed;
            if (owed) completeOwedSynchronize();
            else completeOwedStop();
        },
        onboardingChatShow(shown, gate) {
            if (disposed) return;
            shownGate = shown ? gate : undefined;
            chatShown = shown;
            show(shown, false);
        },
        onboardingChatAnswer(store, replyTo, gateId) {
            if (disposed || !options.cloudRequest || walk.answer?.cached || shownGate !== gateId)
                return;
            const gate = snapshot.flow?.gates.find((gate) => gate.id === gateId);
            if (gate?.status !== "done") return;
            store.stepAnswer(
                gateId,
                replyTo,
                happyCloudOnboardingChatServerHostCreate(options.cloudRequest).installed,
            );
        },
        onboardingChat() {
            const request = options.cloudRequest;
            if (disposed || !request || snapshot.state?.chat?.status !== "open") return chat;
            chat ??= happyCloudOnboardingChatStoreCreate({
                host: chatHost(request),
                // The chat's own reads name the server; the server's own API needs no ID.
                server: { id: "", name: "", displayName: "" },
                ...(options.onChatActivity ? { onActivity: options.onChatActivity } : {}),
                onOutput(output) {
                    // Completed here: the Chief of Staff's first prompt goes by itself.
                    if (output.type === "chatCompleted") {
                        chatLand();
                        publish(snapshot);
                    }
                    // Completed, or the sign-in ended: the server says where setup stands now.
                    refresh();
                },
            });
            chatRelease ??= chat.subscribe(() => {
                const before = walk;
                chatFollow();
                if (walk !== before) publish(snapshot);
            });
            return chat;
        },
        onboardingChatRead,
        onboardingChatCompleted() {
            if (disposed || chatCompletedHere) return;
            chatCompletedHere = true;
            publish(snapshot);
            refresh();
        },
        onboardingShow(shown, joined = false) {
            if (disposed) return;
            selected = shown;
            show(shown, joined);
        },
        gateContinue,
        gateSkip,
        notificationsConsentGrant,
        inviteEmailUpdate(value) {
            const { error: _cleared, ...invites } = snapshot.invites;
            publish({ ...snapshot, invites: { ...invites, email: value } });
        },
        inviteEmailSend() {
            const email = snapshot.invites.email.trim();
            if (email === "" || snapshot.invites.creating) return;
            inviteCreate(email);
        },
        inviteLinkCreate() {
            if (!snapshot.invites.creating) inviteCreate(undefined);
        },
        pluginDialogOpen(dialog) {
            if (snapshot.flow?.current?.kind !== "plugins") return;
            if (dialog.kind === "job") {
                publish({ ...snapshot, pluginDialog: { kind: "job", job: dialog.job } });
                return;
            }
            // Without the App, the token is the only way in, so its form is the dialog.
            const form = pluginBrowserSignIn(HAPPY_AGENT_PLUGIN_GITHUB)
                ? undefined
                : pluginFormFor(HAPPY_AGENT_PLUGIN_GITHUB);
            publish({
                ...snapshot,
                pluginDialog: { kind: "github", waiting: false, ...(form ? { form } : {}) },
            });
        },
        pluginDialogClose() {
            if (!snapshot.pluginDialog) return;
            const { pluginDialog: _closed, ...rest } = snapshot;
            publish(rest);
            refresh();
        },
        pluginDialogBack() {
            const dialog = snapshot.pluginDialog;
            if (!dialog?.form) return;
            if (dialog.kind === "github" && !pluginBrowserSignIn(HAPPY_AGENT_PLUGIN_GITHUB)) return;
            const { form: _left, ...rest } = dialog;
            publish({ ...snapshot, pluginDialog: rest });
        },
        pluginFormOpen(pluginId) {
            const dialog = snapshot.pluginDialog;
            const form = pluginFormFor(pluginId);
            if (!dialog || !form) return;
            const { error: _cleared, ...kept } = dialog;
            publish({ ...snapshot, pluginDialog: { ...kept, form } });
        },
        pluginToolOpen(pluginId, target) {
            const dialog = snapshot.pluginDialog;
            if (dialog?.kind !== "job" || dialog.form || snapshot.pluginConnecting !== undefined)
                return;
            const form = pluginFormFor(pluginId);
            if (form) {
                const { error: _cleared, ...kept } = dialog;
                publish({ ...snapshot, pluginDialog: { ...kept, form } });
            } else if (pluginBrowserSignIn(pluginId)) pluginSignInOpen(pluginId, target);
            else pluginActivate(pluginId);
        },
        pluginFormMethodSelect(methodId) {
            const dialog = snapshot.pluginDialog;
            if (!dialog?.form || dialog.form.methodId === methodId) return;
            const form = pluginFormFor(dialog.form.pluginId, methodId);
            if (form) publish({ ...snapshot, pluginDialog: { ...dialog, form } });
        },
        pluginFormValueUpdate(key, value) {
            const dialog = snapshot.pluginDialog;
            if (!dialog?.form) return;
            const { refusal: _cleared, ...form } = dialog.form;
            publish({
                ...snapshot,
                pluginDialog: {
                    ...dialog,
                    form: { ...form, values: new Map(form.values).set(key, value) },
                },
            });
        },
        pluginFormSubmit() {
            const dialog = snapshot.pluginDialog;
            const form = dialog?.form;
            if (!dialog || !form || snapshot.pluginConnecting !== undefined || disposed) return;
            const { refusal: _cleared, ...sent } = form;
            publish({
                ...snapshot,
                pluginConnecting: form.pluginId,
                pluginDialog: { ...dialog, form: sent },
            });
            /** The form is still the one sent, so what the server said is said on it. */
            const onForm = (): HappyAgentOnboardingPluginDialog | undefined => {
                const current = snapshot.pluginDialog;
                return current?.form?.pluginId === form.pluginId &&
                    current.form.methodId === form.methodId
                    ? current
                    : undefined;
            };
            void (async () => {
                const plugins = pluginsOf();
                const installationId = await pluginInstallation(plugins, form.pluginId);
                await plugins.installationConfigure(installationId, form.methodId, form.values);
            })()
                .then(
                    () => {
                        const current = onForm();
                        if (!current) return;
                        if (current.kind === "github") {
                            const { pluginDialog: _done, ...rest } = snapshot;
                            snapshot = rest;
                            return;
                        }
                        const { form: _done, ...list } = current;
                        snapshot = { ...snapshot, pluginDialog: list };
                    },
                    (error: unknown) => {
                        const current = onForm();
                        if (!current?.form) return;
                        const refusal =
                            error instanceof HappyAgentPluginFieldsError
                                ? { message: error.message, fields: error.fields }
                                : {
                                      message: happyAgentUserError(error).message,
                                      fields: new Map<string, string>(),
                                  };
                        snapshot = {
                            ...snapshot,
                            pluginDialog: { ...current, form: { ...current.form, refusal } },
                        };
                    },
                )
                .finally(() => {
                    if (disposed) return;
                    const { pluginConnecting: _done, ...rest } = snapshot;
                    publish(rest);
                    refresh();
                });
        },
        pluginSignInOpen,
        onboardingRead() {
            refresh();
        },
        connectionsRecheck() {
            if (!controller || !snapshot.flow?.gates.some((gate) => gate.kind === "inference"))
                return;
            if (!snapshot.rechecking) publish({ ...snapshot, rechecking: true });
            refresh();
        },
        chiefStart,
        subscribe(listener) {
            listeners.add(listener);
            start();
            return () => {
                listeners.delete(listener);
                if (!listeners.size) stop();
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            stop();
            // A read still waiting goes no further here.
            linkRelease();
            chat?.presenceUpdate(false);
            chatRelease?.();
            chatLandingEnd();
            mobile[Symbol.dispose]();
            computer[Symbol.dispose]();
            cardBonus?.[Symbol.dispose]();
            phonePairing?.[Symbol.dispose]();
            listeners.clear();
        },
    };
}
