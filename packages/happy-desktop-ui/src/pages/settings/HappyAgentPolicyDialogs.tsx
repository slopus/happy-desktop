import { useState } from "react";
import type { HappyAgentPolicy, HappyAgentPolicyCategoryInfo } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CodeEditor } from "../../CodeEditor";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { Select } from "../../Select";
import { TextField } from "../../TextField";
import { HappyAgentPolicyJson, HappyAgentPolicyMark } from "./HappyAgentPolicyNotices";
import {
    happyAgentPolicyCategoryLabel,
    happyAgentPolicyDraftCategoryChange,
    happyAgentPolicyDraftSendable,
    type HappyAgentPolicyDraft,
} from "./happyAgentPolicyDraft";

/** The height of the form, the tallest view a policy's dialog shows. */
const DIALOG_HEIGHT = 620;

/** Brings a refusal that lands below the fold to where it is read. */
function refusalReveal(element: HTMLDivElement | null): void {
    element?.scrollIntoView({ block: "nearest" });
}

export interface HappyAgentPolicyDetailsDialogProps {
    readonly policy: HappyAgentPolicy;
    /** Who changed it last and when; empty where nothing is known. */
    readonly changed: string;
    readonly categories: readonly HappyAgentPolicyCategoryInfo[];
    /** Why turning it on or off was refused, in the server's words. */
    readonly error?: string;
    onClose: () => void;
    /** Opens its form; absent for a reader who may not change it, or a server that takes none. */
    onEdit?: () => void;
    onDelete?: () => void;
}

