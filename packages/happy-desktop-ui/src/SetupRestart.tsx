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
                Restart
            </Button>
            {asking ? (
                <ModalOverlay onDismiss={() => askingSet(false)}>
                    <ConfirmPopover
                        confirmLabel="Restart"
                        message={
                            restart.serverName
                                ? `This disconnects this computer from @${restart.serverName}. Your other servers and local chats stay.`
                                : "This starts the current setup over. Your other sessions and chats stay."
                        }
                        onCancel={() => askingSet(false)}
                        onConfirm={() => {
                            askingSet(false);
                            restart.onRestart();
                        }}
                        title="Start setup over?"
                        tone="danger"
                    />
                </ModalOverlay>
            ) : null}
        </div>
    );
}
