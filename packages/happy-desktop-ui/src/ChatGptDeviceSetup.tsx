import { useState } from "react";
import { AssistantMark } from "./AssistantMark";
import type { CloudOnboardingProviderDialogProps } from "./CloudOnboardingProviderDialog";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import { Switch } from "./Switch";

const SECURITY_URL = "https://chatgpt.com/settings/security#security-device-code-sign-in";

/** Only device authorization needs this setting. Browser-based Codex sign-in skips it. */
export function chatGptDeviceSetupShown(dialog: CloudOnboardingProviderDialogProps): boolean {
    return (
        dialog.provider === "chatgpt" &&
        dialog.way === "plan" &&
        dialog.planSignIn !== "browser" &&
        dialog.phase !== "done"
    );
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
    const signIn = dialog.signIn;
    const code = signIn?.userCode;
    const showSettings = !visited && !dialog.error;
    const local = dialog.saveTo === "computer";
    const team = dialog.saveTo === "team";
    return (
        <SetupPage
            {...page}
            action={
                active
                    ? {
                          label: code ? "Copy code and open OpenAI" : "Open OpenAI",
                          busy: !signIn,
                          onSelect: () => {
                              if (!signIn) return;
                              if (code)
                                  void navigator.clipboard?.writeText(code).catch(() => undefined);
                              open(signIn.url);
                          },
                      }
                    : showSettings
                      ? { label: "Open ChatGPT settings", onSelect: settings }
                      : { label: "It’s on, get my code", onSelect: dialog.onSignInStart }
            }
            back={{ label: "Back", onSelect: dialog.onClose }}
            className="happy-cloud-onboarding happy-cloud-onboarding--wide"
            copy={
                active
                    ? "Enter this code only on OpenAI’s site. Never share it."
                    : "If device codes are off, you may have to sign in twice."
            }
            placement="top"
            secondary={
                active || !showSettings
                    ? { label: "Open ChatGPT settings", onSelect: settings }
                    : { label: "It’s already on for this account", onSelect: dialog.onSignInStart }
            }
            title={active ? "Finish signing in with OpenAI" : "Check one ChatGPT setting"}
            transitionKey={active ? "device-code" : "device-check"}
        >
            <div className="happy-device-setup" data-happy-desktop-ui="chatgpt-device-setup">
                {active ? (
                    <>
                        <div
                            className="happy-cloud-provider-code"
                            data-happy-desktop-ui="cloud-onboarding-provider-code"
                        >
                            <span className="happy-cloud-provider-code__value">
                                {code ?? "Getting your code…"}
                            </span>
                            {code ? (
                                <CopyButton
                                    caption="Copy"
                                    copiedCaption="Copied"
                                    label="Copy code"
                                    text={code}
                                />
                            ) : null}
                        </div>
                        <span role="status">
                            {code
                                ? "Paste the code at OpenAI and approve the same account. Happy will finish automatically."
                                : "Waiting for OpenAI…"}
                        </span>
                    </>
                ) : (
                    <>
                        <ol className="happy-device-setup__instructions">
                            <li>
                                <strong>Check your ChatGPT account</strong>Switch to the one you
                                want to add to Happy.
                            </li>
                            <li>
                                <strong>Scroll down to App security</strong>Turn on device code
                                sign-in, then come back for your code.
                            </li>
                        </ol>
                        <SecurityExample />
                        {dialog.error ? <span role="alert">{dialog.error}</span> : null}
                        <div className="happy-device-setup__options">
                            {local ? (
                                <span>
                                    Happy runs <code>codex login --device-auth</code> when you ask
                                    for a code.
                                </span>
                            ) : (
                                <span>
                                    {team
                                        ? `Everyone in ${dialog.team} can use this account.`
                                        : "Only you can use this account."}
                                </span>
                            )}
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
                    </>
                )}
            </div>
        </SetupPage>
    );
}
