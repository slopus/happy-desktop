/*
 * Happy Cloud's memory graph as it arrives over the wire, read once into the
 * closed shapes the rest of the client uses. Reading is tolerant the way the
 * contract asks: an unknown field is ignored, an unknown enum value takes a
 * named stand-in, and one unreadable entity, predicate or assertion is left
 * out without losing the rest of the answer. Only an answer that is not a
 * graph at all is refused.
 */

/**
 * What an entity reflects: one of the team server's own objects, a predicate
 * definition, or nothing (`agent`, made by an agent). `other` is a reflected
 * object this client does not know yet. The graph lists no `predicate`
 * entities, only the definitions; one is read by its predicate's ID.
 */
export type HappyAgentMemoryEntityKind =
    | "session"
    | "user"
    | "computer"
    | "repository"
    | "predicate"
    | "agent"
    | "other";

export interface HappyAgentMemoryEntity {
    readonly id: string;
    readonly kind: HappyAgentMemoryEntityKind;
    /** The reflected object's own ID; `null` for an entity an agent made. */
    readonly baseId: string | null;
    /** Its current `core/type` values. */
    readonly types: readonly string[];
    /** Its current `core/name`; `null` while nothing has named it. */
    readonly name: string | null;
    readonly createdAt: number;
    /** Moves whenever any assertion about it changes. */
    readonly updatedAt: number;
    /** Its source object is gone, or an agent retired it. It keeps its ID, fields and links. */
    readonly disabled: boolean;
}

export type HappyAgentMemoryValueType =
    | "text"
    | "number"
    | "boolean"
    | "timestamp"
    | "json"
    | "entity";

export interface HappyAgentMemoryPredicate {
    /** Also the ID of the entity that stands for this definition. */
    readonly id: string;
    /** Namespaced: `core/name`, `crm/billing_contact`. */
    readonly name: string;
    /** A value type this client does not know reads as `json`. */
    readonly valueType: HappyAgentMemoryValueType;
    readonly cardinality: "one" | "many";
    readonly description: string;
    readonly builtIn: boolean;
}

/** Who recorded an assertion. `unknown` is a kind of source this client does not know yet. */
export interface HappyAgentMemorySource {
    readonly kind: "system" | "agent" | "user" | "unknown";
    readonly id: string | null;
}

/**
 * What an assertion states: a link to another entity, or a literal. `json`
 * carries any other value as its JSON text.
 */
export type HappyAgentMemoryValue =
    | { readonly kind: "entity"; readonly entityId: string }
    | { readonly kind: "text"; readonly text: string }
    | { readonly kind: "number"; readonly number: number }
    | { readonly kind: "boolean"; readonly boolean: boolean }
    | { readonly kind: "timestamp"; readonly at: number }
    | { readonly kind: "json"; readonly json: string };

export interface HappyAgentMemoryAssertion {
    readonly id: string;
    readonly subjectId: string;
    readonly predicateId: string;
    readonly value: HappyAgentMemoryValue;
    readonly source: HappyAgentMemorySource;
    /** Why it was recorded: free text, or a reference such as a message ID or a URL. */
    readonly evidence: string | null;
    readonly assertedAt: number;
    /** When it stopped holding; `null` while it does. */
    readonly retractedAt: number | null;
}

export interface HappyAgentMemoryGraph {
    /** The journal sequence number the graph was read at, as a decimal string. */
    readonly revision: string;
    readonly entities: readonly HappyAgentMemoryEntity[];
    readonly predicates: readonly HappyAgentMemoryPredicate[];
    /** Live assertions only. */
    readonly assertions: readonly HappyAgentMemoryAssertion[];
    /** The server left part of the graph out because it is too large to send whole. */
    readonly truncated: boolean;
}

export interface HappyAgentMemoryEntityDetail {
    readonly entity: HappyAgentMemoryEntity;
    /** Everything stated about the entity, retracted history included. */
    readonly assertions: readonly HappyAgentMemoryAssertion[];
    /** Links from other entities to this one. */
    readonly incoming: readonly HappyAgentMemoryAssertion[];
    /**
     * The server's Gen UI render document for the entity's fields, as JSON
     * text for the renderer to parse; `null` when it sent none.
     */
    readonly ui: string | null;
}

type Json = Readonly<Record<string, unknown>>;

function record(value: unknown): Json | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Json)
        : undefined;
}

