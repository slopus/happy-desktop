import { Ionicon } from "./vectorIcons/VectorIcon";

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
            <span className="happy-call-recording__label">Recording</span>
        </span>
    );
}

/** The line said before anyone joins a call. */
export const HAPPY_CALL_RECORDED_NOTICE =
    "Calls are recorded. Everyone in the call can play it back.";

/** That line's second half, said beside the Recording badge, which says the first. */
export const HAPPY_CALL_PLAYBACK_NOTICE = "Everyone in the call can play it back.";
