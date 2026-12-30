import type { CSSProperties, MouseEvent } from "react";
import { t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { EmptyState } from "../../EmptyState";
import { EntityEditMenu } from "../../EntityEdit";
import { PanelHeader } from "../../PanelHeader";
import { ScrollArea } from "../../Scrollbar";
import type { HappyAgentQuestView } from "./HappyAgentQuestCard";

/** One quest in the list. */
export interface HappyAgentQuestsPageEntry extends HappyAgentQuestView {
    readonly id: string;
    /** The task it is, which edits it; absent for one from an older server, which opens nothing. */
    readonly taskId?: string;
}

export interface HappyAgentQuestsPageProps {
    /** Every quest of the server, in the server's order. */
    readonly quests: readonly HappyAgentQuestsPageEntry[];
    /** What an empty list stands for: not read yet, none made, or quests off on this server. */
    readonly empty: "loading" | "none" | "off";
    /** Why the last read failed; the quests read before it stay listed. */
    readonly error?: string;
    readonly onRetry: () => void;
    /** Opens a quest, which is a tab of its own. */
    readonly onQuestOpen: (id: string) => void;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentQuestsPage — every quest on a Happy Cloud server, a row each: its
 * face, its name, and who owns it. Agents make quests, so nothing here makes
 * one; one the reader may change offers Edit in its context menu, as its task
 * does anywhere else.
 * The rows are the Files page's list, on the same reading column.
 */
export function HappyAgentQuestsPage(props: HappyAgentQuestsPageProps) {
    const words = t().app.quests;
    const { quests, error } = props;
    const retry = { label: t().common.action.tryAgain, onClick: props.onRetry };
    return (
        <div
            className={["happy-files", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-quests"
            data-layout="list"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <div className="happy-files__main">
                <PanelHeader className="happy-files__column-header">
                    <h1 className="happy-files__title">{words.quests}</h1>
                    {quests.length > 0 ? (
                        <span className="happy-files__count">
                            {words.count({ count: quests.length })}
                        </span>
                    ) : null}
                </PanelHeader>
                {quests.length > 0 ? (
                    <ScrollArea
                        className="happy-files__scroll"
                        viewportClassName="happy-files__viewport"
                    >
                        <div className="happy-files__rows" role="list">
                            {error === undefined ? null : (
                                <Banner
                                    action={retry}
                                    className="happy-files__stale"
                                    icon="alert"
                                    tone="warning"
                                >
                                    {error}
                                </Banner>
                            )}
                            {quests.map((quest) => (
                                <QuestRow
                                    key={quest.id}
                                    onOpen={() => props.onQuestOpen(quest.id)}
                                    quest={quest}
                                />
                            ))}
                        </div>
                    </ScrollArea>
                ) : error !== undefined ? (
                    <EmptyState
                        action={retry}
                        {...(error === words.unreadable ? {} : { description: error })}
                        icon="alert"
                        size="panel"
                        title={words.unreadable}
                    />
                ) : props.empty === "loading" ? (
                    <EmptyState icon="folder" size="panel" title={t().common.state.loading} />
                ) : props.empty === "off" ? (
                    <EmptyState
                        description={words.offDescription}
                        icon="folder"
                        size="panel"
                        title={words.offTitle}
                    />
                ) : (
                    <EmptyState
                        description={words.noneDescription}
                        icon="folder"
                        size="panel"
                        title={words.noneTitle}
                    />
                )}
            </div>
        </div>
    );
}

function QuestRow(props: { quest: HappyAgentQuestsPageEntry; onOpen: () => void }) {
    const { quest } = props;
    const owner = quest.owner?.name;
    const row = (onContextMenu?: (event: MouseEvent<HTMLElement>) => void) => (
        <button
            className="happy-files__vault"
            data-quest-id={quest.id}
            {...(quest.taskId === undefined ? {} : { onClick: props.onOpen })}
            {...(onContextMenu ? { onContextMenu } : {})}
            title={owner === undefined ? quest.name : `${quest.name}\n${owner}`}
            type="button"
        >
            <Avatar
                aria-hidden="true"
                {...(quest.imageUrl ? { imageUrl: quest.imageUrl } : {})}
                {...(quest.imageTile ? { imageTile: quest.imageTile } : {})}
                {...(quest.imageUrl || quest.imageTile ? {} : { icon: "folder" as const })}
                initials=""
                size="sm"
                type="agent"
            />
            <span className="happy-files__vault-text">
                <span className="happy-files__vault-name">{quest.name}</span>
                {/* Held at its height until the owner is known. */}
                <span className="happy-files__vault-contents">{owner}</span>
            </span>
        </button>
    );
    return (
        <div className="happy-files__item" role="listitem">
            {quest.taskId === undefined ? (
                row()
            ) : (
                <EntityEditMenu subject={{ kind: "task", id: quest.taskId }}>{row}</EntityEditMenu>
            )}
        </div>
    );
}
