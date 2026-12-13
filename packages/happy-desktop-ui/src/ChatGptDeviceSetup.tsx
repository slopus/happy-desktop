import { useState } from "react";
import { AssistantMark } from "./AssistantMark";
import type { CloudOnboardingProviderDialogProps } from "./CloudOnboardingProviderDialog";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import { Switch } from "./Switch";

const SECURITY_URL = "https://chatgpt.com/settings/security#security-device-code-sign-in";

/** The first and every additional ChatGPT plan use the same device handoff. */
export function chatGptDeviceSetupShown(dialog: CloudOnboardingProviderDialogProps): boolean {
    return dialog.provider === "chatgpt" && dialog.way === "plan" && dialog.phase !== "done";
}

/** The hash can land at the top of Security. Show the whole path and the exact label. */
function SecurityExample() {
    return (
        <div
            className="happy-device-setup__example"
            role="img"
            aria-label="Example of the device code sign-in setting turned on in ChatGPT"
        >
            <div className="happy-device-setup__path">
                <AssistantMark name="openai" size={16} /> ChatGPT
                <Icon name="chevron-right" size={12} /> Security and login
                <Icon name="chevron-right" size={12} /> App security
            </div>
            <div className="happy-device-setup__setting">
                <span>Enable device code sign-in for Codex, Excel, PowerPoint, and Word</span>
                <Switch checked disabled />
            </div>
        </div>
    );
}

/** A person's confirmation, never an inference from having visited the settings URL. */
export function ChatGptDeviceSetup(props: {
    readonly dialog: CloudOnboardingProviderDialogProps;
    readonly page: Pick<SetupPageProps, "backdrop" | "steps" | "help" | "identity">;
}) {
    const { dialog, page } = props;
    const [visited, setVisited] = useState(false);
    const open = (url: string) => {
        if (dialog.onExternalOpen) dialog.onExternalOpen(url);
        else window.open(url, "_blank", "noopener,noreferrer");
    };
    const settings = () => {
        setVisited(true);
        open(SECURITY_URL);
    };
    const active = dialog.phase === "waiting" || dialog.phase === "busy";
    const signIn = dialog.phase === "waiting" ? dialog.signIn : undefined;
    const code = signIn?.userCode;
    const [copyFailed, setCopyFailed] = useState(false);
    const [opened, setOpened] = useState(false);
    const showSettings = !visited && !dialog.error;
    const team = dialog.saveTo === "team";
    const start = {
        label: dialog.error ? "Get a new code" : "It’s on, get my code",
        onSelect: () => {
            setOpened(false);
            setCopyFailed(false);
            dialog.onSignInStart();
        },
    };
    const authorize = () => {
        if (!signIn || !code) return;
        setOpened(true);
        if (!opened) {
            if (!navigator.clipboard) setCopyFailed(true);
            else void navigator.clipboard.writeText(code).catch(() => setCopyFailed(true));
        }
        open(signIn.url);
    };
    const frame = {
        ...page,
        back: { label: "Back", onSelect: dialog.onClose },
        className: "happy-cloud-onboarding happy-cloud-onboarding--wide",
        placement: "stack" as const,
    };
    const openSettings = { label: "Open ChatGPT settings", onSelect: settings };
    const providers = { label: "Back to providers", onSelect: dialog.onClose };
    if (active && !code) {
        // A browser handoff from an existing session cannot be substituted for a device code.
        const waiting =
            dialog.waiting ??
            (opened ? "Checking your sign-in…" : "Getting your code from OpenAI…");
        return (
            <SetupPage
                {...frame}
                action={
                    signIn ? providers : { label: "Connecting…", busy: true, onSelect: authorize }
                }
                title={signIn ? "No device code received" : "Connecting to ChatGPT"}
                transitionKey="device-waiting"
            >
                <span className="happy-device-setup__status" role="status">
                    {signIn ? "Go back and try again to request a device code." : waiting}
                </span>
            </SetupPage>
        );
    }
    if (code) {
        return (
            <SetupPage
                {...frame}
                action={{
                    label: opened ? "Open OpenAI again" : "Copy code and open OpenAI",
                    onSelect: authorize,
                }}
                copy="Enter this code only on OpenAI’s site. Never share it."
                secondary={openSettings}
                title="Finish signing in with OpenAI"
                transitionKey="device-code"
            >
                <div className="happy-device-setup" data-happy-desktop-ui="chatgpt-device-setup">
                    <div
                        className="happy-cloud-provider-code"
                        data-happy-desktop-ui="cloud-onboarding-provider-code"
                    >
                        <span className="happy-cloud-provider-code__value">{code}</span>
                        <CopyButton
                            caption="Copy"
                            copiedCaption="Copied"
                            label="Copy code"
                            text={code}
                            onCopy={() => setCopyFailed(false)}
                        />
                    </div>
                    <span className="happy-device-setup__status" role="status">
                        {copyFailed
                            ? "Copy didn’t work. Type the code above on OpenAI’s site."
                            : opened
                              ? "Waiting for OpenAI. Happy will finish automatically once you approve."
                              : "Paste the code and approve the account you just checked. Happy will finish automatically."}
                    </span>
                </div>
            </SetupPage>
        );
    }
    return (
        <SetupPage
            {...frame}
            action={showSettings ? openSettings : start}
            copy="If device codes are off, you may have to sign in twice."
            secondary={
                showSettings
                    ? { label: "It’s already on for this account", onSelect: start.onSelect }
                    : openSettings
            }
            title="Check one ChatGPT setting"
            transitionKey="device-check"
        >
            <div className="happy-device-setup" data-happy-desktop-ui="chatgpt-device-setup">
                <ol className="happy-device-setup__instructions">
                    <li>
                        <strong>Check your ChatGPT account</strong>Switch to the one you want to add
                        to Happy.
                    </li>
                    <li>
                        <strong>Scroll down to App security</strong>Turn on device code sign-in,
                        then come back for your code.
                    </li>
                </ol>
                <SecurityExample />
                {dialog.error ? (
                    <span className="happy-device-setup__status" role="alert">
                        {dialog.error}
                    </span>
                ) : null}
                <details className="happy-device-setup__details">
                    <summary>What happens when I get a code?</summary>
                    <p>
                        Happy Cloud requests a code from OpenAI. You approve it on OpenAI’s site.
                        Happy checks the result automatically. There’s nothing to install.
                    </p>
                </details>
                <div className="happy-device-setup__options">
                    <span>
                        {team
                            ? `Everyone in ${dialog.team} can use this account.`
                            : "Only you can use this account."}
                    </span>
                    {dialog.saveToSwitchable ? (
                        <button
                            type="button"
                            onClick={() => dialog.onSaveToChange(team ? "private" : "team")}
                        >
                            {team ? "Keep private" : "Share with team"}
                        </button>
                    ) : null}
                    {dialog.ways.includes("key") ? (
                        <button type="button" onClick={() => dialog.onWaySelect("key")}>
                            Use an API key
                        </button>
                    ) : null}
                </div>
            </div>
        </SetupPage>
    );
}
