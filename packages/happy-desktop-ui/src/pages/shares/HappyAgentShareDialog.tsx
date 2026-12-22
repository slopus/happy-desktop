import type { HappyAgentShareKind, HappyMessagingPerson } from "happy-desktop-state";
import { formatList, t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { CopyButton } from "../../CopyButton";
import type { IconName } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { TextField } from "../../TextField";
import { HappyMessagingPeoplePicker } from "../messaging/HappyMessagingPeoplePicker";

/** The tallest view the dialog shows: its link, its picker, and the note under it. */
const DIALOG_ANCHOR_HEIGHT = 620;

/** The glyph each kind of thing is drawn with, in the sheet's title. */
const KIND_ICONS: Record<HappyAgentShareKind, IconName> = {
    agent: "agents",
    automaton: "zap",
    space: "space",
    channel: "hash",
    surface: "list",
    user: "users",
    artifact: "spark",
    message: "chat",
    file: "doc",
    settings: "settings",
    page: "link",
};

export interface HappyAgentShareDialogProps {
    /** What is being shared, as its title says it. */
    readonly title: string;
    /** What kind of thing it is, for the sheet's glyph and words. */
    readonly kind: HappyAgentShareKind;
    /** The link Copy link copies and each message carries. */
    readonly link: string;
    /** Whether it can be sent to people here; without, the sheet only copies its link. */
    readonly sendable: boolean;
    /** Whether a Space or an automaton is also shared into people's recents. */
    readonly item: boolean;
    /** Who it may be sent to: the people on the server but the reader. */
    readonly people: readonly HappyMessagingPerson[];
    readonly query: string;
    readonly selected: readonly string[];
    /** The note sent with it; its owner keeps it within the server's limit. */
    readonly message: string;
    /** Whether no more people may be picked. */
    readonly full: boolean;
    /** `sending` while the server has not answered; `sent` once it did. */
    readonly phase: "editing" | "sending" | "sent";
    /** Who the link reached in a direct message, by name, once `sent`. */
    readonly sentTo: readonly string[];
    /** Who it could not be sent to, by name, once `sent`. */
    readonly failed: readonly string[];
    /** Whether any of them were let in because it was private to them. */
    readonly granted: boolean;
    /** Why the last send did not go. */
    readonly error?: string;
    onCopy: () => void;
    onQueryChange: (value: string) => void;
    onToggle: (userId: string) => void;
    onMessageChange: (value: string) => void;
    onSubmit: () => void;
    onErrorDismiss: () => void;
    onClose: () => void;
}

/**
 * The one Share sheet: anything a person can open in Happy is shared here.
 * Its link is at the top to copy; under it, people on the server to send it
 * to, each in their direct message with the reader, with a note if wanted. A
 * Space or an automaton is also raised in their sidebar, marked new. Once the
 * server answers the same card says who it reached.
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
                    sent || !props.sendable ? (
                        <Button onClick={props.onClose}>{t().common.action.done}</Button>
                    ) : (
                        <Button
                            disabled={props.selected.length === 0}
                            loading={sending}
                            onClick={submit}
                        >
                            {t().common.action.send}
                        </Button>
                    )
                }
                frame="anchored"
                icon={KIND_ICONS[props.kind]}
                onClose={props.onClose}
                size="medium"
                title={
                    props.title ? words.shareNamed({ title: props.title }) : t().common.action.share
                }
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="share-form">
                    <div className="happy-messaging-form__row" data-happy-desktop-ui="share-link">
                        <TextField
                            aria-label={words.linkLabel}
                            fullWidth
                            readOnly
                            size="small"
                            value={props.link}
                        />
                        <CopyButton
                            caption={t().common.action.copyLink}
                            copiedCaption={t().common.state.copied}
                            data-testid="happy-agent-share-copy"
                            label={t().common.action.copyLink}
                            onCopy={props.onCopy}
                            text={props.link}
                        />
                    </div>
                    {!props.sendable ? (
                        <p className="happy-messaging-form__note">{words.copyOnly}</p>
                    ) : sent ? (
                        <>
                            {props.sentTo.length > 0 ? (
                                <Banner title={words.shared} tone="success">
                                    {props.granted
                                        ? words.sentToOpen({ names: formatList(props.sentTo) })
                                        : words.sentTo({ names: formatList(props.sentTo) })}
                                </Banner>
                            ) : null}
                            {props.failed.length > 0 ? (
                                <Banner title={words.notShared} tone="danger">
                                    {words.notSentTo({ names: formatList(props.failed) })}
                                </Banner>
                            ) : null}
                        </>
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
                                {props.item &&
                                (props.kind === "space" || props.kind === "automaton")
                                    ? words.note({ kind: props.kind })
                                    : words.sendNote}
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
