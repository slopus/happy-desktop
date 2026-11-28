import type {
    HappyAgentMemoryAssertion,
    HappyAgentMemoryEntity,
    HappyAgentMemoryEntityKind,
    HappyAgentMemoryPredicate,
} from "happy-desktop-state";
import type { IconName } from "../../Icon";
import type { IconTileTone } from "../../IconTile";
import type { MemoryGraphEdge, MemoryGraphNode } from "../../memoryGraph/MemoryGraphCanvas";

/** How one kind of entity is named and drawn, on the canvas, in the legend and in the panel. */
export interface HappyAgentMemoryKind {
    readonly kind: HappyAgentMemoryEntityKind;
    /** The legend's word for all of them. */
    readonly plural: string;
    readonly singular: string;
    readonly icon: IconName;
    readonly tone: IconTileTone;
}

/**
 * Every kind, in legend order. A kind's place here is also its region on the
 * canvas, so the list is closed and never reordered by what a graph holds.
 */
export const HAPPY_AGENT_MEMORY_KINDS: readonly HappyAgentMemoryKind[] = [
    { kind: "session", plural: "Sessions", singular: "Session", icon: "chat", tone: "blue" },
    { kind: "user", plural: "People", singular: "Person", icon: "users", tone: "orange" },
    {
        kind: "computer",
        plural: "Computers",
        singular: "Computer",
        icon: "terminal",
        tone: "green",
    },
    {
        kind: "repository",
        plural: "Repositories",
        singular: "Repository",
        icon: "repository",
        tone: "purple",
    },
    {
        kind: "agent",
        plural: "Made by agents",
        singular: "Made by an agent",
        icon: "spark",
        tone: "teal",
    },
    { kind: "other", plural: "Other", singular: "Other object", icon: "package", tone: "gray" },
    {
        kind: "predicate",
        plural: "Field definitions",
        singular: "Field definition",
        icon: "braces",
        tone: "indigo",
    },
];

export function happyAgentMemoryKindOf(kind: HappyAgentMemoryEntityKind): HappyAgentMemoryKind {
    return (
        HAPPY_AGENT_MEMORY_KINDS.find((each) => each.kind === kind) ?? HAPPY_AGENT_MEMORY_KINDS[5]!
    );
}

/** The graph by ID, for naming what an assertion points at. */
export interface HappyAgentMemoryIndex {
    /**
     * Every entity the graph lists, and one for each field definition: a
     * predicate's ID is also an entity's, which the graph does not list.
     */
    readonly entities: ReadonlyMap<string, HappyAgentMemoryEntity>;
    readonly predicates: ReadonlyMap<string, HappyAgentMemoryPredicate>;
    /** Reflected entities by `kind`, a newline, and the reflected object's own ID. */
    readonly reflected: ReadonlyMap<string, HappyAgentMemoryEntity>;
}

export function happyAgentMemoryIndex(
    entities: readonly HappyAgentMemoryEntity[],
    predicates: readonly HappyAgentMemoryPredicate[],
): HappyAgentMemoryIndex {
    const reflected = new Map<string, HappyAgentMemoryEntity>();
    for (const entity of entities)
        if (entity.baseId !== null) reflected.set(`${entity.kind}\n${entity.baseId}`, entity);
    const byId = new Map(entities.map((entity) => [entity.id, entity]));
    for (const predicate of predicates)
        if (!byId.has(predicate.id))
            byId.set(predicate.id, {
                id: predicate.id,
                kind: "predicate",
                baseId: null,
                types: [],
                name: predicate.name,
                createdAt: 0,
                updatedAt: 0,
                disabled: false,
            });
    return {
        entities: byId,
        predicates: new Map(predicates.map((predicate) => [predicate.id, predicate])),
        reflected,
    };
}

