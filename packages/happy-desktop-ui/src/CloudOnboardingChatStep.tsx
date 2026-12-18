import { useState, type ReactNode } from "react";
import { AssistantMark } from "./AssistantMark";
import { Button } from "./Button";
import {
    CloudOnboardingProviderDialog,
    type CloudOnboardingProviderDialogProps,
} from "./CloudOnboardingProviderDialog";
import {
    CloudOnboardingDiscoveredRows,
    CloudOnboardingProviderRows,
} from "./CloudOnboardingProviderRows";
import { cloudOnboardingStepPage, type CloudOnboardingView } from "./CloudOnboardingScreen";
import type { CloudOnboardingComputerOs } from "./CloudOnboardingComputer";
import { CloudOnboardingToolsBody } from "./CloudOnboardingTools";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { Ionicon } from "./vectorIcons/VectorIcon";
import { Spinner } from "./Spinner";
import type { SetupPageAction, SetupPageSecondaryAction } from "./SetupPage";

/**
 * A setup step the onboarding chat asks for after its conversation: one of
 * the server's gates, drawn as a card in the chat's dock from the same view
 * the walkthrough's page draws it from.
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
    /** The code host the agent put first on the code step: its row leads, as the primary one. */
    readonly focus?: "github" | "gitlab";
    /** Asked again further down: this card points there. */
    readonly superseded?: true;
    /**
     * The live card, drawn by the app from the connected server's own stores,
     * in this card's place while the step is open.
     */
    readonly live?: ReactNode;
    /** The server, as its rail tile names it. */
    readonly serverLabel?: string;
    /** The one thing the card asks for, such as Continue once the step is done. */
    readonly action?: SetupPageAction;
    /** Leaving an optional step for later; a required step has none. */
    readonly later?: Omit<SetupPageSecondaryAction, "label">;
    /** Another way through the step, in Later's place. */
    readonly alternative?: SetupPageSecondaryAction;
    /** Why the action waits, said quietly under it. */
    readonly footnote?: string;
}

