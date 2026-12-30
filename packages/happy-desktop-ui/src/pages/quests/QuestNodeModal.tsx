import type { QuestNodeName, QuestNodeSnapshot, QuestSection } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useCallback, useRef, type ReactNode } from "react";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import type { MenuItem } from "../../Menu";
import { MenuButton } from "../../MenuButton";
import { Modal } from "../../Modal";
import { QuestNotices } from "./HappyAgentQuestMissionsPage";
import { QuestNodeView } from "./QuestNodeView";
import { QuestNodeMark, questNodeTitle, type QuestHost } from "./questPresentation";
import { questSectionOf } from "./questSections";

/** What can be done with an open node besides changing it. */
export interface QuestNodeActs {
    readonly onLinkCopy: () => void;
    /** Puts a mission or a task away, or brings it back; a quest's is its task's. */
    readonly onArchivedChange: (archived: boolean) => void;
}

export interface QuestNodeModalProps {
    readonly host: QuestHost;
    readonly node: QuestNodeSnapshot;
    readonly section: QuestSection;
    /** The open post, whose title ends the path. */
    readonly post?: { readonly id: string; readonly title: string };
    readonly acts: QuestNodeActs;
    readonly onSectionChange: (section: QuestSection) => void;
    /** Opens one of the parents in the path. */
    readonly onNodeOpen: (node: QuestNodeName) => void;
    /** Leaves the open post for the board it is on. */
    readonly onPostLeave: () => void;
    readonly onRetry: () => void;
    readonly onFailureDismiss: (id: string) => void;
    /** Where the reader was before in this dialog; absent on the first place. */
    readonly onBack?: () => void;
    readonly onClose: () => void;
    /** What the reader was writing here, kept in sight should the node go. */
    readonly drafts?: readonly string[];
    readonly children: ReactNode;
}

/**
 * QuestNodeModal — a quest, a mission or a task over the page it was opened
 * from. The path in its header leads to what it belongs to; going there, or to
 * anything else inside, stays in the same dialog, and Back returns. Its frame
 * holds whatever it shows.
 */
export function QuestNodeModal(props: QuestNodeModalProps) {
    const { host, node: snapshot, post } = props;
    const { detail } = snapshot;
    const words = t().quests;
    const node = detail?.node;
    const place = `${node?.id ?? ""}:${post?.id ?? ""}`;
    const placed = useRef(false);
    // The row or button that led here went with what was shown before it, and
    // took the focus along: it goes on to the part now shown.
    const tabsAttach = useCallback((tabs: HTMLDivElement | null) => {
        if (!tabs) return;
        const active = document.activeElement;
        if (placed.current && (active === null || active === document.body))
            tabs.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({
                preventScroll: true,
            });
        placed.current = true;
    }, []);
    const items: readonly MenuItem[] = node
        ? [
              { kind: "item", id: "link", label: words.action.copyLink, icon: "link" },
              ...(node.kind === "quest"
                  ? []
                  : [
                        {
                            kind: "item",
                            id: "archive",
                            label: node.archived ? words.action.unarchive : words.action.archive,
                            icon: "archive",
                        } as const,
                    ]),
          ]
        : [];
    const agentId = node?.quest?.agentId;
    const gone = snapshot.phase === "gone";
    return (
        <Modal
            actions={
                node && !gone ? (
                    <span className="happy-quest-modal__acts">
                        {agentId !== undefined && host.onAgentOpen ? (
                            <Button
                                icon="chat"
                                onClick={() => host.onAgentOpen?.(agentId)}
                                size="small"
                                variant="secondary"
                            >
                                {words.action.openChat}
                            </Button>
                        ) : null}
                        <MenuButton
                            align="end"
                            icon="more"
                            items={items}
                            label={words.action.more({ title: questNodeTitle(node) })}
                            onSelect={(id) => {
                                if (id === "link") props.acts.onLinkCopy();
                                else props.acts.onArchivedChange(!node.archived);
                            }}
                            overlay
                            size="small"
                            variant="ghost"
                        />
                    </span>
                ) : undefined
            }
            className="happy-quest-modal"
            data-testid="quest-modal"
            fill
            heading={
                node ? (
                    <QuestPath
                        current={post?.title ?? questNodeTitle(node)}
                        onOpen={(name) => {
                            if (name.id === node.id) props.onPostLeave();
                            else props.onNodeOpen(name);
                        }}
                        parents={post ? [...detail.path, node] : detail.path}
                    />
                ) : undefined
            }
            {...(node ? { leading: <QuestNodeMark node={node} size="xs" /> } : {})}
            {...(props.onBack ? { onBack: props.onBack } : {})}
            onClose={props.onClose}
            size="wide"
            title={
                node
                    ? (post?.title ?? questNodeTitle(node))
                    : gone
                      ? words.modal.goneTitle
                      : words.kinds({ kind: "quest" })
            }
        >
            {detail && !gone ? (
                <QuestNodeView
                    column="fill"
                    detail={detail}
                    key={place}
                    notices={
                        <QuestNotices
                            error={snapshot.error?.message}
                            failures={snapshot.failures}
                            offline={snapshot.offline}
                            onDismiss={props.onFailureDismiss}
                            onRetry={props.onRetry}
                        />
                    }
                    onSectionChange={props.onSectionChange}
                    section={questSectionOf(detail.node.kind, props.section)}
                    tabsAttach={tabsAttach}
                >
                    {props.children}
                </QuestNodeView>
            ) : (
                <QuestNodeState
                    drafts={props.drafts ?? []}
                    node={snapshot}
                    onRetry={props.onRetry}
                />
            )}
        </Modal>
    );
}

