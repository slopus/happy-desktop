import { useState } from "react";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { CloudHandleField } from "./CloudHandleField";
import { CloudWaitlist } from "./CloudWaitlist";
import {
    CLOUD_ONBOARDING_CHANGE_LATER,
    CLOUD_ONBOARDING_PICTURE_SIDE,
    cloudOnboardingStepsBar,
    type CloudOnboardingStep,
} from "./CloudOnboardingScreen";
import { OnboardingMore } from "./OnboardingHelp";
import { MobileDirectEmoji } from "./MobileDirectConnection";
import { PicturePicker, type PictureChoice } from "./PicturePicker";
import { QRCode } from "./QRCode";
import { SetupDrift } from "./SetupDrift";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import { Spinner } from "./Spinner";
import { TextField } from "./TextField";
import type { ThemeMode } from "./ThemeScope";
import { thumbhashDataUrl } from "./thumbhashDataUrl";
import type { WelcomeSlide } from "./WelcomeDeck";
import { WelcomeScreen } from "./WelcomeScreen";
import { Ionicon } from "./vectorIcons/VectorIcon";
import { WindowOverlayHostContext } from "./WindowOverlay";
import { WindowSheetHold } from "./WindowSheetHold";

/** One Happy Cloud server the person belongs to. */
export interface CloudConnectServer {
    readonly id: string;
    /** The server's own name for itself: the row's title. */
    readonly displayName: string;
    /** The server's handle, shown under its title as `@name`. */
    readonly name: string;
    /**
     * The server's picture. The ThumbHash is painted at once and the bytes
     * over it once `url` is known. Absent: the generated initials tile.
     */
    readonly image?: { readonly thumbhash: string; readonly url?: string };
    /** Already in this app: its row opens it rather than joining. */
    readonly inApp?: true;
}

/** What the accounts service said about a new server's name. */
export type CloudConnectAvailability =
    | "idle"
    | "checking"
    | "available"
    | "taken"
    | "reserved"
    | "invalid"
    /** The accounts service could not be asked. */
    | "unreachable";

/** The Happy Cloud account signed in, as far as this window knows it. */
export interface CloudConnectAccount {
    readonly email: string;
    readonly name?: string;
}

/** A way to sign in to Happy Cloud from the welcome. */
export type CloudConnectSignInMethod = "apple" | "google" | "github" | "email";

/**
 * The last sign-in on this device: the account's email and the way it was
 * made, so the welcome can mark that way "Last used" and fill in the address.
 * The next sign-in replaces it. A label only; the session is never kept with it.
 */
export interface CloudConnectRemembered {
    readonly email?: string;
    readonly method?: CloudConnectSignInMethod;
}

export type CloudConnectView = (
    | {
          readonly kind: "welcome";
          /** The shell can sign in by a code sent to the person's email: offered under the deck. */
          readonly emailSignIn?: true;
          /** The last sign-in on this device. */
          readonly remembered?: CloudConnectRemembered;
          /**
           * Test-account sign-in, revealed by pressing the logo ten times
           * in a row. Absent, nothing of it is drawn or announced.
           */
          readonly testSignIn?: {
              readonly login: string;
              readonly password: string;
              readonly busy?: boolean;
              readonly error?: string;
          };
          /**
           * Signing in from a phone is offered: under the ways to sign in, an
           * "or" and Continue mobile onboarding. Absent, only the ways show.
           */
          readonly deviceSignIn?: true;
      }
    /**
     * Signing this computer in from a phone: the code it scans, with the four
     * emoji it shows too. Absent `code` while the code is on its way.
     */
    | {
          readonly kind: "deviceCode";
          readonly code?: { readonly link: string; readonly emoji: readonly string[] };
      }
    /** A phone scanned the code: the person confirms there. */
    | { readonly kind: "deviceClaimed"; readonly emoji: readonly string[] }
    /** The phone approved: whether to sign in as its account, to its server. */
    | {
          readonly kind: "deviceConfirm";
          readonly accountLabel: string;
          readonly serverName: string;
          /** Sign in was pressed: signing in, then into the server. */
          readonly busy?: true;
      }
    /**
     * The code ran out, the phone cancelled, or signing in from the phone did
     * not go through: a fresh code.
     */
    | {
          readonly kind: "deviceEnded";
          readonly reason: "expired" | "cancelled" | "failed";
          readonly message?: string;
      }
    /** The account sign-in is open in the browser. */
    | { readonly kind: "signingIn" }
    /** Signing in without the browser: the email a code goes to. */
    | {
          readonly kind: "email";
          readonly email: string;
          readonly busy?: boolean;
          readonly error?: string;
          /** Seconds until Happy Cloud takes another try, after too many. */
          readonly wait?: number;
      }
    /** The code Happy Cloud emailed, typed in to finish signing in. */
    | {
          readonly kind: "emailCode";
          readonly email: string;
          readonly code: string;
          readonly busy?: boolean;
          /** A fresh code is being asked for. */
          readonly resending?: boolean;
          /** A fresh code was just sent. */
          readonly resent?: true;
          /** Seconds until Resend is offered again; 0 once it is. */
          readonly resendIn: number;
          readonly error?: string;
          /** Seconds until Happy Cloud takes another try, after too many. */
          readonly wait?: number;
      }
    | {
          readonly kind: "servers";
          readonly servers:
              | { readonly status: "loading" }
              | { readonly status: "ready"; readonly servers: readonly CloudConnectServer[] }
              | { readonly status: "error"; readonly message: string };
          /**
           * The server being connected, by ID: its row's button is busy, and
           * Back leaves it for the list as it was. One at a time.
           */
          readonly joining?: string;
          /**
           * Who is signed in, as the same answer that listed the servers
           * said; absent, the page does not say.
           */
          readonly account?: CloudConnectAccount;
      }
    | {
          readonly kind: "create";
          readonly name: string;
          /**
           * Picked at random when the step opened and kept while it is open,
           * whatever is typed: the placeholder the new server is given as its
           * picture unless another is chosen.
           */
          readonly placeholderSeed: string;
          readonly availability: CloudConnectAvailability;
          /**
           * The account already has servers, and Back lists them. Otherwise this
           * is its first, opened straight after signing in, and Back signs the
           * account out for the welcome.
           */
          readonly back: boolean;
          /**
           * The name was sent, and the server it made is being connected.
           * Back still works: the name is the person's again, or, once the
           * server exists, the account's servers show with it among them.
           */
          readonly busy?: boolean;
          readonly error?: string;
          /**
           * An account whose new servers start on the waitlist reserves the
           * server's handle and joins it instead: "Reserve server handle", without the
           * picture or the setup's bar. `email` is where its turn is told.
           * Joined, Back goes to the account's servers, which now list it.
           */
          readonly waitlist?: {
              readonly email?: string;
              readonly joined?: true;
          };
      }
    /** Signing in to the chosen server; once in, the screen is gone. */
    | { readonly kind: "connecting"; readonly server: CloudConnectServer }
    /**
     * The server the person chose will not let its member in: it is
     * suspended. Back leaves it, for the account's servers where there are
     * any.
     */
    | { readonly kind: "banned" }
    /** Signing in, or connecting to the chosen server, did not go through: Try again, or Back. */
    | { readonly kind: "failed"; readonly message: string }
) & {
    /**
     * Opened from a page on the same sky, the start page or the first step of
     * a server's setup: it takes that page's place where it stands instead of
     * rising over it, Back on its first screen returns to it, and there is no
     * close button.
     */
    readonly start?: true;
};

