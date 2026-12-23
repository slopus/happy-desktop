import { SetupPage } from "../../src/SetupPage";
import { SetupRestartContext } from "../../src/SetupRestart";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-402";
const noop = () => undefined;
const SPECIMENS = [
    {
        detail: "Nobody is signed in: Restart, which asks before anything is dropped.",
        id: "restart",
        label: "Restart",
        restart: { onRestart: noop },
    },
    {
        detail: "A server is signed in to: Sign out, through SignOutDialog.",
        id: "sign-out",
        label: "Sign out",
        restart: { onRestart: noop, signOut: { serverName: "acme" } },
    },
] as const;

export function SetupRestartPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Setup restart"
            summary="The one way out of first-run setup: in the bottom-left corner of every setup page under a SetupRestartContext: Sign out where the person is signed in, otherwise Restart. It asks first, then drops what setup kept and starts over from the first page."
        >
            {SPECIMENS.map((specimen, index) => {
                const number = String(index + 1).padStart(2, "0");
                return (
                    <FullScreenSpecimen
                        detail={specimen.detail}
                        key={specimen.id}
                        label={specimen.label}
                        number={number}
                        screen={`${number}-${specimen.id}-1100x760`}
                        window={{ height: 760, width: 1100 }}
                    >
                        <div style={{ display: "flex", height: "100%", position: "relative" }}>
                            <SetupRestartContext value={specimen.restart}>
                                <SetupPage
                                    action={{ label: "Continue", onSelect: noop }}
                                    copy="Pick a name people on your team will see."
                                    title="Create your profile"
                                />
                            </SetupRestartContext>
                        </div>
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
