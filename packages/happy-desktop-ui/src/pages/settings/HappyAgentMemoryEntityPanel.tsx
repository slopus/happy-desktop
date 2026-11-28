import { useMemo, type ReactNode } from "react";
import type {
    HappyAgentMemoryAssertion,
    HappyAgentMemoryEntity,
    HappyAgentMemoryEntityDetail,
    HappyAgentMemoryPredicate,
    HappyAgentMemorySource,
} from "happy-desktop-state";
import { Box } from "../../Box";
import type { GenUiMessageHost } from "../../genUi/GenUiMessage";
import {
    genUiMessageDocumentParseText,
    genUiMessageLinkSafe,
} from "../../genUi/genUiMessageDocument";
import type { GenUiActionType } from "../../genUi/genUiRender";
import { GenUiRenderView } from "../../genUi/GenUiRenderView";
import { Icon } from "../../Icon";
import { IconTile } from "../../IconTile";
import { ScrollArea } from "../../Scrollbar";
import { Spinner } from "../../Spinner";
import {
    happyAgentMemoryEntityLabel,
    happyAgentMemoryKindOf,
    type HappyAgentMemoryIndex,
} from "./happyAgentMemoryGraph";

export interface HappyAgentMemoryEntityPanelProps {
    readonly entity: HappyAgentMemoryEntity;
    /** The graph's entities and predicates by ID, to name what an assertion points at. */
    readonly index: HappyAgentMemoryIndex;
    /** The graph's live assertions, shown until the entity's own read answers. */
    readonly assertions: readonly HappyAgentMemoryAssertion[];
    /** The entity's own read: history, incoming links and the server's Gen UI document. */
    readonly detail?: HappyAgentMemoryEntityDetail;
    readonly loading: boolean;
    readonly error?: string;
    readonly onEntitySelect: (entityId: string) => void;
    readonly onClose: () => void;
    /** Runs the Gen UI document's copy and open actions, and opens an evidence link. */
    readonly host?: GenUiMessageHost;
    readonly still?: boolean;
}

const VALUE_TYPE_TEXT: Record<HappyAgentMemoryPredicate["valueType"], string> = {
    text: "Text",
    number: "Number",
    boolean: "Yes or no",
    timestamp: "Date and time",
    json: "Structured value",
    entity: "Link to an entity",
};

const RECORDED_AT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const PANEL_ACTIONS: ReadonlySet<GenUiActionType> = new Set(["open", "copy"]);
const NO_ACTIONS: ReadonlySet<GenUiActionType> = new Set();
/* A memory document has no file namespace: never resolve one of its paths. */
const noFile = () => "data:,";

/**
 * One entity of the memory graph, opened beside the canvas: its name and
 * types, the server's own presentation of its fields, then every assertion
 * with who recorded it, when, and on what evidence.
 */
