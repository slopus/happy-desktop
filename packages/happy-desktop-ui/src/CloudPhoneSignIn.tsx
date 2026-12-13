import type { ReactNode } from "react";
import { Box } from "./Box";
import { Button } from "./Button";
import { CloudIntroScreen } from "./CloudConnectScreen";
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
    /** The code is on screen: what it carries, drawn and never read, and when it stops working. */
    | {
          readonly kind: "code";
          readonly link: string;
          readonly expiresAt: number;
          readonly now: number;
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
          /** Continue was pressed and the server is being opened. */
          readonly continuing?: boolean;
          /** Why opening the server did not work; Continue tries again. */
          readonly problem?: string;
      };

export interface CloudPhoneSignInProps {
    readonly appearance: ThemeMode;
    readonly state: CloudPhoneSignInState;
    /** Pinned bottom-right, the way the rest of setup carries it. */
    readonly help?: ReactNode;
    /** Back to Happy Cloud's introduction and its two ways to sign in, which this page follows. */
    onBack(): void;
    /** Signing in on this computer instead, with no phone. */
    onDesktopOnly(): void;
    /** A new code, after one expired or failed. */
    onRetry(): void;
    /** Into the server the phone signed this computer in to. */
    onContinue(): void;
}

/** The code's edge where a stylesheet does not set one; setup's stylesheet does. */
const CODE_SIZE = 224;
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
                        mark="link"
                        size={CODE_SIZE}
                    />
                    <Box className="happy-mobile-pairing__code-footer">
                        <PairingExpiry expiresAt={state.expiresAt} now={state.now} />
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
                // In the result's own place, centred in the room as a result is.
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
 * C-397 CloudPhoneSignIn — signing this computer in to Happy Cloud from a
 * phone that is already signed in, as the props of one `SetupPage` on the
 * onboarding sky. It follows Show QR code on Happy Cloud's introduction
 * (`CloudIntroScreen`), so it explains nothing about Happy Cloud again: only
 * how to sign in.
 *
 * One code stands in one fixed room (`MobileLinkCodes`), and everything the
 * sign-in goes through happens in the code's own place: on its way, on screen
 * with its countdown, expired, failed. Approved, there is no page of its
 * own and nothing left to scan: the room waits while the server opens, and
 * only a server that could not be opened says so there, with Try again, and
 * Back to leave. Until a phone approves the
 * way to sign in on this computer instead stays under the code, and Back
 * returns to the introduction and its two ways.
 *
 * Props only: the code is opaque, and whoever makes it owns what it carries.
 */
export function cloudPhoneSignInPage(props: CloudPhoneSignInProps): SetupPageProps {
    const { state } = props;
    const signedIn = state.kind === "signedIn";
    return {
        backdrop: { appearance: props.appearance, kind: "sky" },
        ...(props.help ? { help: props.help } : {}),
        // Signed in, only on: Back is offered again once the server could
        // not be opened, as the way to leave without opening it.
        ...(signedIn
            ? state.problem === undefined
                ? {}
                : { back: { label: "Back", onSelect: props.onBack } }
            : {
                  back: { label: "Back", onSelect: props.onBack },
                  secondary: {
                      label: "Sign in on this computer instead",
                      onSelect: props.onDesktopOnly,
                  },
              }),
        // Signed in, nothing is left to scan: the room holds only the server
        // opening, or why it did not.
        children: signedIn ? (
            <MobileLinkCodes code={null} result={code(props)} />
        ) : (
            <MobileLinkCodes
                code={code(props)}
                detail="Then approve this computer there."
                title="Scan with your phone"
            />
        ),
        className: "happy-desktop-mobile-setup happy-desktop-mobile-setup--codes",
        ...(signedIn ? {} : { copy: "Your phone signs this computer in. Nothing to type here." }),
        "data-testid": "cloud-phone-sign-in",
        decoration: <SetupDrift scenes={SIGN_IN_DRIFT} />,
        placement: "centered",
        title: signedIn ? "Happy Cloud" : "Sign in with your phone",
        // Approval replaces only what stands in the code's room, not the page.
        transitionKey: "cloud-phone-sign-in",
    };
}

export interface CloudPhoneSignInScreenProps {
    readonly appearance: ThemeMode;
    /**
     * Happy Cloud's introduction with the two ways to sign in, which comes
     * first and makes no code, or where the phone's sign-in stands.
     */
    readonly view: { readonly kind: "intro" } | CloudPhoneSignInState;
    /** Pinned bottom-right on the code's page, the way the rest of setup carries it. */
    readonly help?: ReactNode;
    /**
     * Another screen stands over this one, such as signing in on this computer
     * instead: the page keeps its place under it and leaves Esc and closing
     * to that screen, which holds everything under it out of reach.
     */
    readonly covered?: boolean;
    /** From the code's page to the introduction; from the introduction, out. */
    onBack(): void;
    /** Show QR code on the introduction: on to the code, which is made only then. */
    onCodeShow(): void;
    /**
     * Signing in on this computer, with no phone: from the introduction, or
     * instead of the code from its page.
     */
    onDesktopOnly(): void;
    /** A new code, after one expired or failed. */
    onRetry(): void;
    /** Into the server the phone signed this computer in to. */
    onContinue(): void;
    /**
     * The screen stands over the app, as from the sidebar's "+": a close
     * button in the top-right corner, and Esc, return to the app from every
     * step. Absent where there is no app behind it, as on the start page.
     */
    onClose?(): void;
}

/**
 * C-397 CloudPhoneSignInScreen — signing in to Happy Cloud from a phone, full
 * window: Happy Cloud's introduction over the two ways to sign in, the
 * phone's code or this computer, then the code's page once asked for, in the same
 * window as the Cloud's own screens (C-336) and dissolving in as they do in
 * a page's place. It is one screen for both ways in: in the start page's
 * place, and over the app from the sidebar's "+", where `onClose` adds the
 * close button and Esc. Nothing under it unmounts; while the screen is up it
 * is inert, so Tab and Esc stay with the screen, and focus returns there
 * once it is gone.
 */
export function CloudPhoneSignInScreen(props: CloudPhoneSignInScreenProps) {
    const { view } = props;
    const close = props.covered ? undefined : props.onClose;
    return (
        <div
            aria-label="Happy Cloud"
            aria-modal="true"
            className="happy-cloud-connect__window"
            data-appearance={props.appearance}
            data-backdrop="sky"
            data-happy-desktop-ui="cloud-phone-sign-in-screen"
            data-start=""
            // Esc leaves from every step, wherever focus is: the code's page
            // has nothing focused to hear the key.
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
            {view.kind === "intro" ? (
                <CloudIntroScreen
                    appearance={props.appearance}
                    onBack={props.onBack}
                    onCodeShow={props.onCodeShow}
                    onDesktopOnly={props.onDesktopOnly}
                />
            ) : (
                <SetupPage
                    {...cloudPhoneSignInPage({
                        appearance: props.appearance,
                        ...(props.help ? { help: props.help } : {}),
                        onBack: props.onBack,
                        onContinue: props.onContinue,
                        onDesktopOnly: props.onDesktopOnly,
                        onRetry: props.onRetry,
                        state: view,
                    })}
                />
            )}
            {props.onClose ? (
                <div className="happy-cloud-connect__corner">
                    <Button
                        aria-label="Close"
                        className="happy-cloud-connect__close"
                        data-testid="cloud-phone-sign-in-close"
                        icon="close"
                        iconOnly
                        onClick={props.onClose}
                        variant="ghost"
                    />
                </div>
            ) : null}
        </div>
    );
}
