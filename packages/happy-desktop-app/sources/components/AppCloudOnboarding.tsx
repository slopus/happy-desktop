import { formatList, t } from "happy-desktop-i18n";
import { useCallback, useSyncExternalStore } from "react";
import {
    type HappyAgentClockStore,
    type HappyAgentGithubCliSnapshot,
    type HappyAgentGithubCliStore,
    type HappyAgentOnboardingComputerSnapshot,
    type HappyAgentThisComputerSnapshot,
    type HappyAgentCloudProvidersStore,
    type HappyAgentOnboardingGate,
    type HappyCloudOnboardingChatStepCopy,
    type HappyAgentOnboardingSnapshot,
    type HappyAgentOnboardingStore,
    type HappyAgentPaymentsStore,
    type HappyAgentProvidersStore,
    type HappyAgentPluginsStore,
    type HappyAgentProfileSnapshot,
    type HappyAgentProfileStore,
    happyAgentThisComputerIdOf,
} from "happy-desktop-state";
import {
    CloudOnboardingChatStep,
    type CloudOnboardingChatStepKind,
    type CloudOnboardingChatStepProps,
    type CloudOnboardingChatStepResult,
    type CloudOnboardingComputerCommand,
    type CloudOnboardingComputerOs,
    type CloudOnboardingComputerProgress,
    type CloudOnboardingComputerRow,
    CloudOnboardingScreen,
    cloudOnboardingChatCardShown,
    HappyAgentPluginProviderDialog,
    type CloudOnboardingScreenProps,
    type CloudOnboardingStep,
    type CloudOnboardingStepGroup,
    type ThemeMode,
} from "happy-desktop-ui";
import type { AppHappyAgentSetup } from "../AppHappyAgentView";
import { AppCustomProviderDialog } from "../views/AppHappyAgentSettingsView";
import {
    appCloudDiscovered,
    appAnthropicEndpointAdd,
    appCloudProviderDialogProps,
    appCloudProviderRows,
    appPluginProviderDialogProps,
} from "./appCloudProviderConnect";
import { methodText, moneyText } from "../views/AppPaymentsSettings";
import { useAppCloudPhoneSignIn } from "./appCloudPhoneSignIn";
import { cloudOnboardingToolsDialog, cloudOnboardingToolsView } from "./AppCloudOnboardingTools";

function stepLabel(kind: HappyAgentOnboardingGate["kind"]): string {
    const words = t().app.cloudOnboarding;
    const labels: Readonly<Record<HappyAgentOnboardingGate["kind"], string>> = {
        profile: words.profile,
        inference: words.ai,
        plugins: words.tools,
        computer: words.computer,
        teammates: words.team,
        mobileApp: words.phone,
        notifications: words.notifications,
        paymentMethod: words.payment,
        payment: words.credit,
        unknown: t().common.word.more,
    };
    return labels[kind];
}

/*
 * The bar's groups and steps are shared objects, so their labels are read when
 * the bar is drawn, in the window's language, rather than when this module loads.
 */

/** Creating the server and the creator's profile: one segment of the bar. */
const SERVER_GROUP: CloudOnboardingStepGroup = {
    id: "server-group",
    get label() {
        return t().app.cloudOnboarding.serverGroup;
    },
};
/** What the server's agents can use: one segment of the bar. */
const SETUP_GROUP: CloudOnboardingStepGroup = {
    id: "setup-group",
    get label() {
        return t().app.cloudOnboarding.setupGroup;
    },
};

/**
 * How a gate stands on the bar: in a group's segment, left off it (the phone,
 * a last screen once the bar is full), or as its own segment. Only the bar is
 * grouped; every gate is still its own page, in the server's order.
 */
const STEP_BAR: Readonly<
    Partial<
        Record<HappyAgentOnboardingGate["kind"], Pick<CloudOnboardingStep, "group" | "barHidden">>
    >
> = {
    profile: { group: SERVER_GROUP },
    inference: { group: SETUP_GROUP },
    plugins: { group: SETUP_GROUP },
    computer: { group: SETUP_GROUP },
    mobileApp: { barHidden: true },
};

/** Creating the server: step 0, before the server has steps of its own. */
function serverStep(done: boolean): CloudOnboardingStep {
    return {
        id: "server",
        get label() {
            return t().app.cloudOnboarding.createServer;
        },
        group: SERVER_GROUP,
        done,
    };
}

/**
 * The steps a server about to be created is drawn with on step 0, before
 * it exists to say its own; the one place they are listed.
 */
const SERVER_STEPS_EXPECTED: readonly HappyAgentOnboardingGate["kind"][] = [
    "profile",
    "computer",
    "inference",
    "plugins",
    "teammates",
    "mobileApp",
];

/** Step 0's bar: creating the server, then the steps it is expected to ask. */
export const appCloudServerCreateSteps: readonly CloudOnboardingStep[] = [
    serverStep(false),
    ...SERVER_STEPS_EXPECTED.map(
        (kind): CloudOnboardingStep => ({
            id: kind,
            get label() {
                return stepLabel(kind);
            },
            done: false,
            ...STEP_BAR[kind],
        }),
    ),
];

const noopSubscribe = () => () => undefined;
const noSnapshot = () => undefined;
function useStepStore<T>(
    store: { subscribe(listener: () => void): () => void; get(): T } | undefined,
) {
    const get = store?.get ?? noSnapshot;
    return useSyncExternalStore<T | undefined>(store?.subscribe ?? noopSubscribe, get, get);
}

/**
 * The payments store as a payment step reads it: while it is read, the
 * window's focus coming back says the reader is back from any Stripe page
 * the step sent them to (`openedReturn`), so a page they closed unfinished
 * gives the step its own action back. One per store, so React sees one
 * subscription.
 */
