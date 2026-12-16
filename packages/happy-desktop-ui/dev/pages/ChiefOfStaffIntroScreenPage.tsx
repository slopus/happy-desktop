import type { ReactNode } from "react";
import {
    ChiefOfStaffIntroScreen,
    type ChiefOfStaffIntroScreenProps,
} from "../../src/ChiefOfStaffIntroScreen";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. */
export const componentNumber = "C-403";

const WINDOW = { height: 760, width: 1100 } as const;
const noop = () => undefined;

type Specimen = {
    readonly label: string;
    readonly detail: string;
    readonly props: Partial<ChiefOfStaffIntroScreenProps>;
};

const specimens: readonly Specimen[] = [
    {
        label: "Ready",
        detail: "onboarding is finished: Start sends the first prompt",
        props: {},
    },
    {
        label: "Starting",
        detail: "Start pressed: the first prompt is sent, then the conversation opens",
        props: { starting: true },
    },
    {
        label: "Error",
        detail: "Start failed or timed out; the page stays and Start tries again",
        props: { error: "Happy couldn’t reach the server in time. Try again." },
    },
];

/** Contains the fixed page inside the window-sized viewport. */
function frame(children: ReactNode) {
    return (
        <div
            style={{
                height: "100%",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            {children}
        </div>
    );
}

export function ChiefOfStaffIntroScreenPage() {
    const modes: readonly ThemeMode[] = ["light", "dark"];
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The last page of onboarding for every reader: who their Chief of Staff is, and Start, which sends it its first prompt and opens its conversation."
            title="Meet your Chief of Staff"
        >
            {modes.flatMap((mode) =>
                specimens.map((specimen, index) => {
                    const number = String(index + 1).padStart(2, "0");
                    const slug = specimen.label.toLowerCase().replace(/ /gu, "-");
                    return (
                        <FullScreenSpecimen
                            detail={`${mode} · ${specimen.detail}`}
                            key={`${mode}-${specimen.label}`}
                            label={`${specimen.label} · ${mode}`}
                            number={number}
                            screen={`${number}-${slug}-${mode}`}
                            window={WINDOW}
                        >
                            {frame(
                                <ThemeScope mode={mode}>
                                    <ChiefOfStaffIntroScreen
                                        appearance={mode}
                                        onStart={noop}
                                        scenePlay="on-demand"
                                        starting={false}
                                        {...specimen.props}
                                    />
                                </ThemeScope>,
                            )}
                        </FullScreenSpecimen>
                    );
                }),
            )}
        </ComponentPage>
    );
}
