import { Ionicon } from "./vectorIcons/VectorIcon";
import { t } from "happy-desktop-i18n";

/**
 * HappyCallRecordingBadge — says a call is being recorded: a red dot and the
 * word, on a red wash. It stands wherever a call is shown while the call is on, and is never
 * hidden by narrowing, since every call is recorded and everyone in it must
 * be able to see so.
 */
export function HappyCallRecordingBadge(props: { readonly className?: string }) {
    return (
        <span
            className={["happy-call-recording", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="call-recording"
            role="status"
        >
            <span className="happy-call-recording__dot">
                <Ionicon name="ellipse" size={8} />
            </span>
            <span className="happy-call-recording__label">{t().conversation.call.recording}</span>
        </span>
    );
}

/** The line said before anyone joins a call. */
export function happyCallRecordedNotice(): string {
    return t().conversation.call.recordedNotice;
}

/** That line's second half, said beside the Recording badge, which says the first. */
export function happyCallPlaybackNotice(): string {
    return t().conversation.call.playbackNotice;
}