/** One policy read: what it is for, its category and state, and its JSON on demand. */
export function HappyAgentPolicyDetailsDialog(props: HappyAgentPolicyDetailsDialogProps) {
    const text = t().settingsAccess.policyEditor;
    const { policy } = props;
    const ignored = policy.ignoredReason !== null;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                anchorHeight={DIALOG_HEIGHT}
                footer={
                    <>
                        {props.onDelete ? (
                            <Button onClick={props.onDelete} variant="ghost">
                                {text.deleteEllipsis}
                            </Button>
                        ) : null}
                        {props.onEdit ? (
                            <Button onClick={props.onEdit} variant="secondary">
                                {t().common.action.edit}
                            </Button>
                        ) : null}
                        <Button onClick={props.onClose}>{t().common.action.done}</Button>
                    </>
                }
                frame="anchored"
                icon="shield"
                onClose={props.onClose}
                size="large"
                title={text.policy}
            >
                <Box
                    className="happy-agent-policies__form"
                    data-happy-desktop-ui="happy-agent-policy-details"
                >
                    <Box className="happy-agent-policies__entry-head">
                        <Box className="happy-agent-policies__text">
                            <span className="happy-agent-policies__description" data-whole="">
                                {policy.description}
                            </span>
                            {props.changed === "" ? null : (
                                <span className="happy-agent-policies__meta">{props.changed}</span>
                            )}
                        </Box>
                        <HappyAgentPolicyMark effect={policy.mode} />
                    </Box>
                    <Box className="happy-agent-policies__facts">
                        <span>{text.category}</span>
                        <span>
                            {happyAgentPolicyCategoryLabel(props.categories, policy.category)}
                        </span>
                        <span>{text.state}</span>
                        <span>
                            {ignored
                                ? t().settingsAccess.policies.ignored
                                : policy.enabled
                                  ? t().common.state.on
                                  : t().common.state.off}
                        </span>
                    </Box>
                    {policy.ignoredReason === null ? null : (
                        <Banner tone="warning" title={text.ignoredTitle}>
                            <span className="happy-agent-policies__refusal">
                                {policy.ignoredReason}
                            </span>
                        </Banner>
                    )}
                    {props.error ? (
                        <Banner tone="danger" title={text.notSaved}>
                            <span className="happy-agent-policies__refusal">{props.error}</span>
                        </Banner>
                    ) : null}
                    {policy.document === null ? null : (
                        <HappyAgentPolicyJson document={policy.document} />
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentPolicyEditorDialogProps {
    /** What the form holds; every change is handed back through `onDraftChange`. */
    readonly draft: HappyAgentPolicyDraft;
    readonly categories: readonly HappyAgentPolicyCategoryInfo[];
    readonly saving: boolean;
    /** The server's refusal, which may be several lines. */
    readonly error?: string;
    /** Goes back to the policy being edited; absent for a new one. */
    onBack?: () => void;
    onClose: () => void;
    onDraftChange: (draft: HappyAgentPolicyDraft) => void;
    onSave: () => void;
}

/**
 * One policy written: its description and its JSON, and for a new one its
 * category. Only that the text is a JSON object is checked here; the server
 * judges what it says, and a refusal leaves everything typed in place.
 */
export function HappyAgentPolicyEditorDialog(props: HappyAgentPolicyEditorDialogProps) {
    const text = t().settingsAccess.policyEditor;
    const { draft, onBack } = props;
    const sendable = happyAgentPolicyDraftSendable(draft);
    const info = props.categories.find((entry) => entry.category === draft.category);
    return (
        // No way out by a stray click or Escape: the form holds unsaved work.
        <ModalOverlay>
            <Modal
                anchorHeight={DIALOG_HEIGHT}
                busy={props.saving}
                footer={
                    <>
                        <Button
                            disabled={props.saving}
                            onClick={onBack ?? props.onClose}
                            variant="ghost"
                        >
                            {t().common.action.cancel}
                        </Button>
                        <Button disabled={!sendable} loading={props.saving} onClick={props.onSave}>
                            {onBack ? t().common.action.save : text.create}
                        </Button>
                    </>
                }
                frame="anchored"
                icon="shield"
                {...(onBack ? { onBack } : {})}
                onClose={props.onClose}
                size="large"
                title={onBack ? text.editPolicy : t().settingsAccess.policies.newPolicy}
            >
                <Box
                    className="happy-agent-policies__form"
                    data-happy-desktop-ui="happy-agent-policy-editor"
                >
                    {onBack ? null : (
                        <Select
                            disabled={props.saving}
                            fullWidth
                            label={text.category}
                            {...(info && info.description !== "" ? { hint: info.description } : {})}
                            onValueChange={(category) =>
                                props.onDraftChange(
                                    happyAgentPolicyDraftCategoryChange(
                                        draft,
                                        props.categories,
                                        category,
                                    ),
                                )
                            }
                            options={props.categories
                                .filter((entry) => entry.example !== null)
                                .map((entry) => ({ value: entry.category, label: entry.label }))}
                            value={draft.category}
                        />
                    )}
                    <TextField
                        autoFocus={!onBack}
                        disabled={props.saving}
                        fullWidth
                        hint={text.descriptionHint}
                        label={t().common.word.description}
                        multiline
                        onValueChange={(description) =>
                            props.onDraftChange({ ...draft, description })
                        }
                        rows={2}
                        value={draft.description}
                    />
                    <Box className="happy-agent-policies__field">
                        <span className="happy-agent-policies__label">{text.json}</span>
                        <CodeEditor
                            className="happy-agent-policies__code"
                            name="policy.json"
                            onValueChange={(document) =>
                                props.onDraftChange({ ...draft, document })
                            }
                            readOnly={props.saving}
                            value={draft.document}
                            wrap
                        />
                        {/* One line in either state, so typing moves nothing. */}
                        <span
                            className="happy-agent-policies__meta"
                            data-tone={sendable ? undefined : "error"}
                            role="status"
                        >
                            {sendable ? text.jsonHint : text.jsonInvalid}
                        </span>
                    </Box>
                    {props.error ? (
                        <div className="happy-agent-policies__reveal" ref={refusalReveal}>
                            <Banner tone="danger" title={onBack ? text.notSaved : text.notCreated}>
                                <span className="happy-agent-policies__refusal">{props.error}</span>
                            </Banner>
                        </div>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentPolicyDeleteDialogProps {
    readonly description: string;
    onClose: () => void;
    /** Deletes it; rejects with the reason to show. */
    onDelete: () => Promise<void>;
}

/** Confirms deleting a policy, and says what stops being gated or refused. */
export function HappyAgentPolicyDeleteDialog(props: HappyAgentPolicyDeleteDialogProps) {
    const text = t().settingsAccess.policyEditor;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const submit = (): void => {
        if (busy) return;
        setBusy(true);
        setError(undefined);
        void props.onDelete().then(
            () => props.onClose(),
            (reason: unknown) => {
                setBusy(false);
                setError(reason instanceof Error ? reason.message : String(reason));
            },
        );
    };
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!busy) props.onClose();
            }}
        >
            <Modal
                footer={
                    <>
                        <Button disabled={busy} onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button loading={busy} onClick={submit} variant="danger">
                            {text.deletePolicy}
                        </Button>
                    </>
                }
                onClose={busy ? undefined : props.onClose}
                size="small"
                title={text.deleteConfirm}
                tone="danger"
            >
                <Box className="happy-agent-policies__confirm">
                    <p>{props.description}</p>
                    <p>{text.deleteBody}</p>
                    {error ? (
                        <Banner tone="danger" title={text.notDeleted}>
                            <span className="happy-agent-policies__refusal">{error}</span>
                        </Banner>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
