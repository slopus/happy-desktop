import {
    questArtifactKey,
    type QuestArtifact,
    type QuestArtifactsSnapshot,
    type QuestArtifactsStore,
    type QuestNodeDetail,
    type QuestNodeName,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon, type IconName } from "../../Icon";
import { PopoverButton } from "../../PopoverButton";
import { Spinner } from "../../Spinner";
import { QuestAuthorLine, QuestNodeLink, QuestTime } from "./QuestContent";
import { QuestOlder, type QuestArtifactPick } from "./QuestFeed";
import { QuestPane } from "./QuestNodeView";
import { QuestFailureNotice } from "./QuestNoticeStack";
import { questNodeTitle, type QuestHost } from "./questPresentation";

/** What the list does to its store; the store itself fits. */
export type QuestArtifactsActions = Omit<QuestArtifactsStore, "get" | "subscribe" | symbol>;

/** The glyph of each type an artifact names; any other is a document's. */
const TYPE_ICON: Readonly<Record<string, IconName>> = {
    html: "globe",
    todo_list: "tasks",
    calendar: "calendar",
    image: "image",
    gen_ui: "widget",
    model: "model",
    video: "play",
};

/** QuestArtifacts — every artifact of a node and of what is in it, each opening beside the work. */
export function QuestArtifacts(props: {
    host: QuestHost;
    detail: QuestNodeDetail;
    artifacts: QuestArtifactsSnapshot;
    actions: QuestArtifactsActions;
    onNodeOpen: (node: QuestNodeName) => void;
    artifactPicker?: (pick: QuestArtifactPick) => ReactNode;
}) {
    const { actions, artifacts, detail, host } = props;
    const words = t().quests.artifacts;
    const none = artifacts.items.length === 0 && artifacts.linking.length === 0;
    const { failure } = artifacts;
    return (
        <QuestPane
            data-testid="quest-artifacts"
            header={
                props.artifactPicker ? (
                    <PopoverButton
                        className="happy-quest-pane__add"
                        label={words.add}
                        trigger={(open) => (
                            <Button {...open} icon="plus" size="small" variant="secondary">
                                {words.add}
                            </Button>
                        )}
                        width={320}
                    >
                        {(close) =>
                            props.artifactPicker?.({
                                chosen: artifacts.items,
                                onPick: (artifact) => {
                                    actions.artifactLink(artifact);
                                    close();
                                },
                            })
                        }
                    </PopoverButton>
                ) : undefined
            }
            notice={
                failure ? (
                    <QuestFailureNotice
                        failure={failure}
                        onDismiss={actions.failureDismiss}
                        onRetry={actions.failureRetry}
                        unconfirmed={t().quests.tree.changeUnconfirmed({ title: failure.title })}
                        undone={words.changeUndone({
                            title: failure.title,
                            reason: failure.error.message,
                        })}
                    />
                ) : null
            }
        >
            {none ? (
                artifacts.error ? (
                    <EmptyState
                        action={{
                            label: t().common.action.tryAgain,
                            onClick: actions.artifactsRetry,
                        }}
                        description={artifacts.error.message}
                        icon="alert"
                        size="inline"
                        title={words.unreadable}
                    />
                ) : (
                    <EmptyState
                        {...(artifacts.loading ? {} : { description: words.emptyDescription })}
                        icon="doc"
                        size="inline"
                        title={artifacts.loading ? t().common.state.loading : words.empty}
                    />
                )
            ) : (
                <ul className="happy-quest-artifacts">
                    {artifacts.linking.map((one) => (
                        <li className="happy-quest-artifact" key={questArtifactKey(one)}>
                            <span className="happy-quest-artifact__icon">
                                <Spinner size={14} tone="muted" />
                            </span>
                            <span className="happy-quest-artifact__copy">
                                <span className="happy-quest-artifact__title">{one.title}</span>
                                <span className="happy-quest-artifact__line">{words.adding}</span>
                            </span>
                        </li>
                    ))}
                    {artifacts.items.map((artifact) => (
                        <QuestArtifactRow
                            artifact={artifact}
                            here={artifact.node.id === detail.node.id}
                            host={host}
                            key={questArtifactKey(artifact)}
                            onNodeOpen={props.onNodeOpen}
                            onUnlink={() => actions.artifactUnlink(artifact)}
                        />
                    ))}
                </ul>
            )}
            <QuestOlder list={artifacts} onLoad={actions.olderLoad} />
        </QuestPane>
    );
}

function QuestArtifactRow(props: {
    host: QuestHost;
    artifact: QuestArtifact;
    here: boolean;
    onNodeOpen: (node: QuestNodeName) => void;
    onUnlink: () => void;
}) {
    const { artifact, host } = props;
    const words = t().quests.artifacts;
    const title = artifact.title.trim() || words.untitled;
    const unlink = words.unlink({ title: questNodeTitle(artifact.node) });
    return (
        <li className="happy-quest-artifact">
            <span className="happy-quest-artifact__icon">
                <Icon name={TYPE_ICON[artifact.type ?? ""] ?? "doc"} size={16} />
            </span>
            <span className="happy-quest-artifact__copy">
                <button
                    className="happy-quest-artifact__title happy-quest-artifact__open"
                    onClick={() => host.onArtifactOpen(artifact)}
                    title={title}
                    type="button"
                >
                    {title}
                </button>
                <span className="happy-quest-artifact__line">
                    {artifact.by ? <QuestAuthorLine author={artifact.by} host={host} /> : null}
                    <QuestTime at={artifact.at} host={host} />
                    {props.here ? null : (
                        <QuestNodeLink node={artifact.node} onOpen={props.onNodeOpen} />
                    )}
                </span>
            </span>
            <Button
                aria-label={unlink}
                className="happy-quest-artifact__unlink"
                icon="unlink"
                iconOnly
                onClick={props.onUnlink}
                size="small"
                title={unlink}
                variant="ghost"
            />
        </li>
    );
}
