import { compareText, formatDate, formatNumber, t } from "happy-desktop-i18n";
import type {
    HappyAgentMemoryAssertion,
    HappyAgentMemoryClass,
    HappyAgentMemoryEntity,
    HappyAgentMemoryEntityId,
    HappyAgentMemoryGraph,
    HappyAgentMemoryPredicate,
    HappyAgentMemoryPredicateId,
    HappyAgentMemoryValue,
} from "happy-desktop-state";

/** The predicate that makes an entity a record of a class; drawn as colour, never as a link. */
export const MEMORY_CLASS_PREDICATE = "core:class" as HappyAgentMemoryPredicateId;
/** The predicate that names an entity; its name column, never a field column. */
export const MEMORY_NAME_PREDICATE = "core:name" as HappyAgentMemoryPredicateId;

/**
 * The hues classes wear, from the tile roles both appearances declare, in the
 * order they are handed out. Red comes last: it reads as an error.
 */
export const MEMORY_TONES = [
    "blue",
    "orange",
    "green",
    "purple",
    "teal",
    "pink",
    "indigo",
    "amber",
    "red",
] as const;
export type MemoryTone = (typeof MEMORY_TONES)[number] | "gray";

/** A stable string hash (FNV-1a), for hues and angles that never change for one ID. */
export function memoryHash(text: string): number {
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index += 1) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

/**
 * Each class's hue. A class asks for the hue its ID hashes to and takes the
 * next free one when another class has it, so the classes shown together
 * wear distinct hues while there are hues to go round, and a class keeps its
 * hue as long as the classes before it (by ID) do.
 */
export function memoryClassTones(
    classIds: Iterable<HappyAgentMemoryEntityId>,
): ReadonlyMap<HappyAgentMemoryEntityId, MemoryTone> {
    const tones = new Map<HappyAgentMemoryEntityId, MemoryTone>();
    const taken = new Set<MemoryTone>();
    for (const classId of [...new Set(classIds)].sort()) {
        if (taken.size === MEMORY_TONES.length) taken.clear();
        let at = memoryHash(classId) % MEMORY_TONES.length;
        while (taken.has(MEMORY_TONES[at] ?? "gray")) at = (at + 1) % MEMORY_TONES.length;
        const tone = MEMORY_TONES[at] ?? "gray";
        taken.add(tone);
        tones.set(classId, tone);
    }
    return tones;
}

/** What an entity is called: its name, else what it mirrors, else its ID. */
export function memoryEntityLabel(entity: HappyAgentMemoryEntity | undefined, id: string): string {
    if (!entity) return id;
    return entity.name ?? entity.baseId ?? entity.id;
}

/**
 * What a field is called: its hint's label, else the predicate's name without
 * its namespace, read as words (`crm/billing_contact` is "Billing contact").
 */
export function memoryPredicateLabel(
    predicate: Pick<HappyAgentMemoryPredicate, "name" | "label"> | undefined,
    id: string,
): string {
    if (predicate?.label) return predicate.label;
    const name = predicate?.name ?? id;
    const bare = name.slice(Math.max(name.lastIndexOf("/"), name.lastIndexOf(":")) + 1);
    const words = bare.replace(/[_-]+/gu, " ").trim();
    return words === "" ? name : words.charAt(0).toUpperCase() + words.slice(1);
}

/** One value as one line of text; a link reads as the linked entity's name. */
export function memoryValueText(
    value: HappyAgentMemoryValue,
    entityName: (id: HappyAgentMemoryEntityId) => string,
): string {
    switch (value.kind) {
        case "text":
            return value.text;
        case "number":
            return formatNumber(value.number);
        case "boolean":
            return value.boolean ? t().surfaces.memory.yes : t().surfaces.memory.no;
        case "timestamp":
            return formatDate(value.at, { dateStyle: "medium" });
        case "json":
            return value.json.replace(/\s+/gu, " ");
        case "entity":
            return entityName(value.entityId);
    }
}

/** A class as the page lists it, with how many records it has here. */
export interface MemoryClassEntry {
    readonly id: HappyAgentMemoryEntityId;
    readonly name: string;
    readonly description: string;
    readonly count: number;
    readonly tone: MemoryTone;
    readonly definition: HappyAgentMemoryClass;
}

/** A link between two records, as the graph draws it. */
export interface MemoryLink {
    readonly id: string;
    readonly from: HappyAgentMemoryEntityId;
    readonly to: HappyAgentMemoryEntityId;
    readonly predicateId: HappyAgentMemoryPredicateId;
    readonly label: string;
}

/**
 * The graph read for people: its records (every entity but the definitions'
 * own), the classes that have any, its links between records, and every
 * live value of every record by field.
 */
export interface MemoryModel {
    readonly records: readonly HappyAgentMemoryEntity[];
    readonly classes: readonly MemoryClassEntry[];
    readonly links: readonly MemoryLink[];
    /** Each record's live values, by predicate, in the order asserted. */
    readonly values: ReadonlyMap<
        HappyAgentMemoryEntityId,
        ReadonlyMap<HappyAgentMemoryPredicateId, readonly HappyAgentMemoryAssertion[]>
    >;
    readonly entities: HappyAgentMemoryGraph["entities"];
    readonly predicates: HappyAgentMemoryGraph["predicates"];
    /** The hue of an entity: its first class's, grey for none. */
    readonly toneOf: (id: HappyAgentMemoryEntityId) => MemoryTone;
    /** The hue of a class. */
    readonly classTone: (classId: HappyAgentMemoryEntityId | null) => MemoryTone;
}

const isRecord = (entity: HappyAgentMemoryEntity) =>
    entity.baseType !== "class" && entity.baseType !== "predicate";

