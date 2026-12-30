import { HappyAgentQuestPage } from "../../src/pages/quests/HappyAgentQuestPage";
import { PersonOpenContext } from "../../src/PersonOpen";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-072";

const WINDOW = { width: 1100, height: 640 } as const;
const NARROW = { width: 440, height: 480 } as const;

export function HappyAgentQuestBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One quest on a Happy Cloud server, which agents make: its face, its name and who owns it in the header band, with Edit for its owner alone, and an empty body for now. A quest the server no longer has says so instead."
            title="HappyAgentQuestPage"
        >
            <PersonOpenContext value={() => undefined}>
                <FullScreenSpecimen
                    detail="A quest wearing an emoji, as its owner sees it: Edit opens the picker of its name and icon."
                    label="Quest"
                    number="01"
                    screen="01-quest-1100x640"
                    window={WINDOW}
                >
                    <HappyAgentQuestPage
                        onEdit={() => undefined}
                        quest={{
                            name: "Website relaunch",
                            imageTile: { emoji: "🚀" },
                            owner: { userId: "user-maya", name: "Maya Okafor" },
                        }}
                    />
                </FullScreenSpecimen>
                <FullScreenSpecimen
                    detail="Without an icon of its own it wears the folder mark; the owner is not known yet."
                    label="No icon"
                    number="02"
                    screen="02-no-icon-1100x640"
                    window={WINDOW}
                >
                    <HappyAgentQuestPage quest={{ name: "Quarterly planning" }} />
                </FullScreenSpecimen>
                <FullScreenSpecimen
                    detail="A narrow band drops who owns it before the name gives way."
                    label="Narrow"
                    number="03"
                    screen="03-narrow-440x480"
                    window={NARROW}
                >
                    <HappyAgentQuestPage
                        quest={{
                            name: "A quest with a rather long name that has to give way",
                            imageTile: { emoji: "🧪" },
                            owner: { userId: "user-theo", name: "Theo Lindqvist" },
                        }}
                    />
                </FullScreenSpecimen>
                <FullScreenSpecimen
                    detail="The server has no quest by this address: removed, or quests turned off."
                    label="Missing"
                    number="04"
                    screen="04-missing-1100x640"
                    window={WINDOW}
                >
                    <HappyAgentQuestPage />
                </FullScreenSpecimen>
            </PersonOpenContext>
        </ComponentPage>
    );
}
