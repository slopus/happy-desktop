import { useState, type CSSProperties, type ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import type {
    HappyAgentMemoryAssertion,
    HappyAgentMemoryEntity,
    HappyAgentMemoryEntityId,
    HappyAgentMemoryEntityPhase,
    HappyAgentMemoryEntityView,
    HappyAgentMemorySource,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import type { HappyAgentActivityCardActions } from "../../HappyAgentActivityCard";
import { ScrollArea } from "../../Scrollbar";
import { Spinner } from "../../Spinner";
import { genUiMessageDocumentParse } from "../../genUi/genUiMessageDocument";
import type { GenUiActionType } from "../../genUi/genUiRender";
import { GenUiRenderView } from "../../genUi/GenUiRenderView";
import {
    MEMORY_CLASS_PREDICATE,
    memoryDateText,
    memoryDateTimeText,
    memoryEntityLabel,
    memoryPredicateLabel,
    memoryValueText,
    type MemoryTone,
} from "./memoryPresentation";

export interface MemoryEntityPanelProps {
    readonly id: HappyAgentMemoryEntityId;
    /** The entity as the graph names it, drawn while its page is read; `null` when it is not there. */
    readonly summary: HappyAgentMemoryEntity | null;
    /** Every entity the graph names, for links the page does not name itself. */
    readonly entities: ReadonlyMap<HappyAgentMemoryEntityId, HappyAgentMemoryEntity>;
    /** The hue each class wears on the page. */
    readonly classTone: (classId: HappyAgentMemoryEntityId | null) => MemoryTone;
    readonly phase: HappyAgentMemoryEntityPhase;
    readonly view: HappyAgentMemoryEntityView | null;
    /** Why the page may be out of date; `null` while it is current. */
    readonly error: string | null;
    /** What the card's buttons can do; without it they are drawn unavailable. */
    readonly actions?: HappyAgentActivityCardActions;
    readonly onEntitySelect: (id: HappyAgentMemoryEntityId) => void;
    readonly onClose: () => void;
    /** Holds every loop of the card and the spinner on one frame, for fixtures. */
    readonly still?: boolean;
    readonly className?: string;
    readonly style?: CSSProperties;
}

const NO_ACTIONS: ReadonlySet<GenUiActionType> = new Set();
/** A card about memory only opens links and copies; it sends nothing. */
const CARD_ACTIONS: ReadonlySet<GenUiActionType> = new Set(["open", "open_link", "copy"]);
const MISSING_FILE = "data:,";
/** How many changes the history shows before the reader asks for the rest. */
const HISTORY_SHOWN = 12;

function Section(props: {
    readonly title: string;
    readonly count?: number;
    readonly children: ReactNode;
}) {
    return (
        <section className="happy-memory-panel__section">
            <h3 className="happy-memory-panel__title">
                <span>{props.title}</span>
                {props.count === undefined ? null : (
                    <span className="happy-memory-panel__count">{props.count}</span>
                )}
            </h3>
            {props.children}
        </section>
    );
}

/** Live assertions, grouped by what they say, in the order each first appears. */
function grouped(
    assertions: readonly HappyAgentMemoryAssertion[],
): readonly (readonly [string, readonly HappyAgentMemoryAssertion[]])[] {
    const groups = new Map<string, HappyAgentMemoryAssertion[]>();
    for (const assertion of assertions) {
        const list = groups.get(assertion.predicateId);
        if (list) list.push(assertion);
        else groups.set(assertion.predicateId, [assertion]);
    }
    return [...groups];
}

/**
 * MemoryEntityPanel — one entity beside the graph or the table: its name and
 * classes, its fields as the server laid them out (a Gen UI card), what it
 * links to and what links to it, and everything ever said about it. Every
 * entity it names is a chip that opens that entity here.
 */
export function MemoryEntityPanel(props: MemoryEntityPanelProps) {
    const words = t().surfaces.memory;
    const [historyAll, historyAllSet] = useState(false);
    const view = props.view;
    const entity = view?.entity ?? props.summary;
    const names = (id: HappyAgentMemoryEntityId) =>
        view?.related.get(id) ?? props.entities.get(id) ?? (id === props.id ? entity : undefined);
    const nameOf = (id: HappyAgentMemoryEntityId) => memoryEntityLabel(names(id) ?? undefined, id);
    const predicateLabel = (id: string) =>
        memoryPredicateLabel(view?.predicates.get(id as never), id);

    const chip = (id: HappyAgentMemoryEntityId, after?: string) => (
        <span className="happy-memory-panel__link" key={id}>
            <button
                className="happy-memory-chip"
                data-tone={props.classTone(names(id)?.classIds[0] ?? null)}
                onClick={() => props.onEntitySelect(id)}
                title={nameOf(id)}
                type="button"
            >
                <span aria-hidden="true" className="happy-memory-chip__dot" />
                <span className="happy-memory-chip__label">{nameOf(id)}</span>
            </button>
            {after ? <span className="happy-memory-panel__link-detail">{after}</span> : null}
        </span>
    );

    /** A link's own fields, such as a role on `works_at`, as one quiet line. */
    const linkDetail = (assertion: HappyAgentMemoryAssertion) =>
        (view?.linkFields ?? [])
            .filter((field) => field.subjectId === assertion.id && field.retractedAt === null)
            .map(
                (field) =>
                    `${predicateLabel(field.predicateId)}: ${memoryValueText(field.value, nameOf)}`,
            )
            .join(" · ");

    const sourceText = (source: HappyAgentMemorySource) => {
        // An agent is its conversation's entity, a person their member's.
        const reflected =
            source.id === null
                ? undefined
                : source.kind === "agent"
                  ? names(`session:${source.id}` as HappyAgentMemoryEntityId)
                  : source.kind === "user"
                    ? names(`user:${source.id}` as HappyAgentMemoryEntityId)
                    : undefined;
        if (reflected?.name) return reflected.name;
        return source.kind === "agent"
            ? words.byAgent
            : source.kind === "user"
              ? words.byPerson
              : words.bySystem;
    };

    const outgoing = (view?.assertions ?? []).filter(
        (assertion) =>
            assertion.retractedAt === null &&
            assertion.value.kind === "entity" &&
            assertion.predicateId !== MEMORY_CLASS_PREDICATE,
    );
    const incoming = (view?.incoming ?? []).filter(
        (assertion) =>
            assertion.retractedAt === null && assertion.predicateId !== MEMORY_CLASS_PREDICATE,
    );
    const history = [...(view?.assertions ?? [])].sort(
        (left, right) =>
            Math.max(right.assertedAt, right.retractedAt ?? 0) -
            Math.max(left.assertedAt, left.retractedAt ?? 0),
    );
    const shown = historyAll ? history : history.slice(0, HISTORY_SHOWN);
    const card = view?.card ? genUiMessageDocumentParse(view.card) : null;
    const actions = props.actions;
    const supported = actions
        ? new Set([...actions.actionsSupported].filter((type) => CARD_ACTIONS.has(type)))
        : NO_ACTIONS;
    const title = entity ? memoryEntityLabel(entity, props.id) : props.id;

    return (
        <aside
            aria-label={title}
            className={["happy-memory-panel", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="memory-entity-panel"
            style={props.style}
        >
            <header className="happy-memory-panel__header">
                <span
                    aria-hidden="true"
                    className="happy-memory-panel__mark"
                    data-tone={props.classTone(entity?.classIds[0] ?? null)}
                />
                <h2 className="happy-memory-panel__name" title={title}>
                    {title}
                </h2>
                <Button
                    aria-label={t().common.action.close}
                    icon="close"
                    iconOnly
                    onClick={props.onClose}
                    size="small"
                    title={t().common.action.close}
                    variant="ghost"
                />
            </header>
            <ScrollArea
                className="happy-memory-panel__scroll"
                viewportClassName="happy-memory-panel__viewport"
            >
                <div className="happy-memory-panel__body">
                    {entity ? (
                        <div className="happy-memory-panel__identity">
                            {entity.classIds.length > 0 ? (
                                <span className="happy-memory-panel__classes">
                                    {entity.classIds.map((classId, index) => (
                                        <button
                                            className="happy-memory-chip"
                                            data-tone={props.classTone(classId)}
                                            data-variant="class"
                                            key={classId}
                                            onClick={() => props.onEntitySelect(classId)}
                                            type="button"
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="happy-memory-chip__dot"
                                            />
                                            <span className="happy-memory-chip__label">
                                                {entity.types[index] ?? classId}
                                            </span>
                                        </button>
                                    ))}
                                </span>
                            ) : null}
                            <span className="happy-memory-panel__meta">
                                {entity.disabled ? (
                                    <span className="happy-memory-panel__tag">
                                        {words.disabled}
                                    </span>
                                ) : null}
                                <span>
                                    {words.updatedAt({ date: memoryDateText(entity.updatedAt) })}
                                </span>
                            </span>
                        </div>
                    ) : null}
                    {props.error ? (
                        <Banner title={words.entityStale} tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.phase === "loading" && view === null ? (
                        <div className="happy-memory-panel__waiting">
                            <Spinner
                                label={t().common.state.loading}
                                size={16}
                                {...(props.still ? { frame: 0 } : {})}
                            />
                        </div>
                    ) : null}
                    {props.phase === "missing" || props.phase === "unavailable" ? (
                        <p className="happy-memory-panel__note">{words.missing}</p>
                    ) : null}
                    {view ? (
                        <>
                            <Section title={words.fields}>
                                {card ? (
                                    <div className="happy-memory-panel__card">
                                        <GenUiRenderView
                                            actionsSupported={supported}
                                            document={card}
                                            fileUrl={() => MISSING_FILE}
                                            inCard
                                            {...(actions
                                                ? {
                                                      onAction: (key, action) =>
                                                          supported.has(action.type)
                                                              ? actions.onAction(key, action)
                                                              : undefined,
                                                  }
                                                : {})}
                                            {...(props.still ? { still: true } : {})}
                                        />
                                    </div>
                                ) : (
                                    <p className="happy-memory-panel__note">{words.noFields}</p>
                                )}
                            </Section>
                            {view.definition && view.definition.fields.length > 0 ? (
                                <Section
                                    count={view.definition.fields.length}
                                    title={words.classFields}
                                >
                                    <ul className="happy-memory-panel__definition">
                                        {view.definition.fields.map((field) => (
                                            <li
                                                className="happy-memory-panel__field"
                                                key={field.predicateId}
                                                title={field.description || undefined}
                                            >
                                                <span className="happy-memory-panel__field-name">
                                                    {field.name}
                                                </span>
                                                <span className="happy-memory-panel__field-type">
                                                    {field.required
                                                        ? `${field.valueType} · ${words.required}`
                                                        : field.valueType}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </Section>
                            ) : null}
                            {outgoing.length > 0 ? (
                                <Section count={outgoing.length} title={words.linksOut}>
                                    <dl className="happy-memory-panel__links">
                                        {grouped(outgoing).map(([predicateId, list]) => (
                                            <div
                                                className="happy-memory-panel__links-row"
                                                key={predicateId}
                                            >
                                                <dt>{predicateLabel(predicateId)}</dt>
                                                <dd>
                                                    {list.map((assertion) =>
                                                        assertion.value.kind === "entity"
                                                            ? chip(
                                                                  assertion.value.entityId,
                                                                  linkDetail(assertion),
                                                              )
                                                            : null,
                                                    )}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                </Section>
                            ) : null}
                            {incoming.length > 0 ? (
                                <Section count={incoming.length} title={words.linksIn}>
                                    <dl className="happy-memory-panel__links">
                                        {grouped(incoming).map(([predicateId, list]) => (
                                            <div
                                                className="happy-memory-panel__links-row"
                                                key={predicateId}
                                            >
                                                <dt>{predicateLabel(predicateId)}</dt>
                                                <dd>
                                                    {list.map((assertion) =>
                                                        chip(
                                                            assertion.subjectId as HappyAgentMemoryEntityId,
                                                            linkDetail(assertion),
                                                        ),
                                                    )}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                </Section>
                            ) : null}
                            <Section count={history.length} title={words.history}>
                                <ol className="happy-memory-panel__history">
                                    {shown.map((assertion) => (
                                        <li
                                            className="happy-memory-panel__change"
                                            data-retracted={
                                                assertion.retractedAt === null ? undefined : ""
                                            }
                                            key={assertion.id}
                                        >
                                            <span className="happy-memory-panel__change-head">
                                                <span className="happy-memory-panel__change-field">
                                                    {predicateLabel(assertion.predicateId)}
                                                </span>
                                                <span className="happy-memory-panel__change-value">
                                                    {memoryValueText(assertion.value, nameOf)}
                                                </span>
                                            </span>
                                            <span className="happy-memory-panel__change-meta">
                                                {assertion.retractedAt === null
                                                    ? words.said({
                                                          source: sourceText(assertion.source),
                                                          date: memoryDateTimeText(
                                                              assertion.assertedAt,
                                                          ),
                                                      })
                                                    : words.retracted({
                                                          date: memoryDateTimeText(
                                                              assertion.retractedAt,
                                                          ),
                                                      })}
                                            </span>
                                            {assertion.evidence ? (
                                                <span className="happy-memory-panel__evidence">
                                                    {assertion.evidence}
                                                </span>
                                            ) : null}
                                        </li>
                                    ))}
                                </ol>
                                {history.length > HISTORY_SHOWN ? (
                                    <Button
                                        onClick={() => historyAllSet((current) => !current)}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {historyAll
                                            ? words.historyFewer
                                            : words.historyAll({ count: history.length })}
                                    </Button>
                                ) : null}
                            </Section>
                        </>
                    ) : null}
                </div>
            </ScrollArea>
        </aside>
    );
}
