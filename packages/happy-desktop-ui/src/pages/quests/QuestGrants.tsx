import {
    QUEST_GRANT_REASON_MOST,
    QUEST_UNCONFIRMED,
    type QuestAgent,
    type QuestGrant,
    type QuestGrantAgent,
    type QuestGrantAsk,
    type QuestGrantChange,
    type QuestGrantsSnapshot,
    type QuestGrantsStore,
    type QuestNodeDetail,
    type QuestNodeName,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { CopyButton } from "../../CopyButton";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { PopoverButton } from "../../PopoverButton";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import { QuestNodeLink, QuestTime } from "./QuestContent";
import {
    questAuthorName,
    QuestFace,
    QuestKindGlyph,
    questNodeTitle,
    questWorkerName,
    type QuestHost,
} from "./questPresentation";

/** A list of the agents a grant may be given to, drawn by the window, which alone can read them. */
export interface QuestGrantPick {
    /** Those that have it already, or are being given it. */
    readonly taken: readonly string[];
    /** Whether subtasks of the quest's agent are among them: those may prove the quest as they are. */
    readonly subtasks: boolean;
    readonly onPick: (agent: QuestGrantAgent) => void;
}

/** What the reader does to grants; the store itself fits. */
export type QuestGrantsActions = Omit<QuestGrantsStore, "get" | "subscribe" | symbol>;

export interface QuestGrantsView {
    readonly snapshot: QuestGrantsSnapshot;
    readonly actions: QuestGrantsActions;
    readonly agentPicker: (pick: QuestGrantPick) => ReactNode;
    readonly onNodeOpen: (node: QuestNodeName) => void;
}

/** The most rows drawn before the rest are asked for. */
const ROWS_MOST = 6;

const agentName = (agent: QuestGrantAgent): string =>
    questWorkerName({ kind: "agent", ...agent } as QuestAgent);
const rowKey = (one: Pick<QuestGrantChange, "agent" | "node"> & { readonly id?: string }): string =>
    one.agent ? `${one.agent.agentId}:${one.node.id}` : `change:${one.id ?? ""}`;

/**
 * QuestGrants — which agents may prove a node to outside services, and what
 * such a service is told to trust. A quest also lists those of what is in it.
 * The quest's owner gives one and takes it back here, and nowhere else: only
 * the dialog that says what it means gives one.
 */
export function QuestGrants(props: QuestGrantsView & { host: QuestHost; detail: QuestNodeDetail }) {
    const { actions, detail, host, snapshot } = props;
    const { node } = detail;
    const [asking, setAsking] = useState<{ readonly ask: QuestGrantAsk; readonly nth: number }>();
    const [all, setAll] = useState(false);
    const words = t().quests.grants;
    if (detail.grants === null) return null;
    const here = (one: { readonly node: QuestNodeName }): boolean =>
        node.kind === "quest" || one.node.id === node.id;
    // The node's own are there with it, before all of the quest's are read.
    const given = snapshot.grants?.given.filter(here) ?? detail.grants.given;
    const hidden =
        node.kind === "quest" && snapshot.grants ? snapshot.grants.hidden : detail.grants.hidden;
    const may = detail.canGrant;
    // They are the owner's alone to know of.
    const changes = new Map(
        may ? snapshot.changes.filter(here).map((one) => [rowKey(one), one]) : [],
    );
    const listed = new Set(given.map(rowKey));
    // One being given stands where it will once it is.
    const coming = [...changes.values()].filter((one) => !listed.has(rowKey(one)));
    const cut = !all && given.length > ROWS_MOST;
    const shown = cut
        ? given.filter((one, at) => at < ROWS_MOST || changes.has(rowKey(one)))
        : given;
    const row = (one: QuestGrant | QuestGrantChange, change?: QuestGrantChange): ReactNode => (
        <QuestGrantRow
            actions={actions}
            {...(change ? { change } : {})}
            {...("by" in one ? { grant: one } : {})}
            agent={one.agent}
            host={host}
            key={rowKey(one)}
            may={may}
            {...(one.node.id === node.id ? {} : { node: one.node })}
            onNodeOpen={props.onNodeOpen}
        />
    );
    return (
        <section
            aria-label={words.title}
            className="happy-quest-side"
            data-happy-desktop-ui="quest-grants"
        >
            <h4 className="happy-quest-side__heading">{words.title}</h4>
            <p className="happy-quest-side__note">{words.note({ kind: node.kind })}</p>
            {given.length + coming.length + hidden === 0 ? null : (
                <ul className="happy-quest-side__list">
                    {shown.map((one) => row(one, changes.get(rowKey(one))))}
                    {coming.map((one) => row(one, one))}
                    {hidden === 0 ? null : (
                        <li className="happy-quest-worker" data-hidden="">
                            <span className="happy-quest-worker__face">
                                <Icon name="lock" size={14} />
                            </span>
                            <span className="happy-quest-worker__name">
                                {words.hidden({ count: hidden })}
                            </span>
                        </li>
                    )}
                </ul>
            )}
            {hidden > 0 && may ? <p className="happy-quest-side__note">{words.hiddenAsk}</p> : null}
            {given.length > ROWS_MOST ? (
                <button
                    aria-expanded={!cut}
                    className="happy-quest-side__more"
                    onClick={() => setAll(cut)}
                    type="button"
                >
                    <Icon name={cut ? "chevron-right" : "chevron-down"} size={12} />
                    {cut ? words.showAll({ count: given.length }) : words.showFewer}
                </button>
            ) : null}
            {snapshot.error ? (
                <p className="happy-quest-side__none" role="alert">
                    {words.unreadable}{" "}
                    <Button onClick={actions.grantsRetry} size="small" variant="ghost">
                        {t().common.action.tryAgain}
                    </Button>
                </p>
            ) : null}
            <div className="happy-quest-grants__acts">
                {may && !node.archived ? (
                    <PopoverButton
                        label={words.agents}
                        trigger={(open) => (
                            <Button {...open} icon="plus" size="small" variant="secondary">
                                {words.give}
                            </Button>
                        )}
                        width={300}
                    >
                        {(close) =>
                            props.agentPicker({
                                taken: [...given, ...coming].flatMap((one) =>
                                    one.agent && one.node.id === node.id ? [one.agent.agentId] : [],
                                ),
                                subtasks: node.kind !== "quest",
                                onPick: (agent) => {
                                    close();
                                    const ask = actions.grantAsk(detail, agent);
                                    setAsking((last) => ({ ask, nth: (last?.nth ?? 0) + 1 }));
                                },
                            })
                        }
                    </PopoverButton>
                ) : null}
                <PopoverButton
                    className="happy-quest-grants__rule"
                    label={words.rule}
                    trigger={(open) => (
                        <Button {...open} icon="copy" size="small" variant="ghost">
                            {words.rule}
                        </Button>
                    )}
                    width={340}
                >
                    {() => <QuestSubjects detail={detail} />}
                </PopoverButton>
            </div>
            {asking ? (
                <QuestGrantDialog
                    ask={asking.ask}
                    host={host}
                    // A reason written for one is not the next one's.
                    key={asking.nth}
                    // It stays in sight once it is there, however long the list.
                    onAllow={() => setAll(true)}
                />
            ) : null}
        </section>
    );
}

/** One agent that may prove a node, or is being given it: by whom, since when and why. */
function QuestGrantRow(props: {
    host: QuestHost;
    /** Null for one that is not the reader's to name. */
    agent: QuestGrantAgent | null;
    grant?: QuestGrant;
    change?: QuestGrantChange;
    /** What it may prove, where that is not the node shown. */
    node?: QuestNodeName;
    may: boolean;
    actions: QuestGrantsActions;
    onNodeOpen: (node: QuestNodeName) => void;
}) {
    const { actions, agent, change, grant, host, node } = props;
    const words = t().quests.grants;
    const name = agent ? agentName(agent) : words.notNamed;
    const reason = grant?.reason?.trim();
    return (
        <li className="happy-quest-grant" data-changing={change ? "" : undefined}>
            <span className="happy-quest-worker__face">
                {agent ? (
                    <QuestFace actor={{ kind: "agent", id: agent.agentId }} host={host} />
                ) : (
                    <Icon name="lock" size={14} />
                )}
            </span>
            <div className="happy-quest-grant__copy">
                {agent && host.onAgentOpen ? (
                    <button
                        className="happy-quest-author__open"
                        onClick={() => host.onAgentOpen?.(agent.agentId)}
                        title={t().quests.workers.open({ name })}
                        type="button"
                    >
                        {name}
                    </button>
                ) : (
                    <span className="happy-quest-worker__name">{name}</span>
                )}
                {node ? (
                    <span className="happy-quest-grant__node">
                        <QuestKindGlyph kind={node.kind} size={14} />
                        <QuestNodeLink node={node} onOpen={props.onNodeOpen} />
                    </span>
                ) : null}
                {change && change.error === null ? (
                    <span className="happy-quest-grant__line" role="status">
                        <Spinner size={12} tone="muted" />
                        {words.changing({ kind: change.kind })}
                    </span>
                ) : grant ? (
                    <span className="happy-quest-grant__line">
                        <span>{words.by({ name: questAuthorName(host, grant.by) })}</span>
                        <QuestTime at={grant.at} host={host} />
                    </span>
                ) : null}
                {reason ? <span className="happy-quest-worker__note">{reason}</span> : null}
                {change?.error ? (
                    <div
                        className="happy-quest-grant__failed"
                        data-unconfirmed={change.unconfirmed ? "" : undefined}
                        role="alert"
                    >
                        <span>
                            {change.error.code === QUEST_UNCONFIRMED
                                ? change.error.message
                                : words.refused({
                                      kind: change.kind,
                                      reason: change.error.message,
                                  })}
                        </span>
                        <span className="happy-quest-sending__acts">
                            {change.retry ? (
                                <Button
                                    onClick={() => actions.changeRetry(change.id)}
                                    size="small"
                                    variant="secondary"
                                >
                                    {t().common.action.tryAgain}
                                </Button>
                            ) : null}
                            <Button
                                onClick={() => actions.changeDismiss(change.id)}
                                size="small"
                                variant="ghost"
                            >
                                {t().common.action.dismiss}
                            </Button>
                        </span>
                    </div>
                ) : null}
            </div>
            {grant && props.may ? (
                <PopoverButton
                    align="end"
                    className="happy-quest-grant__take"
                    label={words.takeBackFrom({ name })}
                    trigger={(open) => (
                        <button
                            {...open}
                            aria-label={words.takeBackFrom({ name })}
                            className="happy-quest-writer__remove"
                            disabled={change !== undefined && change.error === null}
                            title={words.takeBackFrom({ name })}
                            type="button"
                        >
                            <Icon name="close" size={12} />
                        </button>
                    )}
                    width={280}
                >
                    {(close) => (
                        <div className="happy-quest-grant-take">
                            <p className="happy-quest-grant-take__title">
                                {words.takeBackFrom({ name })}
                            </p>
                            <p className="happy-quest-side__note">{words.tokens}</p>
                            <div className="happy-quest-grant-take__acts">
                                <Button
                                    data-popover-focus=""
                                    onClick={close}
                                    size="small"
                                    variant="ghost"
                                >
                                    {t().common.action.cancel}
                                </Button>
                                <Button
                                    onClick={() => {
                                        close();
                                        actions.grantTakeBack(grant);
                                    }}
                                    size="small"
                                    variant="danger"
                                >
                                    {words.takeBack}
                                </Button>
                            </div>
                        </div>
                    )}
                </PopoverButton>
            ) : null}
        </li>
    );
}

/**
 * The one place a grant is given from. It names the agent and what the agent
 * will be able to prove, as they are now, and says what outside services then
 * trust. Whatever of it changes while it is open has to be looked at first.
 */
function QuestGrantDialog(props: { host: QuestHost; ask: QuestGrantAsk; onAllow: () => void }) {
    const { ask, host } = props;
    const shown = useSyncExternalStore(ask.subscribe, ask.get, ask.get);
    const { above, agent, changed, ended, node, stop } = shown;
    const [reason, setReason] = useState("");
    const words = t().quests.grants;
    if (ended) return null;
    return (
        <ModalOverlay onDismiss={ask.close}>
            <Modal
                className="happy-quest-grant-modal"
                data-testid="quest-grant-dialog"
                footer={
                    <>
                        <Button onClick={ask.close} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            disabled={changed || stop !== null}
                            onClick={() => {
                                props.onAllow();
                                ask.allow(reason);
                            }}
                            variant="primary"
                        >
                            {words.allow}
                        </Button>
                    </>
                }
                icon="shield"
                onClose={ask.close}
                size="large"
                title={words.ask({ kind: node.kind })}
            >
                <div className="happy-quest-grant-ask">
                    <dl className="happy-quest-grant-ask__names">
                        <div className="happy-quest-grant-ask__name">
                            <dt>{words.agent}</dt>
                            <dd>
                                {agent ? (
                                    <>
                                        <QuestFace
                                            actor={{ kind: "agent", id: agent.agentId }}
                                            host={host}
                                        />
                                        <span>{agentName(agent)}</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="happy-quest-worker__face">
                                            <Icon name="lock" size={14} />
                                        </span>
                                        <span>{words.notNamed}</span>
                                    </>
                                )}
                            </dd>
                        </div>
                        {[node, ...[...above].reverse()].map((one) => (
                            <div className="happy-quest-grant-ask__name" key={one.id}>
                                <dt>{words.kind({ kind: one.kind })}</dt>
                                <dd>
                                    <QuestKindGlyph kind={one.kind} />
                                    <span>{questNodeTitle(one)}</span>
                                </dd>
                            </div>
                        ))}
                    </dl>
                    {changed ? (
                        <Banner
                            action={{
                                label: t().common.action.continue,
                                onClick: () => ask.changeSeen(shown),
                            }}
                            icon="alert"
                            tone="danger"
                        >
                            {words.changed}
                        </Banner>
                    ) : stop === "reading" ? (
                        <Banner tone="neutral">{t().common.state.loading}</Banner>
                    ) : stop === null ? null : (
                        <Banner icon="alert" tone="danger">
                            {words.stopped({ why: stop })}
                        </Banner>
                    )}
                    <Banner icon="alert" tone="warning">
                        {words.warning}
                    </Banner>
                    <TextField
                        fullWidth
                        label={words.reason}
                        multiline
                        onValueChange={(text) =>
                            setReason([...text].slice(0, QUEST_GRANT_REASON_MOST).join(""))
                        }
                        rows={2}
                        value={reason}
                    />
                </div>
            </Modal>
        </ModalOverlay>
    );
}

interface QuestSubject {
    readonly text: string;
    readonly label: string;
    readonly best?: true;
    readonly note?: string;
}

/** What an outside service is told to trust, to copy as it is; the best of them first. */
function QuestSubjects(props: { detail: QuestNodeDetail }) {
    const { node, path } = props.detail;
    const words = t().quests.grants;
    const { id, kind } = node;
    // As the server says it stands, whatever move of it is still on its way.
    const above = (parent: "quest" | "mission"): string | undefined =>
        path.find((one) => one.kind === parent)?.id;
    const questId = above("quest");
    const missionId = above("mission");
    const alone = {
        text: `${kind === "task" ? "mission-task" : kind}:${id}`,
        label: words.alone({ kind }),
    };
    const subjects: readonly QuestSubject[] =
        kind === "mission" && questId !== undefined
            ? [
                  {
                      text: `quest:${questId}:${alone.text}`,
                      label: words.whole({ kind }),
                      best: true,
                  },
                  alone,
              ]
            : kind === "task" && questId !== undefined && missionId !== undefined
              ? [
                    {
                        text: `quest:${questId}:mission:${missionId}:${alone.text}`,
                        label: words.whole({ kind }),
                        best: true,
                        note: words.moves,
                    },
                    alone,
                ]
              : [alone];
    return (
        <div className="happy-quest-editor happy-quest-subjects">
            <p className="happy-quest-side__note">{words.ruleAbout}</p>
            {subjects.map(({ text, label, best, note }) => (
                <div className="happy-quest-subjects__one" key={text}>
                    <p className="happy-quest-subjects__label">
                        {label}
                        {best ? (
                            <span className="happy-quest-badge" data-tone="success">
                                {words.recommended}
                            </span>
                        ) : null}
                    </p>
                    <div className="happy-quest-subjects__line">
                        <code className="happy-quest-subjects__text">{text}</code>
                        <CopyButton label={words.copy({ text })} text={text} />
                    </div>
                    {note ? <p className="happy-quest-side__note">{note}</p> : null}
                </div>
            ))}
        </div>
    );
}
