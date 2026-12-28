import type { ReactNode } from "react";
import { CloudConnectScreen, type CloudConnectView } from "../../src/CloudConnectScreen";
import { cloudOnboardingStepsAt } from "../cloudOnboardingSteps";
import type { PictureChoice } from "../../src/PicturePicker";
import { CloudWebSignInScreen } from "../../src/CloudWebSignInScreen";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-336";

const WINDOW = { height: 760, width: 1100 } as const;
const SMALL_WINDOW = { height: 560, width: 720 } as const;
const MINIMUM_WINDOW = { height: 640, width: 960 } as const;
const noop = () => undefined;

/** Contains the fixed window inside its window-sized viewport. */
function frame(children: ReactNode) {
    return (
        <div
            style={{
                height: "100%",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            {children}
        </div>
    );
}

const ACME = {
    id: "s1",
    displayName: "Acme Corp",
    name: "acme",
    image: { thumbhash: "HAgGXxBVauaQSKZWmNmKFmhmhjAoCYMC" },
};
const GUILD = {
    id: "s2",
    displayName: "Design Guild",
    name: "design-guild",
};
const CREATE_PICTURE: PictureChoice = {
    opening: false,
    onChoose: noop,
    onCropCancel: noop,
    onCropConfirm: noop,
};
/** The create step's random pick, fixed here so every specimen wears the same one. */
const CREATE_SEED = "0193f2a4-7c1e-7d3b-9a52-3e8f1c6b2d40";

const SPECIMENS: readonly {
    readonly label: string;
    readonly detail: string;
    readonly view: CloudConnectView;
    readonly window?: { readonly width: number; readonly height: number };
    /** There is already something to work in: a joined reservation offers nothing to press. */
    readonly usable?: boolean;
}[] = [
    {
        label: "Grouped servers",
        detail: "The same team under two owners, two private servers and independent server actions",
        view: {
            kind: "accounts",
            protectedStorage: true,
            profiles: [
                {
                    id: "alex",
                    email: "alex@example.com",
                    name: "Alex Parker",
                    status: "ready",
                    servers: [
                        {
                            id: "alex-private",
                            name: "alex-studio",
                            displayName: "Alex’s studio",
                            private: true,
                            inApp: true,
                        },
                        { id: "shared", name: "northstar", displayName: "Northstar", inApp: true },
                    ],
                },
                {
                    id: "jamie",
                    email: "jamie@example.org",
                    name: "Jamie Chen",
                    status: "ready",
                    servers: [
                        {
                            id: "jamie-private",
                            name: "jamie-lab",
                            displayName: "Jamie’s lab",
                            private: true,
                            inApp: true,
                        },
                        { id: "shared", name: "northstar", displayName: "Northstar" },
                    ],
                },
            ],
        },
    },
    {
        label: "First server",
        detail: "A saved account can create its first server on this computer and then link a phone",
        view: {
            kind: "accounts",
            protectedStorage: true,
            start: true,
            profiles: [
                {
                    id: "alex",
                    email: "alex@example.com",
                    name: "Alex Parker",
                    status: "ready",
                    servers: [],
                },
            ],
        },
    },
    {
        label: "Account states",
        detail: "Loaded, retrying, signed out and empty groups can coexist",
        view: {
            kind: "accounts",
            protectedStorage: true,
            start: true,
            profiles: [
                {
                    id: "a",
                    email: "alex@example.com",
                    name: "Alex Parker",
                    status: "ready",
                    servers: [
                        { id: "shared", name: "northstar", displayName: "Northstar", inApp: true },
                    ],
                },
                {
                    id: "b",
                    email: "sam@example.com",
                    username: "sam",
                    status: "failed",
                    servers: [],
                },
                { id: "c", email: "jules@example.com", status: "expired", servers: [] },
                { id: "d", email: "chris@example.com", status: "ready", servers: [] },
                { id: "e", email: "lee@example.com", status: "loading", servers: [] },
            ],
        },
    },
    {
        label: "Welcome",
        detail: "Happy Cloud slides, like the first launch · Sign in with Apple or GitHub, or Back",
        view: { kind: "welcome" },
    },
    {
        label: "Welcome remembered",
        detail: "the last sign-in on this device · Last used on its way",
        view: {
            kind: "welcome",
            emailSignIn: true,
            remembered: { email: "steve@example.com", method: "github" },
        },
    },
    {
        label: "Welcome from start",
        detail: "the start page's Connect to Happy Cloud · Back to it, no close button",
        view: { kind: "welcome", start: true },
    },
    {
        label: "Test sign-in",
        detail: "revealed by pressing the logo ten times",
        view: { kind: "welcome", testSignIn: { login: "qa-desktop", password: "secret" } },
    },
    {
        label: "Test sign-in wrong",
        detail: "the accounts service refused the login",
        view: {
            kind: "welcome",
            testSignIn: {
                login: "qa-desktop",
                password: "",
                error: "That login or password is wrong.",
            },
        },
    },
    {
        label: "Welcome with email",
        detail: "the shell can sign in by emailed code · Continue with email under the others",
        view: { kind: "welcome", emailSignIn: true },
    },
    {
        label: "Welcome with QR",
        detail: "A phone already signed in to a server can approve this computer",
        view: { kind: "welcome", emailSignIn: true, deviceSignIn: true },
    },
    {
        label: "Welcome with QR remembered",
        detail: "the same, with the last sign-in's way marked",
        view: {
            kind: "welcome",
            emailSignIn: true,
            deviceSignIn: true,
            remembered: { email: "steve@example.com", method: "github" },
        },
    },
    {
        label: "QR code coming",
        detail: "Show QR code · the code's square and the emoji held while it is on its way",
        view: { kind: "deviceCode" },
    },
    {
        label: "QR code",
        detail: "the code a signed-in phone scans, over the four emoji it will show",
        view: {
            kind: "deviceCode",
            code: {
                link: "https://link.happy.page/#1/sign-in?Qw2v8n0p1aZ3xK4cR7tY5uE6iO9pL2sD8fG1hJ3kM0n",
                emoji: ["🦊", "🌵", "🚀", "🍩"],
            },
        },
    },
    {
        label: "QR claimed",
        detail: "a phone scanned it · Confirm on your phone, the emoji to check",
        view: { kind: "deviceClaimed", emoji: ["🦊", "🌵", "🚀", "🍩"] },
    },
    {
        label: "QR signing in",
        detail: "the phone approved · signing in, then into the server",
        view: { kind: "deviceSigningIn", accountLabel: "steve@example.com", serverName: "acme" },
    },
    {
        label: "QR signed in",
        detail: "this computer is signed in · the server opening",
        view: {
            kind: "deviceSigningIn",
            accountLabel: "steve@example.com",
            serverName: "acme",
            signedIn: true,
        },
    },
    {
        label: "Replace saved sign-in",
        detail: "the selected account would replace a sign-in on this computer",
        view: {
            kind: "servers",
            account: { email: "steve@example.com" },
            servers: { status: "ready", servers: [{ ...ACME, inApp: true }] },
            replacement: { serverName: ACME.name, accountLabel: "steve@example.com" },
        },
    },
    {
        label: "QR expired",
        detail: "the code ran out · Get a new code, or Back",
        view: { kind: "deviceEnded", reason: "expired" },
    },
    {
        label: "QR cancelled",
        detail: "the phone cancelled · Cancelled on your phone, Get a new code, or Back",
        view: { kind: "deviceEnded", reason: "cancelled" },
    },
    {
        label: "QR failed",
        detail: "the phone's answer could not be checked or redeemed · Get a new code, or Back",
        view: {
            kind: "deviceEnded",
            reason: "failed",
            message: "Your phone's answer couldn't be checked. Try again with a new code.",
        },
    },
    {
        label: "Email",
        detail: "Continue with email · the address a code goes to",
        view: { kind: "email", email: "steve@example.com" },
    },
    {
        label: "Email sending",
        detail: "the code is being sent",
        view: { kind: "email", email: "steve@example.com", busy: true },
    },
    {
        label: "Email refused",
        detail: "the accounts service said the address is not one",
        view: {
            kind: "email",
            email: "steve@",
            error: "That email address doesn't look right.",
        },
    },
    {
        label: "Email code",
        detail: "the code step · Resend after its cooldown, Change email",
        view: { kind: "emailCode", email: "steve@example.com", code: "", resendIn: 42 },
    },
    {
        label: "Email code wrong",
        detail: "the accounts service refused the code · Resend offered again",
        view: {
            kind: "emailCode",
            email: "steve@example.com",
            code: "123456",
            resendIn: 0,
            error: "That code is wrong or has expired.",
        },
    },
    {
        label: "Email code resent",
        detail: "a fresh code went out · Resend counts down again",
        view: {
            kind: "emailCode",
            email: "steve@example.com",
            code: "",
            resendIn: 60,
            resent: true,
        },
    },
    {
        label: "Email rate limited",
        detail: "too many tries · the wait counts down, Sign in and Resend wait with it",
        view: {
            kind: "emailCode",
            email: "steve@example.com",
            code: "123456",
            resendIn: 0,
            error: "Too many tries.",
            wait: 42,
        },
    },
    {
        label: "Signing in",
        detail: "the account sign-in is open in the browser",
        view: { kind: "signingIn" },
    },
    {
        label: "Servers loading",
        detail: "the account is signed in; its servers are on the way",
        view: { kind: "servers", servers: { status: "loading" } },
    },
    {
        label: "Servers",
        detail: "the account's servers to join, or bootstrap a new one from its button; an invite's link adds its server",
        view: {
            kind: "servers",
            servers: { status: "ready", servers: [ACME, GUILD] },
        },
    },
    {
        label: "Servers error",
        detail: "the account's servers could not be read · Try again reads them again",
        view: {
            kind: "servers",
            servers: {
                status: "error",
                message:
                    "Happy couldn't connect to Happy Cloud. Check your internet connection and try again.",
            },
        },
    },
    {
        label: "Servers offline",
        detail: "the device has no network: the network is blamed, never Happy Cloud",
        view: {
            kind: "servers",
            servers: {
                status: "error",
                message: "You're offline. Connect to the internet and try again.",
            },
        },
    },
    {
        label: "Servers account",
        detail: "who is signed in, said with the list in the same answer · one already in this app opens",
        view: {
            kind: "servers",
            servers: { status: "ready", servers: [{ ...ACME, inApp: true }, GUILD] },
            account: { email: "steve@example.com", name: "Steve" },
        },
    },
    {
        label: "Servers private and onboarding",
        detail: "a server whose onboarding is open sits first and says so · then the person's private server · then the team servers",
        view: {
            kind: "servers",
            servers: {
                status: "ready",
                servers: [
                    { ...ACME, onboarding: true },
                    {
                        id: "me",
                        displayName: "Personal",
                        name: "me-abcdefghijklmnopqrstuvwxyz",
                        private: true,
                    },
                    GUILD,
                ],
            },
            account: { email: "steve@example.com", name: "Steve" },
        },
    },
    {
        label: "Servers joining",
        detail: "one server is being connected on its button · Back leaves it for the list · the others wait",
        view: {
            kind: "servers",
            servers: { status: "ready", servers: [ACME, GUILD] },
            joining: GUILD.id,
            account: { email: "steve@example.com" },
        },
    },
    {
        label: "Create first",
        detail: "no servers yet, so create leads",
        view: {
            kind: "create",
            name: "",
            placeholderSeed: CREATE_SEED,
            availability: "idle",
            back: false,
        },
    },
    {
        label: "Waitlist",
        detail: "an account on no server reserves its handle and joins the waitlist",
        view: {
            kind: "create",
            name: "",
            placeholderSeed: CREATE_SEED,
            availability: "idle",
            back: false,
            waitlist: { email: "you@x.com" },
        },
    },
    {
        label: "Waitlist available",
        detail: "the handle is free · Reserve and join waitlist",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: false,
            waitlist: { email: "you@x.com" },
        },
    },
    {
        label: "Waitlist joined",
        detail: "reserved in place · field Secured, message me with Email, X and Discord, Set up Happy where Reserve stood · nothing moved",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: false,
            waitlist: { email: "you@x.com", joined: true },
        },
    },
    {
        label: "Waitlist joined something usable",
        detail: "local Happy or another server is there · no call to action, only close",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: false,
            waitlist: { email: "you@x.com", joined: true },
        },
        usable: true,
    },
    {
        label: "Waitlist joined no email",
        detail: "the account's address is not known · I'll hold it until your turn",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: false,
            waitlist: { joined: true },
        },
    },
    {
        label: "Waitlist joined from the welcome",
        detail: "a reservation in the welcome's place · Back to the account's servers, which list it",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: false,
            start: true,
            waitlist: { email: "you@x.com", joined: true },
        },
    },
    {
        label: "Waitlist joined minimum window",
        detail: "960×640 · the words, field and action fit",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: false,
            waitlist: { email: "you@x.com", joined: true },
        },
        window: MINIMUM_WINDOW,
    },
    {
        label: "Waitlist minimum window",
        detail: "960×640 · the words, field and action fit without scrolling",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: false,
            waitlist: { email: "you@x.com" },
        },
        window: MINIMUM_WINDOW,
    },
    {
        label: "Waitlist failed",
        detail: "reserving failed · the notice at the foot",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: false,
            waitlist: { email: "you@x.com" },
            error: "Couldn’t join the waitlist, so @acme isn’t reserved yet. Try again.",
        },
    },
    {
        label: "Create available",
        detail: "the accounts service said the name is free",
        view: {
            kind: "create",
            name: "acme-labs",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: true,
        },
    },
    {
        label: "Create taken",
        detail: "the name belongs to another server",
        view: {
            kind: "create",
            name: "acme",
            placeholderSeed: CREATE_SEED,
            availability: "taken",
            back: true,
        },
    },
    {
        label: "Create busy",
        detail: "the server is being created",
        view: {
            kind: "create",
            name: "acme-labs",
            placeholderSeed: CREATE_SEED,
            availability: "available",
            back: true,
            busy: true,
        },
    },
    {
        label: "Failed",
        detail: "the account sign-in did not finish",
        view: { kind: "failed", message: "Signing in didn’t finish. Try again." },
    },
    {
        label: "Connect failed",
        detail: "the server exists but connecting did not go through · Try again asks it again, Back lists it",
        view: { kind: "failed", message: "Happy couldn't finish signing in to this server." },
    },
    {
        label: "Banned",
        detail: "the server chosen is suspended · said here before anything closes · Back to the servers",
        view: { kind: "banned" },
    },
    {
        label: "Small window",
        detail: "720×560 · the page scrolls rather than clipping",
        view: {
            kind: "servers",
            servers: { status: "ready", servers: [ACME, GUILD] },
        },
        window: SMALL_WINDOW,
    },
];

