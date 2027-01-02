import type { QuestSpecimenEntry } from "../questWorkbench";
import { fakeQuestClusterCreate, type FakeQuestCluster } from "happy-desktop-state/testing";
import type { QuestGrant } from "happy-desktop-state";
import type { ReactNode } from "react";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { questSeedFixture, questTreeOpen } from "../questFixtures";
import {
    QuestModalStill,
    QuestTabStill,
    QuestTeamViewStill,
    QuestWorkbench,
} from "../questWorkbench";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-077";

const WINDOW = { width: 1200, height: 880 } as const;
const NARROW = { width: 640, height: 720 } as const;

const demo =
    (then?: (cluster: FakeQuestCluster) => void, seed = questSeedFixture) =>
    (): FakeQuestCluster => {
        const cluster = fakeQuestClusterCreate(seed);
        for (const scope of [{ questId: "relaunch" }] as const)
            questTreeOpen(cluster.missions.children(scope), ["pages", "launch"]);
        then?.(cluster);
        return cluster;
    };
const at = (
    nodeId: string,
    section: QuestSpecimenEntry["section"] = "overview",
    postId?: string,
): QuestSpecimenEntry & { nodeId: string } => ({
    questId: "relaunch",
    nodeId,
    section,
    ...(postId === undefined ? {} : { postId }),
});

function Screen(props: {
    number: string;
    name: string;
    label: string;
    detail: string;
    narrow?: boolean;
    children: ReactNode;
}) {
    return (
        <FullScreenSpecimen
            detail={props.detail}
            label={props.label}
            number={props.number}
            screen={`${props.number}-${props.name}`}
            window={props.narrow ? NARROW : WINDOW}
        >
            {props.children}
        </FullScreenSpecimen>
    );
}

const DAY = 86_400_000;
/** Fields of every type a team can add, holding several values where they may. */
const manyValues = (cluster: FakeQuestCluster): void => {
    const added = [
        ["team/reviews", "Review days", "timestamp", "many", [DAY * 20_820, DAY * 20_827]],
        ["team/signed", "Signed", "boolean", "many", [true, false]],
        ["team/sizes", "Sizes", "number", "many", [3, 5.5]],
        ["team/tags", "Tags", "text", "many", ["checkout", "copy"]],
        ["team/source", "Source", "json", "one", { sheet: 4 }],
    ] as const;
    void cluster.request("PATCH", "v0/quest-settings", {
        view: {
            fields: {
                task: Object.fromEntries(
                    added.map(([predicate, label, valueType, cardinality], index) => [
                        predicate,
                        { label, valueType, cardinality, order: 80 + index },
                    ]),
                ),
            },
        },
    });
    cluster.nodeChange("pricing", {
        fields: {
            ...cluster.node("pricing")?.fields,
            ...Object.fromEntries(added.map(([predicate, , , , value]) => [predicate, value])),
        },
    });
};

/** Gives the landing pages to an agent, as the dialog does once the reader allows it. */
const grantGive = (
    { missions }: FakeQuestCluster,
    agent: { readonly agentId: string; readonly title: string },
): void => {
    const { detail } = missions.node("pages").get();
    if (!detail) return;
    const ask = missions.grants("relaunch").grantAsk(detail, agent);
    const allow = (): void => {
        if (ask.get().stop !== null) return;
        ask.allow("");
        stop();
    };
    const stop = ask.subscribe(allow);
    allow();
};
/** Once the grant of the landing pages is read, with its page. */
const grantsRead = (cluster: FakeQuestCluster, then: (grant: QuestGrant) => void): void => {
    const grants = cluster.missions.grants("relaunch");
    const node = cluster.missions.node("pages");
    const look = (): void => {
        const given = grants.get().grants?.given.find((one) => one.node.id === "pages");
        if (!given || !node.get().detail) return;
        for (const stop of stops) stop();
        then(given);
    };
    const stops = [grants.subscribe(look), node.subscribe(look)];
};
const grantChanges = (cluster: FakeQuestCluster): void =>
    grantsRead(cluster, (given) => {
        cluster.fail("PUT", 409, "This agent is no longer in the quest.");
        grantGive(cluster, { agentId: "writer", title: "Launch writer" });
        cluster.fail("DELETE", 0, "No answer", { always: true });
        cluster.missions.grants("relaunch").grantTakeBack(given);
    });
const grantHidden = (cluster: FakeQuestCluster): void =>
    grantsRead(cluster, (given) => {
        cluster.fail("DELETE", 0, "No answer", { always: true });
        cluster.missions.grants("relaunch").grantTakeBack(given);
        setTimeout(() => cluster.agentReadable("relaunch", "builder", false), 300);
    });

