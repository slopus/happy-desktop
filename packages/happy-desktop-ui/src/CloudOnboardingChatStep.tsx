import { createContext, useContext, useState, type ReactNode } from "react";
import { Button } from "./Button";
import {
    CloudOnboardingProviderDialog,
    type CloudOnboardingProviderDialogProps,
} from "./CloudOnboardingProviderDialog";
import {
    CloudOnboardingProviderMark,
    CloudOnboardingProviderRows,
    type CloudOnboardingProvider,
    type CloudOnboardingProviderRow,
} from "./CloudOnboardingProviderRows";
import { cloudOnboardingStepPage, type CloudOnboardingView } from "./CloudOnboardingScreen";
import {
    CloudOnboardingComputerBody,
    type CloudOnboardingComputerOs,
    type CloudOnboardingComputerRow,
} from "./CloudOnboardingComputer";
import { CloudOnboardingToolsBody } from "./CloudOnboardingTools";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import {
    OnboardingStepCard,
    StepCardActions,
    StepCardBody,
    StepCardRow,
    StepCardRows,
    StepCardStatus,
    StepCardSummary,
    type OnboardingStepCardState,
    type StepCardAction,
    type StepCardRowEnd,
    type StepCardRowProps,
} from "./OnboardingStepCard";
import { Ionicon, type IoniconName } from "./vectorIcons/VectorIcon";
import type { SetupPageAction, SetupPageSecondaryAction } from "./SetupPage";

/**
 * A setup step the onboarding chat asks for: one of the server's gates, drawn
 * as an `OnboardingStepCard` under the agent message that asked for it.
 */
/** The server's onboarding gates a card is drawn for, by kind. */
export type CloudOnboardingChatStepKind =
    | "profile"
    | "computer"
    | "mobileApp"
    | "inference"
    | "plugins"
    | "teammates"
    | "paymentMethod"
    | "payment"
    | "unknown";

/** What became of a step, as the transcript says: the card's last state. */
export interface CloudOnboardingChatStepResult {
    readonly outcome: "done" | "skipped";
    /** The server's words, such as "Paired Priya's MacBook Pro". */
    readonly label: string;
}

export interface CloudOnboardingChatStepProps {
    /** The gate. The card keeps its place and state while it stays the same gate. */
    readonly id: string;
    readonly kind: CloudOnboardingChatStepKind;
    /**
     * The step, live, from the connected server's stores; absent while the
     * server is still connecting, when the card waits for it.
     */
    readonly view?: CloudOnboardingView;
    /** Finished: the card says what became of it, in the same place. */
    readonly result?: CloudOnboardingChatStepResult;
    /** The computer the app runs on, for the computer card's frame where its step isn't live. */
    readonly hostOs?: CloudOnboardingComputerOs;
    /**
     * What the agent put first: on the code step the code host, on the AI
     * step the AI the person said they use. Its row leads, as the primary one.
     */
    readonly focus?: "github" | "gitlab" | "chatgpt" | "claude";
    /** Asked again further down: this card points there. */
    readonly superseded?: true;
    /**
     * The card itself, drawn by the app from the chat's server, in this
     * card's place for the step's whole life: given, it is given in every
     * state, with `result` and `superseded` as its own props too, so the card
     * stays one node from waiting for its server to what became of it.
     */
    readonly live?: ReactNode;
    /** The server, as its rail tile names it. */
    readonly serverLabel?: string;
    /**
     * The server counts the step done. Nothing is left to press: the server
     * writes the step's result into the chat by itself, so the card says it
     * is moving on until that result makes it the finished card.
     */
    readonly complete?: boolean;
    /** The step's own action, for the form a card opens over the chat, such as Add credit. */
    readonly action?: SetupPageAction;
    /** Leaving an optional step for later; a required step has none. */
    readonly later?: Omit<SetupPageSecondaryAction, "label">;
    /** Another way through the step, in Later's place. */
    readonly alternative?: SetupPageSecondaryAction;
    /** Why the action waits, said in the status line while it does. */
    readonly footnote?: string;
}

type Kind = CloudOnboardingChatStepKind;

/** Each card's title, whatever state it is in. */
const TITLES: Readonly<Record<Kind, string>> = {
    profile: "Create your profile",
    computer: "Pair your computer",
    mobileApp: "Get Happy on your phone",
    inference: "Connect your AI",
    plugins: "Connect your code",
    teammates: "Invite your team",
    paymentMethod: "Add a card",
    payment: "Add credit",
    unknown: "Setup step",
};

/** Each card's one line of why, the same in every state, so nothing in it moves. */
const WHYS: Readonly<Record<Kind, string>> = {
    profile: "So your team knows who they are working with.",
    computer: "Agents work in your real projects and keep going while you’re away.",
    mobileApp: "Approve, answer and review from anywhere.",
    inference: "Use a plan you already pay for, so Happy isn’t another subscription.",
    plugins: "So agents can read your code, open merge requests and follow CI.",
    teammates: "Everyone sees and steers the same agents’ work.",
    paymentMethod: "With a card on file, adding credit later takes one step.",
    payment: "Credit pays for Happy Inference, the AI your agents run on.",
    unknown: "Your server asks for a step this version of Happy can’t show.",
};

/** Each card's mark, in its header's tile. */
const MARKS: Readonly<Record<Kind, IoniconName>> = {
    profile: "person-circle-outline",
    computer: "laptop-outline",
    mobileApp: "phone-portrait-outline",
    inference: "sparkles-outline",
    plugins: "git-branch-outline",
    teammates: "people-outline",
    paymentMethod: "card-outline",
    payment: "wallet-outline",
    unknown: "ellipsis-horizontal",
};

