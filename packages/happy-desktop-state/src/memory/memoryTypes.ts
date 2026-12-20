import type { ConversationGenUiDocument } from "../conversation/conversationEntry.js";
import type { UserError } from "../types.js";

declare const happyAgentMemoryEntityIdBrand: unique symbol;
declare const happyAgentMemoryPredicateIdBrand: unique symbol;
declare const happyAgentMemoryAssertionIdBrand: unique symbol;

/**
 * An entity's ID in the team's memory, such as `user:<id>` for a reflected
 * member or `class:person` for a class. A class's ID is an entity's ID too.
 */
export type HappyAgentMemoryEntityId = string & { readonly [happyAgentMemoryEntityIdBrand]: true };

/** A predicate's ID: what one field or link of an entity is, such as `core:name`. */
export type HappyAgentMemoryPredicateId = string & {
    readonly [happyAgentMemoryPredicateIdBrand]: true;
};

/** One assertion's ID; a link's fields name their link by it. */
export type HappyAgentMemoryAssertionId = string & {
    readonly [happyAgentMemoryAssertionIdBrand]: true;
};

/** What an entity mirrors: one of the reflected objects, or a definition. */
export type HappyAgentMemoryBaseType =
    | "session"
    | "user"
    | "computer"
    | "repository"
    | "predicate"
    | "class";

/** What a predicate's values are; `entity` makes its assertions links. */
export type HappyAgentMemoryValueType =
    | "text"
    | "number"
    | "boolean"
    | "timestamp"
    | "json"
    | "entity";

/** `one`: asserting another value retracts the one before. */
export type HappyAgentMemoryCardinality = "one" | "many";

/** An entity as memory names it: its name and its classes, not its fields. */
export interface HappyAgentMemoryEntity {
    readonly id: HappyAgentMemoryEntityId;
    /** What it mirrors; `null` for an entity agents made. */
    readonly baseType: HappyAgentMemoryBaseType | null;
    /** The source object's own ID, for a reflected entity. */
    readonly baseId: string | null;
    /** Its classes: its live `core/class` links, or a definition's kind. */
    readonly classIds: readonly HappyAgentMemoryEntityId[];
    /** Its classes' names, in the same order. */
    readonly types: readonly string[];
    /** Its live `core/name`; `null` when it has none. */
    readonly name: string | null;
    readonly createdAt: number;
    /** When an assertion about it last changed. */
    readonly updatedAt: number;
    /** Its source object was deleted, or the agent that made it no longer believes in it. */
    readonly disabled: boolean;
}

/** One field a class declares; its type and description are its predicate's. */
export interface HappyAgentMemoryClassField {
    readonly predicateId: HappyAgentMemoryPredicateId;
    /** The predicate's name, such as `crm/email`. */
    readonly name: string;
    readonly valueType: HappyAgentMemoryValueType;
    readonly cardinality: HappyAgentMemoryCardinality;
    /** Every record must hold a value for it. */
    readonly required: boolean;
    readonly description: string;
}

/** A class: what its records are, and the fields they hold. */
export interface HappyAgentMemoryClass {
    /** `class:<key>`, also its entity's ID. */
    readonly id: HappyAgentMemoryEntityId;
    readonly name: string;
    readonly description: string;
    /** In the order they were declared. */
    readonly fields: readonly HappyAgentMemoryClassField[];
    /** One of the system's: the reflected objects' and the definitions'. */
    readonly builtIn: boolean;
    /** No entity is made a record of it any more. */
    readonly disabled: boolean;
}

/** A predicate: what one kind of field or link means. */
export interface HappyAgentMemoryPredicate {
    readonly id: HappyAgentMemoryPredicateId;
    /** `<namespace>/<name>`, such as `crm/billing_contact`. */
    readonly name: string;
    readonly valueType: HappyAgentMemoryValueType;
    readonly cardinality: HappyAgentMemoryCardinality;
    readonly description: string;
    readonly builtIn: boolean;
    /** What people call the field, from its UI hint; `null` without one. */
    readonly label: string | null;
    /** The fields each of its links may hold, for a predicate that links entities. */
    readonly fields: readonly HappyAgentMemoryClassField[];
}

/** One value as its predicate types it. */
export type HappyAgentMemoryValue =
    | { readonly kind: "text"; readonly text: string }
    | { readonly kind: "number"; readonly number: number }
    | { readonly kind: "boolean"; readonly boolean: boolean }
    /** Milliseconds since the Unix epoch. */
    | { readonly kind: "timestamp"; readonly at: number }
    /** Structured data, as its JSON text. */
    | { readonly kind: "json"; readonly json: string }
    /** A link to another entity. */
    | { readonly kind: "entity"; readonly entityId: HappyAgentMemoryEntityId };

/** Who recorded something: the system, an agent by its ID, or a person by their user ID. */
export interface HappyAgentMemorySource {
    readonly kind: "system" | "agent" | "user";
    readonly id: string | null;
}