export function memoryModelOf(graph: HappyAgentMemoryGraph): MemoryModel {
    const records = [...graph.entities.values()].filter(isRecord);
    const recordIds = new Set(records.map((entity) => entity.id));
    const counts = new Map<HappyAgentMemoryEntityId, number>();
    for (const record of records)
        for (const classId of record.classIds) counts.set(classId, (counts.get(classId) ?? 0) + 1);
    const tones = memoryClassTones(counts.keys());
    const classTone = (classId: HappyAgentMemoryEntityId | null): MemoryTone =>
        (classId === null ? undefined : tones.get(classId)) ?? "gray";
    const classes = [...graph.classes.values()]
        .filter((definition) => (counts.get(definition.id) ?? 0) > 0)
        .map(
            (definition): MemoryClassEntry => ({
                id: definition.id,
                name: definition.name,
                description: definition.description,
                count: counts.get(definition.id) ?? 0,
                tone: classTone(definition.id),
                definition,
            }),
        )
        .sort((left, right) => right.count - left.count || compareText(left.name, right.name));
    const values = new Map<
        HappyAgentMemoryEntityId,
        Map<HappyAgentMemoryPredicateId, HappyAgentMemoryAssertion[]>
    >();
    const links: MemoryLink[] = [];
    for (const assertion of graph.assertions) {
        const subject = assertion.subjectId as HappyAgentMemoryEntityId;
        if (!recordIds.has(subject) || assertion.predicateId === MEMORY_CLASS_PREDICATE) continue;
        let fields = values.get(subject);
        if (!fields) {
            fields = new Map();
            values.set(subject, fields);
        }
        const list = fields.get(assertion.predicateId);
        if (list) list.push(assertion);
        else fields.set(assertion.predicateId, [assertion]);
        if (assertion.value.kind === "entity" && recordIds.has(assertion.value.entityId))
            links.push({
                id: assertion.id,
                from: subject,
                to: assertion.value.entityId,
                predicateId: assertion.predicateId,
                label: memoryPredicateLabel(
                    graph.predicates.get(assertion.predicateId),
                    assertion.predicateId,
                ),
            });
    }
    return {
        records,
        classes,
        links,
        values,
        entities: graph.entities,
        predicates: graph.predicates,
        toneOf: (id) => classTone(graph.entities.get(id)?.classIds[0] ?? null),
        classTone,
    };
}

/**
 * Whether a record matches what the reader typed: its name, its ID, a class
 * it is of, or any of its text values, ignoring case. Empty matches all.
 */
export function memoryRecordMatches(
    model: MemoryModel,
    record: HappyAgentMemoryEntity,
    query: string,
): boolean {
    const needle = query.trim().toLocaleLowerCase();
    if (needle === "") return true;
    const has = (text: string | null) => text !== null && text.toLocaleLowerCase().includes(needle);
    if (has(record.name) || has(record.id) || record.types.some(has)) return true;
    for (const list of model.values.get(record.id)?.values() ?? [])
        for (const assertion of list)
            if (assertion.value.kind === "text" && has(assertion.value.text)) return true;
    return false;
}

/** One column of a class's table: a field the class declares, or one its records hold besides. */
export interface MemoryColumn {
    readonly predicateId: HappyAgentMemoryPredicateId;
    readonly label: string;
    readonly kind: HappyAgentMemoryValue["kind"];
    readonly required: boolean;
    /** Declared by the class; one that is not is a field its records were given anyway. */
    readonly declared: boolean;
    readonly description: string;
}

/**
 * The columns of a class's table: the fields it declares, in their order, then
 * any other field its records hold, most used first. Its name and its class
 * are never columns: the name leads every row.
 */
export function memoryColumnsOf(
    model: MemoryModel,
    definition: HappyAgentMemoryClass | null,
    records: readonly HappyAgentMemoryEntity[],
): readonly MemoryColumn[] {
    const skip = new Set<string>([MEMORY_NAME_PREDICATE, MEMORY_CLASS_PREDICATE]);
    const columns: MemoryColumn[] = [];
    for (const field of definition?.fields ?? []) {
        if (skip.has(field.predicateId)) continue;
        skip.add(field.predicateId);
        columns.push({
            predicateId: field.predicateId,
            label: memoryPredicateLabel(model.predicates.get(field.predicateId), field.name),
            kind: field.valueType === "timestamp" ? "timestamp" : valueKind(field.valueType),
            required: field.required,
            declared: true,
            description: field.description,
        });
    }
    const used = new Map<HappyAgentMemoryPredicateId, number>();
    for (const record of records)
        for (const predicateId of model.values.get(record.id)?.keys() ?? [])
            if (!skip.has(predicateId)) used.set(predicateId, (used.get(predicateId) ?? 0) + 1);
    const extra = [...used].sort(
        ([leftId, left], [rightId, right]) => right - left || compareText(leftId, rightId),
    );
    for (const [predicateId] of extra) {
        const predicate = model.predicates.get(predicateId);
        columns.push({
            predicateId,
            label: memoryPredicateLabel(predicate, predicateId),
            kind: valueKind(predicate?.valueType ?? "text"),
            required: false,
            declared: false,
            description: predicate?.description ?? "",
        });
    }
    return columns;
}

function valueKind(type: HappyAgentMemoryPredicate["valueType"]): HappyAgentMemoryValue["kind"] {
    return type;
}

/** When a time was, for a table cell: the date alone. */
export function memoryDateText(at: number): string {
    return at > 0 ? formatDate(at, { dateStyle: "medium" }) : "—";
}

/** When something was said, for history: date and time. */
export function memoryDateTimeText(at: number): string {
    return formatDate(at, { dateStyle: "medium", timeStyle: "short" });
}