/** An entity's name; a field definition without one is named by its predicate. */
export function happyAgentMemoryEntityLabel(
    entity: HappyAgentMemoryEntity,
    index: HappyAgentMemoryIndex,
): string {
    return (
        entity.name ??
        (entity.kind === "predicate" ? index.predicates.get(entity.id)?.name : undefined) ??
        `Unnamed ${happyAgentMemoryKindOf(entity.kind).singular.toLowerCase()}`
    );
}

/** The link the system records from an entity to the session that created it. */
const ORIGIN = "core/origin";
/** The one built-in field that is something learned rather than something reflected. */
const NOTE = "core/note";

export interface HappyAgentMemoryFilters {
    /** Kinds the legend has switched off. */
    readonly hiddenKinds: ReadonlySet<HappyAgentMemoryEntityKind>;
    /** Field definitions join the canvas only when asked for. */
    readonly predicatesShown: boolean;
    readonly disabledShown: boolean;
    readonly originShown: boolean;
}

export interface HappyAgentMemoryProjection {
    readonly nodes: readonly MemoryGraphNode[];
    readonly edges: readonly MemoryGraphEdge[];
    /** How many entities of each kind the graph holds, hidden or not. */
    readonly counts: ReadonlyMap<HappyAgentMemoryEntityKind, number>;
    readonly disabledCount: number;
    readonly originCount: number;
}

/**
 * The canvas's nodes and edges for a graph. Every entity is a node; every live
 * assertion whose value is an entity is an edge named by its predicate; a
 * literal an agent or a person added only adds to its entity's count. A kind or the disabled entities
 * switched off stay in the layout, hidden, so switching them back moves
 * nothing. Field definitions are the exception: there is one per predicate
 * and nothing links to them, so they join the layout only while shown.
 */
export function happyAgentMemoryProject(
    assertions: readonly HappyAgentMemoryAssertion[],
    index: HappyAgentMemoryIndex,
    filters: HappyAgentMemoryFilters,
): HappyAgentMemoryProjection {
    const counts = new Map<HappyAgentMemoryEntityKind, number>();
    const fields = new Map<string, number>();
    let disabledCount = 0;
    for (const assertion of assertions) {
        if (assertion.value.kind === "entity") continue;
        // A node counts what agents and people added to it. Its reflected
        // fields are on every node of its kind and would only repeat a figure.
        const predicate = index.predicates.get(assertion.predicateId);
        if (predicate?.builtIn && predicate.name !== NOTE) continue;
        fields.set(assertion.subjectId, (fields.get(assertion.subjectId) ?? 0) + 1);
    }
    const laidOut = new Set<string>();
    const nodes: MemoryGraphNode[] = [];
    for (const entity of index.entities.values()) {
        counts.set(entity.kind, (counts.get(entity.kind) ?? 0) + 1);
        if (entity.kind === "predicate" && !filters.predicatesShown) continue;
        if (entity.disabled) disabledCount += 1;
        const kind = happyAgentMemoryKindOf(entity.kind);
        laidOut.add(entity.id);
        nodes.push({
            id: entity.id,
            label: happyAgentMemoryEntityLabel(entity, index),
            icon: kind.icon,
            tone: kind.tone,
            region: HAPPY_AGENT_MEMORY_KINDS.indexOf(kind),
            dimmed: entity.disabled,
            count: fields.get(entity.id) ?? 0,
            hidden:
                filters.hiddenKinds.has(entity.kind) || (entity.disabled && !filters.disabledShown),
        });
    }
    const edges: MemoryGraphEdge[] = [];
    let originCount = 0;
    for (const assertion of assertions) {
        const value = assertion.value;
        if (value.kind !== "entity") continue;
        if (!laidOut.has(assertion.subjectId) || !laidOut.has(value.entityId)) continue;
        const name = index.predicates.get(assertion.predicateId)?.name ?? "link";
        const quiet = name === ORIGIN;
        if (quiet) originCount += 1;
        edges.push({
            id: assertion.id,
            sourceId: assertion.subjectId,
            targetId: value.entityId,
            label: name,
            quiet,
            hidden: quiet && !filters.originShown,
        });
    }
    return { nodes, edges, counts, disabledCount, originCount };
}
