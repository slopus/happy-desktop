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
import { Icon } from "./Icon";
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
    /** Asked again further down: this card points there. */
    readonly superseded?: true;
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
    plugins: "Connect your tools",
    teammates: "Invite your team",
    paymentMethod: "Add a card",
    payment: "Add credit",
    unknown: "Setup step",
};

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
                {action || secondary ? (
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

/**
 * ChatGPT signing in in the browser, in the card's place: it finishes by
 * itself once the person signed in there; Cancel lets it go.
 */
function SigningInCard(props: { readonly dialog: CloudOnboardingProviderDialogProps }) {
    const { dialog } = props;
    const signIn = dialog.signIn;
    const failed = dialog.phase === "idle" && dialog.error !== undefined;
    const open = (url: string) => {
        if (dialog.onExternalOpen) dialog.onExternalOpen(url);
        else window.open(url, "_blank", "noopener,noreferrer");
    };
    return (
        <Card
            {...(failed
                ? { action: { label: "Try again", onSelect: dialog.onSignInStart } }
                : signIn
                  ? {
                        action: {
                            label: "Open ChatGPT again",
                            quiet: true,
                            onSelect: () => open(signIn.url),
                        },
                    }
                  : {})}
            body={
                <p
                    className="happy-cloud-chat__waiting"
                    data-tone={failed ? "attention" : undefined}
                    role="status"
                >
                    {failed ? <Icon name="alert" size={14} /> : <Spinner size={14} />}
                    {failed
                        ? dialog.error
                        : signIn
                          ? "Finish signing in in your browser… This moves on by itself."
                          : "Opening ChatGPT in your browser…"}
                </p>
            }
            copy="Sign in with the ChatGPT account your agents should use."
            inline
            kind="inference"
            secondary={{ label: "Cancel", onSelect: dialog.onClose }}
            title="Connecting ChatGPT"
        />
    );
}

/** Cards that already asked for a look at this computer, so each asks once. */
const looked = new WeakSet<Element>();

/**
 * Connecting the AI. With this computer paired, what a look at it found
 * comes first, each signed-in AI one Import away; the look starts as the card
 * comes, the person having just paired it. Then ChatGPT's own sign-in, as one
 * branded button, then "Use something else", every provider the walkthrough
 * lists. Once one is connected the card says which, and Continue moves on.
 */
function AiCard(props: {
    readonly step: CloudOnboardingChatStepProps;
    readonly view: InferenceView;
}) {
    const { step, view } = props;
    const [others, othersSet] = useState(false);
    const chatgpt = view.rows.find((row) => row.id === "chatgpt");
    const accounts = view.rows.flatMap((row) =>
        row.accounts.filter((account) => account.removal?.kind !== "suggestion"),
    );
    const connected = accounts.length > 0;
    const found = view.rows.flatMap((row) => row.found ?? []);
    const discover = view.discover;
    const looking = discover?.kind === "searching";
    const later = step.later ? { ...step.later, label: "Later" } : undefined;
    const showOthers = others || !chatgpt?.onOpen;
    const lookRef = (node: HTMLElement | null) => {
        if (!node || looked.has(node)) return;
        looked.add(node);
        if (discover?.kind === "ask" && !discover.none) discover.onSearch();
    };
    return (
        <Card
            {...(connected && step.action ? { action: step.action } : {})}
            body={
                <div className="happy-cloud-chat__ai" ref={lookRef}>
                    {found.length > 0 ? (
                        <CloudOnboardingDiscoveredRows items={found} />
                    ) : looking ? (
                        <p className="happy-cloud-chat__waiting" role="status">
                            <Spinner size={14} />
                            Looking for AI sign-ins on this computer…
                        </p>
                    ) : null}
                    {connected ? (
                        <ul className="happy-cloud-chat__done-list">
                            {accounts
                                .filter(
                                    (account) =>
                                        !found.some(
                                            (item) =>
                                                item.state.kind === "connected" &&
                                                item.state.account.id === account.id,
                                        ),
                                )
                                .map((account) => (
                                    <li className="happy-cloud-chat__done" key={account.id}>
                                        <Icon name="check" size={14} />
                                        <span>{account.label}</span>
                                        {account.detail ? (
                                            <span className="happy-cloud-chat__done-detail">
                                                {account.detail}
                                            </span>
                                        ) : null}
                                    </li>
                                ))}
                        </ul>
                    ) : null}
                    {!connected && chatgpt?.onOpen ? (
                        <button
                            className="happy-cloud-chat__brand"
                            data-happy-desktop-ui="cloud-chat-connect-chatgpt"
                            data-quiet={found.length > 0 ? "" : undefined}
                            onClick={chatgpt.onOpen}
                            type="button"
                        >
                            <AssistantMark name="openai" size={20} />
                            Connect ChatGPT
                        </button>
                    ) : null}
                    {showOthers ? (
                        <CloudOnboardingProviderRows
                            layout="list"
                            rows={
                                connected ? view.rows : view.rows.filter((row) => row !== chatgpt)
                            }
                        />
                    ) : (
                        <Button onClick={() => othersSet(true)} size="small" variant="ghost">
                            {connected ? "Add another" : "Use something else"}
                        </Button>
                    )}
                    {view.error ? (
                        <p className="happy-cloud-chat__card-error" role="alert">
                            {view.error}
                        </p>
                    ) : null}
                </div>
            }
            copy={
                connected
                    ? "Your agents run on this account. You can add more any time in Settings."
                    : found.length > 0
                      ? "Already signed in on this computer. Import one and your agents run on it."
                      : "Use a plan you already pay for: your agents run on it, so Happy isn’t another AI subscription."
            }
            {...(connected || showOthers || found.length > 0 || looking
                ? {}
                : { inline: true as const })}
            kind="inference"
            {...(later && !connected ? { secondary: later } : {})}
            title={
                connected
                    ? "AI connected"
                    : found.length > 0
                      ? "Use the AI on this computer"
                      : "Connect your AI"
            }
        />
    );
}

/**
 * C-409 CloudOnboardingChatStep — one of the server's setup gates as a card in
 * the onboarding chat's dock. Every gate draws the walkthrough page's own
 * words and body; the AI gate leads with ChatGPT. Props only.
 */
export function CloudOnboardingChatStep(props: CloudOnboardingChatStepProps) {
    const { view, result } = props;
    const title = TITLES[props.kind];
    if (result)
        return (
            <Card
                body={
                    <p
                        className="happy-cloud-chat__result"
                        data-outcome={result.outcome}
                        role="status"
                    >
                        {result.outcome === "done" ? <Icon name="check" size={14} /> : null}
                        <span>
                            {result.label || (result.outcome === "done" ? "Done" : "Skipped")}
                        </span>
                    </p>
                }
                inline
                kind={props.kind}
                state={result.outcome}
                title={title}
            />
        );
    if (props.superseded)
        return (
            <Card
                body={<p className="happy-cloud-chat__result">Continued below</p>}
                inline
                kind={props.kind}
                state="superseded"
                title={title}
            />
        );
    if (!view)
        return (
            <Card
                body={
                    <p className="happy-cloud-chat__waiting" role="status">
                        <Spinner size={14} />
                        Setting up your server…
                    </p>
                }
                inline
                kind={props.kind}
                state="connecting"
                title={title}
            />
        );
    if (view.kind === "inference") {
        const dialog = view.dialog;
        if (dialog && chatGptSigningIn(dialog)) return <SigningInCard dialog={dialog} />;
        return (
            <>
                <AiCard step={props} view={view} />
                {/* Every other provider's own form, over the chat; ChatGPT's
                    finished sign-in has nothing left to show. */}
                {dialog && !(dialog.provider === "chatgpt" && dialog.phase === "done") ? (
                    <CloudOnboardingProviderDialog {...dialog} />
                ) : null}
            </>
        );
    }
    const page = cloudOnboardingStepPage(
        view,
        props.serverLabel,
        () => undefined,
        () => undefined,
    );
    // The app's own runner says where it stands under the card, as it goes.
    const progress = view.kind === "computer" && view.setup === "app" ? view.progress : undefined;
    const secondary =
        progress?.kind === "working" || progress?.kind === "connected"
            ? undefined
            : (props.alternative ?? (props.later ? { ...props.later, label: "Later" } : undefined));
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