/**
 * What a card that is no longer open says: its state, its summary, and its
 * status line. `waiting` says nothing: the step's server is still connecting
 * in this window, and the card stands open, its opening lines looking.
 */
interface Settled {
    readonly state: "done" | "skipped" | "superseded" | "unavailable" | "waiting";
    readonly label: string;
    readonly note: string;
}

const OPTIONAL_NOTE = "Optional. You can do this later in Settings.";
const REQUIRED_NOTE = "Your server needs this step to finish setup.";
const BROWSER_NOTE = "Finish in your browser. This moves on by itself.";
/** Said once a step has what it needs: its result comes from the server, and the chat goes on. */
const MOVING_NOTE = "The chat continues by itself.";
const MOVING_LABEL = "Moving on…";

/** Where a card that is not live stands: finished, asked again, or waiting for its server. */
function settledOf(props: CloudOnboardingChatStepProps): Settled | undefined {
    if (props.result)
        return props.result.outcome === "done"
            ? {
                  state: "done",
                  label: props.result.label || "Done",
                  note: "You can change this any time in Settings.",
              }
            : {
                  state: "skipped",
                  label: props.result.label || "Skipped",
                  note: "Left for later. You can do it any time in Settings.",
              };
    if (props.superseded)
        return {
            state: "superseded",
            label: "Continued below",
            note: "This step is offered again further down.",
        };
    if (props.view) return undefined;
    return { state: "waiting", label: "", note: "" };
}

/** A row as a card draws it, and whether what it says is only true for the moment. */
type Row = StepCardRowProps & {
    /** Its detail says what is going on right now, such as a look or a sign-in under way. */
    readonly passing?: true;
};

/** What an open card last drew: its rows, or the phone step's view. */
interface Kept {
    readonly rows?: readonly Row[];
    readonly phone?: PhoneView;
}

/**
 * What each open card last drew, by its gate, for one chat: a card that
 * finishes keeps them, so "Connected" and the account it names stay where
 * they were instead of the card falling back to its opening lines. Scoped to a
 * chat by `CloudOnboardingChatStepMemory`; without one, a card keeps nothing.
 */
const KeptRows = createContext<Map<string, Kept> | undefined>(undefined);

/** Holds what the step cards under it last showed, for as long as their chat is on screen. */
export function CloudOnboardingChatStepMemory(props: { readonly children: ReactNode }) {
    const [kept] = useState(() => new Map<string, Kept>());
    return <KeptRows value={kept}>{props.children}</KeptRows>;
}

/**
 * A row once its card is no longer open: what it reached stays, the rest goes
 * quiet. A card asked again further down (`again`) says nothing of where its
 * rows stand; the open card under it does.
 */
function rowKept(row: Row, opening: Row, again: boolean): Row {
    const { passing: _passing, end, tone: _tone, quiet: _quiet, ...rest } = row;
    if (again) return { ...rest, ...(row.passing ? { detail: opening.detail } : {}), quiet: true };
    if (end?.kind === "done") return { ...rest, end };
    const moment = row.passing || row.tone === "problem" || end?.kind === "working";
    return {
        ...rest,
        ...(moment ? { detail: opening.detail } : {}),
        quiet: true,
        ...(end?.kind === "note" ? { end } : {}),
    };
}

/**
 * The rows a card draws. Open, they are the live ones, remembered as they are
 * drawn. No longer open, they are the last ones it drew (or the ones its view
 * still gives), kept; and where nothing is known of them, as on a second
 * device, its opening rows, quiet.
 */
function useRows(
    step: CloudOnboardingChatStepProps,
    settled: Settled | undefined,
    live: readonly Row[] | undefined,
    opening: readonly Row[],
): {
    readonly rows: readonly Row[];
    /** Rows are kept from when the card was open. */
    readonly had: boolean;
    readonly remember?: (node: HTMLElement | null) => void;
} {
    const memory = useContext(KeptRows);
    if (!settled && live)
        return {
            rows: live,
            had: false,
            remember: (node) => {
                if (node) memory?.set(step.id, { rows: live });
            },
        };
    const had = live ?? memory?.get(step.id)?.rows;
    return {
        rows: had
            ? had.map((row, index) =>
                  rowKept(row, opening[index] ?? row, settled?.state === "superseded"),
              )
            : opening,
        had: had !== undefined,
    };
}

/** The frame every step's card shares: its header by kind, then the bands it is given. */
function Card(props: {
    readonly kind: Kind;
    readonly state: OnboardingStepCardState;
    readonly settled: Settled | undefined;
    /** Its rows are kept from when it was open: it waits for the chat, not for its server. */
    readonly had?: boolean;
    /** The step has what it needs and nothing is left to press: the chat goes on by itself. */
    readonly moving?: boolean;
    readonly remember?: (node: HTMLElement | null) => void;
    readonly children: ReactNode;
    /** The actions while the step is open. */
    readonly actions: ReactNode;
    /** The status line while the step is open. */
    readonly status: ReactNode;
}) {
    // Done and waiting for the server's word, whether the step is still the
    // one on screen or its server has already moved past it: the same line.
    const waiting = props.settled?.state === "waiting";
    const moving =
        (!props.settled && props.moving === true) ||
        ((props.settled?.state === "unavailable" || waiting) && props.had === true);
    // Its server is connecting in this window: open, looking, nothing to press yet.
    const settled = moving
        ? { state: "unavailable" as const, label: MOVING_LABEL, note: MOVING_NOTE }
        : settledShown(props.settled);
    return (
        <OnboardingStepCard
            footer={
                settled ? (
                    <StepCardSummary label={settled.label} outcome={settled.state} />
                ) : (
                    props.actions
                )
            }
            mark={<Ionicon name={MARKS[props.kind]} size={20} />}
            {...(props.remember ? { onElement: props.remember } : {})}
            state={moving ? "working" : settled ? settled.state : waiting ? "loading" : props.state}
            status={settled ? <StepCardStatus>{settled.note}</StepCardStatus> : props.status}
            step={props.kind}
            title={TITLES[props.kind]}
            why={WHYS[props.kind]}
        >
            {props.children}
        </OnboardingStepCard>
    );
}