const returning = new WeakMap<HappyAgentPaymentsStore, HappyAgentPaymentsStore>();
function paymentsReturning(store: HappyAgentPaymentsStore): HappyAgentPaymentsStore {
    let read = returning.get(store);
    if (!read) {
        read = {
            ...store,
            subscribe(listener) {
                const release = store.subscribe(listener);
                window.addEventListener("focus", store.openedReturn);
                return () => {
                    window.removeEventListener("focus", store.openedReturn);
                    release();
                };
            },
        };
        returning.set(store, read);
    }
    return read;
}

/** Why the plugins step's Continue waits: the required plugins still to connect, by name. */
function pluginsFootnote(
    gate: Extract<HappyAgentOnboardingGate, { readonly kind: "plugins" }>,
): string {
    const left = gate.plugins.filter((plugin) => plugin.required && !plugin.active);
    if (left.length === 0) return t().app.cloudOnboarding.connectPlugin;
    return t().app.cloudOnboarding.connectPlugins({
        plugins: formatList(left.map((plugin) => plugin.name)),
    });
}

type ComputerGate = Extract<HappyAgentOnboardingGate, { readonly kind: "computer" }>;

/** The system this app runs on, which names "Connect this Mac". */
function hostOs(): CloudOnboardingComputerOs {
    const platform = (
        (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
            ?.platform ?? navigator.platform
    ).toLowerCase();
    if (platform.startsWith("mac")) return "mac";
    if (platform.startsWith("win")) return "windows";
    return "linux";
}

/** Whether the reader may act on the step on screen, where the flow says. */
function readerActs(stance: string | undefined): boolean {
    return stance === undefined || stance === "act";
}

/** The GitHub CLI's sign-in on this computer as the code card offers it: nothing without one. */
function quickStartView(
    cli: HappyAgentGithubCliSnapshot,
    store: HappyAgentGithubCliStore,
): Pick<Extract<CloudOnboardingScreenProps["view"], { readonly kind: "plugins" }>, "quickStart"> {
    if (cli.state !== "offered" && cli.state !== "importing" && cli.state !== "imported") return {};
    return {
        quickStart: {
            state: cli.state,
            ...(cli.account ? { account: cli.account } : {}),
            ...(cli.error ? { error: cli.error } : {}),
            onUse: store.signInImport,
        },
    };
}

function computerOs(os: string | null): CloudOnboardingComputerRow["os"] {
    return os === "macos" ? "mac" : os === "linux" || os === "windows" ? os : "other";
}

function computerRow(entry: ComputerGate["computers"][number]): CloudOnboardingComputerRow {
    return {
        id: entry.id,
        name: entry.name,
        os: computerOs(entry.os),
        state:
            entry.status === "online"
                ? { kind: entry.runsWork ? "online" : "unsupported" }
                : entry.status === "enrolling"
                  ? { kind: "joining" }
                  : { kind: "offline" },
    };
}

/** How far "Use this Mac" got, where the app runs this computer itself. */
function thisComputerProgress(
    local: HappyAgentThisComputerSnapshot,
): CloudOnboardingComputerProgress {
    const { state } = local;
    switch (state.kind) {
        case "none":
            if (local.pending) return { kind: "working", label: t().app.cloudOnboarding.preparing };
            if (local.error) return { kind: "failed", reason: local.error };
            return { kind: "idle" };
        case "starting":
            return { kind: "working", label: t().app.thisComputer.starting };
        case "joining":
            return { kind: "working", label: t().app.thisComputer.joining };
        case "connecting":
            // The runner tries again by itself; why the last try failed is said meanwhile.
            return {
                kind: "working",
                label: state.detail?.replace(/[.…]+$/u, "") || t().app.cloudOnboarding.connecting,
            };
        case "connected":
            return { kind: "connected" };
        case "revoked":
            return {
                kind: "failed",
                reason: t().app.cloudOnboarding.computerRevoked,
            };
        case "failed":
            return { kind: "failed", reason: state.error };
    }
}

function computerCommand(
    command: HappyAgentOnboardingComputerSnapshot["command"],
): CloudOnboardingComputerCommand {
    switch (command.step) {
        case "ready":
            return { kind: "ready", unix: command.unix, windows: command.windows };
        case "failed":
            return { kind: "failed", error: command.error };
        case "none":
        case "minting":
            return { kind: "minting" };
    }
}

/** What a step is drawn from: the server's onboarding and the stores its steps use. */
interface AppCloudOnboardingStepInput {
    readonly chat?: true;
    readonly store: HappyAgentOnboardingStore;
    readonly snapshot: HappyAgentOnboardingSnapshot;
    readonly profile: HappyAgentProfileStore;
    readonly profileSnapshot: HappyAgentProfileSnapshot;
    readonly cloudProviders?: () => HappyAgentCloudProvidersStore | undefined;
    readonly plugins?: () => HappyAgentPluginsStore | undefined;
    readonly payments?: () => HappyAgentPaymentsStore | undefined;
    readonly providers?: () => HappyAgentProvidersStore;
    readonly serverLabel?: string;
    readonly placeholderSeed: string;
    readonly onExternalOpen?: (url: string) => void;
    /**
     * The agent's own words for the step's action, where it gave them; an
     * amount the action adds stays beside them.
     */
    readonly primaryLabel?: string;
}

/**
 * One gate of a Happy Cloud server's onboarding as a screen draws it: its
 * view, with each of its actions handed to the store that owns it, and the
 * dialogs it opens. Nothing where there is no gate to draw, which is how a
 * chat card that is not the step on screen, or whose server is still
 * connecting, calls it: the same card, mounted for its step's whole life,
 * only reads the stores while its step is open.
 */
function useAppCloudOnboardingStep(
    input: AppCloudOnboardingStepInput | undefined,
    gate: HappyAgentOnboardingGate | undefined,
) {
    const flow = input?.snapshot.flow;
    const finishing = flow?.screen === "finishing";
    const gateError = finishing ? undefined : flow?.error;
    const providersStore = gate?.kind === "inference" ? input?.cloudProviders?.() : undefined;
    const providers = useStepStore(providersStore);
    // In the chat's card ChatGPT's sign-in waits for the browser in its row, so
    // it has an add of its own: every other provider can be added meanwhile.
    const chatGptStore = input?.chat ? providersStore?.signInApart() : undefined;
    const chatGpt = useStepStore(chatGptStore);
    const pluginDialog =
        providers && providersStore
            ? appPluginProviderDialogProps(providers, providersStore)
            : undefined;
    // The team's own providers, for the Custom tile, where the reader may add one.
    const customStore = providers?.teamAllowed ? input?.providers?.() : undefined;
    const custom = useStepStore(customStore);
    const customCreate = customStore
        ? () => {
              providersStore?.addClose();
              customStore.customProviderCreateOpen();
          }
        : undefined;
    const pluginsStore = gate?.kind === "plugins" ? input?.plugins?.() : undefined;
    const plugins = useStepStore(pluginsStore);
    const paymentsStore =
        gate?.kind === "paymentMethod" || gate?.kind === "payment"
            ? input?.payments?.()
            : undefined;
    const payments = useStepStore(paymentsStore && paymentsReturning(paymentsStore));
    const cardBonus = useStepStore(
        gate?.kind === "paymentMethod" ? input?.store.cardBonus : undefined,
    )?.promotion;
    // The AI step and the chat's code card import from this computer, as the
    // computer step left it, each from its own look.
    const imports = gate?.kind === "inference" || (gate?.kind === "plugins" && input?.chat);
    const computerStore = gate?.kind === "computer" || imports ? input?.store.computer : undefined;
    const computer = useStepStore(computerStore);
    const thisComputerStore = computerStore?.thisComputer;
    const thisComputer = useStepStore(thisComputerStore);
    // The chat's card about this computer asks for the look itself, on its
    // Continue, so the host asks for access in its own sheet while the card
    // that said why is still there. The card grants nothing.
    const agrees =
        gate?.kind === "computer" && input?.chat === true && thisComputerStore?.works === true;
    const discoveryStore =
        (gate?.kind === "inference" || agrees) && !computer?.remote && readerActs(flow?.stance)
            ? thisComputerStore?.discovery
            : undefined;
    const discovery = useStepStore(discoveryStore);
    const cliStore =
        gate?.kind === "plugins" && readerActs(flow?.stance) && !computer?.remote
            ? thisComputerStore?.githubCli
            : undefined;
    const cli = useStepStore(cliStore);
    if (!input || !flow || !gate) return undefined;
    // The chat's AI card looks at this computer by itself, once it is connected:
    // once, never over a sign-in under way, and never for a card that is done.
    // Its message already waited for that look (`cardLook`), where it could run.
    // The card about this computer asks for that same look first, on its
    // Continue alone, never by itself; the AI card then finds it asked for.
    const looks =
        input.chat &&
        gate.kind === "inference" &&
        discoveryStore &&
        discovery &&
        thisComputerStore?.works === true &&
        thisComputer?.state.kind === "connected" &&
        (gate.blocking || (gate.status !== "done" && gate.status !== "skipped")) &&
        !providers?.add &&
        !chatGpt?.add &&
        !discovery.searched &&
        !discovery.sending &&
        !discovery.error &&
        (discovery.scopes.team || discovery.scopes.personal) &&
        (discovery.status === "unknown" || discovery.status === "none")
            ? { store: discoveryStore, ready: discovery.status === "none" }
            : undefined;
    const here =
        thisComputerStore && thisComputer
            ? {
                  progress: thisComputerProgress(thisComputer),
                  os: hostOs(),
                  connect: thisComputerStore.thisComputerConnect,
              }
            : undefined;
    const props = input;
    const { store, profile, profileSnapshot } = props;
    const pending = flow.pending === gate.id;
    const done = !gate.blocking && (gate.status === "done" || gate.status === "skipped");
    const words = t().app.cloudOnboarding;
    const proceed = {
        label: t().common.action.continue,
        busy: pending,
        disabled: !done,
        onSelect: () => store.gateContinue(gate.id),
    };
    // A blocker can be deferred only while the walk has somewhere else to go.
    const skip = { disabled: flow.pending !== undefined, onSelect: () => store.gateSkip(gate.id) };
    const open = (url: string) =>
        props.onExternalOpen ? props.onExternalOpen(url) : window.open(url, "_blank", "noopener");
    const tools =
        gate.kind === "plugins"
            ? cloudOnboardingToolsView({
                  gate,
                  plugins,
                  // A server whose health does not say it serves plugins has no
                  // store: its plugins are listed from the gate, not offered.
                  connectable: pluginsStore !== undefined,
                  snapshot: props.snapshot,
                  store,
                  open,
              })
            : undefined;
    const page = ((): Pick<
        CloudOnboardingScreenProps,
        "view" | "action" | "footnote" | "alternative"
    > => {
        if (flow.stance && flow.stance !== "act")
            return {
                view: {
                    kind: "notice",
                    reason: flow.stance,
                    step: stepLabel(gate.kind),
                    owners: flow.owners,
                },
            };
        const photo = {
            busy: profileSnapshot.saving,
            loading: profileSnapshot.loading,
            name: profileSnapshot.name,
            // The person's own pick once their first save has created them.
            placeholderSeed: profileSnapshot.userId ?? props.placeholderSeed,
            photoOpening: profileSnapshot.photoActivity === "opening",
            ...(profileSnapshot.photoCrop ? { photoCrop: profileSnapshot.photoCrop } : {}),
            ...(profileSnapshot.photoError ? { photoError: profileSnapshot.photoError } : {}),
            onNameChange: profile.displayNameUpdate,
            onPhotoCropCancel: profile.photoCropCancel,
            onPhotoCropConfirm: (region: Parameters<typeof profile.photoCropConfirm>[0]) =>
                void profile.photoCropConfirm(region),
        };
        // The stored photo, else the one the sign-in suggests, which the step's
        // Continue stores; its ThumbHash stands in until its bytes are read.
        const shown = profileSnapshot.photo ?? profileSnapshot.suggestedPhoto;
        const shownPhoto = {
            ...(shown?.imageUrl ? { photoUrl: shown.imageUrl } : {}),
            ...(shown ? { photoThumbhash: shown.thumbhash } : {}),
            ...(profileSnapshot.photo
                ? { onPhotoRemove: () => void profile.photoRemove() }
                : profileSnapshot.suggestedPhoto
                  ? { onPhotoRemove: profile.suggestedPhotoRemove }
                  : {}),
        };
        switch (gate.kind) {
            case "profile": {
                const create = async () => {
                    // On a saved profile with nothing changed, there is nothing to send.
                    if (
                        !profileSnapshot.saved ||
                        profileSnapshot.dirty ||
                        profileSnapshot.photoStaged ||
                        profileSnapshot.suggestedPhoto
                    )
                        await profile.profileCreate();
                    if (!profile.get().saveError) store.gateContinue(gate.id);
                };
                const named = profileSnapshot.name.trim() !== "";
                return {
                    view: {
                        kind: "profile",
                        ...photo,
                        ...(profileSnapshot.photoStaged
                            ? {
                                  photoUrl: profileSnapshot.photoStaged.imageUrl,
                                  onPhotoRemove: profile.photoStagedRemove,
                              }
                            : shownPhoto),
                        ...((profileSnapshot.saveError ?? gateError)
                            ? { message: profileSnapshot.saveError ?? gateError }
                            : {}),
                        onSubmit: () => void (named ? create() : undefined),
                        onPhotoChoose: (file: File) => void profile.photoStageChoose(file),
                    },
                    action: {
                        label: props.primaryLabel ?? t().common.action.continue,
                        busy: profileSnapshot.saving || pending,
                        disabled: !named || profileSnapshot.loading,
                        onSelect: () => void create(),
                    },
                    footnote: words.addName,
                };
            }
            case "inference": {
                // The setup screen's dialog has its own button for the page; the chat's
                // card says the browser is open, so it opens there by itself.
                const browserOpen = input.chat ? (url: string) => void open(url) : undefined;
                const dialog =
                    providers && providersStore
                        ? appCloudProviderDialogProps(
                              providers,
                              providersStore,
                              props.serverLabel ?? words.thisServer,
                              props.onExternalOpen,
                              true,
                              browserOpen,
                          )
                        : undefined;
                const signIn =
                    chatGpt && chatGptStore
                        ? appCloudProviderDialogProps(
                              chatGpt,
                              chatGptStore,
                              props.serverLabel ?? words.thisServer,
                              props.onExternalOpen,
                              true,
                              browserOpen,
                          )
                        : undefined;
                const rows = appCloudProviderRows(
                    providers,
                    providersStore,
                    custom,
                    customCreate,
                    // New sign-ins go to the team when the reader may add for it.
                    undefined,
                    {
                        signedIn: gate.signedIn,
                        rechecking: props.snapshot.rechecking === true,
                        customEdit: customStore
                            ? (providerId) => {
                                  providersStore?.addClose();
                                  customStore.customProviderEditOpen(providerId);
                              }
                            : undefined,
                        ...(browserOpen ? { browserOpen } : {}),
                        ...(chatGpt && chatGptStore
                            ? { chatGpt: { store: chatGptStore, providers: chatGpt } }
                            : {}),
                    },
                );
                // What a look at this computer found goes under its provider.
                const discovered = appCloudDiscovered(
                    rows,
                    providers,
                    discovery,
                    discoveryStore,
                    input.chat ? "onboarding" : undefined,
                    here,
                    looks !== undefined,
                );
                const error =
                    gateError ??
                    providers?.saveError?.message ??
                    providers?.error?.message ??
                    // Automatic discovery is optional. Its diagnostics do not belong on the
                    // card. Keep errors from explicit imports, sign-ins and saves visible.
                    (input.chat && discovery?.mode !== "import" ? undefined : discovery?.error);
                return {
                    view: {
                        kind: "inference",
                        ...discovered,
                        ...(dialog ? { dialog } : {}),
                        ...(signIn ? { signIn } : {}),
                        ...(error ? { error } : {}),
                    },
                    action: {
                        ...proceed,
                        disabled: proceed.disabled || !!providers?.credentialsSaving.size,
                    },

                    ...(gate.requirement === "required"
                        ? { footnote: done ? null : words.connectOne }
                        : {}),
                };
            }
            case "plugins":
                return {
                    view: {
                        kind: "plugins",
                        ...tools!,
                        ...(cli && cliStore ? quickStartView(cli, cliStore) : {}),
                        ...((gateError ?? tools?.error)
                            ? { error: gateError ?? tools?.error }
                            : {}),
                    },
                    action: proceed,

                    footnote: pluginsFootnote(gate),
                };
            case "computer": {
                const os = hostOs();
                const local = computer ?? store.computer.get();
                // A server that does not say who the reader is reads as a member.
                const reader = gate.owner === true ? "owner" : "member";
                const owner = flow.owners[0] ?? words.anOwner;
                // Where the app runs this computer itself, the step asks to use
                // it and moves on by itself once it is connected; "Advanced"
                // is the remote setup.
                if (thisComputerStore && thisComputer && !local.remote) {
                    const linked = thisComputer.state.kind;
                    // The chat's card: the look was asked for, and the host
                    // asks for access in its own sheet before it runs.
                    const asking =
                        agrees &&
                        discovery !== undefined &&
                        (discovery.sending === "search" ||
                            discovery.status === "waiting" ||
                            discovery.status === "running");
                    // Connected and moving on: the button keeps its spinner until the next step.
                    const progress =
                        linked === "connected" && pending
                            ? ({ kind: "working", label: words.continuing } as const)
                            : // The shell connects this computer by itself and tries again
                              // by itself, so the chat's card waits for no connection it
                              // did not ask for: its Continue stays open meanwhile.
                              agrees && linked === "connecting" && !asking
                              ? ({ kind: "idle" } as const)
                              : thisComputerProgress(thisComputer);
                    return {
                        view: {
                            kind: "computer",
                            reader,
                            required: gate.requirement === "required",
                            shared: gate.shared,
                            hostOs: os,
                            setup: "app",
                            computers: [],
                            progress,
                            ...(thisComputerStore.withoutSandbox ? { withoutSandbox: true } : {}),
                            ...(asking ? { asking: true as const } : {}),
                            onUse:
                                agrees && discoveryStore
                                    ? () => {
                                          // Usually connected already. One the server removed,
                                          // or that failed, is connected again first; the look
                                          // is kept until it has joined.
                                          if (
                                              linked === "none" ||
                                              linked === "revoked" ||
                                              linked === "failed"
                                          )
                                              store.computer.thisComputerUse();
                                          discoveryStore.searchStart("onboarding");
                                      }
                                    : store.computer.thisComputerUse,
                            onRemote: () => store.computer.remoteUpdate(true),
                        },
                        // On a step already done, Continue; otherwise the
                        // step's own button, which moves on once connected.
                        ...(progress.kind === "connected" && done && !pending
                            ? { action: proceed }
                            : {}),
                    };
                }
                return {
                    view: {
                        kind: "computer",
                        reader,
                        required: gate.requirement === "required",
                        shared: gate.shared,
                        hostOs: os,
                        access: local.access,
                        command: computerCommand(local.command),
                        computers: gate.computers.map(computerRow),
                        ...(thisComputerStore
                            ? {
                                  onLocal: () => store.computer.remoteUpdate(false),
                                  // The chat's card is about this computer under the command's
                                  // dialog too, so its button uses it from there as well.
                                  onUse: () => {
                                      store.computer.remoteUpdate(false);
                                      store.computer.thisComputerUse();
                                  },
                              }
                            : {}),
                    },
                    action: proceed,

                    footnote: reader === "owner" ? words.runCommand : words.askOwner({ owner }),
                };
            }
            case "teammates": {
                const invites = props.snapshot.invites;
                return {
                    view: {
                        kind: "teammates",
                        email: invites.email,
                        busy: invites.creating === "email",
                        invites: invites.sent,
                        ...(invites.link ? { link: invites.link } : {}),
                        linkBusy: invites.creating === "link",
                        ...((invites.error ?? gateError)
                            ? { error: invites.error ?? gateError }
                            : {}),
                        onEmailChange: store.inviteEmailUpdate,
                        onInvite: store.inviteEmailSend,
                        onLinkCreate: store.inviteLinkCreate,
                    },
                    action: proceed,

                    footnote: words.invite,
                };
            }
            case "mobileApp":
                return {
                    view: {
                        kind: "mobileApp",
                        appStoreUrl: gate.appStoreUrl,
                        playStoreUrl: gate.playStoreUrl,
                        registered: gate.phone || gate.status === "done",
                        ...(profileSnapshot.email ? { email: profileSnapshot.email } : {}),
                    },
                    action: proceed,

                    footnote: words.signInPhone,
                };
            // Consent to mobile notifications, shared by every device the
            // reader uses this server on; the phone asks for its permission.
            case "notifications":
                return {
                    view: { kind: "notice", reason: "notifications", step: stepLabel(gate.kind) },
                    action: done
                        ? proceed
                        : {
                              label: t().onboarding.chatStepMore.notificationsTurnOn,
                              busy: pending,
                              disabled: flow.pending !== undefined,
                              onSelect: () => store.notificationsConsentGrant(gate.id),
                          },
                };
            case "paymentMethod":
            case "payment": {
                // Without the server's payments, or where they turn out to be
                // off for this reader, the step cannot be done from here.
                if (!paymentsStore || !payments || (!payments.loading && !payments.available))
                    return {
                        view: {
                            kind: "notice",
                            reason: "unavailable",
                            step: stepLabel(gate.kind),
                        },
                    };
                const account = payments.account;
                const kind = gate.kind === "paymentMethod" ? "setup" : "topUp";
                const waiting =
                    !done && (payments.redirecting === kind || payments.opened === kind);
                // Either way Stripe's page opens in another window or tab.
                const target = { opens: "outside", open } as const;
                const error = payments.actionError?.message ?? payments.error?.message ?? gateError;
                const promotion =
                    // What credit buys shows whenever the server runs the bonus;
                    // the bonus itself only while this reader can still claim it.
                    gate.kind === "paymentMethod" && cardBonus
                        ? {
                              promotion: {
                                  ...(cardBonus.status === "available"
                                      ? {
                                            offer: {
                                                headline: cardBonus.headline,
                                                credit: moneyText(cardBonus.reward.credit, true),
                                                expiresInDays: cardBonus.reward.expiresInDays,
                                            },
                                        }
                                      : {}),
                                  perks: cardBonus.perks,
                              },
                          }
                        : {};
                const common = {
                    kind: "payment",
                    method: account?.paymentMethod ? methodText(account.paymentMethod) : null,
                    balance: account ? moneyText(account.balance) : null,
                    testMode: account?.mode === "test",
                    waiting,
                    ...(error ? { error } : {}),
                } as const;
                if (gate.kind === "paymentMethod")
                    return {
                        view: {
                            ...common,
                            ask: "method",
                            detail: words.cardDetail,
                            ...promotion,
                        },
                        // Stripe reports back to the server; the gate's own status
                        // moves the page on, so the action is Continue once it is done.
                        action: done
                            ? proceed
                            : {
                                  label: props.primaryLabel ?? words.addCard,
                                  // Still reading the account: a spinner on the
                                  // action, not a button that silently does nothing.
                                  busy: payments.redirecting === "setup" || payments.loading,
                                  onSelect: () => paymentsStore.methodSetup(target),
                              },
                    };
                // The server's amounts, in its currency; the one picked in
                // Settings stands when it is one of them, else the middle one.
                const currency = gate.currency || account?.currency || "usd";
                const preset = payments.topUp.preset;
                const selected =
                    typeof preset === "number" && gate.amounts.includes(preset)
                        ? preset
                        : gate.amounts[Math.floor(gate.amounts.length / 2)];
                return {
                    view: {
                        ...common,
                        ask: "credit",
                        required: gate.requiredForInference,
                        detail: words.creditDetail,
                        amounts: gate.amounts.map((minor) => ({
                            id: String(minor),
                            label: moneyText({ minor, currency }, true),
                        })),
                        ...(selected !== undefined ? { amount: String(selected) } : {}),
                        onAmountSelect: (id: string) => paymentsStore.topUpPresetSelect(Number(id)),
                    },
                    action: done
                        ? proceed
                        : {
                              label: ((amount) =>
                                  props.primaryLabel
                                      ? amount
                                          ? `${props.primaryLabel} · ${amount}`
                                          : props.primaryLabel
                                      : amount
                                        ? words.addAmount({ amount })
                                        : words.addCredit)(
                                  selected !== undefined
                                      ? moneyText({ minor: selected, currency }, true)
                                      : undefined,
                              ),
                              busy: payments.redirecting === "topUp" || payments.loading,
                              disabled: selected === undefined,
                              onSelect: () => {
                                  if (preset !== selected && selected !== undefined)
                                      paymentsStore.topUpPresetSelect(selected);
                                  paymentsStore.topUpSubmit(target);
                              },
                          },

                    footnote: words.pickAmount,
                };
            }
            case "unknown":
                return {
                    view: { kind: "notice", reason: "unavailable", step: stepLabel(gate.kind) },
                };
        }
    })();
    const screen: Pick<
        CloudOnboardingScreenProps,
        "view" | "action" | "skip" | "footnote" | "alternative"
    > = { ...page, ...(flow.skipUnavailable ? {} : { skip }) };
    const dialogs = (
        <>
            {tools
                ? cloudOnboardingToolsDialog({
                      view: tools,
                      plugins,
                      snapshot: props.snapshot,
                      store,
                      open,
                  })
                : null}
            {pluginDialog ? <HappyAgentPluginProviderDialog {...pluginDialog} /> : null}
            {customStore && custom ? (
                <AppCustomProviderDialog
                    endpointImages={providers?.endpointImages === true}
                    onAnthropicAdd={appAnthropicEndpointAdd(providers, providersStore, () =>
                        customStore.customProviderEditorClose(),
                    )}
                    snapshot={custom}
                    store={customStore}
                />
            ) : null}
        </>
    );
    return {
        gate,
        flow,
        screen,
        dialogs,
        done,
        finishing,
        proceed,
        /** This computer's look, to be started once the chat's card can be seen. */
        look: looks?.ready
            ? looks.store.searchOnce
            : cliStore && cli?.state === "unknown" && thisComputer?.state.kind === "connected"
              ? cliStore.lookOnce
              : undefined,
    };
}

/**
 * A Happy Cloud server's onboarding: the gate the server puts on screen, drawn
 * by `CloudOnboardingScreen`, with each step's action handed to the store that
 * owns it. Which gate shows and whether it may be skipped is the server's.
 */
export function AppCloudOnboarding(
    props: AppCloudOnboardingStepInput & {
        readonly appearance: ThemeMode;
        /** Counts the phone's code down. */
        readonly clock?: HappyAgentClockStore;
    },
) {
    // The boundary draws this only while the server has a gate on screen.
    const step = useAppCloudOnboardingStep(props, props.snapshot.flow?.current);
    const { phone, shown } = useAppCloudPhoneSignIn(
        step?.screen.view.kind === "mobileApp" ? props.store.phonePairing : undefined,
        props.clock,
    );
    if (!step) return null;
    const { gate, flow, screen, dialogs, finishing, proceed } = step;
    return (
        <>
            <CloudOnboardingScreen
                appearance={props.appearance}
                currentStep={gate.id}
                steps={[
                    // Whoever created the server did so at step 0, so their
                    // bar always leads with that step, done. An owner who
                    // joined walks the server's steps without it.
                    ...(flow.creator ? [serverStep(true)] : []),
                    ...flow.sequence.map((id) => {
                        const entry = flow.gates.find((entry) => entry.id === id);
                        const kind = entry?.kind ?? "unknown";
                        return {
                            id,
                            label: stepLabel(kind),
                            ...STEP_BAR[kind],
                            done:
                                !entry?.blocking &&
                                (entry?.status === "done" || entry?.status === "skipped"),
                        };
                    }),
                ]}
                {...(props.serverLabel ? { serverLabel: props.serverLabel } : {})}
                {...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {})}
                {...screen}
                {...(screen.view.kind === "mobileApp" && phone
                    ? { view: { ...screen.view, phone } }
                    : {})}
                {...(finishing
                    ? {
                          action: { ...proceed, busy: true },
                          skip: undefined,
                          alternative: undefined,
                          completionStatus: t().app.onboarding.finishingSetup,
                      }
                    : {})}
            />
            {dialogs}
            {screen.view.kind === "mobileApp" ? <span hidden ref={shown} /> : null}
        </>
    );
}