export interface CloudConnectScreenProps {
    readonly appearance: ThemeMode;
    readonly view: CloudConnectView;
    /**
     * The picture a new server is given on the create step, held on this
     * device until the server exists. Absent, the step asks only for a name.
     */
    readonly picture?: PictureChoice;
    /**
     * The bar the create step wears as step 0 of the server's setup: its own
     * step first, then the steps a new server is expected to ask. The caller
     * lists them; the create step is the one with the ID `server`.
     */
    readonly createSteps?: readonly CloudOnboardingStep[];
    /**
     * Setting Happy up on this computer, which a joined reservation offers
     * meanwhile. Absent while there is already something to work in.
     */
    readonly local?: { onOpen(): void };
    /** Opens a link from "Ask a question" in the browser. */
    onExternalOpen?(url: string): void;
    /** The close button, Esc, and Cancel: back to the app. */
    onClose(): void;
    /** Try again after a failure. */
    onContinue(): void;
    /** The welcome's Sign in with Apple or GitHub, in the browser. */
    onSignIn(method: Exclude<CloudConnectSignInMethod, "email">): void;
    /** A server row's Join, or its Open for a server already in this app. */
    onServerPick(id: string): void;
    /** Try again, when the account's servers could not be read. */
    onServersRetry(): void;
    onCreateOpen(): void;
    /**
     * From create back to the servers (create for an account's first server
     * has none behind it: its Back signs the account out for the welcome);
     * from a server being connected, its reservation, or one that is
     * suspended, back to the servers; from the servers, as "Use another
     * account", back to the welcome, signed out; from the code back to the
     * email; and from the email, signing in or a failure back to the welcome.
     */
    onBack(): void;
    onCreateNameChange(name: string): void;
    onCreate(): void;
    onLogoPress(): void;
    onTestLoginChange(login: string): void;
    onTestPasswordChange(password: string): void;
    onTestSignIn(): void;
    /** The welcome's Continue mobile onboarding: a code a signed-in phone scans. */
    onDeviceSignInOpen?(): void;
    /** Sign in, as the account the phone approved. */
    onDeviceSignInConfirm?(): void;
    /** A fresh code, after one ran out or failed. */
    onDeviceCodeRenew?(): void;
    /** The welcome's Continue with email. */
    onEmailOpen(): void;
    onEmailChange(email: string): void;
    /** Sends a code to the email typed in. */
    onEmailCodeSend(): void;
    onEmailCodeChange(code: string): void;
    /** Signs in with the code typed in. */
    onEmailCodeVerify(): void;
    onEmailCodeResend(): void;
    /** From the code back to the email, to send the code somewhere else. */
    onEmailChangeOpen(): void;
}

/** `m:ss`, the way a countdown reads. */
function countdown(seconds: number): string {
    return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
}

/** A refusal, with how long is left to wait when Happy Cloud asked for that. */
function emailHint(error: string | undefined, wait: number | undefined): string | undefined {
    if (error === undefined) return undefined;
    return wait ? `${error} Try again in ${countdown(wait)}.` : error;
}

