import { t } from "happy-desktop-i18n";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Button } from "./Button";
import {
    CloudOnboardingProviderDialog,
    type CloudOnboardingProviderDialogProps,
} from "./CloudOnboardingProviderDialog";
import {
    CloudOnboardingProviderMark,
    CloudOnboardingProviderRows,
    type CloudOnboardingDiscover,
    type CloudOnboardingProvider,
    type CloudOnboardingDiscoveredItem,
    type CloudOnboardingFoundGit,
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
    StepCardNestedRows,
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
    | "notifications"
    | "inference"
    | "plugins"
    | "teammates"
    | "paymentMethod"
    | "payment"
    | "unknown";

/**
 * The agent's own words for a step's card, field by field; where one is left
 * out, the card says its own. Amounts and what a step gives stay the step's.
 */
export interface CloudOnboardingChatStepCopy {
    readonly title?: string;
    /** The card's words: its line of why, or the body of a card that has one. */
    readonly body?: string;
    /** The card's own primary, where the card names it. */
    readonly primaryLabel?: string;
    readonly skipLabel?: string;
}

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
     * This app connects the computer it runs on by itself, and agents can work
     * there: the computer card is then about connecting this computer, in
     * every state of it. Never a Windows computer, which runs no agents' work
     * yet, so what the card says would not be true of it.
     */
    readonly thisComputer?: Exclude<CloudOnboardingComputerOs, "windows">;
    /**
     * What the agent put first: on the code step the code host, on the AI
     * step the AI the person said they use. Its row leads; none is highlighted.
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
    /** The agent's own words for the card, in every state of it. */
    readonly copy?: CloudOnboardingChatStepCopy;
    /**
     * The server counts the step done. Nothing is left to press: the server
     * writes the step's result into the chat by itself, so the card says it
     * is moving on until that result makes it the finished card.
     */
    readonly complete?: boolean;
    /**
     * The step has what it needs and stands until the person says to go on:
     * Skip becomes this Continue, and more accounts or hosts can be connected.
     * Absent, the step is still open, or ends by itself once it is done.
     */
    readonly proceed?: Omit<SetupPageAction, "label">;
    /** The step's own action, for the form a card opens over the chat, such as Add credit. */
    readonly action?: SetupPageAction;
    /**
     * Skip: leaving the step for later, on every step's card whether or not
     * it is required, from the moment the card is drawn.
     */
    readonly later?: Omit<SetupPageSecondaryAction, "label">;
    /** The server needs the step to finish setup, as its gate says once it is read. */
    readonly required?: boolean;
    /** Another way through the step, in Later's place. */
    readonly alternative?: SetupPageSecondaryAction;
    /** Why the action waits, said in the status line while it does. */
    readonly footnote?: string;
    /** The dialog the card opens over the chat; without it, the card keeps its own. */
    readonly form?: CloudOnboardingChatStepForm;
    /** The browser page of the sign-in the card waits for was opened again. */
    onSignInReopen?(): void;
    /** The command for another machine was copied. */
    onCommandCopy?(): void;
}

/** A card's own dialog: whether it is open, and what opens and closes it. */
export interface CloudOnboardingChatStepForm {
    readonly open: boolean;
    /** `main`: the card's main button; `other`: the one beside it. */
    onOpen(opener: "main" | "other"): void;
    /** `closed`: dismissed; `chosen`: left for what was chosen in it. */
    onClose(closing: "closed" | "chosen"): void;
}

function useForm(step: CloudOnboardingChatStepProps): CloudOnboardingChatStepForm {
    const [open, openSet] = useState(false);
    return step.form ?? { open, onOpen: () => openSet(true), onClose: () => openSet(false) };
}

type Kind = CloudOnboardingChatStepKind;

/** Each card's title, whatever state it is in. */
function titles(): Readonly<Record<Kind, string>> {
    const words = t().onboarding.chatStep;
    return {
        profile: words.titleProfile,
        computer: words.titleComputer,
        mobileApp: words.titleMobileApp,
        notifications: words.titleNotifications,
        inference: words.titleInference,
        plugins: words.titlePlugins,
        teammates: words.titleTeammates,
        paymentMethod: words.titlePaymentMethod,
        payment: words.titlePayment,
        unknown: words.titleUnknown,
    };
}

/** Each card's one line of why, the same in every state, so nothing in it moves. */
function whys(): Readonly<Record<Kind, string>> {
    const words = t().onboarding.chatStep;
    return {
        profile: words.whyProfile,
        computer: words.whyComputer,
        mobileApp: words.whyMobileApp,
        notifications: words.whyNotifications,
        inference: words.whyInference,
        plugins: words.whyPlugins,
        teammates: words.whyTeammates,
        paymentMethod: words.whyPaymentMethod,
        payment: words.whyPayment,
        unknown: words.whyUnknown,
    };
}

