import type { CSSProperties, ReactNode } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";
import { Ionicon } from "./vectorIcons/VectorIcon";

/*
 * C-410 OnboardingStepCard — the one card every setup step of the onboarding
 * chat is drawn in, and its parts. Four bands in one frame, always in this
 * order: the header (a mark, the title, one line of why), the rows, the
 * status line, the actions, so the buttons are the last thing in the card. A
 * card's height is the sum of its bands, and every band has one height in
 * every state: the rows are reserved by count, the status line keeps its room
 * even with nothing to say, and the actions and the summary that replaces them
 * share one box. So a step that starts, works, fails, finishes or is left for
 * later changes what its card says and never how tall it is or where its
 * buttons stand.
 * The one exception is a list the person asked for, such as the sign-ins found
 * on this computer: its rows open under the row that asked, in one glide.
 *
 * Two columns run through the whole card: the marks (the header's tile, each
 * row's mark, the summary's check) and the words (title, why, row text,
 * status, buttons). Props only; see `docs/onboarding-step-cards.md`.
 */

/** Where a step stands, as its card shows it. */
export type OnboardingStepCardState =
    /** Waiting for the person. */
    | "idle"
    /** Finding out what to offer, such as looking for sign-ins on this computer. */
    | "loading"
    /** The step's own work is running: signing in, pairing, connecting. */
    | "working"
    /** The work stopped; the status line says why. */
    | "failed"
    | "done"
    | "skipped"
    /** Asked again further down the chat: this card points there. */
    | "superseded"
    /** Nothing can be done in it yet: the server behind it is still being set up. */
    | "unavailable";

export interface OnboardingStepCardProps {
    /** The step, for tests and styles, such as `computer`. */
    readonly step: string;
    readonly state: OnboardingStepCardState;
    /** The mark in the header's tile: one 20px glyph. */
    readonly mark: ReactNode;
    readonly title: string;
    /** Why the step matters, in one line. The same in every state. */
    readonly why: string;
    /**
     * The why is the card's whole body: it takes the lines it needs, and the
     * card has no rows. It says the same in every state, so the card is still
     * one height in all of them.
     */
    readonly whyFull?: boolean;
    /** What to know before going on, under the why, in every state of the card. */
    readonly caution?: { readonly title: string; readonly text: string };
    /** The body band: `StepCardRows` or `StepCardBody`; none where the why is the body. */
    readonly children?: ReactNode;
    /** The status band, over the actions: one `StepCardStatus`; none where the actions hold it (`note`). */
    readonly status: ReactNode;
    /** The action band, last: `StepCardActions` while the step is open, `StepCardSummary` once it is not. */
    readonly footer: ReactNode;
    /** Called with the card's element once it is on screen, and with `null` as it leaves. */
    readonly onElement?: (element: HTMLElement | null) => void;
}

/** The card's frame and header; its three other bands are its parts, passed in. */
export function OnboardingStepCard(props: OnboardingStepCardProps) {
    const { onElement } = props;
    const element = (node: HTMLElement | null) => onElement?.(node);
    return (
        <section
            aria-label={props.title}
            className="happy-step-card"
            data-happy-desktop-ui="onboarding-step-card"
            data-state={props.state}
            data-step={props.step}
            ref={element}
        >
            <header
                className="happy-step-card__header"
                data-full={props.whyFull ? "" : undefined}
                data-happy-desktop-ui="step-card-header"
            >
                <span
                    aria-hidden
                    className="happy-step-card__tile"
                    data-happy-desktop-ui="step-card-tile"
                >
                    {props.mark}
                </span>
                <div className="happy-step-card__words">
                    <h2 className="happy-step-card__title">{props.title}</h2>
                    <p className="happy-step-card__why">{props.why}</p>
                    {props.caution ? (
                        <div
                            className="happy-step-card__caution"
                            data-happy-desktop-ui="step-card-caution"
                            role="note"
                        >
                            <Ionicon name="warning-outline" size={16} />
                            <p>
                                <strong>{props.caution.title}</strong> {props.caution.text}
                            </p>
                        </div>
                    ) : null}
                </div>
            </header>
            {props.children}
            <div className="happy-step-card__footer" data-happy-desktop-ui="step-card-footer">
                {props.status}
                {props.footer}
            </div>
        </section>
    );
}

/**
 * The rows band. `reserve` is how many rows the card always has room for: the
 * band is that tall whatever it holds, so a card whose rows come later, or
 * are fewer than it reserved, is the same height from its first frame. Where
 * `reserve` changes, the band glides to its new height.
 */
export function StepCardRows(props: {
    readonly reserve: number;
    readonly children: ReactNode;
    /** What the rows are, for a screen reader, such as "AI accounts". */
    readonly label?: string;
}) {
    return (
        <ul
            aria-label={props.label}
            className="happy-step-card__rows"
            data-happy-desktop-ui="step-card-rows"
            style={{ "--happy-step-card-rows": props.reserve } as CSSProperties}
        >
            {props.children}
        </ul>
    );
}

