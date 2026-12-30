import type { ComponentProps } from "react";
import {
    HappyAgentQuestsPage,
    type HappyAgentQuestsPageEntry,
} from "../../src/pages/quests/HappyAgentQuestsPage";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-075";

const WINDOW = { width: 1100, height: 640 } as const;
const NARROW = { width: 440, height: 480 } as const;

const MAYA = { userId: "user-maya", name: "Maya Okafor" };
const THEO = { userId: "user-theo", name: "Theo Lindqvist" };

const QUESTS: readonly HappyAgentQuestsPageEntry[] = [
    {
        id: "relaunch",
        taskId: "relaunch",
        name: "Website relaunch",
        imageTile: { emoji: "🚀" },
        owner: MAYA,
    },
    { id: "planning", taskId: "planning", name: "Quarterly planning", owner: THEO },
    {
        id: "long",
        taskId: "long",
        name: "Move every customer still on the old billing plan to the new one before the end of the quarter, and write to each of them",
        imageTile: { emoji: "🧪" },
        owner: THEO,
    },
    { id: "unknown", taskId: "unknown", name: "Hiring", imageTile: { emoji: "🌱" } },
];

function Page(props: Partial<ComponentProps<typeof HappyAgentQuestsPage>>) {
    return (
        <HappyAgentQuestsPage
            empty="none"
            onQuestOpen={() => undefined}
            onRetry={() => undefined}
            quests={[]}
            {...props}
        />
    );
}

export function HappyAgentQuestsBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Every quest on a Happy Cloud server, newest first: a row each with its face, its name and who owns it, opening the quest's own tab. Agents make quests, so the page makes, searches and reorders nothing."
            title="HappyAgentQuestsPage"
        >
            <FullScreenSpecimen
                detail="An emoji, no icon of its own, a name too long for its row, and an owner not known yet."
                label="Quests"
                number="01"
                screen="01-quests-1100x640"
                window={WINDOW}
            >
                <Page quests={QUESTS} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The server has not answered yet."
                label="Loading"
                number="02"
                screen="02-loading-1100x640"
                window={WINDOW}
            >
                <Page empty="loading" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="No agent has made one."
                label="No quests"
                number="03"
                screen="03-none-1100x640"
                window={WINDOW}
            >
                <Page />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The first read failed."
                label="Error"
                number="04"
                screen="04-error-1100x640"
                window={WINDOW}
            >
                <Page error="This computer is offline." />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A later read failed: what was read before stays listed under the reason."
                label="Out of date, narrow"
                number="05"
                screen="05-stale-440x480"
                window={NARROW}
            >
                <Page error="This computer is offline." quests={QUESTS} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="An old address on a server where quests are off."
                label="Off"
                number="06"
                screen="06-off-1100x640"
                window={WINDOW}
            >
                <Page empty="off" />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
