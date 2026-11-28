import { useMemo, useState } from "react";
import type {
    HappyAgentMemoryAssertion,
    HappyAgentMemoryEntity,
    HappyAgentMemoryEntityDetail,
    HappyAgentMemoryEntityKind,
    HappyAgentMemoryPredicate,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { EmptyState } from "../../EmptyState";
import type { GenUiMessageHost } from "../../genUi/GenUiMessage";
import { IconTile } from "../../IconTile";
import { MemoryGraphCanvas } from "../../memoryGraph/MemoryGraphCanvas";
import type { MemoryGraphLayout } from "../../memoryGraph/memoryGraphLayout";
import { Spinner } from "../../Spinner";
import { HappyAgentMemoryEntityPanel } from "./HappyAgentMemoryEntityPanel";
import {
    HAPPY_AGENT_MEMORY_KINDS,
    happyAgentMemoryIndex,
    happyAgentMemoryProject,
} from "./happyAgentMemoryGraph";

/** The entity opened beside the canvas, and what its own read has answered so far. */
export interface HappyAgentMemorySettingsSelection {
    readonly entityId: string;
    readonly loading: boolean;
    readonly detail?: HappyAgentMemoryEntityDetail;
    readonly error?: string;
}

export interface HappyAgentMemorySettingsProps {
    /** True until the server first answers. */
    readonly loading?: boolean;
    /** The server does not serve a memory graph. */
    readonly unserved?: boolean;
    /** Why the last read failed. A graph already read stays on screen. */
    readonly error?: string;
    /** The server cannot be reached right now; what is shown is the last graph read. */
    readonly unavailable?: string;
    readonly entities: readonly HappyAgentMemoryEntity[];
    readonly predicates: readonly HappyAgentMemoryPredicate[];
    /** Live assertions: fields, and the links the canvas draws. */
    readonly assertions: readonly HappyAgentMemoryAssertion[];
    /** The server left part of the graph out. */
    readonly truncated?: boolean;
    readonly selection?: HappyAgentMemorySettingsSelection;
    readonly onEntitySelect: (entityId: string) => void;
    readonly onEntitySelectionClear: () => void;
    /** Runs the copy and open actions of an entity's Gen UI document, and opens evidence links. */
    readonly host?: GenUiMessageHost;
    /** Keeps node positions across this page being left and opened again. */
    readonly layout?: MemoryGraphLayout;
    /** Holds the canvas on its settled frame, for fixtures and screenshots. */
    readonly still?: boolean;
}

const NO_KINDS: ReadonlySet<HappyAgentMemoryEntityKind> = new Set();

/**
 * Settings › Memory on Happy Cloud: the team's memory graph on a live canvas,
 * read-only. Every entity is a node, every link between two entities an edge;
 * opening a node shows its fields and where each one came from.
 */
export function HappyAgentMemorySettings(props: HappyAgentMemorySettingsProps) {
    const { entities, predicates, assertions } = props;
    const [hiddenKinds, setHiddenKinds] = useState(NO_KINDS);
    const [predicatesShown, setPredicatesShown] = useState(false);
    const [disabledShown, setDisabledShown] = useState(true);
    const [originShown, setOriginShown] = useState(true);
    // The canvas applies a graph as a difference whenever these arrays change
    // identity, so they change only when what they are derived from does.
    const index = useMemo(
        () => happyAgentMemoryIndex(entities, predicates),
        [entities, predicates],
    );
    const graph = useMemo(
        () =>
            happyAgentMemoryProject(assertions, index, {
                hiddenKinds,
                predicatesShown,
                disabledShown,
                originShown,
            }),
        [assertions, index, hiddenKinds, predicatesShown, disabledShown, originShown],
    );
    const selection = props.selection;
    const selected = selection ? index.entities.get(selection.entityId) : undefined;
    // A selected node the legend has hidden is not marked on the canvas.
    const selectedShown =
        selected && graph.nodes.some((node) => node.id === selected.id && !node.hidden);

    const kindToggle = (kind: HappyAgentMemoryEntityKind): void => {
        const next = new Set(hiddenKinds);
        if (next.has(kind)) next.delete(kind);
        else next.add(kind);
        setHiddenKinds(next);
    };

    if (props.unserved)
        return (
            <Box className="happy-agent-memory" data-happy-desktop-ui="happy-agent-memory">
                <Box className="happy-agent-memory__notice">
                    <Banner tone="neutral" title="Memory is not available here">
                        This server does not keep a memory graph yet.
                    </Banner>
                </Box>
            </Box>
        );

    return (
        <Box className="happy-agent-memory" data-happy-desktop-ui="happy-agent-memory">
            <Box className="happy-agent-memory__main">
                {props.unavailable || props.error || props.truncated ? (
                    <Box className="happy-agent-memory__notice">
                        {props.unavailable ? (
                            <Banner tone="neutral" title="Happy Cloud reconnecting">
                                {props.unavailable}
                            </Banner>
                        ) : props.error ? (
                            <Banner tone="danger" title="Memory unavailable">
                                {props.error}
                            </Banner>
                        ) : (
                            <Banner tone="neutral" title="Part of the graph is shown">
                                The graph is too large to show whole.
                            </Banner>
                        )}
                    </Box>
                ) : null}
                {props.loading ? (
                    <Box className="happy-agent-memory__blank">
                        <Box className="happy-agent-settings__pending">
                            <Spinner size={16} />
                            <span>Reading memory…</span>
                        </Box>
                    </Box>
                ) : entities.length === 0 ? (
                    <Box className="happy-agent-memory__blank">
                        {props.error ? null : (
                            <EmptyState
                                description="Sessions, people, computers and repositories appear here, with what agents learn about them."
                                icon="spark"
                                title="Nothing remembered yet"
                            />
                        )}
                    </Box>
                ) : (
                    <MemoryGraphCanvas
                        aria-label="Memory graph"
                        edges={graph.edges}
                        {...(props.layout ? { layout: props.layout } : {})}
                        nodes={graph.nodes}
                        onSelect={(id) =>
                            id === undefined
                                ? props.onEntitySelectionClear()
                                : props.onEntitySelect(id)
                        }
                        regionCount={HAPPY_AGENT_MEMORY_KINDS.length}
                        {...(selectedShown && selected ? { selectedId: selected.id } : {})}
                        still={props.still}
                    >
                        <Box
                            className="happy-agent-memory__legend"
                            data-happy-desktop-ui="happy-agent-memory-legend"
                            data-memory-graph-controls=""
                        >
                            {HAPPY_AGENT_MEMORY_KINDS.map((kind) => {
                                const count = graph.counts.get(kind.kind) ?? 0;
                                // A kind the graph holds none of has nothing to filter.
                                if (count === 0) return null;
                                const shown =
                                    kind.kind === "predicate"
                                        ? predicatesShown
                                        : !hiddenKinds.has(kind.kind);
                                return (
                                    <button
                                        aria-pressed={shown}
                                        className="happy-agent-memory__legend-item"
                                        key={kind.kind}
                                        onClick={() =>
                                            kind.kind === "predicate"
                                                ? setPredicatesShown(!predicatesShown)
                                                : kindToggle(kind.kind)
                                        }
                                        type="button"
                                    >
                                        <IconTile icon={kind.icon} size="small" tone={kind.tone} />
                                        <span className="happy-agent-memory__legend-label">
                                            {kind.plural}
                                        </span>
                                        <span className="happy-agent-memory__legend-count">
                                            {count}
                                        </span>
                                    </button>
                                );
                            })}
                            {graph.disabledCount > 0 ? (
                                <button
                                    aria-pressed={disabledShown}
                                    className="happy-agent-memory__legend-item"
                                    onClick={() => setDisabledShown(!disabledShown)}
                                    type="button"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="happy-agent-memory__legend-swatch"
                                        data-swatch="disabled"
                                    />
                                    <span className="happy-agent-memory__legend-label">
                                        Disabled
                                    </span>
                                    <span className="happy-agent-memory__legend-count">
                                        {graph.disabledCount}
                                    </span>
                                </button>
                            ) : null}
                            {graph.originCount > 0 ? (
                                <button
                                    aria-pressed={originShown}
                                    className="happy-agent-memory__legend-item"
                                    onClick={() => setOriginShown(!originShown)}
                                    type="button"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="happy-agent-memory__legend-swatch"
                                        data-swatch="origin"
                                    />
                                    <span className="happy-agent-memory__legend-label">
                                        Origin links
                                    </span>
                                    <span className="happy-agent-memory__legend-count">
                                        {graph.originCount}
                                    </span>
                                </button>
                            ) : null}
                        </Box>
                    </MemoryGraphCanvas>
                )}
            </Box>
            {selection && selected ? (
                <HappyAgentMemoryEntityPanel
                    assertions={assertions}
                    {...(selection.detail ? { detail: selection.detail } : {})}
                    entity={selected}
                    {...(selection.error ? { error: selection.error } : {})}
                    {...(props.host ? { host: props.host } : {})}
                    index={index}
                    // Another entity is another panel: it starts at its top.
                    key={selected.id}
                    loading={selection.loading}
                    onClose={props.onEntitySelectionClear}
                    onEntitySelect={props.onEntitySelect}
                    still={props.still}
                />
            ) : null}
        </Box>
    );
}
