import { useSyncExternalStore } from "react";
import {
    type HappyAgentOnboardingComputerSnapshot,
    type HappyAgentThisComputerSnapshot,
    type HappyAgentCloudProvidersStore,
    type HappyAgentOnboardingGate,
    type HappyAgentOnboardingSnapshot,
    type HappyAgentOnboardingStore,
    type HappyAgentPaymentsStore,
    type HappyAgentProvidersStore,
    happyAgentMoneyExponent,
    type HappyAgentPluginsStore,
    type HappyAgentProfileSnapshot,
    type HappyAgentProfileStore,
} from "happy-desktop-state";
import {
    type CloudOnboardingComputerCommand,
    type CloudOnboardingComputerOs,
    type CloudOnboardingComputerProgress,
    type CloudOnboardingComputerRow,
    CloudOnboardingScreen,
    type CloudOnboardingScreenProps,
    type CloudOnboardingStep,
    type CloudOnboardingStepGroup,
    type ThemeMode,
} from "happy-desktop-ui";
import { AppCustomProviderDialog } from "../views/AppHappyAgentSettingsView";
import { appCloudProviderDialogProps, appCloudProviderRows } from "./appCloudProviderConnect";
import { methodText, moneyText, PAYMENT_PRESETS } from "../views/AppPaymentsSettings";
import { cloudOnboardingToolsDialog, cloudOnboardingToolsView } from "./AppCloudOnboardingTools";

const STEP_LABELS: Readonly<Record<HappyAgentOnboardingGate["kind"], string>> = {
    profile: "Profile",
    inference: "AI",
    plugins: "Tools",
    computer: "Computer",
    teammates: "Team",
    mobileApp: "Phone",
    paymentMethod: "Payment",
    payment: "Credit",
    unknown: "More",
};

/** Creating the server and the creator's profile: one segment of the bar. */
const SERVER_GROUP: CloudOnboardingStepGroup = { id: "server-group", label: "Server" };
/** What the server's agents can use: one segment of the bar. */
const SETUP_GROUP: CloudOnboardingStepGroup = { id: "setup-group", label: "AI & tools" };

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
const SERVER_STEP = { id: "server", label: "Create your server", group: SERVER_GROUP } as const;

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
    { ...SERVER_STEP, done: false },
    ...SERVER_STEPS_EXPECTED.map((kind) => ({
        id: kind,
        label: STEP_LABELS[kind],
        done: false,
        ...STEP_BAR[kind],
    })),
];

const noopSubscribe = () => () => undefined;
const noSnapshot = () => undefined;
function useStepStore<T>(
    store: { subscribe(listener: () => void): () => void; get(): T } | undefined,
) {
    const get = store?.get ?? noSnapshot;
    return useSyncExternalStore<T | undefined>(store?.subscribe ?? noopSubscribe, get, get);
}

