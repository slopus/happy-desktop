import type { ReactNode } from "react";
import {
    WelcomeParty,
    type WelcomePartySide,
    type WelcomePartyStory,
} from "../../src/WelcomeParty";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-358";

const noop = () => {};

/* Placeholder words. The words belong to the app; these show both cards at full length. */
const local: WelcomePartySide = {
    actionLabel: "Setup Local Happy",
    onAction: noop,
    slides: [
        {
            copy: ["Sign in to Claude, ChatGPT or Grok and get going. No Happy account needed."],
            id: "models",
            title: "The models you already pay for",
        },
        {
            copy: ["Happy runs on your own computer, with your own subscriptions."],
            id: "open",
            title: "Free and open source",
        },
        {
            copy: ["Follow and steer your agents from your phone, end-to-end encrypted."],
            id: "phone",
            title: "Take it with you",
        },
    ],
    subtitle: "Your agents, on your own computer",
    title: "Local Happy",
};

const cloud: WelcomePartySide = {
    actionLabel: "Connect to Happy Cloud",
    onAction: noop,
    slides: [
        {
            copy: [
                "Agents stop being something each person runs alone. The work happens in the open, where a teammate can add context, redirect it, or pick it up where you left off.",
            ],
            id: "together",
            title: "Your team and AI working together",
        },
        {
            copy: [
                "Write down how your team does things once, and agents take the repeated work off your hands. The same rules make sure the right people sign off on decisions.",
            ],
            id: "processes",
            title: "Shared processes",
        },
        {
            copy: [
                "Connect the tools your team works in, and decide which agents can reach each one. Keys live in one place instead of in everyone's config files.",
            ],
            id: "permissions",
            title: "Programmable permissions",
        },
    ],
    subtitle: "Your team and its agents, in one workspace",
    tag: "Beta",
    title: "Happy Cloud",
};

const story: WelcomePartyStory = {
    greeting: "hi y'all",
    hint: "drag me over →",
    thought: ["they don't know", "i shipped 5 features", "today"],
    welcome: ["welcome to", "the party!"],
};

function WindowFrame(props: { children: ReactNode; height: number; width: number }) {
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                width: `${props.width}px`,
            }}
        >
            <div style={{ height: `${props.height}px`, width: `${props.width}px` }}>
                {props.children}
            </div>
            <DimensionRule label={`${props.width}px × ${props.height}px desktop window`} />
        </div>
    );
}

export function WelcomePartyPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The hidden welcome: the two ways in as the two halves of the party picture. He stands by the wall on his own computer with that half's card up; pointing at the party raises its card instead, and carrying him there joins it. The picture is one 1440 × 900 room scaled as a piece to the window and pinned to its bottom-right corner; the party never moves, and the 298px cards slide up in front of its legs."
            title="Welcome party"
        >
            <Specimen
                detail="the room at its own size · he is by the wall, 40% of the room, with the wall's 298px card up · the party's card shows its top 96px, its name · the hint under his thought bounces twice after two seconds and never again once he has been picked up"
                label="By the wall"
                number="01"
                stage="surface"
            >
                <WindowFrame height={900} width={1440}>
                    <WelcomeParty cloud={cloud} local={local} story={story} />
                </WindowFrame>
            </Specimen>

            <Specimen
                detail="put down at the party, wholly on its side of the divider and just behind the nearest dancer · he smiles, his thought is gone, he has said hello and been welcomed, and the party's card is up with its selling points turning every six seconds"
                label="At the party"
                number="02"
                stage="surface"
            >
                <WindowFrame height={900} width={1440}>
                    <WelcomeParty cloud={cloud} initialPlace="party" local={local} story={story} />
                </WindowFrame>
            </Specimen>

            <Specimen
                detail="the app's default window · the whole room at 0.88, cards and words with it"
                label="1280 × 792 default window"
                number="03"
                stage="surface"
            >
                <WindowFrame height={792} width={1280}>
                    <WelcomeParty cloud={cloud} local={local} story={story} />
                </WindowFrame>
            </Specimen>

            <Specimen
                detail="a window wider than the room · the room keeps the bottom-right corner, where the picture is cut off, and the sky, the wall's card and the divider run on to the left edge"
                label="Wide window"
                number="04"
                stage="surface"
            >
                <WindowFrame height={720} width={1440}>
                    <WelcomeParty cloud={cloud} local={local} story={story} />
                </WindowFrame>
            </Specimen>

            <Specimen
                detail="Electron minimum window · a window taller than the room shows more sky above it, with the wall line and the divider carried up"
                label="760 × 670 minimum window"
                number="05"
                stage="surface"
            >
                <WindowFrame height={670} width={760}>
                    <WelcomeParty cloud={cloud} local={local} story={story} />
                </WindowFrame>
            </Specimen>
        </ComponentPage>
    );
}