/** Each card's mark, in its header's tile. */
const MARKS: Readonly<Record<Kind, IoniconName>> = {
    profile: "person-circle-outline",
    computer: "laptop-outline",
    mobileApp: "phone-portrait-outline",
    notifications: "notifications-outline",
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

/** Where a card that is not live stands: finished, asked again, or waiting for its server. */
function settledOf(props: CloudOnboardingChatStepProps): Settled | undefined {
    const words = t().onboarding.chatStep;
    if (props.result)
        return props.result.outcome === "done"
            ? { state: "done", label: props.result.label || words.done, note: words.doneNote }
            : {
                  state: "skipped",
                  label: props.result.label || words.skipped,
                  note: words.skippedNote,
              };
    if (props.superseded)
        return { state: "superseded", label: words.superseded, note: words.supersededNote };
    if (props.view) return undefined;
    return { state: "waiting", label: "", note: "" };
}

/** A row as a card draws it, and whether what it says is only true for the moment. */
type Row = StepCardRowProps & {
    /** Its detail says what is going on right now, such as a look or a sign-in under way. */
    readonly passing?: true;
    /** Names the row among its siblings, where they come and go. */
    readonly id?: string;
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

/** The agent's words for the card being drawn, read by its frame. */
const StepCopy = createContext<CloudOnboardingChatStepCopy | undefined>(undefined);

/** Cards whose words are a body of their own: the agent's body goes there, not in the why line. */
const BODIED: ReadonlySet<Kind> = new Set(["mobileApp", "notifications"]);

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
    // By name where rows have one, as others may come between them.
    const openingOf = (row: Row, index: number): Row =>
        (row.id === undefined ? opening[index] : opening.find((entry) => entry.id === row.id)) ??
        row;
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
                  rowKept(row, openingOf(row, index), settled?.state === "superseded"),
              )
            : opening,
        had: had !== undefined,
    };
}

/** The frame every step's card shares: its header by kind, then the bands it is given. */
function Card(props: {
    readonly kind: Kind;
    /** Its title and its why, where they are not its kind's own; the agent's come first. */
    readonly title?: string;
    readonly why?: string;
    /** The why is its body, as many lines as it takes, and it has no rows. */
    readonly whyFull?: boolean;
    readonly state: OnboardingStepCardState;
    readonly settled: Settled | undefined;
    /** Its rows are kept from when it was open: it waits for the chat, not for its server. */
    readonly had?: boolean;
    /** The step has what it needs and nothing is left to press: the chat goes on by itself. */
    readonly moving?: boolean;
    readonly remember?: (node: HTMLElement | null) => void;
    readonly children?: ReactNode;
    /** The actions while the step is open. */
    readonly actions: ReactNode;
    /** The status line while the step is open. */
    readonly status: ReactNode;
}) {
    const copy = useContext(StepCopy);
    // Done and waiting for the server's word, whether the step is still the
    // one on screen or its server has already moved past it: the same line.
    const waiting = props.settled?.state === "waiting";
    const moving =
        (!props.settled && props.moving === true) ||
        ((props.settled?.state === "unavailable" || waiting) && props.had === true);
    // Its server is connecting in this window: open, looking, nothing to press yet.
    const settled = moving
        ? {
              // Said once a step has what it needs: its result comes from the server.
              state: "unavailable" as const,
              label: t().onboarding.chatStep.movingLabel,
              note: t().onboarding.chatStep.moving,
          }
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
            title={copy?.title ?? props.title ?? titles()[props.kind]}
            why={
                (BODIED.has(props.kind) ? undefined : copy?.body) ?? props.why ?? whys()[props.kind]
            }
            {...(props.whyFull ? { whyFull: true } : {})}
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
    const { passing: _passing, id, ...drawn } = row;
    return <StepCardRow key={id ?? key} {...drawn} />;
}

/** The way out at the action band's far end: another way through, or Later. */
function laterOf(
    step: CloudOnboardingChatStepProps,
    disabled?: boolean,
): StepCardAction | undefined {
    const way =
        step.alternative ??
        (step.later
            ? { ...step.later, label: step.copy?.skipLabel ?? t().common.action.skip }
            : undefined);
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
    const words = t().onboarding.chatStep;
    return step.required ? words.required : words.optional;
}

/* ---- Pair your computer ---------------------------------------------------- */

type ComputerView = Extract<CloudOnboardingView, { readonly kind: "computer" }>;

const OS_GLYPH: Readonly<Record<CloudOnboardingComputerRow["os"], IoniconName>> = {
    mac: "logo-apple",
    linux: "logo-tux",
    windows: "logo-windows",
    other: "desktop-outline",
};

/** This computer, then that only the reader's agents use it. */
function hereNote(os: CloudOnboardingComputerOs): string {
    const words = t().onboarding.chatStep;
    return words.hereNote({ os, note: words.privateNote });
}

