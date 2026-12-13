import { OpenInAppPill } from "../../src/OpenInAppPill";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-399";

/* A window corner for the pill to stand in: a transform makes this box the
   containing block of its fixed position, as the viewport is in the page. */
const corner: Record<string, string> = {
    position: "relative",
    width: "480px",
    height: "160px",
    transform: "translateZ(0)",
    overflow: "hidden",
};

export function OpenInAppPillPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The Happy Cloud web app's offer to open a shared link in the installed app, in the window's bottom corner."
            title="Open in app pill"
        >
            <Specimen
                detail="32px capsule · two 28px small ghost buttons · 2px inset and gap · 16px from the window's bottom and end edges"
                label="In a window's corner"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={corner}>
                        <OpenInAppPill onDismiss={() => undefined} onOpen={() => undefined} />
                    </div>
                    <DimensionRule label="32 px high · 16 px from the corner" />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
