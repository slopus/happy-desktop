import {
    questArtifactKey,
    type QuestNodeDetail,
    type QuestNodeName,
    type QuestSection,
} from "happy-desktop-state";
import type { FakeQuestCluster } from "happy-desktop-state/testing";
import { useState, type CSSProperties, type ReactNode } from "react";
import { ModalOverlay } from "../src/ModalOverlay";
import { HappyAgentQuestMissionsPage } from "../src/pages/quests/HappyAgentQuestMissionsPage";
import { QuestArtifacts } from "../src/pages/quests/QuestArtifacts";
import { QuestBoard } from "../src/pages/quests/QuestBoard";
import { QuestChildren } from "../src/pages/quests/QuestChildren";
import { QuestFeed, type QuestArtifactPick } from "../src/pages/quests/QuestFeed";
import type { QuestEntityPick } from "../src/pages/quests/QuestFields";
import type { QuestGrantPick } from "../src/pages/quests/QuestGrants";
import { QuestFindList } from "../src/pages/quests/QuestFindList";
import { QuestNodeModal, QuestTeamViewModal } from "../src/pages/quests/QuestNodeModal";
import { QuestNodeView } from "../src/pages/quests/QuestNodeView";
import { QuestOverview } from "../src/pages/quests/QuestOverview";
import { QuestPostView } from "../src/pages/quests/QuestPostView";
import { QuestViewSettings, type QuestPredicatePick } from "../src/pages/quests/QuestViewSettings";
import { QuestWorkflow } from "../src/pages/quests/QuestWorkflow";
import { HappyAgentDocumentSurfacePage } from "../src/pages/surfaces/HappyAgentDocumentSurfacePage";
import { questHostFixture, useQuestSnapshot } from "./questFixtures";
import { useDocumentAlone } from "./pages/documentFixtures";

/*
 * A quest server held in memory with everything drawn over it, put together as
 * the app puts it together: each store has one component that reads it.
 */

export interface QuestSpecimenEntry {
    /** Null for the team's own view settings. */
    readonly questId: string | null;
    readonly nodeId: string | null;
    readonly postId?: string;
    readonly section: QuestSection;
}

type Open = (place: {
    questId: string;
    nodeId: string;
    postId?: string;
    section?: QuestSection;
}) => void;

/** Where the reader is in the dialog, which the app keeps in its address. */
function usePlaces(first: readonly QuestSpecimenEntry[]) {
    const [entries, setEntries] = useState(first);
    return {
        entry: entries.at(-1),
        behind: entries.length > 1,
        open: ((place) =>
            setEntries([
                ...entries,
                { section: place.postId === undefined ? "overview" : "board", ...place },
            ])) satisfies Open,
        teamOpen: () => setEntries([{ questId: null, nodeId: null, section: "view" }]),
        sectionUpdate: (section: QuestSection) => {
            const { questId = null, nodeId = null } = entries.at(-1) ?? {};
            setEntries([...entries.slice(0, -1), { questId, nodeId, section }]);
        },
        back: () => setEntries(entries.slice(0, -1)),
        close: () => setEntries(first),
    };
}

const DOCUMENT = `The site is slow and says what we did two years ago. This quest replaces it before the January launch.

## What counts as done

- Every page loads in under a second
- Prices are right in **both currencies**
- [ ] Old addresses still work

> We keep the blog's address, whatever happens to its look.`;
const WORKFLOW = `## How we work here

1. Read the open questions on the board first.
2. Say which task you took with \`quest_start_work\`.
3. Post an update when a task changes status, with a picture where there is one.

Ask a person before changing a price.`;

const ARTIFACTS = [
    { kind: "catalog", id: "a1", label: "Pricing page draft", icon: "globe" },
    {
        kind: "catalog",
        id: "a2",
        label: "What twelve competitors charge, by plan and by country",
        icon: "doc",
    },
    { kind: "catalog", id: "a4", label: "Brand colors", icon: "image" },
    { kind: "task", id: "a1", label: "Price calculator", icon: "globe" },
    { kind: "catalog", id: "a5", label: "Interview notes, December", icon: "doc" },
] as const;