function finite(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function items<T>(value: unknown, read: (item: unknown) => T | undefined): T[] {
    if (!Array.isArray(value)) return [];
    const kept: T[] = [];
    for (const item of value) {
        const one = read(item);
        if (one !== undefined) kept.push(one);
    }
    return kept;
}

const REFLECTED_KINDS: ReadonlySet<string> = new Set([
    "session",
    "user",
    "computer",
    "repository",
    "predicate",
]);

const VALUE_TYPES: ReadonlySet<string> = new Set([
    "text",
    "number",
    "boolean",
    "timestamp",
    "json",
    "entity",
]);

function entityRead(value: unknown): HappyAgentMemoryEntity | undefined {
    const source = record(value);
    if (!source || typeof source.id !== "string") return undefined;
    const baseType = source.baseType;
    const createdAt = finite(source.createdAt) ?? 0;
    return {
        id: source.id,
        kind:
            typeof baseType !== "string"
                ? "agent"
                : REFLECTED_KINDS.has(baseType)
                  ? (baseType as HappyAgentMemoryEntityKind)
                  : "other",
        baseId: typeof source.baseId === "string" ? source.baseId : null,
        types: items(source.types, (type) => (typeof type === "string" ? type : undefined)),
        name: typeof source.name === "string" && source.name.length > 0 ? source.name : null,
        createdAt,
        updatedAt: finite(source.updatedAt) ?? createdAt,
        disabled: source.disabled === true,
    };
}

function predicateRead(value: unknown): HappyAgentMemoryPredicate | undefined {
    const source = record(value);
    if (!source || typeof source.id !== "string" || typeof source.name !== "string")
        return undefined;
    return {
        id: source.id,
        name: source.name,
        valueType:
            typeof source.valueType === "string" && VALUE_TYPES.has(source.valueType)
                ? (source.valueType as HappyAgentMemoryValueType)
                : "json",
        cardinality: source.cardinality === "many" ? "many" : "one",
        description: typeof source.description === "string" ? source.description : "",
        builtIn: source.builtIn === true,
    };
}

function sourceRead(value: unknown): HappyAgentMemorySource {
    const source = record(value);
    const kind = source?.kind;
    return {
        kind: kind === "system" || kind === "agent" || kind === "user" ? kind : "unknown",
        id: typeof source?.id === "string" ? source.id : null,
    };
}

/**
 * The value an assertion carries. A link names its entity in `objectId`; a
 * literal's kind is its predicate's value type where that is known and the
 * value agrees with it, and its own JSON type otherwise.
 */
function valueRead(
    source: Json,
    valueTypes: ReadonlyMap<string, HappyAgentMemoryValueType>,
): HappyAgentMemoryValue | undefined {
    if (typeof source.objectId === "string") return { kind: "entity", entityId: source.objectId };
    const value = source.value;
    if (value === undefined) return undefined;
    const declared =
        typeof source.predicateId === "string" ? valueTypes.get(source.predicateId) : undefined;
    if (declared === "timestamp" && finite(value) !== undefined)
        return { kind: "timestamp", at: value as number };
    if (declared !== "json") {
        if (typeof value === "string") return { kind: "text", text: value };
        if (finite(value) !== undefined) return { kind: "number", number: value as number };
        if (typeof value === "boolean") return { kind: "boolean", boolean: value };
    }
    return { kind: "json", json: JSON.stringify(value, null, 2) ?? "null" };
}

function assertionRead(
    value: unknown,
    valueTypes: ReadonlyMap<string, HappyAgentMemoryValueType>,
): HappyAgentMemoryAssertion | undefined {
    const source = record(value);
    if (
        !source ||
        typeof source.id !== "string" ||
        typeof source.subjectId !== "string" ||
        typeof source.predicateId !== "string"
    )
        return undefined;
    const stated = valueRead(source, valueTypes);
    if (stated === undefined) return undefined;
    return {
        id: source.id,
        subjectId: source.subjectId,
        predicateId: source.predicateId,
        value: stated,
        source: sourceRead(source.source),
        evidence:
            typeof source.evidence === "string" && source.evidence.length > 0
                ? source.evidence
                : null,
        assertedAt: finite(source.assertedAt) ?? 0,
        retractedAt: finite(source.retractedAt) ?? null,
    };
}

function valueTypesOf(
    predicates: readonly HappyAgentMemoryPredicate[],
): ReadonlyMap<string, HappyAgentMemoryValueType> {
    return new Map(predicates.map((predicate) => [predicate.id, predicate.valueType]));
}

/** Reads `GET /v0/memory/graph`. Throws when the answer is not a graph. */
export function happyAgentMemoryGraphRead(answer: unknown): HappyAgentMemoryGraph {
    const source = record(answer);
    if (!source || !Array.isArray(source.entities) || !Array.isArray(source.assertions))
        throw new Error("Happy Cloud sent a memory graph this app cannot read.");
    const predicates = items(source.predicates, predicateRead);
    const valueTypes = valueTypesOf(predicates);
    return {
        revision: typeof source.revision === "string" ? source.revision : "",
        entities: items(source.entities, entityRead),
        predicates,
        assertions: items(source.assertions, (assertion) => assertionRead(assertion, valueTypes)),
        truncated: source.truncated === true,
    };
}

/**
 * Reads `GET /v0/memory/entities/:id`. The route sends no predicates, so
 * literal kinds come from the graph's, passed as `predicates`. Throws when the
 * answer names no entity.
 */
export function happyAgentMemoryEntityDetailRead(
    answer: unknown,
    predicates: readonly HappyAgentMemoryPredicate[],
): HappyAgentMemoryEntityDetail {
    const source = record(answer);
    const entity = entityRead(source?.entity);
    if (!source || !entity)
        throw new Error("Happy Cloud sent a memory entity this app cannot read.");
    const valueTypes = valueTypesOf(predicates);
    return {
        entity,
        assertions: items(source.assertions, (assertion) => assertionRead(assertion, valueTypes)),
        incoming: items(source.incoming, (assertion) => assertionRead(assertion, valueTypes)),
        ui: record(source.ui) ? JSON.stringify(source.ui) : null,
    };
}
