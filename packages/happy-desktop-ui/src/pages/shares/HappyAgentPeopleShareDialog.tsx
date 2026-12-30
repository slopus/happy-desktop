import type {
    HappyAgentPeopleShareDialogSnapshot,
    HappyMessagingPerson,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import {
    HappyMessagingPeoplePicker,
    type HappyMessagingPersonStanding,
} from "../messaging/HappyMessagingPeoplePicker";

/** The tallest view it shows: a full list of people. */
const DIALOG_ANCHOR_HEIGHT = 560;

export interface HappyAgentPeopleShareDialogProps {
    readonly dialog: HappyAgentPeopleShareDialogSnapshot;
    /** Everyone on the server but the reader, in the order to list them. */
    readonly people: readonly HappyMessagingPerson[];
    onQueryChange: (query: string) => void;
    onToggle: (userId: string) => void;
    onShare: () => void;
    onRemove: (userId: string) => void;
    onClose: () => void;
}

/**
 * Share folder and Share document: one list of the people on the server,
 * those who have it already first and checked, the rest to pick, and Share.
 * It gives no link and writes to no chat. A refusal is said beside Share,
 * where it moves nothing.
 */
export function HappyAgentPeopleShareDialog(props: HappyAgentPeopleShareDialogProps) {
    const { dialog } = props;
    const { target } = dialog;
    const words = t().content.shares;
    const document = target.kind === "document";
    const standing = new Map<string, HappyMessagingPersonStanding>();
    for (const userId of dialog.people)
        standing.set(userId, {
            note: words.hasAccess,
            ...(dialog.canRemove
                ? {
                      onRemove: () => props.onRemove(userId),
                      removing: dialog.removing.includes(userId),
                  }
                : {}),
        });
    if (dialog.ownerUserId !== null) standing.set(dialog.ownerUserId, { note: words.owner });
    const leading = new Map(dialog.leading.map((userId, index) => [userId, index]));
    const place = (person: HappyMessagingPerson) => leading.get(person.id) ?? leading.size;
    const people = [...props.people].sort((left, right) => place(left) - place(right));
    return (
        <ModalOverlay onDismiss={dialog.saving ? undefined : props.onClose}>
            <Modal
                anchorHeight={DIALOG_ANCHOR_HEIGHT}
                busy={dialog.saving}
                data-testid="happy-agent-people-share"
                description={target.title}
                footer={
                    <>
                        <span
                            aria-live="polite"
                            className="happy-people-share__error"
                            data-happy-desktop-ui="people-share-error"
                        >
                            {dialog.error ? `${words.notUpdated}. ${dialog.error.message}` : null}
                        </span>
                        <Button
                            data-testid="happy-agent-people-share-submit"
                            disabled={dialog.selected.length === 0}
                            loading={dialog.saving}
                            onClick={props.onShare}
                        >
                            {t().common.action.share}
                        </Button>
                    </>
                }
                frame="anchored"
                icon={document ? "doc" : "folder"}
                onClose={props.onClose}
                size="medium"
                title={document ? words.shareDocument : words.shareFolder}
            >
                <div className="happy-people-share" data-happy-desktop-ui="people-share">
                    <p className="happy-people-share__note">
                        {document ? words.documentNote : words.folderNote}
                    </p>
                    {dialog.status === "loading" ? null : (
                        <HappyMessagingPeoplePicker
                            disabled={dialog.saving || !dialog.canShare}
                            full={dialog.full}
                            none={words.nobodyElse}
                            onQueryChange={props.onQueryChange}
                            onToggle={props.onToggle}
                            people={people}
                            query={dialog.query}
                            selected={dialog.selected}
                            standing={standing}
                        />
                    )}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