export function HappyAgentMemoryEntityPanel(props: HappyAgentMemoryEntityPanelProps) {
    const { entity, index, detail } = props;
    const kind = happyAgentMemoryKindOf(entity.kind);
    // A field definition is opened by its predicate's ID.
    const definition = entity.kind === "predicate" ? index.predicates.get(entity.id) : undefined;
    const ui = detail?.ui ?? undefined;
    // Parsing walks the whole document; the same text is the same document.
    const document = useMemo(
        () => (ui === undefined ? undefined : genUiMessageDocumentParseText(ui)),
        [ui],
    );
    const host = props.host;
    const supported = host
        ? new Set([...host.actionsSupported].filter((type) => PANEL_ACTIONS.has(type)))
        : NO_ACTIONS;
    const stated =
        detail?.assertions ?? props.assertions.filter((each) => each.subjectId === entity.id);
    const incoming =
        detail?.incoming ??
        props.assertions.filter(
            (each) => each.value.kind === "entity" && each.value.entityId === entity.id,
        );
    // What still holds first, newest first; what was retracted after it.
    const ordered = (assertions: readonly HappyAgentMemoryAssertion[]) =>
        [...assertions].sort(
            (left, right) =>
                Number(left.retractedAt !== null) - Number(right.retractedAt !== null) ||
                right.assertedAt - left.assertedAt,
        );
    const fields = ordered(stated.filter((each) => each.value.kind !== "entity"));
    const outgoing = ordered(stated.filter((each) => each.value.kind === "entity"));
    const linkOpen =
        host && supported.has("open")
            ? (url: string) => void host.onAction("evidence", { type: "open", url })
            : undefined;
    const row = (assertion: HappyAgentMemoryAssertion, direction: "out" | "in") => (
        <AssertionRow
            assertion={assertion}
            direction={direction}
            index={index}
            key={assertion.id}
            onEntitySelect={props.onEntitySelect}
            onLinkOpen={linkOpen}
        />
    );
    return (
        <aside
            aria-label={happyAgentMemoryEntityLabel(entity, index)}
            className="happy-agent-memory-panel"
            data-happy-desktop-ui="happy-agent-memory-panel"
        >
            <Box className="happy-agent-memory-panel__header">
                <IconTile icon={kind.icon} size="medium" tone={kind.tone} />
                <Box className="happy-agent-memory-panel__heading">
                    <span className="happy-agent-memory-panel__name">
                        {happyAgentMemoryEntityLabel(entity, index)}
                    </span>
                    <span className="happy-agent-memory-panel__kind">{kind.singular}</span>
                </Box>
                <button
                    aria-label="Close"
                    className="happy-agent-memory-panel__close"
                    onClick={props.onClose}
                    type="button"
                >
                    <Icon name="close" size={16} />
                </button>
            </Box>
            <ScrollArea
                className="happy-agent-memory-panel__body"
                viewportClassName="happy-agent-memory-panel__viewport"
            >
                <Box className="happy-agent-memory-panel__content">
                    {entity.types.length > 0 || entity.disabled ? (
                        <Box className="happy-agent-memory-panel__types">
                            {entity.disabled ? (
                                <span className="happy-agent-memory-panel__type" data-disabled="">
                                    Disabled
                                </span>
                            ) : null}
                            {entity.types.map((type) => (
                                <span className="happy-agent-memory-panel__type" key={type}>
                                    {type}
                                </span>
                            ))}
                        </Box>
                    ) : null}
                    {definition ? (
                        <Box className="happy-agent-memory-panel__definition">
                            {definition.description ? (
                                <p className="happy-agent-memory-panel__description">
                                    {definition.description}
                                </p>
                            ) : null}
                            <Box className="happy-agent-memory-panel__types">
                                <span className="happy-agent-memory-panel__type">
                                    {VALUE_TYPE_TEXT[definition.valueType]}
                                </span>
                                <span className="happy-agent-memory-panel__type">
                                    {definition.cardinality === "many"
                                        ? "Many values"
                                        : "One value"}
                                </span>
                                {definition.builtIn ? (
                                    <span className="happy-agent-memory-panel__type">Built in</span>
                                ) : null}
                            </Box>
                        </Box>
                    ) : null}
                    {document ? (
                        <Box className="happy-agent-memory-panel__ui">
                            <GenUiRenderView
                                actionsSupported={supported}
                                document={document}
                                fileUrl={noFile}
                                onAction={(key, action) => {
                                    if (!supported.has(action.type)) return;
                                    if (action.type === "open" && !genUiMessageLinkSafe(action.url))
                                        return;
                                    return host?.onAction(key, action);
                                }}
                                still={props.still}
                            />
                        </Box>
                    ) : props.loading ? (
                        <Box className="happy-agent-memory-panel__pending">
                            <Spinner size={14} />
                            <span>Reading fields…</span>
                        </Box>
                    ) : null}
                    {props.error ? (
                        <p className="happy-agent-memory-panel__note">
                            Its history could not be read: {props.error} What still holds is shown.
                        </p>
                    ) : null}
                    <Section count={fields.length} title="Fields">
                        {fields.map((assertion) => row(assertion, "out"))}
                    </Section>
                    <Section count={outgoing.length} title="Links out">
                        {outgoing.map((assertion) => row(assertion, "out"))}
                    </Section>
                    <Section count={incoming.length} title="Links in">
                        {ordered(incoming).map((assertion) => row(assertion, "in"))}
                    </Section>
                    <p className="happy-agent-memory-panel__id">{entity.id}</p>
                </Box>
            </ScrollArea>
        </aside>
    );
}

function Section(props: {
    readonly title: string;
    readonly count: number;
    readonly children: ReactNode;
}) {
    if (props.count === 0) return null;
    return (
        <section className="happy-agent-memory-panel__section">
            <h3 className="happy-agent-memory-panel__section-title">
                {props.title}
                <span className="happy-agent-memory-panel__section-count">{props.count}</span>
            </h3>
            <Box className="happy-agent-memory-panel__rows">{props.children}</Box>
        </section>
    );
}