function availabilityHint(
    availability: CloudConnectAvailability,
    name: string,
): string | undefined {
    switch (availability) {
        case "idle":
            return undefined;
        case "checking":
            return "Checking…";
        case "available":
            return `@${name} is available`;
        case "taken":
            return `@${name} is taken.`;
        case "reserved":
            return `@${name} is reserved.`;
        case "invalid":
            return "3–32 lowercase letters, digits or dashes, not starting or ending with a dash.";
        case "unreachable":
            return `Couldn’t check @${name}. Check your connection.`;
    }
}

function CloudConnectServerImage(props: {
    readonly server: CloudConnectServer;
    readonly size: 44 | 72;
}) {
    const { image } = props.server;
    if (!image)
        return (
            <Avatar
                initials={props.server.displayName.slice(0, 1).toUpperCase()}
                // The same placeholder the server wears in the rail.
                placeholderSeed={props.server.name}
                size="lg"
                style={{
                    width: props.size,
                    height: props.size,
                    borderRadius: props.size === 72 ? 18 : 10,
                }}
                type="agent"
            />
        );
    const placeholder = thumbhashDataUrl(image.thumbhash);
    return (
        <img
            alt=""
            className="happy-cloud-connect__image"
            data-size={props.size}
            draggable={false}
            src={image.url}
            style={placeholder ? { backgroundImage: `url(${placeholder})` } : undefined}
        />
    );
}

/** The welcome's ways to sign in, in the order the accounts service's own page lists them. */
const SIGN_IN_WAYS = [
    { method: "apple", label: "Sign in with Apple", mark: "logo-apple" },
    { method: "google", label: "Continue with Google", mark: "logo-google" },
    { method: "github", label: "Sign in with GitHub", mark: "logo-github" },
    { method: "email", label: "Continue with email", mark: "mail-outline" },
] as const;

/**
 * The welcome's ways to sign in, the accounts service's own sign-in page's,
 * as the phones draw them: one pill each, as wide as each other, every mark
 * in one column. The way the last sign-in was made wears "Last used" on its
 * top edge; the badge hangs over the pill's edge, so it moves nothing.
 */
function CloudSignInWays(props: {
    readonly autoFocus: boolean;
    readonly disabled?: boolean;
    /** Email sign-in is offered. */
    readonly email?: true;
    readonly remembered?: CloudConnectRemembered;
    onSignIn(method: Exclude<CloudConnectSignInMethod, "email">): void;
    onEmailOpen(): void;
}) {
    const remembered = props.remembered;
    return (
        <>
            {SIGN_IN_WAYS.map((way, index) => {
                if (way.method === "email" && !props.email) return null;
                const lastUsed = remembered?.method === way.method;
                return (
                    <div className="happy-cloud-connect__way" key={way.method}>
                        <Button
                            aria-description={lastUsed ? "Last used" : undefined}
                            // eslint-disable-next-line jsx-a11y/no-autofocus -- the welcome asks one thing: how to sign in
                            autoFocus={props.autoFocus && index === 0}
                            className="happy-cloud-connect__way-button"
                            data-method={way.method}
                            disabled={props.disabled}
                            onClick={() =>
                                way.method === "email"
                                    ? props.onEmailOpen()
                                    : props.onSignIn(way.method)
                            }
                            size="large"
                            variant="secondary"
                        >
                            <span aria-hidden="true" className="happy-cloud-connect__way-mark">
                                <Ionicon name={way.mark} size={18} />
                            </span>
                            {way.label}
                        </Button>
                        {lastUsed ? (
                            <span aria-hidden="true" className="happy-cloud-connect__last-used">
                                Last used
                            </span>
                        ) : null}
                    </div>
                );
            })}
        </>
    );
}

/**
 * Under the ways to sign in, where the shell can sign in from a phone: a
 * centred "or", then Continue mobile onboarding on a drifting rainbow, which
 * shows the code a signed-in phone scans.
 */
function CloudDeviceSignInWay(props: { readonly disabled?: boolean; onOpen?(): void }) {
    return (
        <>
            <div
                aria-hidden="true"
                className="happy-cloud-connect__or"
                data-happy-desktop-ui="cloud-connect-or"
            >
                or
            </div>
            <div className="happy-cloud-connect__way">
                <Button
                    className="happy-cloud-connect__mobile"
                    data-happy-desktop-ui="cloud-connect-mobile"
                    data-method="device"
                    disabled={props.disabled || !props.onOpen}
                    onClick={props.onOpen}
                    size="large"
                    variant="secondary"
                >
                    Continue mobile onboarding
                </Button>
            </div>
        </>
    );
}

/** The QR code's side, its own box reserved from the first frame. */
const DEVICE_CODE_SIZE = 240;

/**
 * The code a signed-in phone scans, alone. Its place is held while the code
 * is on its way; once a phone claims it, the emoji take that same place.
 */
function CloudDeviceCode(props: {
    readonly code?: { readonly link: string; readonly emoji: readonly string[] };
}) {
    return (
        <div
            className="happy-cloud-connect__device"
            data-happy-desktop-ui="cloud-connect-device-code"
        >
            {props.code ? (
                <QRCode
                    className="happy-cloud-connect__device-qr"
                    data={props.code.link}
                    data-testid="cloud-connect-device-qr"
                    label="Sign-in code for this computer"
                    mark="happy"
                    size={DEVICE_CODE_SIZE}
                />
            ) : (
                <span
                    aria-label="Getting a code…"
                    className="happy-cloud-connect__device-qr happy-cloud-connect__device-placeholder"
                    role="status"
                    style={{ width: DEVICE_CODE_SIZE, height: DEVICE_CODE_SIZE }}
                >
                    <Spinner size={16} />
                </span>
            )}
        </div>
    );
}