/** A machine joined by the command, as the card's one row. */
function machineRow(row: CloudOnboardingComputerRow): Row {
    const words = t().onboarding.chatStep;
    const end: StepCardRowEnd =
        row.state.kind === "online"
            ? { kind: "done", label: words.online }
            : row.state.kind === "joining"
              ? { kind: "working", label: words.joining }
              : row.state.kind === "failed"
                ? { kind: "failed", label: words.failed }
                : {
                      kind: "note",
                      label: row.state.kind === "offline" ? words.offline : words.notYet,
                  };
    return {
        mark: <Ionicon name={OS_GLYPH[row.os]} size={20} />,
        label: row.name,
        detail:
            row.state.kind === "failed" ? row.state.reason : (row.note ?? words.connectedByCommand),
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
 *
 * Where the app connects this computer itself and agents can work on it
 * (`thisComputer`), the card is about that alone: what connecting is for, in
 * full, in the row's place, with "Use this Mac" and how it goes under it. The
 * command for another machine is still under "Advanced", and closing its
 * dialog comes back to this computer.
 */
function ComputerCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: ComputerView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, view, settled } = props;
    const form = useForm(step);
    const os = view?.hostOs ?? step.hostOs;
    const here = step.thisComputer;
    // About this computer, the card says so under the command's dialog too.
    const app = view !== undefined && (view.setup === "app" || here !== undefined);
    const progress = view?.progress ?? { kind: "idle" as const };
    const working = progress.kind === "working";
    const paired = progress.kind === "connected";
    const newest = view && !app ? view.computers.at(-1) : undefined;
    const words = t().onboarding.chatStep;
    const opening: Row = {
        mark: <Ionicon name={os ? OS_GLYPH[os] : "desktop-outline"} size={20} />,
        label: words.yourComputer,
        detail: os ? hereNote(os) : words.privateNote,
        quiet: true,
    };
    const live: Row | undefined = !view
        ? undefined
        : app
          ? {
                mark: <Ionicon name={OS_GLYPH[view.hostOs]} size={20} />,
                label: words.yourComputer,
                detail: hereNote(view.hostOs),
                ...(working
                    ? { end: { kind: "working" as const, label: words.pairing } }
                    : paired
                      ? { end: { kind: "done" as const, label: words.paired } }
                      : progress.kind === "failed"
                        ? { end: { kind: "failed" as const, label: words.stopped } }
                        : {}),
            }
          : newest
            ? machineRow(newest)
            : {
                  mark: <Ionicon name="terminal-outline" size={20} />,
                  label: words.anotherMachine,
                  detail: words.anotherMachineDetail,
              };
    const { rows, had, remember } = useRows(step, settled, live ? [live] : undefined, [opening]);
    const commandFailed = view?.command?.kind === "failed" ? view.command.error : undefined;
    const joining = newest?.state.kind === "joining";
    // Connected and not counted yet, the card about this computer keeps Skip.
    const counting = here !== undefined && paired && !stepComplete(step);
    const moving = (paired && !counting) || stepComplete(step);
    const state: OnboardingStepCardState =
        progress.kind === "failed" || commandFailed || newest?.state.kind === "failed"
            ? "failed"
            : working || moving || counting || joining
              ? "working"
              : "idle";
    const status = !view ? null : app ? (
        counting ? (
            <StepCardStatus tone="working">{words.moving}</StepCardStatus>
        ) : working ? (
            <StepCardStatus tone="working">{`${progress.label}…`}</StepCardStatus>
        ) : progress.kind === "failed" ? (
            <StepCardStatus tone="problem">{progress.reason}</StepCardStatus>
        ) : (
            <StepCardStatus>{standingNote(step)}</StepCardStatus>
        )
    ) : commandFailed ? (
        <StepCardStatus tone="problem">{commandFailed}</StepCardStatus>
    ) : joining ? (
        <StepCardStatus tone="working">{words.waitingJoin}</StepCardStatus>
    ) : (
        <StepCardStatus>{newest ? standingNote(step) : words.runOnce}</StepCardStatus>
    );
    const commandShow = {
        label: step.copy?.primaryLabel ?? words.showCommand,
        onSelect: () => form.onOpen("main"),
    };
    const actions = !view ? (
        <StepCardActions later={laterOf(step)} />
    ) : app ? (
        <StepCardActions
            // Connecting may never end by itself, so the way out stays open.
            later={laterOf(step)}
            primary={{
                label:
                    progress.kind === "failed"
                        ? t().common.action.tryAgain
                        : (step.copy?.primaryLabel ??
                          t().onboarding.computer.use({ os: view.hostOs })),
                busy: working || counting,
                ...(view.onUse ? { onSelect: view.onUse } : {}),
            }}
            {...(view.onRemote
                ? {
                      secondary: {
                          label: words.advanced,
                          disabled: working || counting,
                          onSelect: () => {
                              form.onOpen("other");
                              view.onRemote?.();
                          },
                      },
                  }
                : {})}
        />
    ) : (
        <StepCardActions later={laterOf(step)} primary={commandShow} />
    );
    const commandClose = () => {
        if (!here || !view?.onLocal) return form.onClose("closed");
        form.onClose("chosen");
        view.onLocal();
    };
    return (
        <>
            <Card
                actions={actions}
                had={had}
                kind="computer"
                {...(here
                    ? {
                          title: words.titleThisComputer({ os: here }),
                          why: words.whyThisComputer,
                          whyFull: true,
                      }
                    : {})}
                moving={view !== undefined && moving}
                {...(remember ? { remember } : {})}
                settled={settled}
                state={state}
                status={status}
            >
                {here ? null : (
                    <StepCardRows label={words.computer} reserve={1}>
                        {rows.map((row) => rowDraw(row, "computer"))}
                    </StepCardRows>
                )}
            </Card>
            {view && view.setup !== "app" && !settled && form.open ? (
                <ModalOverlay onDismiss={commandClose} onEscape={commandClose}>
                    <Modal
                        onClose={commandClose}
                        size="large"
                        title={t().onboarding.computer.connectTitle}
                    >
                        {(() => {
                            const {
                                kind: _kind,
                                required: _required,
                                shared: _shared,
                                onLocal,
                                ...body
                            } = view;
                            return (
                                <CloudOnboardingComputerBody
                                    {...body}
                                    {...(onLocal
                                        ? {
                                              onLocal: () => {
                                                  form.onClose("chosen");
                                                  onLocal();
                                              },
                                          }
                                        : {})}
                                    {...(step.onCommandCopy
                                        ? { onCommandCopy: step.onCommandCopy }
                                        : {})}
                                    serverName={
                                        step.serverLabel ??
                                        t().onboarding.cloudOnboarding.yourServer
                                    }
                                />
                            );
                        })()}
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}

/* ---- What a look at this computer found: the AI card and the code card ----- */

/** What both cards' rows need of the card they stand in. */
interface FindContext {
    /** The step is over: nothing in it is offered any more. */
    readonly complete: boolean;
    /** A sign-in under way in the browser holds the rows' buttons. */
    readonly held: boolean;
}

/** One sign-in the look found: what it is, where it was kept, and its own Import. */
function foundRow(
    item: Pick<CloudOnboardingDiscoveredItem, "id" | "label" | "detail" | "signsOut" | "state">,
    mark: ReactNode,
    /** What an import that landed says, until the card lists it as an account. */
    importedLabel: string,
    { complete, held }: FindContext,
): Row {
    const words = t().onboarding.chatStepMore;
    const { state, label } = item;
    const base = {
        id: `found:${item.id}`,
        nested: true as const,
        mark,
        label,
        detail: item.detail,
    };
    switch (state.kind) {
        case "ready":
            return {
                ...base,
                ...(item.signsOut ? { detail: words.findSignsOut({ from: item.detail }) } : {}),
                ...(complete
                    ? { quiet: true }
                    : {
                          end: {
                              kind: "action",
                              label: words.import,
                              ariaLabel: words.importNamed({ label }),
                              disabled: state.busy || held,
                              onSelect: state.onImport,
                          },
                      }),
            };
        case "importing":
            return { ...base, end: { kind: "action", label: words.import, busy: true } };
        case "checking":
            return { ...base, end: { kind: "working", label: words.checking } };
        case "imported":
            return { ...base, end: { kind: "done", label: importedLabel } };
        case "connected":
            return { ...base, end: { kind: "done", label: words.connected } };
        case "duplicate":
            return { ...base, end: { kind: "note", label: words.alreadyAdded } };
        case "failed":
            return {
                ...base,
                detail: state.message,
                tone: "problem",
                ...(state.onRetry && !complete
                    ? {
                          end: {
                              kind: "action",
                              label: t().common.action.tryAgain,
                              ariaLabel: `${t().common.action.tryAgain}: ${label}`,
                              disabled: held,
                              onSelect: state.onRetry,
                          },
                      }
                    : {}),
            };
    }
}

/** The look's row before anything is known of it: what it looks for. */
function findOpeningRow(label: string): Row {
    return {
        id: "find",
        mark: <Ionicon name="search-outline" size={20} />,
        label,
        detail: t().onboarding.chatStepMore.findDetail,
        quiet: true,
    };
}

/** The look at this computer: its one place, from connecting it to what it found. */
function findRow(
    opening: Row,
    discover: CloudOnboardingDiscover | undefined,
    found: readonly Pick<CloudOnboardingDiscoveredItem, "state">[],
    context: FindContext & {
        /** Names Import all by what it imports, for a screen reader. */
        readonly importAll: string;
        /** The step ends with what it has: nothing more is looked for here. */
        readonly closed: boolean;
    },
): Row {
    const words = t().onboarding.chatStepMore;
    const { complete, held } = context;
    const { quiet: _quiet, ...base } = opening;
    const ready = found.filter((item) => item.state.kind === "ready");
    const action = (label: string, onSelect: () => void) =>
        context.closed || complete
            ? { quiet: true }
            : {
                  end: {
                      kind: "action" as const,
                      label,
                      ariaLabel: `${label}: ${base.label}`,
                      disabled: held,
                      onSelect,
                  },
              };
    switch (discover?.kind) {
        case undefined:
        case "unavailable":
            return {
                ...base,
                detail:
                    discover?.reason === "scope"
                        ? words.privateSearch
                        : t().desktop.inferenceDiscovery.runUnavailable,
                quiet: true,
            };
        case "connect":
            return {
                ...base,
                detail: discover.error ?? words.findConnect,
                ...(discover.error ? { tone: "problem" as const } : {}),
                ...action(
                    discover.error ? t().common.action.tryAgain : t().common.action.connect,
                    discover.onConnect,
                ),
            };
        case "searching":
            return {
                ...base,
                detail: discover.waiting
                    ? t().onboarding.inferenceDiscovery.waiting
                    : words.findLooking,
                passing: true,
                end: {
                    kind: "working",
                    label: discover.waiting ? words.findConnecting : words.looking,
                },
            };
        case "found":
        case "importing":
            return {
                ...base,
                detail: complete ? words.findListed : words.findFound,
                // One is imported from its own row; several, at once from here.
                ...(discover.kind === "found" && ready.length > 1 && !complete
                    ? {
                          end: {
                              kind: "action",
                              label: words.findAll,
                              ariaLabel: context.importAll,
                              disabled: discover.busy || held,
                              onSelect: discover.onImportAll,
                          },
                      }
                    : {}),
            };
        case "ask":
            return {
                ...base,
                ...(discover.failed
                    ? {
                          detail: discover.denied
                              ? t().onboarding.inferenceDiscovery.denied
                              : t().onboarding.inferenceDiscovery.failed,
                          tone: "problem" as const,
                      }
                    : discover.none
                      ? { detail: t().onboarding.providerRows.nothingToImport }
                      : found.length > 0
                        ? { detail: words.findListed }
                        : {}),
                ...action(
                    discover.failed || discover.none ? t().common.action.tryAgain : words.find,
                    discover.onSearch,
                ),
            };
    }
}

/** The look stopped, or this computer could not be connected for it. */
function findStopped(discover: CloudOnboardingDiscover | undefined): boolean {
    return (
        (discover?.kind === "connect" && discover.error !== undefined) ||
        (discover?.kind === "ask" && discover.failed === true)
    );
}

/* ---- Connect your AI ------------------------------------------------------- */

type InferenceView = Extract<CloudOnboardingView, { readonly kind: "inference" }>;

/** The two plans a person most likely already pays for: the card's first two rows, always. */
const AI_ROWS = ["chatgpt", "claude"] as const satisfies readonly CloudOnboardingProvider[];

const AI_NAMES: Readonly<Record<(typeof AI_ROWS)[number], string>> = {
    chatgpt: "ChatGPT",
    claude: "Claude",
};

function aiOffers(): Readonly<Record<(typeof AI_ROWS)[number], string>> {
    const words = t().onboarding.chatStepMore;
    return { chatgpt: words.chatGptOffer, claude: words.claudeOffer };
}

/** ChatGPT's own sign-in, in the browser: open while it runs, done once it added the account. */
function chatGptSigningIn(dialog: CloudOnboardingProviderDialogProps | undefined): boolean {
    return (
        dialog?.provider === "chatgpt" &&
        dialog.way === "plan" &&
        dialog.planBrowser === true &&
        dialog.phase !== "done"
    );
}

/**
 * Connecting the AI: the look at this computer first, in a row of its own in
 * every state, with what it found, for whichever provider, listed under it,
 * each with its own Import; the card grows by those rows, and the rows after
 * them glide down with it. Then ChatGPT and Claude, one row each with its own
 * sign-in, whatever the look is doing. ChatGPT's sign-in waits in its row
 * while it runs in the browser. Every other provider's sign-in is under "Use
 * something else", in a dialog over the chat.
 *
 * With an account connected, a card with `proceed` stays as it is and Skip
 * becomes Continue: more can be imported and connected until it is pressed.
 * Without it the step has what it needs: the card waits for the server's
 * word, then says it, each row as it was.
 */
function AiCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: InferenceView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, settled, view } = props;
    const form = useForm(step);
    const open = view !== undefined && !settled;
    const viewRows = view?.rows ?? [];
    const words = t().onboarding.chatStepMore;
    const offers = aiOffers();
    const accounts = viewRows.flatMap((row) =>
        row.accounts.filter((account) => account.removal?.kind !== "suggestion"),
    );
    const connected = accounts.length > 0;
    const complete = stepComplete(step);
    // The step has what it needs and stands: more can be connected, until
    // Continue. It is there even while the server behind the card is still
    // connecting, so a card opened again after a restart is never stuck.
    const proceed =
        !complete && (!settled || settled.state === "waiting") ? step.proceed : undefined;
    const discover = open ? view.discover : undefined;
    const looking = discover?.kind === "searching" && !discover.waiting;
    const dialog = open ? view.dialog : undefined;
    const signingIn = dialog && chatGptSigningIn(dialog) ? dialog : undefined;
    const signInFailed = signingIn?.phase === "idle" && signingIn.error !== undefined;
    const browse = (url: string) => {
        if (signingIn?.onExternalOpen) signingIn.onExternalOpen(url);
        else window.open(url, "_blank", "noopener,noreferrer");
    };
    // The AI the person said they use leads; no row is highlighted over another.
    const order =
        step.focus === "claude"
            ? (["claude", "chatgpt"] as const)
            : (["chatgpt", "claude"] as const);
    const openingOf = (id: (typeof AI_ROWS)[number]): Row => ({
        id,
        mark: <CloudOnboardingProviderMark provider={id} size={24} />,
        label: AI_NAMES[id],
        detail: offers[id],
        quiet: true,
    });
    const rowOf = (id: (typeof AI_ROWS)[number]): Row => ({ id, ...rowSays(id) });
    const rowSays = (id: (typeof AI_ROWS)[number]): Row => {
        const { mark, label } = openingOf(id);
        const row = viewRows.find((entry) => entry.id === id);
        if (!row) return { mark, label, detail: words.notOffered, quiet: true };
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
                          label: t().common.action.tryAgain,
                          ...(signingIn.onSignInStart ? { onSelect: signingIn.onSignInStart } : {}),
                      },
                  }
                : {
                      mark,
                      label,
                      detail: signingIn.signIn ? words.finishSignIn : words.openingChatGpt,
                      passing: true,
                      end: {
                          kind: "action",
                          label: words.openAgain,
                          disabled: !signingIn.signIn,
                          onSelect: () => {
                              if (!signingIn.signIn) return;
                              step.onSignInReopen?.();
                              browse(signingIn.signIn.url);
                          },
                      },
                  };
        const first = own[0];
        if (first)
            return {
                mark,
                label,
                detail:
                    own.length > 1
                        ? t().onboarding.providerRows.accounts({ count: own.length })
                        : first.detail
                          ? words.accountDetail({ label: first.label, detail: first.detail })
                          : first.label,
                end: { kind: "done", label: words.connected },
            };
        if (row.checking)
            return {
                mark,
                label,
                detail: row.offer ?? offers[id],
                passing: true,
                end: { kind: "working", label: words.checking },
            };
        return {
            mark,
            label,
            detail: row.offer ?? offers[id],
            // Once the step is done nothing else is offered in the card: the rest is in Settings.
            // A look under way leaves signing in directly open.
            ...(complete
                ? {}
                : {
                      end: {
                          kind: "action" as const,
                          label: t().common.action.connect,
                          ariaLabel: words.connectNamed({ name: label }),
                          disabled: signingIn !== undefined,
                          ...(row.onOpen ? { onSelect: row.onOpen } : {}),
                      },
                  }),
        };
    };
    // Everything the look found, the two leading providers' first.
    const found = [
        ...order.flatMap((id) => viewRows.find((row) => row.id === id)?.found ?? []),
        ...viewRows
            .filter((row) => !AI_ROWS.some((id) => id === row.id))
            .flatMap((row) => row.found ?? []),
    ];
    const context = { complete, held: signingIn !== undefined };
    const findOpening = findOpeningRow(t().onboarding.providerRows.discover);
    const { rows, had, remember } = useRows(
        step,
        settled,
        view
            ? [
                  findRow(findOpening, discover, found, {
                      ...context,
                      importAll: t().onboarding.providerRows.importAll,
                      // Once the step ends with an account the rest is in Settings.
                      closed: connected && !proceed,
                  }),
                  ...found.map((item) =>
                      foundRow(
                          item,
                          <CloudOnboardingProviderMark provider={item.provider} size={20} />,
                          words.imported,
                          context,
                      ),
                  ),
                  ...order.map(rowOf),
              ]
            : undefined,
        [findOpening, ...order.map(openingOf)],
    );
    const nested = rows.filter((row) => row.nested);
    const findFailed = findStopped(discover);
    const importing = found.some((item) => item.state.kind === "importing");
    const state: OnboardingStepCardState =
        view?.error || signInFailed || (findFailed && !connected && !signingIn)
            ? "failed"
            : signingIn || importing || complete
              ? "working"
              : looking
                ? "loading"
                : "idle";
    const status = view?.error ? (
        <StepCardStatus tone="problem">{view.error}</StepCardStatus>
    ) : signInFailed ? (
        <StepCardStatus tone="problem">{words.signInFailed}</StepCardStatus>
    ) : signingIn ? (
        <StepCardStatus tone="working">{words.finishInBrowser}</StepCardStatus>
    ) : importing ? (
        <StepCardStatus tone="working">{words.importing}</StepCardStatus>
    ) : looking && (proceed || !connected) && !complete ? (
        <StepCardStatus tone="working">{words.lookingHere}</StepCardStatus>
    ) : proceed ? (
        <StepCardStatus>{words.addMore}</StepCardStatus>
    ) : (
        <StepCardStatus>{standingNote(step)}</StepCardStatus>
    );
    const othersClose = () => form.onClose("closed");
    // A provider picked in the dialog opens its own form in the dialog's place.
    // What the look found stands in the card alone.
    const otherRows: CloudOnboardingProviderRow[] = viewRows.map(({ found: _found, ...row }) => ({
        ...row,
        ...(row.onOpen
            ? {
                  onOpen: () => {
                      row.onOpen?.();
                      form.onClose("chosen");
                  },
              }
            : {}),
    }));
    return (
        <>
            <Card
                actions={
                    <StepCardActions
                        later={
                            proceed
                                ? {
                                      label: t().common.action.continue,
                                      emphasis: "primary",
                                      busy: proceed.busy === true,
                                      disabled:
                                          proceed.disabled === true || signingIn !== undefined,
                                      onSelect: proceed.onSelect,
                                  }
                                : laterOf(step, signingIn !== undefined)
                        }
                        secondary={
                            signingIn
                                ? { label: t().common.action.cancel, onSelect: signingIn.onClose }
                                : {
                                      label: connected ? words.addAnother : words.useSomethingElse,
                                      disabled: viewRows.length === 0,
                                      onSelect: () => form.onOpen("other"),
                                  }
                        }
                    />
                }
                had={had && !proceed}
                kind="inference"
                moving={open && complete && !signingIn}
                {...(remember ? { remember } : {})}
                settled={settled}
                state={state}
                status={status}
            >
                <StepCardRows
                    label={words.aiAccounts}
                    reserve={Math.max(AI_ROWS.length + 1, rows.length)}
                >
                    {rows.filter((row) => row.id === "find").map((row) => rowDraw(row))}
                    <StepCardNestedRows count={nested.length}>
                        {nested.map((row) => rowDraw(row))}
                    </StepCardNestedRows>
                    {rows
                        .filter((row) => row.id !== "find" && !row.nested)
                        .map((row) => rowDraw(row))}
                </StepCardRows>
            </Card>
            {form.open && open && !signingIn && !complete ? (
                <ModalOverlay onDismiss={othersClose} onEscape={othersClose}>
                    <Modal
                        onClose={othersClose}
                        size="medium"
                        title={t().onboarding.chatStep.titleInference}
                    >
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

function codeHosts() {
    const words = t().onboarding.chatStepMore;
    return {
        github: { name: "GitHub", glyph: "logo-github", detail: words.githubDetail },
        gitlab: { name: "GitLab", glyph: "logo-gitlab", detail: words.gitlabDetail },
    } as const satisfies Record<
        "github" | "gitlab",
        { readonly name: string; readonly glyph: IoniconName; readonly detail: string }
    >;
}

/** A found git sign-in's mark: its host's, or a branch for any other. */
const GIT_MARKS: Readonly<Record<CloudOnboardingFoundGit["host"], IoniconName>> = {
    github: "logo-github",
    gitlab: "logo-gitlab",
    git: "git-branch-outline",
};

/**
 * Connecting the code: where git sign-ins can be looked for on this computer,
 * that look first with what it found under it, each with its own Import, as
 * on the AI card; then GitHub and GitLab, one row each with its own sign-in.
 * The host the agent put first leads; no way in is highlighted over another.
 * Every other tool is under "Other tools", in a dialog over the chat.
 *
 * With one connected, a card with `proceed` stands and Skip becomes Continue:
 * more hosts can be connected until it is pressed. Without it the card waits
 * for the server's word, then says it, each row as it was.
 */
function CodeCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: PluginsView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, settled, view } = props;
    const form = useForm(step);
    const open = view !== undefined && !settled;
    const order =
        step.focus === "gitlab" ? (["gitlab", "github"] as const) : (["github", "gitlab"] as const);
    const complete = stepComplete(step);
    const proceed =
        !complete && (!settled || settled.state === "waiting") ? step.proceed : undefined;
    const discover = open ? view.discover : undefined;
    const found = view?.found ?? [];
    const busy = open && (view.github?.busy === true || view.gitlab?.busy === true);
    const words = t().onboarding.chatStepMore;
    const hosts = codeHosts();
    const openingOf = (id: "github" | "gitlab"): Row => ({
        id,
        mark: <Ionicon name={hosts[id].glyph} size={24} />,
        label: hosts[id].name,
        detail: hosts[id].detail,
        quiet: true,
    });
    const rowOf = (id: "github" | "gitlab"): Row => {
        const { quiet: _quiet, ...opening } = openingOf(id);
        const live = view?.[id];
        // The way in beside what was found: the App, where the server has it.
        const base =
            id === "github" && view?.github?.app
                ? { ...opening, detail: words.githubAppDetail }
                : opening;
        if (!live)
            return view?.loading
                ? { ...base, passing: true, end: { kind: "working", label: words.loading } }
                : { ...base, detail: words.notOffered, quiet: true };
        if (live.connected) return { ...base, end: { kind: "done", label: words.connected } };
        // Once the step is done nothing else is offered in the card: the rest is in Settings.
        if (complete) return base;
        return {
            ...base,
            end: {
                kind: "action",
                label: t().common.action.connect,
                ariaLabel: words.connectNamed({ name: base.label }),
                ...(live.busy ? { busy: true } : {}),
                ...(live.onConnect ? { onSelect: live.onConnect } : {}),
            },
        };
    };
    const connected =
        view?.github?.connected === true ||
        view?.gitlab?.connected === true ||
        found.some((item) => item.state.kind === "imported");
    const context = { complete, held: false };
    const findOpening = findOpeningRow(words.findGit);
    const { rows, had, remember } = useRows(
        step,
        settled,
        view
            ? [
                  // Without a look to make, the hosts' own sign-ins are all there is.
                  ...(view.discover
                      ? [
                            findRow(findOpening, view.discover, found, {
                                ...context,
                                importAll: words.findGitAll,
                                closed: connected && !proceed,
                            }),
                            ...found.map((item) =>
                                foundRow(
                                    item,
                                    <Ionicon name={GIT_MARKS[item.host]} size={20} />,
                                    words.connected,
                                    context,
                                ),
                            ),
                        ]
                      : []),
                  ...order.map(rowOf),
              ]
            : undefined,
        order.map(openingOf),
    );
    const hostRow = (row: Row) => order.some((id) => id === row.id);
    const looked = rows.filter((row) => !hostRow(row));
    const looking = discover?.kind === "searching" && !discover.waiting;
    const importing = found.some((item) => item.state.kind === "importing");
    const state: OnboardingStepCardState =
        view?.error || (findStopped(discover) && !connected && !busy)
            ? "failed"
            : busy || importing || complete
              ? "working"
              : view?.loading || looking
                ? "loading"
                : "idle";
    const status = view?.error ? (
        <StepCardStatus tone="problem">{view.error}</StepCardStatus>
    ) : busy ? (
        <StepCardStatus tone="working">{t().onboarding.chatStep.browser}</StepCardStatus>
    ) : importing && !complete ? (
        <StepCardStatus tone="working">{words.importing}</StepCardStatus>
    ) : looking && !complete ? (
        <StepCardStatus tone="working">{words.lookingHere}</StepCardStatus>
    ) : proceed ? (
        <StepCardStatus>{words.addMore}</StepCardStatus>
    ) : (
        <StepCardStatus>{standingNote(step)}</StepCardStatus>
    );
    const othersClose = () => form.onClose("closed");
    return (
        <>
            <Card
                actions={
                    <StepCardActions
                        later={
                            proceed
                                ? {
                                      label: t().common.action.continue,
                                      emphasis: "primary",
                                      busy: proceed.busy === true,
                                      disabled: proceed.disabled === true,
                                      onSelect: proceed.onSelect,
                                  }
                                : laterOf(step)
                        }
                        secondary={{
                            label: words.otherTools,
                            disabled: !view || view.jobs.length === 0,
                            onSelect: () => form.onOpen("other"),
                        }}
                    />
                }
                had={had && !proceed}
                kind="plugins"
                moving={open && complete}
                {...(remember ? { remember } : {})}
                settled={settled}
                state={state}
                status={status}
            >
                <StepCardRows label={words.codeHosts} reserve={Math.max(order.length, rows.length)}>
                    {/* The look and what it found, in one box: whichever comes or goes, the
                        hosts' rows under it glide once. */}
                    <StepCardNestedRows count={looked.length}>
                        {looked.map((row) => rowDraw(row))}
                    </StepCardNestedRows>
                    {rows.filter(hostRow).map((row) => rowDraw(row))}
                </StepCardRows>
            </Card>
            {form.open && open && !complete ? (
                <ModalOverlay onDismiss={othersClose} onEscape={othersClose}>
                    <Modal onClose={othersClose} size="medium" title={words.otherTools}>
                        <CloudOnboardingToolsBody {...view} />
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}

/* ---- Get Happy on your phone ----------------------------------------------- */

type PhoneView = Extract<CloudOnboardingView, { readonly kind: "mobileApp" }>;

/**
 * Getting the phone app, as an offer to take the step to the phone: Continue
 * on the phone opens the instructions over the chat (`action`), with how to
 * get Happy there and sign in. Signed in on the phone, the card waits for the
 * server's word, then says it.
 */
function PhoneCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: PhoneView | undefined;
    readonly settled: Settled | undefined;
}) {
    const { step, settled } = props;
    const words = t().onboarding.chatStepMore;
    const view = settled ? undefined : props.view;
    const moving = view?.registered === true || (view !== undefined && stepComplete(step));
    const action = step.action;
    return (
        <Card
            actions={
                <StepCardActions
                    later={laterOf(step)}
                    primary={{
                        label: step.copy?.primaryLabel ?? words.phoneHandoffContinue,
                        wide: true,
                        disabled: action?.disabled === true,
                        ...(action ? { onSelect: action.onSelect } : {}),
                    }}
                />
            }
            kind="mobileApp"
            moving={moving}
            settled={settled}
            state={moving ? "working" : "idle"}
            status={<StepCardStatus>{standingNote(step)}</StepCardStatus>}
        >
            <StepCardBody height={40} quiet={settled !== undefined}>
                <p className="happy-step-card__body-text">
                    {step.copy?.body ?? words.phoneHandoffBody}
                </p>
            </StepCardBody>
        </Card>
    );
}

/* ---- Notifications ------------------------------------------------------------ */

/**
 * Notifications: the same card on every device. Turn on mobile notifications
 * records the reader's consent on the server, and the phone asks for its
 * permission the next time Happy comes to the front there; nothing is asked
 * of this computer. It says why in two lines of its own, in the rows' place.
 */
function NotificationsCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly settled: Settled | undefined;
}) {
    const { step } = props;
    const words = t().onboarding.chatStepMore;
    const settled = props.settled?.state === "waiting" ? undefined : props.settled;
    const action = step.action;
    const busy = action?.busy === true;
    return (
        <Card
            actions={
                <StepCardActions
                    later={laterOf(step, busy)}
                    primary={{
                        label: busy
                            ? words.notificationsTurningOn
                            : (step.copy?.primaryLabel ?? words.notificationsTurnOn),
                        wide: true,
                        busy,
                        disabled: action?.disabled === true,
                        ...(action ? { onSelect: action.onSelect } : {}),
                    }}
                />
            }
            kind="notifications"
            moving={stepComplete(step)}
            settled={
                settled?.state === "skipped"
                    ? { ...settled, note: words.notificationsSkippedNote }
                    : settled
            }
            state={busy ? "working" : "idle"}
            status={<StepCardStatus>{standingNote(step)}</StepCardStatus>}
        >
            <StepCardBody height={40} quiet={settled !== undefined}>
                <p className="happy-step-card__body-text">
                    {step.copy?.body ?? words.notificationsBody}
                </p>
            </StepCardBody>
        </Card>
    );
}

