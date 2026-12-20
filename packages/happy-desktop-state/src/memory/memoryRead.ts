import { happyAgentGenUiRenderRead } from "../activities/activityRead.js";
import type {
    HappyAgentMemoryAssertion,
    HappyAgentMemoryAssertionId,
    HappyAgentMemoryBaseType,
    HappyAgentMemoryCardinality,
    HappyAgentMemoryClass,
    HappyAgentMemoryClassField,
    HappyAgentMemoryEntity,
    HappyAgentMemoryEntityId,
    HappyAgentMemoryEntityView,
    HappyAgentMemoryGraph,
    HappyAgentMemoryPredicate,
    HappyAgentMemoryPredicateId,
    HappyAgentMemorySource,
    HappyAgentMemoryValue,
    HappyAgentMemoryValueType,
} from "./memoryTypes.js";

/*
 * Memory (happy-cluster `/v0/memory`, read-only for people). The published
 * `happy-desktop-client` names neither its routes nor `memory.changed`, so
 * this file is the one place their wire shape is read. Everything past it is
 * the typed graph and entity view of `memoryTypes.ts`.
 */

/** The SSE event about memory. A hint naming IDs only: what it names is read again. */
export const HAPPY_AGENT_MEMORY_EVENT = "memory.changed" as const;

export const MEMORY_GRAPH_PATH = "v0/memory/graph";

export function memoryEntityPath(id: HappyAgentMemoryEntityId): string {
    return `v0/memory/entities/${encodeURIComponent(id)}`;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);
const textOrNull = (value: unknown): string | null =>
    isString(value) && value !== "" ? value : null;
const listOf = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

const BASE_TYPES: readonly HappyAgentMemoryBaseType[] = [
    "session",
    "user",
    "computer",
    "repository",
    "predicate",
    "class",
];
const VALUE_TYPES: readonly HappyAgentMemoryValueType[] = [
    "text",
    "number",
    "boolean",
    "timestamp",
    "json",
    "entity",
];

function baseTypeRead(value: unknown): HappyAgentMemoryBaseType | null {
    return BASE_TYPES.find((type) => type === value) ?? null;
}

function valueTypeRead(value: unknown): HappyAgentMemoryValueType | undefined {
    return VALUE_TYPES.find((type) => type === value);
}

function cardinalityRead(value: unknown): HappyAgentMemoryCardinality | undefined {
    return value === "one" || value === "many" ? value : undefined;
}

/** An entity ID, or undefined when the value is not one. */
export function happyAgentMemoryEntityIdRead(value: unknown): HappyAgentMemoryEntityId | undefined {
    return isString(value) && value.length > 0 && value.length <= 512
        ? (value as HappyAgentMemoryEntityId)
        : undefined;
}

function predicateIdRead(value: unknown): HappyAgentMemoryPredicateId | undefined {
    return isString(value) && value.length > 0 ? (value as HappyAgentMemoryPredicateId) : undefined;
}

function entityRead(value: unknown): HappyAgentMemoryEntity | undefined {
    const entity = recordOf(value);
    const id = happyAgentMemoryEntityIdRead(entity?.id);
    if (!entity || !id) return undefined;
    const classIds = listOf(entity.classes).flatMap((item) => {
        const classId = happyAgentMemoryEntityIdRead(item);
        return classId ? [classId] : [];
    });
    const types = listOf(entity.types).filter(isString);
    return {
        id,
        baseType: baseTypeRead(entity.baseType),
        baseId: textOrNull(entity.baseId),
        // The two lists run in step; a malformed one is read as no classes.
        classIds: classIds.length === types.length ? classIds : [],
        types: classIds.length === types.length ? types : [],
        name: textOrNull(entity.name),
        createdAt: isNumber(entity.createdAt) ? entity.createdAt : 0,
        updatedAt: isNumber(entity.updatedAt) ? entity.updatedAt : 0,
        disabled: entity.disabled === true,
    };
}

function classFieldRead(value: unknown): HappyAgentMemoryClassField | undefined {
    const field = recordOf(value);
    const predicateId = predicateIdRead(field?.predicateId);
    const valueType = valueTypeRead(field?.valueType);
    const cardinality = cardinalityRead(field?.cardinality);
    if (!field || !predicateId || !valueType || !cardinality || !isString(field.name))
        return undefined;
    return {
        predicateId,
        name: field.name,
        valueType,
        cardinality,
        required: field.required === true,
        description: isString(field.description) ? field.description : "",
    };
}

function classFieldsRead(value: unknown): readonly HappyAgentMemoryClassField[] {
    return listOf(value).flatMap((item) => classFieldRead(item) ?? []);
}

function classRead(value: unknown): HappyAgentMemoryClass | undefined {
    const definition = recordOf(value);
    const id = happyAgentMemoryEntityIdRead(definition?.id);
    if (!definition || !id || !isString(definition.name)) return undefined;
    return {
        id,
        name: definition.name,
        description: isString(definition.description) ? definition.description : "",
        fields: classFieldsRead(definition.fields),
        builtIn: definition.builtIn === true,
        disabled: definition.disabled === true,
    };
}

function predicateRead(value: unknown): HappyAgentMemoryPredicate | undefined {
    const predicate = recordOf(value);
    const id = predicateIdRead(predicate?.id);
    const valueType = valueTypeRead(predicate?.valueType);
    const cardinality = cardinalityRead(predicate?.cardinality);
    if (!predicate || !id || !valueType || !cardinality || !isString(predicate.name))
        return undefined;
    return {
        id,
        name: predicate.name,
        valueType,
        cardinality,
        description: isString(predicate.description) ? predicate.description : "",
        builtIn: predicate.builtIn === true,
        label: textOrNull(recordOf(predicate.ui)?.label),
        fields: classFieldsRead(predicate.fields),
    };
}

