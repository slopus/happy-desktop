import type { ReactNode } from "react";
import { CloudConnectScreen, type CloudConnectView } from "../../src/CloudConnectScreen";
import type { CloudOnboardingStep } from "../../src/CloudOnboardingScreen";
import { OnboardingMore } from "../../src/OnboardingHelp";
import { ThemeScope } from "../../src/ThemeScope";
import type { WelcomeSlide } from "../../src/WelcomeDeck";
import { WelcomeScreen } from "../../src/WelcomeScreen";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The page plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-065";

const noop = () => undefined;

/** The window Happy opens at, and the smallest one it allows. */
const windows = [
    { id: "default", width: 1280, height: 792 },
    { id: "minimum", width: 760, height: 670 },
] as const;

/* The app's deck, word for word, so the welcome reads as it ships. */
const slides: readonly WelcomeSlide[] = [
    {
        art: { kind: "logo" },
        copy: "Happy integrates models, teams, and compute into one open-source app.",
        id: "happy",
        title: "Any model. Your team. One app.",
    },
    {
        art: { kind: "scene", name: "alien-monster" },
        copy: "Bring your team into one session with every agent. Anyone can share context, steer the conversation, approve decisions, and take over in real time.",
        id: "team",
        title: "Natively multiplayer",
    },
    {
        art: { kind: "scene", name: "llama" },
        copy: "Let Claude plan, Codex build, and Grok review—or run them side by side and compare. The context stays together across every handoff.",
        id: "mix",
        title: "One app. Every agent.",
    },
    {
        art: { kind: "scene", name: "wand" },
        copy: "Happy is open source and built to be changed. Run it on your hardware, in your cloud, or in ours—then change Happy to fit your team’s needs.",
        id: "open",
        title: "Yours to run. Yours to change.",
    },
];

/**
 * The welcome as the window shows it: on first launch and whenever nothing
 * is left to work in (`waitlisted` tags Happy Cloud), or, as `sheet`, over
 * the app from the sidebar's "+", with a close button; there `localReady`
 * says this computer already runs Happy.
 */