/**
 * The request's four emoji, larger, centred in the box the code stood in, so
 * the check takes the code's place and nothing around it moves.
 */
function CloudDeviceEmoji(props: { readonly emoji: readonly string[] }) {
    return (
        <span
            className="happy-cloud-connect__device-qr happy-cloud-connect__device-emoji"
            style={{ width: DEVICE_CODE_SIZE, height: DEVICE_CODE_SIZE }}
        >
            <MobileDirectEmoji emoji={props.emoji} size={72} />
        </span>
    );
}

/**
 * Happy Cloud introducing itself, the way the first launch introduces Happy:
 * one slide for what it is, then one for each thing the Cloud plan promises.
 */
const CLOUD_SLIDES: readonly WelcomeSlide[] = [
    {
        art: { kind: "cloud" },
        copy: "A hardened, high-performance control plane for your agents, hosted by Happy.",
        id: "cloud",
        title: "Happy Cloud",
        tag: "Beta",
    },
    {
        art: { kind: "scene", name: "alien-monster" },
        copy: "Collaborate with your team on tasks and documents, and share a feed.",
        id: "teams",
        title: "Built for teams",
    },
    {
        art: { kind: "scene", name: "robot" },
        copy: "Run any number of agents, unattended. They keep working even with your laptop closed.",
        id: "scale",
        title: "Built for lots of agents",
    },
    {
        art: { kind: "scene", name: "closed-lock" },
        copy: "Decide what every agent can see and do, and keep each one isolated.",
        id: "permissions",
        title: "Programmable permissions",
    },
    {
        art: { kind: "scene", name: "sparkles" },
        copy: "Never locked into someone else's compute. Use ours or yours, and source tokens and RAM from anywhere.",
        id: "yours",
        title: "No lock-in",
    },
    {
        art: { kind: "scene", name: "open-hands" },
        copy: "We share every line of Happy Cloud with select customers and security companies to review.",
        id: "source",
        title: "Private open source",
    },
];

/** How long each Cloud slide holds: shorter than the welcome's, as on the phones. */
const CLOUD_ADVANCE_MS = 12_000;

/** What drifts beside the Cloud's slides, the way it does beside the phone's. */
const CLOUD_DRIFT = [
    "cloud-variation",
    "robot",
    "sparkles",
    "llama",
    "closed-lock",
    "tree",
] as const;

/**
 * C-336 CloudConnectScreen — the sidebar's "+", full window on the onboarding
 * sky: Happy Cloud's welcome with the ways to sign in, account sign-in in the
 * browser or by an emailed code, the account's servers, join or create one,
 * then signing in to it, after which the app is simply there with the new
 * server open, or its reservation while it waits its turn. A server that is
 * suspended says so here, before anything closes, and connecting that did not
 * go through offers Try again. Each state is one `SetupPage`, so titles, content and actions
 * keep their places as it moves, except the welcome: that is a
 * `WelcomeScreen` deck, like the first launch.
 * Esc and the close button in the top-right corner return to the app from
 * every state. What it stands over, the app or the page it was opened from,
 * is inert while it is up, and focus returns there once it is gone. The
 * screen rises from the bottom when it opens and
 * sinks back before `onClose` is called; that passing motion is its only state.
 */