/** What stands in for a node that cannot be shown: on its way, unreadable, or gone. */
export function QuestNodeState(props: {
    node: Pick<QuestNodeSnapshot, "phase" | "error">;
    drafts?: readonly string[];
    onRetry: () => void;
}) {
    const { error, phase } = props.node;
    if (phase === "gone") return <QuestNodeGone drafts={props.drafts ?? []} />;
    return (
        <div className="happy-quest-modal__state">
            {error ? (
                <EmptyState
                    action={{ label: t().common.action.tryAgain, onClick: props.onRetry }}
                    description={error.message}
                    icon="alert"
                    title={t().quests.modal.unreadable}
                />
            ) : (
                <EmptyState icon="folder" title={t().common.state.loading} />
            )}
        </div>
    );
}

/** The same dialog over the team's own view settings, which belong to no quest. */
export function QuestTeamViewModal(props: { onClose: () => void; children: ReactNode }) {
    return (
        <Modal
            className="happy-quest-modal"
            data-testid="quest-team-view-modal"
            fill
            icon="settings"
            onClose={props.onClose}
            size="wide"
            title={t().quests.modal.team}
        >
            <div className="happy-quest-node" data-column="fill">
                <div className="happy-quest-node__panel">{props.children}</div>
            </div>
        </Modal>
    );
}

/** What stands in for a node that went while it was open, with the words the reader had not sent. */
export function QuestNodeGone(props: { drafts: readonly string[] }) {
    const words = t().quests.modal;
    const drafts = props.drafts.filter((text) => text.trim() !== "");
    return (
        <div className="happy-quest-modal__state">
            <EmptyState
                description={words.goneDescription}
                icon="folder"
                size={drafts.length === 0 ? "panel" : "inline"}
                title={words.goneTitle}
            />
            {drafts.length === 0 ? null : (
                <label className="happy-quest-modal__draft">
                    <span className="happy-quest-modal__draft-label">{words.goneDraft}</span>
                    <textarea
                        className="happy-quest-modal__draft-text"
                        data-scrollbar-axes="vertical"
                        data-scrollbar-viewport=""
                        readOnly
                        rows={5}
                        value={drafts.join("\n\n")}
                    />
                </label>
            )}
        </div>
    );
}

/** The way to what a dialog shows: each parent opens, and the last is where the reader is. */
export function QuestPath(props: {
    parents: readonly QuestNodeName[];
    current: string;
    onOpen: (node: QuestNodeName) => void;
}) {
    return (
        <nav aria-label={t().quests.modal.path} className="happy-quest-path">
            {props.parents.map((parent) => {
                const title = questNodeTitle(parent);
                return (
                    <span className="happy-quest-path__step" key={parent.id}>
                        <button
                            className="happy-quest-path__parent"
                            onClick={() => props.onOpen(parent)}
                            title={title}
                            type="button"
                        >
                            {title}
                        </button>
                        <Icon name="chevron-right" size={12} />
                    </span>
                );
            })}
            <h2 aria-current="page" className="happy-quest-path__current" title={props.current}>
                {props.current}
            </h2>
        </nav>
    );
}
