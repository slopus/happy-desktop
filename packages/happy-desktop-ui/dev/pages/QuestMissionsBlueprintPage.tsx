import {
    fakeQuestClusterCreate,
    fakeQuestSeedLarge,
    type FakeQuestCluster,
} from "happy-desktop-state/testing";
import { useState } from "react";
import { HappyAgentQuestMissionsPage } from "../../src/pages/quests/HappyAgentQuestMissionsPage";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    questHostFixture,
    questSeedFixture,
    questTreeOpen,
    useQuestSnapshot,
} from "../questFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-076";

const WINDOW = { width: 1200, height: 720 } as const;
const NARROW = { width: 560, height: 640 } as const;
const OPEN = ["relaunch", "pages", "launch", "long", "letters"] as const;

/** One server and the page over it, worked as the app works it. */
function Page(props: { create: () => FakeQuestCluster; large?: boolean }) {
    const [cluster] = useState(props.create);
    const store = cluster.missions.tree();
    const tree = useQuestSnapshot(store);
    return (
        <HappyAgentQuestMissionsPage
            actions={store}
            host={questHostFixture}
            onLinkCopy={() => undefined}
            onOpen={() => undefined}
            onViewOpen={() => undefined}
            openId={null}
            tree={tree}
        />
    );
}

const demo = (then?: (cluster: FakeQuestCluster) => void) => (): FakeQuestCluster => {
    const cluster = fakeQuestClusterCreate(questSeedFixture);
    questTreeOpen(cluster.missions.tree(), OPEN);
    then?.(cluster);
    return cluster;
};
const large = (): FakeQuestCluster => {
    const cluster = fakeQuestClusterCreate(
        fakeQuestSeedLarge("steve", { quests: 200, missions: 2_000, tasks: 20_000 }),
    );
    // Reached by the measuring script, which acts as another writer would.
    Object.assign(globalThis, { questClusterLarge: cluster });
    return cluster;
};

export function QuestMissionsBlueprintPage() {
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="Every quest of a server with its missions and their tasks, as one tree changed in place. Each specimen works, against quests held in memory: fold, rename, drag, and change any field."
            title="HappyAgentQuestMissionsPage"
        >
            <FullScreenSpecimen
                detail="Active, blocked, private, done and very long quests; a mission's tasks in every category."
                label="Quests"
                number="01"
                screen="01-quests-1200x720"
                window={WINDOW}
            >
                <Page create={demo()} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Fields give way last one first; each row keeps its status."
                label="Narrow"
                number="02"
                screen="02-narrow-560x640"
                window={NARROW}
            >
                <Page create={demo()} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="What matches, with the quest and mission it is in."
                label="Filtered"
                number="03"
                screen="03-filtered-1200x720"
                window={WINDOW}
            >
                <Page
                    create={demo((cluster) =>
                        cluster.missions.tree().filterBlockedOnMeUpdate(true),
                    )}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A filter nothing fits."
                label="No match"
                number="04"
                screen="04-no-match-1200x720"
                window={WINDOW}
            >
                <Page
                    create={demo((cluster) =>
                        cluster.missions.tree().filterTextUpdate("nothing is called this"),
                    )}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A new task is being named in its place."
                label="Creating"
                number="05"
                screen="05-creating-1200x720"
                window={WINDOW}
            >
                <Page
                    create={demo((cluster) => {
                        const tree = cluster.missions.tree();
                        tree.createOpen("task", "launch");
                        tree.createTextUpdate("Book the launch call");
                    })}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The server has not answered yet."
                label="Loading"
                number="06"
                screen="06-loading-1200x720"
                window={WINDOW}
            >
                <Page create={demo((cluster) => cluster.hold(true))} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Nobody has made one."
                label="No quests"
                number="07"
                screen="07-none-1200x720"
                window={WINDOW}
            >
                <Page
                    create={() =>
                        fakeQuestClusterCreate({ viewerId: "steve", users: [], nodes: [] })
                    }
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The first read was refused."
                label="Error"
                number="08"
                screen="08-error-1200x720"
                window={WINDOW}
            >
                <Page
                    create={demo((cluster) =>
                        cluster.fail("GET v0/quests/tree", 500, "The server had a problem.", {
                            always: true,
                        }),
                    )}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The connection went after the quests were read, and a change was refused."
                label="Offline and undone"
                number="09"
                screen="09-offline-1200x720"
                window={WINDOW}
            >
                <Page
                    create={demo((cluster) => {
                        setTimeout(() => {
                            cluster.fail("PATCH", 403, "Only its owner can change it.");
                            cluster.missions.tree().nodeChange("planning", { title: "Planning" });
                        }, 300);
                        setTimeout(() => cluster.offline(true), 700);
                    })}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="200 quests, 2,000 missions and 20,000 tasks; only the rows on screen are drawn."
                label="Many"
                number="10"
                screen="10-many-1200x720"
                window={WINDOW}
            >
                <Page create={large} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="No try to change one was answered, about 15 seconds after the page opens. A later change went through."
                label="Could not be confirmed"
                number="11"
                screen="11-unconfirmed-1200x720"
                window={WINDOW}
            >
                <Page
                    create={demo((cluster) => {
                        setTimeout(() => {
                            cluster.fail("PATCH v0/quest-nodes/planning", 0, "No answer", {
                                always: true,
                            });
                            const tree = cluster.missions.tree();
                            tree.nodeChange("planning", { title: "Planning" });
                            tree.nodeChange("launch", { title: "Launch day" });
                        }, 300);
                    })}
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