/* ---- Every other step ------------------------------------------------------ */

type OtherKind = Exclude<
    Kind,
    "computer" | "inference" | "plugins" | "mobileApp" | "notifications"
>;

/** The one row of a step whose own form opens over the chat. */
function otherRows(): Readonly<
    Record<
        OtherKind,
        {
            readonly glyph: IoniconName;
            readonly label: string;
            readonly detail: string;
            readonly open: string;
        }
    >
> {
    const words = t().onboarding.chatStepMore;
    return {
        profile: {
            glyph: "camera-outline",
            label: words.profileLabel,
            detail: words.profileDetail,
            open: words.profileOpen,
        },
        teammates: {
            glyph: "mail-outline",
            label: words.teamLabel,
            detail: words.teamDetail,
            open: words.teamOpen,
        },
        paymentMethod: {
            glyph: "lock-closed-outline",
            label: words.cardLabel,
            detail: words.cardDetail,
            open: words.cardOpen,
        },
        payment: {
            glyph: "flash-outline",
            label: words.creditLabel,
            detail: words.creditDetail,
            open: words.creditOpen,
        },
        unknown: {
            glyph: "time-outline",
            label: words.newerLabel,
            detail: words.newerDetail,
            open: t().common.action.open,
        },
    };
}

/** What the step's one row says of where it stands, from its live view. */
function otherDetail(view: CloudOnboardingView, fallback: string): string {
    switch (view.kind) {
        case "profile":
            return view.name.trim() || fallback;
        case "teammates":
            return view.invites.length === 0
                ? fallback
                : t().onboarding.chatStepMore.invitesSent({ count: view.invites.length });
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
    const form = useForm(step);
    const open = view !== undefined && !props.settled;
    const row = otherRows()[kind];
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
    const close = () => form.onClose("closed");
    const action = step.action;
    // A payment step is its title and its button: no row, no standing line,
    // and its way out is Not now, unless the agent words it.
    const paying = kind === "paymentMethod" || kind === "payment";
    const later = laterOf(step);
    return (
        <>
            <Card
                actions={
                    <StepCardActions
                        {...(paying
                            ? later
                                ? {
                                      // Beside the button it answers, not at the card's far end.
                                      secondary: {
                                          ...later,
                                          label:
                                              step.copy?.skipLabel ??
                                              t().onboarding.chatStep.notNow,
                                      },
                                      even: true,
                                  }
                                : {}
                            : { later })}
                        primary={
                            // While Stripe's page is open in the browser, the
                            // card opens it again: a page closed unfinished
                            // never leaves the card with nothing to press.
                            waiting && action
                                ? {
                                      label: t().onboarding.chatStepMore.openAgain,
                                      busy: action.busy === true,
                                      onSelect: action.onSelect,
                                  }
                                : { label: row.open, onSelect: () => form.onOpen("main") }
                        }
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
                        <StepCardStatus tone="working">
                            {t().onboarding.chatStep.browser}
                        </StepCardStatus>
                    ) : (
                        <StepCardStatus>{paying ? undefined : standingNote(step)}</StepCardStatus>
                    )
                }
            >
                {paying ? null : (
                    <StepCardRows reserve={1}>
                        {rows.map((entry) => rowDraw(entry, kind))}
                    </StepCardRows>
                )}
            </Card>
            {form.open && page && !notice && !settled ? (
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
    return (
        <StepCopy value={props.copy}>
            <CloudOnboardingChatStepCard {...props} />
        </StepCopy>
    );
}

function CloudOnboardingChatStepCard(props: CloudOnboardingChatStepProps) {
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
        case "notifications":
            return <NotificationsCard settled={settled} step={props} />;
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
        label: page?.title ?? t().onboarding.cloudOnboarding.almostTitle,
        note: typeof page?.copy === "string" ? page.copy : "",
    };
    return (
        <Card actions={null} kind={props.kind} settled={settled} state="unavailable" status={null}>
            <StepCardRows reserve={props.kind === "inference" || props.kind === "plugins" ? 2 : 1}>
                <StepCardRow
                    detail={t().onboarding.chatStepMore.movesOn}
                    label={t().onboarding.chatStepMore.nothingYet}
                    mark={<Ionicon name="time-outline" size={20} />}
                    quiet
                />
            </StepCardRows>
        </Card>
    );
}
