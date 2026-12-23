import { SignOutDialog, type SignOutDialogProps } from "../../src/SignOutDialog";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-424";

const noop = () => undefined;
const SPECIMENS: readonly {
    readonly id: string;
    readonly label: string;
    readonly detail: string;
    readonly dialog: Pick<SignOutDialogProps, "serverName" | "error">;
}[] = [
    {
        detail: "Says what this computer forgets and what stays.",
        dialog: { serverName: "acme" },
        id: "server",
        label: "One server",
    },
    {
        detail: "Before any server is set up: only the account.",
        dialog: {},
        id: "account",
        label: "Happy Cloud account",
    },
    {
        detail: "The last try failed; confirming tries again.",
        dialog: {
            error: "Happy couldn't sign out of the server saved here. Try again.",
            serverName: "acme",
        },
        id: "failed",
        label: "Failed",
    },
];

export function SignOutDialogPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The one question asked before signing out, wherever Sign out was pressed: a server's menu, Account settings, or setup."
            title="Sign out dialog"
        >
            {SPECIMENS.map((specimen, index) => {
                const number = String(index + 1).padStart(2, "0");
                return (
                    <FullScreenSpecimen
                        detail={specimen.detail}
                        key={specimen.id}
                        label={specimen.label}
                        number={number}
                        screen={`${number}-${specimen.id}-760x480`}
                        window={{ height: 480, width: 760 }}
                    >
                        <div
                            // Contains the fixed overlay inside its specimen.
                            style={{
                                height: "100%",
                                overflow: "hidden",
                                position: "relative",
                                transform: "translateZ(0)",
                            }}
                        >
                            <SignOutDialog {...specimen.dialog} onCancel={noop} onConfirm={noop} />
                        </div>
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
