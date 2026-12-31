import type {
    QuestFieldView,
    QuestNodeChange,
    QuestNodeDetail,
    QuestSpendSnapshot,
    QuestWorker,
} from "happy-desktop-state";
import { formatNumber, t } from "happy-desktop-i18n";
import { useRef, useState, type ReactNode } from "react";
import { Icon } from "../../Icon";
import { localAgoTime } from "../../localTime";
import { PersonOpenButton } from "../../PersonOpen";
import {
    questBlockedVisible,
    QuestFieldControl,
    questFieldsIn,
    type QuestEntityPick,
} from "./QuestFields";
import { QuestGrants, type QuestGrantsView } from "./QuestGrants";
import { QuestPane } from "./QuestNodeView";
import {
    QUEST_PROGRESS_PARTS,
    QuestFace,
    questNodeTitle,
    questPersonName,
    QuestProgressBar,
    questProgressCount,
    questProgressPartText,
    questWorkerName,
    type QuestHost,
} from "./questPresentation";
import { QuestSpendSummary } from "./QuestSpendSummary";

export interface QuestOverviewProps {
    readonly host: QuestHost;
    readonly detail: QuestNodeDetail;
    readonly onChange: (change: QuestNodeChange) => void;
    readonly entityPicker?: (pick: QuestEntityPick) => ReactNode;
    /** Its main document, in the flow of the page. */
    readonly document: ReactNode;
    /** What a quest spent; absent for a mission and a task. */
    readonly spend?: QuestSpendSnapshot;
    readonly onSpendRetry?: () => void;
    /** Opens a mission named by the spending. */
    readonly onNodeOpen: (nodeId: string) => void;
    /** Opens the questions that ask the reader. */
    readonly onNeedsOpen: () => void;
    readonly spendOpen?: boolean;
    /** Who may prove it to outside services; absent where the server has none of that. */
    readonly grants?: QuestGrantsView;
}

/**
 * QuestOverview — a node at a glance: its title and its description beside
 * every field its view shows, how far it is, who works on it, who may prove it
 * to outside services, and for a quest what it spent. Everything here is changed where it stands.
 */
export function QuestOverview(props: QuestOverviewProps) {
    const { detail, host } = props;
    const { node } = detail;
    const view = detail.view[node.kind];
    const words = t().quests;
    const fields = questFieldsIn(view, "detail").filter(questBlockedVisible.bind(null, node));
    const control = (field: QuestFieldView): ReactNode => (
        <QuestFieldControl
            entityPicker={props.entityPicker}
            field={field}
            host={host}
            node={node}
            onChange={props.onChange}
            place="detail"
            view={view}
        />
    );
    return (
        <QuestPane data-testid="quest-overview">
            <div className="happy-quest-overview">
                <div className="happy-quest-overview__main">
                    <header className="happy-quest-overview__head">
                        <QuestTitle
                            key={node.id}
                            label={words.action.rename}
                            onCommit={(title) => props.onChange({ title })}
                            placeholder={questNodeTitle({ kind: node.kind, title: "" })}
                            title={node.title}
                        />
                        {node.archived || node.quest?.private ? (
                            <div className="happy-quest-overview__tags">
                                {node.archived ? (
                                    <span className="happy-quest-overview__tag">
                                        <Icon name="archive" size={14} />
                                        {words.modal.archived}
                                    </span>
                                ) : null}
                                {node.quest?.private ? (
                                    <span className="happy-quest-overview__tag">
                                        <Icon name="lock" size={14} />
                                        {words.modal.private}
                                    </span>
                                ) : null}
                            </div>
                        ) : null}
                    </header>
                    {node.openNeeds.me > 0 ? (
                        <button
                            className="happy-quest-overview__needs"
                            onClick={props.onNeedsOpen}
                            type="button"
                        >
                            <Icon name="question" size={16} />
                            <span className="happy-quest-overview__needs-text">
                                {words.needs.me({ count: node.openNeeds.me })}
                            </span>
                            <Icon name="chevron-right" size={14} />
                        </button>
                    ) : null}
                    {node.progress ? <QuestProgressDetail host={host} node={node} /> : null}
                </div>
                <aside className="happy-quest-overview__side">
                    <dl className="happy-quest-overview__fields">
                        {fields.map((field) => (
                            <div className="happy-quest-overview__field" key={field.predicate}>
                                <dt className="happy-quest-overview__label">{field.label}</dt>
                                <dd className="happy-quest-overview__value">{control(field)}</dd>
                            </div>
                        ))}
                    </dl>
                    <QuestWorkers host={host} workers={node.workers} />
                    {props.grants ? (
                        <QuestGrants
                            {...props.grants}
                            detail={detail}
                            host={host}
                            // What is being asked for one node is never given for another.
                            key={node.id}
                        />
                    ) : null}
                    {props.spend ? (
                        <QuestSpendSummary
                            defaultOpen={props.spendOpen === true}
                            host={host}
                            onNodeOpen={props.onNodeOpen}
                            onRetry={props.onSpendRetry}
                            snapshot={props.spend}
                        />
                    ) : null}
                </aside>
                <section
                    aria-label={words.modal.document}
                    className="happy-quest-overview__document"
                >
                    {props.document}
                </section>
            </div>
        </QuestPane>
    );
}

