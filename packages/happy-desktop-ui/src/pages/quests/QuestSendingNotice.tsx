import type { QuestSending } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { Spinner } from "../../Spinner";

/**
 * Over something being sent: that it is on its way, what it waits for, or why
 * it was refused, and what to do with it.
 */
export function QuestSendingNotice(props: {
    sent: Pick<QuestSending<unknown>, "id" | "error" | "waiting">;
    /** Sends the rest of it, without what keeps it back; null when there is no rest. */
    without?: { readonly label: string; readonly onPost: () => void } | null;
    actions: {
        readonly sendingRetry: (id: string) => void;
        readonly sendingRestore: (id: string) => void;
        readonly sendingDiscard: (id: string) => void;
    };
}) {
    const { actions, sent, without } = props;
    const words = t().quests.feed;
    if (!sent.error)
        return (
            <p className="happy-quest-sending" role="status">
                <Spinner size={12} tone="muted" />
                {words.posting}
            </p>
        );
    return (
        <div
            className="happy-quest-sending"
            {...(sent.waiting ? { "data-waiting": "" } : { "data-failed": "" })}
            role={sent.waiting ? "status" : "alert"}
        >
            <span className="happy-quest-sending__reason">
                {sent.waiting
                    ? sent.error.message
                    : words.notPosted({ reason: sent.error.message })}
            </span>
            <span className="happy-quest-sending__acts">
                {without ? (
                    <Button onClick={without.onPost} size="small" variant="secondary">
                        {without.label}
                    </Button>
                ) : sent.waiting || without === null ? null : (
                    <Button
                        onClick={() => actions.sendingRetry(sent.id)}
                        size="small"
                        variant="secondary"
                    >
                        {t().common.action.tryAgain}
                    </Button>
                )}
                <Button
                    onClick={() => actions.sendingRestore(sent.id)}
                    size="small"
                    variant="ghost"
                >
                    {words.edit}
                </Button>
                <Button
                    onClick={() => actions.sendingDiscard(sent.id)}
                    size="small"
                    variant="ghost"
                >
                    {words.discard}
                </Button>
            </span>
        </div>
    );
}