/**
 * A setup step's card in the onboarding chat while the chat is still open:
 * one card for its step's whole life, changing in place. It waits while the
 * chat's server is connecting (`setup` absent), is live from that server's
 * own stores while its step is the one the setup is on, says it is moving on
 * once the step has what it needs, and ends on what the chat says became of
 * it (`result`), or pointing to where the step is asked again (`superseded`).
 * The server's setup counts as on screen while the card is open.
 */
export function AppCloudOnboardingChatCard(props: {
    /** The chat's server, once it is connected behind the chat. */
    readonly setup?: AppHappyAgentSetup;
    /** Whether this app connects the computer it runs on itself, until `setup` says. */
    readonly runner?: boolean;
    /** Whether this version of Windows certainly has no sandbox, until `setup` says. */
    readonly withoutSandbox?: boolean;
    /** The onboarding gate's ID, as the chat names it. */
    readonly gate: string;
    readonly kind: CloudOnboardingChatStepKind;
    readonly focus?: CloudOnboardingChatStepProps["focus"];
    /** What became of the step, as the chat's transcript says. */
    readonly result?: CloudOnboardingChatStepResult;
    /** Asked again further down. */
    readonly superseded?: true;
    /**
     * Skip, which the chat answers the card with: on every open card, from
     * the chat alone, so it is there from the card's first frame.
     */
    readonly skip?: CloudOnboardingChatStepProps["later"];
    /** Opens the instructions for linking a phone over the chat. */
    readonly handoff?: () => void;
    /** The agent's own words for the card. */
    readonly copy?: HappyCloudOnboardingChatStepCopy;
    /** Answers the card as done by this app, hidden, as the step's result. */
    readonly answer?: () => void;
    /**
     * Continue, on a card that stands until it is pressed: the same answer,
     * sent by the person instead of by itself once the step is done.
     */
    readonly proceed?: CloudOnboardingChatStepProps["proceed"];
    /** The dialog the card opens over the chat. */
    readonly form?: CloudOnboardingChatStepProps["form"];
    readonly onSignInReopen?: () => void;
    readonly onCommandCopy?: () => void;
    readonly serverLabel?: string;
    readonly placeholderSeed: string;
    readonly onExternalOpen?: (url: string) => void;
}) {
    const { setup } = props;
    const onboarding = setup?.onboarding;
    const snapshot = useStepStore(onboarding);
    const profile = useStepStore(setup?.profile);
    const open = !props.result && !props.superseded;
    const current = snapshot?.flow?.current;
    const step = useAppCloudOnboardingStep(
        setup && snapshot && profile
            ? {
                  chat: true,
                  store: setup.onboarding,
                  snapshot,
                  profile: setup.profile,
                  profileSnapshot: profile,
                  placeholderSeed: props.placeholderSeed,
                  ...(setup.cloudProviders ? { cloudProviders: setup.cloudProviders } : {}),
                  ...(setup.plugins ? { plugins: setup.plugins } : {}),
                  ...(setup.payments ? { payments: setup.payments } : {}),
                  ...(setup.providers ? { providers: setup.providers } : {}),
                  ...(props.serverLabel ? { serverLabel: props.serverLabel } : {}),
                  ...(props.onExternalOpen ? { onExternalOpen: props.onExternalOpen } : {}),
                  ...(props.copy?.primaryLabel ? { primaryLabel: props.copy.primaryLabel } : {}),
              }
            : undefined,
        // Only the open card of the step the setup is on reads that step's stores.
        open && current?.id === props.gate && snapshot?.flow?.screen !== "finishing"
            ? current
            : undefined,
    );
    // A new ref closes and reopens the walk, which itself publishes a snapshot.
    const shown = useCallback(
        (node: HTMLElement | null) => {
            if (!node || !onboarding) return undefined;
            onboarding.onboardingChatShow(true, props.gate);
            return () => onboarding.onboardingChatShow(false);
        },
        [onboarding, props.gate],
    );
    // The AI or code card looks at this computer once it can be seen, and only while it
    // still can: a card that goes first takes the look with it.
    const look = step?.look;
    const looked = useCallback(
        (node: HTMLElement | null) => {
            if (!node || !look) return undefined;
            const gone = new AbortController();
            cloudOnboardingChatCardShown(node, gone.signal).then(look, () => undefined);
            return () => gone.abort();
        },
        [look],
    );
    const thisComputer =
        props.kind === "computer" &&
        (onboarding ? onboarding.computer.thisComputer?.works : props.runner)
            ? hostOs()
            : undefined;
    // Known by the version of Windows, or from the server once this computer
    // connected. It stays said on the card once the step is done.
    const local = useStepStore(onboarding?.computer.thisComputer);
    const localId = local ? happyAgentThisComputerIdOf(local.state) : undefined;
    const withoutSandbox =
        thisComputer !== undefined &&
        (props.withoutSandbox === true ||
            onboarding?.computer.thisComputer?.withoutSandbox === true ||
            (localId !== undefined &&
                snapshot?.flow?.gates.some(
                    (gate) =>
                        gate.kind === "computer" &&
                        gate.computers.some((entry) => entry.id === localId && entry.unrestricted),
                ) === true));
    // The AI and code cards stand until their Continue, so the setup stays on
    // their step while they are open. Every other step is left by itself: a step the server counts done (or
    // skipped) is left as soon as it is, so the setup behind the chat is on
    // the step the agent asks for next by the time its card is drawn. A card
    // that is over leaves its own step, so none is left behind it.
    const leaves =
        current !== undefined &&
        (open ? !props.proceed || current.id !== props.gate : current.id === props.gate) &&
        snapshot?.flow?.screen === "walking" &&
        snapshot.flow.pending === undefined &&
        !current.blocking &&
        (current.status === "done" || current.status === "skipped")
            ? current.id
            : undefined;
    const follow = (node: HTMLElement | null) => {
        if (node && onboarding && leaves !== undefined)
            queueMicrotask(() => onboarding.gateContinue(leaves));
    };
    // The step's gate as the server last said, read by every open card: its
    // requirement, and, for notifications, which the walk does not stand on,
    // whether it is done.
    const gate = open ? snapshot?.flow?.gates.find((gate) => gate.id === props.gate) : undefined;
    // Only the phone or the server can answer mobileApp. For notifications the
    // server confirms consent here, independently of the phone’s OS permission.
    // The AI and code steps' is the person's to send, with Continue.
    const answers =
        gate?.status === "done" && gate.kind !== "mobileApp" && !props.proceed
            ? props.answer
            : undefined;
    // Going on lets go of a ChatGPT sign-in still waiting for the browser.
    const signInLeave = () => {
        if (props.kind === "inference") setup?.cloudProviders?.()?.signInApart().addClose();
    };
    const asked = props.proceed;
    const proceed =
        gate?.status === "done" && !gate.blocking && asked
            ? {
                  ...asked,
                  disabled: asked.disabled === true || snapshot?.available !== true,
                  onSelect: () => {
                      signInLeave();
                      asked.onSelect();
                  },
              }
            : undefined;
    const skip = props.skip;
    const answered = (node: HTMLElement | null) => {
        if (node && answers) queueMicrotask(answers);
    };
    return (
        <div className="happy-cloud-chat__card-live">
            {/* Always the first child, and always this one component: the
            card's own node stays the same node in every state of its step. */}
            <CloudOnboardingChatStep
                id={props.gate}
                kind={props.kind}
                {...(props.focus ? { focus: props.focus } : {})}
                {...(thisComputer ? { thisComputer } : {})}
                {...(withoutSandbox ? { withoutSandbox: true } : {})}
                {...(props.result ? { result: props.result } : {})}
                {...(props.superseded ? { superseded: true } : {})}
                {...(props.copy ? { copy: props.copy } : {})}
                {...(open && skip
                    ? {
                          later: {
                              ...skip,
                              onSelect: () => {
                                  signInLeave();
                                  skip.onSelect();
                              },
                          },
                      }
                    : {})}
                {...(proceed ? { proceed } : {})}
                {...(open && props.form ? { form: props.form } : {})}
                {...(props.onSignInReopen ? { onSignInReopen: props.onSignInReopen } : {})}
                {...(props.onCommandCopy ? { onCommandCopy: props.onCommandCopy } : {})}
                {...(gate?.requirement === "required" ? { required: true } : {})}
                {...(step
                    ? {
                          view: step.screen.view,
                          // Done: the card says it is moving on, and leaves the step.
                          ...(step.done && !props.proceed ? { complete: true } : {}),
                          ...(step.screen.action ? { action: step.screen.action } : {}),
                          ...(step.screen.alternative
                              ? { alternative: step.screen.alternative }
                              : {}),
                          ...(step.screen.footnote ? { footnote: step.screen.footnote } : {}),
                      }
                    : {})}
                {...(props.kind === "mobileApp" && open
                    ? {
                          action: {
                              label: t().onboarding.desktopMobile.linkPhoneTitle,
                              disabled: !props.handoff,
                              onSelect: () => props.handoff?.(),
                          },
                      }
                    : props.kind === "notifications" && open
                      ? {
                            // Notifications are no step the walk stands on: the
                            // card reads its gate and records consent itself.
                            action: {
                                label: t().onboarding.chatStepMore.notificationsTurnOn,
                                busy: gate !== undefined && snapshot?.flow?.pending === gate.id,
                                disabled:
                                    gate?.status !== "open" ||
                                    snapshot?.flow?.pending !== undefined,
                                onSelect: () => {
                                    if (gate?.status === "open")
                                        onboarding?.notificationsConsentGrant(gate.id);
                                },
                            },
                        }
                      : {})}
                {...(props.serverLabel ? { serverLabel: props.serverLabel } : {})}
            />
            {step?.dialogs}
            {open && onboarding ? <span hidden ref={shown} /> : null}
            {onboarding && leaves !== undefined ? <span hidden ref={follow} /> : null}
            {answers ? <span hidden ref={answered} /> : null}
            {look ? <span hidden ref={looked} /> : null}
        </div>
    );
}
