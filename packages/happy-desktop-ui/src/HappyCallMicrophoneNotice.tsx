import { Button } from "./Button";
import { HappyCallCard, HappyCallCardSection, HappyCallGlyph } from "./HappyCallCard";
import { t } from "happy-desktop-i18n";

export interface HappyCallMicrophoneNoticeProps {
    /** Why the microphone is unavailable, as the call's media said. */
    readonly reason: string;
    /** The microphone is being asked for again. */
    readonly retrying?: boolean;
    onRetry(): void;
    /**
     * Opens the system's microphone settings, where the person turned the
     * microphone off for Happy; without it the card offers only Try again.
     */
    onSettingsOpen?(): void;
}

/**
 * HappyCallMicrophoneNotice — the reader is in a call without a microphone:
 * a call card standing over the status bar, as the ringing card does, saying
 * why, that they still hear everyone, and Try again, which asks for the
 * microphone and speaks from it in the same call. Where the system's settings
 * turned it off for Happy, Open Settings takes the person there.
 */
export function HappyCallMicrophoneNotice(props: HappyCallMicrophoneNoticeProps) {
    const retry = (
        <Button
            loading={props.retrying === true}
            onClick={props.onRetry}
            size="small"
            variant="secondary"
        >
            {t().conversation.call.tryAgain}
        </Button>
    );
    return (
        <div className="happy-call-float" data-happy-desktop-ui="call-microphone-notice">
            <HappyCallCard
                aria-label={t().conversation.call.micUnavailable}
                lead={<HappyCallGlyph icon="mic-off" tone="warning" />}
                meta={props.reason}
                role="status"
                title={t().conversation.call.micUnavailable}
                variant="floating"
            >
                <HappyCallCardSection>
                    <span className="happy-call-card__note">{t().conversation.call.stillHear}</span>
                    {props.onSettingsOpen ? null : retry}
                </HappyCallCardSection>
                {props.onSettingsOpen ? (
                    <HappyCallCardSection>
                        <span className="happy-call-card__actions">
                            <Button onClick={props.onSettingsOpen} size="small" variant="secondary">
                                {t().conversation.call.openSettings}
                            </Button>
                            {retry}
                        </span>
                    </HappyCallCardSection>
                ) : null}
            </HappyCallCard>
        </div>
    );
}
