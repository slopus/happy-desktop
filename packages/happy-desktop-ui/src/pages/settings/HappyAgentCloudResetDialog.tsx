import { formatPercent, t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import type { LocalTimeZone } from "../../localTime";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { usagePercentClamp } from "../../usageTone";
import {
    happyAgentCloudAccountEmail,
    happyAgentCloudAccountName,
    happyAgentCloudColumns,
    happyAgentCloudResetExpiry,
    type HappyAgentCloudAccount,
} from "./HappyAgentCloudAccounts";

/** What using a reset came to, as the vendor answered. */
export type HappyAgentCloudResetOutcome =
    | "reset"
    | "nothing_to_reset"
    | "no_credit"
    | "already_redeemed";

export interface HappyAgentCloudResetDialogProps {
    /** The account whose reset is used, as its row reads it now. */
    readonly account: Pick<HappyAgentCloudAccount, "label" | "email" | "windows" | "resets">;
    /** Its vendor's name, which its own name leaves out as its row does. */
    readonly provider: string;
    /** Asked, being sent, refused or lost, or answered. */
    readonly phase: "confirm" | "sending" | "failed" | "done";
    /** Once done. */
    readonly outcome?: HappyAgentCloudResetOutcome;
    /** Once failed: why, already worded. */
    readonly error?: string;
    readonly now: number;
    readonly zone?: LocalTimeZone;
    onConfirm: () => void;
    onClose: () => void;
}

/** The dialog with its failure showing, its tallest view. */
const TALLEST = 396;

/**
 * Using one of an account's banked resets, which cannot be taken back: the
 * account and how much of each limit is used, asked first; then, in the same
 * place, what came of it beside the figures that followed. A failure keeps
 * the question open to try again.
 */
export function HappyAgentCloudResetDialog(props: HappyAgentCloudResetDialogProps) {
    const words = t().settingsAccess.cloudAccounts;
    const { account, phase } = props;
    const busy = phase === "sending";
    const name = happyAgentCloudAccountName(account.label, props.provider);
    const email = happyAgentCloudAccountEmail(name, account.email);
    const resets = account.resets;
    const close = (): void => {
        if (!busy) props.onClose();
    };
    const figures = [
        ...happyAgentCloudColumns(account.windows.map((window) => window.id)).map((id) => {
            const window = account.windows.find((entry) => entry.id === id)!;
            return {
                id: id as string,
                label: words.column({ window: id }),
                value: words.used({
                    percent: formatPercent(Math.round(usagePercentClamp(window.utilization)) / 100),
                }),
            };
        }),
        ...(resets
            ? [
                  {
                      id: "resets",
                      label: words.resetsColumn,
                      value: [
                          words.resetsAvailable({ count: resets.available }),
                          ...(resets.available === 0 || resets.expiresAt === null
                              ? []
                              : [
                                    happyAgentCloudResetExpiry(
                                        resets.expiresAt,
                                        props.now,
                                        props.zone,
                                    ),
                                ]),
                      ].join(" · "),
                  },
              ]
            : []),
    ];
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                anchorHeight={TALLEST}
                busy={busy}
                description={[name, props.provider, ...(email === undefined ? [] : [email])].join(
                    " · ",
                )}
                footer={
                    phase === "done" ? (
                        <Button onClick={close}>{t().common.action.done}</Button>
                    ) : (
                        <>
                            <Button disabled={busy} onClick={close} variant="secondary">
                                {t().common.action.cancel}
                            </Button>
                            <Button loading={busy} onClick={props.onConfirm}>
                                {phase === "failed" ? t().common.action.tryAgain : words.useReset}
                            </Button>
                        </>
                    )
                }
                frame="anchored"
                icon="repeat"
                onClose={close}
                size="small"
                title={words.resetTitle}
            >
                <Box
                    className="happy-agent-ai-provider-dialogs__dialog"
                    data-happy-desktop-ui="happy-agent-cloud-reset"
                >
                    {phase === "failed" && props.error !== undefined ? (
                        <Banner tone="danger" title={words.resetNotConfirmed}>
                            {props.error}
                        </Banner>
                    ) : null}
                    {figures.length === 0 ? null : (
                        <div className="happy-agent-cloud-reset__figures">
                            {figures.map((figure) => (
                                <span className="happy-agent-cloud-reset__figure" key={figure.id}>
                                    <span>{figure.label}</span>
                                    <span className="happy-agent-cloud-reset__value">
                                        {figure.value}
                                    </span>
                                </span>
                            ))}
                        </div>
                    )}
                    <span className="happy-agent-ai-provider-dialogs__text" role="status">
                        {phase === "done" && props.outcome !== undefined
                            ? words.resetOutcome({ outcome: props.outcome })
                            : words.resetSpends}
                    </span>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
