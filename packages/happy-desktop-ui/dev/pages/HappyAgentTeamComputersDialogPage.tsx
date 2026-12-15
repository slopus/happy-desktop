import type { ReactNode } from "react";
import { HappyAgentTeamComputersDialog } from "../../src/pages/settings/HappyAgentTeamComputersDialog";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-402";

/** Gives each fixed overlay a desktop-sized, clipping-safe specimen window. */
function frame(children: ReactNode) {
    return (
        <div
            style={{
                background: "var(--groupped-background)",
                border: "1px solid var(--surface-pressed-overlay)",
                borderRadius: "8px",
                height: "520px",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "760px",
            }}
        >
            {children}
        </div>
    );
}

const close = () => undefined;

export function HappyAgentTeamComputersDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="What a join card's “Configure team computers” opens: private and team computers in plain words, and one button that writes a request into the Chief of Staff's draft and opens it."
            title="HappyAgentTeamComputersDialog"
        >
            <Specimen
                detail="480px · Ask Chief of Staff holds pending, then closes the dialog"
                label="Default"
                number="01"
                stage="app"
            >
                {frame(
                    <HappyAgentTeamComputersDialog
                        onAsk={() => new Promise<void>(() => undefined)}
                        onClose={close}
                    />,
                )}
            </Specimen>
            <Specimen
                detail="480px · press Ask Chief of Staff: the draft couldn't be written, and the note says why"
                label="Refused"
                number="02"
                stage="app"
            >
                {frame(
                    <HappyAgentTeamComputersDialog
                        onAsk={() =>
                            Promise.reject(
                                new Error("Chief of Staff is not available on this Happy Agent."),
                            )
                        }
                        onClose={close}
                    />,
                )}
            </Specimen>
            <Specimen
                detail="480px · no Chief of Staff to ask: it only explains"
                label="Explanation only"
                number="03"
                stage="app"
            >
                {frame(<HappyAgentTeamComputersDialog onClose={close} />)}
            </Specimen>
        </ComponentPage>
    );
}