export function CloudConnectScreen(props: CloudConnectScreenProps) {
    const { view, onClose } = props;
    // Leaving plays the sheet back down first; the caller hears once it is gone.
    const [closing, closingSet] = useState(false);
    // The sheet is drawn over the app, outside its shell, so what it opens (the
    // picture's crop) hangs here rather than inside the page that opened it.
    const [overlays, overlaysSet] = useState<HTMLElement | null>(null);
    const dismiss = () => closingSet(true);
    const frame = {
        backdrop: { appearance: props.appearance, kind: "sky" },
        className: "happy-cloud-connect",
        "data-testid": "cloud-connect",
        transitionKey: view.kind,
    } as const satisfies Partial<SetupPageProps>;
    const back = (disabled?: boolean) => ({
        label: "Back",
        onSelect: props.onBack,
        ...(disabled ? { disabled } : {}),
    });
    return (
        <div
            className="happy-cloud-connect__window"
            // The close button sits on the sky too, outside any one page.
            data-appearance={props.appearance}
            data-backdrop="sky"
            data-closing={closing ? "" : undefined}
            data-start={view.start ? "" : undefined}
            data-happy-desktop-ui="cloud-connect-screen"
            onAnimationEnd={(event) => {
                // Only the sheet's own motion; the pages inside dissolve too.
                if (!closing || event.target !== event.currentTarget) return;
                onClose();
            }}
            // Esc leaves from every state, wherever focus is: a waiting step
            // has nothing focused inside the screen to hear the key.
            ref={(element) => {
                if (!element) return;
                const document = element.ownerDocument;
                const keyDown = (event: KeyboardEvent) => {
                    if (event.key !== "Escape" || event.defaultPrevented) return;
                    event.preventDefault();
                    // In a page's place the welcome has no close button, and
                    // Esc is its Back, which leaves the same way.
                    dismiss();
                };
                document.addEventListener("keydown", keyDown);
                return () => document.removeEventListener("keydown", keyDown);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Happy Cloud"
        >
            <WindowSheetHold />
            <WindowOverlayHostContext value={overlays}>
                {(() => {
                    switch (view.kind) {
                        case "welcome": {
                            const test = view.testSignIn;
                            return (
                                <WelcomeScreen
                                    actions={
                                        <>
                                            <CloudSignInWays
                                                autoFocus={!test}
                                                disabled={test?.busy}
                                                email={view.emailSignIn && !test ? true : undefined}
                                                onEmailOpen={props.onEmailOpen}
                                                onSignIn={props.onSignIn}
                                                remembered={view.remembered}
                                            />
                                            {view.deviceSignIn ? (
                                                <CloudDeviceSignInWay
                                                    disabled={test?.busy}
                                                    onOpen={props.onDeviceSignInOpen}
                                                />
                                            ) : null}
                                        </>
                                    }
                                    appearance={props.appearance}
                                    backdrop={{ kind: "sky" }}
                                    decoration={<SetupDrift scenes={CLOUD_DRIFT} />}
                                    className="happy-cloud-connect happy-cloud-connect--welcome"
                                    data-testid="cloud-connect"
                                    onArtPress={props.onLogoPress}
                                    back={{
                                        label: "Back",
                                        // The welcome is the first step: Back sinks the
                                        // sheet onto the start page or the app, or the
                                        // page the welcome was opened from.
                                        onAction: dismiss,
                                        ...(test?.busy ? { disabled: true } : {}),
                                    }}
                                    slideAdvanceMs={CLOUD_ADVANCE_MS}
                                    slides={CLOUD_SLIDES}
                                >
                                    {test ? (
                                        <div className="happy-cloud-connect__column">
                                            <TextField
                                                aria-label="Login"
                                                autoFocus
                                                className="happy-cloud-connect__handle"
                                                disabled={test.busy}
                                                fullWidth
                                                onSubmit={props.onTestSignIn}
                                                onValueChange={props.onTestLoginChange}
                                                placeholder="Login"
                                                size="large"
                                                value={test.login}
                                            />
                                            <TextField
                                                aria-label="Password"
                                                autoComplete="off"
                                                className="happy-cloud-connect__handle"
                                                disabled={test.busy}
                                                fullWidth
                                                onSubmit={props.onTestSignIn}
                                                onValueChange={props.onTestPasswordChange}
                                                placeholder="Password"
                                                size="large"
                                                type="password"
                                                value={test.password}
                                            />
                                            <p
                                                className="happy-cloud-connect__hint"
                                                data-tone={test.error ? "problem" : undefined}
                                                role="status"
                                            >
                                                {test.error}
                                            </p>
                                            <div className="happy-cloud-connect__links">
                                                <Button
                                                    disabled={
                                                        test.login.trim() === "" ||
                                                        test.password === ""
                                                    }
                                                    loading={test.busy}
                                                    onClick={props.onTestSignIn}
                                                    variant="secondary"
                                                >
                                                    Sign in with a test account
                                                </Button>
                                            </div>
                                        </div>
                                    ) : undefined}
                                </WelcomeScreen>
                            );
                        }
                        case "deviceCode":
                            return (
                                <SetupPage
                                    {...frame}
                                    copy="Open Happy on a phone that’s signed in, then scan this code with it."
                                    placement="top"
                                    secondary={{ label: "Cancel", onSelect: props.onBack }}
                                    title="Scan with Happy on your phone"
                                >
                                    <CloudDeviceCode {...(view.code ? { code: view.code } : {})} />
                                </SetupPage>
                            );
                        case "deviceClaimed":
                            return (
                                <SetupPage
                                    {...frame}
                                    copy="Check your phone shows these four emoji, in this order, then tap “They Match” there."
                                    placement="top"
                                    secondary={{ label: "Cancel", onSelect: props.onBack }}
                                    title="Confirm on your phone"
                                >
                                    <div
                                        className="happy-cloud-connect__device"
                                        data-happy-desktop-ui="cloud-connect-device-claimed"
                                    >
                                        <CloudDeviceEmoji emoji={view.emoji} />
                                        <p className="happy-cloud-connect__hint" role="status">
                                            Waiting for your phone…
                                        </p>
                                    </div>
                                </SetupPage>
                            );
                        case "deviceConfirm":
                            // Approved and verified: signing in goes on by
                            // itself, in the place the emoji stood.
                            if (view.busy)
                                return (
                                    <SetupPage
                                        {...frame}
                                        copy="Your phone approved this computer."
                                        placement="top"
                                        title={`Signing in to ${view.serverName}`}
                                    >
                                        <div
                                            className="happy-cloud-connect__device"
                                            data-happy-desktop-ui="cloud-connect-device-signing-in"
                                        >
                                            <span
                                                className="happy-cloud-connect__device-qr happy-cloud-connect__device-emoji"
                                                role="status"
                                                style={{
                                                    width: DEVICE_CODE_SIZE,
                                                    height: DEVICE_CODE_SIZE,
                                                }}
                                            >
                                                <Spinner size={24} />
                                            </span>
                                        </div>
                                    </SetupPage>
                                );
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        autoFocus: true,
                                        busy: view.busy,
                                        label: "Sign in",
                                        disabled: !props.onDeviceSignInConfirm,
                                        onSelect: () => props.onDeviceSignInConfirm?.(),
                                    }}
                                    copy="Your phone approved signing in on this computer."
                                    placement="top"
                                    secondary={{
                                        label: "Cancel",
                                        onSelect: props.onBack,
                                        ...(view.busy ? { disabled: true } : {}),
                                    }}
                                    title={`Sign in as ${view.accountLabel} to ${view.serverName}?`}
                                >
                                    <div className="happy-cloud-connect__column">
                                        <div
                                            className="happy-cloud-connect__server"
                                            data-happy-desktop-ui="cloud-connect-device-account"
                                        >
                                            <Avatar
                                                initials={view.serverName.slice(0, 1).toUpperCase()}
                                                placeholderSeed={view.serverName}
                                                size="lg"
                                                type="agent"
                                            />
                                            <span className="happy-cloud-connect__server-text">
                                                <span className="happy-cloud-connect__server-name">
                                                    {view.accountLabel}
                                                </span>
                                                <span className="happy-cloud-connect__server-detail">
                                                    @{view.serverName}
                                                </span>
                                            </span>
                                        </div>
                                    </div>
                                </SetupPage>
                            );
                        case "deviceEnded":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        autoFocus: true,
                                        label: "Get a new code",
                                        disabled: !props.onDeviceCodeRenew,
                                        onSelect: () => props.onDeviceCodeRenew?.(),
                                    }}
                                    copy={
                                        view.reason === "expired"
                                            ? "The code ran out before your phone finished. Get a new one to try again."
                                            : view.reason === "cancelled"
                                              ? "Signing in was cancelled on your phone. Get a new code to try again."
                                              : (view.message ??
                                                "Signing in from your phone didn’t work. Get a new code to try again.")
                                    }
                                    placement="top"
                                    scene="snail"
                                    secondary={back()}
                                    title={
                                        view.reason === "expired"
                                            ? "The code expired"
                                            : view.reason === "cancelled"
                                              ? "Cancelled on your phone"
                                              : "Couldn’t sign in"
                                    }
                                />
                            );
                        case "signingIn":
                            return (
                                <SetupPage
                                    {...frame}
                                    copy="Sign in or create an account in your browser, then come back here."
                                    scene="closed-lock"
                                    secondary={{ label: "Cancel", onSelect: props.onBack }}
                                    status={{ busy: true, label: "Waiting for your browser…" }}
                                    title="Signing in"
                                />
                            );
                        case "email":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        busy: view.busy,
                                        disabled: view.email.trim() === "" || Boolean(view.wait),
                                        label: "Send code",
                                        onSelect: props.onEmailCodeSend,
                                    }}
                                    copy="Enter your email and we’ll send you a code to sign in."
                                    // Every step of signing in wears the lock, its title on one line.
                                    scene="closed-lock"
                                    secondary={back(view.busy)}
                                    title="Continue with email"
                                >
                                    <div className="happy-cloud-connect__column">
                                        <TextField
                                            aria-label="Email"
                                            autoComplete="email"
                                            autoFocus
                                            className="happy-cloud-connect__handle"
                                            disabled={view.busy}
                                            fullWidth
                                            inputMode="email"
                                            onSubmit={props.onEmailCodeSend}
                                            onValueChange={props.onEmailChange}
                                            placeholder="you@example.com"
                                            size="large"
                                            type="email"
                                            value={view.email}
                                        />
                                        <p
                                            className="happy-cloud-connect__hint"
                                            data-tone={view.error ? "problem" : undefined}
                                            role="status"
                                        >
                                            {emailHint(view.error, view.wait)}
                                        </p>
                                    </div>
                                </SetupPage>
                            );
                        case "emailCode": {
                            const waiting = Boolean(view.wait);
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        busy: view.busy,
                                        disabled: view.code.trim() === "" || waiting,
                                        label: "Sign in",
                                        onSelect: props.onEmailCodeVerify,
                                    }}
                                    copy={
                                        <>
                                            Enter the code we sent to{" "}
                                            <strong className="happy-cloud-connect__email">
                                                {view.email}
                                            </strong>
                                            .
                                        </>
                                    }
                                    // Every step of signing in wears the lock, its title on one line.
                                    scene="closed-lock"
                                    secondary={back(view.busy)}
                                    title="Check your email"
                                >
                                    <div className="happy-cloud-connect__column">
                                        <TextField
                                            aria-label="Code"
                                            autoComplete="one-time-code"
                                            autoFocus
                                            className="happy-cloud-connect__handle happy-cloud-connect__code"
                                            disabled={view.busy}
                                            fullWidth
                                            inputMode="numeric"
                                            name="one-time-code"
                                            onSubmit={props.onEmailCodeVerify}
                                            onValueChange={props.onEmailCodeChange}
                                            placeholder="Code"
                                            size="large"
                                            value={view.code}
                                        />
                                        <p
                                            className="happy-cloud-connect__hint"
                                            data-tone={view.error ? "problem" : undefined}
                                            role="status"
                                        >
                                            {emailHint(view.error, view.wait) ??
                                                (view.resent
                                                    ? "We sent you a new code."
                                                    : undefined)}
                                        </p>
                                        <div className="happy-cloud-connect__links">
                                            <Button
                                                disabled={view.busy || view.resendIn > 0 || waiting}
                                                loading={view.resending}
                                                onClick={props.onEmailCodeResend}
                                                variant="ghost"
                                            >
                                                {view.resendIn > 0
                                                    ? `Resend code in ${countdown(view.resendIn)}`
                                                    : "Resend code"}
                                            </Button>
                                            <Button
                                                disabled={view.busy}
                                                onClick={props.onEmailChangeOpen}
                                                variant="ghost"
                                            >
                                                Change email
                                            </Button>
                                        </div>
                                    </div>
                                </SetupPage>
                            );
                        }
                        case "servers": {
                            const joining = view.joining !== undefined;
                            const accountLeave = (
                                <div className="happy-cloud-connect__links">
                                    <Button
                                        disabled={joining}
                                        onClick={props.onBack}
                                        variant="ghost"
                                    >
                                        Use another account
                                    </Button>
                                </div>
                            );
                            return (
                                <SetupPage
                                    {...frame}
                                    // The words, who is signed in, the servers and the
                                    // way to a new one: one column, centred in the
                                    // window as a block.
                                    className="happy-cloud-connect happy-cloud-connect--servers"
                                    {...(view.servers.status === "error"
                                        ? {
                                              action: {
                                                  autoFocus: true,
                                                  label: "Try again",
                                                  onSelect: props.onServersRetry,
                                              },
                                          }
                                        : {})}
                                    // While a server is being connected, Back
                                    // leaves it for the list. Otherwise, in a
                                    // page's place, Back returns to that page;
                                    // over the app, the close button leaves.
                                    {...(joining
                                        ? { back: back() }
                                        : view.start
                                          ? { back: { label: "Back", onSelect: dismiss } }
                                          : {})}
                                    // An account on no server never lands here: it
                                    // goes straight to creating its first.
                                    copy="Open a server, join one your account is on, or create your own."
                                    placement="centered"
                                    {...(view.servers.status === "loading"
                                        ? { status: { busy: true, label: "Loading your servers…" } }
                                        : view.servers.status === "error"
                                          ? { status: { label: view.servers.message } }
                                          : {})}
                                    title="Your servers"
                                >
                                    <div className="happy-cloud-connect__column">
                                        {/* Who is signed in, with the way to another
                                            account right under it. Unknown, that way is
                                            the column's last, quiet line instead. */}
                                        {view.account ? (
                                            <div className="happy-cloud-connect__account">
                                                <div
                                                    className="happy-cloud-connect__server"
                                                    data-happy-desktop-ui="cloud-connect-account"
                                                >
                                                    <Avatar
                                                        initials={(
                                                            view.account.name ?? view.account.email
                                                        )
                                                            .slice(0, 1)
                                                            .toUpperCase()}
                                                        size="lg"
                                                    />
                                                    <span className="happy-cloud-connect__server-text">
                                                        <span className="happy-cloud-connect__server-name">
                                                            {view.account.name ??
                                                                view.account.email}
                                                        </span>
                                                        <span className="happy-cloud-connect__server-detail">
                                                            {view.account.name
                                                                ? view.account.email
                                                                : "Signed in to Happy Cloud"}
                                                        </span>
                                                    </span>
                                                </div>
                                                {accountLeave}
                                            </div>
                                        ) : null}
                                        {view.servers.status === "ready" ? (
                                            <div className="happy-cloud-connect__servers">
                                                {view.servers.servers.map((server, index) => {
                                                    const busy = view.joining === server.id;
                                                    return (
                                                        <div
                                                            className="happy-cloud-connect__server"
                                                            data-happy-desktop-ui="cloud-connect-server"
                                                            key={server.id}
                                                        >
                                                            <CloudConnectServerImage
                                                                server={server}
                                                                size={44}
                                                            />
                                                            <span className="happy-cloud-connect__server-text">
                                                                <span className="happy-cloud-connect__server-name">
                                                                    {server.displayName}
                                                                </span>
                                                                <span className="happy-cloud-connect__server-detail">
                                                                    @{server.name}
                                                                </span>
                                                            </span>
                                                            <Button
                                                                aria-label={`${
                                                                    server.inApp ? "Open" : "Join"
                                                                } ${server.displayName}`}
                                                                autoFocus={index === 0}
                                                                // One server is connected at a time.
                                                                disabled={joining && !busy}
                                                                loading={busy}
                                                                onClick={() =>
                                                                    props.onServerPick(server.id)
                                                                }
                                                                variant="secondary"
                                                                width={104}
                                                            >
                                                                {server.inApp ? "Open" : "Join"}
                                                            </Button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : null}
                                        <div className="happy-cloud-connect__links">
                                            <Button
                                                // The form is the list's: it opens
                                                // once the list is read, and not
                                                // over a server being connected.
                                                disabled={
                                                    view.servers.status !== "ready" || joining
                                                }
                                                icon="plus"
                                                onClick={props.onCreateOpen}
                                                variant="secondary"
                                            >
                                                Create your own
                                            </Button>
                                        </div>
                                        {view.account ? null : accountLeave}
                                    </div>
                                </SetupPage>
                            );
                        }
                        case "create": {
                            if (view.waitlist)
                                return (
                                    <CloudWaitlist
                                        appearance={props.appearance}
                                        availability={view.availability}
                                        // Back works on every step of it, reserving
                                        // included: to the account's servers where it
                                        // has any, which a reservation is one of, and
                                        // otherwise to the welcome's ways to sign in.
                                        back={back()}
                                        {...(props.local ? { local: props.local } : {})}
                                        className={frame.className}
                                        data-testid={frame["data-testid"]}
                                        {...(view.waitlist.email
                                            ? { email: view.waitlist.email }
                                            : {})}
                                        {...(view.error ? { error: view.error } : {})}
                                        handle={view.name}
                                        onHandleChange={props.onCreateNameChange}
                                        {...(props.onExternalOpen
                                            ? { onExternalOpen: props.onExternalOpen }
                                            : {})}
                                        onReserve={props.onCreate}
                                        state={
                                            view.waitlist.joined
                                                ? "joined"
                                                : view.busy
                                                  ? "reserving"
                                                  : "open"
                                        }
                                        transitionKey={frame.transitionKey}
                                    />
                                );
                            const picture = props.picture;
                            const hint =
                                view.error ??
                                picture?.error ??
                                availabilityHint(view.availability, view.name);
                            // Step 0 of the server's setup, in its frame: its
                            // bar, Back in the corner, and no way to skip it.
                            // An account's first server has no list behind it,
                            // so Back signs the account out for the welcome.
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        busy: view.busy,
                                        disabled: view.availability !== "available",
                                        label: "Create",
                                        onSelect: props.onCreate,
                                    }}
                                    // Back works while the server is made and
                                    // connected, too.
                                    back={back()}
                                    // Its bar is drawn as the server's setup draws it.
                                    className="happy-cloud-connect happy-cloud-onboarding"
                                    {...(picture
                                        ? {
                                              art: (
                                                  <PicturePicker
                                                      {...(picture.crop
                                                          ? { crop: picture.crop }
                                                          : {})}
                                                      actionLabels={{
                                                          add: "Set server avatar",
                                                          change: "Change server avatar",
                                                      }}
                                                      data-testid="cloud-connect-picture"
                                                      dropHintHidden
                                                      disabled={view.busy === true}
                                                      layout="column"
                                                      noun="picture"
                                                      onChoose={picture.onChoose}
                                                      onCropCancel={picture.onCropCancel}
                                                      onCropConfirm={picture.onCropConfirm}
                                                      opening={picture.opening}
                                                      {...(picture.url
                                                          ? { pictureUrl: picture.url }
                                                          : {})}
                                                      placeholder={
                                                          <Avatar
                                                              className="happy-picture-picker__image"
                                                              initials=""
                                                              // The picture the server is given unless another is chosen.
                                                              placeholderSeed={view.placeholderSeed}
                                                              size="lg"
                                                              style={{
                                                                  width: CLOUD_ONBOARDING_PICTURE_SIDE,
                                                                  height: CLOUD_ONBOARDING_PICTURE_SIDE,
                                                                  borderRadius: "25%",
                                                              }}
                                                              type="agent"
                                                          />
                                                      }
                                                      shape="rounded"
                                                      side={CLOUD_ONBOARDING_PICTURE_SIDE}
                                                  />
                                              ),
                                          }
                                        : {})}
                                    copy={`Name your team’s server. ${CLOUD_ONBOARDING_CHANGE_LATER}`}
                                    placement="top"
                                    {...(props.createSteps
                                        ? {
                                              steps: cloudOnboardingStepsBar(
                                                  props.createSteps,
                                                  "server",
                                              ),
                                          }
                                        : {})}
                                    title="Create your server"
                                >
                                    <div className="happy-cloud-connect__column">
                                        <CloudHandleField
                                            autoFocus
                                            disabled={view.busy}
                                            {...(hint === undefined ? {} : { hint })}
                                            onSubmit={props.onCreate}
                                            onValueChange={props.onCreateNameChange}
                                            {...(view.error !== undefined ||
                                            picture?.error !== undefined ||
                                            view.availability === "taken" ||
                                            view.availability === "reserved" ||
                                            view.availability === "invalid" ||
                                            view.availability === "unreachable"
                                                ? { tone: "problem" as const }
                                                : view.availability === "available"
                                                  ? { tone: "positive" as const }
                                                  : {})}
                                            value={view.name}
                                        />
                                    </div>
                                </SetupPage>
                            );
                        }
                        case "banned":
                            // The words are the phones', and the same as where a
                            // suspended server stands in its own place.
                            return (
                                <SetupPage
                                    {...frame}
                                    back={back()}
                                    copy="This Happy Cloud server has been suspended. Contact support if you think this is a mistake."
                                    scene="closed-lock"
                                    title="This server is unavailable"
                                />
                            );
                        case "failed":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        autoFocus: true,
                                        label: "Try again",
                                        onSelect: props.onContinue,
                                    }}
                                    copy={view.message}
                                    scene="snail"
                                    secondary={back()}
                                    title="Couldn’t connect"
                                />
                            );
                    }
                })()}
                {/* The top-right corner, the same on every Cloud step: ⋯ with Get
                    help, as on the phones, then the close button where the sheet
                    is over the app. */}
                <div className="happy-cloud-connect__corner">
                    <OnboardingMore onExternalOpen={props.onExternalOpen} />
                    {view.start ? null : (
                        <Button
                            aria-label="Close"
                            className="happy-cloud-connect__close"
                            icon="close"
                            iconOnly
                            onClick={dismiss}
                            variant="ghost"
                        />
                    )}
                </div>
            </WindowOverlayHostContext>
            <div className="happy-cloud-connect__overlays" ref={overlaysSet} />
        </div>
    );
}
