import { t } from "happy-desktop-i18n";
import { useId } from "react";
import { Button } from "./Button";
import { mobilePairingSteps } from "./DesktopMobileSetup";
import { MobileDirectEmoji } from "./MobileDirectConnection";
import { MobileLinkCodes } from "./MobileLinkCodes";
import {
    PairingActions,
    PairingCode,
    PairingCodePlaceholder,
    PairingResult,
} from "./MobilePairingParts";
import { Spinner } from "./Spinner";

/**
 * Signing a phone in to the server from the phone step: a code Happy on the
 * phone scans, then the four emoji both screens show and this computer's
 * answer. Nothing is signed in until this computer says they match.
 */
export type CloudOnboardingPhoneSignIn =
    /** No code yet: the download code stands, with a press away the sign-in's. */
    | { readonly kind: "offered"; onShow(): void }
    | { readonly kind: "making" }
    | {
          readonly kind: "code";
          readonly link: string;
          readonly expiresAt: number;
          readonly now: number;
      }
    | {
          readonly kind: "claimed";
          readonly emoji: readonly string[];
          /** Match was pressed and is on its way. */
          readonly approving?: boolean;
          /** Why the last Match did not go through. */
          readonly problem?: string;
          onMatch(): void;
          onMismatch(): void;
      }
    /** Approved here; the phone is finishing. */
    | { readonly kind: "approved" }
    | { readonly kind: "redeemed" }
    /** `expired`: nobody used the code in time. `cancelled`: stopped here or on the phone. */
    | { readonly kind: "ended"; readonly reason: "expired" | "cancelled"; onRetry(): void }
    | { readonly kind: "failed"; readonly message: string; onRetry(): void };

const CODE_SIZE = 224;

/** The code and how far it got, in MobileLinkCodes' fixed room, so nothing moves between them. */
export function CloudOnboardingPhoneSignInCode(props: {
    readonly phone: Exclude<CloudOnboardingPhoneSignIn, { readonly kind: "offered" }>;
}) {
    const { phone } = props;
    const cloud = t().onboarding.cloudOnboarding;
    const words = t().onboarding.mobileDirect;
    switch (phone.kind) {
        case "making":
        case "code":
            return (
                <MobileLinkCodes
                    code={
                        phone.kind === "making" ? (
                            <PairingCodePlaceholder size={CODE_SIZE} />
                        ) : (
                            <PairingCode
                                data={phone.link}
                                expiresAt={phone.expiresAt}
                                label={t().onboarding.mobileLinkCodes.scanWithAppLabel}
                                mark="happy"
                                now={phone.now}
                                size={CODE_SIZE}
                                testId="cloud-onboarding-phone-code"
                            />
                        )
                    }
                    steps={mobilePairingSteps()}
                    title={t().onboarding.mobileLinkCodes.scanWithAppLabel}
                />
            );
        case "claimed":
            return <MobileLinkCodes code={<PhoneEmoji {...phone} />} scanned />;
        case "approved":
            return (
                <MobileLinkCodes
                    code={<Spinner size={24} />}
                    title={t().onboarding.chatStepMore.waitingPhone}
                />
            );
        case "redeemed":
            return (
                <MobileLinkCodes
                    code={null}
                    result={
                        <PairingResult
                            detail={cloud.phoneConnectedCopy}
                            icon="checkmark-circle"
                            title={cloud.phoneConnectedTitle}
                            tone="success"
                        />
                    }
                />
            );
        case "ended":
        case "failed": {
            const [title, detail] =
                phone.kind === "failed"
                    ? [words.failedTitle, phone.message]
                    : phone.reason === "expired"
                      ? [words.expiredTitle, words.expiredDetail]
                      : [words.cancelledTitle, words.cancelledDetail];
            return (
                <MobileLinkCodes
                    code={null}
                    result={
                        <PairingResult
                            detail={detail}
                            icon={phone.kind === "failed" ? "close-circle" : "time-outline"}
                            title={title}
                            tone={phone.kind === "failed" ? "danger" : "neutral"}
                        >
                            <Button
                                data-testid="cloud-onboarding-phone-retry"
                                onClick={phone.onRetry}
                                size="small"
                                variant="secondary"
                            >
                                {words.showNewCode}
                            </Button>
                        </PairingResult>
                    }
                />
            );
        }
    }
}

/**
 * The question, the emoji and two answers that weigh the same. Neither is
 * focused: Enter must never let a phone in.
 */
function PhoneEmoji(props: Extract<CloudOnboardingPhoneSignIn, { readonly kind: "claimed" }>) {
    const words = t().onboarding.mobileDirect;
    const titleId = useId();
    return (
        <div
            aria-labelledby={titleId}
            className="happy-mobile-direct-pairing__verify"
            data-happy-desktop-ui="cloud-onboarding-phone-verify"
            role="group"
        >
            <div className="happy-mobile-direct-pairing__verify-top">
                <p className="happy-mobile-direct-pairing__instruction" id={titleId}>
                    {words.sameEmoji}
                </p>
                <MobileDirectEmoji emoji={props.emoji} size={64} />
                <PairingActions>
                    <Button
                        className="happy-mobile-direct-pairing__answer"
                        data-testid="cloud-onboarding-phone-mismatch"
                        disabled={props.approving}
                        onClick={props.onMismatch}
                        size="medium"
                        variant="secondary"
                    >
                        {words.noMatch}
                    </Button>
                    <Button
                        className="happy-mobile-direct-pairing__answer"
                        data-testid="cloud-onboarding-phone-match"
                        disabled={props.approving}
                        loading={props.approving}
                        onClick={props.onMatch}
                        size="medium"
                        variant="secondary"
                    >
                        {words.match}
                    </Button>
                </PairingActions>
            </div>
            {props.problem ? (
                <span className="happy-mobile-pairing__note-detail" role="status">
                    {props.problem}
                </span>
            ) : null}
        </div>
    );
}