export function CloudConnectScreenPage() {
    const specimens = (["light", "dark"] as const).flatMap((mode) =>
        SPECIMENS.map((specimen) => ({ ...specimen, mode })),
    );
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The sidebar's + to Happy Cloud, full window on the onboarding sky: welcome, account sign-in, servers, create, connecting, connected."
            title="CloudConnectScreen"
        >
            {specimens.map((specimen, index) => {
                const number = String(index + 1).padStart(2, "0");
                const slug = specimen.label.toLowerCase().replace(/ /gu, "-");
                return (
                    <FullScreenSpecimen
                        detail={`${specimen.mode} · ${specimen.detail}`}
                        key={`${specimen.mode}-${specimen.label}`}
                        label={`${specimen.label} · ${specimen.mode}`}
                        number={number}
                        screen={`${number}-${slug}-${specimen.mode}`}
                        window={specimen.window ?? WINDOW}
                    >
                        {frame(
                            <ThemeScope mode={specimen.mode}>
                                <CloudConnectScreen
                                    appearance={specimen.mode}
                                    onClose={noop}
                                    onContinue={noop}
                                    onSignIn={noop}
                                    onCreate={noop}
                                    onCreateNameChange={noop}
                                    onCreateOpen={noop}
                                    onLogoPress={noop}
                                    onTestLoginChange={noop}
                                    onTestPasswordChange={noop}
                                    onTestSignIn={noop}
                                    onEmailOpen={noop}
                                    onEmailChange={noop}
                                    onEmailCodeSend={noop}
                                    onEmailCodeChange={noop}
                                    onEmailCodeVerify={noop}
                                    onEmailCodeResend={noop}
                                    onEmailChangeOpen={noop}
                                    onServerPick={noop}
                                    onServersRetry={noop}
                                    onDeviceSignInOpen={noop}
                                    onDeviceCodeRenew={noop}
                                    {...(specimen.usable ? {} : { local: { onOpen: noop } })}
                                    view={specimen.view}
                                    // The create step as the app draws it: a picture
                                    // to choose and step 0 of the server's setup.
                                    {...(specimen.view.kind === "create"
                                        ? {
                                              picture: CREATE_PICTURE,
                                              createSteps: cloudOnboardingStepsAt("server"),
                                          }
                                        : {})}
                                />
                            </ThemeScope>,
                        )}
                    </FullScreenSpecimen>
                );
            })}
            {(
                [
                    [
                        "web-signed-out",
                        "Web · signed out",
                        "the web app with no sign-in",
                        undefined,
                    ],
                    [
                        "web-test-sign-in",
                        "Web · test sign-in",
                        "revealed by pressing the page ten times, after a refusal",
                        {
                            login: "qa-desktop-profile",
                            password: "",
                            error: "That login or password is wrong.",
                        },
                    ],
                ] as const
            ).map(([slug, label, detail, test], index) => {
                const number = String(specimens.length + index + 1).padStart(2, "0");
                return (
                    <FullScreenSpecimen
                        detail={detail}
                        key={slug}
                        label={label}
                        number={number}
                        screen={`${number}-${slug}`}
                        window={WINDOW}
                    >
                        {frame(
                            <CloudWebSignInScreen
                                appearance="system"
                                device="computer"
                                onScreenPress={noop}
                                server={{ name: "Acme" }}
                                onSignIn={noop}
                                onTestLoginChange={noop}
                                onTestPasswordChange={noop}
                                onTestSignIn={noop}
                                {...(test ? { testSignIn: test } : {})}
                            />,
                        )}
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
