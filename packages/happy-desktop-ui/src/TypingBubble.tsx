import { t } from "happy-desktop-i18n";

/** Someone is writing: three dots in the bubble their words will take. */
export function TypingBubble(props: {
    /** Their bubble stands right above it, so it keeps that run's gap. */
    readonly continues: boolean;
}) {
    return (
        <div
            aria-label={t().conversation.agentWorkingStatus.phase.working}
            className="happy-typing-bubble"
            data-continues={props.continues ? "" : undefined}
            data-happy-desktop-ui="typing-bubble"
            role="status"
        >
            <span />
            <span />
            <span />
        </div>
    );
}
