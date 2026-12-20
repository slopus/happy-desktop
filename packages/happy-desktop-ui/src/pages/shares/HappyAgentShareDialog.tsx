import type { HappyMessagingPerson } from "happy-desktop-state";
import { formatList, t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { TextField } from "../../TextField";
import { HappyMessagingPeoplePicker } from "../messaging/HappyMessagingPeoplePicker";

/** The tallest view the dialog shows: its picker with the note under it. */
const DIALOG_ANCHOR_HEIGHT = 560;

export interface HappyAgentShareDialogProps {
    /** What is being shared, as its title says it. */
    readonly title: string;
    /** `space` or `automaton`, for what the dialog calls it. */
    readonly kind: "space" | "automaton";
    /** Who it may be shared with: the people on the server but the reader. */
    readonly people: readonly HappyMessagingPerson[];
    readonly query: string;
    readonly selected: readonly string[];
    /** The note sent with it; its owner keeps it within the server's limit. */
    readonly message: string;
    /** Whether no more people may be picked. */
    readonly full: boolean;
    /** `sending` while the server has not answered; `sent` once it did. */
    readonly phase: "editing" | "sending" | "sent";
    /** Who the server says it went to, by name, once `sent`. */
    readonly sharedWith: readonly string[];
    /** Whether any of them were let in because it was private to them. */
    readonly granted: boolean;
    /** Why the last send did not go. */
    readonly error?: string;
    onQueryChange: (value: string) => void;
    onToggle: (userId: string) => void;
    onMessageChange: (value: string) => void;
    onSubmit: () => void;
    onErrorDismiss: () => void;
    onClose: () => void;
}

/**
 * Shares a Happy Space or an automaton with people on the server: pick them,
 * add a note if wanted, and send. It then shows in their sidebar, marked new.
 * Once the server answers the same card says who it went to.
 */
export function HappyAgentShareDialog(props: HappyAgentShareDialogProps) {
    const sending = props.phase === "sending";
    const sent = props.phase === "sent";
    const words = t().content.shares;
    const submit = () => {
        if (props.selected.length === 0 || sending || sent) return;
        props.onSubmit();
    };
    return (
        <ModalOverlay onDismiss={sending ? undefined : props.onClose}>
            <Modal
                anchorHeight={DIALOG_ANCHOR_HEIGHT}
                busy={sending}
                data-testid="happy-agent-share"
                footer={
                    sent ? (
                        <Button onClick={props.onClose}>{t().common.action.done}</Button>
                    ) : (
                        <Button
                            disabled={props.selected.length === 0}
                            loading={sending}
                            onClick={submit}
                        >
                            {t().common.action.share}
                        </Button>
                    )
                }
                frame="anchored"
                icon={props.kind === "space" ? "space" : "zap"}
                onClose={props.onClose}
                size="medium"
                title={
                    props.title
                        ? words.shareNamed({ title: props.title })
                        : words.shareKind({ kind: props.kind })
                }
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="share-form">
                    {sent ? (
                        <Banner title={words.shared} tone="success">
                            {props.sharedWith.length === 0
                                ? words.nobodyNew({ kind: props.kind })
                                : props.granted
                                  ? words.sharedWithOpen({ names: formatList(props.sharedWith) })
                                  : words.sharedWith({ names: formatList(props.sharedWith) })}
                        </Banner>
                    ) : (
                        <>
                            {props.error ? (
                                <Banner
                                    onDismiss={props.onErrorDismiss}
                                    title={words.notShared}
                                    tone="danger"
                                >
                                    {props.error}
                                </Banner>
                            ) : null}
                            <p className="happy-messaging-form__note">
                                {words.note({ kind: props.kind })}
                            </p>
                            <HappyMessagingPeoplePicker
                                disabled={sending}
                                full={props.full}
                                none={words.nobodyElse}
                                onQueryChange={props.onQueryChange}
                                onToggle={props.onToggle}
                                people={props.people}
                                query={props.query}
                                selected={props.selected}
                            />
                            <TextField
                                disabled={sending}
                                label={words.noteLabel}
                                multiline
                                onValueChange={props.onMessageChange}
                                placeholder={words.notePlaceholder}
                                rows={2}
                                value={props.message}
                            />
                        </>
                    )}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