export const questArtifactPickerFixture = (pick: QuestArtifactPick): ReactNode => (
    <QuestFindList
        chosen={pick.chosen.map(questArtifactKey)}
        items={ARTIFACTS.map(({ kind, id, ...item }) => ({
            ...item,
            id: questArtifactKey({ kind, artifactId: id }),
        }))}
        label="Artifacts"
        noneLabel="No artifacts found"
        onChoose={(item) => {
            const one = ARTIFACTS.find(
                ({ kind, id }) => questArtifactKey({ kind, artifactId: id }) === item.id,
            );
            if (one) pick.onPick({ kind: one.kind, artifactId: one.id, title: one.label });
        }}
        placeholder="Find an artifact"
    />
);
export const questEntityPickerFixture = (pick: QuestEntityPick): ReactNode => (
    <QuestFindList
        chosen={pick.selected.map((one) => one.id)}
        items={[{ id: "organization:acme", label: "Acme", detail: "Company" }]}
        label="Records"
        noneLabel="Nothing found"
        onChoose={(item) =>
            pick.onPick([{ id: item.id, name: item.label, baseType: null, baseId: null }])
        }
        placeholder="Find a record"
    />
);
const predicatePicker = (pick: QuestPredicatePick): ReactNode => (
    <QuestFindList
        items={[
            { id: "core/note", label: "Note", detail: "core/note" },
            { id: "team/effort", label: "Effort", detail: "team/effort" },
        ]}
        label="Fields"
        noneLabel="No other fields in memory"
        onChoose={(item) =>
            pick.onPick({
                predicate: item.id,
                label: item.label,
                places: ["detail"],
                component: "text",
                valueType: "text",
                many: false,
            })
        }
        placeholder="Find a field from memory"
    />
);

function Document(props: { text: string }) {
    const live = useDocumentAlone(props.text, { name: "Steve Korshakov", tone: "ocean" });
    return (
        <HappyAgentDocumentSurfacePage
            content={{ kind: "live", ...live }}
            flow
            focusOnType={false}
        />
    );
}

/** The tasks in the quest, and a subtask of its agent, which is none of them. */
function GrantAgentPicker(props: {
    cluster: FakeQuestCluster;
    questId: string;
    nodeId: string;
    pick: QuestGrantPick;
}) {
    const { cluster, pick, questId } = props;
    const { members } = useQuestSnapshot(cluster.missions.members(questId));
    const offers = [
        ...(members ?? []).map(({ agentId, title }) => ({ id: agentId, label: title })),
        ...(props.nodeId === questId
            ? []
            : [{ id: "checker", label: "Link checker", detail: "Subtask" }]),
    ].filter(({ id }) => id !== questId && !pick.taken.includes(id));
    return (
        <QuestFindList
            items={offers.map((one) => ({ ...one, icon: "agents" }))}
            label="Agents in this quest"
            loading={members === null}
            noneLabel="No other agent is in this quest."
            onChoose={({ id, label }) => pick.onPick({ agentId: id, title: label })}
            placeholder="Find an agent"
        />
    );
}

function Overview(props: { cluster: FakeQuestCluster; detail: QuestNodeDetail; open: Open }) {
    const { cluster, detail, open } = props;
    const { missions } = cluster;
    const { questId, id } = detail.node;
    const spend = missions.spend(questId);
    const snapshot = useQuestSnapshot(spend);
    const grants = missions.grants(questId);
    const granted = useQuestSnapshot(grants);
    return (
        <QuestOverview
            detail={detail}
            document={<Document key={id} text={id === "relaunch" ? DOCUMENT : ""} />}
            entityPicker={questEntityPickerFixture}
            {...(detail.grants === null
                ? {}
                : {
                      grants: {
                          snapshot: granted,
                          actions: grants,
                          agentPicker: (pick: QuestGrantPick) => (
                              <GrantAgentPicker
                                  nodeId={id}
                                  cluster={cluster}
                                  pick={pick}
                                  questId={questId}
                              />
                          ),
                          onNodeOpen: (node: QuestNodeName) => open({ questId, nodeId: node.id }),
                      },
                  })}
            host={questHostFixture}
            onChange={(change) => missions.node(id).nodeChange(change)}
            onNeedsOpen={() => open({ questId, nodeId: id, section: "board" })}
            onNodeOpen={(nodeId) => open({ questId, nodeId })}
            onSpendRetry={spend.spendRetry}
            {...(detail.node.kind === "quest" ? { spend: snapshot } : {})}
        />
    );
}

