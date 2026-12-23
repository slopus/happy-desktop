import { t } from "happy-desktop-i18n";
import { ConfirmPopover } from "./ConfirmPopover";
import { ModalOverlay } from "./ModalOverlay";

export interface SignOutDialogProps {
    /** The server signed out of, by its handle; absent, only the Happy Cloud account. */
    readonly serverName?: string;
    /** Why the last try did not work, in the place of what signing out does. */
    readonly error?: string;
    onCancel(): void;
    onConfirm(): void;
}

/**
 * C-424 SignOutDialog — the one question asked before signing out, wherever
 * Sign out was pressed: the server's menu, Account settings, or setup. It says
 * what this computer forgets and what stays.
 */
export function SignOutDialog(props: SignOutDialogProps) {
    const words = t().onboarding.setup;
    return (
        <ModalOverlay onDismiss={props.onCancel}>
            <ConfirmPopover
                confirmLabel={t().common.action.signOut}
                data-testid="sign-out-dialog"
                message={
                    props.error ??
                    (props.serverName === undefined
                        ? words.signOutAccount
                        : words.signOutServer({ server: props.serverName }))
                }
                onCancel={props.onCancel}
                onConfirm={props.onConfirm}
                title={
                    props.serverName === undefined ? words.signOutAccountTitle : words.signOutTitle
                }
                tone="danger"
            />
        </ModalOverlay>
    );
}
