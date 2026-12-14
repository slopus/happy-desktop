import type { ReactNode } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { MobileDirectEmoji } from "./MobileDirectConnection";
import { PairingCode, PairingCodePlaceholder, PairingResult } from "./MobilePairingParts";
import { Spinner } from "./Spinner";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** One page of signing a phone in: its title, the line under it, and what stands below. */
export interface CloudPhoneLinkPage {
    readonly title: string;
    readonly copy: string;
    readonly body: ReactNode;
}

/**
 * Signing a phone in to the server from the phone step: a code the phone
 * scans, then the four emoji both screens show and this computer's answer.
 */
export type CloudOnboardingPhoneSignIn =
    | { readonly kind: "making" }
    | {
          readonly kind: "code";
          readonly link: string;
          readonly expiresAt: number;
          readonly now: number;
      }
    /**
     * The phone confirms: the four emoji shown here for comparing there, and
     * Cancel, which stops the code. A phone whose Happy is too old to ask
     * never confirms, so the page says to update it and show a new code.
     */
    | {
          readonly kind: "claimed";
          readonly confirmation: "phone";
          readonly emoji: readonly string[];
          onCancel(): void;
      }
    /** A shell from before the phone confirmed: this computer answers. */
    | {
          readonly kind: "claimed";
          readonly confirmation?: undefined;
          readonly emoji: readonly string[];
          /** Emoji match was pressed and is on its way. */
          readonly approving?: boolean;
          /** Why the last Emoji match did not go through. */
          readonly problem?: string;
          onMatch(): void;
          onMismatch(): void;
      }
    /** Approved here; the phone is finishing. */
    | { readonly kind: "approved" }
    | { readonly kind: "redeemed" }
    | {
          readonly kind: "ended";
          readonly reason: "expired" | "cancelled" | "mismatch";
          onRetry(): void;
      }
    | { readonly kind: "failed"; readonly message: string; onRetry(): void };

/** The phone is signed in, in the stores' place. */
export function PhoneSignedIn() {
    return (
        <span className="happy-cloud-onboarding__done" data-size="large">
            <Icon name="check" size={18} />
            Signed in on your phone
        </span>
    );
}

/** Why a code is no longer any use, with a new one a press away. */
const PHONE_ENDED = {
    expired: { title: "This code expired", detail: "Nobody used it in time." },
    cancelled: { title: "Signing in was cancelled", detail: "The phone stopped it." },
    mismatch: {
        title: "Nothing was signed in",
        detail: "The emoji didn't match, so that phone gets no access.",
    },
} as const;

/**
 * The phone step while a phone signs in from here: one code, then the
 * server and the phone side by side over the four emoji, and two answers
 * that weigh the same. Nothing is focused or preferred: the person decides.
 */
