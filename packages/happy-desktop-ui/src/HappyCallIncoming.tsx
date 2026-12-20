import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { HappyCallCard, HappyCallCardSection } from "./HappyCallCard";
import { happyCallPlaybackNotice, HappyCallRecordingBadge } from "./HappyCallRecordingBadge";
import { initialsOf } from "./pages/surfaces/surfacePresentation";
import { t } from "happy-desktop-i18n";

export interface HappyCallIncomingProps {
    /** Who is calling. */
    readonly caller: { readonly id: string; readonly name: string; readonly imageUrl?: string };
    /** The direct message it rings in, when it holds more people than the caller. */
    readonly title?: string;
    /** The reader is in another call, which answering leaves. */
    readonly busy?: boolean;
    onAccept(): void;
    onDecline(): void;
}

/**
 * HappyCallIncoming — a direct message call ringing for the reader, as a call
 * card standing over the status bar wherever they are: the caller's face and
 * name, that calls are recorded, and Decline and Accept. It hangs from the
 * sidebar footer, its containing block, as the footer's other panels do, so
 * it moves nothing.
 */
export function HappyCallIncoming(props: HappyCallIncomingProps) {
    const caller = props.caller;
    return (
        <div className="happy-call-float" data-happy-desktop-ui="call-incoming">
            <HappyCallCard
                aria-label={t().conversation.call.isCalling({ name: caller.name })}
                lead={
                    <Avatar
                        initials={initialsOf(caller.name)}
                        placeholderSeed={caller.id}
                        size="md"
                        {...(caller.imageUrl ? { imageUrl: caller.imageUrl } : {})}
                    />
                }
                meta={
                    props.title
                        ? t().conversation.call.callingYouIn({ title: props.title })
                        : t().conversation.call.callingYou
                }
                role="alertdialog"
                title={caller.name}
                variant="floating"
            >
                <HappyCallCardSection>
                    <HappyCallRecordingBadge />
                    <span
                        className="happy-call-card__note"
                        data-happy-desktop-ui="call-recorded-notice"
                    >
                        {props.busy
                            ? t().conversation.call.answeringEnds
                            : happyCallPlaybackNotice()}
                    </span>
                </HappyCallCardSection>
                <HappyCallCardSection>
                    <span className="happy-call-card__actions">
                        <Button
                            icon="call-end"
                            onClick={props.onDecline}
                            size="small"
                            variant="danger"
                        >
                            {t().conversation.call.decline}
                        </Button>
                        <Button
                            icon="call"
                            onClick={(event) => {
                                if (event.isTrusted) props.onAccept();
                            }}
                            size="small"
                            variant="success"
                        >
                            {t().conversation.call.accept}
                        </Button>
                    </span>
                </HappyCallCardSection>
            </HappyCallCard>
        </div>
    );
}