function sourceRead(value: unknown): HappyAgentMemorySource {
    const source = recordOf(value);
    const kind = source?.kind;
    return {
        kind: kind === "agent" || kind === "user" ? kind : "system",
        id: textOrNull(source?.id),
    };
}

/**
 * A literal as its predicate types it; undefined when the literal is not of
 * that type. A predicate this window was not told about is read by the
 * literal alone, as the server stored it.
 */
function valueRead(
    literal: unknown,
    valueType: HappyAgentMemoryValueType | undefined,
): HappyAgentMemoryValue | undefined {
    switch (valueType) {
        case "text":
            return isString(literal) ? { kind: "text", text: literal } : undefined;
        case "number":
            return isNumber(literal) ? { kind: "number", number: literal } : undefined;
        case "boolean":
            return typeof literal === "boolean" ? { kind: "boolean", boolean: literal } : undefined;
        case "timestamp":
            return isNumber(literal) ? { kind: "timestamp", at: literal } : undefined;
        case "json":
            return literal === undefined
                ? undefined
                : { kind: "json", json: JSON.stringify(literal, null, 2) };
        case "entity":
            return undefined;
        case undefined:
            if (isString(literal)) return { kind: "text", text: literal };
            if (isNumber(literal)) return { kind: "number", number: literal };
            if (typeof literal === "boolean") return { kind: "boolean", boolean: literal };
            return literal === undefined || literal === null
                ? undefined
                : { kind: "json", json: JSON.stringify(literal, null, 2) };
    }
}

function assertionRead(
    value: unknown,
    valueTypes: (id: HappyAgentMemoryPredicateId) => HappyAgentMemoryValueType | undefined,
): HappyAgentMemoryAssertion | undefined {
    const assertion = recordOf(value);
    const predicateId = predicateIdRead(assertion?.predicateId);
    if (
        !assertion ||
        !predicateId ||
        !isString(assertion.id) ||
        !isString(assertion.subjectId) ||
        !isNumber(assertion.assertedAt)
    )
        return undefined;
    const objectId = happyAgentMemoryEntityIdRead(assertion.objectId);
    const read: HappyAgentMemoryValue | undefined = objectId
        ? { kind: "entity", entityId: objectId }
        : valueRead(assertion.value, valueTypes(predicateId));
    if (!read) return undefined;
    return {
        id: assertion.id as HappyAgentMemoryAssertionId,
        subjectId: assertion.subjectId,
        predicateId,
        value: read,
        source: sourceRead(assertion.source),
        evidence: textOrNull(assertion.evidence),
        assertedAt: assertion.assertedAt,
        retractedAt: isNumber(assertion.retractedAt) ? assertion.retractedAt : null,
    };
}

function mapOf<K, T extends { readonly id: K }>(items: readonly T[]): ReadonlyMap<K, T> {
    const map = new Map<K, T>();
    for (const item of items) if (!map.has(item.id)) map.set(item.id, item);
    return map;
}

function predicatesRead(
    value: unknown,
): ReadonlyMap<HappyAgentMemoryPredicateId, HappyAgentMemoryPredicate> {
    return mapOf(listOf(value).flatMap((item) => predicateRead(item) ?? []));
}

function entitiesRead(
    value: unknown,
): ReadonlyMap<HappyAgentMemoryEntityId, HappyAgentMemoryEntity> {
    return mapOf(listOf(value).flatMap((item) => entityRead(item) ?? []));
}

function assertionsRead(
    value: unknown,
    predicates: ReadonlyMap<HappyAgentMemoryPredicateId, HappyAgentMemoryPredicate>,
): readonly HappyAgentMemoryAssertion[] {
    const valueTypes = (id: HappyAgentMemoryPredicateId) => predicates.get(id)?.valueType;
    return listOf(value).flatMap((item) => assertionRead(item, valueTypes) ?? []);
}

/** `GET /v0/memory/graph`, or undefined when the answer is not a graph. */
export function happyAgentMemoryGraphRead(value: unknown): HappyAgentMemoryGraph | undefined {
    const graph = recordOf(value);
    if (!graph || !Array.isArray(graph.entities)) return undefined;
    const predicates = predicatesRead(graph.predicates);
    return {
        entities: entitiesRead(graph.entities),
        classes: mapOf(listOf(graph.classes).flatMap((item) => classRead(item) ?? [])),
        predicates,
        assertions: assertionsRead(graph.assertions, predicates),
        linkFields: assertionsRead(graph.linkFields, predicates),
        truncated: graph.truncated === true,
    };
}

/** `GET /v0/memory/entities/:id`, or undefined when the answer is not an entity's page. */
export function happyAgentMemoryEntityViewRead(
    value: unknown,
): HappyAgentMemoryEntityView | undefined {
    const page = recordOf(value);
    const entity = entityRead(page?.entity);
    if (!page || !entity) return undefined;
    const predicates = predicatesRead(page.predicates);
    const definition = page.class === undefined ? undefined : classRead(page.class);
    return {
        entity,
        assertions: assertionsRead(page.assertions, predicates),
        incoming: assertionsRead(page.incoming, predicates),
        related: entitiesRead(page.related),
        predicates,
        linkFields: assertionsRead(page.linkFields, predicates),
        card: happyAgentGenUiRenderRead(page.ui) ?? null,
        definition: definition ?? null,
    };
}
