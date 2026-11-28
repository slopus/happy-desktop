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
            copy: "Happy runs on your own computer, with your own subscriptions.",
            id: "open",
            title: "Free and open source",
        },
        {
            copy: "Sign in to Claude, ChatGPT or Grok and get going. No Happy account needed.",
            id: "models",
            title: "The models you already pay for",
        },
        {
            copy: "Follow and steer your agents from your phone, end-to-end encrypted.",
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
            copy: "One workspace for your team and its agents. Everyone sees what every agent is working on, and anyone can jump in.",
            id: "team",
            title: "AI is a team sport",
        },
        {
            copy: "Tasks, bots, todos and documents live in one place, so the next person, or the next agent, starts from what the team already has.",
            id: "shared",
            title: "Nobody starts from zero",
        },
        {
            copy: "Bring your team's own Claude and ChatGPT subscriptions, or start on Happy's free model. Happy runs the server.",
            id: "hosted",
            title: "Any model, hosted for you",
        },
    ],
    subtitle: "Your team and its agents, in one workspace",
    tag: "Beta",
    title: "Happy Cloud",
};

const story: WelcomePartyStory = {
    done: "aaaand done!",
    greeting: "hi y'all",
    hint: "drag me over →",
    pitch: ["@steve check out the redesign", "i made with Fable"],
    reply: ["i am into it, but what if we", "... add a meme to it"],
    thought: ["they don't know", "my agents shipped", "three things today"],
    welcome: "hey welcome!",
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
            summary="The hidden welcome: the two ways in as the two halves of the party picture. He stands by the wall on his own computer with that half's card up; pointing at the party raises its card instead, and carrying him there joins it. The picture is one 1440 × 900 room scaled as a piece to the window and pinned to its bottom-right corner; the party never moves, and the cards slide up in front of its legs."
            title="Welcome party"
        >
            <Specimen
                detail="the room at its own size · he is by the wall, 40% of the room, with the wall's 248px card up · the party's card shows its top 96px · the hint under his thought bounces twice after two seconds and never again once he has been picked up"
                label="By the wall"
                number="01"
                stage="surface"
            >
                <WindowFrame height={900} width={1440}>
                    <WelcomeParty cloud={cloud} local={local} story={story} />
                </WindowFrame>
            </Specimen>

            <Specimen
                detail="put down at the party · he smiles, the party's card is up and its selling points hold still until the conversation has played · in the app each speech arrives on its own, over nine seconds"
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
