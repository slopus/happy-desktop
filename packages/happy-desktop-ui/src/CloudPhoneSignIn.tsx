import type { ReactNode } from "react";
import { Box } from "./Box";
import { Button } from "./Button";
import { MobileDirectEmoji } from "./MobileDirectConnection";
import { MobileLinkCodes } from "./MobileLinkCodes";
import {
    PairingCodePlaceholder,
    PairingExpiry,
    PairingResult,
    type PairingResultTone,
} from "./MobilePairingParts";
import { QRCode } from "./QRCode";
import { SetupDrift } from "./SetupDrift";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import { Spinner } from "./Spinner";
import type { ThemeMode } from "./ThemeScope";
import { WindowSheetHold } from "./WindowSheetHold";

/** Where signing this computer in from a phone stands. */
export type CloudPhoneSignInState =
    /** The code is being made. */
    | { readonly kind: "making" }
    /**
     * The code is on screen: what it carries, drawn and never read, when it
     * stops working, and the four emoji the phone shows once it scans, in
     * order, for the person to compare there.
     */
    | {
          readonly kind: "code";
          readonly link: string;
          readonly expiresAt: number;
          readonly now: number;
          readonly emoji: readonly string[];
      }
    /** Nobody used the code in time. */
    | { readonly kind: "expired" }
    /** The code could not be made, or what the phone approved could not be used. */
    | { readonly kind: "failed"; readonly message: string }
    /** A phone approved: the server this computer is signed in to, and who approved it. */
    | {
          readonly kind: "signedIn";
          readonly serverName: string;
          readonly accountLabel: string;
          /** The server is being opened. */
          readonly continuing?: boolean;
          /** Why opening the server did not work; Try again opens it again. */
          readonly problem?: string;
      };

export interface CloudPhoneSignInProps {
    readonly appearance: ThemeMode;
    readonly state: CloudPhoneSignInState;
    /** Pinned bottom-right, the way the rest of setup carries it. */
    readonly help?: ReactNode;
    /** Stops the code and leaves, back to where the page was opened from. */
    onCancel(): void;
    /** A new code, after one expired or failed. */
    onRetry(): void;
    /** Into the server the phone signed this computer in to. */
    onContinue(): void;
}

/** The code's edge where a stylesheet does not set one; setup's stylesheet does. */
const CODE_SIZE = 184;
/** What drifts beside the code: the Cloud, its privacy, and its company. */
const SIGN_IN_DRIFT = [
    "cloud-variation",
    "closed-lock",
    "sparkles",
    "robot",
    "owl",
    "cherry-blossom",
] as const;

/** What stands in the code's place once there is no code: how it ended, and the one way on. */
function Ended(props: {
    readonly detail: string;
    readonly icon: "close-circle" | "time-outline";
    readonly title: string;
    readonly tone: PairingResultTone;
    readonly actionLabel: string;
    onAction(): void;
}) {
    return (
        <PairingResult
            detail={props.detail}
            icon={props.icon}
            title={props.title}
            tone={props.tone}
        >
            <Button
                data-testid="cloud-phone-sign-in-retry"
                onClick={props.onAction}
                size="small"
                variant="secondary"
            >
                {props.actionLabel}
            </Button>
        </PairingResult>
    );
}

function code(props: CloudPhoneSignInProps): ReactNode {
    const { state } = props;
    switch (state.kind) {
        case "making":
            return <PairingCodePlaceholder size={CODE_SIZE} />;
        case "code":
            return (
                <Box
                    className="happy-mobile-pairing__code"
                    data-happy-desktop-ui="cloud-phone-sign-in-code"
                >
                    <QRCode
                        data={state.link}
                        data-testid="cloud-phone-sign-in-qr"
                        label="Sign-in code for your phone"
                        size={CODE_SIZE}
                    />
                    <Box className="happy-mobile-pairing__code-footer">
                        <PairingExpiry expiresAt={state.expiresAt} now={state.now} />
                    </Box>
                    <Box
                        className="happy-cloud-phone-sign-in__emoji"
                        data-happy-desktop-ui="cloud-phone-sign-in-emoji"
                    >
                        <span className="happy-cloud-phone-sign-in__emoji-label">
                            Your phone will show these emoji. Confirm there only if they match.
                        </span>
                        <MobileDirectEmoji emoji={state.emoji} size={48} />
                    </Box>
                </Box>
            );
        case "expired":
            return (
                <Ended
                    actionLabel="Show a new code"
                    detail="Nobody used it in time."
                    icon="time-outline"
                    onAction={props.onRetry}
                    title="This code expired"
                    tone="neutral"
                />
            );
        case "failed":
            return (
                <Ended
                    actionLabel="Try again"
                    detail={state.message}
                    icon="close-circle"
                    onAction={props.onRetry}
                    title="Signing in didn’t work"
                    tone="danger"
                />
            );
        case "signedIn":
            // No page of its own: the code's room waits while the server
            // opens, and says so only if it could not.
            return state.problem === undefined ? (
                <Box className="happy-mobile-pairing__result">
                    <Spinner size={16} />
                </Box>
            ) : (
                <Ended
                    actionLabel="Try again"
                    detail={state.problem}
                    icon="close-circle"
                    onAction={props.onContinue}
                    title="Happy couldn’t open Happy Cloud"
                    tone="danger"
                />
            );
    }
}