/** One assertion: what it states, then who recorded it, when, and on what evidence. */
function AssertionRow(props: {
    readonly assertion: HappyAgentMemoryAssertion;
    /** `in` reads from the other entity toward this one. */
    readonly direction: "out" | "in";
    readonly index: HappyAgentMemoryIndex;
    readonly onEntitySelect: (entityId: string) => void;
    readonly onLinkOpen: ((url: string) => void) | undefined;
}) {
    const { assertion, index } = props;
    const predicate: HappyAgentMemoryPredicate | undefined = index.predicates.get(
        assertion.predicateId,
    );
    const value = assertion.value;
    const otherId =
        props.direction === "in"
            ? assertion.subjectId
            : value.kind === "entity"
              ? value.entityId
              : undefined;
    const evidence = assertion.evidence;
    const evidenceLink =
        evidence !== null && props.onLinkOpen && genUiMessageLinkSafe(evidence)
            ? props.onLinkOpen
            : undefined;
    return (
        <Box
            className="happy-agent-memory-panel__row"
            data-retracted={assertion.retractedAt === null ? undefined : ""}
        >
            <Box className="happy-agent-memory-panel__statement">
                <span className="happy-agent-memory-panel__predicate">
                    {predicate?.name ?? "Unknown field"}
                </span>
                {otherId !== undefined ? (
                    <EntityLink
                        direction={props.direction}
                        entityId={otherId}
                        index={index}
                        onEntitySelect={props.onEntitySelect}
                    />
                ) : value.kind === "json" ? (
                    <pre className="happy-agent-memory-panel__json">{value.json}</pre>
                ) : (
                    <span className="happy-agent-memory-panel__value">
                        {value.kind === "text"
                            ? value.text
                            : value.kind === "number"
                              ? String(value.number)
                              : value.kind === "boolean"
                                ? value.boolean
                                    ? "Yes"
                                    : "No"
                                : value.kind === "timestamp"
                                  ? RECORDED_AT.format(new Date(value.at))
                                  : ""}
                    </span>
                )}
            </Box>
            <Box className="happy-agent-memory-panel__provenance">
                <span>
                    <SourceName
                        index={index}
                        onEntitySelect={props.onEntitySelect}
                        source={assertion.source}
                    />
                    {" · "}
                    {RECORDED_AT.format(new Date(assertion.assertedAt))}
                    {assertion.retractedAt === null
                        ? null
                        : ` · retracted ${RECORDED_AT.format(new Date(assertion.retractedAt))}`}
                </span>
                {evidence === null ? null : evidenceLink ? (
                    <button
                        className="happy-agent-memory-panel__evidence happy-agent-memory-panel__link"
                        onClick={() => evidenceLink(evidence)}
                        type="button"
                    >
                        {evidence}
                    </button>
                ) : (
                    <span className="happy-agent-memory-panel__evidence">{evidence}</span>
                )}
            </Box>
        </Box>
    );
}

/** Another entity, named and selectable; one the graph does not hold is named by its ID. */
function EntityLink(props: {
    readonly entityId: string;
    readonly direction: "out" | "in";
    readonly index: HappyAgentMemoryIndex;
    readonly onEntitySelect: (entityId: string) => void;
}) {
    const entity = props.index.entities.get(props.entityId);
    if (!entity)
        return (
            <span className="happy-agent-memory-panel__value" data-missing="">
                {props.entityId}
            </span>
        );
    const kind = happyAgentMemoryKindOf(entity.kind);
    return (
        <button
            className="happy-agent-memory-panel__entity"
            data-dimmed={entity.disabled ? "" : undefined}
            onClick={() => props.onEntitySelect(entity.id)}
            type="button"
        >
            <Icon name={props.direction === "in" ? "arrow-left" : "arrow-right"} size={12} />
            <IconTile icon={kind.icon} size="small" tone={kind.tone} />
            <span className="happy-agent-memory-panel__entity-name">
                {happyAgentMemoryEntityLabel(entity, props.index)}
            </span>
        </button>
    );
}

/** Who recorded an assertion, by name where the graph holds them. */
function SourceName(props: {
    readonly source: HappyAgentMemorySource;
    readonly index: HappyAgentMemoryIndex;
    readonly onEntitySelect: (entityId: string) => void;
}) {
    const { source, index } = props;
    if (source.kind === "system") return "System";
    const entity =
        source.id === null
            ? undefined
            : (index.entities.get(source.id) ??
              index.reflected.get(`${source.kind === "agent" ? "session" : "user"}\n${source.id}`));
    if (entity)
        return (
            <button
                className="happy-agent-memory-panel__link"
                onClick={() => props.onEntitySelect(entity.id)}
                type="button"
            >
                {happyAgentMemoryEntityLabel(entity, index)}
            </button>
        );
    return source.kind === "agent" ? "An agent" : source.kind === "user" ? "A person" : "Unknown";
}