/** Why the plugins step's Continue waits: the required plugins still to connect, by name. */
function pluginsFootnote(
    gate: Extract<HappyAgentOnboardingGate, { readonly kind: "plugins" }>,
): string {
    const left = gate.plugins.filter((plugin) => plugin.required && !plugin.active);
    if (left.length === 0) return "Connect a plugin to continue.";
    const names = left.map((plugin) => plugin.name);
    const list =
        names.length === 1
            ? names[0]!
            : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    return `Connect ${list} to continue.`;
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
            if (local.pending) return { kind: "working", label: "Preparing" };
            if (local.error) return { kind: "failed", reason: local.error };
            return { kind: "idle" };
        case "installing":
            return {
                kind: "working",
                label:
                    state.progress === null
                        ? "Downloading"
                        : `Downloading ${String(Math.round(state.progress * 100))}%`,
            };
        case "starting":
            return { kind: "working", label: "Starting" };
        case "joining":
            return { kind: "working", label: "Joining" };
        case "connecting":
            return { kind: "working", label: "Connecting" };
        case "connected":
            return { kind: "connected" };
        case "revoked":
            return {
                kind: "failed",
                reason: "This server removed this computer. Try again to add it back.",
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

/**
 * A Happy Cloud server's onboarding: the gate the server puts on screen, drawn
 * by `CloudOnboardingScreen`, with each step's action handed to the store that
 * owns it. Which gate shows and whether it may be skipped is the server's.
 */
export function AppCloudOnboarding(props: {
    readonly store: HappyAgentOnboardingStore;
    readonly snapshot: HappyAgentOnboardingSnapshot;
    readonly profile: HappyAgentProfileStore;
    readonly profileSnapshot: HappyAgentProfileSnapshot;
    readonly cloudProviders?: () => HappyAgentCloudProvidersStore | undefined;
    readonly plugins?: () => HappyAgentPluginsStore | undefined;
    readonly payments?: () => HappyAgentPaymentsStore | undefined;
    readonly providers?: () => HappyAgentProvidersStore;
    readonly appearance: ThemeMode;
    readonly serverLabel?: string;
    readonly placeholderSeed: string;
    readonly onExternalOpen?: (url: string) => void;
    /**
     * Back from the first step: the account's servers, in this setup's place.
     * Nothing is undone; opening the server again resumes here.
     */
    readonly onServersShow?: () => void;
    /**
     * Save and exit: out of setup, onto the server last opened that is ready
     * to use. Without it, leaving goes to the account's servers.
     */
    readonly onSetupExit?: () => void;
}) {
    const flow = props.snapshot.flow!;
    const gate = flow.current!;
    const finishing = flow.screen === "finishing";
    const gateError = finishing ? undefined : flow.error;
    const providersStore = gate.kind === "inference" ? props.cloudProviders?.() : undefined;
    const providers = useStepStore(providersStore);
    // The team's own providers, for the Custom tile, where the reader may add one.
    const customStore = providers?.teamAllowed ? props.providers?.() : undefined;
    const custom = useStepStore(customStore);
    const customCreate = customStore
        ? () => {
              providersStore?.addClose();
              customStore.customProviderCreateOpen();
          }
        : undefined;
    const pluginsStore = gate.kind === "plugins" ? props.plugins?.() : undefined;
    const plugins = useStepStore(pluginsStore);
    const paymentsStore =
        gate.kind === "paymentMethod" || gate.kind === "payment" ? props.payments?.() : undefined;
    const payments = useStepStore(paymentsStore);
    // The AI step imports from this computer, as the computer step left it.
    const computerStore =
        gate.kind === "computer" || gate.kind === "inference" ? props.store.computer : undefined;
    const computer = useStepStore(computerStore);
    const thisComputerStore = computerStore?.thisComputer;
    const thisComputer = useStepStore(thisComputerStore);
    const localInference =
        gate.kind === "inference" &&
        !computer?.remote &&
        (!flow.stance || flow.stance === "act") &&
        (thisComputer?.state.kind === "connected" || thisComputer?.state.kind === "connecting")
            ? thisComputerStore?.privateInference
            : undefined;
    const local = useStepStore(localInference);
    const discoveryStore = local?.showAccounts ? thisComputerStore?.happyAgentImports : undefined;
    const discovery = useStepStore(discoveryStore);
    const { store, profile, profileSnapshot } = props;
    const pending = flow.pending === gate.id;
    const done = !gate.blocking && (gate.status === "done" || gate.status === "skipped");
    const proceed = {
        label: "Continue",
        busy: pending,
        disabled: !done,
        onSelect: () => store.gateContinue(gate.id),
    };
    const skip =
        gate.requirement === "optional" &&
        !gate.blocking &&
        gate.status === "open" &&
        gate.canComplete
            ? { disabled: flow.pending !== undefined, onSelect: () => store.gateContinue(gate.id) }
            : undefined;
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
    const screen = ((): Pick<
        CloudOnboardingScreenProps,
        "view" | "action" | "skip" | "footnote" | "alternative"
    > => {
        if (flow.stance && flow.stance !== "act")
            return {
                view: {
                    kind: "notice",
                    reason: flow.stance,
                    step: STEP_LABELS[gate.kind],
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
                    // Back on a saved profile with nothing changed, there is nothing to send.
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
                        label: "Continue",
                        busy: profileSnapshot.saving || pending,
                        disabled: !named || profileSnapshot.loading,
                        onSelect: () => void create(),
                    },
                    footnote: "Add your name to continue.",
                };
            }
            case "inference": {
                if (localInference && local && !local.showAccounts) {
                    const error = gateError ?? local.error;
                    return {
                        view: {
                            kind: "inference",
                            rows: [],
                            privateChoice: {
                                checking: local.checking,
                                offline: local.offline,
                                providers: local.providers,
                                selected: local.selected,
                                busy: pending,
                                onSelect: store.privateInferenceChoose,
                            },
                            ...(error ? { error } : {}),
                        },
                        action: {
                            label: "Use this computer",
                            disabled: local.checking || local.offline || !local.selected,
                            busy: pending,
                            onSelect: store.privateInferenceContinue,
                        },
                        alternative: {
                            label: "Other ways to connect",
                            disabled: pending,
                            onSelect: () => store.privateInferenceChoose("accounts"),
                        },
                    };
                }
                const dialog =
                    providers && providersStore
                        ? appCloudProviderDialogProps(
                              providers,
                              providersStore,
                              props.serverLabel ?? "this server",
                              props.onExternalOpen,
                              true,
                          )
                        : undefined;
                const importing =
                    discovery?.sending === "import" ||
                    (discovery?.mode === "import" &&
                        (discovery.status === "waiting" || discovery.status === "running"));
                const rows = appCloudProviderRows(
                    providers,
                    providersStore,
                    custom,
                    customCreate,
                    providers?.privateAllowed ? "private" : undefined,
                    {
                        signedIn: gate.signedIn,
                        importing,
                        ...(discovery && discoveryStore && providers?.privateAllowed
                            ? { imports: { snapshot: discovery, store: discoveryStore } }
                            : {}),
                        customEdit: customStore
                            ? (providerId) => {
                                  providersStore?.addClose();
                                  customStore.customProviderEditOpen(providerId);
                              }
                            : undefined,
                    },
                );
                const selected = rows
                    .flatMap((row) => row.accounts)
                    .filter((account) => account.removal?.kind === "suggestion").length;
                const failed =
                    discovery?.mode === "import" &&
                    (discovery.status === "failed" ||
                        discovery.missing.length > 0 ||
                        discovery.items.some(
                            (item) =>
                                item.result.kind === "failed" || item.result.kind === "unsupported",
                        ));
                const error =
                    gateError ??
                    providers?.saveError?.message ??
                    providers?.error?.message ??
                    (failed
                        ? "Some Happy Agent connections couldn’t be imported. Add them with their provider."
                        : selected > 0
                          ? discovery?.error
                          : undefined);
                return {
                    view: {
                        kind: "inference",
                        rows,
                        ...(importing ? { importing: true } : {}),
                        ...(dialog ? { dialog } : {}),
                        ...(error ? { error } : {}),
                    },
                    action:
                        discoveryStore && (selected || importing)
                            ? {
                                  label: "Continue",
                                  busy: importing || pending,
                                  disabled:
                                      !!providers?.credentialsSaving.size ||
                                      selected > 32 ||
                                      discovery?.items.some(
                                          (item) => item.result.kind === "checking",
                                      ) === true,
                                  onSelect: () => store.gateContinue(gate.id, true),
                              }
                            : {
                                  ...proceed,
                                  disabled: proceed.disabled || !!providers?.credentialsSaving.size,
                              },
                    ...(skip && !importing && !selected ? { skip } : {}),
                    ...(selected > 32
                        ? { footnote: "Remove some accounts to import up to 32 at once." }
                        : !done && !selected && !importing && gate.requirement === "required"
                          ? { footnote: "Connect one to continue." }
                          : {}),
                };
            }
            case "plugins":
                return {
                    view: {
                        kind: "plugins",
                        ...tools!,
                        ...((gateError ?? tools?.error)
                            ? { error: gateError ?? tools?.error }
                            : {}),
                    },
                    action: proceed,
                    ...(skip ? { skip } : {}),
                    footnote: pluginsFootnote(gate),
                };
            case "computer": {
                const os = hostOs();
                const local = computer ?? store.computer.get();
                // A server that does not say who the reader is reads as a member.
                const reader = gate.owner === true ? "owner" : "member";
                const owner = flow.owners[0] ?? "an owner";
                // Where the app runs this computer itself, the step asks to use
                // it and moves on by itself once it is connected; "Advanced"
                // is the remote setup.
                if (thisComputerStore && thisComputer && !local.remote) {
                    // Connected and moving on: the button keeps its spinner until the next step.
                    const progress =
                        thisComputer.state.kind === "connected" && pending
                            ? ({ kind: "working", label: "Continuing" } as const)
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
                            onUse: store.computer.thisComputerUse,
                            onRemote: () => store.computer.remoteUpdate(true),
                        },
                        // Back on a step already done, Continue; otherwise the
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
                            ? { onLocal: () => store.computer.remoteUpdate(false) }
                            : {}),
                    },
                    action: proceed,
                    ...(skip ? { skip } : {}),
                    footnote:
                        reader === "owner"
                            ? "Run the command on a machine to continue."
                            : `Can’t connect one? Ask ${owner}.`,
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
                    ...(skip ? { skip } : {}),
                    footnote: "Invite someone to continue.",
                };
            }
            case "mobileApp":
                return {
                    view: {
                        kind: "mobileApp",
                        appStoreUrl: gate.appStoreUrl,
                        playStoreUrl: gate.playStoreUrl,
                        registered: gate.registered || gate.status === "done",
                    },
                    action: proceed,
                    ...(skip ? { skip } : {}),
                    footnote: "Sign in on your phone. This page moves on by itself.",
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
                            step: STEP_LABELS[gate.kind],
                        },
                        ...(skip ? { skip } : {}),
                    };
                const account = payments.account;
                const currency = account?.currency ?? "usd";
                const unit = 10 ** happyAgentMoneyExponent(currency);
                const kind = gate.kind === "paymentMethod" ? "setup" : "topUp";
                const waiting =
                    !done && (payments.redirecting === kind || payments.opened === kind);
                // Either way Stripe's page opens in another window or tab.
                const target = { opens: "outside", open } as const;
                const error = payments.actionError?.message ?? payments.error?.message ?? gateError;
                const selected =
                    payments.topUp.preset === "custom" ? undefined : payments.topUp.preset;
                return {
                    view: {
                        kind: "payment",
                        ask: gate.kind === "paymentMethod" ? "method" : "credit",
                        method: account?.paymentMethod ? methodText(account.paymentMethod) : null,
                        balance: account ? moneyText(account.balance) : null,
                        detail:
                            gate.kind === "paymentMethod"
                                ? "With it on file, adding credit later takes one step."
                                : "Owners can cap what agents spend each month in Settings.",
                        testMode: account?.mode === "test",
                        ...(gate.kind === "payment"
                            ? {
                                  amounts: PAYMENT_PRESETS.map((major) => ({
                                      id: String(major * unit),
                                      label: moneyText({ minor: major * unit, currency }, true),
                                  })),
                                  ...(selected !== undefined ? { amount: String(selected) } : {}),
                                  onAmountSelect: (id: string) =>
                                      paymentsStore.topUpPresetSelect(Number(id)),
                              }
                            : {}),
                        waiting,
                        ...(error ? { error } : {}),
                    },
                    // Stripe reports back to the server; the gate's own status
                    // moves the page on, so the action is Continue once it is done.
                    action: done
                        ? proceed
                        : gate.kind === "paymentMethod"
                          ? {
                                label: "Add card",
                                busy: payments.redirecting === "setup",
                                disabled: payments.loading,
                                onSelect: () => paymentsStore.methodSetup(target),
                            }
                          : {
                                label:
                                    selected !== undefined
                                        ? `Add ${moneyText({ minor: selected, currency }, true)}`
                                        : "Add credit",
                                busy: payments.redirecting === "topUp",
                                disabled: payments.loading || selected === undefined,
                                onSelect: () => paymentsStore.topUpSubmit(target),
                            },
                    ...(skip ? { skip } : {}),
                    footnote: "Pick an amount to continue.",
                };
            }
            case "unknown":
                return {
                    view: { kind: "notice", reason: "unavailable", step: STEP_LABELS[gate.kind] },
                };
        }
    })();
    const exit = props.onSetupExit ?? props.onServersShow;
    const navigate = (action: () => boolean) => ({
        disabled: pending,
        onSelect: () => {
            if (action()) exit?.();
        },
    });
    return (
        <>
            <CloudOnboardingScreen
                appearance={props.appearance}
                currentStep={gate.id}
                steps={[
                    // Whoever created the server did so at step 0, so their
                    // bar always leads with that step, done. An owner who
                    // joined walks the server's steps without it.
                    ...(flow.creator ? [{ ...SERVER_STEP, done: true }] : []),
                    ...flow.sequence.map((id) => {
                        const entry = flow.gates.find((entry) => entry.id === id);
                        const kind = entry?.kind ?? "unknown";
                        return {
                            id,
                            label: STEP_LABELS[kind],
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
                {...(finishing
                    ? {
                          action: { ...proceed, busy: true },
                          skip: undefined,
                          alternative: undefined,
                          completionStatus: "Finishing setup…",
                      }
                    : {
                          ...(localInference &&
                          local?.showAccounts &&
                          local.providers.length > 0 &&
                          gate.kind === "inference"
                              ? {
                                    back: {
                                        disabled:
                                            pending ||
                                            discovery?.sending === "import" ||
                                            (discovery?.mode === "import" &&
                                                (discovery.status === "waiting" ||
                                                    discovery.status === "running")),
                                        onSelect: () => store.privateInferenceChoose("computer"),
                                    },
                                }
                              : flow.previous || exit || !flow.blocked
                                ? { back: navigate(store.gateBack) }
                                : {}),
                          ...(exit || !flow.blocked ? { exit: navigate(store.gateExit) } : {}),
                      })}
            />
            {tools
                ? cloudOnboardingToolsDialog({
                      view: tools,
                      plugins,
                      snapshot: props.snapshot,
                      store,
                      open,
                  })
                : null}
            {customStore && custom ? (
                <AppCustomProviderDialog snapshot={custom} store={customStore} />
            ) : null}
        </>
    );
}
