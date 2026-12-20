import { ComposerThisComputer } from "../../src/ComposerThisComputer";
import { ComposerFooterBar } from "../../src/ConversationDock";
import { ContextMeter } from "../../src/ContextMeter";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-417";
export function ComposerThisComputerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Says under the composer that the conversation's agent works on the reader's own computer, so its commands run here. Shown only when the agent's computer is the one this desktop joined to the server; pointing at it names that computer."
            title="This computer"
        >
            <Specimen
                detail="14px laptop-outline glyph · 4px gap · 12px secondary text, 16px line, 20px box · never truncates"
                label="Mark"
                number="01"
                stage="surface"
            >
                <ComposerThisComputer name="Steve's MacBook Pro" />
            </Specimen>
            <Specimen
                detail="bubble above, aligned to the mark's trailing edge · the computer's name as its detail line"
                label="Named"
                number="02"
                stage="surface"
            >
                <div style={{ display: "flex", paddingTop: "56px", paddingLeft: "200px" }}>
                    <ComposerThisComputer name="Steve's MacBook Pro" open />
                </div>
            </Specimen>
            <Specimen
                detail="trailing group of the composer's footer row, 8px before the context meter, which keeps its place"
                label="In the footer"
                number="03"
                stage="surface"
            >
                <div style={{ display: "flex", width: "560px" }}>
                    <ComposerFooterBar
                        trailing={
                            <>
                                <ComposerThisComputer name="Steve's MacBook Pro" />
                                <ContextMeter totalTokens={200_000} usedTokens={16_000} />
                            </>
                        }
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
