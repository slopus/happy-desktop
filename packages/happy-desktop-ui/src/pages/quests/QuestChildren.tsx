import type { QuestNode, QuestTreeSnapshot } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import {
    QuestNotices,
    QuestTreeFilterBar,
    type QuestTreePageActions,
} from "./HappyAgentQuestMissionsPage";
import type { QuestEntityPick } from "./QuestFields";
import type { QuestHost } from "./questPresentation";
import { QuestTree } from "./QuestTree";

/**
 * QuestChildren — a quest's missions with their tasks, or a mission's tasks,
 * as the part of its page that holds them: the Quests page's own tree, with
 * its filters, for what is in this one node.
 */
export function QuestChildren(props: {
    host: QuestHost;
    /** What the rows at the top are. */
    kind: "mission" | "task";
    /** The quest or the mission they are in, which a new one is made in. */
    parentId: string;
    tree: QuestTreeSnapshot;
    actions: QuestTreePageActions;
    /** The node open over them, in a quest's own tab. */
    openId?: string | null;
    onOpen: (node: QuestNode) => void;
    onLinkCopy: (node: QuestNode) => void;
    entityPicker?: (pick: QuestEntityPick) => ReactNode;
    column: "page" | "fill";
}) {
    const { actions, host, kind, tree } = props;
    const words = t().quests;
    const make = kind === "mission" ? words.action.newMission : words.action.newTask;
    const create = (): void => actions.createOpen(kind, props.parentId);
    const none = tree.rows.length === 0 && tree.creating === null;
    const bare = none && !tree.filtered && !tree.filter.archived;
    return (
        <div
            className="happy-quest-children"
            data-column={props.column}
            data-happy-desktop-ui="quest-children"
        >
            {bare ? null : (
                <div className="happy-quest-children__header">
                    <QuestTreeFilterBar actions={actions} host={host} tree={tree} />
                    <Button icon="plus" onClick={create} size="small" variant="secondary">
                        {make}
                    </Button>
                </div>
            )}
            {none ? (
                tree.error ? (
                    <EmptyState
                        action={{ label: t().common.action.tryAgain, onClick: actions.treeRetry }}
                        description={tree.error.message}
                        icon="alert"
                        size="panel"
                        title={words.modal.unreadable}
                    />
                ) : tree.loading ? (
                    <EmptyState icon="folder" size="panel" title={t().common.state.loading} />
                ) : bare ? (
                    <EmptyState
                        action={{ label: make, icon: "plus", onClick: create }}
                        icon="folder"
                        size="panel"
                        title={kind === "mission" ? words.tree.noMissions : words.tree.noTasks}
                    />
                ) : (
                    <EmptyState
                        action={{ label: words.tree.clearFilter, onClick: actions.filterClear }}
                        description={words.tree.noMatchDescription}
                        icon="search"
                        size="panel"
                        title={words.tree.noMatchTitle}
                    />
                )
            ) : (
                <QuestTree
                    actions={actions}
                    column={props.column}
                    entityPicker={props.entityPicker}
                    host={host}
                    label={words.kinds({ kind })}
                    leading={
                        <QuestNotices
                            error={tree.error?.message}
                            failures={tree.failures}
                            offline={tree.offline}
                            onDismiss={actions.failureDismiss}
                            onRetry={actions.treeRetry}
                        />
                    }
                    onLinkCopy={props.onLinkCopy}
                    onOpen={props.onOpen}
                    openId={props.openId ?? null}
                    tree={tree}
                />
            )}
        </div>
    );
}
