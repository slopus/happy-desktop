import { HappyAgentApiError, type HappyAgentClient } from "@slopus/happy-agent-client";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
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
    happyAgentOnboardingFlowDerive,
    happyAgentOnboardingGatesComputerFirst,
    happyAgentOnboardingGatesRead,
    happyAgentOnboardingCompletion,
    type HappyAgentOnboardingCompletion,
    happyAgentOnboardingSummaryRead,
    type HappyAgentOnboardingFlow,
    type HappyAgentOnboardingGate,
    type HappyAgentOnboardingLanding,
} from "./happyAgentOnboardingGates.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { HAPPY_AGENT_PLUGIN_GITHUB, type HappyAgentPluginJob } from "./happyAgentPluginJobs.js";
import {
    HappyAgentPluginFieldsError,
    type HappyAgentPluginConnectTarget,
    type HappyAgentPluginsStore,
} from "./happyAgentPluginsStore.js";
import { UserError } from "../types.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";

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
    readonly steps: {
        readonly profile: { readonly done: boolean };
        readonly project: { readonly done: boolean };
        readonly providers: { readonly done: boolean; readonly signedIn: readonly string[] };
        /** Present on a Happy Cloud server. */
        readonly chiefOfStaff?: HappyAgentOnboardingChiefOfStaff;
    };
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
    if (snapshot.flow) return snapshot.flow.current !== undefined;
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
    get(): HappyAgentOnboardingSnapshot;
    subscribe(listener: () => void): () => void;
    onboardingBegin(): void;
    /**
     * Leaves the gate on screen: it is done, or it is optional and is skipped
     * for the reader (a member gate) or the team (a server gate). A gate that
     * still blocks is read again and left only if the server now says it is done.
     * After Back, it goes to the step after this one instead, one step at a
     * time, until the step Back was first pressed on is on screen again.
     */
    gateContinue(gateId: string): void;
    /** Puts the step before the one on screen back on screen; nothing on the first. */
    gateBack(): void;
    /**
     * Finished setup whose conversation could not be opened: the server
     * already recorded the completion, so the reader goes on to the workspace.
     */
    onboardingFinishWithoutChat(): void;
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
    [Symbol.dispose](): void;
}

/** Gates the server completes on its own, from another device or service. */
const GATE_POLL_KINDS: ReadonlySet<HappyAgentOnboardingGate["kind"]> = new Set([
    // A computer going offline is announced by nothing.
    "computer",
    "mobileApp",
    "paymentMethod",
    "payment",
]);
const GATE_POLL_INTERVAL_MS = 4_000;

function chiefOfStaffEqual(
    left: HappyAgentOnboardingChiefOfStaff | undefined,
    right: HappyAgentOnboardingChiefOfStaff | undefined,
): boolean {
    if (left === right) return true;
    if (!left || !right) return false;
    return left.done === right.done && left.name === right.name && left.botId === right.botId;
}

function providersEqual(
    left: HappyAgentOnboardingProviders,
    right: HappyAgentOnboardingProviders,
): boolean {
    return (
        left.done === right.done &&
        left.readyNow === right.readyNow &&
        left.signedIn.length === right.signedIn.length &&
        left.signedIn.every((provider, index) => provider === right.signedIn[index])
    );
}

function onboardingStatesEqual(
    left: HappyAgentOnboardingSnapshot["state"],
    right: HappyAgentOnboardingSnapshot["state"],
): boolean {
    if (left === right) return true;
    if (!left || !right) return false;
    if (!deepEqual(onboardingGatesOf(left), onboardingGatesOf(right))) return false;
    if (!chiefOfStaffEqual(left.steps.chiefOfStaff, right.steps.chiefOfStaff)) return false;
    if (left.server !== right.server) {
        if (!left.server || !right.server) return false;
        if (
            left.server.completed !== right.server.completed ||
            !providersEqual(left.server.steps.providers, right.server.steps.providers) ||
            !chiefOfStaffEqual(left.server.steps.chiefOfStaff, right.server.steps.chiefOfStaff)
        )
            return false;
    }
    if (left.member !== right.member) {
        if (!left.member || !right.member) return false;
        if (
            left.member.completed !== right.member.completed ||
            left.member.steps.profile.done !== right.member.steps.profile.done ||
            !providersEqual(left.member.steps.providers, right.member.steps.providers)
        )
            return false;
    }
    return (
        left.completed === right.completed &&
        left.steps.profile.done === right.steps.profile.done &&
        left.steps.project.done === right.steps.project.done &&
        left.steps.providers.done === right.steps.providers.done &&
        left.steps.providers.signedIn.length === right.steps.providers.signedIn.length &&
        left.steps.providers.signedIn.every(
            (provider, index) => provider === right.steps.providers.signedIn[index],
        )
    );
}