export function QuestNodeBlueprintPage() {
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="A quest, a mission or a task in one dialog that holds its frame: its overview, what is in it, updates, artifacts, board, workflow and view settings. A quest's own tab shows the same parts across the pane."
            title="QuestNodeModal"
        >
            <Screen
                detail="Click a row: the dialog opens over the page, which keeps its scroll and folds. Everything in it works."
                label="Over the page"
                name="workbench"
                number="01"
            >
                <QuestWorkbench
                    create={demo((cluster) =>
                        questTreeOpen(cluster.missions.tree(), ["relaunch", "pages", "launch"]),
                    )}
                />
            </Screen>
            <Screen
                detail="Fields, status, progress, spending, who works on it, and its description."
                label="Quest"
                name="quest"
                number="02"
            >
                <QuestModalStill create={demo()} entry={at("relaunch")} />
            </Screen>
            <Screen
                detail="Blocked on the reader, with the reason."
                label="Task"
                name="task"
                number="03"
            >
                <QuestModalStill create={demo()} entry={at("legal")} />
            </Screen>
            <Screen
                detail="A quest's missions with their tasks, changed in place."
                label="Missions"
                name="missions"
                number="04"
            >
                <QuestModalStill create={demo()} entry={at("relaunch", "missions")} />
            </Screen>
            <Screen
                detail="A mission nobody planned yet."
                label="No tasks"
                name="no-tasks"
                number="05"
            >
                <QuestModalStill create={demo()} entry={at("empty", "tasks")} />
            </Screen>
            <Screen
                detail="Every kind of entry under the composer."
                label="Updates"
                name="feed"
                number="06"
            >
                <QuestModalStill create={demo()} entry={at("relaunch", "feed")} />
            </Screen>
            <Screen
                detail="An update with a field change and an artifact in it, and one that was refused."
                label="Writing an update"
                name="feed-writing"
                number="07"
            >
                <QuestModalStill
                    create={demo((cluster) => {
                        const { missions } = cluster;
                        const feed = missions.feed("pricing");
                        const node = missions.node("pricing");
                        const stop = node.subscribe(() => {
                            const { detail } = node.get();
                            if (!detail) return;
                            stop();
                            cluster.fail("POST", 403, "You can only read this quest.");
                            feed.draftTextUpdate("The table is ready to look at.");
                            feed.draftSubmit(detail.node);
                            feed.draftTextUpdate(
                                "It also fits on a phone now.\n\nOne thing is left: ",
                            );
                            feed.draftChangeUpdate({
                                status: { id: "in_review", category: "active" },
                                fields: { "quest/priority": "high" },
                            });
                            feed.draftArtifactAdd({
                                kind: "catalog",
                                artifactId: "a1",
                                title: "Pricing page draft",
                            });
                        });
                    })}
                    entry={at("pricing", "feed")}
                />
            </Screen>
            <Screen
                detail="Those of the quest and of what is in it."
                label="Artifacts"
                name="artifacts"
                number="08"
            >
                <QuestModalStill create={demo()} entry={at("relaunch", "artifacts")} />
            </Screen>
            <Screen
                detail="A question for the reader stands out; one that was answered says by whom."
                label="Board"
                name="board"
                number="09"
            >
                <QuestModalStill create={demo()} entry={at("relaunch", "board")} />
            </Screen>
            <Screen
                detail="A new post that asks two people."
                label="Writing a post"
                name="board-writing"
                number="10"
            >
                <QuestModalStill
                    create={demo((cluster) => {
                        const board = cluster.missions.board("relaunch");
                        board.composeOpen();
                        board.draftTitleUpdate("Who presents on launch day?");
                        board.draftTextUpdate("It is a **20 minute** call.");
                        board.draftNeedsUpdate({ kind: "user", userIds: ["ana", "maya"] });
                    })}
                    entry={at("relaunch", "board")}
                />
            </Screen>
            <Screen
                detail="Comments in a tree that folds, one deleted, one by an agent the reader can't see, and a reply being written."
                label="Post"
                name="post"
                number="11"
            >
                <QuestModalStill
                    create={demo((cluster) => {
                        const post = cluster.missions.post("p1");
                        post.replyOpen("c3");
                        post.replyTextUpdate("c3", "Calendar days.");
                    })}
                    entry={at("relaunch", "board", "p1")}
                />
            </Screen>
            <Screen
                detail="The quest's own, beside the team's page."
                label="Workflow"
                name="workflow"
                number="12"
            >
                <QuestModalStill create={demo()} entry={at("relaunch", "workflow")} />
            </Screen>
            <Screen
                detail="A mission without one."
                label="No workflow"
                name="no-workflow"
                number="13"
            >
                <QuestModalStill create={demo()} entry={at("pages", "workflow")} />
            </Screen>
            <Screen
                detail="Fields and statuses of this quest, and where it differs from the team's."
                label="View settings"
                name="view"
                number="14"
            >
                <QuestModalStill
                    create={demo((cluster) => {
                        const view = cluster.missions.view("relaunch");
                        const stop = view.subscribe(() => {
                            if (!view.get().view) return;
                            stop();
                            view.fieldPatch("task", "quest/priority", { label: "Urgency" });
                            view.statusPatch("task", "in_review", { enabled: false });
                        });
                    })}
                    entry={at("relaunch", "view")}
                />
            </Screen>
            <Screen
                detail="What every quest of the server starts from, with its workflow page."
                label="Team view settings"
                name="team-view"
                number="15"
            >
                <QuestTeamViewStill create={demo()} />
            </Screen>
            <Screen
                detail="A title too long for the path."
                label="Long title"
                name="long"
                number="16"
            >
                <QuestModalStill create={demo()} entry={{ ...at("long"), questId: "long" }} />
            </Screen>
            <Screen
                detail="Only its owner can see it, and it was put away."
                label="Private and archived"
                name="private"
                number="17"
            >
                <QuestModalStill
                    create={demo((cluster) => cluster.nodeChange("planning", { archived: true }))}
                    entry={{ ...at("planning"), questId: "planning" }}
                />
            </Screen>
            <Screen
                detail="The first read has not answered."
                label="Loading"
                name="loading"
                number="18"
            >
                <QuestModalStill create={demo((c) => c.hold(true))} entry={at("relaunch")} />
            </Screen>
            <Screen detail="The first read was refused." label="Error" name="error" number="19">
                <QuestModalStill
                    create={demo((c) =>
                        c.fail("GET v0/quest-nodes", 500, "The server had a problem.", {
                            always: true,
                        }),
                    )}
                    entry={at("relaunch")}
                />
            </Screen>
            <Screen
                detail="It was deleted, or made private, while it was open."
                label="Gone"
                name="gone"
                number="20"
            >
                <QuestModalStill
                    create={demo((c) => {
                        setTimeout(() => c.nodeRemove("pricing"), 300);
                    })}
                    entry={at("pricing", "feed")}
                />
            </Screen>
            <Screen
                detail="The connection went, and a change was refused."
                label="Offline and undone"
                name="offline"
                number="21"
            >
                <QuestModalStill
                    create={demo((c) => {
                        setTimeout(() => {
                            c.fail("PATCH", 403, "Only its owner can change it.");
                            c.missions.node("pages").nodeChange({ title: "Landing" });
                        }, 300);
                        setTimeout(() => c.offline(true), 700);
                    })}
                    entry={at("pages")}
                />
            </Screen>
            <Screen
                detail="The fields stand between the title and the description."
                label="In a narrow tab"
                name="narrow"
                narrow
                number="22"
            >
                <QuestTabStill create={demo()} nodeId="relaunch" />
            </Screen>
            <Screen
                detail="The quest's own tab: the same parts on the pane's reading column."
                label="In a quest's tab"
                name="tab"
                number="23"
            >
                <QuestTabStill create={demo()} nodeId="relaunch" />
            </Screen>
            <Screen
                detail="Fields a team added: several dates, yes and no, numbers and words are changed one value at a time; one with no control is only read."
                label="Fields with several values"
                name="values"
                number="24"
            >
                <QuestModalStill create={demo(manyValues)} entry={at("pricing")} />
            </Screen>
            <Screen
                detail="Who may prove a mission to outside services: one being taken back, and one that was refused."
                label="Proving it to outside services"
                name="grants"
                number="25"
            >
                <QuestModalStill create={demo(grantChanges)} entry={at("pages")} />
            </Screen>
            <Screen
                detail="The reader does not own the quest: they see who may, and may copy what to trust."
                label="Grants of someone else's quest"
                name="grants-read"
                number="26"
            >
                <QuestModalStill
                    create={demo(undefined, { ...questSeedFixture, viewerId: "maya" })}
                    entry={at("relaunch")}
                />
            </Screen>
            <Screen
                detail="A server whose tokens name no quest: nothing of grants is there."
                label="Without grants"
                name="grants-none"
                number="27"
            >
                <QuestModalStill
                    create={demo(undefined, { ...questSeedFixture, tokensOff: true })}
                    entry={at("relaunch")}
                />
            </Screen>
            <Screen
                detail="Its agent went out of the reader's sight while a grant was being taken back: nothing names it any more."
                label="A change of an agent that is hidden now"
                name="grants-hidden"
                number="28"
            >
                <QuestModalStill create={demo(grantHidden)} entry={at("pages")} />
            </Screen>
        </ComponentPage>
    );
}
