import type { ReactNode } from "react";
import { HappyAgentCreateTaskPage } from "../../src/HappyAgentCreateTaskPage";
import { HomeCards } from "../../src/HomeCards";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { taskCreationSpecimen } from "./HappyAgentCreateTaskBlueprintPage";
import { HOME_CARDS, HOME_CARDS_LOADING } from "./homeCardsFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-413";

const noop = () => undefined;
const MODES: readonly ThemeMode[] = ["light", "dark"];

/** A new thread's body in the 1280×800 design reference, sidebar deducted. */
function region(children: ReactNode, mode: ThemeMode, height = 640) {
    return (
        <ThemeScope mode={mode}>
            <div
                style={{
                    background: "var(--surface)",
                    border: "1px solid var(--surface-pressed-overlay)",
                    borderRadius: "8px",
                    display: "flex",
                    height: `${height}px`,
                    overflow: "hidden",
                    width: "1000px",
                }}
            >
                {children}
            </div>
        </ThemeScope>
    );
}

function column(children: ReactNode, mode: ThemeMode, height?: number) {
    return (
        <ThemeScope mode={mode}>
            <div
                style={{
                    background: "var(--surface)",
                    display: "flex",
                    flexDirection: "column",
                    padding: "24px",
                    width: "688px",
                    ...(height === undefined ? {} : { height: `${height}px` }),
                }}
            >
                {children}
            </div>
        </ThemeScope>
    );
}

export function HomeCardsPage() {
    let number = 0;
    const next = () => String(++number).padStart(2, "0");
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The server's suggestions on a new thread's page. Closed, one card with the rest peeking from beneath it; pressed, every card in full with its action, in a list that scrolls within the page and closes back into the stack."
            title="HomeCards"
        >
            {MODES.map((mode) => (
                <Specimen
                    detail={`${mode} · the new thread's page with the server's cards under its header · the header stands where it does without them`}
                    key={`page-${mode}`}
                    label={`On a new thread, closed · ${mode}`}
                    number={next()}
                    stage="app"
                >
                    {region(
                        taskCreationSpecimen(
                            <HappyAgentCreateTaskPage
                                homeCards={{ cards: HOME_CARDS, onAction: noop }}
                            />,
                            "",
                        ),
                        mode,
                    )}
                </Specimen>
            ))}
            {MODES.map((mode) => (
                <Specimen
                    detail={`${mode} · opened: the header folds up and fades in one glide, and the list takes the page from its top padding to the composer · close at the top right`}
                    key={`page-open-${mode}`}
                    label={`On a new thread, open · ${mode}`}
                    number={next()}
                    stage="app"
                >
                    {region(
                        taskCreationSpecimen(
                            <HappyAgentCreateTaskPage
                                homeCards={{
                                    cards: HOME_CARDS,
                                    defaultExpanded: true,
                                    onAction: noop,
                                }}
                            />,
                            "",
                        ),
                        mode,
                    )}
                </Specimen>
            ))}
            {MODES.map((mode) => (
                <Specimen
                    detail={`${mode} · one, two and many cards: none, one and two peeking 6px each, 12px narrower a side`}
                    key={`stacks-${mode}`}
                    label={`Stacks · ${mode}`}
                    number={next()}
                    stage="surface"
                >
                    {column(
                        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                            <HomeCards cards={HOME_CARDS.slice(2, 3)} onAction={noop} />
                            <HomeCards cards={HOME_CARDS.slice(1, 3)} onAction={noop} />
                            <HomeCards cards={HOME_CARDS} onAction={noop} />
                        </div>,
                        mode,
                    )}
                    <DimensionRule label="card 64px · 12px inset · mark 40px · radius 24px, picture 12px · title 15/20 bold · text 13/18" />
                </Specimen>
            ))}
            {MODES.map((mode) => (
                <Specimen
                    detail={`${mode} · a picture still loading: its ThumbHash, transparency kept, in the picture's place · an emoji and no icon beside it`}
                    key={`loading-${mode}`}
                    label={`Picture loading · ${mode}`}
                    number={next()}
                    stage="surface"
                >
                    {column(
                        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                            <HomeCards cards={HOME_CARDS_LOADING.slice(1, 2)} onAction={noop} />
                            <HomeCards
                                cards={HOME_CARDS_LOADING.slice(1, 2)}
                                defaultExpanded
                                onAction={noop}
                            />
                        </div>,
                        mode,
                    )}
                </Specimen>
            ))}
            {MODES.map((mode) => (
                <Specimen
                    detail={`${mode} · open, the server away: the actions say why and do nothing`}
                    key={`open-${mode}`}
                    label={`Open, server away · ${mode}`}
                    number={next()}
                    stage="surface"
                >
                    {column(
                        <HomeCards
                            cards={HOME_CARDS}
                            defaultExpanded
                            disabledReason="The server is away."
                            onAction={noop}
                        />,
                        mode,
                        560,
                    )}
                    <DimensionRule label="card 16px inset · radius 24px, picture 8px · 12px between cards · action 36px pill, full width" />
                </Specimen>
            ))}
        </ComponentPage>
    );
}
