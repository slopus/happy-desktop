import { useState } from "react";
import { Button } from "./Button";
import { ConfirmPopover } from "./ConfirmPopover";
import { happyCallRecordedNotice } from "./HappyCallRecordingBadge";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";
import { t } from "happy-desktop-i18n";

export interface HappyCallButtonProps {
    /**
     * `idle`: no call here. `inProgress`: someone else's call is on here.
     * `joined`: this window is in this channel's call.
     */
    readonly state: "idle" | "inProgress" | "joined";
    /** A private, unrecorded call starts directly. */
    readonly recording?: boolean;
    /** The reader is in a call elsewhere, which starting or joining this one leaves. */
    readonly busy?: boolean;
    /** Why no call can be placed right now, such as being offline. */
    readonly unavailable?: string;
    /** Opens with its question already asked, as a fixture shows it. */
    readonly defaultAsking?: boolean;
    /** Starts the call, or joins the one in progress, once the reader has read the notice. */
    onStart(): void;
    onLeave(): void;
}

/**
 * HappyCallButton — the call control on a channel's or direct message's
 * strip or the sidebar footer. Recorded calls ask first, in place. In the call
 * it is the red hang-up.
 */
export function HappyCallButton(props: HappyCallButtonProps) {
    const [asking, setAsking] = useState(props.defaultAsking === true);
    const words = t().conversation.call;
    if (props.state === "joined")
        return (
            <Tooltip label={words.leaveCall}>
                <Button
                    aria-label={words.leaveCall}
                    className="happy-call-button"
                    data-state="joined"
                    iconOnly
                    onClick={props.onLeave}
                    size="small"
                    variant="ghost"
                >
                    <Icon name="call-end" size={14} />
                </Button>
            </Tooltip>
        );
    const join = props.state === "inProgress";
    const recorded = props.recording !== false;
    const label = props.unavailable ?? (join ? words.joinCall : words.startCall);
    return (
        <span
            className="happy-call-button__anchor"
            data-happy-desktop-ui="call-button"
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                    setAsking(false);
            }}
        >
            <Tooltip label={label}>
                <Button
                    aria-expanded={recorded ? asking : undefined}
                    aria-label={label}
                    className="happy-call-button"
                    data-state={props.state}
                    disabled={props.unavailable !== undefined}
                    iconOnly
                    onClick={(event) => {
                        if (recorded) setAsking(!asking);
                        else if (event.isTrusted && event.detail <= 1) props.onStart();
                    }}
                    size="small"
                    variant="ghost"
                >
                    <Icon name="call" size={14} />
                </Button>
            </Tooltip>
            {recorded && asking && props.unavailable === undefined ? (
                <ConfirmPopover
                    className="happy-call-button__ask"
                    confirmLabel={join ? words.joinCall : words.startCall}
                    initialFocus="confirm"
                    message={
                        props.busy
                            ? words.endsCurrent({ notice: happyCallRecordedNotice() })
                            : happyCallRecordedNotice()
                    }
                    onCancel={() => setAsking(false)}
                    onConfirm={() => {
                        setAsking(false);
                        props.onStart();
                    }}
                    title={join ? words.joinTitle : words.startTitle}
                />
            ) : null}
        </span>
    );
}
