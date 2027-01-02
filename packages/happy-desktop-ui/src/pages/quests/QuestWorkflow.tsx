import type { QuestNodeKind, QuestWriteFailure } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { QuestFailureNotice } from "./QuestNoticeStack";
import { QuestPane } from "./QuestNodeView";

/**
 * QuestWorkflow — how the work of a quest or a mission is done, in the words
 * its agents are given. It is a shared document of its own, made when the
 * reader asks for one; taken out of use, it keeps its text for next time.
 */
export function QuestWorkflow(props: {
    kind: QuestNodeKind;
    /** The document, where this node has one. */
    document?: ReactNode;
    changing: boolean;
    failure: QuestWriteFailure | null;
    /** The handbook page that says how every quest works, which its agents follow too. */
    teamPage?: { readonly title: string; readonly onOpen: () => void };
    onStart: () => void;
    onStop: () => void;
    onFailureRetry: () => void;
    onFailureDismiss: () => void;
}) {
    const [confirming, setConfirming] = useState(false);
    const words = t().quests.workflow;
    const { document, teamPage } = props;
    return (
        <QuestPane
            data-testid="quest-workflow"
            notice={
                props.failure ? (
                    <QuestFailureNotice
                        failure={props.failure}
                        onDismiss={props.onFailureDismiss}
                        onRetry={props.onFailureRetry}
                        undone={props.failure.error.message}
                    />
                ) : null
            }
        >
            {teamPage ? (
                <button
                    className="happy-quest-workflow__team"
                    onClick={teamPage.onOpen}
                    type="button"
                >
                    <Icon name="book" size={14} />
                    <span className="happy-quest-workflow__team-text">
                        {words.teamToo({ title: teamPage.title })}
                    </span>
                    <Icon name="chevron-right" size={12} />
                </button>
            ) : null}
            {document === undefined ? (
                <EmptyState
                    action={{
                        label: words.start,
                        icon: "edit",
                        onClick: props.changing ? () => undefined : props.onStart,
                    }}
                    description={words.emptyDescription({ kind: props.kind })}
                    icon="book"
                    title={words.empty}
                />
            ) : (
                <>
                    <div className="happy-quest-workflow__document">{document}</div>
                    <div className="happy-quest-workflow__stop">
                        {confirming ? (
                            <span className="happy-quest-confirm" role="group">
                                <span className="happy-quest-confirm__question">
                                    {words.stopConfirm} {words.stopDescription}
                                </span>
                                <Button
                                    autoFocus
                                    onClick={() => setConfirming(false)}
                                    size="small"
                                    variant="ghost"
                                >
                                    {t().common.action.cancel}
                                </Button>
                                <Button
                                    onClick={() => {
                                        setConfirming(false);
                                        props.onStop();
                                    }}
                                    size="small"
                                    variant="danger"
                                >
                                    {words.stop}
                                </Button>
                            </span>
                        ) : (
                            <Button
                                loading={props.changing}
                                onClick={() => setConfirming(true)}
                                size="small"
                                variant="ghost"
                            >
                                {words.stop}
                            </Button>
                        )}
                    </div>
                </>
            )}
        </QuestPane>
    );
}
