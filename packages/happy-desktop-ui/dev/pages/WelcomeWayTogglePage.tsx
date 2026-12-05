import { useState } from "react";
import { OnboardingSky } from "../../src/OnboardingSky";
import { ThemeScope } from "../../src/ThemeScope";
import { WelcomeWayToggle, type WelcomeWay } from "../../src/WelcomeWayToggle";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-373";

const ways: readonly WelcomeWay[] = [
    { id: "local", label: "Local" },
    { id: "cloud", label: "Happy Cloud", tag: "Beta" },
];

/** A patch of the onboarding sky, the only surface the toggle is drawn on. */
function Sky(props: { appearance: "light" | "dark"; initial: string }) {
    const [chosen, chosenSet] = useState(props.initial);
    return (
        <ThemeScope mode={props.appearance}>
            <div
                data-appearance={props.appearance}
                data-backdrop="sky"
                style={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "400px",
                    height: "120px",
                }}
            >
                <OnboardingSky appearance={props.appearance} />
                <WelcomeWayToggle
                    aria-label="Where Happy runs"
                    chosen={chosen}
                    onChoose={chosenSet}
                    style={{ zIndex: 1 }}
                    ways={ways}
                />
            </div>
        </ThemeScope>
    );
}

export function WelcomeWayTogglePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The welcome's choice of where Happy runs, the phones' Self Hosted / Happy Cloud toggle: a 280 × 44 pill track of the sky's ink at 6%, two equal halves, a thumb 4px in of the ink itself that glides to the half chosen. A half's tag hangs astride the track's top edge, 12px in from the half's end. A radio group: one tab stop, arrows move the choice."
            title="Welcome way toggle"
        >
            <Specimen
                detail="first half chosen, as the welcome opens · live: press a half"
                label="Light sky"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", gap: "24px" }}>
                    <Sky appearance="light" initial="local" />
                    <Sky appearance="light" initial="cloud" />
                </div>
            </Specimen>
            <Specimen
                detail="the same, on the night sky"
                label="Dark sky"
                number="02"
                stage="surface"
            >
                <div style={{ display: "flex", gap: "24px" }}>
                    <Sky appearance="dark" initial="local" />
                    <Sky appearance="dark" initial="cloud" />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
