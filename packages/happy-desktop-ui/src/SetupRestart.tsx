import { t } from "happy-desktop-i18n";
import { createContext, use, useState } from "react";
import { Button } from "./Button";
import { ConfirmPopover } from "./ConfirmPopover";
import { ModalOverlay } from "./ModalOverlay";

/** Dropping everything setup has kept and starting it over, from its first page. */
export interface SetupRestart {
    readonly serverName?: string;
    onRestart(): void;
}

/**
 * Whether the setup on screen can be started over. Every setup page under it
 * offers Restart in its bottom-left corner; nothing else leaves the sequence.
 */
export const SetupRestartContext = createContext<SetupRestart | undefined>(undefined);

/**
 * C-402 SetupRestart — the one way out of first-run setup: Restart in the
 * bottom-left corner, which asks first, then drops what setup kept and starts
 * over. Drawn by `SetupPage` and `WelcomeScreen` wherever a
 * `SetupRestartContext` stands over them.
 */
export function SetupRestartCorner(props: { readonly className: string }) {
    const restart = use(SetupRestartContext);
    const [asking, askingSet] = useState(false);
    if (!restart) return null;
    return (
        <div className={props.className} data-happy-desktop-ui="setup-restart">
            <Button icon="history" onClick={() => askingSet(true)} size="medium" variant="ghost">
                {t().onboarding.setup.restart}
            </Button>
            {asking ? (
                <ModalOverlay onDismiss={() => askingSet(false)}>
                    <ConfirmPopover
                        confirmLabel={t().onboarding.setup.restart}
                        message={
                            restart.serverName
                                ? t().onboarding.setup.restartServer({
                                      server: restart.serverName,
                                  })
                                : t().onboarding.setup.restartLocal
                        }
                        onCancel={() => askingSet(false)}
                        onConfirm={() => {
                            askingSet(false);
                            restart.onRestart();
                        }}
                        title={t().onboarding.setup.restartTitle}
                        tone="danger"
                    />
                </ModalOverlay>
            ) : null}
        </div>
    );
}