/** A title written in place: as tall as its words, kept on Enter or on leaving it, put back by Escape. */
function QuestTitle(props: {
    title: string;
    label: string;
    placeholder: string;
    onCommit: (title: string) => void;
}) {
    // Undefined while nobody writes: the title is then whatever it is, others' changes included.
    const [draft, setDraft] = useState<string>();
    const settled = useRef(false);
    return (
        <h3 className="happy-quest-title">
            <textarea
                aria-label={props.label}
                className="happy-quest-title__input"
                {...(draft === undefined ? {} : { "data-escape-own": "" })}
                onBlur={() => {
                    const title = draft?.replace(/\s+/gu, " ").trim();
                    if (
                        !settled.current &&
                        title !== undefined &&
                        title !== "" &&
                        title !== props.title
                    )
                        props.onCommit(title);
                    settled.current = false;
                    setDraft(undefined);
                }}
                onChange={(event) => setDraft(event.currentTarget.value)}
                onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === "Enter") {
                        event.preventDefault();
                        event.currentTarget.blur();
                    } else if (event.key === "Escape" && draft !== undefined) {
                        event.preventDefault();
                        event.stopPropagation();
                        settled.current = true;
                        event.currentTarget.blur();
                    }
                }}
                placeholder={props.placeholder}
                rows={1}
                value={draft ?? props.title}
            />
        </h3>
    );
}

/** How far a quest or a mission is: the bar, what each part of it is, and who is waited for. */
function QuestProgressDetail(props: { host: QuestHost; node: QuestNodeDetail["node"] }) {
    const { host, node } = props;
    const words = t().quests.progress;
    const { progress } = node;
    if (!progress || (progress.total === 0 && progress.canceled === 0)) return null;
    const waiting = progress.blockedOn;
    return (
        <section aria-label={words.label} className="happy-quest-overview__progress">
            <div className="happy-quest-overview__progress-row">
                <QuestProgressBar progress={progress} />
                <span className="happy-quest-overview__progress-done">
                    {progress.total === 0
                        ? words.none
                        : words.done({
                              done: formatNumber(progress.done),
                              total: formatNumber(progress.total),
                          })}
                </span>
            </div>
            <ul className="happy-quest-overview__legend">
                {QUEST_PROGRESS_PARTS.map((part) => {
                    const count = questProgressCount(progress, part);
                    return count === 0 ? null : (
                        <li className="happy-quest-overview__part" key={part}>
                            <span
                                aria-hidden="true"
                                className="happy-quest-overview__swatch happy-quest-progress__part"
                                data-part={part}
                            />
                            {questProgressPartText(part, count)}
                        </li>
                    );
                })}
                {progress.canceled === 0 ? null : (
                    <li className="happy-quest-overview__part">
                        {words.canceled({ count: progress.canceled })}
                    </li>
                )}
            </ul>
            {waiting.length === 0 ? null : (
                <div className="happy-quest-overview__waiting">
                    {words.waiting}
                    {waiting.map(({ userId, count }) => (
                        <span className="happy-quest-overview__waited" key={userId}>
                            <QuestFace actor={{ kind: "user", id: userId }} host={host} />
                            <PersonOpenButton name={questPersonName(host, userId)} userId={userId}>
                                {questPersonName(host, userId)}
                            </PersonOpenButton>
                            <span className="happy-quest-overview__times">
                                {formatNumber(count)}
                            </span>
                        </span>
                    ))}
                </div>
            )}
        </section>
    );
}

/** Who works on a node now, each opening its conversation. */
export function QuestWorkers(props: { host: QuestHost; workers: readonly QuestWorker[] }) {
    const { host, workers } = props;
    const words = t().quests.workers;
    return (
        <section aria-label={words.label} className="happy-quest-side">
            <h4 className="happy-quest-side__heading">{words.label}</h4>
            {workers.length === 0 ? (
                <p className="happy-quest-side__none">{words.none}</p>
            ) : (
                <ul className="happy-quest-side__list">
                    {workers.map((worker) => (
                        <QuestWorkerRow
                            host={host}
                            key={worker.kind === "hidden" ? "hidden" : worker.agentId}
                            worker={worker}
                        />
                    ))}
                </ul>
            )}
        </section>
    );
}

function QuestWorkerRow(props: { host: QuestHost; worker: QuestWorker }) {
    const { host, worker } = props;
    const words = t().quests.workers;
    if (worker.kind === "hidden")
        return (
            <li className="happy-quest-worker" data-hidden="">
                <span className="happy-quest-worker__face">
                    <Icon name="lock" size={14} />
                </span>
                <span className="happy-quest-worker__name">{questWorkerName(worker)}</span>
            </li>
        );
    const name = questWorkerName(worker);
    const state = worker.running ? words.runningNow : words.idleNow;
    const body = (
        <>
            <span className="happy-quest-worker__face">
                <QuestFace actor={{ kind: "agent", id: worker.agentId }} host={host} />
            </span>
            <span className="happy-quest-worker__copy">
                <span className="happy-quest-worker__line">
                    <span className="happy-quest-worker__name">{name}</span>
                    <span
                        className="happy-quest-worker__state"
                        data-running={worker.running ? "" : undefined}
                    >
                        {state}
                    </span>
                </span>
                {worker.note === null || worker.note === "" ? null : (
                    <span className="happy-quest-worker__note">{worker.note}</span>
                )}
            </span>
            {worker.since === null ? null : (
                <span className="happy-quest-worker__since">
                    {localAgoTime(worker.since, host.now, host.zone)}
                </span>
            )}
        </>
    );
    return (
        <li className="happy-quest-side__item">
            {host.onAgentOpen ? (
                <button
                    className="happy-quest-worker"
                    onClick={() => host.onAgentOpen?.(worker.agentId)}
                    title={words.open({ name })}
                    type="button"
                >
                    {body}
                </button>
            ) : (
                <span className="happy-quest-worker">{body}</span>
            )}
        </li>
    );
}
