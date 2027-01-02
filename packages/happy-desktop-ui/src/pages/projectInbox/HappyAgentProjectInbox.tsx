import { useState, type ReactElement } from "react";
import { formatList, t } from "happy-desktop-i18n";
import type {
    HappyAgentProjectDecisionsSnapshot,
    HappyAgentProjectInboxEntry,
    HappyAgentProjectInboxSnapshot,
} from "happy-desktop-state";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { GenUiMessage, type GenUiMessageForms } from "../../genUi/GenUiMessage";
import { genUiMessageDocumentParse } from "../../genUi/genUiMessageDocument";
import { genUiDocumentTitle } from "./genUiDocumentTitle";
import { HappyAgentUserInputPrompt } from "../../HappyAgentUserInputPrompt";
import { Icon, type IconName } from "../../Icon";
import { localAgoTime, localMoment, type LocalTimeZone } from "../../localTime";
import { ScrollArea } from "../../Scrollbar";
import { SegmentedControl } from "../../SegmentedControl";
import {
    HappyAgentProjectDecisions,
    type HappyAgentProjectDecisionActions,
} from "./HappyAgentProjectDecisions";

/** What the Inbox shows the same everywhere: who people and agents are, and when it is. */
export interface HappyAgentProjectInboxHost {
    readonly now: number;
    readonly zone?: LocalTimeZone;
    /** Who reads; absent where the server does not say. */
    readonly viewerId?: string;
    /** A member's name; undefined for one it does not know. */
    readonly personName: (userId: string) => string | undefined;
    /** What an agent is called, as the project's other lists call it. */
    readonly agentName: (agentId: string, title: string | null) => string;
    /** Opens an agent's conversation, where what it asks stands as well. */
    readonly onAgentOpen: (agentId: string) => void;
}

export interface HappyAgentProjectInboxProps {
    readonly host: HappyAgentProjectInboxHost;
    readonly inbox: HappyAgentProjectInboxSnapshot;
    readonly decisions: HappyAgentProjectDecisionsSnapshot;
    /** The part in front at first; the reader changes it here. */
    readonly part?: "questions" | "decisions";
    readonly onOptionToggle: (itemId: string, questionId: string, label: string) => void;
    readonly onTextChange: (itemId: string, questionId: string, text: string) => void;
    readonly onSubmit: (itemId: string) => void;
    readonly onSettledDismiss: (itemId: string) => void;
    /** Forms' answers, kept and sent as in the conversation; absent where none can be sent. */
    readonly forms?: GenUiMessageForms;
    readonly decisionActions: HappyAgentProjectDecisionActions;
    /** Whether the reader may correct and remove decisions. */
    readonly writable: boolean;
    readonly "data-testid"?: string;
}

const FIT = { heightChanged: () => undefined, failed: () => undefined };

/**
 * HappyAgentProjectInbox — what a project's agents wait for people to answer,
 * and the log of what was decided. A question is the one its conversation
 * shows, answered here as there; the reader's own come first. What allows
 * something or takes a secret is a line that leads to its conversation, the
 * one place those are answered. One that settles stays where it is, with who
 * answered, until the reader leaves.
 */
