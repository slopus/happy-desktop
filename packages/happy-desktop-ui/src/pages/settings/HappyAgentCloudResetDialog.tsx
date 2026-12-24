import { t } from "happy-desktop-i18n";
import type { HappyAgentCloudUsageReset } from "happy-desktop-state";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";

import { cloudQuotaSummary } from "./HappyAgentCloudAccounts";

export interface HappyAgentCloudResetDialogProps {
    readonly account: Pick<HappyAgentCloudUsageReset["account"], "label" | "email" | "windows">;
    readonly provider: string;
    readonly status: HappyAgentCloudUsageReset["status"];
    onConfirm: () => void;
    onClose: () => void;
}

export function HappyAgentCloudResetDialog(props: HappyAgentCloudResetDialogProps) {
    const { account, status, onClose } = props;
    const words = t().settingsAccess.cloudAccounts;
    const busy = status.phase === "sending";
    const done = status.phase === "done";
    const email =
        account.email && !account.label.toLowerCase().includes(account.email.toLowerCase())
            ? account.email
            : null;
    return (
        <ModalOverlay onDismiss={onClose}>
            <Modal
                anchorHeight={236}
                busy={busy}
                description={[account.label, email, props.provider].filter(Boolean).join(" · ")}
                footer={
                    done ? (
                        <Button onClick={onClose}>{t().common.action.done}</Button>
                    ) : (
                        <>
                            <Button disabled={busy} onClick={onClose} variant="secondary">
                                {t().common.action.cancel}
                            </Button>
                            <Button loading={busy} onClick={props.onConfirm}>
                                {status.phase === "failed"
                                    ? t().common.action.tryAgain
                                    : words.useReset}
                            </Button>
                        </>
                    )
                }
                frame="anchored"
                icon="repeat"
                onClose={onClose}
                size="small"
                title={words.useReset}
            >
                <div className="happy-agent-cloud-reset__message" role="status">
                    <div>{cloudQuotaSummary(account.windows)}</div>
                    {done
                        ? words.resetOutcome({ outcome: status.outcome })
                        : status.phase === "failed"
                          ? status.error
                          : words.resetSpends}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
