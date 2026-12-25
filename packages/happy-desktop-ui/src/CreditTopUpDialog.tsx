import { t } from "happy-desktop-i18n";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import {
    HappyAgentTopUpAmount,
    type HappyAgentTopUpChoice,
} from "./pages/settings/HappyAgentTopUpAmount";

/**
 * Where a top-up stands, by what the server has said of it:
 *
 * - `loading`: the team's payments are still being read.
 * - `unavailable`: the server takes no payments now.
 * - `choose`: nothing is open.
 * - `paying`: Stripe's page is open in the browser.
 * - `unconfirmed`: the reader is back from it and the server has no payment.
 * - `ended`: the last one ended unpaid.
 */
export type CreditTopUpStage =
    | "loading"
    | "unavailable"
    | "choose"
    | "paying"
    | "unconfirmed"
    | "ended";

export interface CreditTopUpProps {
    readonly stage: CreditTopUpStage;
    readonly choice: HappyAgentTopUpChoice;
    /** Stripe's page is being asked for. */
    readonly opening: boolean;
    /** The amount picked is the open top-up's: the action opens its page again. */
    readonly reopens: boolean;
    /** Stripe is in test mode: no real money moves. */
    readonly testMode: boolean;
    /** Why the last action did not go through. */
    readonly error?: string;
    onSelect(value: string): void;
    onCustomChange(value: string): void;
    /** Opens Stripe's page for the amount picked. */
    onSubmit(): void;
    /** Reads the team's payments again, where they were unavailable. */
    onRetry(): void;
}

/** The tallest the dialog gets: a typed amount refused, over a failed action in test mode. */
const ANCHOR_HEIGHT = 480;

function stageText(stage: CreditTopUpStage): string {
    const words = t().conversation.creditTopUp;
    switch (stage) {
        case "loading":
        case "choose":
            return t().settingsAccess.payments.addCreditDescription;
        case "unavailable":
            return words.unavailable;
        case "paying":
            return words.paying;
        case "unconfirmed":
            return words.unconfirmed;
        case "ended":
            return words.ended;
    }
}

/**
 * CreditTopUpDialog — buying credit from a conversation whose turn failed for
 * want of it. Stripe's own page takes the payment, with or without a card on
 * file; this picks the amount, says what the server knows of the payment, and
 * never says credit was added. Its owner takes it away once the server has.
 */
export function CreditTopUpDialog(props: CreditTopUpProps & { onClose(): void }) {
    const words = t().conversation.creditTopUp;
    const unavailable = props.stage === "unavailable";
    const paying = props.stage === "paying";
    const blocked = props.stage === "loading" || props.choice.invalid !== undefined;
    const submit = () => {
        if (!blocked && !props.opening) props.onSubmit();
    };
    return (
        <ModalOverlay onEscape={props.onClose}>
            <Modal
                anchorHeight={ANCHOR_HEIGHT}
                data-testid="credit-top-up"
                footer={
                    unavailable ? (
                        <Button
                            className="happy-credit-top-up__act"
                            onClick={props.onRetry}
                            variant="primary"
                        >
                            {t().common.action.tryAgain}
                        </Button>
                    ) : (
                        <Button
                            className="happy-credit-top-up__act"
                            disabled={blocked}
                            loading={props.opening || props.stage === "loading"}
                            onClick={submit}
                            trailingIcon="open-external"
                            variant="primary"
                        >
                            {props.reopens
                                ? words.openAgain
                                : t().settingsAccess.payments.addCredit}
                        </Button>
                    )
                }
                frame="anchored"
                onClose={props.onClose}
                size="medium"
                title={t().settingsAccess.payments.addCredit}
            >
                <div className="happy-credit-top-up" data-stage={props.stage}>
                    {props.testMode ? (
                        <Banner title={t().settingsAccess.payments.testModeTitle} tone="info">
                            {t().settingsAccess.payments.testModeBody}
                        </Banner>
                    ) : null}
                    <p className="happy-credit-top-up__copy" role="status">
                        {stageText(props.stage)}
                    </p>
                    {unavailable ? null : (
                        <div className="happy-credit-top-up__amount">
                            <HappyAgentTopUpAmount
                                choice={props.choice}
                                disabled={paying || props.opening || props.stage === "loading"}
                                onCustomChange={props.onCustomChange}
                                onSelect={props.onSelect}
                                onSubmit={submit}
                            />
                        </div>
                    )}
                    {props.error ? (
                        <Banner title={t().common.state.failed} tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
