import type {
    QuestFieldOption,
    QuestFieldScalar,
    QuestFieldValue,
    QuestFieldView,
} from "./questNodeTypes.js";

/*
 * How one value of a field is changed among several. The server takes a
 * field's values whole, so each of these answers all of them, the ones the
 * reader did not touch as they were.
 */

/** A field's values, however many it may hold. */
export const questFieldList = (
    value: QuestFieldValue | null | undefined,
): readonly QuestFieldScalar[] =>
    value === null || value === undefined
        ? []
        : Array.isArray(value)
          ? (value as readonly QuestFieldScalar[])
          : [value as QuestFieldScalar];

/** What tells one of a field's values from another: the record a link names, or the value in words. */
export const questScalarKey = (value: QuestFieldScalar): string =>
    typeof value === "object" ? ("json" in value ? value.json : value.id) : String(value);

/** One of a field's offered values, as a value of the field's own type. */
export function questOptionValue(
    field: Pick<QuestFieldView, "valueType">,
    option: Pick<QuestFieldOption, "value" | "label">,
): QuestFieldScalar {
    switch (field.valueType) {
        case "number":
        case "timestamp":
            return Number(option.value);
        case "boolean":
            return option.value === "true";
        case "entity":
            return { id: option.value, name: option.label, baseType: null, baseId: null };
        default:
            return option.value;
    }
}

/** The value of a field once one is chosen or, where it was there, taken back; null for none. */
export function questValueToggle(
    many: boolean,
    held: readonly QuestFieldScalar[],
    one: QuestFieldScalar,
): QuestFieldValue | null {
    const key = questScalarKey(one);
    const rest = held.filter((other) => questScalarKey(other) !== key);
    const has = rest.length < held.length;
    if (!many) return has ? null : one;
    const next = has ? rest : [...held, one];
    return next.length === 0 ? null : next;
}

/** One value written over another, or added; null takes it out, and undefined is no value yet. */
export interface QuestValueEdit {
    /** The value it was opened on; absent for a new one. */
    readonly before?: QuestFieldScalar;
    readonly value: QuestFieldScalar | null | undefined;
}

/**
 * All values of a field after these edits, each once. What the field holds and
 * no edit was opened on stays, somebody else's addition among them; undefined
 * when nothing changed.
 */
export function questValuesEdited(
    held: readonly QuestFieldScalar[],
    edits: readonly QuestValueEdit[],
): readonly QuestFieldScalar[] | undefined {
    const byBefore = new Map(
        edits.flatMap((edit) =>
            edit.before === undefined ? [] : [[questScalarKey(edit.before), edit] as const],
        ),
    );
    const next = new Map<string, QuestFieldScalar>();
    const put = (value: QuestFieldScalar): void => {
        const key = questScalarKey(value);
        if (!next.has(key)) next.set(key, value);
    };
    for (const value of held) {
        const edit = byBefore.get(questScalarKey(value));
        if (edit?.value === undefined) put(value);
        else if (edit.value !== null) put(edit.value);
    }
    for (const { before, value } of edits)
        if (before === undefined && value !== undefined && value !== null) put(value);
    const all = [...next.values()];
    return all.length === held.length &&
        all.every((value, index) => questScalarKey(value) === questScalarKey(held[index]!))
        ? undefined
        : all;
}