/** A settled card as it is drawn: one waiting for its server is drawn open instead. */
function settledShown(
    settled: Settled | undefined,
): (Settled & { readonly state: Exclude<Settled["state"], "waiting"> }) | undefined {
    if (!settled) return undefined;
    const { state } = settled;
    return state === "waiting" ? undefined : { ...settled, state };
}

/** A row without what only this file knows of it. */
function rowDraw(row: Row, key?: string) {
    const { passing: _passing, ...drawn } = row;
    return <StepCardRow key={key} {...drawn} />;
}

/** The way out at the action band's far end: another way through, or Later. */
function laterOf(
    step: CloudOnboardingChatStepProps,
    disabled?: boolean,
): StepCardAction | undefined {
    const way = step.alternative ?? (step.later ? { ...step.later, label: "Later" } : undefined);
    if (!way) return undefined;
    return {
        label: way.label,
        disabled: way.disabled === true || disabled === true,
        onSelect: way.onSelect,
    };
}

/** The server counts the step done: nothing is left to press, and no Continue is drawn. */
function stepComplete(step: CloudOnboardingChatStepProps): boolean {
    return step.complete === true;
}

/** A card's standing note: what the step still needs, or that it may wait. */
function standingNote(step: CloudOnboardingChatStepProps): string {
    if (step.footnote && step.action?.disabled) return step.footnote;
    return step.later || step.alternative ? OPTIONAL_NOTE : REQUIRED_NOTE;
}

/* ---- Pair your computer ---------------------------------------------------- */

type ComputerView = Extract<CloudOnboardingView, { readonly kind: "computer" }>;

/** This computer, opening a sentence. */
const HERE_FIRST: Readonly<Record<CloudOnboardingComputerOs, string>> = {
    mac: "This Mac",
    linux: "This computer",
    windows: "This PC",
};

const USE_THIS: Readonly<Record<CloudOnboardingComputerOs, string>> = {
    mac: "Use this Mac",
    linux: "Use this computer",
    windows: "Use this PC",
};

const OS_GLYPH: Readonly<Record<CloudOnboardingComputerRow["os"], IoniconName>> = {
    mac: "logo-apple",
    linux: "logo-tux",
    windows: "logo-windows",
    other: "desktop-outline",
};

const PRIVATE_NOTE = "Only you and your agents use it, not your teammates.";

/** A machine joined by the command, as the card's one row. */
function machineRow(row: CloudOnboardingComputerRow): Row {
    const end: StepCardRowEnd =
        row.state.kind === "online"
            ? { kind: "done", label: "Online" }
            : row.state.kind === "joining"
              ? { kind: "working", label: "Joining" }
              : row.state.kind === "failed"
                ? { kind: "failed", label: "Failed" }
                : { kind: "note", label: row.state.kind === "offline" ? "Offline" : "Not yet" };
    return {
        mark: <Ionicon name={OS_GLYPH[row.os]} size={20} />,
        label: row.name,
        detail:
            row.state.kind === "failed"
                ? row.state.reason
                : (row.note ?? "Connected with the setup command."),
        ...(row.state.kind === "failed" ? { tone: "problem" as const } : {}),
        end,
    };
}

/**
 * Pairing the computer: one row for the machine in every state. Where the app
 * runs this computer itself, "Use this Mac" pairs it and the row and the
 * status line say how that goes; "Advanced", and a server the app cannot pair
 * itself to, give the command for another machine in a dialog over the chat,
 * so the card never grows for it. Why pairing stopped is said in the status
 * line, with Try again; nothing opens over the chat by itself. Paired, the
 * card waits for the server's word and then says it, its row as it was.
 */
function ComputerCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: ComputerView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, view, settled } = props;
    const [commandOpen, commandOpenSet] = useState(false);
    const os = view?.hostOs ?? step.hostOs;
    const app = view?.setup === "app";
    const progress = (app ? view.progress : undefined) ?? { kind: "idle" as const };
    const working = progress.kind === "working";
    const paired = progress.kind === "connected";
    const newest = view && !app ? view.computers.at(-1) : undefined;
    const opening: Row = {
        mark: <Ionicon name={os ? OS_GLYPH[os] : "desktop-outline"} size={20} />,
        label: "Your computer",
        detail: os ? `${HERE_FIRST[os]}. ${PRIVATE_NOTE}` : PRIVATE_NOTE,
        quiet: true,
    };
    const live: Row | undefined = !view
        ? undefined
        : app
          ? {
                mark: <Ionicon name={OS_GLYPH[view.hostOs]} size={20} />,
                label: "Your computer",
                detail: `${HERE_FIRST[view.hostOs]}. ${PRIVATE_NOTE}`,
                ...(working
                    ? { end: { kind: "working" as const, label: "Pairing" } }
                    : paired
                      ? { end: { kind: "done" as const, label: "Paired" } }
                      : progress.kind === "failed"
                        ? { end: { kind: "failed" as const, label: "Stopped" } }
                        : {}),
            }
          : newest
            ? machineRow(newest)
            : {
                  mark: <Ionicon name="terminal-outline" size={20} />,
                  label: "Another machine",
                  detail: "A Linux box, a VM, a container or another Mac.",
              };
    const { rows, had, remember } = useRows(step, settled, live ? [live] : undefined, [opening]);
    const commandFailed = view?.command?.kind === "failed" ? view.command.error : undefined;
    const joining = newest?.state.kind === "joining";
    const moving = paired || stepComplete(step);
    const state: OnboardingStepCardState =
        progress.kind === "failed" || commandFailed || newest?.state.kind === "failed"
            ? "failed"
            : working || moving || joining
              ? "working"
              : "idle";
    const status = !view ? null : app ? (
        working ? (
            <StepCardStatus tone="working">{`${progress.label}…`}</StepCardStatus>
        ) : progress.kind === "failed" ? (
            <StepCardStatus tone="problem">{progress.reason}</StepCardStatus>
        ) : (
            <StepCardStatus>{standingNote(step)}</StepCardStatus>
        )
    ) : commandFailed ? (
        <StepCardStatus tone="problem">{commandFailed}</StepCardStatus>
    ) : joining ? (
        <StepCardStatus tone="working">Waiting for it to join…</StepCardStatus>
    ) : (
        <StepCardStatus>
            {newest ? standingNote(step) : "Run one command on it. It works once, for an hour."}
        </StepCardStatus>
    );
    const commandShow = { label: "Show command", onSelect: () => commandOpenSet(true) };
    const actions = !view ? null : app ? (
        <StepCardActions
            later={laterOf(step, working)}
            primary={{
                label: progress.kind === "failed" ? "Try again" : USE_THIS[view.hostOs],
                busy: working,
                ...(view.onUse ? { onSelect: view.onUse } : {}),
            }}
            {...(view.onRemote
                ? {
                      secondary: {
                          label: "Advanced",
                          disabled: working,
                          onSelect: () => {
                              commandOpenSet(true);
                              view.onRemote?.();
                          },
                      },
                  }
                : {})}
        />
    ) : (
        <StepCardActions later={laterOf(step)} primary={commandShow} />
    );
    const commandClose = () => commandOpenSet(false);
    return (
        <>
            <Card
                actions={actions}
                had={had}
                kind="computer"
                moving={view !== undefined && moving}
                {...(remember ? { remember } : {})}
                settled={settled}
                state={state}
                status={status}
            >
                <StepCardRows label="Computer" reserve={1}>
                    {rows.map((row) => rowDraw(row, "computer"))}
                </StepCardRows>
            </Card>
            {view && !app && !settled && commandOpen ? (
                <ModalOverlay onDismiss={commandClose} onEscape={commandClose}>
                    <Modal onClose={commandClose} size="large" title="Connect a machine">
                        {(() => {
                            const {
                                kind: _kind,
                                required: _required,
                                shared: _shared,
                                ...body
                            } = view;
                            return (
                                <CloudOnboardingComputerBody
                                    {...body}
                                    serverName={step.serverLabel ?? "your server"}
                                />
                            );
                        })()}
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}

/* ---- Connect your AI ------------------------------------------------------- */

type InferenceView = Extract<CloudOnboardingView, { readonly kind: "inference" }>;

/** The two plans a person most likely already pays for: the card's two rows, always. */
const AI_ROWS = ["chatgpt", "claude"] as const satisfies readonly CloudOnboardingProvider[];

const AI_NAMES: Readonly<Record<(typeof AI_ROWS)[number], string>> = {
    chatgpt: "ChatGPT",
    claude: "Claude",
};

const AI_OFFERS: Readonly<Record<(typeof AI_ROWS)[number], string>> = {
    chatgpt: "Sign in with your ChatGPT plan.",
    claude: "Sign in with your Claude plan.",
};

/** ChatGPT's own sign-in, in the browser: open while it runs, done once it added the account. */
function chatGptSigningIn(dialog: CloudOnboardingProviderDialogProps | undefined): boolean {
    return (
        dialog?.provider === "chatgpt" &&
        dialog.way === "plan" &&
        dialog.planBrowser === true &&
        dialog.phase !== "done"
    );
}

/** Cards that already asked for a look at this computer, so each asks once. */
const looked = new WeakSet<Element>();

/**
 * Connecting the AI: ChatGPT and Claude, one row each, in every state. A row
 * says what a look at this computer found for it and offers to import that;
 * with nothing found it offers its own sign-in. ChatGPT's sign-in waits in its
 * row while it runs in the browser. Every other provider, and every other
 * finding, is under "Use something else", in a dialog over the chat. With an
 * account connected the step has what it needs: the card waits for the
 * server's word, then says it, each row as it was.
 */
function AiCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: InferenceView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, settled, view } = props;
    const [others, othersSet] = useState(false);
    const open = view !== undefined && !settled;
    const viewRows = view?.rows ?? [];
    const accounts = viewRows.flatMap((row) =>
        row.accounts.filter((account) => account.removal?.kind !== "suggestion"),
    );
    const connected = accounts.length > 0;
    const complete = stepComplete(step);
    const discover = open ? view.discover : undefined;
    const looking = discover?.kind === "searching" || (discover?.kind === "ask" && !discover.none);
    const dialog = open ? view.dialog : undefined;
    const signingIn = dialog && chatGptSigningIn(dialog) ? dialog : undefined;
    const signInFailed = signingIn?.phase === "idle" && signingIn.error !== undefined;
    const lookRef = (node: HTMLElement | null) => {
        if (!node || looked.has(node)) return;
        looked.add(node);
        if (discover?.kind === "ask" && !discover.none) discover.onSearch();
    };
    const browse = (url: string) => {
        if (signingIn?.onExternalOpen) signingIn.onExternalOpen(url);
        else window.open(url, "_blank", "noopener,noreferrer");
    };
    // The AI the person said they use leads.
    const order =
        step.focus === "claude"
            ? (["claude", "chatgpt"] as const)
            : (["chatgpt", "claude"] as const);
    // The first finding ready to import is the one the card suggests, until one is connected.
    const suggested = connected
        ? undefined
        : order.find(
              (id) => viewRows.find((row) => row.id === id)?.found?.[0]?.state.kind === "ready",
          );
    const openingOf = (id: (typeof AI_ROWS)[number]): Row => ({
        mark: <CloudOnboardingProviderMark provider={id} size={24} />,
        label: AI_NAMES[id],
        detail: AI_OFFERS[id],
        quiet: true,
    });
    const rowOf = (id: (typeof AI_ROWS)[number]): Row => {
        const { mark, label } = openingOf(id);
        const row = viewRows.find((entry) => entry.id === id);
        if (!row) return { mark, label, detail: "Not offered on this server.", quiet: true };
        const own = row.accounts.filter((account) => account.removal?.kind !== "suggestion");
        if (id === "chatgpt" && signingIn)
            return signInFailed
                ? {
                      mark,
                      label,
                      detail: signingIn.error ?? "",
                      tone: "problem",
                      end: {
                          kind: "action",
                          label: "Try again",
                          ...(signingIn.onSignInStart ? { onSelect: signingIn.onSignInStart } : {}),
                      },
                  }
                : {
                      mark,
                      label,
                      detail: signingIn.signIn
                          ? "Finish signing in in your browser…"
                          : "Opening ChatGPT in your browser…",
                      passing: true,
                      end: {
                          kind: "action",
                          label: "Open again",
                          disabled: !signingIn.signIn,
                          onSelect: () => signingIn.signIn && browse(signingIn.signIn.url),
                      },
                  };
        const first = own[0];
        if (first)
            return {
                mark,
                label,
                detail:
                    own.length > 1
                        ? `${String(own.length)} accounts`
                        : first.detail
                          ? `${first.label} · ${first.detail}`
                          : first.label,
                end: { kind: "done", label: "Connected" },
            };
        const found = row.found?.[0];
        // Once the step is done nothing else is offered in the card: the rest is in Settings.
        const connect: StepCardRowEnd | undefined = complete
            ? undefined
            : {
                  kind: "action",
                  label: "Connect",
                  ariaLabel: `Connect ${label}`,
                  // With nothing to import, the AI they said they use is the one to connect.
                  ...(!connected && suggested === undefined && step.focus === id
                      ? { emphasis: "primary" as const }
                      : {}),
                  disabled: signingIn !== undefined,
                  ...(row.onOpen ? { onSelect: row.onOpen } : {}),
              };
        const ended = (end: StepCardRowEnd | undefined) => (end ? { end } : {});
        if (found) {
            const detail = `${found.label} · ${found.detail}`;
            switch (found.state.kind) {
                case "ready":
                    return {
                        mark,
                        label,
                        detail,
                        ...ended(
                            complete
                                ? undefined
                                : {
                                      kind: "action",
                                      label: "Import",
                                      ariaLabel: `Import ${found.label}`,
                                      ...(suggested === id ? { emphasis: "primary" as const } : {}),
                                      disabled: found.state.busy || signingIn !== undefined,
                                      onSelect: found.state.onImport,
                                  },
                        ),
                    };
                case "importing":
                    return {
                        mark,
                        label,
                        detail,
                        end: { kind: "action", label: "Import", busy: true },
                    };
                case "checking":
                    return { mark, label, detail, end: { kind: "working", label: "Checking" } };
                case "imported":
                    return { mark, label, detail, end: { kind: "done", label: "Imported" } };
                case "duplicate":
                    return { mark, label, detail, end: { kind: "note", label: "Already added" } };
                case "connected":
                    return { mark, label, detail, end: { kind: "done", label: "Connected" } };
                case "failed":
                    // Its own sign-in is the way on from an import that could not be made.
                    return {
                        mark,
                        label,
                        detail: found.state.message,
                        tone: "problem",
                        ...ended(connect),
                    };
            }
        }
        if (looking)
            return {
                mark,
                label,
                detail: "Looking for a sign-in on this computer…",
                passing: true,
                end: { kind: "working", label: "Looking" },
            };
        return { mark, label, detail: row.offer ?? AI_OFFERS[id], ...ended(connect) };
    };
    const { rows, had, remember } = useRows(
        step,
        settled,
        view ? order.map(rowOf) : undefined,
        order.map(openingOf),
    );
    const importing = viewRows.some((row) =>
        row.found?.some((item) => item.state.kind === "importing"),
    );
    const state: OnboardingStepCardState =
        view?.error || signInFailed
            ? "failed"
            : signingIn || importing || complete
              ? "working"
              : looking
                ? "loading"
                : "idle";
    const status = view?.error ? (
        <StepCardStatus tone="problem">{view.error}</StepCardStatus>
    ) : signInFailed ? (
        <StepCardStatus tone="problem">ChatGPT’s sign-in didn’t finish.</StepCardStatus>
    ) : signingIn ? (
        <StepCardStatus tone="working">{BROWSER_NOTE}</StepCardStatus>
    ) : importing ? (
        <StepCardStatus tone="working">Importing…</StepCardStatus>
    ) : looking ? (
        <StepCardStatus tone="working">Looking on this computer…</StepCardStatus>
    ) : (
        <StepCardStatus>{standingNote(step)}</StepCardStatus>
    );
    const othersClose = () => othersSet(false);
    // A provider picked in the dialog opens its own form in the dialog's place.
    const otherRows: CloudOnboardingProviderRow[] = viewRows.map((row) => ({
        ...row,
        ...(row.onOpen
            ? {
                  onOpen: () => {
                      othersSet(false);
                      row.onOpen?.();
                  },
              }
            : {}),
    }));
    return (
        <>
            <Card
                actions={
                    <StepCardActions
                        later={signingIn ? undefined : laterOf(step)}
                        secondary={
                            signingIn
                                ? { label: "Cancel", onSelect: signingIn.onClose }
                                : {
                                      label: connected ? "Add another" : "Use something else",
                                      disabled: viewRows.length === 0,
                                      onSelect: () => othersSet(true),
                                  }
                        }
                    />
                }
                had={had}
                kind="inference"
                moving={open && complete && !signingIn}
                {...(remember ? { remember } : {})}
                settled={settled}
                state={state}
                status={status}
            >
                <StepCardRows label="AI accounts" reserve={AI_ROWS.length}>
                    {rows.map((row, index) => rowDraw(row, order[index]))}
                </StepCardRows>
                {open ? <span hidden ref={lookRef} /> : null}
            </Card>
            {others && open && !signingIn && !complete ? (
                <ModalOverlay onDismiss={othersClose} onEscape={othersClose}>
                    <Modal onClose={othersClose} size="medium" title="Connect your AI">
                        <div className="happy-step-card-sheet">
                            <CloudOnboardingProviderRows rows={otherRows} />
                        </div>
                    </Modal>
                </ModalOverlay>
            ) : null}
            {/* Every other provider's own form, over the chat; ChatGPT's
                sign-in waits in the card itself. */}
            {dialog &&
            !chatGptSigningIn(dialog) &&
            !(dialog.provider === "chatgpt" && dialog.phase === "done") ? (
                <CloudOnboardingProviderDialog {...dialog} />
            ) : null}
        </>
    );
}