function welcome(
    appearance: "dark" | "light",
    initial: "local" | "cloud",
    options: {
        waitlisted?: boolean;
        sheet?: boolean;
        localReady?: boolean;
        /** Local's setup asked to start, or refused. */
        setup?: "busy" | "failed";
    } = {},
) {
    const screen = (
        <WelcomeScreen
            appearance={appearance}
            backdrop={{ kind: "sky" }}
            menu={<OnboardingMore onExternalOpen={noop} />}
            {...(options.sheet ? { onClose: noop } : { onAppearanceChange: noop })}
            slides={slides}
            ways={{
                initial,
                label: "Where Happy runs",
                resume: { label: "Resume mobile onboarding", mark: "happy-cloud", onAction: noop },
                status:
                    options.setup === "failed"
                        ? {
                              text: "Happy could not start setting up Happy Agent. The download server did not answer.",
                              tone: "problem",
                          }
                        : options.setup === "busy"
                          ? { text: "Starting Happy on this computer…" }
                          : null,
                ways: [
                    {
                        actionLabel: options.localReady
                            ? "Open local Happy"
                            : "Self host on this computer",
                        id: "local",
                        label: "Self Hosted",
                        ...(options.setup === "busy" ? { actionBusy: true } : {}),
                        ...(options.localReady
                            ? { note: "You already have local Happy set up." }
                            : {}),
                        onAction: noop,
                    },
                    {
                        actionLabel: "Setup Happy Cloud",
                        actionMark: "happy-cloud",
                        id: "cloud",
                        label: "Cloud",
                        onAction: noop,
                        tag: options.waitlisted ? "Beta · Waitlist" : "Beta",
                    },
                ],
            }}
        />
    );
    // Over the app the screen is fixed to the window; a transform makes the
    // specimen its window.
    return options.sheet ? (
        <div
            style={{
                height: "100%",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            {screen}
        </div>
    ) : (
        screen
    );
}

/**
 * The sheet is fixed to the window; a transform makes the specimen its window,
 * as the Cloud connect page does.
 */
/** The steps a new server's setup asks, the create step first, grouped as the app's bar groups them. */
const serverGroup = { id: "server-group", label: "Server" };
const setupGroup = { id: "setup-group", label: "AI & tools" };
const createSteps: readonly CloudOnboardingStep[] = [
    { id: "server", label: "Create your server", done: false, group: serverGroup },
    { id: "profile", label: "Profile", done: false, group: serverGroup },
    { id: "inference", label: "AI", done: false, group: setupGroup },
    { id: "plugins", label: "Tools", done: false, group: setupGroup },
    { id: "computer", label: "Computer", done: false, group: setupGroup },
    { id: "teammates", label: "Team", done: false },
    { id: "mobileApp", label: "Phone", done: false, barHidden: true },
];

/** Signed in to an account on no server yet: straight on to reserving its first's handle. */
const firstServer: CloudConnectView = {
    availability: "idle",
    back: false,
    kind: "create",
    name: "",
    placeholderSeed: "0193f2a4-7c1e-7d3b-9a52-3e8f1c6b2d40",
    start: true,
    waitlist: { email: "you@x.com" },
};

/**
 * A reservation opened from the welcome, joined, in the welcome's place: Back
 * goes to the account's servers, which list it, over the way to Happy on this
 * computer.
 */
const waitlistedAccount: CloudConnectView = {
    availability: "available",
    back: false,
    kind: "create",
    name: "acme",
    placeholderSeed: "0193f2a4-7c1e-7d3b-9a52-3e8f1c6b2d40",
    start: true,
    waitlist: { email: "you@x.com", joined: true },
};

function cloudSignIn(
    appearance: "dark" | "light",
    view: CloudConnectView = { emailSignIn: true, kind: "welcome", start: true },
) {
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
                onExternalOpen={noop}
                onLogoPress={noop}
                onServerPick={noop}
                onServersRetry={noop}
                onSignIn={noop}
                onTestLoginChange={noop}
                onTestPasswordChange={noop}
                onTestSignIn={noop}
                local={{ onOpen: noop }}
                view={view}
                {...(view.kind === "create"
                    ? {
                          createSteps,
                          picture: {
                              onChoose: noop,
                              onCropCancel: noop,
                              onCropConfirm: noop,
                              opening: false,
                          },
                      }
                    : {})}
            />
        </div>
    );
}

const screens: readonly {
    appearance: "dark" | "light";
    id: string;
    label: string;
    render: () => ReactNode;
}[] = [
    {
        appearance: "light",
        id: "start-local-light",
        label: "Welcome · Local",
        render: () => welcome("light", "local"),
    },
    {
        appearance: "dark",
        id: "start-local-dark",
        label: "Welcome · Local",
        render: () => welcome("dark", "local"),
    },
    {
        appearance: "light",
        id: "start-cloud-light",
        label: "Welcome · Happy Cloud",
        render: () => welcome("light", "cloud"),
    },
    {
        appearance: "dark",
        id: "start-cloud-dark",
        label: "Welcome · Happy Cloud",
        render: () => welcome("dark", "cloud"),
    },
    {
        appearance: "light",
        id: "cloud-sign-in-light",
        label: "Happy Cloud · sign in, from the welcome",
        render: () => cloudSignIn("light"),
    },
    {
        appearance: "dark",
        id: "cloud-sign-in-dark",
        label: "Happy Cloud · sign in, from the welcome",
        render: () => cloudSignIn("dark"),
    },
    {
        appearance: "light",
        id: "cloud-first-server-light",
        label: "Happy Cloud · signed in, no server yet: create the first",
        render: () => cloudSignIn("light", firstServer),
    },
    {
        appearance: "dark",
        id: "cloud-first-server-dark",
        label: "Happy Cloud · signed in, no server yet: create the first",
        render: () => cloudSignIn("dark", firstServer),
    },
    {
        appearance: "light",
        id: "waitlisted-light",
        label: "Nothing to work in · a server waitlisted",
        render: () => welcome("light", "cloud", { waitlisted: true }),
    },
    {
        appearance: "dark",
        id: "waitlisted-dark",
        label: "Nothing to work in · a server waitlisted",
        render: () => welcome("dark", "cloud", { waitlisted: true }),
    },
    {
        appearance: "light",
        id: "waitlisted-account-light",
        label: "Happy Cloud · waitlisted account, from the welcome",
        render: () => cloudSignIn("light", waitlistedAccount),
    },
    {
        appearance: "dark",
        id: "waitlisted-account-dark",
        label: "Happy Cloud · waitlisted account, from the welcome",
        render: () => cloudSignIn("dark", waitlistedAccount),
    },
    {
        appearance: "light",
        id: "setup-busy-light",
        label: "Local · setup starting",
        render: () => welcome("light", "local", { setup: "busy" }),
    },
    {
        appearance: "dark",
        id: "setup-failed-dark",
        label: "Local · setup could not start",
        render: () => welcome("dark", "local", { setup: "failed" }),
    },
    {
        appearance: "light",
        id: "add-light",
        label: "Sidebar + · over the app",
        render: () => welcome("light", "local", { sheet: true }),
    },
    {
        appearance: "dark",
        id: "add-dark",
        label: "Sidebar + · over the app",
        render: () => welcome("dark", "local", { sheet: true }),
    },
    {
        appearance: "light",
        id: "add-local-ready-light",
        label: "Sidebar + · local Happy already set up",
        render: () => welcome("light", "local", { localReady: true, sheet: true }),
    },
    {
        appearance: "dark",
        id: "add-local-ready-dark",
        label: "Sidebar + · local Happy already set up",
        render: () => welcome("dark", "local", { localReady: true, sheet: true }),
    },
];

export function WelcomeFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The first launch's welcome, as the phones' first screen: Happy's slides, the Local / Happy Cloud (Beta) toggle, one action whose words follow it, and ⋯ with Get help in the top-right corner. Happy Cloud's action opens its sign-in in the welcome's place, with its own five slides and the same ⋯. The same welcome comes back whenever nothing is left to work in (Happy Cloud tagged “Beta · Waitlist” while a server waits its turn), and the sidebar's + opens it over the app with a close button, Local saying when this computer already runs Happy. Each viewport is named for `pnpm blueprint:screens`."
            title="Welcome flow"
        >
            {windows.flatMap((window) =>
                screens.map((screen, index) => {
                    const number = String(index + 1).padStart(2, "0");
                    return (
                        <FullScreenSpecimen
                            key={`${window.id}-${screen.id}`}
                            detail={`${String(window.width)} × ${String(window.height)} · ${window.id} window · ${screen.appearance}`}
                            label={screen.label}
                            number={number}
                            screen={`${number}-${screen.id}-${String(window.width)}x${String(window.height)}`}
                            window={window}
                        >
                            <ThemeScope mode={screen.appearance}>{screen.render()}</ThemeScope>
                        </FullScreenSpecimen>
                    );
                }),
            )}
        </ComponentPage>
    );
}
