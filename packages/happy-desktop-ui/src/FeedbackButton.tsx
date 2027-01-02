import { t } from "happy-desktop-i18n";
import type { FeedbackContext, FeedbackFailure, FeedbackSnapshot } from "happy-desktop-state";
import { useId, useLayoutEffect, useRef } from "react";
import { Button } from "./Button";
import { LottieScene } from "./LottieScene";
import { PopoverButton, popoverFocusFirst } from "./PopoverButton";
import { TextField } from "./TextField";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** The card's width wherever it opens, kept inside the window by its popover. */
const CARD_WIDTH = 360;
const INPUT_ROWS = 5;

export type FeedbackCardProps = {
    /** The report being written, and how sending it goes. */
    readonly feedback: FeedbackSnapshot;
    /** What would go along with it if it were sent now. */
    readonly context: FeedbackContext;
    readonly onTextChange: (text: string) => void;
    readonly onSend: () => void;
    /** Leaves the thank-you for an empty report. */
    readonly onRestart: () => void;
    /** A post on X addressed to the Happy team. */
    readonly xPostUrl: string;
    /** The Happy Discord invite. */
    readonly discordUrl: string;
    /** Opens one of the links above outside the app. */
    readonly onLinkOpen: (url: string) => void;
};

export type FeedbackButtonProps = FeedbackCardProps & {
    /** The edge of the button the card lines up with. */
    readonly align?: "start" | "end";
};

function failureText(failure: FeedbackFailure): string {
    const words = t().shell.feedback;
    switch (failure.kind) {
        case "unreachable":
            return words.failedUnreachable;
        case "busy":
            return words.failedBusy({ minutes: failure.retryAfterMinutes });
        case "tooLong":
            return words.tooLong;
        case "refused":
            return words.failed;
    }
}

/** Everything that goes along with the text, named as it is sent. */
function sentAlongText(feedback: FeedbackSnapshot, context: FeedbackContext): string {
    const words = t().shell.feedback;
    // A report being sent, or sent again, keeps what it took the first time.
    const { agentVersion, place } = feedback.context ?? context;
    const details = [
        words.appVersion({ version: feedback.appVersion }),
        ...(feedback.os === null ? [] : [feedback.os]),
        ...(agentVersion === null ? [] : [words.agentVersion({ version: agentVersion })]),
        ...(place === null || place.serverName === null
            ? []
            : [words.cloudServer({ name: place.serverName })]),
    ].join(" · ");
    return words.sentAlong({ place: place?.kind ?? "none", details });
}

/**
 * FeedbackCard — a few words straight to the Happy team, written and sent in
 * place: the input, what goes along with it, Send, and where to talk in
 * public. Its box is one size in every state: a failure takes the room held
 * beside Send, and the thank-you stands over the form it replaces.
 */