/**
 * C-397 CloudPhoneSignIn — resuming a Happy Cloud setup begun on a phone:
 * the phone, already signed in, signs this computer in. One `SetupPage` on
 * the onboarding sky with one code in one fixed room (`MobileLinkCodes`), and
 * under it the four emoji the phone shows once it scans, for the person to
 * compare there. The phone confirms; nothing is approved here. Everything the
 * sign-in goes through happens in the code's place: on its way, on screen
 * with its countdown, expired, failed. Signed in, the room waits while the
 * server opens, and only a server that could not be opened says so there.
 *
 * Props only: the code is opaque, and whoever makes it owns what it carries.
 */
export function cloudPhoneSignInPage(props: CloudPhoneSignInProps): SetupPageProps {
    const { state } = props;
    const signedIn = state.kind === "signedIn";
    return {
        backdrop: { appearance: props.appearance, kind: "sky" },
        ...(props.help ? { help: props.help } : {}),
        ...(signedIn && state.problem === undefined
            ? {}
            : { secondary: { label: "Cancel", onSelect: props.onCancel } }),
        children: signedIn ? (
            <MobileLinkCodes code={null} result={code(props)} />
        ) : (
            <MobileLinkCodes
                code={code(props)}
                detail="Open Scan QR code in Happy on your phone."
                title="Scan with the Happy app"
            />
        ),
        className: "happy-desktop-mobile-setup happy-desktop-mobile-setup--codes",
        ...(signedIn ? {} : { copy: "Your phone signs this computer in. Nothing to type here." }),
        "data-testid": "cloud-phone-sign-in",
        decoration: <SetupDrift scenes={SIGN_IN_DRIFT} />,
        placement: "centered",
        title: signedIn ? "Happy Cloud" : "Sign in with your phone",
        // Signing in replaces only what stands in the code's room, not the page.
        transitionKey: "cloud-phone-sign-in",
    };
}

export interface CloudPhoneSignInScreenProps extends Omit<CloudPhoneSignInProps, "state"> {
    readonly view: CloudPhoneSignInState;
    /**
     * The screen stands over the app, as from the sidebar's "+": a close
     * button in the top-right corner, and Esc, return to the app.
     */
    onClose?(): void;
}

/**
 * C-397 CloudPhoneSignInScreen — the page full window, in the same window as
 * the Cloud's own screens (C-336). Over the app, from the sidebar's "+",
 * `onClose` adds the close button and Esc. While the screen is up whatever is
 * under it is inert.
 */
export function CloudPhoneSignInScreen(props: CloudPhoneSignInScreenProps) {
    const close = props.onClose;
    return (
        <div
            aria-label="Happy Cloud"
            aria-modal="true"
            className="happy-cloud-connect__window"
            data-appearance={props.appearance}
            data-backdrop="sky"
            data-happy-desktop-ui="cloud-phone-sign-in-screen"
            data-start=""
            ref={(element) => {
                if (!element || !close) return;
                const document = element.ownerDocument;
                const keyDown = (event: KeyboardEvent) => {
                    if (event.key !== "Escape" || event.defaultPrevented) return;
                    event.preventDefault();
                    close();
                };
                document.addEventListener("keydown", keyDown);
                return () => document.removeEventListener("keydown", keyDown);
            }}
            role="dialog"
        >
            <WindowSheetHold />
            <SetupPage
                {...cloudPhoneSignInPage({
                    appearance: props.appearance,
                    ...(props.help ? { help: props.help } : {}),
                    onCancel: props.onCancel,
                    onContinue: props.onContinue,
                    onRetry: props.onRetry,
                    state: props.view,
                })}
            />
            {close ? (
                <div className="happy-cloud-connect__corner">
                    <Button
                        aria-label="Close"
                        className="happy-cloud-connect__close"
                        data-testid="cloud-phone-sign-in-close"
                        icon="close"
                        iconOnly
                        onClick={close}
                        variant="ghost"
                    />
                </div>
            ) : null}
        </div>
    );
}
