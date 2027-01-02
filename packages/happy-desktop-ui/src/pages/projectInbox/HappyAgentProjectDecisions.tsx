import { useState } from "react";
import { t } from "happy-desktop-i18n";
import type {
    HappyAgentProjectDecision,
    HappyAgentProjectDecisionsSnapshot,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ConfirmPopover } from "../../ConfirmPopover";
import { EmptyState } from "../../EmptyState";
import { localAgoTime, localMoment } from "../../localTime";
import { MenuButton } from "../../MenuButton";
import { ModalOverlay } from "../../ModalOverlay";
import { TextField } from "../../TextField";
import type { HappyAgentProjectInboxHost } from "./HappyAgentProjectInbox";

/** What the log does to its store; the store itself fits. */
export interface HappyAgentProjectDecisionActions {
    readonly queryUpdate: (query: string) => void;
    readonly moreLoad: () => void;
    /** Whether the correction was kept. */
    readonly decisionCorrect: (
        decisionId: string,
        to: { readonly topic: string; readonly decision: string },
    ) => Promise<boolean>;
    /** Whom it names says that it stands. */
    readonly decisionConfirm: (decisionId: string) => void;
    readonly decisionRemove: (decisionId: string) => void;
    readonly failureDismiss: () => void;
}

/**
 * HappyAgentProjectDecisions — the log of what was decided in a project, the
 * latest first: what each is about, what was decided, who decided and where.
 * One that a later one took the place of stays, quieter, and names it.
 */
export function HappyAgentProjectDecisions(props: {
    readonly host: HappyAgentProjectInboxHost;
    readonly decisions: HappyAgentProjectDecisionsSnapshot;
    readonly actions: HappyAgentProjectDecisionActions;
    readonly writable: boolean;
}) {
    const { actions, decisions, host } = props;
    const words = t().surfaces.projectInbox;
    const [editing, editingSet] = useState<string>();
    const [removing, removingSet] = useState<string>();
    const entries = decisions.decisions;
    const texts = new Map(entries?.map((entry) => [entry.id, entry.decision]));
    if (entries?.length === 0 && decisions.query.trim() === "")
        return (
            <EmptyState
                description={words.noDecisionsDetail}
                icon="check"
                size="inline"
                title={words.noDecisions}
            />
        );
    return (
        <div className="happy-project-decisions">
            <TextField
                aria-label={words.search}
                fullWidth
                leadingIcon="search"
                onValueChange={actions.queryUpdate}
                placeholder={words.search}
                size="small"
                type="search"
                value={decisions.query}
            />
            {decisions.failure === undefined ? null : (
                <Banner onDismiss={actions.failureDismiss} title={words.changeFailed} tone="danger">
                    {decisions.failure.message}
                </Banner>
            )}
            {entries === undefined ? (
                <EmptyState icon="check" size="inline" title={t().common.state.loading} />
            ) : entries.length === 0 ? (
                <EmptyState icon="search" size="inline" title={words.searchEmpty} />
            ) : (
                <ol className="happy-project-decisions__list">
                    {entries.map((entry) => (
                        <li key={entry.id}>
                            {editing === entry.id ? (
                                <DecisionEditor
                                    entry={entry}
                                    onCancel={() => editingSet(undefined)}
                                    onSave={async (to) => {
                                        const kept = await actions.decisionCorrect(entry.id, to);
                                        if (kept) editingSet(undefined);
                                    }}
                                />
                            ) : (
                                <Decision
                                    entry={entry}
                                    host={host}
                                    {...(props.writable
                                        ? {
                                              onCorrect: () => editingSet(entry.id),
                                              onRemove: () => removingSet(entry.id),
                                              ...(entry.secondHand &&
                                              entry.decidedBy !== null &&
                                              entry.decidedBy.userId === host.viewerId
                                                  ? {
                                                        onConfirm: () =>
                                                            actions.decisionConfirm(entry.id),
                                                    }
                                                  : {}),
                                          }
                                        : {})}
                                    texts={texts}
                                />
                            )}
                        </li>
                    ))}
                </ol>
            )}
            {decisions.more ? (
                <div className="happy-project-decisions__older">
                    <Button
                        disabled={decisions.loadingMore}
                        onClick={actions.moreLoad}
                        size="small"
                        variant="ghost"
                    >
                        {words.older}
                    </Button>
                </div>
            ) : null}
            {removing === undefined ? null : (
                <ModalOverlay backdrop="clear" onDismiss={() => removingSet(undefined)}>
                    <ConfirmPopover
                        confirmLabel={t().common.action.remove}
                        message={words.removeDetail}
                        onCancel={() => removingSet(undefined)}
                        onConfirm={() => {
                            removingSet(undefined);
                            actions.decisionRemove(removing);
                        }}
                        title={words.removeTitle}
                        tone="danger"
                    />
                </ModalOverlay>
            )}
        </div>
    );
}