/* ---- Connect your code ----------------------------------------------------- */

type PluginsView = Extract<CloudOnboardingView, { readonly kind: "plugins" }>;

const CODE_HOSTS = {
    github: {
        name: "GitHub",
        glyph: "logo-github",
        detail: "Repositories, pull requests and Actions.",
    },
    gitlab: {
        name: "GitLab",
        glyph: "logo-gitlab",
        detail: "Projects, merge requests and CI.",
    },
} as const satisfies Record<
    "github" | "gitlab",
    { readonly name: string; readonly glyph: IoniconName; readonly detail: string }
>;

/**
 * Connecting the code: GitHub and GitLab, one row each, in every state, the
 * one the agent put first leading and suggested. Each connects through its
 * own sign-in; every other tool is under "Other tools", in a dialog over the
 * chat. With one connected the card waits for the server's word, then says
 * it, each row as it was.
 */
function CodeCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: PluginsView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, settled, view } = props;
    const [others, othersSet] = useState(false);
    const open = view !== undefined && !settled;
    const order =
        step.focus === "gitlab" ? (["gitlab", "github"] as const) : (["github", "gitlab"] as const);
    const complete = stepComplete(step);
    const busy = open && (view.github?.busy === true || view.gitlab?.busy === true);
    const openingOf = (id: "github" | "gitlab"): Row => ({
        mark: <Ionicon name={CODE_HOSTS[id].glyph} size={24} />,
        label: CODE_HOSTS[id].name,
        detail: CODE_HOSTS[id].detail,
        quiet: true,
    });
    const rowOf = (id: "github" | "gitlab"): Row => {
        const { quiet: _quiet, ...base } = openingOf(id);
        const live = view?.[id];
        if (!live)
            return view?.loading
                ? { ...base, passing: true, end: { kind: "working", label: "Loading" } }
                : { ...base, detail: "Not offered on this server.", quiet: true };
        if (live.connected) return { ...base, end: { kind: "done", label: "Connected" } };
        // Once the step is done nothing else is offered in the card: the rest is in Settings.
        if (complete) return base;
        return {
            ...base,
            end: {
                kind: "action",
                label: "Connect",
                ariaLabel: `Connect ${base.label}`,
                ...(step.focus === id ? { emphasis: "primary" as const } : {}),
                ...(live.busy ? { busy: true } : {}),
                ...(live.onConnect ? { onSelect: live.onConnect } : {}),
            },
        };
    };
    const { rows, had, remember } = useRows(
        step,
        settled,
        view ? order.map(rowOf) : undefined,
        order.map(openingOf),
    );
    const state: OnboardingStepCardState = view?.error
        ? "failed"
        : busy || complete
          ? "working"
          : view?.loading
            ? "loading"
            : "idle";
    const status = view?.error ? (
        <StepCardStatus tone="problem">{view.error}</StepCardStatus>
    ) : busy ? (
        <StepCardStatus tone="working">{BROWSER_NOTE}</StepCardStatus>
    ) : (
        <StepCardStatus>{standingNote(step)}</StepCardStatus>
    );
    const othersClose = () => othersSet(false);
    return (
        <>
            <Card
                actions={
                    <StepCardActions
                        later={laterOf(step)}
                        secondary={{
                            label: "Other tools",
                            disabled: !view || view.jobs.length === 0,
                            onSelect: () => othersSet(true),
                        }}
                    />
                }
                had={had}
                kind="plugins"
                moving={open && complete}
                {...(remember ? { remember } : {})}
                settled={settled}
                state={state}
                status={status}
            >
                <StepCardRows label="Code hosts" reserve={order.length}>
                    {rows.map((row, index) => rowDraw(row, order[index]))}
                </StepCardRows>
            </Card>
            {others && open && !complete ? (
                <ModalOverlay onDismiss={othersClose} onEscape={othersClose}>
                    <Modal onClose={othersClose} size="medium" title="Other tools">
                        <CloudOnboardingToolsBody {...view} />
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}

/* ---- Get Happy on your phone ----------------------------------------------- */

type PhoneView = Extract<CloudOnboardingView, { readonly kind: "mobileApp" }>;

/** The code to scan and its four steps: one box, as tall as the code. */
const PHONE_BODY_HEIGHT = 176;

/**
 * Getting the phone app: the code to scan and how to sign in, where the rows
 * would be, the same in every state. Signed in on the phone, the card waits
 * for the server's word, then says it, the code still there and quiet.
 */
function PhoneCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: PhoneView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, settled } = props;
    const memory = useContext(KeptRows);
    const view = settled ? undefined : props.view;
    // What the steps beside the code say stays as it was once the card is no longer open.
    const shown = props.view ?? memory?.get(step.id)?.phone;
    const remember = view
        ? (node: HTMLElement | null) => {
              if (node) memory?.set(step.id, { phone: view });
          }
        : undefined;
    const moving = view?.registered === true || (view !== undefined && stepComplete(step));
    // The code and its steps are drawn while the phone is not signed in; signed in, they stay.
    const page = cloudOnboardingStepPage(
        { kind: "mobileApp", appStoreUrl: null, playStoreUrl: null, ...shown, registered: false },
        step.serverLabel,
        () => undefined,
        () => undefined,
    );
    return (
        <Card
            actions={<StepCardActions later={laterOf(step)} waiting="Waiting for your phone…" />}
            had={shown !== undefined}
            kind="mobileApp"
            moving={moving}
            {...(remember ? { remember } : {})}
            settled={settled}
            state={moving ? "working" : "idle"}
            status={
                <StepCardStatus>
                    Scan the code with your phone’s camera. This moves on once you sign in.
                </StepCardStatus>
            }
        >
            <StepCardBody height={PHONE_BODY_HEIGHT} quiet={!view || moving}>
                {page.body}
            </StepCardBody>
        </Card>
    );
}