/**
 * Rows that belong to the row above them, such as the sign-ins it found, in
 * one box that glides to their height, so the rows after it move down once,
 * with the band, instead of jumping. It stands in the band while it is empty:
 * the first row to come has a box to open.
 */
export function StepCardNestedRows(props: {
    readonly count: number;
    readonly children: ReactNode;
}) {
    return (
        <li
            className="happy-step-card__nested"
            data-happy-desktop-ui="step-card-nested-rows"
            aria-hidden={props.count === 0 ? true : undefined}
            style={{ "--happy-step-card-nested": props.count } as CSSProperties}
        >
            <ul className="happy-step-card__nested-rows">{props.children}</ul>
        </li>
    );
}

/** What stands at a row's end, in its one fixed box. */
export type StepCardRowEnd =
    /** The row's own action, such as Import or Connect. Its label holds while it runs. */
    | {
          readonly kind: "action";
          readonly label: string;
          readonly busy?: boolean;
          readonly disabled?: boolean;
          readonly onSelect?: () => void;
          /** Names the action with its row, such as "Import Claude Max". */
          readonly ariaLabel?: string;
      }
    /** Under way by itself: a spinner and a word. */
    | { readonly kind: "working"; readonly label: string }
    /** Finished: a check and a word, such as Connected. */
    | { readonly kind: "done"; readonly label: string }
    | { readonly kind: "failed"; readonly label: string }
    /** A plain word, such as Offline. */
    | { readonly kind: "note"; readonly label: string };

export interface StepCardRowProps {
    /** A provider's, account's or host's mark, up to 24px, centred in the marks column. */
    readonly mark: ReactNode;
    /** What the row is. One line; a longer one ends in an ellipsis. */
    readonly label: string;
    /** One quiet line under it: what it offers, or where it stands. */
    readonly detail: string;
    /** `problem`: the detail says what went wrong. */
    readonly tone?: "problem";
    /** Still there but not in play: a row of a finished card, or one not on offer. */
    readonly quiet?: boolean;
    /** Belongs to the row above it, such as a sign-in that row's look found: set in the words' column. */
    readonly nested?: true;
    readonly end?: StepCardRowEnd;
}

function RowEnd(props: { readonly end: StepCardRowEnd }) {
    const { end } = props;
    switch (end.kind) {
        case "action":
            return (
                <Button
                    aria-label={end.ariaLabel}
                    disabled={end.disabled || !end.onSelect}
                    fullWidth
                    loading={end.busy}
                    onClick={end.onSelect}
                    size="small"
                    variant="secondary"
                >
                    {end.label}
                </Button>
            );
        case "working":
            return (
                <span className="happy-step-card__row-state" data-kind="working" role="status">
                    <Spinner size={14} tone="muted" />
                    {end.label}
                </span>
            );
        case "done":
            return (
                <span className="happy-step-card__row-state" data-kind="done">
                    <Icon name="check" size={14} />
                    {end.label}
                </span>
            );
        case "failed":
            return (
                <span className="happy-step-card__row-state" data-kind="failed">
                    <Icon name="alert" size={14} />
                    {end.label}
                </span>
            );
        case "note":
            return (
                <span className="happy-step-card__row-state" data-kind="note">
                    {end.label}
                </span>
            );
    }
}

/**
 * One row of a card: a mark, two lines of words, and one box at its end. The
 * same component draws a provider, an account found on this computer, a code
 * host and a machine, so every card's rows line up with every other's.
 */
export function StepCardRow(props: StepCardRowProps) {
    return (
        <li
            className="happy-step-card__row"
            data-happy-desktop-ui="step-card-row"
            data-nested={props.nested ? "" : undefined}
            data-quiet={props.quiet ? "" : undefined}
        >
            <span aria-hidden className="happy-step-card__row-mark">
                {props.mark}
            </span>
            <span className="happy-step-card__row-text">
                <span className="happy-step-card__row-label" title={props.label}>
                    {props.label}
                </span>
                <span
                    className="happy-step-card__row-detail"
                    data-tone={props.tone}
                    title={props.detail}
                >
                    {props.detail}
                </span>
            </span>
            {/* Kept while empty, so the words end at one place in every state. */}
            <span className="happy-step-card__row-end" data-happy-desktop-ui="step-card-row-end">
                {props.end ? <RowEnd end={props.end} /> : null}
            </span>
        </li>
    );
}

/**
 * The body band of a card whose step is not rows, such as the phone's code to
 * scan: one box of a declared height, in the rows' place.
 */