/** One thing said about an entity: a value of one of its fields, or a link. */
export interface HappyAgentMemoryAssertion {
    readonly id: HappyAgentMemoryAssertionId;
    /** The entity it is about; for a link's field, the link's assertion ID. */
    readonly subjectId: string;
    readonly predicateId: HappyAgentMemoryPredicateId;
    readonly value: HappyAgentMemoryValue;
    readonly source: HappyAgentMemorySource;
    /** Why it is believed: free text or a reference. */
    readonly evidence: string | null;
    readonly assertedAt: number;
    /** When it stopped being believed; `null` while it is live. */
    readonly retractedAt: number | null;
}

/** The team's memory as the reader sees it now: live assertions only. */
export interface HappyAgentMemoryGraph {
    /** Every entity but the predicates' own, as the server ordered them. */
    readonly entities: ReadonlyMap<HappyAgentMemoryEntityId, HappyAgentMemoryEntity>;
    /** Every class with its fields; a class is among `entities` when something is of it. */
    readonly classes: ReadonlyMap<HappyAgentMemoryEntityId, HappyAgentMemoryClass>;
    readonly predicates: ReadonlyMap<HappyAgentMemoryPredicateId, HappyAgentMemoryPredicate>;
    /** The live assertions among `entities`, oldest first. */
    readonly assertions: readonly HappyAgentMemoryAssertion[];
    /** The live fields of the links among `assertions`, each about its link's ID. */
    readonly linkFields: readonly HappyAgentMemoryAssertion[];
    /** Entities or assertions were left out to keep within the server's bounds. */
    readonly truncated: boolean;
}

/**
 * Whether the reader can read memory here: not known until the server first
 * answers; `unsupported` on a server without it or for an account without the
 * Memory feature; `refused` when a memory policy denies the reader.
 */
export type HappyAgentMemoryAvailability = "unknown" | "available" | "unsupported" | "refused";

export interface HappyAgentMemoryGraphSnapshot {
    readonly availability: HappyAgentMemoryAvailability;
    /** The policy's words when `refused`; `null` otherwise. */
    readonly refusal: string | null;
    /** The last graph read; `null` until one is. One that is unchanged keeps every reference. */
    readonly graph: HappyAgentMemoryGraph | null;
    /** The first read has not answered yet. */
    readonly loading: boolean;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
}

/**
 * The team's memory graph. The constructor opens nothing; the first
 * subscriber reads the graph and follows `memory.changed`, reading it again
 * whenever memory changes or the connection comes back.
 */
export interface HappyAgentMemoryGraphStore {
    get(): HappyAgentMemoryGraphSnapshot;
    subscribe(listener: () => void): () => void;
}

/** One entity with everything said about it and its card. */
export interface HappyAgentMemoryEntityView {
    readonly entity: HappyAgentMemoryEntity;
    /** What is said about it, retracted included: live first, then newest first. */
    readonly assertions: readonly HappyAgentMemoryAssertion[];
    /** The assertions that name it, in the same order. */
    readonly incoming: readonly HappyAgentMemoryAssertion[];
    /** The entities those assertions name. */
    readonly related: ReadonlyMap<HappyAgentMemoryEntityId, HappyAgentMemoryEntity>;
    /** The predicates those assertions use. */
    readonly predicates: ReadonlyMap<HappyAgentMemoryPredicateId, HappyAgentMemoryPredicate>;
    /** The fields of the links among `assertions` and `incoming`, retracted included. */
    readonly linkFields: readonly HappyAgentMemoryAssertion[];
    /** Its live fields as the server lays them out; `null` when it sent none this build can draw. */
    readonly card: ConversationGenUiDocument | null;
    /** For a class's own entity, its definition. */
    readonly definition: HappyAgentMemoryClass | null;
}

/**
 * Where one entity's read stands: `missing` when there is none the reader may
 * see, `unavailable` when memory cannot be read here at all.
 */
export type HappyAgentMemoryEntityPhase = "loading" | "ready" | "missing" | "unavailable";

export interface HappyAgentMemoryEntitySnapshot {
    readonly id: HappyAgentMemoryEntityId;
    readonly phase: HappyAgentMemoryEntityPhase;
    /** The last read; kept while a later read is on its way or failed. */
    readonly view: HappyAgentMemoryEntityView | null;
    /** The last read that failed, until the next one succeeds. */
    readonly error: UserError | null;
}

/** One entity, followed while anything subscribes: read again whenever memory changes. */
export interface HappyAgentMemoryEntityStore {
    get(): HappyAgentMemoryEntitySnapshot;
    subscribe(listener: () => void): () => void;
}

/** One server's memory. Its stores are materialized on first access and kept. */
export interface HappyAgentMemory {
    graph(): HappyAgentMemoryGraphStore;
    entity(id: HappyAgentMemoryEntityId): HappyAgentMemoryEntityStore;
    [Symbol.dispose](): void;
}
