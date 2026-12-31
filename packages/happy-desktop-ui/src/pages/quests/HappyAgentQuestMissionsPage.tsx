import {
    QUEST_PREDICATE_ASSIGNEE,
    QUEST_PREDICATE_OWNER,
    type QuestEditFailure,
    type QuestNode,
    type QuestTreeSnapshot,
    type QuestTreeStore,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { CSSProperties, ReactNode } from "react";
import { Avatar } from "../../Avatar";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { PanelHeader } from "../../PanelHeader";
import { PopoverButton } from "../../PopoverButton";
import { SearchField } from "../../TitleBar";
import { initialsOf } from "../surfaces/surfacePresentation";
import { QuestChoice, QuestChoices, type QuestEntityPick } from "./QuestFields";
import { questFieldLabel } from "./questFieldValues";
import { questPersonName, QuestStatusGlyph, type QuestHost } from "./questPresentation";
import { QuestFailureNotice, QuestNotice, QuestNoticeStack } from "./QuestNoticeStack";
import { QuestTree } from "./QuestTree";

/** What the page does to its store; the store itself fits. */
export type QuestTreePageActions = Omit<QuestTreeStore, "get" | "subscribe" | symbol>;

export interface HappyAgentQuestMissionsPageProps {
    readonly host: QuestHost;
    readonly tree: QuestTreeSnapshot;
    readonly actions: QuestTreePageActions;
    /** The node open over the page. */
    readonly openId: string | null;
    readonly onOpen: (node: QuestNode) => void;
    readonly onLinkCopy: (node: QuestNode) => void;
    /** Opens how the team's quests are shown. */
    readonly onViewOpen: () => void;
    readonly entityPicker?: (pick: QuestEntityPick) => ReactNode;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentQuestMissionsPage — every quest of a server with its missions and
 * their tasks, as one tree the reader changes in place. A row opens its node
 * over the page, which keeps its scroll and its folds.
 *
 * For a server with missions; HappyAgentQuestsPage lists the quests of one
 * from before them.
 */
export function HappyAgentQuestMissionsPage(props: HappyAgentQuestMissionsPageProps) {
    const { actions, host, tree } = props;
    const words = t().quests;
    const none = tree.quests.size === 0 && tree.creating === null;
    return (
        <div
            className={["happy-quests-page", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="quest-missions-page"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <PanelHeader className="happy-quests-page__header">
                <h1 className="happy-quests-page__title">{words.kinds({ kind: "quest" })}</h1>
                {tree.quests.size > 0 ? (
                    <span className="happy-quests-page__count">
                        {t().app.quests.count({ count: tree.quests.size })}
                    </span>
                ) : null}
                <span className="happy-quests-page__acts">
                    <Button
                        aria-label={words.tree.viewSettings}
                        icon="settings"
                        iconOnly
                        onClick={props.onViewOpen}
                        size="small"
                        title={words.tree.viewSettings}
                        variant="ghost"
                    />
                    <Button
                        disabled={tree.loading}
                        icon="plus"
                        onClick={() => actions.createOpen("quest", null)}
                        size="small"
                        variant="secondary"
                    >
                        {words.action.newQuest}
                    </Button>
                </span>
            </PanelHeader>
            {none && !tree.filter.archived ? null : (
                <QuestTreeFilterBar actions={actions} host={host} tree={tree} />
            )}
            <QuestNotices
                // Said in place of the tree where there is none.
                error={none ? undefined : tree.error?.message}
                failures={tree.failures}
                offline={!none && tree.offline}
                onDismiss={actions.failureDismiss}
                onFailureRetry={actions.failureRetry}
                onRetry={actions.treeRetry}
            />
            <QuestTreeBody {...props} none={none} />
        </div>
    );
}

function QuestTreeBody(props: HappyAgentQuestMissionsPageProps & { none: boolean }) {
    const { actions, host, tree } = props;
    const words = t().quests;
    if (props.none)
        return tree.error ? (
            <EmptyState
                action={{ label: t().common.action.tryAgain, onClick: actions.treeRetry }}
                description={tree.error.message}
                icon="alert"
                size="panel"
                title={t().app.quests.unreadable}
            />
        ) : tree.loading ? (
            <EmptyState icon="folder" size="panel" title={t().common.state.loading} />
        ) : (
            <EmptyState
                action={{
                    label: words.action.newQuest,
                    icon: "plus",
                    onClick: () => actions.createOpen("quest", null),
                }}
                description={words.tree.noneDescription}
                icon="folder"
                size="panel"
                title={t().app.quests.noneTitle}
            />
        );
    if (tree.rows.length === 0)
        return (
            <EmptyState
                action={{ label: words.tree.clearFilter, onClick: actions.filterClear }}
                description={words.tree.noMatchDescription}
                icon="search"
                size="panel"
                title={words.tree.noMatchTitle}
            />
        );
    return (
        <QuestTree
            actions={actions}
            entityPicker={props.entityPicker}
            host={host}
            label={words.tree.label}
            onLinkCopy={props.onLinkCopy}
            onOpen={props.onOpen}
            openId={props.openId}
            tree={tree}
        />
    );
}

/** The most undone changes said at once; the rest follow as these are dismissed. */
const FAILURES_SHOWN = 3;

/** Says that what is shown may be out of date, and which of the reader's changes were undone or could not be confirmed. */
export function QuestNotices(props: {
    error: string | undefined;
    offline: boolean;
    failures: readonly QuestEditFailure[];
    onRetry: () => void;
    onFailureRetry: (id: string) => void;
    onDismiss: (id: string) => void;
}) {
    const words = t().quests.tree;
    if (props.error === undefined && !props.offline && props.failures.length === 0) return null;
    return (
        <QuestNoticeStack>
            {props.offline ? (
                <QuestNotice tone="warning">{words.offline}</QuestNotice>
            ) : props.error === undefined ? null : (
                <QuestNotice
                    action={{ label: t().common.action.tryAgain, onClick: props.onRetry }}
                    tone="warning"
                >
                    {props.error}
                </QuestNotice>
            )}
            {props.failures.slice(0, FAILURES_SHOWN).map((failure) => (
                <QuestFailureNotice
                    key={failure.id}
                    failure={failure}
                    onDismiss={() => props.onDismiss(failure.id)}
                    onRetry={() => props.onFailureRetry(failure.id)}
                    unconfirmed={words.changeUnconfirmed({ title: failure.title })}
                    undone={words.changeUndone({
                        title: failure.title,
                        reason: failure.error.message,
                    })}
                />
            ))}
        </QuestNoticeStack>
    );
}

/** The filters over a tree: words, statuses, an owner, someone it is assigned to, what waits on the reader, and archived ones. */
export function QuestTreeFilterBar(props: {
    host: QuestHost;
    tree: Pick<
        QuestTreeSnapshot,
        | "filter"
        | "filterText"
        | "filtered"
        | "matches"
        | "statuses"
        | "ownerIds"
        | "assigneeIds"
        | "teamView"
    >;
    actions: Pick<
        QuestTreeStore,
        | "filterTextUpdate"
        | "filterStatusToggle"
        | "filterBlockedOnMeUpdate"
        | "filterOwnerUpdate"
        | "filterAssigneeUpdate"
        | "filterArchivedUpdate"
        | "filterClear"
    >;
}) {
    const { actions, host, tree } = props;
    const { filter } = tree;
    const words = t().quests.tree;
    const chosen = tree.statuses.filter((status) => filter.statuses.includes(status.id));
    return (
        <div className="happy-quests-page__filters" data-happy-desktop-ui="quest-filters">
            <span className="happy-quests-page__search">
                <SearchField
                    onChange={actions.filterTextUpdate}
                    placeholder={words.search}
                    shortcutHint={false}
                    value={tree.filterText}
                />
            </span>
            <PopoverButton
                label={words.status}
                trigger={(open) => (
                    <FilterTrigger
                        {...open}
                        label={words.status}
                        on={chosen.length > 0}
                        value={
                            chosen.length === 0
                                ? words.status
                                : chosen.length === 1
                                  ? (chosen[0]?.label ?? "")
                                  : words.statuses({ count: chosen.length })
                        }
                    />
                )}
                width={220}
            >
                {() => (
                    <QuestChoices label={words.status}>
                        {tree.statuses.map((status) => (
                            <QuestChoice
                                checked={filter.statuses.includes(status.id)}
                                key={status.id}
                                label={status.label}
                                many
                                mark={
                                    <QuestStatusGlyph
                                        category={status.category}
                                        tone={status.tone}
                                    />
                                }
                                onChoose={() => actions.filterStatusToggle(status.id)}
                            />
                        ))}
                    </QuestChoices>
                )}
            </PopoverButton>
            <PersonFilter
                chosenId={filter.ownerId}
                host={host}
                ids={tree.ownerIds}
                label={questFieldLabel(tree.teamView, QUEST_PREDICATE_OWNER) ?? words.owner}
                onChoose={actions.filterOwnerUpdate}
            />
            <PersonFilter
                chosenId={filter.assigneeId}
                host={host}
                ids={tree.assigneeIds}
                label={questFieldLabel(tree.teamView, QUEST_PREDICATE_ASSIGNEE) ?? words.assignee}
                onChoose={actions.filterAssigneeUpdate}
            />
            <FilterToggle
                label={words.blockedOnMe}
                on={filter.blockedOnMe}
                onToggle={actions.filterBlockedOnMeUpdate}
            />
            <FilterToggle
                label={words.archived}
                on={filter.archived}
                onToggle={actions.filterArchivedUpdate}
            />
            {tree.filtered ? (
                <span className="happy-quests-page__matches">
                    <span role="status">{words.matches({ count: tree.matches })}</span>
                    <Button onClick={actions.filterClear} size="small" variant="ghost">
                        {words.clearFilter}
                    </Button>
                </span>
            ) : null}
        </div>
    );
}

/** One person, or anyone, among those who have this part in something listed. */
function PersonFilter(props: {
    host: QuestHost;
    label: string;
    ids: readonly string[];
    chosenId: string | null;
    onChoose: (userId: string | null) => void;
}) {
    const { chosenId, host, label } = props;
    return (
        <PopoverButton
            label={label}
            trigger={(open) => (
                <FilterTrigger
                    {...open}
                    label={label}
                    on={chosenId !== null}
                    value={chosenId === null ? label : questPersonName(host, chosenId)}
                />
            )}
            width={240}
        >
            {(close) => (
                <QuestChoices label={label}>
                    <QuestChoice
                        checked={chosenId === null}
                        label={t().quests.tree.anyone}
                        onChoose={() => {
                            props.onChoose(null);
                            close();
                        }}
                    />
                    {props.ids.map((id) => (
                        <QuestChoice
                            checked={chosenId === id}
                            key={id}
                            label={questPersonName(host, id)}
                            mark={<FilterFace host={host} userId={id} />}
                            onChoose={() => {
                                props.onChoose(id);
                                close();
                            }}
                        />
                    ))}
                </QuestChoices>
            )}
        </PopoverButton>
    );
}

function FilterFace(props: { host: QuestHost; userId: string }) {
    const person = props.host.person(props.userId);
    return (
        <Avatar
            aria-hidden="true"
            initials={initialsOf(person?.name ?? "")}
            placeholderSeed={props.userId}
            size="xs"
            {...(person?.imageUrl ? { imageUrl: person.imageUrl } : {})}
        />
    );
}

function FilterTrigger(props: {
    label: string;
    value: string;
    on: boolean;
    "aria-controls"?: string;
    "aria-expanded": boolean;
    "aria-haspopup": "dialog" | "menu";
    onClick: () => void;
}) {
    const { label, on, value, ...open } = props;
    return (
        <button
            {...open}
            aria-label={on ? t().quests.field.value({ label, value }) : label}
            className="happy-quest-filter"
            data-on={on ? "" : undefined}
            type="button"
        >
            <span className="happy-quest-filter__value">{value}</span>
            <Icon name="chevron-down" size={12} />
        </button>
    );
}

function FilterToggle(props: { label: string; on: boolean; onToggle: (on: boolean) => void }) {
    return (
        <button
            aria-pressed={props.on}
            className="happy-quest-filter"
            data-on={props.on ? "" : undefined}
            onClick={() => props.onToggle(!props.on)}
            type="button"
        >
            {props.on ? <Icon name="check" size={12} /> : null}
            <span className="happy-quest-filter__value">{props.label}</span>
        </button>
    );
}