function Decision(props: {
    readonly entry: HappyAgentProjectDecision;
    /** What the entries on screen say, to name the one before and after. */
    readonly texts: ReadonlyMap<string, string>;
    readonly host: HappyAgentProjectInboxHost;
    /** Given to whom it names, while only someone else's agent says so. */
    readonly onConfirm?: () => void;
    readonly onCorrect?: () => void;
    readonly onRemove?: () => void;
}) {
    const { entry, host, texts } = props;
    const words = t().surfaces.projectInbox;
    const nameOf = (person: { readonly userId: string; readonly name: string | null }): string =>
        host.personName(person.userId) ?? person.name ?? words.someone;
    const before = entry.replaces === null ? undefined : texts.get(entry.replaces);
    const after = entry.replacedBy === null ? undefined : texts.get(entry.replacedBy);
    const agent = host.agentName(entry.agentId, entry.agentTitle);
    return (
        <article
            className="happy-project-decision"
            data-decision-id={entry.id}
            data-replaced={entry.replacedBy === null ? undefined : ""}
        >
            <div className="happy-project-decision__words">
                {entry.topic === null ? null : (
                    <span className="happy-project-decision__topic">{entry.topic}</span>
                )}
                <p className="happy-project-decision__text">{entry.decision}</p>
                {entry.quote === null || entry.quote === entry.decision ? null : (
                    <blockquote className="happy-project-decision__quote">{entry.quote}</blockquote>
                )}
                {entry.secondHand ? (
                    <span className="happy-project-decision__note">{words.secondHand}</span>
                ) : null}
                {props.onConfirm ? (
                    <div className="happy-project-decision__confirm">
                        <Button onClick={props.onConfirm} size="small" variant="secondary">
                            {words.confirm}
                        </Button>
                    </div>
                ) : null}
                {entry.replacedBy === null ? null : (
                    <span className="happy-project-decision__note">
                        {after === undefined
                            ? words.replaced
                            : words.replacedBy({ decision: after })}
                    </span>
                )}
                {before === undefined ? null : (
                    <span className="happy-project-decision__note">
                        {words.replaces({ decision: before })}
                    </span>
                )}
                <div className="happy-project-decision__line">
                    {entry.decidedBy === null ? null : <span>{nameOf(entry.decidedBy)}</span>}
                    <time
                        dateTime={new Date(entry.decidedAt).toISOString()}
                        title={localMoment(entry.decidedAt, host.now, host.zone)}
                    >
                        {localAgoTime(entry.decidedAt, host.now, host.zone)}
                    </time>
                    <button
                        className="happy-project-decision__agent"
                        onClick={() => host.onAgentOpen(entry.agentId)}
                        title={words.open}
                        type="button"
                    >
                        {agent}
                    </button>
                    {entry.editedBy === null ? null : (
                        <span>{words.correctedBy({ name: nameOf(entry.editedBy) })}</span>
                    )}
                </div>
            </div>
            {props.onCorrect && props.onRemove ? (
                <MenuButton
                    align="end"
                    className="happy-project-decision__menu"
                    icon="more"
                    items={[
                        { kind: "item", id: "correct", label: words.correct, icon: "edit" },
                        {
                            kind: "item",
                            id: "remove",
                            label: t().common.action.remove,
                            icon: "trash",
                        },
                    ]}
                    label={words.decisionMenu}
                    onSelect={(id) => (id === "correct" ? props.onCorrect?.() : props.onRemove?.())}
                    overlay
                    size="small"
                    variant="ghost"
                />
            ) : null}
        </article>
    );
}

function DecisionEditor(props: {
    readonly entry: HappyAgentProjectDecision;
    readonly onSave: (to: { readonly topic: string; readonly decision: string }) => Promise<void>;
    readonly onCancel: () => void;
}) {
    const { entry } = props;
    const words = t().surfaces.projectInbox;
    const [topic, topicSet] = useState(entry.topic ?? "");
    const [decision, decisionSet] = useState(entry.decision);
    const [saving, savingSet] = useState(false);
    const save = (): void => {
        savingSet(true);
        void props.onSave({ topic, decision }).finally(() => savingSet(false));
    };
    return (
        <div className="happy-project-decision-editor">
            <TextField
                fullWidth
                label={words.topic}
                onValueChange={topicSet}
                size="medium"
                value={topic}
            />
            <TextField
                autoFocus
                fullWidth
                label={words.decision}
                multiline
                onValueChange={decisionSet}
                rows={4}
                value={decision}
            />
            <div className="happy-project-decision-editor__actions">
                <Button onClick={props.onCancel} size="small" variant="ghost">
                    {t().common.action.cancel}
                </Button>
                <Button
                    disabled={saving || decision.trim() === ""}
                    onClick={save}
                    size="small"
                    variant="secondary"
                >
                    {t().common.action.save}
                </Button>
            </div>
        </div>
    );
}
