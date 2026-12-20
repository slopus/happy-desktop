import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { AssistantMark } from "./AssistantMark";
import type { CloudOnboardingProviderDialogProps } from "./CloudOnboardingProviderDialog";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import { messageParts } from "./messageParts";
import { SetupPage, type SetupPageProps } from "./SetupPage";
import { Switch } from "./Switch";

const SECURITY_URL = "https://chatgpt.com/settings/security#security-device-code-sign-in";

/**
 * The first and every additional ChatGPT plan use the same device handoff,
 * unless it signs in in the browser, which the provider dialog shows.
 */
export function chatGptDeviceSetupShown(dialog: CloudOnboardingProviderDialogProps): boolean {
    return (
        dialog.provider === "chatgpt" &&
        dialog.way === "plan" &&
        dialog.phase !== "done" &&
        dialog.planBrowser !== true
    );
}

/** The hash can land at the top of Security. Show the whole path and the exact label. */
function SecurityExample() {
    const words = t().onboarding.chatGptDevice;
    return (
        <div className="happy-device-setup__example" role="img" aria-label={words.exampleLabel}>
            <div className="happy-device-setup__path">
                <AssistantMark name="openai" size={16} /> ChatGPT
                <Icon name="chevron-right" size={12} /> {words.exampleSecurity}
                <Icon name="chevron-right" size={12} /> {words.exampleAppSecurity}
            </div>
            <div className="happy-device-setup__setting">
                <span>{words.exampleSetting}</span>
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
    const words = t().onboarding.chatGptDevice;
    const open = (url: string) => {
        if (dialog.onExternalOpen) dialog.onExternalOpen(url);
        else window.open(url, "_blank", "noopener,noreferrer");
    };
    // Opening settings is the step to take first; until then the code button stays quiet.
    const [visited, setVisited] = useState(false);
    const settings = () => {
        setVisited(true);
        open(SECURITY_URL);
    };
    const active = dialog.phase === "waiting" || dialog.phase === "busy";
    const signIn = dialog.phase === "waiting" ? dialog.signIn : undefined;
    const code = signIn?.userCode;
    const [copyFailed, setCopyFailed] = useState(false);
    const [opened, setOpened] = useState(false);
    const start = {
        label: dialog.error ? words.newCode : words.itsOn,
        quiet: !visited && !dialog.error,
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
        back: { label: t().common.action.back, onSelect: dialog.onClose },
        className: "happy-cloud-onboarding happy-cloud-onboarding--wide",
        placement: "stack" as const,
    };
    const openSettings = { label: words.openSettings, onSelect: settings };
    const providers = { label: words.backToProviders, onSelect: dialog.onClose };
    if (active && !code) {
        // A browser handoff from an existing session cannot be substituted for a device code.
        const waiting = dialog.waiting ?? (opened ? words.checkingSignIn : words.gettingCode);
        return (
            <SetupPage
                {...frame}
                action={
                    signIn
                        ? providers
                        : { label: words.connecting, busy: true, onSelect: authorize }
                }
                title={signIn ? words.noCodeTitle : words.connectingTitle}
                transitionKey="device-waiting"
            >
                <span className="happy-device-setup__status" role="status">
                    {signIn ? words.noCodeBody : waiting}
                </span>
            </SetupPage>
        );
    }
    if (code) {
        return (
            <SetupPage
                {...frame}
                action={{
                    label: opened ? words.openAgain : words.copyAndOpen,
                    onSelect: authorize,
                }}
                copy={words.codeCopy}
                secondary={openSettings}
                title={words.codeTitle}
                transitionKey="device-code"
            >
                <div className="happy-device-setup" data-happy-desktop-ui="chatgpt-device-setup">
                    <div
                        className="happy-cloud-provider-code"
                        data-happy-desktop-ui="cloud-onboarding-provider-code"
                    >
                        <span className="happy-cloud-provider-code__value">{code}</span>
                        <CopyButton
                            caption={t().common.action.copy}
                            copiedCaption={t().common.state.copied}
                            label={words.copyCode}
                            text={code}
                            onCopy={() => setCopyFailed(false)}
                        />
                    </div>
                    <div className="happy-device-setup__copy-link">
                        <CopyButton
                            caption={t().common.action.copyLink}
                            copiedCaption={t().common.state.copied}
                            label={words.copySignInLink}
                            text={signIn.url}
                        />
                    </div>
                    <span className="happy-device-setup__status" role="status">
                        {copyFailed
                            ? words.copyFailed
                            : opened
                              ? words.waitingApproval
                              : words.pasteAndApprove}
                    </span>
                </div>
            </SetupPage>
        );
    }
    return (
        <SetupPage
            {...frame}
            action={start}
            copy={words.checkCopy}
            title={words.checkTitle}
            transitionKey="device-check"
        >
            <div className="happy-device-setup" data-happy-desktop-ui="chatgpt-device-setup">
                <ol className="happy-device-setup__instructions">
                    <li>
                        <strong>{words.stepAccountTitle}</strong>
                        {messageParts(words.stepAccountBody, {
                            link: (
                                <button
                                    type="button"
                                    className="happy-device-setup__link"
                                    onClick={settings}
                                >
                                    {words.openSettings}
                                </button>
                            ),
                        })}
                    </li>
                    <li>
                        <strong>{words.stepScrollTitle}</strong>
                        {words.stepScrollBody}
                    </li>
                </ol>
                <SecurityExample />
                {dialog.error ? (
                    <span className="happy-device-setup__status" role="alert">
                        {dialog.error}
                    </span>
                ) : null}
            </div>
        </SetupPage>
    );
}
