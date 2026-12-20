import { formatNumber, t } from "happy-desktop-i18n";
import { CopyButton } from "./CopyButton";
import { oneTimeCodeGroups, oneTimeCodeSecondsLeft } from "./oneTimeCodeFormat";
import { WaitRing } from "./WaitRing";

export interface OneTimeCodeProps {
    /** The digits, without spaces. */
    readonly code: string;
    /** When the code started working, in epoch milliseconds; the ring's empty end. */
    readonly startedAt: number;
    /** When it stops working, on the same clock; the ring's full end. */
    readonly expiresAt: number;
    /**
     * Now, from the owning surface's clock. This component owns no timer, as
     * `WaitRing` owns none.
     */
    readonly now: number;
    /** What copying it says, such as "Copy GitHub code". */
    readonly copyLabel: string;
}

/**
 * OneTimeCode — a sign-in code as an authenticator app shows it: large, in
 * two groups, with how long it has left as a filling ring and seconds, and a
 * copy action that takes the digits alone.
 */
export function OneTimeCode(props: OneTimeCodeProps) {
    const seconds = oneTimeCodeSecondsLeft(props.expiresAt, props.now);
    return (
        <div
            className="happy-one-time-code"
            data-expired={seconds === 0 ? "" : undefined}
            data-happy-desktop-ui="one-time-code"
        >
            <span
                className="happy-one-time-code__digits"
                data-happy-desktop-ui="one-time-code-digits"
            >
                {oneTimeCodeGroups(props.code).map((group, index) => (
                    <span className="happy-one-time-code__group" key={index}>
                        {group}
                    </span>
                ))}
            </span>
            <span className="happy-one-time-code__left" data-happy-desktop-ui="one-time-code-left">
                <WaitRing
                    finishAt={props.expiresAt}
                    now={props.now}
                    size={14}
                    startedAt={props.startedAt}
                />
                <span aria-live="off">
                    {formatNumber(seconds, {
                        style: "unit",
                        unit: "second",
                        unitDisplay: "narrow",
                    })}
                </span>
            </span>
            <CopyButton
                caption={t().common.action.copy}
                className="happy-one-time-code__copy"
                copiedCaption={t().common.state.copied}
                label={props.copyLabel}
                text={props.code}
            />
        </div>
    );
}
