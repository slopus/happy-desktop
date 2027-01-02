import { t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import { pairingCountdown } from "./MobilePairingParts";
import { Spinner } from "./Spinner";

/** Whose page the code is entered on. */
const SITE = "xAI";

export interface CloudGrokSignInProps {
    /** xAI's code and the page it is entered on, once the person asked for one. */
    readonly code?: { readonly url: string; readonly userCode: string };
    /** Epoch milliseconds when the code stops working, where the server says. */
    readonly expiresAt?: number;
    /** A code was asked for and is not here yet. */
    readonly waiting: boolean;
    /** The reader's sign-in waits on another device, which alone shows its code. */
    readonly elsewhere: boolean;
    /** Why it failed, where nothing around this says so. */
    readonly error?: string;
    onOpen(url: string): void;
    /** Adds an xAI API key instead, offered once the sign-in failed. */
    onKeyInstead?: () => void;
}

/** What the form's one button says: it asks for a code, again, or in place of another device's. */
export function cloudGrokPrimaryLabel(elsewhere: boolean, failed: boolean): string {
    if (elsewhere) return t().onboarding.grokSignIn.startHere;
    return failed ? t().common.action.tryAgain : t().onboarding.grokSignIn.getCode;
}

/**
 * Signing in to Happy Cloud with the reader's own Grok subscription: what the
 * code is for and what it runs, said before there is one and left standing
 * over it, then the code with the time it has left.
 */
export function CloudGrokSignIn(props: CloudGrokSignInProps) {
    const words = t().onboarding.grokSignIn;
    const common = t().onboarding.providerDialog;
    const code = props.code;
    return (
        <div className="happy-cloud-provider-stack" data-happy-desktop-ui="cloud-grok-sign-in">
            <span className="happy-cloud-provider-text">{words.notice}</span>
            <span className="happy-cloud-provider-note">{words.scope}</span>
            {code || props.waiting ? (
                <div
                    className="happy-cloud-provider-code"
                    data-happy-desktop-ui="cloud-onboarding-provider-code"
                >
                    <span className="happy-cloud-provider-code__value">
                        {code ? code.userCode : <Spinner size={16} />}
                    </span>
                    {code ? (
                        <CopyButton
                            caption={t().common.action.copy}
                            copiedCaption={t().common.state.copied}
                            label={common.copyCode}
                            text={code.userCode}
                        />
                    ) : null}
                </div>
            ) : null}
            {code ? (
                <>
                    <div className="happy-cloud-provider-line">
                        <Button
                            onClick={() => {
                                void navigator.clipboard
                                    ?.writeText(code.userCode)
                                    .catch(() => undefined);
                                props.onOpen(code.url);
                            }}
                            size="small"
                            trailingIcon="open-external"
                        >
                            {words.copyAndOpen}
                        </Button>
                        <CopyButton
                            caption={t().common.action.copyLink}
                            copiedCaption={t().common.state.copied}
                            label={common.copySignInLink}
                            text={code.url}
                        />
                    </div>
                    <div className="happy-cloud-provider-line">
                        <div className="happy-cloud-provider-wait" role="status">
                            <Spinner size={14} />
                            <span>{common.waiting({ site: SITE })}</span>
                        </div>
                        {props.expiresAt === undefined ? null : (
                            <TimeLeft expiresAt={props.expiresAt} />
                        )}
                    </div>
                </>
            ) : null}
            {props.elsewhere ? (
                <div className="happy-cloud-provider-wait" role="status">
                    <Icon name="alert" size={14} />
                    <span>{words.elsewhere}</span>
                </div>
            ) : null}
            {props.error ? (
                <div className="happy-cloud-provider-wait" data-tone="attention" role="alert">
                    <Icon name="alert" size={14} />
                    <span>{props.error}</span>
                </div>
            ) : null}
            {props.onKeyInstead ? (
                <div className="happy-cloud-provider-line">
                    <Button onClick={props.onKeyInstead} size="small" variant="secondary">
                        {words.keyInstead}
                    </Button>
                </div>
            ) : null}
        </div>
    );
}

const secondsSubscribe = (tick: () => void): (() => void) => {
    const timer = setInterval(tick, 1_000);
    return () => clearInterval(timer);
};
/** Rounded up, so a code never says more time than it has. */
const secondsGet = (): number => Math.ceil(Date.now() / 1_000);

function TimeLeft(props: { readonly expiresAt: number }) {
    const now = useSyncExternalStore(secondsSubscribe, secondsGet, secondsGet) * 1_000;
    return (
        <span
            className="happy-cloud-provider-note happy-cloud-provider-time"
            data-happy-desktop-ui="cloud-grok-time-left"
        >
            {t().onboarding.mobilePairing.expiresIn({
                time: pairingCountdown(props.expiresAt, now),
            })}
        </span>
    );
}