export function cloudPhoneLinkPage(
    phone: CloudOnboardingPhoneSignIn,
    server: string,
): CloudPhoneLinkPage {
    const frame = (body: ReactNode, note?: ReactNode) => (
        <div
            className="happy-cloud-onboarding__phone"
            data-happy-desktop-ui="cloud-onboarding-phone"
            data-state={phone.kind}
        >
            {body}
            {note}
        </div>
    );
    switch (phone.kind) {
        case "making":
        case "code":
            return {
                title: "Get Happy on your phone",
                copy: `Scan with your phone's camera to sign in to ${server}. No password needed.`,
                body: frame(
                    phone.kind === "making" ? (
                        <PairingCodePlaceholder size={PHONE_CODE_SIZE} />
                    ) : (
                        <PairingCode
                            data={phone.link}
                            expiresAt={phone.expiresAt}
                            label="Sign-in code for your phone"
                            now={phone.now}
                            size={PHONE_CODE_SIZE}
                            testId="cloud-onboarding-phone-code"
                        />
                    ),
                    <span className="happy-cloud-onboarding__phone-private" role="note">
                        Keep this code private. Anyone who scans it can sign in to {server}.
                    </span>,
                ),
            };
        case "claimed":
            if (phone.confirmation === "phone")
                return {
                    title: "Confirm on your phone",
                    copy: "Check that your phone shows these four emoji, in this order, then confirm there. If they don't match, cancel.",
                    body: frame(
                        <>
                            <span className="happy-cloud-onboarding__phone-devices">
                                <span className="happy-cloud-onboarding__phone-device">
                                    <Ionicon name="server-outline" size={16} />
                                    {server}
                                </span>
                                <Ionicon name="arrow-forward" size={14} />
                                <span className="happy-cloud-onboarding__phone-device">
                                    <Ionicon name="phone-portrait-outline" size={16} />
                                    Phone
                                </span>
                            </span>
                            <MobileDirectEmoji emoji={phone.emoji} size={64} />
                            <span className="happy-cloud-onboarding__row-detail" role="status">
                                <Spinner size={14} />
                                Waiting for your phone…
                            </span>
                            <Button
                                data-testid="cloud-onboarding-phone-cancel"
                                onClick={phone.onCancel}
                                size="medium"
                                variant="ghost"
                            >
                                Cancel
                            </Button>
                            <span className="happy-cloud-onboarding__phone-private">
                                Phone not asking? Update Happy on it, then show a new code.
                            </span>
                        </>,
                    ),
                };
            return {
                title: "Do the emoji match?",
                copy: "Check all four on your own phone, in the same order. If they don't match, someone else scanned the code.",
                body: frame(
                    <>
                        <span className="happy-cloud-onboarding__phone-devices">
                            <span className="happy-cloud-onboarding__phone-device">
                                <Ionicon name="server-outline" size={16} />
                                {server}
                            </span>
                            <Ionicon name="arrow-forward" size={14} />
                            <span className="happy-cloud-onboarding__phone-device">
                                <Ionicon name="phone-portrait-outline" size={16} />
                                Phone
                            </span>
                        </span>
                        <MobileDirectEmoji emoji={phone.emoji} size={64} />
                        <span
                            aria-label="Do the emoji match your phone?"
                            className="happy-cloud-onboarding__phone-answers"
                            role="group"
                        >
                            <Button
                                className="happy-cloud-onboarding__phone-answer"
                                data-testid="cloud-onboarding-phone-mismatch"
                                disabled={phone.approving}
                                onClick={phone.onMismatch}
                                size="medium"
                                variant="secondary"
                            >
                                Don&apos;t match
                            </Button>
                            <Button
                                className="happy-cloud-onboarding__phone-answer"
                                data-testid="cloud-onboarding-phone-match"
                                disabled={phone.approving}
                                loading={phone.approving}
                                onClick={phone.onMatch}
                                size="medium"
                                variant="secondary"
                            >
                                Emoji match
                            </Button>
                        </span>
                        {phone.problem ? (
                            <span
                                className="happy-cloud-onboarding__row-detail"
                                data-tone="problem"
                                role="status"
                            >
                                {phone.problem}
                            </span>
                        ) : null}
                    </>,
                ),
            };
        case "approved":
            return {
                title: "Finishing on your phone",
                copy: `Your phone is signing in to ${server}.`,
                body: frame(
                    <span className="happy-cloud-onboarding__row-detail" role="status">
                        <Spinner size={14} />
                        Waiting for your phone…
                    </span>,
                ),
            };
        case "redeemed":
            return {
                title: "Your phone is connected",
                copy: "Notifications and your team's chats will follow you.",
                body: frame(<PhoneSignedIn />),
            };
        case "ended":
        case "failed": {
            const ended =
                phone.kind === "ended"
                    ? PHONE_ENDED[phone.reason]
                    : { title: "Signing in didn't work", detail: phone.message };
            return {
                title: "Get Happy on your phone",
                copy: `Scan with your phone's camera to sign in to ${server}. No password needed.`,
                body: frame(
                    <PairingResult
                        detail={ended.detail}
                        icon={phone.kind === "failed" ? "close-circle" : "time-outline"}
                        title={ended.title}
                        tone={phone.kind === "failed" ? "danger" : "neutral"}
                    >
                        <Button
                            data-testid="cloud-onboarding-phone-retry"
                            onClick={phone.onRetry}
                            size="small"
                            variant="secondary"
                        >
                            Show a new code
                        </Button>
                    </PairingResult>,
                ),
            };
        }
    }
}

/** The phone code's edge; the stores' codes are 176. */
const PHONE_CODE_SIZE = 200;

/** Where to get the app, for the steps that sign a phone in by hand. */
export interface CloudPhoneStore {
    readonly label: string;
    readonly url: string;
}

/**
 * Signing a phone in by hand, where no code can do it from here: the steps on
 * the phone, and where to get the app. No store's code is drawn, so nothing
 * here reads as a sign-in code.
 */
export function cloudPhoneManualPage(
    server: string,
    stores: readonly CloudPhoneStore[],
    onExternalOpen?: (url: string) => void,
): CloudPhoneLinkPage {
    return {
        title: "Get Happy on your phone",
        copy: `Sign in on your phone with the same Happy Cloud account to use ${server} there.`,
        body: (
            <div
                className="happy-cloud-onboarding__phone"
                data-happy-desktop-ui="cloud-onboarding-mobile"
                data-state="manual"
            >
                <ol className="happy-cloud-onboarding__phone-steps">
                    <li>Install Happy on your phone.</li>
                    <li>Sign in to Happy Cloud with the account you use here.</li>
                    <li>Open {server}.</li>
                </ol>
                {stores.length > 0 && onExternalOpen ? (
                    <span className="happy-cloud-onboarding__phone-answers">
                        {stores.map((store) => (
                            <Button
                                key={store.label}
                                onClick={() => onExternalOpen(store.url)}
                                size="small"
                                variant="ghost"
                            >
                                {store.label}
                            </Button>
                        ))}
                    </span>
                ) : null}
            </div>
        ),
    };
}
