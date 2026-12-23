import { t } from "happy-desktop-i18n";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";

/** What an agent wants to do in the app: Happy's own words, and the agent's text as data. */
export interface ClientToolPromptWords {
    readonly title: string;
    readonly note?: string;
    /** The argument that matters, always readable in full. */
    readonly detail?: {
        readonly label: string;
        readonly value: string;
        readonly kind: "address" | "text";
    };
}

export interface ClientToolPromptDialogProps {
    readonly words: ClientToolPromptWords;
    /** What the reader calls the conversation asking; absent while it is read or has no title. */
    readonly conversation?: string | undefined;
    /** The server the conversation is on, where the window holds several. */
    readonly server?: string;
    /**
     * Whether the reader's own message started the work. Only then can the
     * tool be always allowed; work running on its own is asked about every time.
     */
    readonly attended: boolean;
    onAllowOnce(): void;
    onAllowAlways(): void;
    /** Don't allow, which closing the dialog also means. */
    onDeny(): void;
}

/**
 * C-422 ClientToolPromptDialog — asks before an agent acts in the reader's
 * own app. The title and notes are Happy's; whatever an agent wrote sits in
 * the framed list under its label, so it never reads as the app speaking.
 *
 * It opens with focus on Close, never on a button that allows, so typing that
 * was meant for the window behind it allows nothing. Its height is settled when
 * it opens: a title that arrives late fills a line already there, and long
 * text scrolls in its own box.
 */
export function ClientToolPromptDialog(props: ClientToolPromptDialogProps) {
    const words = t().app.clientTools.prompt;
    const { detail, note, title } = props.words;
    const conversation = props.conversation?.trim() || words.unnamed;
    return (
        <ModalOverlay onEscape={props.onDeny}>
            <Modal
                closeLabel={words.dontAllow}
                data-testid="client-tool-prompt"
                footer={
                    <div className="happy-client-tool-prompt__actions">
                        <Button onClick={props.onDeny} variant="secondary">
                            {words.dontAllow}
                        </Button>
                        {props.attended ? (
                            <Button onClick={props.onAllowAlways} variant="secondary">
                                {words.allowAlways}
                            </Button>
                        ) : null}
                        <Button onClick={props.onAllowOnce} variant="primary">
                            {words.allowOnce}
                        </Button>
                    </div>
                }
                icon="spark"
                onClose={props.onDeny}
                size="medium"
                title={title}
            >
                <div className="happy-client-tool-prompt">
                    {note ? <p className="happy-client-tool-prompt__note">{note}</p> : null}
                    <dl className="happy-client-tool-prompt__facts">
                        <Fact label={words.conversation} value={conversation} />
                        {props.server === undefined ? null : (
                            <Fact label={words.server} value={props.server} />
                        )}
                        {detail ? (
                            <div className="happy-client-tool-prompt__fact" data-kind={detail.kind}>
                                <dt>{detail.label}</dt>
                                <dd data-testid="client-tool-prompt-detail">{detail.value}</dd>
                            </div>
                        ) : null}
                    </dl>
                    {props.attended ? null : (
                        <p className="happy-client-tool-prompt__note">{words.unattended}</p>
                    )}
                </div>
            </Modal>
        </ModalOverlay>
    );
}

/** One short name on one line, cut with the whole of it on hover. */
function Fact(props: { readonly label: string; readonly value: string }) {
    return (
        <div className="happy-client-tool-prompt__fact" data-kind="name">
            <dt>{props.label}</dt>
            <dd title={props.value}>{props.value}</dd>
        </div>
    );
}
