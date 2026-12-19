import { useState } from "react";
import { CloudOnboardingChat } from "../../src/CloudOnboardingChat";
import type { CloudOnboardingChatThemeId } from "../../src/CloudOnboardingChatThemes";
import { themeCrossfade, windowCrossfade } from "../../src/themeCrossfade";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    CHAT10 as CHAT,
    chatAt,
    frame,
    Landing,
    WINDOW,
    type Live,
} from "../cloudOnboardingChatReplay";

export const componentNumber = "C-412";

/** What the person does to move the chat on from a beat. */
type By =
    | { readonly option: string }
    | { readonly send: true }
    /** A button of the open step's card, by its words; `nth` among those that say the same. */
    | { readonly press: string; readonly nth?: number }
    | { readonly theme: true }
    /** The invite form's link row: its button makes the link, then copies it. */
    | { readonly link: "create" | "copy" }
    | { readonly complete: true };

/**
 * One beat of the played chat: the transcript so far and how its open card
 * stands. It waits for the person (`by`), or moves on by itself (`after`, in
 * milliseconds), as the agent and the server do.
 */
interface Beat {
    readonly count: number;
    readonly live?: Live;
    readonly completing?: true;
    readonly by?: By;
    readonly after?: number;
}

/** A step from the agent asking for it to the agent's next words: pressed, at work, done, moved on. */
function step(
    count: number,
    gate: string,
    by: By | undefined,
    states: readonly (readonly [state: string, after: number])[],
): Beat[] {
    return [
        by ? { count, by } : { count, after: 3200 },
        ...states.map(([state, after]): Beat => ({ count, live: { [gate]: state }, after })),
        // The server's result is in: the card is done in place, and the agent is writing.
        { count: count + 1, after: 1800 },
    ];
}

/**
 * chat-v8-lead as the person lives it: every beat is the chat's own state,
 * and what moves it on is what moves a real chat on. The step cards and the
 * Chief of Staff's first message are fixtures.
 */
const TURN = 1800;
const BEATS: readonly Beat[] = [
    { count: 1, by: { option: "Coding" } },
    { count: 2, after: TURN },
    { count: 3, by: { option: "Claude" } },
    { count: 4, after: TURN },
    ...step(5, "computer", { press: "Use this Mac" }, [
        ["working", 2600],
        ["working-paired", 1400],
    ]),
    ...step(7, "inference", { press: "Import", nth: 0 }, [
        ["working", 2400],
        ["working-connected", 1400],
    ]),
    { count: 9, by: { option: "May invite collaborators later" } },
    { count: 10, after: TURN },
    // The card's own form, over the chat: the link is made, then copied.
    { count: 11, by: { link: "create" } },
    { count: 11, live: { teammates: "link" }, by: { link: "copy" } },
    { count: 12, after: TURN },
    { count: 13, by: { option: "GitHub" } },
    { count: 14, after: TURN },
    ...step(15, "plugins", { press: "Connect", nth: 0 }, [
        ["working", 2600],
        ["working-connected", 1400],
    ]),
    { count: 17, by: { theme: true } },
    { count: 18, after: TURN },
    // Nothing to press: the phone scans the code.
    ...step(19, "mobileApp", undefined, [["working-connected", 1500]]),
    // Options, or her own words: she types.
    { count: 21, by: { send: true } },
    { count: 22, after: 2600 },
    { count: 23, by: { option: "A friend recommended it" } },
    { count: 24, after: TURN },
    { count: 25, by: { option: "Skip" } },
    { count: 26, after: TURN },
    { count: 27, by: { complete: true } },
    { count: 27, completing: true, after: 2800 },
];

/**
 * The whole flow on one mounted chat, played by using it: options are
 * tapped, the field is typed into and sent, a card's button is pressed, a
 * look is tried and kept, Complete is tapped. Between those the agent's
 * words and the server's results come by themselves, and at the end the
 * window cross-fades to the Chief of Staff.
 */
function PlayedChat() {
    const [at, atSet] = useState(0);
    const [typed, typedSet] = useState("");
    // The look tried in the theme picker, as the app shows it.
    const [tried, triedSet] = useState<CloudOnboardingChatThemeId>("system");
    const mode = tried === "dark" ? "dark" : "light";
    const beat = BEATS[at];
    const go = (index: number): void => {
        if (index >= BEATS.length) return windowCrossfade(() => atSet(index));
        atSet(index);
        const after = BEATS[index]?.after;
        if (after !== undefined) window.setTimeout(() => go(index + 1), after);
    };
    const by = beat?.by;
    return (
        <div data-play-at={at} data-play-end={beat ? undefined : ""} style={{ height: "100%" }}>
            {beat ? (
                <div
                    onClick={(event) => {
                        const pressed = (event.target as Element).closest("button");
                        // A card's fixture buttons do nothing: the one this beat waits for moves on.
                        if (!by || !("press" in by)) return;
                        const card = [
                            ...event.currentTarget.querySelectorAll(".happy-cloud-chat__card-slot"),
                        ].at(-1);
                        const wanted = [...(card?.querySelectorAll("button") ?? [])].filter(
                            (button) => button.textContent?.trim() === by.press,
                        )[by.nth ?? 0];
                        if (pressed && pressed === wanted) go(at + 1);
                    }}
                    onClickCapture={(event) => {
                        // The copy button keeps its click to itself: heard on the way down.
                        if (!by || !("link" in by)) return;
                        const pressed = (event.target as Element).closest("button");
                        if (
                            pressed?.closest(
                                '[data-happy-desktop-ui="cloud-onboarding-invite-link"]',
                            )
                        )
                            window.setTimeout(() => go(at + 1), by.link === "copy" ? 1100 : 700);
                    }}
                    role="presentation"
                    style={{ height: "100%" }}
                >
                    <ThemeScope mode={mode}>
                        <CloudOnboardingChat
                            appearance={mode}
                            {...chatAt(CHAT, beat.count, {
                                ...(beat.live ? { live: beat.live } : {}),
                                ...(beat.completing ? { completing: true } : {}),
                                typed,
                                theme: tried,
                            })}
                            onComplete={() => (by && "complete" in by ? go(at + 1) : undefined)}
                            onOptionPick={(id) =>
                                by && "option" in by && by.option === id ? go(at + 1) : undefined
                            }
                            onTextChange={typedSet}
                            onTextSubmit={() => {
                                if (!by || !("send" in by) || typed.trim() === "") return;
                                typedSet("");
                                go(at + 1);
                            }}
                            onThemeChoose={(id, from) => themeCrossfade(() => triedSet(id), from)}
                            onThemePick={(id) => {
                                triedSet(id);
                                if (by && "theme" in by) go(at + 1);
                            }}
                        />
                    </ThemeScope>
                </div>
            ) : (
                <Landing mode={mode} />
            )}
        </div>
    );
}

export function CloudOnboardingChatPlayPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="chat-v10 played by using it: tap an option, type and send, press a card's button, try a look and keep it, tap Complete. The agent's words and the server's results come by themselves in between, and the window cross-fades to the Chief of Staff at the end. The cards and the Chief of Staff's first message are fixtures."
            title="CloudOnboardingChat, played"
        >
            <FullScreenSpecimen
                detail="the designed flow on one mounted chat · fixtures, not a server"
                label="The onboarding chat, played"
                number="01"
                screen="play"
                window={WINDOW}
            >
                {frame(<PlayedChat />)}
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