export function HappyAgentProjectInbox(props: HappyAgentProjectInboxProps) {
    const { inbox } = props;
    const words = t().surfaces.projectInbox;
    const [part, partSet] = useState(props.part ?? "questions");
    return (
        <div
            className="happy-project-inbox"
            data-happy-desktop-ui="happy-agent-project-inbox"
            data-testid={props["data-testid"]}
        >
            <ScrollArea
                className="happy-project-inbox__scroll"
                viewportClassName="happy-project-inbox__viewport"
            >
                <div className="happy-project-inbox__column">
                    <SegmentedControl
                        aria-label={words.title}
                        className="happy-project-inbox__parts"
                        onChange={(value) =>
                            partSet(value === "decisions" ? "decisions" : "questions")
                        }
                        segments={[
                            { value: "questions", label: words.questions },
                            { value: "decisions", label: words.decisions },
                        ]}
                        size="small"
                        value={part}
                    />
                    {part === "decisions" ? (
                        <HappyAgentProjectDecisions
                            actions={props.decisionActions}
                            decisions={props.decisions}
                            host={props.host}
                            writable={props.writable}
                        />
                    ) : inbox.entries === undefined ? (
                        <EmptyState icon="inbox" size="inline" title={t().common.state.loading} />
                    ) : inbox.entries.length === 0 ? (
                        <EmptyState
                            description={words.emptyDetail}
                            icon="inbox"
                            size="inline"
                            title={words.emptyTitle}
                        />
                    ) : (
                        <Waiting {...props} entries={inbox.entries} />
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}

function Waiting(
    props: HappyAgentProjectInboxProps & {
        readonly entries: readonly HappyAgentProjectInboxEntry[];
    },
) {
    const { entries, inbox } = props;
    const words = t().surfaces.projectInbox;
    const others = entries.findIndex((entry) => !entry.yours);
    const unlisted =
        inbox.yours + inbox.others - entries.filter((entry) => entry.settled === undefined).length;
    return (
        <div className="happy-project-inbox__entries" role="list">
            {entries.map((entry, index) => (
                <div className="happy-project-inbox__slot" key={entry.item.id} role="listitem">
                    {index === others ? (
                        <h3 className="happy-project-inbox__heading">{words.forOthers}</h3>
                    ) : null}
                    <InboxEntry {...props} entry={entry} />
                </div>
            ))}
            {unlisted > 0 ? <p className="happy-project-inbox__more">{words.more}</p> : null}
        </div>
    );
}

/** Who something is for, in words; nobody left reads as nobody named. */
function forNames(host: HappyAgentProjectInboxHost, userIds: readonly string[]): string {
    return formatList(
        userIds.map((userId) => host.personName(userId) ?? t().surfaces.projectInbox.someone),
    );
}

function InboxEntry(
    props: HappyAgentProjectInboxProps & { readonly entry: HappyAgentProjectInboxEntry },
) {
    const { entry, host } = props;
    const { item, settled } = entry;
    const { ask } = item;
    const words = t().surfaces.projectInbox;
    const agent = host.agentName(item.agentId, item.title);
    const ended =
        settled === undefined
            ? undefined
            : settled.answers === null
              ? words.ended
              : settled.mine
                ? words.youAnswered
                : words.answered({
                      name:
                          (settled.userId === null ? undefined : host.personName(settled.userId)) ??
                          words.someone,
                  });
    const waitingFor =
        item.canAnswer || item.forUserIds.length === 0
            ? undefined
            : words.waitingFor({ names: forNames(host, item.forUserIds) });
    return (
        <article
            className="happy-project-inbox-entry"
            data-item-id={item.id}
            data-kind={ask.kind}
            data-settled={settled ? "" : undefined}
        >
            <header className="happy-project-inbox-entry__head">
                <div className="happy-project-inbox-entry__who">
                    <button
                        className="happy-project-inbox-entry__agent"
                        onClick={() => host.onAgentOpen(item.agentId)}
                        title={words.open}
                        type="button"
                    >
                        {agent}
                    </button>
                    {entry.yours || item.forUserIds.length === 0 ? null : (
                        <span className="happy-project-inbox-entry__for">
                            {words.forPeople({ names: forNames(host, item.forUserIds) })}
                        </span>
                    )}
                </div>
                <time
                    className="happy-project-inbox-entry__time"
                    dateTime={new Date(item.createdAt).toISOString()}
                    title={localMoment(item.createdAt, host.now, host.zone)}
                >
                    {localAgoTime(item.createdAt, host.now, host.zone)}
                </time>
            </header>
            {ask.kind === "question" ? (
                <HappyAgentUserInputPrompt
                    {...(entry.failure === undefined ? {} : { error: entry.failure })}
                    {...(ended !== undefined
                        ? { note: ended }
                        : waitingFor === undefined
                          ? {}
                          : { note: waitingFor })}
                    {...(item.canAnswer ? { onAnswer: () => props.onSubmit(item.id) } : {})}
                    onSelectionChange={(_, answers) => {
                        for (const question of ask.request.questions) {
                            const before = entry.drafts.get(question.id)?.selected ?? [];
                            const after = answers[question.id] ?? [];
                            const changed =
                                after.find((label) => !before.includes(label)) ??
                                before.find((label) => !after.includes(label));
                            if (changed !== undefined)
                                props.onOptionToggle(item.id, question.id, changed);
                        }
                    }}
                    ownWords={{
                        values: Object.fromEntries(
                            [...entry.drafts].map(([id, draft]) => [id, draft.text]),
                        ),
                        onChange: (questionId, text) =>
                            props.onTextChange(item.id, questionId, text),
                    }}
                    pending={entry.sending}
                    request={ask.request}
                    {...(settled === undefined ? {} : { resolvedAnswers: settled.answers ?? {} })}
                    selection={Object.fromEntries(
                        [...entry.drafts].map(([id, draft]) => [id, draft.selected]),
                    )}
                    variant="flat"
                    withdrawn={settled?.answers === null}
                />
            ) : ask.kind === "form" ? (
                <>
                    <GenUiMessage
                        document={ask.document}
                        fit={FIT}
                        form={ask.form}
                        inlineKey={item.id}
                        {...(props.forms && settled === undefined
                            ? {
                                  host: {
                                      actionsSupported: new Set(),
                                      onAction: () => undefined,
                                      forms: {
                                          ...props.forms,
                                          writable: props.forms.writable && item.canAnswer,
                                      },
                                  },
                              }
                            : {})}
                    />
                    {(ended ?? waitingFor) === undefined ? null : (
                        <p className="happy-project-inbox-entry__note">{ended ?? waitingFor}</p>
                    )}
                </>
            ) : (
                <Elsewhere
                    detail={
                        ended ??
                        waitingFor ??
                        (ask.kind === "approval"
                            ? words.approvalDetail
                            : ask.kind === "secret"
                              ? words.secretDetail
                              : words.otherDetail)
                    }
                    icon={
                        ask.kind === "approval"
                            ? "shield"
                            : ask.kind === "secret"
                              ? "lock"
                              : "question"
                    }
                    {...(settled ? {} : { onOpen: () => host.onAgentOpen(item.agentId) })}
                    title={
                        ask.kind === "approval"
                            ? ask.form.title
                            : ask.kind === "secret"
                              ? (genUiDocumentTitle(genUiMessageDocumentParse(ask.document)) ??
                                words.secretTitle)
                              : words.otherTitle
                    }
                />
            )}
            {settled === undefined || settled.mine ? null : (
                <Written entry={entry} onDismiss={() => props.onSettledDismiss(item.id)} />
            )}
        </article>
    );
}

/** What is answered in its conversation alone: what it is, and the way there. */
function Elsewhere(props: {
    readonly icon: IconName;
    readonly title: string;
    readonly detail: string;
    readonly onOpen?: () => void;
}): ReactElement | null {
    return (
        <div className="happy-project-inbox-entry__elsewhere">
            <span aria-hidden="true" className="happy-project-inbox-entry__icon">
                <Icon name={props.icon} size={18} />
            </span>
            <div className="happy-project-inbox-entry__words">
                <span className="happy-project-inbox-entry__title">{props.title}</span>
                <span className="happy-project-inbox-entry__detail">{props.detail}</span>
                <span className="happy-project-inbox-entry__action">
                    <Button
                        disabled={props.onOpen === undefined}
                        onClick={() => props.onOpen?.()}
                        size="small"
                        variant="secondary"
                    >
                        {t().surfaces.projectInbox.open}
                    </Button>
                </span>
            </div>
        </div>
    );
}

/** What the reader had written when somebody else was first, to read and copy until put away. */
function Written(props: {
    readonly entry: HappyAgentProjectInboxEntry;
    readonly onDismiss: () => void;
}): ReactElement | null {
    const words = t().surfaces.projectInbox;
    const texts = [...props.entry.drafts.values()].flatMap(({ text }) =>
        text.trim() === "" ? [] : [text.trim()],
    );
    return texts.length === 0 ? null : (
        <div className="happy-project-inbox-entry__written">
            <span className="happy-project-inbox-entry__detail">{words.written}</span>
            {texts.map((text, index) => (
                // Two alike are still two, in the order of their questions.
                <p key={`${String(index)}:${text}`}>{text}</p>
            ))}
            <span className="happy-project-inbox-entry__action">
                <Button onClick={props.onDismiss} size="small" variant="ghost">
                    {words.putAway}
                </Button>
            </span>
        </div>
    );
}
