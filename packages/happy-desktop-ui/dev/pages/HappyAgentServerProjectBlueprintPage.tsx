import { HappyAgentServerProjectPage } from "../../src/pages/serverProjects/HappyAgentServerProjectPage";
import { PersonOpenContext } from "../../src/PersonOpen";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-072";

const WINDOW = { width: 1100, height: 640 } as const;
const NARROW = { width: 440, height: 480 } as const;

export function HappyAgentServerProjectBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="One project on a Happy Cloud server, which agents make: its face, its name and who owns it in the header band, with Edit for its owner alone, and an empty body for now. A project the server no longer has says so instead."
            title="HappyAgentServerProjectPage"
        >
            <PersonOpenContext value={() => undefined}>
                <FullScreenSpecimen
                    detail="A project wearing an emoji, as its owner sees it: Edit opens the picker of its name and icon."
                    label="Project"
                    number="01"
                    screen="01-project-1100x640"
                    window={WINDOW}
                >
                    <HappyAgentServerProjectPage
                        onEdit={() => undefined}
                        project={{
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
                    <HappyAgentServerProjectPage project={{ name: "Quarterly planning" }} />
                </FullScreenSpecimen>
                <FullScreenSpecimen
                    detail="A narrow band drops who owns it before the name gives way."
                    label="Narrow"
                    number="03"
                    screen="03-narrow-440x480"
                    window={NARROW}
                >
                    <HappyAgentServerProjectPage
                        project={{
                            name: "A project with a rather long name that has to give way",
                            imageTile: { emoji: "🧪" },
                            owner: { userId: "user-theo", name: "Theo Lindqvist" },
                        }}
                    />
                </FullScreenSpecimen>
                <FullScreenSpecimen
                    detail="The server has no project by this address: removed, or projects turned off."
                    label="Missing"
                    number="04"
                    screen="04-missing-1100x640"
                    window={WINDOW}
                >
                    <HappyAgentServerProjectPage />
                </FullScreenSpecimen>
            </PersonOpenContext>
        </ComponentPage>
    );
}
