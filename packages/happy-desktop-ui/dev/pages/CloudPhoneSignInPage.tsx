import { CloudConnectScreen } from "../../src/CloudConnectScreen";
import { CloudPhoneSignInScreen, type CloudPhoneSignInState } from "../../src/CloudPhoneSignIn";
import { OnboardingHelp } from "../../src/OnboardingHelp";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. */
export const componentNumber = "C-397";

const noop = () => undefined;

/** The window Happy opens at, and the smallest one it allows. */
const windows = [
    { id: "default", width: 1100, height: 760 },
    { id: "minimum", width: 720, height: 640 },
] as const;

/*
 * A code as the shell makes it, from bytes that are no secret: the request ID
 * and QR secret of bytes 0..31 and 32..63. The clock is fixed, so the
 * countdown reads the same in every capture.
 */
const link =
    "https://link.happy.page/#1/signin?frLzdgk-R0CpBWbVjPvy66LE7D91sHAE8eo1PteO1mE.AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8";
const now = 1_755_400_000_000;

/**
 * The pages in the order they are met: the introduction with its two ways to
 * sign in, the code, then signing in on this computer; then the same over the
 * app, from the sidebar's "+".
 */
const screens: readonly {
    readonly appearance?: ThemeMode;
    readonly id: string;
    readonly label: string;
    readonly state: CloudPhoneSignInState | "intro" | "desktop-only";
    /** Over the app: the close button stands in the corner at every step. */
    readonly overApp?: true;
}[] = [
    {
        id: "intro",
        label: "Happy Cloud introduces itself over the two ways to sign in · no code is made yet",
        state: "intro",
    },
    {
        appearance: "light",
        id: "intro-light",
        label: "The two ways to sign in · light appearance",
        state: "intro",
    },
    { id: "making", label: "Show QR code · code on its way", state: { kind: "making" } },
    {
        id: "code",
        label: "Code on screen",
        state: { kind: "code", link, expiresAt: now + 272_000, now },
    },
    {
        appearance: "light",
        id: "code-light",
        label: "Code on screen · light appearance",
        state: { kind: "code", link, expiresAt: now + 272_000, now },
    },
    { id: "expired", label: "Code expired", state: { kind: "expired" } },
    {
        id: "failed",
        label: "Signing in didn’t work",
        state: { kind: "failed", message: "Happy Cloud isn’t reachable right now." },
    },
    {
        id: "signed-in",
        label: "A phone approved",
        state: { kind: "signedIn", serverName: "acme", accountLabel: "ada@example.com" },
    },
    {
        id: "signed-in-opening",
        label: "A phone approved · opening the server",
        state: {
            kind: "signedIn",
            serverName: "acme",
            accountLabel: "ada@example.com",
            continuing: true,
        },
    },
    {
        id: "signed-in-problem",
        label: "A phone approved · the server did not open",
        state: {
            kind: "signedIn",
            serverName: "acme",
            accountLabel: "ada@example.com",
            problem: "Happy couldn’t finish opening this server.",
        },
    },
    {
        appearance: "light",
        id: "signed-in-light",
        label: "A phone approved · light appearance",
        state: { kind: "signedIn", serverName: "acme", accountLabel: "ada@example.com" },
    },
    {
        id: "desktop-only",
        label: "Sign in on this computer · the ways to sign in, not introduced again",
        state: "desktop-only",
    },
    {
        id: "add-intro",
        label: "From the sidebar’s “+” · the same introduction and two ways over the app, with Close",
        overApp: true,
        state: "intro",
    },
    {
        id: "add-code",
        label: "From the sidebar’s “+” · code on screen, with Close",
        overApp: true,
        state: { kind: "code", link, expiresAt: now + 272_000, now },
    },
    {
        id: "add-signed-in",
        label: "From the sidebar’s “+” · a phone approved, with Close",
        overApp: true,
        state: { kind: "signedIn", serverName: "acme", accountLabel: "ada@example.com" },
    },
    {
        id: "add-desktop-only",
        label: "From the sidebar’s “+” · sign in on this computer, with Close",
        overApp: true,
        state: "desktop-only",
    },
];

/** These screens are fixed windows: each is contained in its specimen. */
const contained = {
    height: "100%",
    overflow: "hidden",
    position: "relative",
    transform: "translateZ(0)",
    width: "100%",
} as const;

export function CloudPhoneSignInPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Signing this computer in to Happy Cloud from a phone that is already signed in. Choosing Happy Cloud opens its introduction (C-336's slides) over two ways to sign in that weigh the same, two tiles with nothing drifting beside them: Sign in on this computer, and Show QR code. A code is made only when Show QR code is pressed. Then one code in one fixed room, with every state of the sign-in in the code's own place, and signing in on this computer instead always under it. Either way to this computer opens C-336's ways to sign in without the introduction again, and Back from them returns to the two ways with no code made. From the sidebar's “+” the same screens stand over the app, with a close button at every step. Each viewport is named for `pnpm blueprint:screens`."
            title="Cloud phone sign-in"
        >
            {windows.flatMap((window) =>
                screens.map((screen, index) => {
                    const number = String(index + 1).padStart(2, "0");
                    const appearance = screen.appearance ?? "dark";
                    return (
                        <FullScreenSpecimen
                            key={`${window.id}-${screen.id}`}
                            detail={`${String(window.width)} × ${String(window.height)} · ${window.id} window`}
                            label={screen.label}
                            number={number}
                            screen={`${number}-${screen.id}-${String(window.width)}x${String(window.height)}`}
                            window={window}
                        >
                            <ThemeScope mode={appearance}>
                                <div style={contained}>
                                    {screen.state === "desktop-only" ? (
                                        <CloudConnectScreen
                                            appearance={appearance}
                                            onBack={noop}
                                            onClose={noop}
                                            onContinue={noop}
                                            onCreate={noop}
                                            onCreateNameChange={noop}
                                            onCreateOpen={noop}
                                            onEmailChange={noop}
                                            onEmailChangeOpen={noop}
                                            onEmailCodeChange={noop}
                                            onEmailCodeResend={noop}
                                            onEmailCodeSend={noop}
                                            onEmailCodeVerify={noop}
                                            onEmailOpen={noop}
                                            onLogoPress={noop}
                                            onServerPick={noop}
                                            onServersRetry={noop}
                                            onSignIn={noop}
                                            onStartBack={noop}
                                            onTestLoginChange={noop}
                                            onTestPasswordChange={noop}
                                            onTestSignIn={noop}
                                            view={{
                                                kind: "welcome",
                                                emailSignIn: true,
                                                explained: true,
                                                start: true,
                                                ...(screen.overApp ? { closable: true } : {}),
                                            }}
                                        />
                                    ) : (
                                        <CloudPhoneSignInScreen
                                            appearance={appearance}
                                            help={<OnboardingHelp onExternalOpen={noop} />}
                                            onBack={noop}
                                            onContinue={noop}
                                            onDesktopOnly={noop}
                                            onCodeShow={noop}
                                            onRetry={noop}
                                            {...(screen.overApp ? { onClose: noop } : {})}
                                            view={
                                                screen.state === "intro"
                                                    ? { kind: "intro" }
                                                    : screen.state
                                            }
                                        />
                                    )}
                                </div>
                            </ThemeScope>
                        </FullScreenSpecimen>
                    );
                }),
            )}
        </ComponentPage>
    );
}