function Children(props: { cluster: FakeQuestCluster; detail: QuestNodeDetail; open: Open }) {
    const { cluster, detail, open } = props;
    const { node } = detail;
    const store = cluster.missions.children(
        node.kind === "quest"
            ? { questId: node.id }
            : { questId: node.questId, missionId: node.id },
    );
    return (
        <QuestChildren
            actions={store}
            column="fill"
            entityPicker={questEntityPickerFixture}
            host={questHostFixture}
            kind={node.kind === "quest" ? "mission" : "task"}
            onLinkCopy={() => undefined}
            onOpen={(child) => open({ questId: child.questId, nodeId: child.id })}
            parentId={node.id}
            tree={useQuestSnapshot(store)}
        />
    );
}

function Feed(props: { cluster: FakeQuestCluster; detail: QuestNodeDetail; open: Open }) {
    const { cluster, detail, open } = props;
    const { questId } = detail.node;
    const store = cluster.missions.feed(detail.node.id);
    return (
        <QuestFeed
            actions={store}
            artifactPicker={questArtifactPickerFixture}
            detail={detail}
            entityPicker={questEntityPickerFixture}
            feed={useQuestSnapshot(store)}
            host={questHostFixture}
            onNodeOpen={({ id }) => open({ questId, nodeId: id })}
            onPostOpen={(postId, { id }) => open({ questId, nodeId: id, postId })}
        />
    );
}

function Artifacts(props: { cluster: FakeQuestCluster; detail: QuestNodeDetail; open: Open }) {
    const { cluster, detail, open } = props;
    const store = cluster.missions.artifacts(detail.node.id);
    return (
        <QuestArtifacts
            actions={store}
            artifactPicker={questArtifactPickerFixture}
            artifacts={useQuestSnapshot(store)}
            detail={detail}
            host={questHostFixture}
            onNodeOpen={({ id }) => open({ questId: detail.node.questId, nodeId: id })}
        />
    );
}

function Board(props: { cluster: FakeQuestCluster; detail: QuestNodeDetail; open: Open }) {
    const { cluster, detail, open } = props;
    const { questId, id } = detail.node;
    const store = cluster.missions.board(id);
    return (
        <QuestBoard
            actions={store}
            board={useQuestSnapshot(store)}
            detail={detail}
            host={questHostFixture}
            onNodeOpen={(node) => open({ questId, nodeId: node.id })}
            onPostOpen={(postId) => open({ questId, nodeId: id, postId })}
        />
    );
}

function Post(props: {
    cluster: FakeQuestCluster;
    detail: QuestNodeDetail;
    postId: string;
    open: Open;
}) {
    const { cluster, detail, open, postId } = props;
    const { questId, id } = detail.node;
    const store = cluster.missions.post(postId);
    return (
        <QuestPostView
            actions={store}
            detail={detail}
            host={questHostFixture}
            onLeave={() => open({ questId, nodeId: id })}
            onNodeOpen={(node) => open({ questId, nodeId: node.id })}
            post={useQuestSnapshot(store)}
        />
    );
}