/** The server's gates, which the daemon's protocol package does not name. */
/** The parts of the onboarding answer the gate flow reads. */
function onboardingGatesOf(state: HappyAgentOnboardingState): unknown {
    const body = state as { readonly gates?: unknown; finished?: unknown; owners?: unknown };
    return { gates: body.gates, finished: body.finished, owners: body.owners };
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
        /** The server's plugins, which the plugins gate installs. */
        readonly plugins?: () => HappyAgentPluginsStore | undefined;
        /**
         * The onboarding the server last answered, kept by the window, so the
         * first frame already shows the reader's step, or none once finished.
         */
        readonly initialState?: HappyAgentOnboardingState;
        /** The server answered a different onboarding: what the window keeps for the next start. */
        readonly onStateChange?: (state: HappyAgentOnboardingState) => void;
        /**
         * Whether the reader created this server, here or on an earlier run
         * of this window: shown in the setup progress bar.
         */
        readonly creator?: () => boolean;
        /**
         * Open the server's chosen conversation, once: only after the
         * completion that finished the reader's onboarding. When the reader
         * walked to the end, the last gate stays on screen until the addressed
         * chat has its initial transcript.
         */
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
    } = {},
): HappyAgentOnboardingStore {
    let snapshot: HappyAgentOnboardingSnapshot = {
        available: false,
        pending: false,
        invites: { email: "", sent: [] },
        ...(options.initialState ? { state: options.initialState } : {}),
    };
    const listeners = new Set<() => void>();
    let controller: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let readRequest = 0;
    let setupActive = options.setupActive === true;
    let completion: AbortController | undefined;
    let completionRetry: ReturnType<typeof setTimeout> | undefined;
    let mobileUnsubscribe: (() => void) | undefined;
    const mobile = happyMobileOnboardingStoreCreate({
        client,
        sync,
        initialSkipped: options.mobileSkipped,
        guided: options.guidedMobileSetup,
        onOutput: options.onMobileSkip,
        ...(options.mobileConnector ? { mobileConnector: options.mobileConnector } : {}),
    });
    const computer = happyAgentOnboardingComputerCreate({
        request: options.cloudRequest,
        thisComputer: options.thisComputer,
    });
    /** The gate on screen, held until the reader leaves it. */
    let pinned: string | undefined;
    /** Gates the reader left in this flow; the server may still show a blocking one again. */
    const passed = new Set<string>();
    /**
     * The step Back was first pressed on. While it is set, Continue walks
     * forward one step at a time, so Back then Continue is where the reader was.
     */
    let returnTo: string | undefined;
    let gatePending: string | undefined;
    let gateError: { readonly gate: string; readonly message: string } | undefined;
    let gateAction: AbortController | undefined;
    let gatesCompleted = false;
    let completed: HappyAgentOnboardingCompletion | undefined;
    let finishGate: HappyAgentOnboardingGate | undefined;
    let gatesCompletion: AbortController | undefined;
    let gatesRetry: ReturnType<typeof setTimeout> | undefined;
    let gatePoll: ReturnType<typeof setTimeout> | undefined;
    const flowOf = (
        state: HappyAgentOnboardingState | undefined,
        leaving?: HappyAgentOnboardingGate,
    ): HappyAgentOnboardingFlow | undefined => {
        const read = state ? happyAgentOnboardingGatesRead(state) : undefined;
        if (!read) return undefined;
        const gates = options.thisComputer ? happyAgentOnboardingGatesComputerFirst(read) : read;
        const { finished, owners } = happyAgentOnboardingSummaryRead(state);
        const flow = happyAgentOnboardingFlowDerive({
            gates,
            ...(finished === undefined ? {} : { finished }),
            owners,
            pinned,
            passed,
            ...(gatePending === undefined ? {} : { pending: gatePending }),
            ...(gateError ? { error: gateError } : {}),
        });
        pinned = flow.current?.id;
        if (returnTo !== undefined && !flow.sequence.includes(returnTo)) returnTo = undefined;
        if (flow.current) finishGate = undefined;
        else if (leaving && options.onFinished) finishGate = leaving;
        return {
            ...flow,
            ...(options.creator?.() === true ? { creator: true } : {}),
            ...(!flow.current && finishGate
                ? {
                      current: finishGate,
                      finishing: true,
                      ...(gateError?.gate === finishGate.id ? { error: gateError.message } : {}),
                      ...(completed && gateError?.gate === finishGate.id
                          ? { canFinishWithoutChat: true }
                          : {}),
                  }
                : {}),
        };
    };
    // The kept onboarding draws the first frame; the server's answer replaces it.
    if (snapshot.state) {
        const flow = flowOf(snapshot.state);
        if (flow) snapshot = { ...snapshot, flow };
    }
    /** `local` says the flow's own position changed, whatever the server said. */
    const publish = (
        next: HappyAgentOnboardingSnapshot,
        local = false,
        leaving?: HappyAgentOnboardingGate,
    ): void => {
        const state = onboardingStatesEqual(snapshot.state, next.state)
            ? snapshot.state
            : next.state;
        if (
            !local &&
            state === snapshot.state &&
            next.available === snapshot.available &&
            next.pending === snapshot.pending &&
            next.error === snapshot.error
        )
            return;
        const flow = local || state !== snapshot.state ? flowOf(state, leaving) : snapshot.flow;
        if (state && state !== snapshot.state) options.onStateChange?.(state);
        const { flow: _previous, pluginDialog, ...rest } = next;
        // GitHub sent the person back connected: the dialog that sent them there is done.
        const gate = flow?.current;
        const connected =
            pluginDialog?.kind === "github" &&
            pluginDialog.waiting &&
            gate?.kind === "plugins" &&
            gate.plugins.some((entry) => entry.id === HAPPY_AGENT_PLUGIN_GITHUB && entry.active);
        snapshot = {
            ...rest,
            state,
            ...(flow ? { flow } : {}),
            ...(pluginDialog && !connected ? { pluginDialog } : {}),
        };
        for (const listener of listeners) listener();
        computer.gateUpdate(
            flow?.gates.find((gate) => gate.kind === "computer"),
            flow?.current?.kind === "computer",
        );
        // "Use this Mac" was pressed and the server now counts it: the step moves on.
        if (
            gate?.kind === "computer" &&
            gate.status === "done" &&
            !gate.blocking &&
            !flow?.finishing &&
            gatePending === undefined &&
            computer.usedTake()
        ) {
            const gateId = gate.id;
            queueMicrotask(() => {
                if (snapshot.flow?.current?.id !== gateId || gatePending !== undefined) return;
                gateRun(gateId, (signal) => gateLeaveOrSkip(gateId, signal));
            });
        }
        // The AI step opens on what this computer has: the look starts as it does.
        if (gate?.kind === "inference") options.thisComputer?.()?.discovery.searchEnsure();
    };
    const reconcile = async (signal: AbortSignal): Promise<void> => {
        const request = ++readRequest;
        const state = await happyAgentSyncRead(
            signal,
            () => client.getOnboarding({ signal }),
            (error) => {
                if (request === readRequest)
                    publish({
                        ...snapshot,
                        available: false,
                        error: error instanceof Error ? error.message : String(error),
                    });
            },
        );
        if (!disposed && !signal.aborted && request === readRequest) {
            publish({ ...snapshot, state, available: true, error: undefined });
            setupSynchronize();
        }
    };
    function setupSynchronize(): void {
        if (snapshot.flow) {
            gatesSynchronize();
            return;
        }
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
     * Once no gate is left to show, the server is told the reader finished.
     * The call is idempotent, so a reader who had nothing to do sends it too;
     * where they go after is `happyAgentOnboardingCompletion`.
     */
    function gatesSynchronize(refresh = false): void {
        const flow = snapshot.flow;
        if (disposed || !listeners.size || !flow) return;
        gatePollSchedule(flow);
        if (
            (flow.current && !flow.finishing) ||
            gatesCompleted ||
            gatesCompletion ||
            gatesRetry ||
            (flow.finishing && flow.error)
        )
            return;
        const active = new AbortController();
        gatesCompletion = active;
        const finishing = flow.finishing === true;
        void (async () => {
            if (refresh && !completed) {
                await gatesRead(active.signal);
                if (active.signal.aborted || disposed || !snapshot.flow?.finishing) return;
            }
            if (!completed) {
                const unfinished =
                    happyAgentOnboardingSummaryRead(snapshot.state).finished !== true;
                const answer = await client.completeOnboarding({ signal: active.signal });
                if (disposed || active.signal.aborted) return;
                if (answer.completed !== true)
                    throw new UserError("The server hasn’t finished setup.");
                completed = happyAgentOnboardingCompletion(answer);
                options.onCompleted?.({
                    ...(completed.landing ? { landing: completed.landing } : {}),
                    first: completed.first ?? unfinished,
                });
            }
            // Only the completion that finished the reader's onboarding opens
            // its conversation; every later one, on any device, opens nothing.
            // A server that does not say opens it only for a reader who just
            // walked the steps to their end, as it always did.
            const { landing } = completed;
            const first = completed.first ?? finishing;
            if (first && landing && options.onFinished) {
                if (finishing) await options.onFinished(landing, active.signal);
                else
                    // Nothing was walked, so nothing is held on screen meanwhile.
                    void Promise.resolve()
                        .then(() => options.onFinished?.(landing, active.signal))
                        .catch(() => undefined);
            }
            if (disposed || active.signal.aborted) return;
            gatesFinish();
        })()
            .catch((error: unknown) => {
                if (!active.signal.aborted && !disposed && finishGate) {
                    gateError = {
                        gate: finishGate.id,
                        message: happyAgentUserError(error).message,
                    };
                    publish(snapshot, true);
                    return;
                }
                // A reader who left setup remains at work while this retries.
                if (!active.signal.aborted && !disposed)
                    gatesRetry = setTimeout(() => {
                        gatesRetry = undefined;
                        setupSynchronize();
                    }, 2_000);
            })
            .finally(() => {
                if (gatesCompletion === active) gatesCompletion = undefined;
            });
    }
    function gatesFinish(): void {
        gatesCompleted = true;
        finishGate = undefined;
        gateError = undefined;
        publish(snapshot, true);
    }
    /**
     * A gate another device or service completes, or only an admin can, has no
     * event this client is sure to hear, so it is read again while on screen.
     */
    function gatePollSchedule(flow: HappyAgentOnboardingFlow): void {
        const current = flow.current;
        if (
            gatePoll ||
            !current ||
            flow.finishing ||
            !controller ||
            (!GATE_POLL_KINDS.has(current.kind) && flow.stance === "act")
        )
            return;
        gatePoll = setTimeout(() => {
            gatePoll = undefined;
            const active = controller;
            if (active && !disposed) void reconcile(active.signal).catch(() => undefined);
        }, GATE_POLL_INTERVAL_MS);
    }
    function gateLeave(gate: HappyAgentOnboardingGate, next = snapshot): void {
        const gateId = gate.id;
        passed.add(gateId);
        if (pinned === gateId) {
            const steps = snapshot.flow?.sequence ?? [];
            pinned = returnTo === undefined ? undefined : steps[steps.indexOf(gateId) + 1];
            if (pinned === undefined || pinned === returnTo) returnTo = undefined;
        }
        gateError = undefined;
        publish(next, true, gate);
        setupSynchronize();
    }
    /** Runs one action on the gate on screen, with its refusal said on that gate. */
    function gateRun(gateId: string, work: (signal: AbortSignal) => Promise<void>): void {
        if (gatePending !== undefined || disposed) return;
        const active = new AbortController();
        gateAction = active;
        gatePending = gateId;
        gateError = undefined;
        publish(snapshot, true);
        void work(active.signal)
            .catch((error: unknown) => {
                if (!active.signal.aborted)
                    gateError = { gate: gateId, message: happyAgentUserError(error).message };
            })
            .finally(() => {
                if (gateAction !== active) return;
                gateAction = undefined;
                gatePending = undefined;
                if (disposed) return;
                publish(snapshot, true);
                setupSynchronize();
            });
    }
    /**
     * Leaves the gate on screen: one that is done goes; an optional one is
     * skipped; one that blocks is read again and goes if the server now says
     * it is done.
     */
    async function gateLeaveOrSkip(gateId: string, signal: AbortSignal): Promise<void> {
        const gate = snapshot.flow?.current;
        if (!gate || gate.id !== gateId) return;
        if (!gate.blocking && (gate.status === "done" || gate.status === "skipped")) {
            gateLeave(gate);
            return;
        }
        if (!gate.blocking && gate.requirement === "optional" && gate.kind !== "unknown") {
            const answer = await cloud()(
                "POST",
                `v0/onboarding/gates/${encodeURIComponent(gateId)}/skip`,
                {},
            );
            if (signal.aborted) return;
            const state = answer as HappyAgentOnboardingState;
            const next = { ...snapshot, state, available: true };
            const updatedGate = happyAgentOnboardingGatesRead(state)?.find(
                ({ id }) => id === gateId,
            );
            if (updatedGate?.blocking) publish(next);
            else gateLeave(updatedGate ?? gate, next);
            return;
        }
        // A step finished elsewhere may not have been heard about yet.
        await gatesRead(signal);
        const after = snapshot.flow?.current;
        if (signal.aborted || after?.id !== gateId || after.blocking) return;
        gateLeave(after);
    }
    /** Makes one invite with the member role; `email` absent makes a link. */
    function inviteCreate(email: string | undefined, notice?: string): void {
        const request = options.cloudRequest;
        if (!request || disposed) return;
        const { error: _cleared, ...invites } = snapshot.invites;
        publish(
            {
                ...snapshot,
                invites: {
                    ...invites,
                    creating: email ? "email" : "link",
                    ...(notice ? { error: notice } : {}),
                },
            },
            true,
        );
        void request("POST", "v0/invites", {
            ...(email ? { email } : {}),
            mutationId: crypto.randomUUID(),
        })
            .then((answer) => {
                if (disposed) return;
                const invite = (answer as { readonly invite?: Record<string, unknown> }).invite;
                const id = typeof invite?.id === "string" ? invite.id : crypto.randomUUID();
                const { creating: _done, ...rest } = snapshot.invites;
                publish(
                    {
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
                                              invite?.deliveryStatus === "failed"
                                                  ? "failed"
                                                  : "sent",
                                      },
                                      ...rest.sent,
                                  ],
                              }
                            : {
                                  ...rest,
                                  ...(typeof invite?.link === "string"
                                      ? { link: invite.link }
                                      : {}),
                              },
                    },
                    true,
                );
            })
            .catch((error: unknown) => {
                if (disposed) return;
                const refused = happyAgentUserError(error);
                const { creating: _done, ...rest } = snapshot.invites;
                if (email && refused.code === "email_not_configured") {
                    inviteCreate(
                        undefined,
                        "This server can't send email. Share this link instead.",
                    );
                    return;
                }
                publish({ ...snapshot, invites: { ...rest, error: refused.message } }, true);
            });
    }
    const pluginsOf = (): HappyAgentPluginsStore => {
        const plugins = options.plugins?.();
        if (!plugins) throw new UserError("This server has no plugins.");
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
    /** Reads the gates once now, for an action that must see the server's answer. */
    const gatesRead = async (signal: AbortSignal): Promise<void> => {
        const state = await client.getOnboarding({ signal });
        if (!signal.aborted && !disposed) publish({ ...snapshot, state, available: true });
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
            .then(() => reconcile(active.signal))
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
        if (controller || disposed || !listeners.size) return;
        const active = new AbortController();
        controller = active;
        void (async () => {
            for await (const input of sync.follow({
                signal: active.signal,
                events: [
                    "config.updated",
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
                    ++readRequest;
                    if (!input) {
                        publish({ ...snapshot, available: false, error: undefined });
                        return;
                    }
                    publish({
                        ...snapshot,
                        state: input.onboarding,
                        available: true,
                        error: undefined,
                    });
                    setupSynchronize();
                },
            })) {
                try {
                    if (input.kind === "error") throw input.error;
                    if (input.kind === "bootstrap") {
                        ++readRequest;
                        publish({
                            ...snapshot,
                            state: input.bootstrap.onboarding,
                            available: true,
                            error: undefined,
                        });
                        setupSynchronize();
                    } else if (input.kind === "update" && input.update.kind === "connected") {
                        publish({ ...snapshot, available: true });
                        if (snapshot.error) await reconcile(active.signal);
                    } else if (
                        input.kind === "update" &&
                        (input.update.kind === "disconnected" || input.update.kind === "draining")
                    ) {
                        publish({ ...snapshot, available: false });
                    } else if (input.kind === "reconcile" || input.update.kind === "event")
                        await reconcile(active.signal);
                } catch (error) {
                    if (!active.signal.aborted) {
                        const { error: _previous, ...rest } = snapshot;
                        const message = onboardingErrorOf(error);
                        publish({
                            ...rest,
                            available: false,
                            ...(message === undefined ? {} : { error: message }),
                        });
                    }
                }
            }
        })()
            .catch((error: unknown) => {
                if (!active.signal.aborted) {
                    const { error: _previous, ...rest } = snapshot;
                    const message = onboardingErrorOf(error);
                    publish({
                        ...rest,
                        available: false,
                        ...(message === undefined ? {} : { error: message }),
                    });
                }
            })
            .finally(() => {
                if (controller === active) controller = undefined;
                if (!active.signal.aborted && !disposed && listeners.size)
                    retry = setTimeout(start, 1_000);
            });
    };
    const stop = (): void => {
        controller?.abort();
        controller = undefined;
        completion?.abort();
        completion = undefined;
        if (completionRetry) clearTimeout(completionRetry);
        completionRetry = undefined;
        gateAction?.abort();
        gateAction = undefined;
        gatePending = undefined;
        gatesCompletion?.abort();
        gatesCompletion = undefined;
        if (gatesRetry) clearTimeout(gatesRetry);
        gatesRetry = undefined;
        if (gatePoll) clearTimeout(gatePoll);
        gatePoll = undefined;
        snapshot = { ...snapshot, available: false, pending: false };
        mobileUnsubscribe?.();
        mobileUnsubscribe = undefined;
        if (retry) clearTimeout(retry);
        retry = undefined;
    };
    return {
        mobile,
        computer,
        get: () => snapshot,
        onboardingBegin() {
            setupActive = true;
            setupSynchronize();
        },
        gateContinue(gateId) {
            const flow = snapshot.flow;
            const gate = flow?.current;
            if (flow?.finishing) {
                if (gate?.id === gateId && flow.error && !gatesCompletion) {
                    gateError = undefined;
                    publish(snapshot, true);
                    gatesSynchronize(true);
                }
                return;
            }
            if (!gate || gate.id !== gateId || gatePending !== undefined) return;
            gateRun(gateId, (signal) => gateLeaveOrSkip(gateId, signal));
        },
        gateBack() {
            const flow = snapshot.flow;
            if (
                !flow?.current ||
                flow.finishing ||
                flow.previous === undefined ||
                gatePending !== undefined
            )
                return;
            returnTo ??= flow.current.id;
            pinned = flow.previous;
            gateError = undefined;
            publish(snapshot, true);
            setupSynchronize();
        },
        onboardingFinishWithoutChat() {
            const flow = snapshot.flow;
            if (!flow?.finishing || !flow.canFinishWithoutChat) return;
            gatesCompletion?.abort();
            gatesFinish();
        },
        inviteEmailUpdate(value) {
            const { error: _cleared, ...invites } = snapshot.invites;
            publish({ ...snapshot, invites: { ...invites, email: value } }, true);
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
                publish({ ...snapshot, pluginDialog: { kind: "job", job: dialog.job } }, true);
                return;
            }
            // Without the App, the token is the only way in, so its form is the dialog.
            const form = pluginBrowserSignIn(HAPPY_AGENT_PLUGIN_GITHUB)
                ? undefined
                : pluginFormFor(HAPPY_AGENT_PLUGIN_GITHUB);
            publish(
                {
                    ...snapshot,
                    pluginDialog: { kind: "github", waiting: false, ...(form ? { form } : {}) },
                },
                true,
            );
        },
        pluginDialogClose() {
            if (!snapshot.pluginDialog) return;
            const { pluginDialog: _closed, ...rest } = snapshot;
            publish(rest, true);
            const active = controller;
            if (active && !disposed) void reconcile(active.signal).catch(() => undefined);
        },
        pluginDialogBack() {
            const dialog = snapshot.pluginDialog;
            if (!dialog?.form) return;
            if (dialog.kind === "github" && !pluginBrowserSignIn(HAPPY_AGENT_PLUGIN_GITHUB)) return;
            const { form: _left, ...rest } = dialog;
            publish({ ...snapshot, pluginDialog: rest }, true);
        },
        pluginFormOpen(pluginId) {
            const dialog = snapshot.pluginDialog;
            const form = pluginFormFor(pluginId);
            if (!dialog || !form) return;
            publish({ ...snapshot, pluginDialog: { ...dialog, form } }, true);
        },
        pluginFormMethodSelect(methodId) {
            const dialog = snapshot.pluginDialog;
            if (!dialog?.form || dialog.form.methodId === methodId) return;
            const form = pluginFormFor(dialog.form.pluginId, methodId);
            if (form) publish({ ...snapshot, pluginDialog: { ...dialog, form } }, true);
        },
        pluginFormValueUpdate(key, value) {
            const dialog = snapshot.pluginDialog;
            if (!dialog?.form) return;
            const { refusal: _cleared, ...form } = dialog.form;
            publish(
                {
                    ...snapshot,
                    pluginDialog: {
                        ...dialog,
                        form: { ...form, values: new Map(form.values).set(key, value) },
                    },
                },
                true,
            );
        },
        pluginFormSubmit() {
            const dialog = snapshot.pluginDialog;
            const form = dialog?.form;
            if (!dialog || !form || snapshot.pluginConnecting !== undefined || disposed) return;
            const { refusal: _cleared, ...sent } = form;
            publish(
                {
                    ...snapshot,
                    pluginConnecting: form.pluginId,
                    pluginDialog: { ...dialog, form: sent },
                },
                true,
            );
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
                    publish(rest, true);
                    const active = controller;
                    if (active) void reconcile(active.signal).catch(() => undefined);
                });
        },
        pluginSignInOpen(pluginId, target) {
            const gate = snapshot.flow?.current;
            if (gate?.kind !== "plugins" || snapshot.pluginConnecting !== undefined || disposed)
                return;
            const dialog = snapshot.pluginDialog;
            if (dialog?.kind === "github") {
                const { error: _cleared, ...github } = dialog;
                snapshot = { ...snapshot, pluginDialog: github };
            }
            publish({ ...snapshot, pluginConnecting: pluginId }, true);
            void (async () => {
                const plugins = pluginsOf();
                const method = pluginBrowserSignIn(pluginId);
                if (!method) {
                    const name = plugins.get().plugins.find((entry) => entry.id === pluginId)?.name;
                    throw new UserError(
                        `${name ?? "This plugin"} has no sign-in in the browser on this server.`,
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
                        if (current?.kind === "github")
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
                    publish(rest, true);
                });
        },
        onboardingRead() {
            const active = controller;
            if (active && !disposed) void reconcile(active.signal).catch(() => undefined);
        },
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
            mobile[Symbol.dispose]();
            computer[Symbol.dispose]();
            listeners.clear();
        },
    };
}
