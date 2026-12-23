import { t } from "happy-desktop-i18n";
import { createContext, use, useState } from "react";
import { Button } from "./Button";
import { ConfirmPopover } from "./ConfirmPopover";
import { ModalOverlay } from "./ModalOverlay";
import { SignOutDialog } from "./SignOutDialog";

/** Dropping everything setup has kept and starting it over, from its first page. */
export interface SetupRestart {
    /**
     * Set where the person is signed in, so starting over signs them out and
     * the control says so. Names the server it signs out of; without one,
     * only the Happy Cloud account.
     */
    readonly signOut?: { readonly serverName?: string };
    onRestart(): void;
}

/**
 * Whether the setup on screen can be started over. Every setup page under it
 * offers it in its bottom-left corner; nothing else leaves the sequence.
 */
export const SetupRestartContext = createContext<SetupRestart | undefined>(undefined);

/**
 * C-402 SetupRestart — the one way out of first-run setup, in the bottom-left
 * corner: Sign out where the person is signed in, otherwise Restart. It asks
 * first, then drops what setup kept and starts over. Drawn by `SetupPage` and `WelcomeScreen` wherever a
 * `SetupRestartContext` stands over them.
 */
export function SetupRestartCorner(props: { readonly className: string }) {
    const restart = use(SetupRestartContext);
    const [asking, askingSet] = useState(false);
    if (!restart) return null;
    const cancel = () => askingSet(false);
    const confirm = () => {
        askingSet(false);
        restart.onRestart();
    };
    return (
        <div className={props.className} data-happy-desktop-ui="setup-restart">
            <Button
                icon={restart.signOut ? "sign-out" : "history"}
                onClick={() => askingSet(true)}
                size="medium"
                variant="ghost"
            >
                {restart.signOut ? t().common.action.signOut : t().onboarding.setup.restart}
            </Button>
            {asking && restart.signOut ? (
                <SignOutDialog {...restart.signOut} onCancel={cancel} onConfirm={confirm} />
            ) : asking ? (
                <ModalOverlay onDismiss={cancel}>
                    <ConfirmPopover
                        confirmLabel={t().onboarding.setup.restart}
                        message={t().onboarding.setup.restartLocal}
                        onCancel={cancel}
                        onConfirm={confirm}
                        title={t().onboarding.setup.restartTitle}
                        tone="danger"
                    />
                </ModalOverlay>
            ) : null}
        </div>
    );
}