function Workflow(props: { cluster: FakeQuestCluster; detail: QuestNodeDetail }) {
    const { cluster, detail } = props;
    const store = cluster.missions.node(detail.node.id);
    const node = useQuestSnapshot(store);
    return (
        <QuestWorkflow
            changing={node.workflowChanging}
            {...(detail.workflowDocumentId === null
                ? {}
                : { document: <Document text={WORKFLOW} /> })}
            failure={node.workflowFailure}
            kind={detail.node.kind}
            onFailureDismiss={store.workflowFailureDismiss}
            onStart={store.workflowStart}
            onStop={store.workflowStop}
            teamPage={{ title: "How quests work here", onOpen: () => undefined }}
        />
    );
}

function View(props: {
    cluster: FakeQuestCluster;
    layer: "team" | "quest" | "mission";
    nodeId: string | null;
}) {
    const store = props.cluster.missions.view(props.nodeId);
    const settings = useQuestSnapshot(store);
    return (
        <QuestViewSettings
            actions={store}
            layer={props.layer}
            predicatePicker={predicatePicker}
            settings={settings}
            {...(props.layer === "team"
                ? {
                      workflowPage: {
                          title: settings.workflowItemId === null ? null : "How quests work here",
                          onOpen: () => undefined,
                          picker: ({ onPick }) => (
                              <QuestFindList
                                  items={[
                                      { id: "h1", label: "How quests work here", icon: "book" },
                                  ]}
                                  label="Pages"
                                  noneLabel="No pages found"
                                  onChoose={(item) => onPick(item.id)}
                                  placeholder="Find a page"
                              />
                          ),
                      },
                  }
                : {})}
        />
    );
}

/** What an open node's chosen part shows. */
export function QuestSectionSpecimen(props: {
    cluster: FakeQuestCluster;
    detail: QuestNodeDetail;
    entry: QuestSpecimenEntry;
    open: Open;
}) {
    const { cluster, detail, entry, open } = props;
    if (entry.postId !== undefined)
        return (
            <Post
                cluster={cluster}
                detail={detail}
                key={entry.postId}
                open={open}
                postId={entry.postId}
            />
        );
    switch (entry.section) {
        case "overview":
            return <Overview cluster={cluster} detail={detail} open={open} />;
        case "missions":
        case "tasks":
            return <Children cluster={cluster} detail={detail} open={open} />;
        case "feed":
            return <Feed cluster={cluster} detail={detail} open={open} />;
        case "artifacts":
            return <Artifacts cluster={cluster} detail={detail} open={open} />;
        case "board":
            return <Board cluster={cluster} detail={detail} open={open} />;
        case "workflow":
            return <Workflow cluster={cluster} detail={detail} />;
        case "view":
            return (
                <View
                    cluster={cluster}
                    layer={detail.node.kind === "mission" ? "mission" : "quest"}
                    nodeId={detail.node.id}
                />
            );
    }
}

/** The dialog over a node, as its stores say. */
export function QuestModalSpecimen(props: {
    cluster: FakeQuestCluster;
    entry: QuestSpecimenEntry & { readonly nodeId: string };
    open: Open;
    onSection: (section: QuestSection) => void;
    onBack?: () => void;
    onClose: () => void;
}) {
    const { cluster, entry, open } = props;
    const { missions } = cluster;
    const store = missions.node(entry.nodeId);
    const node = useQuestSnapshot(store);
    const post = useQuestSnapshot(missions.post(entry.postId ?? "none"));
    const { detail } = node;
    return (
        <QuestNodeModal
            acts={{
                onLinkCopy: () => undefined,
                onArchivedChange: (archived) => store.nodeChange({ archived }),
            }}
            host={questHostFixture}
            node={node}
            onClose={props.onClose}
            onFailureDismiss={store.failureDismiss}
            onNodeOpen={(name: QuestNodeName) =>
                open({ questId: entry.questId ?? "", nodeId: name.id })
            }
            onPostLeave={() => props.onSection("board")}
            onRetry={store.nodeRetry}
            onSectionChange={props.onSection}
            section={entry.section}
            {...(props.onBack ? { onBack: props.onBack } : {})}
            {...(entry.postId === undefined
                ? {}
                : { post: { id: entry.postId, title: post.post?.title ?? "Post" } })}
        >
            {detail ? (
                <QuestSectionSpecimen cluster={cluster} detail={detail} entry={entry} open={open} />
            ) : null}
        </QuestNodeModal>
    );
}

