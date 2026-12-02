import type { ReactNode } from "react";
import { ThemeScope } from "../../src/ThemeScope";
import { WelcomeChoice, type WelcomeChoiceWay } from "../../src/WelcomeChoice";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-358";

const noop = () => undefined;

/** The app's first launch window, and the smallest one it allows. */
const WINDOW = { width: 1280, height: 792 } as const;
const SMALL_WINDOW = { width: 760, height: 670 } as const;

/*
 * Placeholder words of the app's length: the Cloud's points run to three lines
 * at full width, which is what decides how far its strip rises.
 */
const local: WelcomeChoiceWay = {
    actionLabel: "Setup Local Happy",
    onAction: noop,
    points: [
        {
            copy: "Sign in to Claude, ChatGPT or Grok and get going. No Happy account needed.",
            id: "models",
            title: "The models you already pay for",
        },
        { copy: "Happy runs on your own computer.", id: "open", title: "Free and open source" },
        { copy: "Follow your agents from your phone.", id: "phone", title: "Take it with you" },
    ],
    subtitle: "Your agents, on your own computer",
    title: "Local Happy",
};
const cloud: WelcomeChoiceWay = {
    actionLabel: "Connect to Happy Cloud",
    onAction: noop,
    points: [
        {
            copy: "Agents stop being something each person runs alone. The work happens in the open, where a teammate can add context, redirect it, or pick it up where you left off.",
            id: "together",
            title: "Your team and AI working together",
        },
        {
            copy: "Write down how your team does things once.",
            id: "processes",
            title: "Shared processes",
        },
        {
            copy: "Decide which agents can reach each tool.",
            id: "permissions",
            title: "Programmable permissions",
        },
    ],
    subtitle: "Your team and its agents, in one workspace",
    tag: "Beta",
    title: "Happy Cloud",
};

/** Contains the fixed window inside its window-sized viewport. */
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

const SPECIMENS: readonly {
    readonly label: string;
    readonly detail: string;
    readonly raised?: "local" | "cloud" | "both";
    readonly notice?: string;
    readonly window: { readonly width: number; readonly height: number };
}[] = [
    {
        label: "Resting",
        detail: "picture and strip only · the pointer is on neither card",
        window: WINDOW,
    },
    {
        label: "Raised",
        detail: "the pointer on a card: its strip slides up with one point and its dots · the button stays put",
        raised: "both",
        window: WINDOW,
    },
    {
        label: "Smallest window",
        detail: "760×670 · the button under the name, a point is its title",
        window: SMALL_WINDOW,
    },
    {
        label: "Smallest window raised",
        detail: "760×670 · strips up",
        raised: "both",
        window: SMALL_WINDOW,
    },
    {
        label: "Notice",
        detail: "a confirmation at the foot's centre, on the corner's line · out of the flow, so nothing moves",
        notice: "Happy Cloud is on for this computer.",
        window: WINDOW,
    },
    {
        label: "Smallest window notice",
        detail: "760×670 · the notice clear of the corner",
        notice: "Happy Cloud is on for this computer.",
        window: SMALL_WINDOW,
    },
];

export function WelcomeChoicePage() {
    const specimens = (["dark", "light"] as const).flatMap((mode) =>
        SPECIMENS.map((specimen) => ({ ...specimen, mode })),
    );
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The first screen where there are two ways in: Happy on this computer or Happy Cloud. Two pictures on the onboarding sky, day or night with the appearance, each with a strip that slides up on hover to show one point at a time; a narrow window moves the button to its own row and shows a point as its title alone; theme and help share the bottom-right corner, and a notice can stand at the foot's centre."
            title="WelcomeChoice"
        >
            {specimens.map((specimen, index) => {
                const number = String(index + 1).padStart(2, "0");
                const slug = specimen.label.toLowerCase().replace(/ /gu, "-");
                return (
                    <FullScreenSpecimen
                        detail={`${specimen.mode} · ${specimen.detail}`}
                        key={`${specimen.mode}-${specimen.label}`}
                        label={`${specimen.label} · ${specimen.mode}`}
                        number={number}
                        screen={`${number}-${slug}-${specimen.mode}`}
                        window={specimen.window}
                    >
                        {frame(
                            <ThemeScope mode={specimen.mode}>
                                <WelcomeChoice
                                    appearance={specimen.mode}
                                    cloud={cloud}
                                    copy="Choose how you want to start."
                                    local={local}
                                    onAppearanceChange={noop}
                                    onExternalOpen={noop}
                                    {...(specimen.raised ? { raised: specimen.raised } : {})}
                                    {...(specimen.notice ? { notice: specimen.notice } : {})}
                                    title="Welcome to Happy"
                                />
                            </ThemeScope>,
                        )}
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
