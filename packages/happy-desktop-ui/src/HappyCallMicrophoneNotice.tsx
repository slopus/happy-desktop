import { Button } from "./Button";
import { HappyCallCard, HappyCallCardSection, HappyCallGlyph } from "./HappyCallCard";

export interface HappyCallMicrophoneNoticeProps {
    /** Why the microphone is unavailable, as the call's media said. */
    readonly reason: string;
    /** The microphone is being asked for again. */
    readonly retrying?: boolean;
    onRetry(): void;
}

/**
 * HappyCallMicrophoneNotice — the reader is in a call without a microphone:
 * a call card standing over the status bar, as the ringing card does, saying
 * why, that they still hear everyone, and Try again, which asks for the
 * microphone and speaks from it in the same call.
 */
export function HappyCallMicrophoneNotice(props: HappyCallMicrophoneNoticeProps) {
    return (
        <div className="happy-call-float" data-happy-desktop-ui="call-microphone-notice">
            <HappyCallCard
                aria-label="Microphone unavailable"
                lead={<HappyCallGlyph icon="mic-off" tone="warning" />}
                meta={props.reason}
                role="status"
                title="Microphone unavailable"
                variant="floating"
            >
                <HappyCallCardSection>
                    <span className="happy-call-card__note">You can still hear everyone.</span>
                    <Button
                        loading={props.retrying === true}
                        onClick={props.onRetry}
                        size="small"
                        variant="secondary"
                    >
                        Try again
                    </Button>
                </HappyCallCardSection>
            </HappyCallCard>
        </div>
    );
}