const SCRIM: CSSProperties = {
    display: "flex",
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: "100%",
    background: "var(--overlay-backdrop)",
};

/** The dialog by itself on the dim it opens over, at one place. */
export function QuestModalStill(props: {
    create: () => FakeQuestCluster;
    entry: QuestSpecimenEntry & { readonly nodeId: string };
}) {
    const [cluster] = useState(props.create);
    const places = usePlaces([props.entry]);
    const { entry = props.entry } = places;
    return (
        <div style={SCRIM}>
            <QuestModalSpecimen
                cluster={cluster}
                entry={{ ...entry, nodeId: entry.nodeId ?? props.entry.nodeId }}
                onClose={places.close}
                onSection={places.sectionUpdate}
                open={places.open}
                {...(places.behind ? { onBack: places.back } : {})}
            />
        </div>
    );
}

/** The team's own view settings, in the same dialog with nothing open in it. */
export function QuestTeamViewStill(props: { create: () => FakeQuestCluster }) {
    const [cluster] = useState(props.create);
    return (
        <div style={SCRIM}>
            <QuestTeamViewModal onClose={() => undefined}>
                <View cluster={cluster} layer="team" nodeId={null} />
            </QuestTeamViewModal>
        </div>
    );
}

/** The whole of it: the page, and the dialog over it, worked as the app works them. */
export function QuestWorkbench(props: { create: () => FakeQuestCluster }) {
    const [cluster] = useState(props.create);
    const { missions } = cluster;
    const store = missions.tree();
    const tree = useQuestSnapshot(store);
    const places = usePlaces([]);
    const { entry } = places;
    const nodeId = entry?.nodeId ?? null;
    return (
        <>
            <HappyAgentQuestMissionsPage
                actions={store}
                entityPicker={questEntityPickerFixture}
                host={questHostFixture}
                onLinkCopy={() => undefined}
                onOpen={(node) => places.open({ questId: node.questId, nodeId: node.id })}
                onViewOpen={places.teamOpen}
                openId={nodeId}
                tree={tree}
            />
            {entry ? (
                <ModalOverlay onDismiss={places.close}>
                    {nodeId === null ? (
                        <QuestTeamViewModal onClose={places.close}>
                            <View cluster={cluster} layer="team" nodeId={null} />
                        </QuestTeamViewModal>
                    ) : (
                        <QuestModalSpecimen
                            cluster={cluster}
                            entry={{ ...entry, nodeId }}
                            onClose={places.close}
                            onSection={places.sectionUpdate}
                            open={places.open}
                            {...(places.behind ? { onBack: places.back } : {})}
                        />
                    )}
                </ModalOverlay>
            ) : null}
        </>
    );
}

/** A node as a quest's own tab shows it, across the pane. */
export function QuestTabStill(props: { create: () => FakeQuestCluster; nodeId: string }) {
    const [cluster] = useState(props.create);
    const [entry, setEntry] = useState<QuestSpecimenEntry>({
        questId: props.nodeId,
        nodeId: props.nodeId,
        section: "overview",
    });
    const { detail } = useQuestSnapshot(cluster.missions.node(props.nodeId));
    if (!detail) return null;
    return (
        <div
            style={{
                ...SCRIM,
                alignItems: "stretch",
                background: "var(--surface)",
                paddingTop: 12,
            }}
        >
            <QuestNodeView
                column="page"
                detail={detail}
                onSectionChange={(section) => setEntry({ ...entry, section })}
                section={entry.section}
            >
                <QuestSectionSpecimen
                    cluster={cluster}
                    detail={detail}
                    entry={entry}
                    open={() => undefined}
                />
            </QuestNodeView>
        </div>
    );
}