export function FeedbackCard(props: FeedbackCardProps) {
    const words = t().shell.feedback;
    const { feedback } = props;
    const sent = feedback.phase === "sent";
    const sending = feedback.phase === "sending";
    const note = useId();
    const card = useRef<HTMLDivElement>(null);
    // eslint-disable-next-line happy-react/no-layout-effect -- the thank-you takes the focused input's place, and the input the thank-you's, only once committed; the focus the swap dropped is put back in the card before the next key
    useLayoutEffect(() => {
        const node = card.current;
        const active = document.activeElement;
        if (!node) return;
        const input = node.querySelector("textarea");
        // A draft come back to is gone on with, at its end.
        input?.setSelectionRange(input.value.length, input.value.length);
        if (active === document.body || (active !== null && node.contains(active)))
            popoverFocusFirst(node);
    }, [sent]);

    const problem = feedback.tooLong
        ? words.tooLong
        : feedback.failure && failureText(feedback.failure);
    const link = (url: string, icon: "logo-x" | "logo-discord", name: string, purpose: string) => (
        <a
            className="happy-feedback-card__link"
            href={url}
            onClick={(event) => {
                event.preventDefault();
                props.onLinkOpen(url);
            }}
        >
            <span aria-hidden="true" className="happy-feedback-card__link-icon">
                {/* Sized by eye to read alike: the X is a tall, solid glyph. */}
                <Ionicon name={icon} size={icon === "logo-x" ? 12 : 14} />
            </span>
            <span className="happy-feedback-card__link-copy">
                <span className="happy-feedback-card__link-name">{name}</span>
                <span>{purpose}</span>
            </span>
        </a>
    );
    return (
        <div
            className="happy-feedback-card"
            data-happy-desktop-ui="feedback-card"
            data-phase={feedback.phase}
            onKeyDown={(event) => {
                if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
                if (event.nativeEvent.isComposing || event.repeat) return;
                event.preventDefault();
                event.stopPropagation();
                if (feedback.sendable) props.onSend();
            }}
            ref={card}
        >
            <div className="happy-feedback-card__content">
                <div className="happy-feedback-card__stage">
                    <div className="happy-feedback-card__form" inert={sent}>
                        <div className="happy-feedback-card__head">
                            <span className="happy-feedback-card__title">{words.title}</span>
                            <span className="happy-feedback-card__line">{words.lead}</span>
                        </div>
                        <TextField
                            aria-label={words.title}
                            fullWidth
                            multiline
                            onValueChange={props.onTextChange}
                            placeholder={words.placeholder}
                            readOnly={sending}
                            rows={INPUT_ROWS}
                            value={feedback.text}
                        />
                        <span className="happy-feedback-card__line" id={note}>
                            {sentAlongText(feedback, props.context)}
                        </span>
                        <div className="happy-feedback-card__actions">
                            <span
                                className="happy-feedback-card__problem"
                                data-happy-desktop-ui="feedback-card-problem"
                                role="status"
                            >
                                {problem}
                            </span>
                            <Button
                                aria-describedby={note}
                                disabled={!feedback.sendable && !sending}
                                loading={sending}
                                onClick={props.onSend}
                                size="medium"
                            >
                                {t().common.action.send}
                            </Button>
                        </div>
                    </div>
                    {sent ? (
                        <div className="happy-feedback-card__thanks" role="status">
                            <LottieScene
                                decorative
                                name="crow-eating-worm"
                                replayLabel={t().shell.createTask.bugReplay}
                                size={96}
                            />
                            <div className="happy-feedback-card__head">
                                <span className="happy-feedback-card__title">{words.thanks}</span>
                                <span className="happy-feedback-card__line">
                                    {words.thanksDetail}
                                </span>
                            </div>
                            <Button
                                data-popover-focus=""
                                onClick={props.onRestart}
                                size="medium"
                                variant="secondary"
                            >
                                {words.another}
                            </Button>
                        </div>
                    ) : null}
                </div>
                <div className="happy-feedback-card__links">
                    {link(props.discordUrl, "logo-discord", "Discord", words.discordPurpose)}
                    {link(props.xPostUrl, "logo-x", "@happy__eng", words.xPurpose)}
                </div>
            </div>
        </div>
    );
}

/**
 * C-341 FeedbackButton — the megaphone, in the sidebar's status bar and at the
 * leading end of a chat's header, and the one card both open beside it. The
 * report lives with its owner, so closing the card keeps what was written and
 * the other button opens the same one.
 */
export function FeedbackButton(props: FeedbackButtonProps) {
    const { align, ...card } = props;
    const label = t().shell.feedback.title;
    return (
        <PopoverButton
            align={align ?? "start"}
            className="happy-feedback-button"
            label={label}
            onOpenChange={(open) => {
                // A thank-you that was seen is over once the card closes.
                if (!open && card.feedback.phase === "sent") card.onRestart();
            }}
            trigger={(trigger) => (
                <Button
                    {...trigger}
                    aria-label={label}
                    data-testid="feedback-button"
                    icon="megaphone"
                    iconOnly
                    size="small"
                    title={label}
                    variant="ghost"
                />
            )}
            width={CARD_WIDTH}
        >
            {() => <FeedbackCard {...card} />}
        </PopoverButton>
    );
}
