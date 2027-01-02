import { QUEST_UNCONFIRMED, type QuestSending } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { Spinner } from "../../Spinner";

/**
 * Over something being sent: that it is on its way, what it waits for, why it
 * was refused, or that nobody can say, and what to do with it. What may be
 * there already is not to be written again: it is sent as it was, or let go of.
 * Once it is too old to be sent again it is the other way round.
 */
export function QuestSendingNotice(props: {
    sent: Pick<QuestSending<unknown>, "id" | "error" | "waiting" | "unconfirmed" | "late">;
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
    const refused = !sent.waiting && !sent.unconfirmed;
    return (
        <div
            className="happy-quest-sending"
            {...(refused ? { "data-failed": "" } : { "data-waiting": "" })}
            role={sent.waiting ? "status" : "alert"}
        >
            <span className="happy-quest-sending__reason">
                {sent.unconfirmed ? (
                    <>
                        <span>{t().quests.refusal.unconfirmed}</span>
                        {sent.error.code === QUEST_UNCONFIRMED ? null : (
                            <span>{sent.error.message}</span>
                        )}
                    </>
                ) : refused ? (
                    words.notPosted({ reason: sent.error.message })
                ) : (
                    sent.error.message
                )}
            </span>
            <span className="happy-quest-sending__acts">
                {without ? (
                    <Button onClick={without.onPost} size="small" variant="secondary">
                        {without.label}
                    </Button>
                ) : sent.waiting || sent.late || without === null ? null : (
                    <Button
                        onClick={() => actions.sendingRetry(sent.id)}
                        size="small"
                        variant="secondary"
                    >
                        {t().common.action.tryAgain}
                    </Button>
                )}
                {sent.unconfirmed && !sent.late ? null : (
                    <Button
                        onClick={() => actions.sendingRestore(sent.id)}
                        size="small"
                        variant="ghost"
                    >
                        {words.edit}
                    </Button>
                )}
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
