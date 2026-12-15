import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { HAPPY_CALL_RECORDED_NOTICE } from "./HappyCallRecordingBadge";
import { Icon } from "./Icon";
import { initialsOf } from "./pages/surfaces/surfacePresentation";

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
 * HappyCallIncoming — a direct message call ringing for the reader, as a card
 * standing over the status bar wherever they are: who is calling, that calls
 * are recorded, and Decline and Accept. It hangs from the sidebar footer, its
 * containing block, as the footer's other panels do, so it moves nothing.
 */
export function HappyCallIncoming(props: HappyCallIncomingProps) {
    const caller = props.caller;
    return (
        <div
            aria-label={`${caller.name} is calling`}
            className="happy-call-incoming"
            data-happy-desktop-ui="call-incoming"
            role="alertdialog"
        >
            <div className="happy-call-incoming__head">
                <Avatar
                    initials={initialsOf(caller.name)}
                    placeholderSeed={caller.id}
                    size="md"
                    {...(caller.imageUrl ? { imageUrl: caller.imageUrl } : {})}
                />
                <span className="happy-call-incoming__copy">
                    <span className="happy-call-incoming__title">{`${caller.name} is calling`}</span>
                    <span className="happy-call-incoming__detail">
                        {props.title ?? "Voice call"}
                    </span>
                </span>
            </div>
            <span
                className="happy-call-incoming__notice"
                data-happy-desktop-ui="call-recorded-notice"
            >
                {props.busy
                    ? `Answering ends your current call. ${HAPPY_CALL_RECORDED_NOTICE}`
                    : HAPPY_CALL_RECORDED_NOTICE}
            </span>
            <div className="happy-call-incoming__actions">
                <Button fullWidth onClick={props.onDecline} variant="danger">
                    Decline
                </Button>
                <Button
                    fullWidth
                    onClick={(event) => {
                        if (event.isTrusted) props.onAccept();
                    }}
                    variant="success"
                >
                    <Icon name="call" size={14} />
                    Accept
                </Button>
            </div>
        </div>
    );
}