/* ---- Every other step ------------------------------------------------------ */

type OtherKind = Exclude<Kind, "computer" | "inference" | "plugins" | "mobileApp">;

/** The one row of a step whose own form opens over the chat. */
const OTHER_ROWS: Readonly<
    Record<
        OtherKind,
        {
            readonly glyph: IoniconName;
            readonly label: string;
            readonly detail: string;
            readonly open: string;
        }
    >
> = {
    profile: {
        glyph: "camera-outline",
        label: "Your name and photo",
        detail: "You can change them later.",
        open: "Add your name",
    },
    teammates: {
        glyph: "mail-outline",
        label: "Invite by email or link",
        detail: "Everyone you invite joins as a member.",
        open: "Invite people",
    },
    paymentMethod: {
        glyph: "lock-closed-outline",
        label: "Card or Link",
        detail: "Stripe keeps the details. You won’t be charged now.",
        open: "Add a card",
    },
    payment: {
        glyph: "flash-outline",
        label: "Credit for Happy Inference",
        detail: "Owners can cap monthly spend in Settings.",
        open: "Add credit",
    },
    unknown: {
        glyph: "time-outline",
        label: "A step from a newer Happy",
        detail: "Update Happy to see it here.",
        open: "Open",
    },
};

/** What the step's one row says of where it stands, from its live view. */
function otherDetail(view: CloudOnboardingView, fallback: string): string {
    switch (view.kind) {
        case "profile":
            return view.name.trim() || fallback;
        case "teammates":
            return view.invites.length === 0
                ? fallback
                : view.invites.length === 1
                  ? "1 invite sent."
                  : `${String(view.invites.length)} invites sent.`;
        case "payment":
            return view.ask === "method"
                ? (view.method ?? fallback)
                : view.balance
                  ? `Balance ${view.balance}.`
                  : fallback;
        default:
            return fallback;
    }
}

