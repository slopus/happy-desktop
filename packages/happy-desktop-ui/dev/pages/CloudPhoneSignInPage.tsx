import { CloudConnectScreen, CloudIntroScreen } from "../../src/CloudConnectScreen";
import { cloudPhoneSignInPage, type CloudPhoneSignInState } from "../../src/CloudPhoneSignIn";
import { OnboardingHelp } from "../../src/OnboardingHelp";
import { SetupPage } from "../../src/SetupPage";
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

/** The pages in the order they are met: the introduction, the code, then signing in here instead. */
const screens: readonly {
    readonly appearance?: ThemeMode;
    readonly id: string;
    readonly label: string;
    readonly state: CloudPhoneSignInState | "intro" | "desktop-only";
}[] = [
    {
        id: "intro",
        label: "Happy Cloud introduces itself · no code is made yet",
        state: "intro",
    },
    { id: "making", label: "Continue · code on its way", state: { kind: "making" } },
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
        label: "Sign in on this desktop only · the ways to sign in, not introduced again",
        state: "desktop-only",
    },
];

/** The Cloud's own screen is a fixed window: contained in its specimen. */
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
            summary="Signing this computer in to Happy Cloud from a phone that is already signed in. Choosing Happy Cloud opens its introduction (C-336's slides, with Continue); the code is made only once that is left. Then one code in one fixed room, with every state of the sign-in in the code's own place, and signing in on this desktop only always under it, which opens C-336's ways to sign in without the introduction again. Each viewport is named for `pnpm blueprint:screens`."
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
                                {screen.state === "intro" ? (
                                    <CloudIntroScreen
                                        appearance={appearance}
                                        onBack={noop}
                                        onContinue={noop}
                                    />
                                ) : screen.state === "desktop-only" ? (
                                    <div style={contained}>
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
                                            onTestLoginChange={noop}
                                            onTestPasswordChange={noop}
                                            onTestSignIn={noop}
                                            view={{
                                                kind: "welcome",
                                                emailSignIn: true,
                                                explained: true,
                                                start: true,
                                            }}
                                        />
                                    </div>
                                ) : (
                                    <SetupPage
                                        {...cloudPhoneSignInPage({
                                            appearance,
                                            help: <OnboardingHelp onExternalOpen={noop} />,
                                            onBack: noop,
                                            onContinue: noop,
                                            onDesktopOnly: noop,
                                            onRetry: noop,
                                            state: screen.state,
                                        })}
                                    />
                                )}
                            </ThemeScope>
                        </FullScreenSpecimen>
                    );
                }),
            )}
        </ComponentPage>
    );
}