export function StepCardBody(props: {
    readonly height: number;
    readonly children: ReactNode;
    /** A finished card's body stays where it was, still and quieter. */
    readonly quiet?: boolean;
}) {
    return (
        <div
            className="happy-step-card__body"
            data-happy-desktop-ui="step-card-body"
            data-quiet={props.quiet ? "" : undefined}
            inert={props.quiet ? true : undefined}
            style={{ height: props.height }}
        >
            {props.children}
        </div>
    );
}

export interface StepCardAction {
    readonly label: string;
    /** Words too long for the primary's box: it is wider, still one width whatever it says. */
    readonly wide?: boolean;
    readonly busy?: boolean;
    readonly disabled?: boolean;
    readonly onSelect?: () => void;
}

/**
 * The action band while a step is open. Every way on or out of a card is a
 * button here, together at the card's right edge: Later first, words
 * alone with no outline, then the secondary, and the primary, the only filled one, always last. Whatever only
 * says something stands at the left: `waiting`, or `note`, the status line of
 * a card whose rows do the work, which then has no band over this one.
 */
export function StepCardActions(props: {
    readonly primary?: StepCardAction;
    readonly secondary?: StepCardAction;
    /** Leaving the step for later, or another way through it. */
    readonly later?: StepCardAction;
    /** The card's one `StepCardStatus`, beside the buttons instead of over them. */
    readonly note?: ReactNode;
    /**
     * For a step that finishes somewhere else, such as on the phone, and so
     * has no primary: what it waits for, at the band's start.
     */
    readonly waiting?: string;
    /** The secondary is as wide as the primary beside it, such as Connect Server. */
    readonly even?: true;
}) {
    const { primary, secondary, later } = props;
    const quiet = (action: StepCardAction, className: string, variant: "ghost" | "secondary") => (
        <Button
            className={className}
            disabled={action.disabled || !action.onSelect}
            loading={action.busy}
            onClick={action.onSelect}
            size="medium"
            variant={variant}
        >
            {action.label}
        </Button>
    );
    return (
        <div
            className="happy-step-card__actions"
            data-even={props.even ? "" : undefined}
            data-happy-desktop-ui="step-card-actions"
        >
            {!primary && props.waiting ? (
                <span className="happy-step-card__waiting" role="status">
                    <span aria-hidden className="happy-step-card__waiting-mark">
                        <Spinner size={16} tone="muted" />
                    </span>
                    {props.waiting}
                </span>
            ) : null}
            {props.note}
            {later ? quiet(later, "happy-step-card__later", "ghost") : null}
            {secondary ? quiet(secondary, "happy-step-card__secondary", "secondary") : null}
            {primary ? (
                <Button
                    className="happy-step-card__primary"
                    data-wide={primary.wide ? "" : undefined}
                    disabled={primary.disabled || !primary.onSelect}
                    loading={primary.busy}
                    onClick={primary.onSelect}
                    size="medium"
                    variant="primary"
                >
                    {primary.label}
                </Button>
            ) : null}
        </div>
    );
}

/**
 * The action band once a step is no longer open, in the actions' own box: a
 * mark in the marks column and what became of the step in the words'.
 */
export function StepCardSummary(props: {
    readonly outcome: "done" | "skipped" | "superseded" | "unavailable";
    /** What became of it, such as "Paired Priya's MacBook Pro". */
    readonly label: string;
}) {
    return (
        <p
            className="happy-step-card__summary"
            data-happy-desktop-ui="step-card-summary"
            data-outcome={props.outcome}
            role="status"
        >
            <span aria-hidden className="happy-step-card__summary-mark">
                {props.outcome === "done" ? (
                    <Icon name="check" size={18} />
                ) : props.outcome === "skipped" ? (
                    <Ionicon name="play-skip-forward-outline" size={18} />
                ) : props.outcome === "superseded" ? (
                    <Icon name="arrow-down" size={18} />
                ) : (
                    <Spinner size={16} tone="muted" />
                )}
            </span>
            <span className="happy-step-card__summary-label" title={props.label}>
                {props.label}
            </span>
        </p>
    );
}

/**
 * The status band: one line over the actions. Quiet, it is the step's standing
 * note; `working`, what is under way, with a spinner; `problem`, why it
 * stopped. With no words, as while a payment step stands open, it keeps its
 * room, so the buttons under it never move when it has some.
 */
export function StepCardStatus(props: {
    readonly tone?: "quiet" | "working" | "problem";
    readonly children: string | undefined;
}) {
    const tone = props.tone ?? "quiet";
    return (
        <p
            className="happy-step-card__status"
            data-happy-desktop-ui="step-card-status"
            data-tone={tone}
            role={tone === "problem" ? "alert" : "status"}
            title={props.children}
        >
            {tone === "working" ? <Spinner size={13} tone="muted" /> : null}
            {tone === "problem" ? <Icon name="alert" size={14} /> : null}
            <span className="happy-step-card__status-text">{props.children}</span>
        </p>
    );
}
