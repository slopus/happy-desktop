import { t } from "happy-desktop-i18n";
import { use, useState } from "react";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { CloudHandleField } from "./CloudHandleField";
import { CloudOnboardingChat, type CloudOnboardingChatProps } from "./CloudOnboardingChat";
import { CloudWaitlist } from "./CloudWaitlist";
import {
    cloudOnboardingChangeLater,
    CLOUD_ONBOARDING_PICTURE_SIDE,
    cloudOnboardingStepsBar,
    type CloudOnboardingStep,
} from "./CloudOnboardingScreen";
import { OnboardingMore } from "./OnboardingHelp";
import { MobileDirectEmoji, MobileDirectEmojiPending } from "./MobileDirectConnection";
import { Modal } from "./Modal";
import { messageParts } from "./messageParts";
import { ModalOverlay } from "./ModalOverlay";
import { PicturePicker, type PictureChoice } from "./PicturePicker";
import { QRCode } from "./QRCode";
import { SetupDrift } from "./SetupDrift";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import { SetupRestartContext, type SetupRestart } from "./SetupRestart";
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
    /** The person's own private server: said under its title instead of its handle. */
    readonly private?: true;
    /** Its onboarding is not finished: picking it continues onboarding. */
    readonly onboarding?: true;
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
          readonly kind: "accounts";
          readonly profiles?: readonly {
              readonly id: string;
              readonly email: string;
              readonly name?: string;
              readonly username?: string;
              readonly status: "loading" | "ready" | "failed" | "expired";
              readonly servers: readonly CloudConnectServer[];
          }[];
          readonly protectedStorage: boolean;
          readonly deviceSignIn?: boolean;
          readonly busy?: boolean;
          readonly error?: string;
      }
    | {
          readonly kind: "welcome";
          readonly storageUnavailable?: boolean;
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
    /**
     * The phone approved: signing in as its account, then into its server;
     * `signedIn` once this computer is signed in and the server is opening.
     */
    | {
          readonly kind: "deviceSigningIn";
          readonly accountLabel: string;
          readonly serverName: string;
          readonly signedIn?: true;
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
          /** The account already has servers: this is a new one, not its first. */
          readonly back: boolean;
          /** The name was sent, and the server it made is being connected. */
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
    /**
     * Happy Cloud's onboarding chat, drawn from the screen's `chat`; until
     * that is given, the chat starting, with the agent typing.
     */
    | {
          readonly kind: "chat";
          readonly connectedServer?: string;
          readonly connectionFailed?: true;
          /** The account has other servers: Back goes to them. */
          readonly back?: true;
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
     * a server's setup: it dissolves into that page's place, Back on its first
     * screen returns to it, and there is no close button.
     */
    readonly start?: true;
    readonly switchAccounts?: true;
    /** The selected sign-in would replace one already saved on this computer. */
    readonly replacement?: { readonly serverName: string; readonly accountLabel: string };
};

export interface CloudConnectScreenProps {
    readonly appearance: ThemeMode;
    readonly view: CloudConnectView;
    /** What starting over signs out of, in `SetupRestart`'s terms; absent while signed out. */
    readonly signOut?: SetupRestart["signOut"];
    readonly onReplacementAnswer?: (replace: boolean) => void;
    /**
     * The rail's "+" tab: the screen stands in a connection's place beside the
     * rail rather than over the window. It is there at once and gone at once,
     * leaves the rest of the app usable, has no close button, and Back on its
     * first screen leaves it, as from a page's place.
     */
    readonly tab?: boolean;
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
    /** The onboarding chat, while the view is `chat`. */
    readonly chat?: Omit<CloudOnboardingChatProps, "appearance">;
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
    onAccountsOpen?(): void;
    onAccountAdd?(): void;
    onAccountServerOpen?(accountId: string, serverId: string): void;
    onAccountCreate?(accountId: string): void;
    onAccountRetry?(accountId: string): void;
    onAccountSignOut?(accountId: string): void;
    /** Try again, when the account's servers could not be read. */
    onServersRetry(): void;
    onCreateOpen(): void;
    onCreateNameChange(name: string): void;
    onCreate(): void;
    onLogoPress(): void;
    onTestLoginChange(login: string): void;
    onTestPasswordChange(password: string): void;
    onTestSignIn(): void;
    /** The welcome's Continue mobile onboarding: a code a signed-in phone scans. */
    onDeviceSignInOpen?(): void;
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

const noop = (): void => undefined;
/** The chat before it has anything to show: the agent typing, nothing to answer. */
const CHAT_STARTING: Omit<CloudOnboardingChatProps, "appearance"> = {
    loaded: false,
    messages: [],
    working: true,
    input: { kind: "none" },
    onTextChange: noop,
    onTextSubmit: noop,
    onOptionPick: noop,
    onComplete: noop,
    onRetry: noop,
};

/** `m:ss`, the way a countdown reads. */
function countdown(seconds: number): string {
    return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
}

/** A refusal, with how long is left to wait when Happy Cloud asked for that. */
function emailHint(error: string | undefined, wait: number | undefined): string | undefined {
    if (error === undefined) return undefined;
    return wait ? t().onboarding.cloudConnect.tryAgainIn({ error, time: countdown(wait) }) : error;
}

function availabilityHint(
    availability: CloudConnectAvailability,
    name: string,
): string | undefined {
    const words = t().onboarding.cloudConnect;
    const handle = `@${name}`;
    switch (availability) {
        case "idle":
            return undefined;
        case "checking":
            return words.checking;
        case "available":
            return t().onboarding.handle.available({ handle });
        case "taken":
            return words.taken({ handle });
        case "reserved":
            return words.reserved({ handle });
        case "invalid":
            return words.invalid;
        case "unreachable":
            return t().onboarding.handle.unreachable({ handle });
    }
}

function CloudConnectServerImage(props: {
    readonly server: CloudConnectServer;
    readonly size: 36 | 44 | 72;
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
function signInWays() {
    const words = t().onboarding.cloudConnect;
    return [
        { method: "apple", label: words.apple, mark: "logo-apple" },
        { method: "google", label: words.google, mark: "logo-google" },
        { method: "github", label: words.github, mark: "logo-github" },
        { method: "email", label: words.email, mark: "mail-outline" },
    ] as const;
}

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
    const words = t().onboarding.cloudConnect;
    return (
        <>
            {signInWays().map((way, index) => {
                if (way.method === "email" && !props.email) return null;
                const lastUsed = remembered?.method === way.method;
                return (
                    <div className="happy-cloud-connect__way" key={way.method}>
                        <Button
                            aria-description={lastUsed ? words.lastUsed : undefined}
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
                                {words.lastUsed}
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
                {t().onboarding.cloudConnect.or}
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
                    {t().onboarding.cloudConnect.mobileOnboarding}
                </Button>
            </div>
        </>
    );
}

/** The QR code's side, its own box reserved from the first frame. */
const DEVICE_CODE_SIZE = 200;

/**
 * The code a signed-in phone scans, with the four emoji it will show too.
 * Its place, and the emoji's, are held while the code is on its way.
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
                    label={t().onboarding.cloudConnect.deviceCodeLabel}
                    mark="happy"
                    size={DEVICE_CODE_SIZE}
                />
            ) : (
                <span
                    aria-label={t().onboarding.cloudConnect.gettingCode}
                    className="happy-cloud-connect__device-qr happy-cloud-connect__device-placeholder"
                    role="status"
                    style={{ width: DEVICE_CODE_SIZE, height: DEVICE_CODE_SIZE }}
                >
                    <Spinner size={16} />
                </span>
            )}
            <CloudDeviceEmoji emoji={props.code?.emoji} />
        </div>
    );
}

/** The request's four emoji, which the phone shows too; four held slots until they are known. */
function CloudDeviceEmoji(props: { readonly emoji?: readonly string[] | undefined }) {
    const emoji = props.emoji;
    return emoji ? (
        <MobileDirectEmoji emoji={emoji} size={48} />
    ) : (
        <MobileDirectEmojiPending size={48} />
    );
}

/**
 * Happy Cloud introducing itself, the way the first launch introduces Happy:
 * one slide for what it is, then one for each thing the Cloud plan promises.
 */
function cloudSlides(): readonly WelcomeSlide[] {
    const words = t().onboarding.cloudConnect;
    return [
        {
            art: { kind: "cloud" },
            copy: words.slideCloudCopy,
            id: "cloud",
            title: "Happy Cloud",
            tag: words.slideBeta,
        },
        {
            art: { kind: "scene", name: "alien-monster" },
            copy: words.slideTeamsCopy,
            id: "teams",
            title: words.slideTeamsTitle,
        },
        {
            art: { kind: "scene", name: "robot" },
            copy: words.slideScaleCopy,
            id: "scale",
            title: words.slideScaleTitle,
        },
        {
            art: { kind: "scene", name: "closed-lock" },
            copy: words.slidePermissionsCopy,
            id: "permissions",
            title: words.slidePermissionsTitle,
        },
        {
            art: { kind: "scene", name: "sparkles" },
            copy: words.slideYoursCopy,
            id: "yours",
            title: words.slideYoursTitle,
        },
        {
            art: { kind: "scene", name: "open-hands" },
            copy: words.slideSourceCopy,
            id: "source",
            title: words.slideSourceTitle,
        },
    ];
}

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
 * screen is there at once when it opens and dissolves away before `onClose`
 * is called; that passing motion is its only state.
 */
export function CloudConnectScreen(props: CloudConnectScreenProps) {
    const restart = use(SetupRestartContext);
    return (
        <SetupRestartContext value={restart && { ...restart, signOut: props.signOut }}>
            <CloudConnectWindow {...props} />
        </SetupRestartContext>
    );
}

function CloudConnectWindow(props: CloudConnectScreenProps) {
    const { view, onClose } = props;
    // Leaving dissolves the screen first; the caller hears once it is gone.
    const [closing, closingSet] = useState(false);
    const [confirmation, confirm] = useState<{ id: string; label: string }>();
    // The sheet is drawn over the app, outside its shell, so what it opens (the
    // picture's crop) hangs here rather than inside the page that opened it.
    const [overlays, overlaysSet] = useState<HTMLElement | null>(null);
    // In the rail's tab nothing plays: leaving is at once.
    const dismiss = () => (props.tab ? onClose() : closingSet(true));
    // Over the app, the close button and Esc leave. In a page's place, or in
    // the rail's tab, nothing does: setup's only way out is its Restart.
    const closable = view.start !== true && props.tab !== true;
    const words = t().onboarding.cloudConnect;
    const frame = {
        backdrop: { appearance: props.appearance, kind: "sky" },
        className: "happy-cloud-connect",
        "data-testid": "cloud-connect",
        transitionKey: view.kind,
    } as const satisfies Partial<SetupPageProps>;
    return (
        <div
            className="happy-cloud-connect__window"
            // The close button sits on the sky too, outside any one page.
            data-appearance={props.appearance}
            data-backdrop="sky"
            data-closing={closing ? "" : undefined}
            data-start={view.start ? "" : undefined}
            data-tab={props.tab ? "" : undefined}
            data-happy-desktop-ui="cloud-connect-screen"
            onAnimationEnd={(event) => {
                // Only the sheet's own motion; the pages inside dissolve too.
                if (!closing || event.target !== event.currentTarget) return;
                onClose();
            }}
            // Over the app, Esc leaves from every state, wherever focus is: a
            // waiting step has nothing focused inside the screen to hear the key.
            ref={(element) => {
                if (!element || !closable || view.replacement || confirmation) return;
                const document = element.ownerDocument;
                const keyDown = (event: KeyboardEvent) => {
                    if (event.key !== "Escape" || event.defaultPrevented) return;
                    event.preventDefault();
                    dismiss();
                };
                document.addEventListener("keydown", keyDown);
                return () => document.removeEventListener("keydown", keyDown);
            }}
            {...(props.tab ? { role: "region" } : { role: "dialog", "aria-modal": true })}
            aria-label="Happy Cloud"
        >
            {props.tab ? null : <WindowSheetHold />}
            <WindowOverlayHostContext value={overlays}>
                {(() => {
                    switch (view.kind) {
                        case "accounts":
                            return (
                                <SetupPage
                                    {...frame}
                                    className="happy-cloud-connect happy-cloud-connect--servers happy-cloud-connect--groups"
                                    title={words.serversTitle}
                                    placement="centered"
                                    {...(!view.profiles
                                        ? { status: { busy: true, label: words.loadingServers } }
                                        : {})}
                                >
                                    <div className="happy-cloud-connect__groups">
                                        <div className="happy-cloud-connect__group-list">
                                            {view.profiles?.map((profile) => {
                                                const label =
                                                    profile.name ||
                                                    (profile.username && `@${profile.username}`) ||
                                                    profile.email ||
                                                    words.accounts;
                                                const detail =
                                                    profile.email && label !== profile.email
                                                        ? profile.email
                                                        : profile.username &&
                                                            label !== `@${profile.username}`
                                                          ? `@${profile.username}`
                                                          : `#${profile.id.slice(-8)}`;
                                                const owner = `${label} · ${detail}`;
                                                return (
                                                    <section
                                                        key={profile.id}
                                                        aria-label={owner}
                                                        className="happy-cloud-connect__group"
                                                        data-happy-desktop-ui="cloud-connect-profile"
                                                    >
                                                        <div className="happy-cloud-connect__group-heading">
                                                            <Avatar
                                                                initials={label
                                                                    .slice(0, 1)
                                                                    .toUpperCase()}
                                                                size="md"
                                                            />
                                                            <div
                                                                className="happy-cloud-connect__server-text"
                                                                title={owner}
                                                            >
                                                                <span className="happy-cloud-connect__server-name">
                                                                    {label}
                                                                </span>
                                                                <span className="happy-cloud-connect__server-detail">
                                                                    {detail}
                                                                </span>
                                                            </div>
                                                            {profile.status === "ready" ? (
                                                                <Button
                                                                    icon="plus"
                                                                    variant="ghost"
                                                                    aria-label={`${words.createTitle} · ${owner}`}
                                                                    disabled={view.busy}
                                                                    onClick={() =>
                                                                        props.onAccountCreate?.(
                                                                            profile.id,
                                                                        )
                                                                    }
                                                                >
                                                                    {words.createOwn}
                                                                </Button>
                                                            ) : null}
                                                            <Button
                                                                variant="ghost"
                                                                disabled={view.busy}
                                                                aria-label={`${t().common.action.signOut} · ${owner}`}
                                                                onClick={() =>
                                                                    confirm({
                                                                        id: profile.id,
                                                                        label: owner,
                                                                    })
                                                                }
                                                            >
                                                                {t().common.action.signOut}
                                                            </Button>
                                                        </div>
                                                        {profile.status === "ready" &&
                                                        profile.servers.length ? (
                                                            profile.servers.map((server) => {
                                                                const action = server.onboarding
                                                                    ? words.continueNamed
                                                                    : server.inApp
                                                                      ? words.openNamed
                                                                      : words.joinNamed;
                                                                return (
                                                                    <button
                                                                        key={server.id}
                                                                        type="button"
                                                                        className="happy-cloud-connect__server happy-cloud-connect__group-row"
                                                                        data-happy-desktop-ui="cloud-connect-server"
                                                                        disabled={view.busy}
                                                                        onClick={() =>
                                                                            props.onAccountServerOpen?.(
                                                                                profile.id,
                                                                                server.id,
                                                                            )
                                                                        }
                                                                        aria-label={`${action({ server: server.displayName })} · ${owner}`}
                                                                    >
                                                                        <CloudConnectServerImage
                                                                            server={server}
                                                                            size={36}
                                                                        />
                                                                        <span className="happy-cloud-connect__server-text">
                                                                            <span className="happy-cloud-connect__server-name">
                                                                                {server.onboarding
                                                                                    ? words.serverOnboardingTitle
                                                                                    : server.displayName}
                                                                            </span>
                                                                            <span className="happy-cloud-connect__server-detail">
                                                                                {server.onboarding
                                                                                    ? words.serverNeedsOnboarding
                                                                                    : server.private
                                                                                      ? words.serverPrivate
                                                                                      : `@${server.name}`}
                                                                            </span>
                                                                        </span>
                                                                        <span className="happy-cloud-connect__group-open">
                                                                            {server.onboarding
                                                                                ? t().common.action
                                                                                      .continue
                                                                                : server.inApp
                                                                                  ? t().common
                                                                                        .action.open
                                                                                  : words.join}
                                                                            <Ionicon
                                                                                name="chevron-forward"
                                                                                size={14}
                                                                            />
                                                                        </span>
                                                                    </button>
                                                                );
                                                            })
                                                        ) : (
                                                            <div
                                                                className="happy-cloud-connect__group-status"
                                                                role="status"
                                                            >
                                                                {profile.status === "failed" ? (
                                                                    <>
                                                                        {words.serversFailed}
                                                                        <Button
                                                                            variant="secondary"
                                                                            disabled={view.busy}
                                                                            onClick={() =>
                                                                                props.onAccountRetry?.(
                                                                                    profile.id,
                                                                                )
                                                                            }
                                                                        >
                                                                            {
                                                                                t().common.action
                                                                                    .tryAgain
                                                                            }
                                                                        </Button>
                                                                    </>
                                                                ) : profile.status === "expired" ? (
                                                                    <>
                                                                        {words.sessionEnded}
                                                                        <Button
                                                                            variant="secondary"
                                                                            disabled={view.busy}
                                                                            onClick={
                                                                                props.onAccountAdd
                                                                            }
                                                                        >
                                                                            {
                                                                                t().common.action
                                                                                    .signIn
                                                                            }
                                                                        </Button>
                                                                    </>
                                                                ) : profile.status === "ready" ? (
                                                                    words.noServers
                                                                ) : (
                                                                    words.loadingServers
                                                                )}
                                                            </div>
                                                        )}
                                                    </section>
                                                );
                                            })}
                                        </div>
                                        {view.error || !view.protectedStorage ? (
                                            <p
                                                className="happy-cloud-connect__account-note"
                                                role="status"
                                            >
                                                {view.error ?? words.storageUnavailable}
                                            </p>
                                        ) : null}
                                        <div className="happy-cloud-connect__group-actions">
                                            <Button
                                                icon="plus"
                                                variant="secondary"
                                                disabled={view.busy}
                                                onClick={props.onAccountAdd}
                                            >
                                                {words.addAccount}
                                            </Button>
                                            {view.deviceSignIn ? (
                                                <Button
                                                    variant="ghost"
                                                    disabled={view.busy}
                                                    onClick={props.onDeviceSignInOpen}
                                                >
                                                    {words.mobileOnboarding}
                                                </Button>
                                            ) : null}
                                            {props.local ? (
                                                <Button
                                                    variant="ghost"
                                                    disabled={view.busy}
                                                    onClick={props.local.onOpen}
                                                >
                                                    {words.localSetup}
                                                </Button>
                                            ) : null}
                                        </div>
                                    </div>
                                </SetupPage>
                            );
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
                                            {view.storageUnavailable ? (
                                                <p
                                                    className="happy-cloud-connect__account-note"
                                                    role="status"
                                                >
                                                    {words.storageUnavailable}
                                                </p>
                                            ) : null}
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
                                    // Opened from the start page: Back returns to it.
                                    {...(view.start
                                        ? {
                                              back: {
                                                  label: t().common.action.back,
                                                  onSelect: dismiss,
                                              },
                                          }
                                        : {})}
                                    decoration={<SetupDrift scenes={CLOUD_DRIFT} />}
                                    className="happy-cloud-connect happy-cloud-connect--welcome"
                                    data-testid="cloud-connect"
                                    onArtPress={props.onLogoPress}
                                    slideAdvanceMs={CLOUD_ADVANCE_MS}
                                    slides={cloudSlides()}
                                >
                                    {test ? (
                                        <div className="happy-cloud-connect__column">
                                            <TextField
                                                aria-label={t().onboarding.cloudWeb.login}
                                                autoFocus
                                                className="happy-cloud-connect__handle"
                                                disabled={test.busy}
                                                fullWidth
                                                onSubmit={props.onTestSignIn}
                                                onValueChange={props.onTestLoginChange}
                                                placeholder={t().onboarding.cloudWeb.login}
                                                size="large"
                                                value={test.login}
                                            />
                                            <TextField
                                                aria-label={t().onboarding.cloudWeb.password}
                                                autoComplete="off"
                                                className="happy-cloud-connect__handle"
                                                disabled={test.busy}
                                                fullWidth
                                                onSubmit={props.onTestSignIn}
                                                onValueChange={props.onTestPasswordChange}
                                                placeholder={t().onboarding.cloudWeb.password}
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
                                                    {t().onboarding.cloudWeb.testAccount}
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
                                    copy={words.deviceCodeCopy}
                                    placement="top"
                                    title={words.deviceCodeTitle}
                                >
                                    <CloudDeviceCode {...(view.code ? { code: view.code } : {})} />
                                </SetupPage>
                            );
                        case "deviceClaimed":
                            return (
                                <SetupPage
                                    {...frame}
                                    copy={words.claimedCopy}
                                    placement="top"
                                    title={words.claimedTitle}
                                >
                                    <div
                                        className="happy-cloud-connect__device"
                                        data-happy-desktop-ui="cloud-connect-device-claimed"
                                    >
                                        <CloudDeviceEmoji emoji={view.emoji} />
                                        <p className="happy-cloud-connect__hint" role="status">
                                            {words.waitingPhone}
                                        </p>
                                    </div>
                                </SetupPage>
                            );
                        case "deviceSigningIn":
                            return (
                                <SetupPage
                                    {...frame}
                                    copy={
                                        view.signedIn
                                            ? words.signedInWithPhone
                                            : words.phoneApproved
                                    }
                                    placement="top"
                                    status={{
                                        busy: true,
                                        label: view.signedIn
                                            ? words.openingServer({ server: view.serverName })
                                            : words.signingIn,
                                    }}
                                    title={
                                        view.signedIn
                                            ? words.signedInTo({ server: view.serverName })
                                            : words.signingInTo({ server: view.serverName })
                                    }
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
                                        label: words.newCode,
                                        disabled: !props.onDeviceCodeRenew,
                                        onSelect: () => props.onDeviceCodeRenew?.(),
                                    }}
                                    copy={
                                        view.reason === "expired"
                                            ? words.expiredCopy
                                            : view.reason === "cancelled"
                                              ? words.cancelledCopy
                                              : (view.message ?? words.failedCopy)
                                    }
                                    placement="top"
                                    scene="snail"
                                    title={
                                        view.reason === "expired"
                                            ? words.expiredTitle
                                            : view.reason === "cancelled"
                                              ? words.cancelledTitle
                                              : words.failedTitle
                                    }
                                />
                            );
                        case "signingIn":
                            return (
                                <SetupPage
                                    {...frame}
                                    copy={words.browserCopy}
                                    scene="closed-lock"
                                    status={{ busy: true, label: words.waitingBrowser }}
                                    title={words.signingInTitle}
                                />
                            );
                        case "email":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        busy: view.busy,
                                        disabled: view.email.trim() === "" || Boolean(view.wait),
                                        label: words.sendCode,
                                        onSelect: props.onEmailCodeSend,
                                    }}
                                    copy={words.emailCopy}
                                    // Every step of signing in wears the lock, its title on one line.
                                    scene="closed-lock"
                                    title={words.email}
                                >
                                    <div className="happy-cloud-connect__column">
                                        <TextField
                                            aria-label={words.emailLabel}
                                            autoComplete="email"
                                            autoFocus
                                            className="happy-cloud-connect__handle"
                                            disabled={view.busy}
                                            fullWidth
                                            inputMode="email"
                                            onSubmit={props.onEmailCodeSend}
                                            onValueChange={props.onEmailChange}
                                            placeholder={t().onboarding.examples.email}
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
                                        label: t().common.action.signIn,
                                        onSelect: props.onEmailCodeVerify,
                                    }}
                                    copy={messageParts(words.codeSentTo, {
                                        email: (
                                            <strong className="happy-cloud-connect__email">
                                                {view.email}
                                            </strong>
                                        ),
                                    })}
                                    // Every step of signing in wears the lock, its title on one line.
                                    scene="closed-lock"
                                    title={words.checkEmail}
                                >
                                    <div className="happy-cloud-connect__column">
                                        <TextField
                                            aria-label={words.code}
                                            autoComplete="one-time-code"
                                            autoFocus
                                            className="happy-cloud-connect__handle happy-cloud-connect__code"
                                            disabled={view.busy}
                                            fullWidth
                                            inputMode="numeric"
                                            name="one-time-code"
                                            onSubmit={props.onEmailCodeVerify}
                                            onValueChange={props.onEmailCodeChange}
                                            placeholder={words.code}
                                            size="large"
                                            value={view.code}
                                        />
                                        <p
                                            className="happy-cloud-connect__hint"
                                            data-tone={view.error ? "problem" : undefined}
                                            role="status"
                                        >
                                            {emailHint(view.error, view.wait) ??
                                                (view.resent ? words.newCodeSent : undefined)}
                                        </p>
                                        <div className="happy-cloud-connect__links">
                                            <Button
                                                disabled={view.busy || view.resendIn > 0 || waiting}
                                                loading={view.resending}
                                                onClick={props.onEmailCodeResend}
                                                variant="ghost"
                                            >
                                                {view.resendIn > 0
                                                    ? words.resendIn({
                                                          time: countdown(view.resendIn),
                                                      })
                                                    : words.resend}
                                            </Button>
                                            <Button
                                                disabled={view.busy}
                                                onClick={props.onEmailChangeOpen}
                                                variant="ghost"
                                            >
                                                {words.changeEmail}
                                            </Button>
                                        </div>
                                    </div>
                                </SetupPage>
                            );
                        }
                        case "servers": {
                            const joining = view.joining !== undefined;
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
                                                  label: t().common.action.tryAgain,
                                                  onSelect: props.onServersRetry,
                                              },
                                          }
                                        : {})}
                                    // An account on no server never lands here: it
                                    // goes straight to creating its first.
                                    copy={words.serversCopy}
                                    placement="centered"
                                    {...(view.servers.status === "loading"
                                        ? { status: { busy: true, label: words.loadingServers } }
                                        : view.servers.status === "error"
                                          ? { status: { label: view.servers.message } }
                                          : {})}
                                    title={words.serversTitle}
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
                                                                : words.signedInToCloud}
                                                        </span>
                                                    </span>
                                                </div>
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
                                                                    {server.onboarding
                                                                        ? words.serverOnboardingTitle
                                                                        : server.displayName}
                                                                </span>
                                                                <span className="happy-cloud-connect__server-detail">
                                                                    {server.onboarding
                                                                        ? words.serverNeedsOnboarding
                                                                        : server.private
                                                                          ? words.serverPrivate
                                                                          : `@${server.name}`}
                                                                </span>
                                                            </span>
                                                            <Button
                                                                aria-label={
                                                                    server.onboarding
                                                                        ? words.continueNamed({
                                                                              server: server.displayName,
                                                                          })
                                                                        : server.inApp
                                                                          ? words.openNamed({
                                                                                server: server.displayName,
                                                                            })
                                                                          : words.joinNamed({
                                                                                server: server.displayName,
                                                                            })
                                                                }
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
                                                                {server.onboarding
                                                                    ? t().common.action.continue
                                                                    : server.inApp
                                                                      ? t().common.action.open
                                                                      : words.join}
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
                                                {words.createOwn}
                                            </Button>
                                        </div>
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
                            // bar and no way to skip it.
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        busy: view.busy,
                                        disabled: view.availability !== "available",
                                        label: t().common.action.create,
                                        onSelect: props.onCreate,
                                    }}
                                    // Back works while the server is made and
                                    // connected, too.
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
                                                          add: words.setAvatar,
                                                          change: words.changeAvatar,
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
                                    copy={(view.back ? words.nameNew : words.nameFirst)({
                                        later: cloudOnboardingChangeLater(),
                                    })}
                                    placement="top"
                                    {...(props.createSteps
                                        ? {
                                              steps: cloudOnboardingStepsBar(
                                                  props.createSteps,
                                                  "server",
                                              ),
                                          }
                                        : {})}
                                    title={words.createTitle}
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
                        case "chat":
                            return (
                                <CloudOnboardingChat
                                    appearance={props.appearance}
                                    {...(props.chat ?? CHAT_STARTING)}
                                />
                            );
                        case "banned":
                            // The words are the phones', and the same as where a
                            // suspended server stands in its own place.
                            return (
                                <SetupPage
                                    {...frame}
                                    copy={t().onboarding.cloudServerAccess.bannedCopy}
                                    scene="closed-lock"
                                    title={t().onboarding.cloudServerAccess.bannedTitle}
                                />
                            );
                        case "failed":
                            return (
                                <SetupPage
                                    {...frame}
                                    action={{
                                        autoFocus: true,
                                        label: t().common.action.tryAgain,
                                        onSelect: props.onContinue,
                                    }}
                                    copy={view.message}
                                    scene="snail"
                                    title={words.connectFailed}
                                />
                            );
                    }
                })()}
                {/* The top-right corner, the same on every Cloud step: ⋯ with Get
                    help, as on the phones, then the close button where the sheet
                    is over the app. */}
                <div className="happy-cloud-connect__corner">
                    {view.switchAccounts ? (
                        <Button variant="ghost" onClick={props.onAccountsOpen}>
                            {words.serversTitle}
                        </Button>
                    ) : null}
                    {view.kind === "accounts" && view.start ? (
                        <Button variant="ghost" onClick={dismiss}>
                            {t().common.action.back}
                        </Button>
                    ) : null}
                    <OnboardingMore
                        onExternalOpen={props.onExternalOpen}
                        signOut={view.kind === "chat"}
                    />
                    {closable ? (
                        <Button
                            aria-label={t().common.action.close}
                            className="happy-cloud-connect__close"
                            icon="close"
                            iconOnly
                            onClick={dismiss}
                            variant="ghost"
                        />
                    ) : null}
                </div>
                {confirmation &&
                view.kind === "accounts" &&
                view.profiles?.some((p) => p.id === confirmation.id) ? (
                    <ModalOverlay onDismiss={() => confirm(undefined)}>
                        <Modal
                            size="small"
                            title={t().common.action.signOut}
                            tone="danger"
                            onClose={() => confirm(undefined)}
                            footer={
                                <>
                                    <Button
                                        autoFocus
                                        variant="secondary"
                                        onClick={() => confirm(undefined)}
                                    >
                                        {t().common.action.cancel}
                                    </Button>
                                    <Button
                                        variant="danger"
                                        onClick={() => {
                                            confirm(undefined);
                                            props.onAccountSignOut?.(confirmation.id);
                                        }}
                                    >
                                        {t().common.action.signOut}
                                    </Button>
                                </>
                            }
                        >
                            <div className="happy-cloud-connect__account-confirm">
                                <strong>{confirmation.label}</strong>
                                {words.accountSignOutWarning}
                            </div>
                        </Modal>
                    </ModalOverlay>
                ) : null}
                {view.replacement ? (
                    <ModalOverlay onDismiss={() => props.onReplacementAnswer?.(false)}>
                        <Modal
                            size="small"
                            title={words.replaceTitle}
                            tone="danger"
                            onClose={() => props.onReplacementAnswer?.(false)}
                            footer={
                                <>
                                    <Button
                                        autoFocus
                                        variant="secondary"
                                        onClick={() => props.onReplacementAnswer?.(false)}
                                    >
                                        {t().common.action.cancel}
                                    </Button>
                                    <Button
                                        variant="danger"
                                        onClick={() => props.onReplacementAnswer?.(true)}
                                    >
                                        {words.replace}
                                    </Button>
                                </>
                            }
                        >
                            {words.replaceBody({
                                server: view.replacement.serverName,
                                account: view.replacement.accountLabel,
                            })}
                        </Modal>
                    </ModalOverlay>
                ) : null}
            </WindowOverlayHostContext>
            <div className="happy-cloud-connect__overlays" ref={overlaysSet} />
        </div>
    );
}