/**
 * Every step without rows of its own: the profile, teammates, a card, credit,
 * and a step this Happy cannot show. One row says what the step is and where
 * it stands, and the card's action opens the step's own form in a dialog over
 * the chat, so the card is one size whatever that form holds. A step only
 * someone else can finish says so where its actions would be.
 */
function OtherCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly kind: OtherKind;
    readonly view: CloudOnboardingView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, kind, view } = props;
    const [sheet, sheetSet] = useState(false);
    const open = view !== undefined && !props.settled;
    const row = OTHER_ROWS[kind];
    const mark = <Ionicon name={row.glyph} size={20} />;
    const page = open
        ? cloudOnboardingStepPage(
              view,
              step.serverLabel,
              () => undefined,
              () => undefined,
          )
        : undefined;
    // Only someone else can finish it, or this Happy cannot show it: nothing to press.
    const notice = open && view.kind === "notice" ? page : undefined;
    const settled: Settled | undefined =
        props.settled ??
        (notice
            ? {
                  state: "unavailable",
                  label: notice.title,
                  note: typeof notice.copy === "string" ? notice.copy : "",
              }
            : undefined);
    const opening: Row = { mark, label: row.label, detail: row.detail, quiet: true };
    const { rows, had, remember } = useRows(
        step,
        settled,
        view && view.kind !== "notice"
            ? [{ mark, label: row.label, detail: otherDetail(view, row.detail) }]
            : undefined,
        [opening],
    );
    const waiting = open && view.kind === "payment" && view.waiting === true;
    const error = !open
        ? undefined
        : "error" in view
          ? view.error
          : view.kind === "profile"
            ? view.message
            : undefined;
    const close = () => sheetSet(false);
    const action = step.action;
    return (
        <>
            <Card
                actions={
                    <StepCardActions
                        later={laterOf(step, waiting)}
                        primary={{ label: row.open, busy: waiting, onSelect: () => sheetSet(true) }}
                    />
                }
                had={had && !notice}
                kind={kind}
                moving={open && !notice && stepComplete(step)}
                {...(remember ? { remember } : {})}
                settled={settled}
                state={error ? "failed" : waiting ? "working" : "idle"}
                status={
                    error ? (
                        <StepCardStatus tone="problem">{error}</StepCardStatus>
                    ) : waiting ? (
                        <StepCardStatus tone="working">{BROWSER_NOTE}</StepCardStatus>
                    ) : (
                        <StepCardStatus>{standingNote(step)}</StepCardStatus>
                    )
                }
            >
                <StepCardRows reserve={1}>{rows.map((entry) => rowDraw(entry, kind))}</StepCardRows>
            </Card>
            {sheet && page && !notice && !settled ? (
                <ModalOverlay onDismiss={close} onEscape={close}>
                    <Modal
                        {...(action
                            ? {
                                  footer: (
                                      <Button
                                          disabled={action.disabled}
                                          loading={action.busy}
                                          onClick={action.onSelect}
                                          variant="primary"
                                      >
                                          {action.label}
                                      </Button>
                                  ),
                              }
                            : {})}
                        onClose={close}
                        size="medium"
                        title={page.title}
                    >
                        <div
                            className="happy-step-card-sheet"
                            data-stack={page.stack ? "" : undefined}
                        >
                            {page.art}
                            {/* A step that sells something says what under its picture. */}
                            {page.stack ? (
                                <p className="happy-step-card-sheet__copy">{page.copy}</p>
                            ) : null}
                            {page.body}
                        </div>
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}

/**
 * C-409 CloudOnboardingChatStep — one of the server's setup gates as a card in
 * the onboarding chat. Every gate is the same `OnboardingStepCard`: the same
 * header, rows, actions and status line, each card one height in every state
 * of its step. Props only.
 */
export function CloudOnboardingChatStep(props: CloudOnboardingChatStepProps) {
    const { view } = props;
    // Drawn by the app from the server's own stores, in this card's place:
    // the same element in every state, so the card is never taken down.
    if (props.live) return props.live;
    const settled = settledOf(props);
    switch (props.kind) {
        case "computer":
            if (view && view.kind !== "computer") break;
            return <ComputerCard settled={settled} step={props} view={view} />;
        case "inference":
            if (view && view.kind !== "inference") break;
            return <AiCard settled={settled} step={props} view={view} />;
        case "plugins":
            if (view && view.kind !== "plugins") break;
            return <CodeCard settled={settled} step={props} view={view} />;
        case "mobileApp":
            if (view && view.kind !== "mobileApp") break;
            return <PhoneCard settled={settled} step={props} view={view} />;
        default:
            return <OtherCard kind={props.kind} settled={settled} step={props} view={view} />;
    }
    // A step whose view is not its own: a notice that only someone else can finish it.
    return <OtherCardFor kind={props.kind} settled={settled} step={props} view={view} />;
}

/**
 * A step with rows of its own whose view is a notice instead: its header by
 * its own kind, and the notice where its rows and actions would be.
 */
function OtherCardFor(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly kind: Kind;
    readonly view: CloudOnboardingView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, view } = props;
    const page = view
        ? cloudOnboardingStepPage(
              view,
              step.serverLabel,
              () => undefined,
              () => undefined,
          )
        : undefined;
    const settled: Settled = props.settled ?? {
        state: "unavailable",
        label: page?.title ?? "Almost ready",
        note: typeof page?.copy === "string" ? page.copy : "",
    };
    return (
        <Card actions={null} kind={props.kind} settled={settled} state="unavailable" status={null}>
            <StepCardRows reserve={props.kind === "inference" || props.kind === "plugins" ? 2 : 1}>
                <StepCardRow
                    detail="This page moves on by itself once it can."
                    label="Nothing to do here yet"
                    mark={<Ionicon name="time-outline" size={20} />}
                    quiet
                />
            </StepCardRows>
        </Card>
    );
}