/** Each card's title, whatever state it is in. */
const TITLES: Readonly<Record<CloudOnboardingChatStepKind, string>> = {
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

/** The AI card's words, the same in every state, so nothing in it moves. */
const AI_COPY =
    "Use a plan you already pay for: your agents run on it, so Happy isn’t another AI subscription.";

type InferenceView = Extract<CloudOnboardingView, { readonly kind: "inference" }>;

/** The card's frame: its words, its body, and its actions in one row under them. */
function Card(props: {
    readonly kind: string;
    readonly title: string;
    readonly copy?: ReactNode;
    readonly art?: ReactNode;
    readonly body: ReactNode;
    readonly action?: SetupPageAction;
    readonly secondary?: SetupPageSecondaryAction;
    readonly footnote?: string;
    /** Where the step stands while it works by itself, one quiet line under it. */
    readonly status?: string;
    /** A short body: it and the actions share one row, the way out at its end. */
    readonly inline?: true;
    /** What became of the step, in its actions' place. */
    readonly outcome?: ReactNode;
    /** Where the step stands: live unless said. */
    readonly state?: "done" | "skipped" | "superseded" | "connecting";
}) {
    const { action, secondary } = props;
    return (
        <section
            aria-label={props.title}
            className="happy-cloud-chat__card"
            data-happy-desktop-ui="cloud-chat-step"
            data-inline={props.inline ? "" : undefined}
            data-state={props.state}
            data-step={props.kind}
        >
            <div className="happy-cloud-chat__card-head">
                {props.art ? <div className="happy-cloud-chat__card-art">{props.art}</div> : null}
                <div className="happy-cloud-chat__card-words">
                    <h2 className="happy-cloud-chat__card-title">{props.title}</h2>
                    {props.copy ? (
                        <p className="happy-cloud-chat__card-copy">{props.copy}</p>
                    ) : null}
                </div>
            </div>
            <div className="happy-cloud-chat__card-row">
                <div className="happy-cloud-chat__card-body">{props.body}</div>
                {props.outcome ? (
                    <div className="happy-cloud-chat__card-actions">{props.outcome}</div>
                ) : action || secondary ? (
                    <div className="happy-cloud-chat__card-actions">
                        {action ? (
                            <Button
                                autoFocus={action.autoFocus}
                                disabled={action.disabled}
                                loading={action.busy}
                                onClick={action.onSelect}
                                size="large"
                                variant={action.quiet ? "secondary" : "primary"}
                            >
                                {action.label}
                            </Button>
                        ) : null}
                        {secondary ? (
                            <Button
                                disabled={secondary.disabled}
                                onClick={secondary.onSelect}
                                size="large"
                                variant="ghost"
                            >
                                {secondary.label}
                            </Button>
                        ) : null}
                    </div>
                ) : null}
            </div>
            {props.status !== undefined ? (
                // Kept while empty, so the card is as tall before the step works as while it does.
                <p className="happy-cloud-chat__card-footnote" role="status">
                    {props.status || "\u00a0"}
                </p>
            ) : null}
            {props.footnote && action?.disabled ? (
                <p className="happy-cloud-chat__card-footnote">{props.footnote}</p>
            ) : null}
        </section>
    );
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

/** Cards that already asked for a look at this computer, so each asks once. */
const looked = new WeakSet<Element>();

/** One line of the AI card's rows: a mark or a spinner, words, and where it stands. */
function AiRow(props: {
    readonly lead?: ReactNode;
    readonly label: ReactNode;
    readonly detail?: string;
    readonly end?: ReactNode;
    readonly quiet?: true;
}) {
    return (
        <div className="happy-cloud-discovered-row" data-quiet={props.quiet ? "" : undefined}>
            {props.lead ? (
                <span aria-hidden className="happy-cloud-provider-row__mark">
                    {props.lead}
                </span>
            ) : null}
            <span className="happy-cloud-provider-row__text">
                <span className="happy-cloud-provider-row__name">{props.label}</span>
                {props.detail ? (
                    <span className="happy-cloud-provider-row__line">{props.detail}</span>
                ) : null}
            </span>
            {props.end ? <span className="happy-cloud-discovered__status">{props.end}</span> : null}
        </div>
    );
}

/**
 * Connecting the AI, one card of one size in every state: two rows' room for
 * what was found on this computer, kept from the look's start to the end, and
 * one row of what may be done under it. With this computer paired the look
 * starts as the card comes; then each sign-in it found is one Import away,
 * then ChatGPT's own sign-in, which waits in the rows while it runs in the
 * browser, and "Use something else". Finished, the rows say what is
 * connected and the buttons stay, disabled.
 */
function AiCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    /** The step, live; absent once finished, or while the server connects. */
    readonly view?: InferenceView;
    /** The row the card stands still on: finished, or waiting for the server. */
    readonly settled?: ReactNode;
    readonly state?: "done" | "skipped" | "superseded" | "connecting";
}) {
    const { step, view } = props;
    const [others, othersSet] = useState(false);
    const rows = view?.rows ?? [];
    const chatgpt = rows.find((row) => row.id === "chatgpt");
    const accounts = rows.flatMap((row) =>
        row.accounts.filter((account) => account.removal?.kind !== "suggestion"),
    );
    const connected = accounts.length > 0;
    const found = rows.flatMap((row) => row.found ?? []);
    const discover = view?.discover;
    const dialog = view?.dialog;
    const signingIn = dialog && chatGptSigningIn(dialog) ? dialog : undefined;
    const signInFailed = signingIn?.phase === "idle" && signingIn.error !== undefined;
    const live = view !== undefined;
    const lookRef = (node: HTMLElement | null) => {
        if (!node || looked.has(node)) return;
        looked.add(node);
        if (discover?.kind === "ask" && !discover.none) discover.onSearch();
    };
    const open = (url: string) => {
        if (signingIn?.onExternalOpen) signingIn.onExternalOpen(url);
        else window.open(url, "_blank", "noopener,noreferrer");
    };
    const elsewhere = accounts.filter(
        (account) =>
            !found.some(
                (item) => item.state.kind === "connected" && item.state.account.id === account.id,
            ),
    );
    const foundRows = props.settled ? (
        props.settled
    ) : signingIn ? (
        <AiRow
            label={
                signInFailed
                    ? (signingIn.error ?? "")
                    : signingIn.signIn
                      ? "Finish signing in in your browser…"
                      : "Opening ChatGPT in your browser…"
            }
            lead={signInFailed ? <Icon name="alert" size={16} /> : <Spinner size={16} />}
            {...(signInFailed ? {} : { detail: "This moves on by itself." })}
        />
    ) : (
        <>
            {found.length > 0 ? <CloudOnboardingDiscoveredRows items={found} /> : null}
            {elsewhere.map((account) => (
                <AiRow
                    detail={account.detail ?? ""}
                    end={
                        <>
                            <Icon name="check" size={14} /> Connected
                        </>
                    }
                    key={account.id}
                    label={account.label}
                    lead={<Icon name="check" size={16} />}
                />
            ))}
            {found.length === 0 && elsewhere.length === 0 ? (
                discover?.kind === "searching" || (discover?.kind === "ask" && !discover.none) ? (
                    <AiRow
                        detail="Claude Code, Codex and other AI tools"
                        label="Looking for AI sign-ins on this computer…"
                        lead={<Spinner size={16} />}
                    />
                ) : (
                    <AiRow
                        label={
                            discover
                                ? "No AI sign-ins found on this computer"
                                : "No AI connected yet"
                        }
                        quiet
                    />
                )
            ) : null}
        </>
    );
    const finished = props.state !== undefined;
    const later = step.later && live && !connected && !signingIn ? step.later : undefined;
    return (
        <Card
            body={
                <div className="happy-cloud-chat__ai" ref={lookRef}>
                    <div className="happy-cloud-chat__ai-rows" role="status">
                        {foundRows}
                    </div>
                    <div className="happy-cloud-chat__ai-ways">
                        <button
                            className="happy-cloud-chat__brand"
                            data-happy-desktop-ui="cloud-chat-connect-chatgpt"
                            data-quiet={found.length > 0 || finished || connected ? "" : undefined}
                            disabled={
                                finished ||
                                (connected && !signingIn) ||
                                (!signingIn && !chatgpt?.onOpen)
                            }
                            onClick={
                                signingIn
                                    ? signInFailed
                                        ? signingIn.onSignInStart
                                        : () => signingIn.signIn && open(signingIn.signIn.url)
                                    : chatgpt?.onOpen
                            }
                            type="button"
                        >
                            <AssistantMark name="openai" size={20} />
                            {signingIn
                                ? signInFailed
                                    ? "Try again"
                                    : "Open ChatGPT again"
                                : "Connect ChatGPT"}
                        </button>
                        <Button
                            disabled={finished || (!live && !signingIn)}
                            onClick={signingIn ? signingIn.onClose : () => othersSet(!others)}
                            size="large"
                            variant="ghost"
                        >
                            {signingIn
                                ? "Cancel"
                                : connected
                                  ? "Add another"
                                  : "Use something else"}
                        </Button>
                        <span className="happy-cloud-chat__ai-end">
                            {connected && step.action && !finished ? (
                                <Button
                                    disabled={step.action.disabled}
                                    loading={step.action.busy}
                                    onClick={step.action.onSelect}
                                    size="large"
                                    variant="primary"
                                >
                                    {step.action.label}
                                </Button>
                            ) : later ? (
                                <Button
                                    disabled={later.disabled}
                                    onClick={later.onSelect}
                                    size="large"
                                    variant="ghost"
                                >
                                    Later
                                </Button>
                            ) : null}
                        </span>
                    </div>
                    {others && live && !signingIn ? (
                        <CloudOnboardingProviderRows
                            layout="list"
                            rows={connected ? rows : rows.filter((row) => row !== chatgpt)}
                        />
                    ) : null}
                    {view?.error ? (
                        <p className="happy-cloud-chat__card-error" role="alert">
                            {view.error}
                        </p>
                    ) : null}
                </div>
            }
            copy={AI_COPY}
            kind="inference"
            {...(props.state ? { state: props.state } : {})}
            title={TITLES.inference}
        />
    );
}

