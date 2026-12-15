import { SetupPage } from "../../src/SetupPage";
import { SetupRestartContext } from "../../src/SetupRestart";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-402";
const restart = { onRestart: () => undefined };

export function SetupRestartPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Setup restart"
            summary="The one way out of first-run setup: Restart in the bottom-left corner of every setup page under a SetupRestartContext. It asks first, then drops what setup kept and starts over from the first page."
        >
            <Specimen
                label="On a setup page"
                detail="Restart in the corner where Back used to be; pressing it asks before anything is dropped."
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", height: 480, position: "relative" }}>
                    <SetupRestartContext value={restart}>
                        <SetupPage
                            action={{ label: "Continue", onSelect: () => undefined }}
                            copy="Pick a name people on your team will see."
                            title="Create your profile"
                        />
                    </SetupRestartContext>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