/** The code card's words, the same in every state. */
const CODE_COPY = "So agents can read your repositories, open merge requests and follow CI.";

type PluginsView = Extract<CloudOnboardingView, { readonly kind: "plugins" }>;

/**
 * Connecting the code, one card of one size in every state: GitHub and GitLab
 * as two equal rows, the one the agent put first leading, each through its
 * own sign-in; then "Other tools", every other tool by its job, over the chat
 * rather than in the card. Finished, each row says what is connected.
 */
function CodeCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view?: PluginsView;
    readonly settled?: ReactNode;
    readonly state?: "done" | "skipped" | "superseded" | "connecting";
}) {
    const { step, view } = props;
    const [others, othersSet] = useState(false);
    const finished = props.state !== undefined;
    const hosts = [
        {
            id: "github" as const,
            name: "GitHub",
            image: view?.github?.image ?? null,
            connected: view?.github?.connected ?? false,
            busy: view?.github?.busy ?? false,
            onConnect: view?.github?.onConnect,
            offered: view === undefined || view.github !== undefined,
        },
        {
            id: "gitlab" as const,
            name: "GitLab",
            image: view?.gitlab?.image ?? null,
            connected: view?.gitlab?.connected ?? false,
            busy: view?.gitlab?.busy ?? false,
            onConnect: view?.gitlab?.onConnect,
            offered: view === undefined || view.gitlab !== undefined,
        },
    ];
    const ordered = step.focus === "gitlab" ? [hosts[1]!, hosts[0]!] : hosts;
    const connected = hosts.some((host) => host.connected);
    const later = step.later && view && !connected ? step.later : undefined;
    return (
        <>
            <Card
                body={
                    <div className="happy-cloud-chat__ai">
                        <div className="happy-cloud-chat__ai-rows">
                            {ordered.map((host, index) => (
                                <AiRow
                                    end={
                                        props.settled ? undefined : host.connected ? (
                                            <>
                                                <Icon name="check" size={14} /> Connected
                                            </>
                                        ) : (
                                            <Button
                                                disabled={
                                                    finished || !host.offered || !host.onConnect
                                                }
                                                loading={host.busy}
                                                onClick={host.onConnect}
                                                size="small"
                                                variant={
                                                    index === 0 && step.focus
                                                        ? "primary"
                                                        : "secondary"
                                                }
                                            >
                                                Connect
                                            </Button>
                                        )
                                    }
                                    key={host.id}
                                    label={host.name}
                                    {...(props.settled ? { quiet: true as const } : {})}
                                    lead={
                                        <Ionicon
                                            name={
                                                host.id === "github" ? "logo-github" : "logo-gitlab"
                                            }
                                            size={20}
                                        />
                                    }
                                    detail={
                                        host.id === "github"
                                            ? "Repositories, pull requests and Actions"
                                            : "Projects, merge requests and CI"
                                    }
                                />
                            ))}
                        </div>
                        <div className="happy-cloud-chat__ai-ways">
                            {/* Finished, what became of it stands where what could be done was. */}
                            {props.settled ?? (
                                <>
                                    <Button
                                        disabled={!view || view.jobs.length === 0}
                                        onClick={() => othersSet(true)}
                                        size="large"
                                        variant="ghost"
                                    >
                                        Other tools
                                    </Button>
                                    <span className="happy-cloud-chat__ai-end">
                                        {connected && step.action && !finished ? (
                                            <Button
                                                disabled={step.action.disabled}
                                                loading={step.action.busy}
                                                onClick={step.action.onSelect}
                                                size="large"
                                                variant="primary"
                                            >
                                                {step.action.label}
                                            </Button>
                                        ) : later ? (
                                            <Button
                                                disabled={later.disabled}
                                                onClick={later.onSelect}
                                                size="large"
                                                variant="ghost"
                                            >
                                                Later
                                            </Button>
                                        ) : null}
                                    </span>
                                </>
                            )}
                        </div>
                        {view?.error ? (
                            <p className="happy-cloud-chat__card-error" role="alert">
                                {view.error}
                            </p>
                        ) : null}
                    </div>
                }
                copy={CODE_COPY}
                kind="plugins"
                {...(props.state ? { state: props.state } : {})}
                title={TITLES.plugins}
            />
            {others && view ? (
                <ModalOverlay onEscape={() => othersSet(false)}>
                    <Modal onClose={() => othersSet(false)} size="medium" title="Other tools">
                        <CloudOnboardingToolsBody {...view} />
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}

/** The view a card's frame is drawn from where the step is not live here: its opening state. */
function openingView(
    kind: CloudOnboardingChatStepKind,
    hostOs: CloudOnboardingComputerOs,
): CloudOnboardingView | undefined {
    switch (kind) {
        case "computer":
            return {
                kind: "computer",
                reader: "owner",
                required: false,
                shared: false,
                hostOs,
                setup: "app",
                computers: [],
                progress: { kind: "idle" },
                onUse: () => undefined,
                onRemote: () => undefined,
            };
        case "mobileApp":
            return { kind: "mobileApp", appStoreUrl: null, playStoreUrl: null, registered: false };
        default:
            return undefined;
    }
}

/** A card's picture, title and words, the same in every state of its step. */
function stepFrame(props: CloudOnboardingChatStepProps): {
    readonly title: string;
    readonly copy?: ReactNode;
    readonly art?: ReactNode;
    readonly body?: ReactNode;
    readonly inline?: true;
    /** The card keeps a line for where its step stands. */
    readonly status?: true;
} {
    if (props.kind === "inference")
        return {
            title: TITLES.inference,
            copy: AI_COPY,
        };
    const view =
        props.view && props.view.kind !== "inference"
            ? props.view
            : openingView(props.kind, props.hostOs ?? "mac");
    if (!view || view.kind === "notice") return { title: TITLES[props.kind] };
    const page = cloudOnboardingStepPage(
        view,
        props.serverLabel,
        () => undefined,
        () => undefined,
    );
    const app = view.kind === "computer" && view.setup === "app";
    return {
        title: page.title,
        copy: page.copy,
        ...(page.art ? { art: page.art } : {}),
        body: page.body,
        ...(app ? { inline: true as const, status: true as const } : {}),
    };
}

/**
 * C-409 CloudOnboardingChatStep — one of the server's setup gates as a card in
 * the onboarding chat's dock. Every gate draws the walkthrough page's own
 * words and body; the AI gate leads with ChatGPT. Props only.
 */
export function CloudOnboardingChatStep(props: CloudOnboardingChatStepProps) {
    const { view, result } = props;
    // Every state of a step is the same card: its picture, title and words
    // stay where they are, and only what may be done in it changes.
    const settledLine = (line: ReactNode, outcome: "done" | "skipped" | "waiting"): ReactNode => (
        <p className="happy-cloud-chat__result" data-outcome={outcome} role="status">
            {line}
        </p>
    );
    const settled:
        | { line: ReactNode; state: "done" | "skipped" | "superseded" | "connecting" }
        | undefined = result
        ? {
              line: settledLine(
                  <>
                      {result.outcome === "done" ? <Icon name="check" size={14} /> : null}
                      <span>
                          {result.label || (result.outcome === "done" ? "Done" : "Skipped")}
                      </span>
                  </>,
                  result.outcome,
              ),
              state: result.outcome,
          }
        : props.superseded
          ? { line: settledLine(<span>Continued below</span>, "skipped"), state: "superseded" }
          : props.live
            ? undefined
            : !view
              ? {
                    line: settledLine(
                        <>
                            <Spinner size={14} />
                            <span>Setting up your server…</span>
                        </>,
                        "waiting",
                    ),
                    state: "connecting",
                }
              : undefined;
    if (props.kind === "inference" && (settled || view?.kind === "inference")) {
        const inference = view?.kind === "inference" && !settled ? view : undefined;
        const dialog = inference?.dialog;
        return (
            <>
                <AiCard
                    step={props}
                    {...(inference ? { view: inference } : {})}
                    {...(settled
                        ? {
                              settled: (
                                  <AiRow
                                      label={settled.line}
                                      {...(settled.state === "done"
                                          ? {
                                                end: (
                                                    <>
                                                        <Icon name="check" size={14} /> Connected
                                                    </>
                                                ),
                                            }
                                          : {})}
                                  />
                              ),
                              state: settled.state,
                          }
                        : {})}
                />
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
    if (props.kind === "plugins" && (settled || view?.kind === "plugins")) {
        const plugins = view?.kind === "plugins" && !settled ? view : undefined;
        return (
            <CodeCard
                step={props}
                {...(plugins ? { view: plugins } : {})}
                {...(settled ? { settled: settled.line, state: settled.state } : {})}
            />
        );
    }
    if (settled) {
        const frame = stepFrame(props);
        // A short card's row is what may be done in it, and the line takes
        // its place; a card with a body keeps it, still, the line in its actions' place.
        return (
            <Card
                {...(frame.art ? { art: frame.art } : {})}
                body={frame.inline ? settled.line : <div inert>{frame.body}</div>}
                {...(frame.copy ? { copy: frame.copy } : {})}
                {...(frame.inline ? { inline: true as const } : { outcome: settled.line })}
                kind={props.kind}
                state={settled.state}
                {...(frame.status ? { status: "" } : {})}
                title={frame.title}
            />
        );
    }
    if (props.live) return props.live;
    if (!view) return null;
    const page = cloudOnboardingStepPage(
        view,
        props.serverLabel,
        () => undefined,
        () => undefined,
    );
    // The app's own runner says where it stands under the card, as it goes.
    const progress = view.kind === "computer" && view.setup === "app" ? view.progress : undefined;
    // While the runner works, its way out stays where it was, only disabled.
    const working = progress?.kind === "working" || progress?.kind === "connected";
    const way = props.alternative ?? (props.later ? { ...props.later, label: "Later" } : undefined);
    const secondary = way && working ? { ...way, disabled: true } : way;
    return (
        <Card
            {...(props.action ? { action: props.action } : {})}
            {...(page.art ? { art: page.art } : {})}
            body={page.body}
            copy={page.copy}
            {...(props.footnote ? { footnote: props.footnote } : {})}
            {...(view.kind === "computer" && view.setup === "app"
                ? { status: progress?.kind === "working" ? `${progress.label}…` : "" }
                : {})}
            {...(view.kind === "computer" && view.setup === "app" ? { inline: true as const } : {})}
            kind={view.kind}
            {...(secondary ? { secondary } : {})}
            title={page.title}
        />
    );
}
